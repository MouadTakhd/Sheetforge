# SheetForge

Turn spreadsheets (XLSX, XLS, CSV, ODS) into clean data: JSON, SQL, XML or CSV.
Frontend, API and design system live in this one repository.

```
sheetforge/
├── apps/
│   ├── web/        React 19 + Vite + TanStack Router frontend   (@sheetforge/web)
│   └── api/        Symfony + API Platform backend (PHP 8.2, Postgres, S3/MinIO, Tesseract OCR)
├── packages/
│   └── ui/         Design system: tokens + components             (@sheetforge/ui)
├── compose.yaml    Runs the API stack (includes apps/api/compose.yaml)
├── package.json    Workspace scripts
└── pnpm-workspace.yaml
```

The API history from the old `Sheetforge-backend` repository is preserved under
`apps/api` (merged with `git subtree`).

## Run it locally

Requirements: Node 20+, pnpm 10, Docker.

```bash
pnpm install          # installs apps/web and packages/ui
pnpm api:up           # Postgres + API + MinIO via Docker (see apps/api/.env.example)
pnpm dev              # frontend on http://localhost:5173, /api proxied to the backend
```

The app needs the API: there is no demo mode. Sign up on http://localhost:5173/auth to create your account.

## Environment

| Where | Variable | Notes |
| --- | --- | --- |
| apps/web | `VITE_API_BASE_URL` | Full API URL **including `/api`** in production, `/api` locally (proxied). Build-time. |
| apps/web | `VITE_API_PROXY_TARGET` | Dev proxy target (defaults to the Render API). |
| apps/web | `VITE_SITE_URL` | Public origin for canonical and Open Graph URLs (defaults to `https://sheetforge-kohl.vercel.app`). Also update `public/robots.txt`, `public/sitemap.xml` and `index.html` if the domain changes. |
| apps/web | `VITE_WEB3FORMS_ACCESS_KEY` | Pro access request form. |
| apps/api | see `apps/api/.env.example` | Database, JWT keys, S3, CORS. |

## Deploy

**Frontend (Vercel):** Project → Settings → Build & Deployment → Root Directory = `apps/web`.
Vercel detects the pnpm workspace and installs from the root lockfile. `apps/web/vercel.json` keeps the SPA rewrites.

**API (Render):** point the service at this repository with Root Directory = `apps/api`
(Dockerfile path `apps/api/Dockerfile`). Environment variables are unchanged.

## Design system

`packages/ui` is the "spreadsheet-native" design system: paper surfaces, ink text, hairline
grid lines, cell references and one cobalt accent. See [packages/ui/README.md](packages/ui/README.md).
