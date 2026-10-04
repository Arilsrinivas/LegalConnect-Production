# Authoritative Sources Provenance & Judiciary Representation Policy

**Document Version:** 1.0.0  
**Effective Date:** October 2026  
**Auditor:** Regulatory & Data Integrity Group (CalmStacks Agent Factory)  
**Standard:** Primary Legal Source Provenance & Zero-Hallucination Verification

---

## 1. Core Regulatory Principle: Judicial Record Boundary

LegalConnect enforces a strict distinction between **primary official judicial/legal records** and **secondary technological workflow representations**:

> [!IMPORTANT]
> **TECHNOLOGICAL REPRESENTATION BOUNDARY:**
> 1. A digital portal web page, cached search result, scraped snapshot, third-party API payload, or AI-generated summary is a **technological representation** provided solely for workflow assistance and case management.
> 2. Such representations are **NEVER legally equivalent to the underlying judicial or legislative record**.
> 3. The definitive, legally binding authority remains:
>    * Certified copies issued under seal by the respective High Court or District Court Registry.
>    * The signed record of proceedings in the official court docket.
>    * The official printed and gazetted enactments published in the Gazette of India or State Gazettes.

---

## 2. Approved Authoritative Source Classes

Case Solver and LegalConnect's knowledge index only ingest data from approved, primary government and judicial domains:

| Source Class | Approved Domain / Registry | Authority Classification | Permitted Use |
| :--- | :--- | :--- | :--- |
| **Central Statutes** | India Code (`indiacode.nic.in`) | Canonical Central Legislation | Statutory grounds, ingredients decomposition, penalties. |
| **Gazette Notifications** | Official Gazette (`egazette.gov.in`) | Statutory Commencement & Amendments | Verification of enforcement dates (e.g. BNS/BNSS/BSA). |
| **Supreme Court Decisions** | e-SCR / Digital Supreme Court (`main.sci.gov.in`) | Article 141 Binding Precedent (All India) | Precedent authority, ratio decidendi extraction. |
| **High Court Decisions** | Official High Court Portals (e.g. `karnatakahihecourt.kar.nic.in`) | Binding within State Jurisdiction | State-level precedent grounding (Karnataka trial courts). |
| **District Case Records** | eCourts Services / NJDG (`ecourts.gov.in`) | Official Mirror for Trial Dockets | Causelist tracking, hearing dates, interim order status via 16-character CNR numbers. |
| **Bar Enrolment Registers**| State Bar Councils (e.g. KSBC) | Statutory Professional Registry | Verification of advocate licence and active standing. |

---

## 3. Mandatory Provenance Record Architecture

Every legal provision, case precedent, or court order indexed by LegalConnect must maintain an immutable **Provenance Record**:

```json
{
  "source_domain": "main.sci.gov.in",
  "document_identifier": "2024_INSC_582",
  "citation": "2024 INSC 582",
  "case_title": "State of Karnataka v. ABC Ltd.",
  "jurisdiction": "SUPREME_COURT_OF_INDIA",
  "bench_strength": 3,
  "judgment_date": "2024-08-14",
  "retrieval_timestamp_utc": "2026-10-04T12:00:00Z",
  "content_sha256": "3a7b9c1d8e2f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b",
  "status": "ACTIVE",
  "authority_level": "BINDING_DIVISION_BENCH",
  "negative_citation_check": {
    "is_overruled": false,
    "last_checked_utc": "2026-10-04T12:00:00Z"
  }
}
```

---

## 4. Legal Currency & Authority Relationships

To ensure outdated or overruled authorities are never cited as active law, LegalConnect tracks the following formal authority relationships:
* **AMENDS:** Legislative modification of statutory text.
* **REPEALS:** Total legislative cancellation of a statute (e.g., IPC repealed by BNS 2023).
* **SUPERSEDES:** New enactment replacing prior enactments.
* **OVERRULES:** Judicial declaration by a larger bench invalidating a prior ruling.
* **AFFIRMS:** Higher court upholding a lower court judgment.
* **DISTINGUISHES:** Judicial determination that a precedent does not apply to the specific facts.
* **MODIFIES:** Partial judicial or legislative alteration.
* **STAYS:** Interim suspension of an order or decree pending appeal.

### Zero-Hallucination Gate Invariant:
If an authority is flagged as `REPEALED` or `OVERRULED`, or if its underlying source provenance cannot be mathematically verified against the authoritative index, Case Solver is hard-blocked from presenting it as active binding law. Instead, it must output:
`AUTHORITY INSUFFICIENT — ADVOCATE REVIEW REQUIRED`.
