# Phase 6 Audit Report: Advocate Onboarding & BCI Rule 36 Factual Directory

**Project:** LegalConnect Production  
**Phase:** Phase 6 — Real Advocate Onboarding + Directory  
**Standard:** CalmStacks Agent Factory • BCI Rule 36 Compliance • DPDP Act 2023  
**Date:** October 22, 2026  
**Auditor:** CalmStacks Multi-Agent Factory (Architect & Compliance)  
**Branch:** `feat/phase6-advocate-onboarding-directory`  
**Base Commit:** `d62709feb89c023518615df736117b2a631399cd`

---

## 1. Executive Summary & Objective

The objective of Phase 6 is to deliver a production-ready advocate onboarding and factual directory system compliant with **Bar Council of India (BCI) Rule 36 (Part VI, Chapter II, Section IV of BCI Rules)** and the **Advocates Act, 1961**.

Under BCI Rule 36, an advocate is prohibited from soliciting work or advertising, either directly or indirectly. The directory must strictly serve as a factual, non-commercial public roll of verified practitioners. It must never feature:
- Paid placements, sponsorships, or commercial rankings
- Star ratings, client reviews, or testimonials
- Success rates, win percentages, or outcome guarantees
- Comparative superlatives ("top advocate", "best lawyer", "specialist")
- Lead auctions, bidding, or client referral fees
- Priority sorting based on subscription tiers or advertising budgets

This audit inspects the current repository state across the backend, database contracts, frontend, authentication, and security middleware to establish what exists, what gaps remain, and the exact additive delta required.

---

## 2. Existing Schema & Data Model Audit

### 2.1 The `advocates` Table
Located in `contracts/schema.sql` (lines 164–180):
```sql
CREATE TABLE IF NOT EXISTS advocates (
    id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bar_enrolment_no VARCHAR(64) UNIQUE NOT NULL,
    bar_state VARCHAR(64) NOT NULL,
    enrolment_date DATE NOT NULL,
    primary_court VARCHAR(255) NOT NULL,
    admitted_courts TEXT[] NOT NULL DEFAULT '{}',
    academic_degrees TEXT[] NOT NULL DEFAULT '{}',
    practice_areas TEXT[] NOT NULL DEFAULT '{}',
    languages_spoken TEXT[] NOT NULL DEFAULT '{}',
    verification_status verification_status_enum NOT NULL DEFAULT 'PENDING',
    verified_at TIMESTAMP WITH TIME ZONE,
    subscription_plan VARCHAR(32) NOT NULL DEFAULT 'SOLO_SAAS_MONTHLY',
    is_accepting_matters BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 2.2 The `bar_enrolments` Table
Located in `contracts/schema.sql` (lines 182–189):
```sql
CREATE TABLE IF NOT EXISTS bar_enrolments (
    id SERIAL PRIMARY KEY,
    enrolment_no VARCHAR(64) UNIQUE NOT NULL,
    state_bar_council VARCHAR(64) NOT NULL,
    advocate_name VARCHAR(255) NOT NULL,
    is_valid BOOLEAN NOT NULL DEFAULT FALSE,
    checked_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 2.3 Existing Verification Status Enum
In `contracts/schema.sql` (lines 110–116):
```sql
CREATE TYPE verification_status_enum AS ENUM (
    'PENDING',
    'VERIFIED',
    'REJECTED',
    'SUSPENDED'
);
```
**Gap Identified:**  
The required workflow specified in Phase 6 requires intermediate statuses: `DRAFT` → `SUBMITTED` → `PENDING_REVIEW` → (`NEEDS_MORE_INFORMATION` ↔ `RESUBMITTED`) / `REJECTED` / `VERIFIED` / `SUSPENDED`.  
In PostgreSQL, extending `verification_status_enum` or creating an `advocate_verification_events` audit table with structured reasons is necessary.

### 2.4 Verification Documents Gap
Currently, `evidence_documents` stores matter-linked evidence documents (`matter_id UUID REFERENCES matters(id)`). Advocates submitting Bar Council certificates, State Bar identity cards, or degree certificates during onboarding are not yet associated with a matter.
Therefore, an additive table `advocate_verification_documents` is required, which links directly to `advocates(id)` and stores document hashes, private S3/vault keys, MIME types, and admin review flags without exposing them publicly.

---

## 3. Existing API & Server Routes Audit

### 3.1 Advocate Registration & Authentication
In `backend/src/server.js` (lines 201–305):
- Route: `POST /auth/register-advocate` (and `/v1/auth/register-advocate`)
- Validates password strength, email uniqueness, and `bar_enrolment_no` uniqueness (`SELECT id FROM advocates WHERE bar_enrolment_no = $1`).
- Creates user with role `ADVOCATE`.
- Creates `advocates` entry with `verification_status = 'PENDING'` and `is_accepting_matters = FALSE`.
- Creates auth session, returns JWT token, and logs `AUTH_REGISTER_SUCCESS` in `audit_ledger`.
- **Finding:** Already functional, handles transactions, hashes credentials, and seeds initial state. Needs enhancement for supporting structured document references and initial profile attributes.

### 3.2 Directory Endpoints
In `backend/src/modules/advocates.js`:
- `GET /advocates`:
  - Query parameters: `court`, `practiceArea`, `language`, `barState`.
  - **CRITICAL DEFECT IDENTIFIED:** The query currently filters `WHERE u.is_active = TRUE`, but omits `a.verification_status = 'VERIFIED'`. Unverified or rejected advocates currently leak into the query response if active! Must strictly enforce `a.verification_status = 'VERIFIED'` server-side.
  - Sorting: Uses `ORDER BY a.enrolment_date ASC`. Complies with BCI Rule 36 natural chronological ordering.
- `GET /advocates/:id`:
  - Returns factual profile. Must enforce that unverified advocates cannot be queried by litigants or public seekers (only by admin or the advocate owner themselves).
- `POST /advocates/verify`:
  - Upserts advocate verification details, setting `verification_status = 'PENDING'`.

### 3.3 Admin Verification Endpoints
In `backend/src/modules/admin.js`:
- `GET /admin/advocates`:
  - Lists advocates filtered by status.
- `PATCH /admin/advocates/:id/verification`:
  - Updates verification status (`VERIFIED`, `REJECTED`, `SUSPENDED`, `REVOKED`, `PENDING`).
  - Records `UPDATE_ADVOCATE_VERIFICATION` in `audit_ledger`.
  - Dispatches notification to advocate.
  - **Gap Identified:** Does not currently support structured rejection reasons (`rejectionReason`) or structured requests for more information (`missingInformation` / `infoRequestNotes`).
  - Dedicated endpoints requested in specification:
    - `POST /admin/advocates/:id/approve`
    - `POST /admin/advocates/:id/reject`
    - `POST /admin/advocates/:id/request-information`
    - `POST /admin/advocates/:id/suspend`

### 3.4 Advocate Matter Authorization (Anti-IDOR)
In `backend/src/auth.js` (lines 387–391):
- `authorizeMatterAccess` enforces that advocates cannot enter any matter workspace or execute workflows unless `req.user.verification_status === 'VERIFIED'`.
- `matters.assignAdvocateToMatter` enforces that only advocates with `verification_status = 'VERIFIED'` can be assigned to a matter.
- **Finding:** Robust, complete, and prevents unverified advocates from gaining access to client matters or evidence.

---

## 4. Frontend & Client-Side Audit

### 4.1 Advocate Registration Modal
In `frontend/index.html` (lines 2279–2374):
- Modal `#advocateRegisterModal` includes: Full Name, Email, Mobile, Password, Bar Enrolment Number, State Bar Council, Enrolment Year, Primary Court Forum, Practice Areas, and Languages.
- **Gap:** Missing file upload inputs for Bar Council Enrolment Certificate / State Bar ID card.

### 4.2 Advocate Workspace Panel
In `frontend/index.html` (lines 1321–1641):
- `#advocatePendingContainer` exists with amber badge, waiting notice, and submitted profile overview.
- `#advocateVerifiedContainer` exists with priority matter queue and AI brief review.
- **Gap:**
  - No container for `NEEDS_MORE_INFORMATION` state allowing the advocate to review admin feedback, upload missing documents, or correct fields.
  - No container for `REJECTED` state explaining the rejection reason and providing support recourse.

### 4.3 Admin Advocate Queue
In `frontend/index.html` (lines 1805–1844):
- `#advocateVerificationBody` displays static sample rows.
- In `frontend/js/app.js`, `verifyAdvocate(advId, status)` only changes static DOM elements locally instead of invoking `LC_API.setAdvocateVerification(...)` or the dedicated admin endpoints.
- **Required Upgrade:**
  - Real dynamic loading of pending advocates via `LC_API.listAdvocatesAdmin({ status: 'PENDING' })` or `PENDING_REVIEW`.
  - Action buttons to Approve, Reject (with reason prompt/modal), and Request Info (with input prompt/modal).
  - Ability to view submitted verification documents and enrolment details.

### 4.4 Public Advocate Directory
In `frontend/index.html` (lines 1261–1315):
- Filter bar with: Practice Area, Language, Availability, Format/Mode, Court.
- In `frontend/js/app.js`, `this.advocates` was initialized with static mock records.
- **Required Upgrade:**
  - Load advocates from real backend API: `LC_API.listAdvocates(...)`.
  - Ensure zero marketing, zero reviews, zero star ratings, zero sponsored tags.
  - Pure factual representation: Name, Enrolment Year/Number, State Bar, Primary Court, Practice Areas, Languages, Consultation Formats.
  - Deterministic non-commercial ordering.

---

## 5. BCI Rule 36 Compliance Assessment

| Compliance Area | BCI Rule 36 Requirement | LegalConnect Status | Action Required |
|---|---|---|---|
| **No Solicitation / Advertising** | Zero promotion, testimonials, awards, or self-praise | Compliant (0 reviews, 0 ratings) | Verify UI text eliminates any promotional adjectives |
| **No Paid Placement** | No advocate may pay for ranking or prominence | Fully Compliant | Enforce chronological / deterministic sorting server-side |
| **No Commercial Badges** | No "Top Advocate", "Best Lawyer", or "Gold Member" badges | Fully Compliant | Verified badge denotes factual State Bar enrolment cross-check only |
| **Factual Disclosures** | Name, enrolment, degrees, courts, practice areas, contact | Supported in schema | Populate and display accurately from DB |
| **Public Discovery Filter** | Only verified advocates discoverable | Defect in `listAdvocates` | Add `AND a.verification_status = 'VERIFIED'` to SQL query |

---

## 6. Implementation Plan & Work Breakdown

1. **Step 2 & 22 (Database & Migration):**
   - Author additive, PostgreSQL 18-compatible, reversible migration `20261022_005_advocate_onboarding_verification.sql` and companion `_down.sql`.
   - Update `verification_status_enum` or add support for `PENDING_REVIEW`, `NEEDS_MORE_INFORMATION`, `RESUBMITTED`.
   - Create `advocate_verification_documents` table for storing private onboarding documents (Bar Council ID, Enrolment Certificate) with SHA-256 digests and private S3 keys.
   - Create `advocate_verification_events` audit table for recording state transitions, admin reviewers, structured reasons, and missing info requests.
   - Add database indexes on `(verification_status, enrolment_date)`, `bar_state`, `primary_court`, and GIN indexes for array columns `practice_areas`, `languages_spoken`.
   - Update `contracts/schema.sql`, `contracts/api.yaml`, and `contracts/types.ts`.

2. **Step 3, 4, 5 & 16 (Backend APIs):**
   - In `backend/src/modules/advocates.js`:
     - Fix `listAdvocates` to strictly require `a.verification_status = 'VERIFIED'` and deterministic ordering (`ORDER BY a.enrolment_date ASC, a.bar_enrolment_no ASC`).
     - Enhance `getAdvocateProfile` to restrict unverified profiles to owner or admin.
     - Add `GET /advocates/me` and `PATCH /advocates/me` for profile inspection and updates.
     - Add `POST /advocates/me/documents` and `GET /advocates/me/documents` for uploading Bar credentials into private vault.
     - Add `POST /advocates/me/submit` to transition from `DRAFT` or `NEEDS_MORE_INFORMATION` to `PENDING_REVIEW`.
   - In `backend/src/modules/admin.js`:
     - Implement dedicated routes:
       - `POST /admin/advocates/:id/approve`
       - `POST /admin/advocates/:id/reject` (structured reason required)
       - `POST /admin/advocates/:id/request-information` (structured missing items required)
       - `POST /admin/advocates/:id/suspend`
       - `GET /admin/advocates/:id` (full profile + verification documents)
     - Record immutable events in `audit_ledger`.

3. **Step 10, 11 & 12 (Frontend UI):**
   - Update Advocate Registration to optionally accept document uploads.
   - Update `#view-advocate` to render `PENDING_REVIEW`, `NEEDS_MORE_INFORMATION` (with resubmission form), and `REJECTED` (with rejection reason).
   - Update Admin Console to dynamically fetch the verification queue, review documents, and execute approve/reject/request-info actions.
   - Connect Directory UI to dynamic `LC_API.listAdvocates()` with factual cards and deterministic ordering.

4. **Step 18 & 19 (Automated Tests):**
   - Author `backend/tests/phase6-advocate-onboarding.test.js` covering all 42+ test cases across auth, state machine, document privacy, IDOR, and directory filtering.

5. **Step 20 (Browser Verification):**
   - Run real Chrome headless browser automation across desktop, tablet, and mobile viewports.
   - Assert zero uncaught console errors, verified badge rendering, responsive layouts, and capture PNG visual evidence.

6. **Step 23 & 25 (Final Verification & Report):**
   - Author `docs/reports/phase6/phase6-final-report.md`.
   - Verify git status is clean, commit focused changes, and **STOP WITHOUT DEPLOYING**.
