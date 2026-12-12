# IPO Signal Desk

A clear, evidence-led view of every active Indian IPO.

Clickable prototype of an IPO research dashboard: open, upcoming and recently listed issues, price bands, unofficial grey market premium (GMP), subscription by category, fundamentals, evidence-linked research notes, a configurable review framework, watchlist alerts, a daily WhatsApp briefing preview and a data-health console.

> **Sample data only.** All companies and figures are fictional. Nothing here is investment advice. GMP is unofficial and often wrong.

## Run it

No build step. Serve the folder with any static server:

```bash
npx serve .
```

Then open the printed URL. (Opening `index.html` directly works too, except the Blueprint tab, which fetches `docs/PRODUCT_BLUEPRINT.md`.)

## What's inside

| Path | What |
|---|---|
| `index.html` | Shell, styles, navigation |
| `app.js` | Views, provenance drawer, review framework engine, briefing builder, router |
| `data.js` | Sample dataset with a source, timestamp and status on every value |
| `docs/PRODUCT_BLUEPRINT.md` | Requirements, journeys, IA, data model, integrations, compliance, phased plan |
| `db/schema.sql` | Reference PostgreSQL schema for the pilot |

## Try this

- Click any underlined number to see its source, retrieval time, status and raw record.
- Switch **Viewing as** to *Analyst*, edit the review framework, then switch to *Product owner* and publish it. Outcomes then appear for investors, and every change is in the audit trail.
- Open **Data health** as an analyst and resolve the Kaveri Agro GMP conflict.
- Change briefing settings and watch the WhatsApp preview update.
