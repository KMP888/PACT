# PACT — Post Approval Commitments Tracker

Internal MCAZ console (Evaluation & Registration Division) for collating, harvesting, and tracking post-approval commitments made by manufacturers to the National Regulatory Authority. GMP and PVCT inspectors follow up; manufacturers upload evidence and request reports from EVR.

Brand colours: blue + purple. Stack: Node.js (Express) + a single-page vanilla-JS frontend with PDF.js for client-side certificate text extraction.

## What's in the box

- **Folder/batch ingest** — drop a folder of registration / GMP certificates; PACT extracts manufacturer, file number, product, and commitment text from text-based PDFs and flags scanned pages for manual review.
- **Variations approval batch** — dedicated drop zone for Type IA/IB/II variation letters: captures the variation reference + type, and splits each numbered condition in the letter into its own register row so every commitment can be tracked independently.
- **ZimDis API harvester** (stub) — pulls newly-approved products + commitments from the central ZimDis database. Wire up the real endpoint in `index.js` → `/api/harvest/zimdis`.
- **SharePoint collector** (stub) — scans the MCAZ ERD SharePoint library for new certificates. Swap the stub for a Microsoft Graph call.
- **Role-aware register** — ERD Assessor, GMP Inspector, PVCT Inspector, Manufacturer (Industry), Admin. Each sees only what's relevant.
- **Manufacturer login** — read-only commitment view, evidence upload (multer, files saved under `uploads/`), Mark-as-Submitted, and "Request report from EVR" workflow.
- **Real-time alerts + email flagging** — overdue and due-soon commitments auto-flagged; emails previewed and logged to the in-app outbox (swap for SMTP / Microsoft Graph in `index.js`).
- **CSV + JSON export** — for inspectorate weekly reports.
- **Drag-and-drop kanban** — Open → In Progress → Submitted → Completed.

## Project layout

```
post-approval-commitments-tracker/
├── index.js              # Express server + REST API + file-backed DB
├── package.json
├── .replit               # Replit run config
├── .gitignore
├── README.md
├── public/
│   └── index.html        # Single-file frontend (Tailwind via CDN, PDF.js via CDN)
├── uploads/              # Evidence files saved here at runtime (gitignored)
└── data.json             # Local DB fallback (gitignored, auto-seeded on first run)
```

## Run it locally

```bash
npm install
npm start
# open http://localhost:3000
```

First boot seeds 8 demo commitments across Cipla, Aurobindo, Varichem, Glenmark, Hetero, Dr. Reddy's, Datlabs, and CAPS — covering Stability, PV, Quality, Labelling, Manufacturing, and Variation, with a mix of Open / In Progress / Overdue.

## Deploy to Replit

1. Go to [replit.com](https://replit.com) → **Create Repl** → **Import from GitHub** (after step 3 of the GitHub section below) **or** **Upload folder** and pick this directory.
2. Replit auto-detects Node 20 from `.replit`. Click **Run**.
3. The webview shows PACT on port 3000. Replit gives you a public URL like `https://post-approval-commitments-tracker.<username>.repl.co`.
4. Optional: enable Replit Database for free persistent storage. PACT auto-detects `REPLIT_DB_URL` and uses Replit DB instead of `data.json`.

## Push to a GitHub repo

```bash
# from inside the post-approval-commitments-tracker folder
git init
git add .
git commit -m "Initial commit — PACT v0.1 prototype"
git branch -M main
gh repo create post-approval-commitments-tracker --private --source=. --remote=origin --push
```

If you don't have the `gh` CLI: create the repo manually on GitHub, then:

```bash
git remote add origin git@github.com:<your-username>/post-approval-commitments-tracker.git
git push -u origin main
```

## Connect Replit ↔ GitHub

In the Repl, open **Version Control** in the left sidebar → **Connect to GitHub** → pick the repo. Pulls and pushes happen from inside Replit thereafter.

## Roles (prototype)

The header role switcher sets these request headers, which `index.js` reads for audit:

| Header           | Value                                                |
|------------------|------------------------------------------------------|
| `X-PACT-Role`    | `ERD_ASSESSOR` / `GMP_INSPECTOR` / `PVCT_INSPECTOR` / `MANUFACTURER` / `ADMIN` |
| `X-PACT-Name`    | Display name for activity log                        |
| `X-PACT-Company` | Manufacturer company (only when role = Manufacturer) |

In production, an upstream SSO proxy (Azure AD / ADFS) sets these. **Do not trust frontend headers in a public deployment** — gate access at the network or auth-proxy layer.

## REST API

| Method | Path                       | Purpose                                                       |
|--------|----------------------------|---------------------------------------------------------------|
| GET    | `/api/health`              | Liveness check                                                |
| GET    | `/api/state`               | Current PACT state (commitments, reports, settings, outbox…) |
| PUT    | `/api/state`               | Replace PACT state (whole-document write)                     |
| POST   | `/api/evidence`            | Multipart upload of evidence files (multer; 25 MB max each)   |
| GET    | `/api/export.csv`          | CSV of the register                                           |
| POST   | `/api/harvest/zimdis`      | Stub — returns mock ZimDis rows                               |
| POST   | `/api/harvest/sharepoint`  | Stub — returns mock SharePoint rows                           |

## Real-integration TODOs

1. **ZimDis** — replace `ZIMDIS_MOCK` in `index.js` with a `fetch()` to your ZimDis endpoint using the API token from `process.env.ZIMDIS_TOKEN`.
2. **SharePoint** — replace `SP_MOCK` with a Microsoft Graph call (`/sites/.../drives/.../root/children`) using a service-principal token (`process.env.GRAPH_CLIENT_ID/SECRET/TENANT`).
3. **Email** — currently the outbox is in-app. Swap for nodemailer SMTP to MCAZ Exchange, or Graph `/users/{from}/sendMail`. Hook into the alerts loop.
4. **OCR for scanned PDFs** — the frontend flags scanned pages amber. For server-side OCR, add `tesseract.js` or call Azure Document Intelligence.
5. **Auth** — put the Repl behind an SSO proxy (e.g. Cloudflare Access tied to MCAZ AD) and validate `X-PACT-Role` server-side.
6. **Audit log** — `state.activity` is in-app. For compliance, mirror to a dedicated append-only log table.

## Licence

Internal MCAZ use. Not for redistribution.
