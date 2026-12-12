-- IPO Signal Desk — reference PostgreSQL schema (pilot).
-- Raw source records are immutable and kept apart from normalised values.

CREATE TYPE value_status AS ENUM ('verified','estimated','unofficial','stale','conflict','unavailable');
CREATE TYPE source_kind  AS ENUM ('exchange','regulator','offer_document','third_party','licensed_vendor','analyst','derived');
CREATE TYPE board_kind   AS ENUM ('mainboard','sme');
CREATE TYPE app_role     AS ENUM ('investor','analyst','product_owner','admin');

CREATE TABLE source (
  id              text PRIMARY KEY,                 -- 'nse', 'bse', 'sebi', 'chittorgarh', ...
  name            text NOT NULL,
  kind            source_kind NOT NULL,
  base_url        text,
  access_method   text NOT NULL,                    -- documented permitted method
  licence_status  text NOT NULL DEFAULT 'pending',  -- pending | permitted | licensed | not_authorised
  terms_reviewed_at timestamptz,
  terms_notes     text,
  priority        int NOT NULL DEFAULT 100,         -- lower wins in reconciliation
  enabled         boolean NOT NULL DEFAULT false,
  refresh_cron    text,
  rate_limit_per_min int
);

CREATE TABLE company (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name  text NOT NULL,
  cin         text UNIQUE,
  sector      text,
  aliases     text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE ipo_issue (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES company(id),
  slug          text UNIQUE NOT NULL,
  board         board_kind NOT NULL,
  exchanges     text[] NOT NULL,
  open_date     date, close_date date, allotment_date date, refund_date date, listing_date date,
  registrar     text,
  lead_managers text[],
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE raw_record (
  id             bigserial PRIMARY KEY,
  source_id      text NOT NULL REFERENCES source(id),
  issue_id       uuid REFERENCES ipo_issue(id),
  locator        text NOT NULL,                    -- URL, or document + page
  retrieved_at   timestamptz NOT NULL,
  payload        jsonb NOT NULL,
  content_sha256 text NOT NULL,
  connector_ver  text NOT NULL,
  entered_by     uuid                              -- analyst for manual entries
);
CREATE INDEX ON raw_record (issue_id, source_id, retrieved_at DESC);

CREATE TABLE field_value (
  id            bigserial PRIMARY KEY,
  issue_id      uuid NOT NULL REFERENCES ipo_issue(id),
  field_key     text NOT NULL,                     -- 'price_band', 'lot_size', 'issue_size_cr', ...
  value         jsonb,                             -- null when unavailable
  unit          text,                              -- 'INR', 'INR_CR', 'shares', 'x'
  status        value_status NOT NULL,
  method        text,                              -- for estimated / derived values
  raw_record_ids bigint[] NOT NULL DEFAULT '{}',
  valid_from    timestamptz NOT NULL DEFAULT now(),
  superseded_by bigint REFERENCES field_value(id),
  unavailable_reason text,
  connection_needed  text
);
CREATE INDEX ON field_value (issue_id, field_key) WHERE superseded_by IS NULL;

CREATE TABLE subscription_snapshot (
  id          bigserial PRIMARY KEY,
  issue_id    uuid NOT NULL REFERENCES ipo_issue(id),
  as_of       timestamptz NOT NULL,
  category    text NOT NULL,                       -- QIB, bNII, sNII, Retail, Employee, Shareholder, Total
  times       numeric(10,2) NOT NULL,
  applications bigint,
  raw_record_id bigint NOT NULL REFERENCES raw_record(id)
);

CREATE TABLE gmp_report (
  id          bigserial PRIMARY KEY,
  issue_id    uuid NOT NULL REFERENCES ipo_issue(id),
  source_id   text NOT NULL REFERENCES source(id),
  gmp_inr     numeric(10,2),
  kostak_inr  numeric(10,2),
  sauda_inr   numeric(10,2),
  reported_at timestamptz NOT NULL,
  raw_record_id bigint NOT NULL REFERENCES raw_record(id)
);

CREATE TABLE financial_period (
  id          bigserial PRIMARY KEY,
  issue_id    uuid NOT NULL REFERENCES ipo_issue(id),
  period      text NOT NULL,                       -- 'FY26', 'H1 FY27'
  months      int NOT NULL,
  basis       text NOT NULL DEFAULT 'restated_consolidated',
  revenue_cr numeric, ebitda_cr numeric, pat_cr numeric, net_worth_cr numeric, borrowings_cr numeric, cfo_cr numeric,
  doc_page    text NOT NULL,
  raw_record_id bigint NOT NULL REFERENCES raw_record(id)
);

CREATE TABLE evidence (
  id          bigserial PRIMARY KEY,
  issue_id    uuid NOT NULL REFERENCES ipo_issue(id),
  label       text NOT NULL,
  raw_record_id bigint NOT NULL REFERENCES raw_record(id)
);

CREATE TABLE research_note (
  id          bigserial PRIMARY KEY,
  issue_id    uuid NOT NULL REFERENCES ipo_issue(id),
  kind        text NOT NULL CHECK (kind IN ('strength','risk','change','question')),
  body        text NOT NULL,
  evidence_ids bigint[] NOT NULL,
  author_id   uuid NOT NULL,
  approved_by uuid,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE framework_version (
  id          serial PRIMARY KEY,
  status      text NOT NULL CHECK (status IN ('draft','pending','published','retired')),
  review_threshold int NOT NULL, watch_threshold int NOT NULL, min_coverage int NOT NULL,
  created_by  uuid NOT NULL, approved_by uuid, approved_at timestamptz
);

CREATE TABLE criterion (
  id          serial PRIMARY KEY,
  framework_id int NOT NULL REFERENCES framework_version(id),
  key         text NOT NULL,
  name        text NOT NULL,
  input_type  text NOT NULL CHECK (input_type IN ('fact','estimate','sentiment')),
  weight      int NOT NULL, comparator text NOT NULL CHECK (comparator IN ('>=','<=')),
  threshold   numeric NOT NULL, unit text, required boolean NOT NULL, enabled boolean NOT NULL
);

CREATE TABLE assessment (
  id          bigserial PRIMARY KEY,
  issue_id    uuid NOT NULL REFERENCES ipo_issue(id),
  framework_id int NOT NULL REFERENCES framework_version(id),
  score       int NOT NULL, coverage int NOT NULL,
  outcome     text NOT NULL CHECK (outcome IN ('review','watch','further_research','no_current_view')),
  inputs      jsonb NOT NULL,                      -- snapshot of every input with field_value ids
  generated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE data_issue (
  id          bigserial PRIMARY KEY,
  issue_id    uuid REFERENCES ipo_issue(id),
  kind        text NOT NULL CHECK (kind IN ('conflict','stale','missing','connector_failure')),
  field_key   text,
  detail      jsonb NOT NULL,
  detected_at timestamptz NOT NULL DEFAULT now(),
  resolution  text, reason text, resolved_by uuid, resolved_at timestamptz
);

-- users & messaging
CREATE TABLE app_user (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text UNIQUE NOT NULL,
  role        app_role NOT NULL DEFAULT 'investor',
  phone_enc   bytea,                               -- envelope-encrypted E.164 number
  phone_last3 text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE watch (user_id uuid REFERENCES app_user(id), issue_id uuid REFERENCES ipo_issue(id), rules jsonb NOT NULL, PRIMARY KEY (user_id, issue_id));
CREATE TABLE briefing_pref (
  user_id uuid PRIMARY KEY REFERENCES app_user(id),
  opt_in boolean NOT NULL DEFAULT false, send_time time NOT NULL DEFAULT '08:00', tz text NOT NULL DEFAULT 'Asia/Kolkata',
  frequency text NOT NULL DEFAULT 'daily', sections jsonb NOT NULL, watch_only boolean NOT NULL DEFAULT false
);
CREATE TABLE consent_event (
  id bigserial PRIMARY KEY, user_id uuid NOT NULL REFERENCES app_user(id),
  action text NOT NULL CHECK (action IN ('opt_in','opt_out')), channel text NOT NULL, consent_text_version text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(), ip inet
);
CREATE TABLE message_delivery (
  id bigserial PRIMARY KEY, user_id uuid NOT NULL REFERENCES app_user(id), provider_msg_id text,
  scheduled_for timestamptz NOT NULL, status text NOT NULL, error text, updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id bigserial PRIMARY KEY, actor uuid, actor_role app_role, action text NOT NULL,
  entity text NOT NULL, entity_id text, before jsonb, after jsonb, at timestamptz NOT NULL DEFAULT now()
);
-- audit_log is append-only: grant INSERT/SELECT only to the application role.
