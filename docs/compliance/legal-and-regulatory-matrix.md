# Legal & Regulatory Consistency Matrix: LegalConnect

**Document Version:** 1.0.0  
**Effective Date:** October 2026  
**Auditor:** Regulatory & Compliance Group (CalmStacks Agent Factory)  
**Standard:** Strict Statutory Taxonomy (Zero Overclaims Policy)

---

## 1. Compliance Classification Taxonomy

To ensure absolute fidelity to Indian law and prevent commercial overclaiming, every regulatory statement, platform feature, and governance protocol is classified under one of five rigorous statutory tiers:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        LEGALCONNECT REGULATORY TAXONOMY DEFINITIONS                     │
├──────────────────────────┬─────────────────────────────────────────────────────────────┤
│ [LEGAL REQUIREMENT]      │ Enacted, currently in-force statutory mandate or binding    │
│                          │ judicial precedent with immediate legal penalty for breach. │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ [NOT YET EFFECTIVE]      │ Enacted legislation or draft rules whose substantive clauses│
│                          │ require future Central Government Gazette notification.     │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ [TECHNICAL CONTROL]      │ Software-implemented technical safeguard, cryptographic     │
│                          │ hash, access control, or telemetry pipeline.                │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ [LEGAL INTERPRETATION]   │ Professional legal rationale or opinion of counsel on how   │
│                          │ statutory provisions apply to platform software operations. │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ [EXTERNAL ACTION REQ.]   │ Administrative, physical, or human-in-the-loop action       │
│                          │ outside software (e.g. Bar Council verification, court filing)|
└──────────────────────────┴─────────────────────────────────────────────────────────────┘
```

---

## 2. Regulatory Matrix Across Operational Pillars

### 2.1. Bar Council of India (BCI) Rules & The Advocates Act, 1961

| Area / Feature | Classification | Statutory Baseline | Description & Boundary |
| :--- | :---: | :--- | :--- |
| **Prohibition of Advertising & Touting** | `[LEGAL REQUIREMENT]` | Rule 36, BCI Rules 1975; Section 49(1)(c) Advocates Act 1961 | Advocates are strictly prohibited from soliciting work, advertising, paying for leads, or being commercially promoted. |
| **Madras High Court Injunction on Directories** | `[LEGAL REQUIREMENT]` | *P.N. Vignesh v. BCI* (July 2024, Madras HC) | Online portals rating, ranking, or charging listing fees for client leads commit illegal touting and solicitation. |
| **Factual Directory Profile Exception** | `[LEGAL REQUIREMENT]` | 2008 Amendment to BCI Rule 36 | Advocates may publish factual information: name, address, contact, State Bar enrolment, degrees, courts, and practice areas. |
| **Zero Star Ratings & Zero Paid Ranks** | `[TECHNICAL CONTROL]` | System UI / DB invariant | Platform database contains 0 rating tables; search queries return unranked factual listings. |
| **Software SaaS Fee Model** | `[LEGAL INTERPRETATION]` | Counsel review of BCI Rule 36 | Charging advocates a flat software subscription for case management and document storage is a technology service, not fee solicitation. |
| **Zero Fee Splitting / Referral Commission** | `[TECHNICAL CONTROL]` | Payment gateway routing | Platform takes ₹0 commission on advocate legal fees. LegalConnect bills only its ₹99+ software platform tech fee. |
| **State Bar Council Standing Check** | `[EXTERNAL ACTION REQ.]` | State Bar Council verification | Human/API validation against State Bar Council enrolment registers (KSBC, etc.). |
| **Government / Regulatory Approval** | **STRICTLY PROHIBITED** | N/A | **LegalConnect is NOT approved, certified, or endorsed by the Bar Council of India or any Government Ministry.** |

---

### 2.2. Digital Personal Data Protection (DPDP) Act, 2023 & Substantive Rules

| Area / Feature | Classification | Statutory Baseline | Description & Boundary |
| :--- | :---: | :--- | :--- |
| **Constitutional Right to Privacy** | `[LEGAL REQUIREMENT]` | *K.S. Puttaswamy v. Union of India* (2017) | Fundamental right to privacy governing personal data collection and state/private intrusion. |
| **Reasonable Security Practices** | `[LEGAL REQUIREMENT]` | Section 43A IT Act 2000; SPDI Rules 2011 | Comprehensive documented security program, TLS 1.3 encryption, and AES-256-GCM data encryption. |
| **CERT-In Incident Logging** | `[LEGAL REQUIREMENT]` | CERT-In Directions 2022 | Mandatory logging of ICT systems for 180 days and reporting of specified critical cyber emergencies. |
| **Substantive DPDP Rules (72h Reporting Window)** | `[NOT YET EFFECTIVE]` | Section 8(6) DPDP Act 2023 | Mandated 72-hour breach notification to Data Protection Board of India (DPBI) is **pending final Gazette notification and DPBI constitution**. |
| **Automated 72-Hour Breach Escalation Telemetry** | `[TECHNICAL CONTROL]` | Automated monitoring worker | Proactive internal incident detection pipeline alerting internal DPO and users within 72 hours, ensuring day-one readiness upon rule notification. |
| **Standalone Multilingual Consent Notice** | `[TECHNICAL CONTROL]` | Section 5 & 6 DPDP Act Framework | Render standalone consent in Kannada, Hindi, and English with itemized purpose specification before upload. |
| **Cryptographic Consent Ledger** | `[TECHNICAL CONTROL]` | `consent_records` PostgreSQL table | Records SHA-256 hash of notice, UTC timestamp, user ID, and IP address for compliance proof. |
| **Data Principal Rights Portal** | `[TECHNICAL CONTROL]` | Sections 11–13 DPDP Act Framework | UI tools for users to access personal data summaries, request corrections, and initiate data erasure. |
| **Litigation Record Retention vs. Erasure** | `[LEGAL INTERPRETATION]` | Section 63 BSA 2023 & Limitation Act | Data erasure requests for active court matters are restricted until limitation/trial retention duties conclude to prevent destruction of evidence. |
| **Appointed Grievance Officer** | `[EXTERNAL ACTION REQ.]` | IT Rules 2021 & DPDP Act Framework | Appoint and publicly display the identity and contact coordinates of the Grievance / Data Protection Officer. |

---

### 2.3. Bharatiya Sakshya Adhiniyam (BSA), 2023 Section 63 (Electronic Evidence)

| Area / Feature | Classification | Statutory Baseline | Description & Boundary |
| :--- | :---: | :--- | :--- |
| **Electronic Evidence Certification Mandate** | `[LEGAL REQUIREMENT]` | Section 63 BSA 2023 (Effective July 1, 2024) | Replaces Section 65B of IEA 1872; secondary electronic records require certification for admissibility. |
| **Mandatory Hash Value Requirement** | `[LEGAL REQUIREMENT]` | Section 63(4) BSA 2023 | Mandates hash values (such as SHA-256) as the verifiable cryptographic fingerprint of electronic files. |
| **Dual Signatory Regime (Schedule)** | `[LEGAL REQUIREMENT]` | Schedule to BSA 2023 | Part A signed by device custodian; Part B signed by technical expert / system custodian. |
| **Cryptographic SHA-256 Ingestion** | `[TECHNICAL CONTROL]` | `crypto.createHash('sha256')` | Computes 256-bit hexadecimal digest immediately upon upload; stored immutably in `document_hashes`. |
| **Draft Schedule Certificate Generator** | `[TECHNICAL CONTROL]` | PDF generator engine | Pre-populates Part A template and Part B server custodian attestation with SHA-256 fingerprint and verification QR. |
| **Judicial Admissibility Determination** | `[LEGAL REQUIREMENT]` | *Anvar P.V.* (2014) & *Arjun Panditrao Khotkar* (2020) | **ADMISSIBILITY IS NEVER AUTOMATIC.** It is a judicial determination made exclusively by the trial judge based on lawful custody, cross-examination, and lack of tampering. |
| **Admissibility Overclaim Disclaimer** | `[LEGAL INTERPRETATION]` | Platform Evidence Vault Policy | **LegalConnect DOES NOT guarantee court admissibility.** It acts as an evidence-preservation and draft certificate-generation facility. |

---

### 2.4. Authoritative Judicial & Legislative Sources

| Area / Feature | Classification | Statutory Baseline | Description & Boundary |
| :--- | :---: | :--- | :--- |
| **Primary Statute Grounding** | `[LEGAL REQUIREMENT]` | India Code (Central & State Acts) | Case Solver legal rules must resolve to verbatim provisions enacted by Parliament or State Legislatures. |
| **Supreme Court Neutral Citations** | `[LEGAL REQUIREMENT]` | Supreme Court of India 2023 Standard | Citations utilize official neutral format (e.g., `2024 INSC 582`) verified against e-SCR. |
| **Status of Web Mirrors & Scraped Portals** | `[LEGAL REQUIREMENT]` | High Court & Supreme Court Registry Rules | Portal web pages, API scraper outputs, and AI summaries are **secondary technological representations** and are **NOT legally equivalent to the underlying judicial/legal record** (certified copies from court registry). |
| **Zero-Hallucination Citation Filter** | `[TECHNICAL CONTROL]` | Closed-book citation validator | Compares every proposed citation against local authoritative database; suppresses unverified citations. |
| **Negative Citation Tracking** | `[TECHNICAL CONTROL]` | Precedent status graph | Suppresses or flags judgments overruled by larger benches or subsequent statutory amendments. |
| **Unauthorized Practice of Law (UPL) Firewall** | `[LEGAL REQUIREMENT]` | Sections 29, 30 & 33 Advocates Act 1961 | Only enrolled advocates have the right to practice law. Case Solver outputs are titled `ANALYTICAL WORKFLOW DOSSIER FOR ADVOCATE REVIEW` and carry prominent disclaimers that they do not constitute formal legal advice. |
