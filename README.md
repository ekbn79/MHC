# MHC-MIS prototype

Clickable prototype of a management information system for the Malawi Housing Corporation (MHC): estates and units, applications and allocation, tenancies, billing, mobile-money and bank payments, general ledger posting, maintenance, house sales, documents, reports, plus the tenant-facing channels.

**Live demo:** https://ekbn79.github.io/MHC/

> This is a demo with sample data. It runs entirely in the browser: data is kept in your browser's `localStorage`, and every external integration (Airtel Money, TNM Mpamba, banks, NRB/NRIS ID checks, SMS, email, accounting) is simulated. USSD code `*455#` and merchant codes are placeholders.

## Channels

| Channel | Direct link | What it shows |
|---|---|---|
| Back office (staff web app) | https://ekbn79.github.io/MHC/ | Dashboard and all staff modules. Switch user/role from the top bar to see role-based permissions. |
| Tenant mobile app and web portal | https://ekbn79.github.io/MHC/tenant-app/ | Tenant view on a phone frame: dashboard (amount due and status, alerts, 6-month billed vs paid chart, open repairs), pay rent by mobile money, statements, repair requests, documents, and a notifications centre (rent due/overdue, payments, repairs, estate announcements, alert settings). |
| Vacant houses (public advertising page) | https://ekbn79.github.io/MHC/houses/ | Vacant MHC houses and flats to rent and houses for sale, live from the property register, with filters, a detail page and Apply for this house. No sign-in needed. |
| USSD simulator | https://ekbn79.github.io/MHC/ussd/ | Feature-phone USSD session (`*455#`): check balance, pay, report a repair. |

Every screen also has its own hash route, for example `#payments`, `#maintenance`, `#tenant-app`, `#tenant-app/houses`, `#ussd`. Use the **Reset demo data** button (circular arrow) in the top bar to start again.

A single self-contained HTML file (works offline, can be emailed) is published at https://ekbn79.github.io/MHC/MHC_MIS_Prototype_standalone.html.

## Documentation

In [`docs/`](docs/):

- [User manual (PDF)](docs/MHC_MIS_Prototype_User_Manual.pdf)
- [Configuration guide (PDF)](docs/MHC_MIS_Prototype_Configuration_Guide.pdf)
- [Screen walkthrough (PDF)](docs/MHC_MIS_Prototype_Walkthrough.pdf)
- [Screenshots](docs/screenshots/)

## Run locally

Needs Node.js 20 or later.

```bash
npm ci
npm run dev            # http://localhost:5173
npm run build          # multi-file build in dist/
npm run build:single   # one self-contained dist-single/index.html
```

Tests:

```bash
npx tsx scripts/check-seed.ts                                   # sanity-checks the sample data
npx playwright install chromium
node scripts/e2e.mjs "$PWD/dist-single/index.html" /tmp/shots   # end-to-end smoke test of every screen and main flow
```

## Project layout

- `src/pages/` one file per screen (`TenantApp.tsx` and `Ussd.tsx` are the tenant channels)
- `src/store/engine.ts` business rules (allocation queue, billing, receipting, posting, approvals)
- `src/integrations/adapters.ts` mocked external integrations behind interfaces, the place to plug in real ones
- `src/data/` sample data and default configuration
- `src/pages/TenantPortal.tsx` tenant dashboard, alerts rules and vacant houses page; `src/data/announcements.ts` sample estate announcements
- `public/tenant-app/`, `public/ussd/`, `public/houses/` short links to the tenant channels

## Deployment

`.github/workflows/pages.yml` builds, tests and deploys to GitHub Pages on every push to `main`. Pull requests are built and tested but not deployed.

Tech: React 19, TypeScript, Vite, Tailwind CSS, Recharts.
