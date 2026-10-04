# LegalConnect Authoritative Legal Source Provenance & Ingestion Policy

## 1. Approved Official Source Registry

LegalConnect enforces a strict anti-scrape firewall. Only authentic government and judicial repositories are approved as primary legal authority:

| Registry Code | Source Authority | Official Domain Whitelist | Ingestion Format | Authority Level |
| :--- | :--- | :--- | :--- | :--- |
| **`IN_CENTRAL_GAZETTE`** | The Gazette of India (e-Gazette) | `egazette.gov.in` | Gazette Notifications | Primary Statutory Authority |
| **`IN_CENTRAL_ACTS`** | India Code Digital Repository | `indiacode.nic.in` | Canonical Acts & Sections | Primary Statutory Enactment |
| **`IN_SC_ESCR`** | Supreme Court of India (e-SCR) | `main.sci.gov.in`, `sci.gov.in` | Neutral Citation Judgments | Binding Precedent (Art 141) |
| **`IN_ECOURTS_PORTAL`** | eCourts Services & Judgments | `judgments.ecourts.gov.in`, `ecourts.gov.in` | Certified Court Records | Judicial Records |
| **`IN_KA_HIGH_COURT`** | High Court of Karnataka | `karnatakahi.courtnic.in`, `hckarnataka.gov.in` | Certified Bench Rulings | State Binding Authority |

---

## 2. Ingestion Classification & Gatekeeper Rules

The platform explicitly maintains the distinction between:
- **`JUDGMENT_RECORD`**: Signed judgments and final decrees.
- **`INTERIM_ORDER`**: Procedural orders and temporary stays.
- **`CASE_STATUS`**: Case tracking metadata (filing, registration, next hearing, stage).
- **`CAUSELIST_SCHEDULE`**: Daily court board lists.
- **`SEARCH_SNIPPET` / Search Results**: Search engine result pages and query previews.

### Strict Anti-Hallucination Invariant:
**`SEARCH_SNIPPET` records are strictly prohibited from being treated as primary legal authority.**
Attempting to ingest search snippets as statutory enactments or binding judgments triggers a hard block (`PROHIBITED_SEARCH_SNIPPET`) via `validateAuthoritativeIngestion`.

---

## 3. Provenance & Cryptographic Chain of Custody

Every authoritative document stored in LegalConnect retains:
1. **Source Registry ID & Name**
2. **Official Domain Whitelist Verification**
3. **Canonical Document Identifier** (e.g. `ACT_NI_1881_SEC_138`, `2023 INSC 105`)
4. **Canonical Source URL**
5. **Effective Date & Publication Date**
6. **Currency Status**: `IN_FORCE`, `AMENDED`, `REPEALED`, `SUPERSEDED`, or `OVERRULED`
7. **SHA-256 Digest**: Computed over canonical text to verify tamper-proof retention
8. **Retrieval Timestamp**: Exact UTC timestamp of ingest
9. **Concordance Mapping**: Cross-references between colonial statutes and 2024 criminal codes (IPC ↔ BNS, CrPC ↔ BNSS, IEA ↔ BSA).

---

## 4. Live Gateway Activation Status

Direct automated scraping of official court portals is restricted under government firewall policies and terms of service. Therefore:
- LegalConnect integrates with official gazette archives, Open Government Data (OGD) feeds, and pre-indexed judicial precedents.
- Direct live eCourts NIC API synchronization requires formal API whitelisting and credential issuance.
- In the absence of live NIC credentials, the system marks live sync status as **`EXTERNAL_ACTIVATION_REQUIRED`** and relies on verified canonical legal records, without faking live scraping success.
