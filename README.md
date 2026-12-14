<div align="center">
  <img src="frontend/public/icons/koshi-logo.png" alt="Koshi Agri-Sync Logo" width="120" />
  <h1>Koshi Agri-Sync &amp; E-Krishi Pass</h1>
  <p>
    <strong>Version <code>v1.0.0-mvp</code></strong> &middot;
    Sovereign B2G + B2B Digital Agricultural Supply Chain, Local OCR KYC, and Municipal Transit Revenue System for <strong>Koshi Province, Nepal</strong>.
  </p>
</div>

---

## Tech Stack & Versions

| Layer | Technology | Version |
|---|---|---|
| **Frontend / PWA** | Next.js (App Router + Serwist PWA) | `15.1.3` |
| **UI & State** | React, Tailwind CSS, Zustand, Dexie (IndexedDB) | `React 19.0.0` / `Dexie 4.0.10` |
| **Backend API** | FastAPI + Uvicorn + Pydantic | `FastAPI 0.115.6` / `Python 3.12` |
| **Database** | PostgreSQL + PostGIS + SQLAlchemy + Alembic | `PostgreSQL 16` / `PostGIS 3.4` |
| **Cache & OTP** | Redis + Brevo SMTP (`EMAIL_VERIFY` / `FORGOT_PASSWORD`) | `Redis 7` |
| **Local OCR** | OpenCV + PaddleOCR (`en` &amp; Devanagari `ne`, offline-only) | `PaddleOCR 2.9.1` / `PaddlePaddle 2.6.2` |
| **Reverse Proxy** | Nginx (gzip + hardened HTTP security headers) | `1.27-alpine` |

---

## Architecture Highlights
- **Data Sovereignty**: 100% on-premise Dockerized PostgreSQL 16 + PostGIS, Redis, FastAPI, and local OpenCV + PaddleOCR (`ne`/`en`). Zero citizen IDs leave Nepal.
- **Offline-First PWA**: Next.js 15 + Serwist + IndexedDB (`Dexie.js`) + client-side WebCrypto HMAC-SHA256 QR generation, syncing idempotently via `POST /api/v1/sync/batch`.
- **Bilingual First-Class UI**: Instant `EN | नेपाली` toggle with `Noto Sans Devanagari` and Bikram Sambat (`BS`) / `AD` dual dates.
- **Role-Wise Separation**:
  - **Frontend**: `frontend/src/app/(desktop-web)/{admin,super-admin,wholesaler}` and `frontend/src/app/(mobile-pwa)/{operator,inspector}`
  - **Backend**: `backend/app/api/v1/{auth,governance,kyc_ocr,super_admin,sync,transit_pass,weighing,wholesale}.py` protected by `require_roles(...)`.

---

## Quick Start (Docker Compose + Nginx)

```bash
cp .env.example .env
docker compose up -d --build
docker exec koshi_agrisync_backend alembic upgrade head
docker exec koshi_agrisync_backend python -m app.db.seed_koshi
```

### Service Ports & Endpoints
- **Nginx Reverse Proxy (Recommended):** `http://localhost:8080/login` (routes `/` &rarr; frontend, `/api/` &amp; `/health` &rarr; backend)
- **Frontend (Direct):** `http://localhost:3000`
- **Backend API Docs (Direct):** `http://localhost:8000/docs`

---

## Unified Login & Demo Accounts

All roles sign in at `/login` (`http://localhost:8080/login` or `http://localhost:3000/login`) and are automatically routed to their role workspace.

**Default Password:** `Koshi@2083`

| Role | Email | Phone | Route | Hub / Gate |
|---|---|---|---|---|
| `OPERATOR` | `operator.laligurans@agrisync.koshi.gov.np` | `9800000001` | `/operator` | Basantapur Krishi Sahakari (Laligurans W-3) |
| `INSPECTOR` | `inspector.bhedetar@agrisync.koshi.gov.np` | `9800000002` | `/inspector` | Bhedetar Exit Gate #1 |
| `MUNICIPAL_ADMIN` | `admin.laligurans@koshi.gov.np` | `9800000003` | `/admin` | Laligurans Municipal Office |
| `WHOLESALER` | `trader@koshiagro.com.np` | `9800000004` | `/wholesaler` | Dharan Krishi Upaj Bazar |
| `SUPER_ADMIN` | `superadmin@agrisync.koshi.gov.np` | `9800000005` | `/super-admin` | Koshi Provincial IT &amp; Governance Hub |

---

## Testing & Verification

```bash
docker exec koshi_agrisync_backend python -m pytest -v
```

- `test_qr_hmac_tamper_detection` &mdash; HMAC-SHA256 QR signing &amp; tamper rejection
- `test_offline_batch_sync_idempotency` &mdash; Offline batch sync idempotency
- `test_rbac_isolation` &mdash; Cross-role access control (`403` enforcement)
- `test_brevo_otp_security_and_forgot_password` &mdash; Salted SHA-256 OTP, 60s rate limit &amp; password reset
- `test_single_doc_ocr_90_percent_confidence_gate` &mdash; 90% OCR confidence gate

---

## Changelog

### `v1.0.0-mvp`
- Added hardened Nginx reverse proxy (`nginx/nginx.conf`) with gzip compression and security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`).
- Added `SUPER_ADMIN` demo seed user and `/login` quick-fill integration.
- Fixed Python 3.12 `setuptools` dependency for local PaddleOCR and UUID parsing in RBAC middleware.
- Verified all 5 backend `pytest` cases, Brevo SMTP OTP dispatch, and local PaddleOCR KYC auto-complete.
