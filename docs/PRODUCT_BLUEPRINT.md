# IPO Signal Desk — Product blueprint

> Prototype status: every company and figure in the app is fictional sample data. This document is the working specification for the pilot and production build. Legal, regulatory and data-licensing points are flagged for review by qualified professionals; nothing here is legal advice.

## 1. Product requirements and user journeys

**Positioning.** A clear, evidence-led view of every active Indian IPO. The product consolidates schedules, issue details, grey market premium (GMP), fundamentals, subscription and listing data, with a source and timestamp on every material number, and a daily WhatsApp briefing.

**Who it is for**

| Persona | Need | What they get |
|---|---|---|
| Self-directed investor | One trustworthy place to check what is open and what changed | Dashboard, IPO pages, watchlist, daily briefing |
| HNI / family office | Fast triage across many issues, with risks spelled out | Research summaries with evidence, review outcomes, comparisons |
| Analyst (internal) | Maintain data quality and research notes | Data health, conflict queue, framework editor, audit trail |
| Product owner | Control what the product says publicly | Framework approval, publication controls, compliance log |
| Funding partner | See an operationally credible product | Blueprint, data provenance, phased plan |

**Functional requirements (must-have for pilot)**

1. Live overview of open, upcoming (next 14 days) and recently closed / listed IPOs with status computed from issue dates.
2. IPO page: issue details, timeline, GMP panel, subscription tracker, fundamentals, valuation context, research summary with evidence, review assessment, allotment odds, per-field data health.
3. Every value carries source, retrieval time and status: verified, estimated, unofficial, stale, conflict, unavailable. Clicking a value opens its provenance.
4. GMP is always labelled unofficial. Implied premium and estimated listing price are computed only when the GMP is single-source, fresh and a price band exists.
5. Configurable review framework; no outcomes shown to investors until the product owner approves a version.
6. Watchlist with per-IPO alert rules and quiet hours.
7. Opt-in daily WhatsApp briefing with time, timezone, frequency and content controls; preview and delivery history.
8. Admin data-health view: connector status, failed jobs, conflicts, stale values, refresh schedules, operations log.

**Non-functional requirements**

- Freshness: subscription within 15 minutes during bidding hours (10:00–17:00 IST), GMP within 24 hours or flagged stale.
- Availability 99.5% for the web app in pilot; briefing delivered within 10 minutes of the scheduled time.
- Accessibility: WCAG 2.2 AA (contrast, keyboard access, focus states, labelled controls, reduced motion).
- Performance: dashboard interactive under 2 s on a mid-range phone over 4G.

**Key user journeys**

1. *Morning check.* Investor receives the 08:00 briefing → taps the link → lands on the IPO page → reads what changed and the risks → adds it to the watchlist.
2. *Evaluate an open IPO.* Dashboard → IPO page → clicks the P/E to see inputs and sources → reads evidence E2 (risk factor) → checks allotment odds for family PANs.
3. *Judge GMP.* Sees GMP ₹62 → opens the GMP track record → understands GMP missed listing prices by several percent on average.
4. *Analyst resolves a conflict.* Data health → Kaveri GMP disagrees → records a resolution with a reason → change appears in the operations log and on the IPO page.
5. *Publish the framework.* Analyst edits weights → impact preview → submits → product owner approves → outcomes appear for investors, with an audit entry for the rule change and the generated assessments.
6. *Opt in and out of WhatsApp.* Briefing page → consent checkbox + number → save → later replies STOP → opt-out recorded, delivery stops.

## 2. Information architecture

```
IPO Signal Desk
├─ Dashboard ............ hero summary · IPO table (filter, search, watch) · what changed · key dates · GMP reliability
│   └─ IPO page ......... timeline · issue details · GMP · subscription · review · fundamentals · research + evidence · allotment odds · data health
├─ Watchlist ............ followed IPOs · alert rules · delivery mode · quiet hours · recent alerts
├─ WhatsApp briefing .... consent · number · time / timezone / frequency · content · live preview · delivery history
├─ GMP track record ..... implied vs actual listing gains · error · glossary
├─ Review framework ..... criteria · weights · thresholds · approval workflow · impact preview · audit trail
├─ Data health .......... sources & permitted access · failed jobs · conflicts · field coverage · pipeline · ops log
└─ Blueprint ............ this document
```

Roles in the prototype (switch at top right): **Investor** (read-only, sees published outcomes only), **Analyst** (edits drafts, resolves conflicts, retries jobs), **Product owner** (approves and publishes the framework).

## 3. Data model and source attribution

**Principle.** Raw source records are immutable and stored separately from normalised values. Every normalised value points to the raw record(s) it came from. Nothing is shown without a source and retrieval time. The full schema is in `db/schema.sql`.

| Entity | Purpose | Key fields |
|---|---|---|
| `company` | Issuer identity | legal name, CIN, sector, aliases |
| `ipo_issue` | One public issue | board (mainboard / SME), exchanges, dates (open, close, allotment, refund, listing), registrar, lead managers |
| `source` | Registered data source | kind (exchange, regulator, offer document, third-party, analyst), base URL, permitted access method, licence status, terms reviewed at |
| `raw_record` | Exactly what was retrieved | source, URL / document + page, retrieved_at, payload, content hash, connector version |
| `field_value` | Normalised, versioned value | issue, field key, value + unit, status, raw_record ids, valid_from, superseded_by |
| `subscription_snapshot` | Category-wise bids | issue, category, times subscribed, applications, as_of, raw_record |
| `gmp_report` | Unofficial quote | issue, value ₹, kostak, subject-to-sauda, source, reported_at |
| `financial_period` | Restated financials | issue, period, revenue, EBITDA, PAT, net worth, borrowings, CFO, unit, document page |
| `evidence` / `research_note` | Analyst claims linked to evidence | type (strength, risk, change, question), text, evidence ids, author, approved_by |
| `framework_version` / `criterion` | Review rules | weights, thresholds, required flags, status, approved_by, approved_at |
| `assessment` | Generated output | issue, framework version, score, coverage, outcome, inputs snapshot |
| `data_issue` | Conflicts, stale and missing values | type, field, detected_at, resolution, resolved_by, reason |
| `app_user`, `watch`, `alert_rule`, `briefing_pref`, `consent_event`, `message_delivery` | User side | encrypted phone, consent text version, delivery status callbacks |
| `audit_log` | Append-only log | actor, action, entity, before / after, at |

**Status rules**

- *verified*: from an official source (exchange, SEBI, offer document) and cross-checked where possible.
- *estimated*: derived (e.g. market cap = post-issue shares × upper band) or a third-party multiple; the method is stored.
- *unofficial*: GMP and other grey-market quotes, always.
- *stale*: older than the field's freshness limit (subscription 30 min in bidding hours; GMP 24 h; price band never stale once fixed).
- *conflict*: two sources differ beyond tolerance (GMP: more than ₹2 or 10%; official fields: any difference). Both shown; no derived values computed.
- *unavailable*: no permitted source yet; the UI says what connection is needed.

## 4. Integration plan

**Source policy.** The requested sites (Chittorgarh, Screener.in, IPO Premium) are treated as external sources to be cleared, not as APIs. Before any automated access: review each site's terms of use and robots directives, ask for written permission or a licence where redistribution is involved, and record the decision on the `source` row. Never bypass logins, paywalls, rate limits or bot protections.

| Data | Preferred source | Fallback | Prototype status |
|---|---|---|---|
| Issue details, price band, lot, dates | NSE / BSE issue notices; RHP on SEBI | Licensed market-data vendor | Sample data; exchange automation needs licence check |
| Offer documents and financials | SEBI filings, company RHP (cite page) | — | Public PDFs; parse with page citations |
| Subscription by category | NSE / BSE bid data | Licensed vendor feed | Needs licensed feed for automated polling |
| Anchor allocation | Exchange notices | — | Same as above |
| GMP | Authorised partnership with a GMP publisher, or analyst entry with citation | Chittorgarh / IPO Premium only with permission | Manual entry, always unofficial |
| Peer valuation | Licensed fundamentals provider | Screener.in only under its terms / licence | Not integrated |
| Listing price | Exchange end-of-day / licensed feed | — | Sample |
| Allotment status | Link out to registrar | — | Link out; never collect PAN |

**Connector design.** One connector per source, each with: documented access method, rate limit, schedule (configurable in Data health), retries with exponential backoff (3 attempts, then pause and alert), schema validation, and a raw-record write before normalisation. A 403 or terms change pauses the connector instead of retrying.

**Replacing prototype feeds.** The UI reads only `field_value` and snapshot tables. Swapping a manual or sample source for a licensed feed means registering a new `source`, deploying its connector, and letting the reconciler prefer it by priority. No UI changes are needed.

**WhatsApp.** Use the WhatsApp Business Platform (Cloud API) directly or through an authorised Business Solution Provider.

- Verified business, display name and sender number; utility message template approved by Meta for the daily briefing.
- Opt-in captured in-app with consent text version, timestamp and IP; WhatsApp opt-in confirmation message on first enable.
- Scheduler sends at each user's chosen time in their timezone; batch by minute; respect template rate limits.
- Webhooks for sent / delivered / read / failed update `message_delivery`; one retry after 15 minutes on transient failure.
- STOP / UNSUBSCRIBE keywords and the in-app switch set `briefing_pref.opt_in = false` immediately; logged as a `consent_event`.
- Message body contains links, not attachments; GMP always marked unofficial with source and time.

## 5. Review framework

- Criteria are defined by an authorised analyst and approved by the product owner. Each has an input type (**Fact**, **Estimate**, **Sentiment**), weight, threshold, comparison and a required flag.
- Scoring: meets the rule = full weight; within 20% of the threshold = half; otherwise zero. Missing inputs are excluded and reduce coverage. Score is normalised to 100.
- Outcomes: **Review** (score ≥ review threshold), **Watch** (≥ watch threshold), **Further research** (required input missing or coverage below minimum), **No current view** (otherwise). There is no buy / avoid label.
- Sentiment inputs (GMP) are off by default and labelled when used.
- Every outcome shows its criteria table; every value opens its inputs and sources.
- Draft and published versions are separate. Investors only see published outcomes. Each edit, submission, approval, unpublish and generated assessment set is written to the audit trail.
- Required disclosure next to every outcome: rules-based screen, not a recommendation, not a forecast, not personalised advice.

## 6. Admin and data-quality monitoring

- **Sources table** with permitted access method, licence status, refresh schedule, last check and success rate.
- **Failed updates** queue with error, attempts and next action; retry button; terms-related failures pause rather than retry.
- **Conflicts** queue with side-by-side values; resolution requires a reason and is logged.
- **Field coverage** matrix by IPO and field status.
- **Operations log** of system and human actions.
- Alerts to the on-call analyst when: a connector fails 3 times, a value goes stale during bidding hours, a conflict is detected on an official field, or briefing delivery failure rate exceeds 2%.

## 7. Security, privacy and compliance

> For review by qualified legal, compliance and security professionals before launch.

**Regulatory positioning (India)**

- Research analysts who give recommendations need SEBI (Research Analysts) Regulations registration; investment advisers need SEBI (Investment Advisers) Regulations registration. The product is designed to avoid recommendations: no buy / sell / hold, no target prices, no personalised suitability. Counsel should confirm whether the review outcomes, briefing and any paid tier fall inside RA / IA scope, and whether to operate under a registered entity.
- Clear disclaimers; no guaranteed-return language; risks shown next to strengths.
- GMP: informal market; never presented as a fact or a forecast.

**Personal data (Digital Personal Data Protection Act, 2023)**

- Collect the minimum: email / login, WhatsApp number, preferences. Never collect PAN or bank details.
- Purpose-specific consent with withdrawal as easy as giving it; consent records retained.
- Phone numbers encrypted at rest (envelope encryption, KMS), masked in UI and logs; access limited by role.
- Data retention: delivery logs 12 months; delete account and data on request.
- Data processing agreements with the WhatsApp provider and hosting.

**Security controls**

- SSO / OIDC with MFA for analyst and admin roles; role-based access control (investor, analyst, product owner, admin).
- Secrets in a vault; no credentials in code or client.
- Append-only audit log for framework changes, publications, conflict resolutions and access to personal data.
- OWASP ASVS L2 baseline, dependency scanning, quarterly penetration test, rate limiting, CSP.
- Backups with point-in-time recovery; incident response runbook including CERT-In reporting timelines.

**Data licensing.** Third-party content shown only where terms or a licence permit display and redistribution; attribution displayed as required.

## 8. Phased implementation plan

| Phase | Duration | Scope | Exit criteria |
|---|---|---|---|
| 0. Prototype | Done | Clickable static app with sample data, provenance model, framework workflow, briefing preview, data health, blueprint | Stakeholder walkthrough; brief validated |
| 1. Foundations | 4–6 weeks | Postgres schema, auth + RBAC, admin CMS for analyst entry with citations, RHP ingestion, source register with terms decisions | Analysts can publish a real IPO page from permitted sources with full provenance |
| 2. Pilot | 6–8 weeks | Licensed exchange / vendor feed for issue and subscription data, GMP via permitted partner or manual entry, watchlist alerts, WhatsApp Business Platform with approved template, 50–200 invited users | 95% of values fresh within SLA; zero unattributed values; briefing delivery ≥ 98%; legal sign-off on positioning |
| 3. Production | 8–12 weeks | Framework approval by product owner, monitoring and on-call, security review and pen test, DPDP processes, scale tests, mobile polish | Pen test closed; compliance review complete; SLOs met for 4 weeks |
| 4. Growth | Ongoing | Comparisons, peer analytics, listing-day performance tracker, Hindi and regional-language briefings, family accounts | Driven by pilot feedback |

**Suggested stack.** Next.js (web) · Node / TypeScript API · PostgreSQL · job queue (e.g. BullMQ / Temporal) for connectors and scheduled briefings · object storage for raw records and RHP PDFs · OpenTelemetry + alerting · hosted in an Indian region for data residency.

## 9. Ideas to make it more engaging (for discussion)

- **IPO compare**: pick two or three IPOs and see fundamentals, valuation and subscription side by side.
- **Listing-day tracker**: what happened after listing at day 1, 30 and 90, versus GMP and subscription.
- **Funds-blocked planner**: UPI mandate amounts and dates across applications, so investors see when money is locked and released.
- **"Ask the RHP"**: questions answered only from the offer document, with page citations.
- **Anchor lock-in calendar**: dates when anchor investor shares unlock (30 and 90 days).
- **Hindi and regional-language briefings**.
- **Family mode**: track allotment odds and applications across several PANs without storing PANs.
- **Analyst digest for HNIs**: weekly PDF-free web digest with the week's issues and outcomes.
