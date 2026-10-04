# Authoritative Indian Legal Information Sources & Regulatory Readiness Architecture

**Version:** 1.0.0  
**Date:** October 2026  
**Status:** Approved Architectural Standard  
**Compliance Standard:** BCI Rule 36 • DPDP Act 2023 / Rules 2025 • BSA 2023 Sec 63 • IT Act Sec 79

---

## 1. Authoritative Indian Legal Information Sources

LegalConnect enforces a strict **Zero-Hallucination & Authoritative-Only** information policy. In contrast to consumer chatbots that ingest unverified internet blogs, Wikipedia, or forum posts, LegalConnect only indexes, references, and verifies against official, primary Indian legal repositories.

```
+--------------------------------------------------------------------------------------------------+
|                            AUTHORITATIVE LEGAL INFORMATION REPOSITORIES                          |
+------------------------------------+----------------------------------+--------------------------+
| 1. STATUTES & GAZETTE NOTIFICATIONS| 2. CASE LAW & JUDGMENTS          | 3. COURT DOCKETS & CAUSES|
| - India Code (indiacode.nic.in)    | - e-SCR (Digital Supreme Court)  | - eCourts Services       |
| - Official Gazette (egazette.gov)  | - High Court Digital Archives    | - NJDG (National Grid)   |
| - State Gazette Portals (Karnataka)| - Neutral Citation System (INSC) | - 16-Char CNR Subsystem  |
+------------------------------------+----------------------------------+--------------------------+
                                                  │
                                                  ▼
                               +------------------------------------+
                               |  LEGALCONNECT VERIFICATION ENGINE  |
                               |  - Canonical Citation Resolver     |
                               |  - Statutory Version & Transition  |
                               |  - Zero-Hallucination Gatekeeper   |
                               +------------------------------------+
```

### 1.1. Statutory Repositories: India Code & Official Gazette
* **India Code (`indiacode.nic.in`):** The primary digital database of all Central and State Acts in India maintained by the Ministry of Law and Justice.
  * **Role in LegalConnect:** Serves as the canonical ground truth for statutory section text, explanations, illustrations, and schedules.
  * **Statutory Transition Engine:** Actively maps the transition from repealed colonial statutes to the new criminal and evidence codes effective **July 1, 2024**:
    * Indian Penal Code (IPC), 1860 → **Bharatiya Nyaya Sanhita (BNS), 2023**
    * Code of Criminal Procedure (CrPC), 1973 → **Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023**
    * Indian Evidence Act (IEA), 1872 → **Bharatiya Sakshya Adhiniyam (BSA), 2023**
  * **Temporal Validity Filter:** For offenses or causes of action occurring prior to July 1, 2024, old codes apply; for incidents after July 1, 2024, new codes apply. LegalConnect's CaseGraph enforces date-based statutory routing.
* **The Gazette of India (`egazette.gov.in`):** The official repository of legislative enactments, executive orders, statutory rules, and notification dates. Used to confirm commencement dates and sub-rule amendments (e.g. DPDP Rules 2025).

### 1.2. Case Law Repositories: e-SCR & High Court Repositories
* **Electronic Supreme Court Reports (e-SCR):** Official digital publication of the Supreme Court of India reports.
* **Neutral Citation Standard:** Utilizes the Supreme Court's official neutral citation format introduced in 2023 (e.g., `2024 INSC 582`), eliminating ambiguity across private law reporters (SCC, AIR, DLT).
* **High Court Judgment Repositories:** Direct ingestion from High Court judgment search portals (including Karnataka High Court `karnatakahihecourt.kar.nic.in` and Delhi High Court).
* **Authority Hierarchy Rules:**
  1. Supreme Court Constitutional Bench (5+ judges) > Supreme Court Division Bench (2-3 judges) > High Court Full Bench > High Court Single Judge.
  2. High Court precedents bind trial courts within the respective State jurisdiction (e.g., Karnataka High Court binds Bengaluru District Courts).
  3. Overruled precedents are tracked via a negative citation graph to prevent outdated citations.

### 1.3. Court Registry & Case Tracking: eCourts Services & NJDG
* **CNR (Case Number Record) Architecture:** Every matter filed in Indian District and Taluka courts under the eCourts Mission Mode Project carries an immutable 16-character alphanumeric identifier:
  $$\text{CNR Format: } \underbrace{\text{KABE01}}_{\text{State/Dist/Court}} - \underbrace{001234}_{\text{Serial No.}} - \underbrace{2026}_{\text{Year}}$$
  * Characters 1–2: State Code (e.g., `KA` for Karnataka, `DL` for Delhi)
  * Characters 3–4: District Code (e.g., `BE` for Bengaluru Urban)
  * Characters 5–6: Court Establishment / Complex Code (e.g., `01` for City Civil Court)
  * Characters 7–12: 6-digit filing registration serial number
  * Characters 13–16: 4-digit filing year
* **Programmatic Integration:** LegalConnect ingests case status, causelists, next hearing dates, and interim order PDFs via validated eCourts API gateways and CNR lookups with explicit user/advocate consent.

### 1.4. Advocate Credential Verification: Bar Councils
* **State Bar Councils (e.g., Karnataka State Bar Council - KSBC):**
  * Advocates provide their State Bar Enrolment Number (e.g., `KAR/1420/2018`).
  * LegalConnect verifies:
    1. Active standing with the State Bar Council.
    2. Date of enrolment (determining years of standing).
    3. Bar Council of India Certificate of Practice (AIBE verification).
  * **Strict Factual Display:** Only verified facts are displayed on the platform. Subjective endorsements, commercial badges, or pay-to-promote tags are strictly prohibited.

---

## 2. Regulatory Constraints & Legal Frameworks

LegalConnect is designed from first principles to be the most legally defensible, regulatory-compliant legal-tech architecture in India.

```
+---------------------------------------------------------------------------------------------------+
|                                 REGULATORY COMPLIANCE FRAMEWORK                                   |
+-------------------+--------------------+--------------------+--------------------+----------------+
|  1. BCI RULE 36   | 2. DPDP ACT 2023   | 3. BSA 2023 SEC 63 | 4. IT ACT SEC 79   | 5. DISCLAIMER  |
|  & ADVOCATES ACT  | & DPDP RULES 2025  | (ELECTRONIC EV.)   | (SAFE HARBOR)      | & NO-GOV CLAIM |
|  - Pure SaaS      | - Consent Manager  | - SHA-256 Digest   | - Due Diligence    | - Not a Govt   |
|  - No Fee Split   | - DPO & Rights     | - Dual Certificate | - Grievance Officer|   Affiliate    |
|  - Factual Only   | - 72h Breach Alert | - Audit Chain      | - Takedown Engine  | - Not Advocate |
+-------------------+--------------------+--------------------+--------------------+----------------+
```

### 2.1. Bar Council of India (BCI) Rules & The Advocates Act, 1961

#### The Regulatory Trap of Incumbent Platforms
Under **Rule 36, Chapter II, Section IV of the Bar Council of India Rules, 1975** (framed under Section 49(1)(c) of the Advocates Act, 1961):
> *"An advocate shall not solicit work or advertise, either directly or indirectly, whether by circulars, advertisements, touts, personal communications, interviews not warranted by personal relations, furnishing or inspiring newspaper comments or producing his photographs to be published in connection with cases in which he has been engaged or concerned."*

In **July 2024, the Madras High Court** in *P.N. Vignesh v. Bar Council of India & Ors* held:
1. Online portals that publish lawyer rankings, star ratings, or client reviews are in violation of Rule 36.
2. Portals that charge advocates for client leads or act as intermediaries taking referral cuts commit touting.
3. Following this, the BCI issued cease-and-desist notices to major online directories and instructed State Bar Councils to discipline participating lawyers.

#### The 2008 Amendment Safe Harbor
The **2008 Amendment to Rule 36** created an explicit exception: Advocates may furnish factual information on websites, limited exclusively to:
1. Name and address
2. Telephone numbers and email addresses
3. Enrolment number, date of enrolment, and State Bar Council
4. Educational qualifications
5. Areas of practice and courts where normally practicing

#### LegalConnect's Compliant Architectural Model
1. **Pure Practice SaaS:** Advocates pay a monthly subscription (₹999–₹1,999) exclusively for software tools: case docket management, calendar, document vault, and workflow coordination. They **never pay for leads, profile views, or ranking**.
2. **Transparent Platform Tech Fee:** Clients pay a separate technology platform fee (₹99+) for digital intake, cloud storage, document hashing, and matter workspace tools.
3. **Zero Fee-Splitting:** LegalConnect **never** takes a percentage, commission, or referral cut of an advocate's professional legal fee. Advocate professional fees are paid directly between client and counsel.
4. **Factual Discovery Only:** Advocate profiles display only verified statutory information permitted by the 2008 amendment. There are:
   * **0** Star ratings
   * **0** Subjective reviews
   * **0** Sponsored search listings
   * **0** "Top Advocate" or "Best Lawyer" badges
   * **100%** Factual filters: Court jurisdiction, practice area, years of standing, languages spoken, verified bar enrolment.

---

### 2.2. Digital Personal Data Protection (DPDP) Act, 2023 & DPDP Rules 2025

Legal documents contain the most sensitive personal data imaginable: medical records, financial statements, family disputes, FIR copies, and employment contracts. LegalConnect is built as a **Privacy-First Data Fiduciary**:

1. **Multilingual Consent Notices (Section 5 & 6):**
   * Before any document is uploaded or case intake is submitted, the user is presented with a clear, standalone consent notice in their chosen language (English, Kannada, Hindi).
   * Notice explicitly specifies:
     * Specific personal data collected (identity, contact details, dispute narrative, documents).
     * Exact purpose of processing (matter structuring, advocate matching, evidence hashing).
     * Advocate access authorization (only the specifically chosen advocate can view unredacted documents).
     * Right to withdraw consent and right to grievance redressal.
2. **Data Minimization & Purpose Limitation:**
   * Documents uploaded during initial intake are stored in a client-private vault.
   * Advocates browsing potential matters see only anonymized, structured issue summaries. Full unredacted files are decrypted and shared **only upon mutual engagement**.
3. **Data Principal Rights Portal (Section 11, 12, 13):**
   * Users have self-service tools to:
     * Access a summary of their personal data and processing activities.
     * Correct, complete, or update personal information.
     * Request complete erasure of matters and documents (subject to statutory record retention rules for legal proceedings).
4. **Data Protection Officer (DPO) & 72-Hour Breach Notification:**
   * An appointed Grievance / Data Protection Officer contact is permanently displayed on every page.
   * Automated security triggers notify the Data Protection Board of India (DPBI) and affected Data Principals within **72 hours** in the event of any security breach.

---

### 2.3. Bharatiya Sakshya Adhiniyam (BSA), 2023 Section 63 (Electronic Evidence)

Effective **July 1, 2024**, the Bharatiya Sakshya Adhiniyam replaced the Indian Evidence Act, 1872. Section 63 of BSA replaced Section 65B regarding the admissibility of secondary electronic evidence (printouts, digital files, WhatsApp screenshots, email exports, voice recordings):

#### Key Statutory Mandates of BSA Section 63:
1. **Mandatory Hash Value:** Section 63 explicitly mandates cryptographic hash values (SHA-256) as the verifiable digital fingerprint of electronic records.
2. **Dual-Signatory Certificate Format (The Schedule):**
   * **Part A:** Certificate by the person owning, possessing, or operating the device from which the electronic record was generated/captured.
   * **Part B:** Certificate by an authorized technical expert / system custodian verifying system integrity, lack of tampering, and hash accuracy.
3. **Chain of Custody:** The electronic record must be accompanied by an immutable audit trail showing that the computing device operated properly throughout the custody period.

#### LegalConnect's Native BSA Section 63 Evidence Engine:
* **Immediate Cryptographic Digest:** Upon upload of any document or digital asset, LegalConnect generates:
  * SHA-256 checksum (256-bit hexadecimal string)
  * File size in bytes
  * ISO 8601 UTC timestamp
  * Original file MIME type and uploaded client IP
* **Immutable Audit Ledger:** All subsequent actions (view, download, share with advocate, export) are logged in an append-only cryptographic ledger.
* **Automated Certificate Generation:** With one click, the platform generates a court-ready **Schedule Part A & Part B Electronic Evidence Certificate**, pre-populated with:
  * Litigant's declaration (Part A)
  * System Custodian & Cryptographic Hash attestation (Part B)
  * Exact SHA-256 fingerprint ready for filing in City Civil Courts, High Courts, or Magistrates.

---

### 2.4. Information Technology Act, 2000 & Safe Harbor (Section 79)

* LegalConnect functions as an **Intermediary** under Section 2(1)(w) of the IT Act, 2000.
* **Section 79 Safe Harbor Compliance:**
  * Publishes clear Terms of Service and Privacy Policy prohibiting unlawful content.
  * Implements automated due diligence under the IT Intermediary Guidelines and Digital Media Ethics Code Rules, 2021.
  * Operates a dedicated Grievance Officer mechanism with statutory acknowledgment within 24 hours and redressal within 15 days.

---

### 2.5. Strict Non-Negotiable Quality Guardrails

1. **PROHIBITION AGAINST CLAIMING GOVERNMENT APPROVAL:**
   * LegalConnect is an independent private technology platform developed by CalmStacks.
   * LegalConnect **MUST NEVER** claim, imply, or suggest that it is approved by, endorsed by, affiliated with, or operated by:
     * The Government of India
     * The Ministry of Law & Justice
     * The Supreme Court of India or any High Court
     * The Bar Council of India or any State Bar Council
   * Every page, contract, and document output must carry a clear statutory disclaimer:
     > *"LegalConnect is an independent legal workflow operating system. It is not affiliated with any court, government authority, or the Bar Council of India. LegalConnect provides software tools and does not provide legal advice."*
2. **PROHIBITION AGAINST UNSUPPORTED LEGAL INFORMATION AS AUTHORITY:**
   * LegalConnect's Case Solver reasoning engine **MUST NEVER** cite hallucinated statutes, repealed sections, unverified blogs, or speculative legal theories.
   * Every legal rule, cause of action element, and limitation period presented must be explicitly grounded in:
     * An active statutory provision indexed from India Code / Official Gazette, or
     * A verified judicial decision from e-SCR or official High Court portals with canonical citation.
   * If a point of law is unsettled or has conflicting High Court decisions, the system must explicitly present the split in judicial opinion and flag that human advocate interpretation is required.
