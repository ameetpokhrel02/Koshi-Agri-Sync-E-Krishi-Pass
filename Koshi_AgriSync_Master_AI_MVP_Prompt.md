# MASTER AI SYSTEM & ARCHITECTURAL BLUEPRINT: KOSHI AGRI-SYNC & E-KRISHI PASS
# Target Environment: AI Coding Agents (Cursor, Windsurf, Google AI Studio, Claude Code, v0, Stitch)
# Project Domain: Sovereign B2G + B2B Digital Agricultural Supply Chain & Municipal Revenue System (Koshi Province, Nepal)
# Tech Stack: Next.js 15 (App Router + Offline-First PWA) + FastAPI (Python 3.12) + PostgreSQL 16 + PostGIS + Local PaddleOCR + Docker Compose

================================================================================
SECTION 1: SYSTEM ROLE & EXECUTION DIRECTIVE
================================================================================
Act as a Principal Full-Stack Software Architect, Civic-Tech Product Designer, and DevOps Engineer.
Your mission is to build the complete, production-ready MVP for "Koshi Agri-Sync & E-Krishi Pass" — a sovereign digital agricultural supply chain, automated KYC, and municipal transit revenue platform designed for the 137 municipalities of Koshi Province, Nepal (connecting hill collection centers like Basantapur/Laligurans, Dhankuta, and Ilam to Terai wholesale markets in Itahari, Dharan Krishi Upaj Bazar, Biratnagar, and Birtamode).

CRITICAL ARCHITECTURAL RULES:
1. DATA SOVEREIGNTY: Zero citizen ID images (Citizenship/PAN/NID) or municipal tax ledgers may be sent to foreign third-party cloud APIs. All OCR, database storage, and cryptographic signing must run 100% locally inside Docker containers hosted in Nepal.
2. OFFLINE-FIRST RESILIENCE: Rural hill collection centers experience frequent internet and power outages. The `OPERATOR` and `INSPECTOR` mobile PWA routes MUST work 100% offline using IndexedDB (`Dexie.js`) and client-side cryptographic QR generation, automatically syncing via an idempotent batch endpoint (`POST /api/v1/sync/batch`) when connectivity returns.
3. BILINGUAL FIRST-CLASS SUPPORT: Every screen, receipt, SMS alert, and PDF report must seamlessly toggle between English (`EN`) and Nepali (`नेपाली` Devanagari) with dual Bikram Sambat (`BS`, e.g., `2083-08-28`) and Gregorian (`AD`) dates.

================================================================================
SECTION 2: VISUAL DESIGN SYSTEM, COLOR TOKENS & TYPOGRAPHY
================================================================================
Aesthetic Direction: "Civic Sovereignty meets Modern Agri-Tech" — High-contrast, glare-free outdoor usability for cooperative operators and highway inspectors, combined with institutional government trust.

2.1 COLOR PALETTE (CSS VARIABLES & TAILWIND TOKENS):
- `--brand-sovereign-green`: `#14532D` (Primary Brand / Action: Main CTAs like "Generate QR E-Krishi Pass", active navigation tabs, agri-trust badges)
- `--brand-civic-crimson`: `#B91C1C` (Sovereignty & Official Seal Accent: Top institutional municipal bar, official verification seals, revenue alerts, Nepal government crest accents)
- `--brand-governance-navy`: `#1E3A8A` (Data-Residency & Executive Audit: Sovereignty shield badges, executive governance headers)
- `--brand-terai-amber`: `#D97706` (Offline / Sync Warning & Grade B: Offline queue pill, OCR low-confidence field highlight, Grade-B crop badges)
- `--status-verified`: `#15803D` (Verified Success: Check-post "TAX PAID • VERIFIED" banner, KYC verified checkmarks)
- `--status-danger`: `#DC2626` (Alert / Unregistered: Flagged transit vehicles, invalid/tampered QR signatures)
- `--surface-canvas`: `#F8FAFC` (App Background: Glare-free slate-white canvas for outdoor sunlight readability)
- `--surface-card`: `#FFFFFF` (Elevated Cards & Modals: Crisp white surfaces with `1px solid #E2E8F0` border)
- `--ink-primary`: `#0F172A` (Primary Text & Numbers: AAA contrast slate-black for crop weights, NPR amounts, and farmer names)
- `--ink-secondary`: `#475569` (Labels & Metadata: Form labels, timestamps, secondary subtitles)

2.2 BILINGUAL TYPOGRAPHY & SCALE:
- English Headings & UI: `'Plus Jakarta Sans'`, sans-serif (Weights: 600 SemiBold, 700 Bold)
- Nepali (Devanagari) UI & Body: `'Noto Sans Devanagari'`, sans-serif (Weights: 400 Regular, 500 Medium, 700 Bold — generous line-height `1.6` to prevent *matra* clipping)
- Monospace (Weights, Currency, QR IDs): `'JetBrains Mono'`, monospace with `font-variant-numeric: tabular-nums` (for `245.50 kg`, `NPR 4,85,200`, `KSH-2083-0894`)
- Type Scale:
  - H1 Page Title: `24px` (`1.5rem`), Bold, `-0.02em` tracking
  - H2 Section Header: `18px` (`1.125rem`), SemiBold
  - H3 Card Title: `15px` (`0.9375rem`), SemiBold
  - Body / Form Inputs: `14px` (`0.875rem`) desktop / `16px` (`1rem`) mobile (prevents mobile auto-zoom; touch targets `min-height: 48px`)
  - KPI Metric Display: `28px` (`1.75rem`), Bold, `JetBrains Mono`

================================================================================
SECTION 3: 5 USER ROLES, RBAC & UI LAYOUT TOPOLOGY
================================================================================
Global Top Sovereignty Bar (`48px` height across all authenticated workspaces):
- Left: Municipal Emblem + Koshi Agri-Sync Logo + `"नेपाल सरकार | कोशी प्रदेश — [Municipality Name]"`
- Center: Sovereignty Data-Residency Badge (`"Hosted in Nepal • Local Govt Ledger"`) + Real-Time Sync Status Pill (`"Online • Synced"` in `#15803D` vs. `"Offline Mode • X Queued"` in `#D97706`)
- Right: Instant `EN | नेपाली` Language Toggle + User Role Profile Badge

ROLE 1: COLLECTION CENTER / COOPERATIVE OPERATOR (`role: OPERATOR` — Mobile Offline PWA)
- Profile Binding: Tied to a specific cooperative & ward (e.g., Basantapur Krishi Sahakari, Laligurans Ward 3).
- Workspace (`/(mobile-pwa)/operator` & `/operator/kyc`):
  1. Smart KYC & Document OCR Screen: Capture/upload Nepali Citizenship (`नागरिकता`), PAN Card, or National ID (`NID`). Local `PaddleOCR + OpenCV` extracts Full Name (Nepali & English), Citizenship/PAN No., District, Municipality, and Ward No., highlighting low-confidence fields in Amber for 1-tap human verification.
  2. Offline Collection POS Screen: Quick farmer lookup (phone/ID), crop selector (Large Cardamom / अलैंची, Ginger / अदुवा, Akabare Chili / अकबरे खुर्सानी, Cabbage, Seed Potato), Quality Grade selector (`Grade A`, `Grade B`, `Grade C`), large tactile `48px` net weight input (`kg`) with tare/zero controls, auto-calculation of value and municipal export fee (`0.5%–0.6%`), and active vehicle load manifest builder (`Ko 1 Kha 4521 -> Dharan Krishi Bazar`).
  3. Cryptographic QR E-Krishi Pass Generator: Issues an HMAC-SHA256 signed QR Chalani pass offline and queues an automated Nepali SMS receipt for the farmer.

ROLE 2: MUNICIPAL TAX & CHECK-POST INSPECTOR (`role: INSPECTOR` — Mobile Offline PWA)
- Profile Binding: Tied to a highway exit checkpoint (e.g., Bhedetar Exit Gate #1, Jorpati Check-Post).
- Workspace (`/(mobile-pwa)/inspector`):
  1. Shift KPI Strip: Vehicles Scanned Today, Transit Tax Verified (`NPR`), Flagged/Alert Vehicles.
  2. Live Camera QR Scanner (`html5-qrcode`): Scans QR E-Krishi Pass in `<2 seconds`, verifies HMAC cryptographic signature offline/online, and displays an instant Digital Pass Verification Card (`TAX PAID • VERIFIED` in `#15803D` or `UNREGISTERED • FLAGGED` in `#DC2626`).
  3. One-Tap Actions: `"Approve Exit"` (logs GPS + timestamp) or `"Flag / Issue Spot-Tax"` (records unregistered/overloaded cargo directly to the Municipal Admin audit ledger).

ROLE 3: MUNICIPAL EXECUTIVE & IT ADMIN (`role: MUNICIPAL_ADMIN` — Desktop Responsive Web)
- Profile Binding: Tied to all wards of a municipality (Mayor, CAO, Agriculture Section Head, IT Officer).
- Workspace (`/(desktop-web)/admin`):
  1. Executive KPI Strip: Total Agri Dispatch (`MT`), Municipal Transit Revenue Collected (`NPR`, `0% Leakage`), Active Cooperatives & Check-Posts, Verified Subsidy-Eligible Farmers.
  2. Interactive PostGIS Ward-Wise Crop & Revenue Heatmap (`Leaflet` + `GeoJSON` ward boundaries).
  3. Governance Controls: Approve new cooperatives/inspectors, configure crop-wise municipal tax rates, and export official Audit PDF/CSV reports.

ROLE 4: TERAI WHOLESALE BUYER / TRADER (`role: WHOLESALER` — Desktop Responsive Web)
- Profile Binding: Tied to a PAN/VAT-registered trading firm in Itahari, Dharan, Biratnagar, or Birtamode.
- Workspace (`/(desktop-web)/wholesaler`):
  1. Live Incoming Hill Supply Feed: Real-time trucks en route from hill municipalities showing Crop, Grade, Tonnage, Origin Ward, Verified E-Krishi Pass status, and ETA.
  2. Pre-Bid & Lot Reservation Drawer: Allows wholesalers to reserve specific trucklots or place advance bids before arrival, cutting middlemen layers.

ROLE 5: LOCAL FARMER (`Beneficiary` — Zero-App SMS & Thermal Receipt)
- Interacts via automated Nepali Unicode SMS alerts and printed thermal receipts containing weighed quantity, grade, rate, and verifiable transaction ID for subsidized agricultural loans (ISMIS).

================================================================================
SECTION 4: REPOSITORY DIRECTORY STRUCTURE (MONOREPO)
================================================================================
koshi-agrisync/
├── docker-compose.yml
├── .env.example
├── Makefile
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── alembic/versions/
│   └── app/
│       ├── main.py
│       ├── core/{config.py,security.py,rbac.py}
│       ├── db/{session.py,seed_koshi.py}
│       ├── models/{user.py,farmer.py,harvest.py,transit_pass.py,checkpost_log.py}
│       ├── schemas/
│       ├── api/v1/{router.py,auth.py,kyc_ocr.py,weighing.py,transit_pass.py,sync.py,wholesale.py,governance.py}
│       └── services/{ocr_service.py,qr_service.py,sms_service.py}
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── next.config.mjs
    ├── public/{manifest.json,icons/,locales/{en.json,ne.json}}
    └── src/
        ├── app/
        │   ├── layout.tsx
        │   ├── (auth)/login/page.tsx
        │   ├── (mobile-pwa)/{operator/{page.tsx,kyc/page.tsx},inspector/page.tsx}
        │   └── (desktop-web)/{admin/page.tsx,wholesaler/page.tsx}
        ├── components/{layout/{SovereigntyHeader.tsx,RoleSidebar.tsx},kyc/IdScannerCard.tsx,pos/{WeighingPad.tsx,KrishiPassModal.tsx},map/WardHeatmap.tsx}
        ├── lib/{offline-db.ts,sync-engine.ts,offline-qr.ts,api-client.ts}
        └── store/useAppStore.ts

================================================================================
SECTION 5: DATABASE SCHEMA (POSTGRESQL 16 + POSTGIS)
================================================================================
Implement the following SQLAlchemy + GeoAlchemy2 tables with Alembic migrations:

1. `municipalities`: `id (UUID PK)`, `name_en`, `name_ne`, `district_en`, `district_ne`, `province` (default `'Koshi'`), `code` (unique, e.g., `'KSH-THR-LAL'`), `boundary (Geometry('MULTIPOLYGON', 4326))`, `created_at`.
2. `users`: `id (UUID PK)`, `full_name_en`, `full_name_ne`, `phone` (unique), `password_hash`, `role` (ENUM: `'OPERATOR'`, `'INSPECTOR'`, `'MUNICIPAL_ADMIN'`, `'WHOLESALER'`), `municipality_id (FK)`, `ward_no (INT NULL)`, `hub_or_gate_name`, `pan_vat_no (NULL)`, `is_verified (BOOL)`, `created_at`.
3. `farmers`: `id (UUID PK)`, `full_name_en`, `full_name_ne`, `citizenship_no` (unique index), `pan_no (NULL)`, `phone`, `municipality_id (FK)`, `ward_no (INT)`, `kyc_verified (BOOL)`, `ocr_confidence (FLOAT)`, `id_doc_hash (VARCHAR(64))`, `created_by (FK users.id)`, `created_at`.
4. `harvest_entries`: `id (UUID PK)`, `client_uuid (UUID UNIQUE)` (for idempotent offline sync), `farmer_id (FK)`, `operator_id (FK)`, `municipality_id (FK)`, `ward_no (INT)`, `crop_type` (ENUM: `'CARDAMOM'`, `'GINGER'`, `'AKABARE'`, `'CABBAGE'`, `'POTATO'`, `'OTHER'`), `grade` (ENUM: `'A'`, `'B'`, `'C'`), `net_weight_kg (NUMERIC(10,2))`, `rate_per_kg (NUMERIC(10,2))`, `total_value_npr (NUMERIC(12,2))`, `transit_pass_id (FK NULL)`, `recorded_at_bs (VARCHAR(16))`, `recorded_at (TIMESTAMPTZ)`.
5. `transit_passes`: `id (UUID PK)`, `chalani_code (VARCHAR(32) UNIQUE)` (e.g., `'KSH-2083-0894'`), `client_uuid (UUID UNIQUE)`, `municipality_id (FK)`, `origin_ward (INT)`, `operator_id (FK)`, `vehicle_no (VARCHAR(32))`, `driver_name`, `driver_phone`, `destination_hub` (e.g., `'Dharan Krishi Bazar'`), `total_weight_kg (NUMERIC(10,2))`, `municipal_tax_npr (NUMERIC(10,2))`, `tax_paid (BOOL)`, `hmac_signature (TEXT)`, `status` (ENUM: `'ISSUED'`, `'VERIFIED_EXIT'`, `'FLAGGED'`, `'DELIVERED'`), `issued_at (TIMESTAMPTZ)`.
6. `checkpost_logs`: `id (UUID PK)`, `transit_pass_id (FK NULL)`, `inspector_id (FK)`, `gate_name`, `scan_result` (ENUM: `'VERIFIED'`, `'UNREGISTERED_FLAG'`, `'WEIGHT_MISMATCH'`, `'INVALID_QR'`), `spot_tax_collected_npr (NUMERIC(10,2) DEFAULT 0)`, `notes`, `location (Geometry('POINT', 4326))`, `scanned_at (TIMESTAMPTZ)`.
7. `wholesale_bids`: `id (UUID PK)`, `transit_pass_id (FK)`, `wholesaler_id (FK)`, `offered_rate_per_kg (NUMERIC(10,2))`, `total_bid_npr (NUMERIC(12,2))`, `status` (ENUM: `'PENDING'`, `'ACCEPTED'`, `'COMPLETED'`), `created_at`.

================================================================================
SECTION 6: CORE API ENDPOINTS & IMPLEMENTATION SPECS
================================================================================
Build these FastAPI `/api/v1` endpoints with strict Pydantic v2 validation and RBAC dependency injection:

1. `POST /api/v1/auth/login` & `POST /api/v1/auth/verify-otp` -> Returns JWT access/refresh tokens + user role & municipality metadata.
2. `POST /api/v1/kyc/extract-id` (`role: OPERATOR | MUNICIPAL_ADMIN`):
   - Accepts `multipart/form-data` image (`Citizenship` / `PAN` / `NID`).
   - Uses `OpenCV` (grayscale, adaptive thresholding, deskew) + `PaddleOCR(lang='ne')` & `PaddleOCR(lang='en')` locally.
   - Extracts `full_name_ne`, `full_name_en`, `citizenship_no` (regex `\d{2}-\d{2}-\d{2}-\d{5}`), `pan_no` (regex `\d{9}`), `district`, `municipality`, `ward_no`, plus per-field confidence scores.
3. `POST /api/v1/sync/batch` (`role: OPERATOR | INSPECTOR`):
   - Accepts batched offline records (`farmers`, `harvest_entries`, `transit_passes`, `checkpost_logs`) created in IndexedDB while offline.
   - Uses `client_uuid` `ON CONFLICT DO NOTHING` for 100% idempotent syncing without duplicate entries.
4. `POST /api/v1/passes/generate` & `POST /api/v1/passes/verify` (`OPERATOR` / `INSPECTOR`):
   - Generates/validates HMAC-SHA256 payload: `HMAC(SECRET_KEY, f"{chalani_code}|{vehicle_no}|{total_weight_kg}|{municipal_tax_npr}")`.
   - Triggers async Nepali Unicode SMS to farmer's phone upon harvest entry.
5. `GET /api/v1/wholesale/live-feed` & `POST /api/v1/wholesale/bid` (`WHOLESALER`):
   - Streams active `ISSUED` and `VERIFIED_EXIT` transit passes heading to Terai markets and handles lot reservations.
6. `GET /api/v1/governance/dashboard` & `GET /api/v1/governance/export-audit` (`MUNICIPAL_ADMIN`):
   - Aggregates ward-wise tonnage, municipal revenue, active hubs, and generates downloadable CSV/PDF audit ledgers.

================================================================================
SECTION 7: DOCKER COMPOSE & STEP-BY-STEP BUILD INSTRUCTIONS
================================================================================
1. `docker-compose.yml` Services:
   - `db`: `postgis/postgis:16-3.4-alpine` (persistent volume `pgdata`, healthcheck `pg_isready`)
   - `redis`: `redis:7-alpine` (for background SMS & async task queue)
   - `backend`: FastAPI Uvicorn server on port `8000` (with pre-cached PaddleOCR Devanagari/English models inside the image so offline containers never download weights at runtime)
   - `frontend`: Next.js 15 standalone production build on port `3000`
2. Build Order for AI Coding Agent:
   - Step 1: Generate `docker-compose.yml`, `.env.example`, `backend/requirements.txt`, and `frontend/package.json`.
   - Step 2: Implement SQLAlchemy + PostGIS models, Alembic migration, and `seed_koshi.py` (pre-populating Laligurans Municipality, Dhankuta, Ilam, Itahari, Dharan, Biratnagar, Birtamode, and demo accounts for all 4 active roles).
   - Step 3: Implement FastAPI `ocr_service.py`, `qr_service.py`, `rbac.py`, and all `/api/v1` endpoints.
   - Step 4: Configure Next.js `manifest.json`, `Serwist` service worker, `Dexie.js` (`offline-db.ts`), and `sync-engine.ts`.
   - Step 5: Build the `SovereigntyHeader` (with `#14532D` Forest Green & `#B91C1C` Civic Crimson theme, `EN/नेपाली` switcher, and sync status pill) and all 4 role-specific dashboards (`Operator POS + OCR`, `Inspector QR Verifier`, `Municipal Admin Dashboard + PostGIS Map`, and `Wholesaler Mandi Board`).
   - Step 6: Provide `Pytest` verification tests for offline batch sync idempotency, QR HMAC tamper detection, and RBAC isolation.
