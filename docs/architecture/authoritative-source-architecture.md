# Authoritative Source Architecture & Ingestion Pipeline: LegalConnect

**Document Version:** 1.0.0  
**Architect:** Architect & Backend Agents (CalmStacks Agent Factory)  
**Status:** Approved Architectural Baseline  
**Scope:** Ingestion, Indexing, Vectorization, and Continuous Synchronization of Official Indian Legal Data

---

## 1. Architectural Overview & Ingestion Topology

LegalConnect relies exclusively on authoritative primary legal sources. To ensure high query performance without relying on fragile live queries to legacy government servers, LegalConnect deploys an **Authoritative Ingestion & Caching Subsystem**.

```mermaid
flowchart TD
    subgraph OfficialSources ["Official Authoritative Sources"]
        Indiacode["India Code (indiacode.nic.in)\nCentral & State Acts"]
        Gazette["Official Gazette of India\n(egazette.gov.in)"]
        eSCRPortal["e-SCR (Supreme Court)\nDigital Law Reports"]
        HCPortals["High Court Judgment Portals\n(Karnataka, Delhi, etc.)"]
        eCourtsNJDG["eCourts / NJDG Case Data\n16-Char CNR Lookups"]
    end

    subgraph IngestionAdapters ["Ingestion & Transformation Layer"]
        StatuteWorker["Statute Ingestion Worker\n(XML/HTML Parser & Chunking)"]
        PrecedentWorker["Precedent Ingestion Worker\n(PDF Text Extraction & Metadata)"]
        CNRWorker["CNR Causelist Worker\n(Consent-Driven eCourts Sync)"]
        ConcordanceEngine["Colonial-to-2024 Concordance Engine\n(IPC/CrPC/IEA <-> BNS/BNSS/BSA)"]
    end

    subgraph StorageIndex ["LegalConnect Authoritative Index"]
        StatuteRelational[("Postgres Relational DB\n(statutory_provisions, citations)")]
        FullTextSearch[("PostgreSQL FTS\n(tsvector with Legal Dictionary)")]
        VectorStore[("pgvector Embeddings\n(OpenAI / IndicLegalEmbeddings)")]
        NegativeCitationIndex[("Negative Citation Graph\n(Overruled Precedents Filter)")]
    end

    subgraph QueryEngine ["Runtime Query & Grounding"]
        CaseSolver["Case Solver Reasoning Engine"]
        CitationFilter["Zero-Hallucination Gatekeeper"]
    end

    Indiacode --> StatuteWorker
    Gazette --> StatuteWorker
    eSCRPortal --> PrecedentWorker
    HCPortals --> PrecedentWorker
    eCourtsNJDG --> CNRWorker

    StatuteWorker --> ConcordanceEngine
    ConcordanceEngine --> StatuteRelational
    ConcordanceEngine --> FullTextSearch
    ConcordanceEngine --> VectorStore

    PrecedentWorker --> StatuteRelational
    PrecedentWorker --> NegativeCitationIndex
    PrecedentWorker --> VectorStore

    StatuteRelational --> CitationFilter
    VectorStore --> CaseSolver
    CitationFilter --> CaseSolver
```

---

## 2. Source-by-Source Ingestion Specifications

### 2.1. India Code (Central & State Statutes)
* **Ingestion Target:** All major Central Acts and Karnataka State enactments.
* **Extraction Schema:**
  * `act_id`: Unique identifier (e.g. `ACT_1881_26` for Negotiable Instruments Act, 1881; `ACT_2023_45` for Bharatiya Nyaya Sanhita, 2023).
  * `chapter`: Chapter number and roman numeral.
  * `section_number`: Canonical section (e.g. "138", "318").
  * `section_title`: Standard statutory heading.
  * `section_body`: Verbatim statutory text including sub-sections.
  * `explanations`: Explicit list of statutory explanations.
  * `illustrations`: Practical illustrations enacted with the statute.
  * `penalty_spec`: Minimum/maximum prison terms and fine specifications.
* **Update Frequency:** Weekly batch sync against Official Gazette amendment notifications.

### 2.2. Colonial-to-2024 Criminal Code Concordance Table
LegalConnect maintains an immutable, bidirectional cross-reference index between repealed colonial laws and the new Bharatiya codes:

| Field | Colonial Act (Repealed) | New Code (Effective July 1, 2024) | Key Substantive Changes |
| :--- | :--- | :--- | :--- |
| **Cheating / Fraud** | IPC Section 420 | **BNS Section 318(4)** | Enhanced fine provisions, community service options. |
| **Theft** | IPC Section 378 / 379 | **BNS Section 303** | Community service for petty theft (< ₹5,000 on first offense). |
| **Criminal Breach of Trust** | IPC Section 406 | **BNS Section 316** | Re-structured sub-clauses for public servants/bankers. |
| **Electronic Evidence** | IEA Section 65B | **BSA Section 63** | Mandatory SHA-256 hash value; dual-certification Schedule Part A/B. |
| **Arrest & Police Custody** | CrPC Section 41 / 167 | **BNSS Section 35 / 187** | Audio-video recording of search/seizure mandated. |
| **Inherent High Court Powers**| CrPC Section 482 | **BNSS Section 528** | Preserves High Court quashing jurisdiction. |

### 2.3. e-SCR & High Court Judgments (Precedents)
* **Ingestion Target:** Supreme Court judgments (1950–Present) and Karnataka High Court reported rulings.
* **Neutral Citation Parsing:**
  * Regex pattern: `^(?<year>\d{4})\s+INSC\s+(?<number>\d+)$` (e.g. `2024 INSC 312`).
  * Maps neutral citations to legacy reporters (SCR, SCC, AIR) for backward compatibility.
* **Negative Citation Tracking:**
  * Parses subsequent bench decisions for key legal indicators: `"Overruled"`, `"Dissented from"`, `"Held per incuriam"`, `"Distinguished"`.
  * Judgments flagged as `OVERRULED` are suppressed from Case Solver recommendation outputs.

### 2.4. eCourts & NJDG CNR Case Synchronization
* **Mechanism:** Consent-driven scheduled lookup via certified eCourts API gateways.
* **Data Extracted:**
  * Current procedural stage (e.g., "Appearance", "Written Statement", "Evidence", "Hearing on IA").
  * Next hearing date (`next_hearing_date`).
  * Assigned Judge and Court Complex (`KABE01-01`).
  * Interim order PDFs.
* **Data Preservation:** Interim order PDFs are automatically ingested into the matter vault, hashed with SHA-256, and appended to the unified matter timeline.

---

## 3. Grounding & Zero-Hallucination Verification Protocol

When Case Solver generates a legal dossier, the output passes through the **Zero-Hallucination Verification Filter**:

```
[Candidate Assertion with Citation from Case Solver]
                      │
                      ▼
       Is Citation in Authoritative DB?
            ├── NO ──► [SUPPRESS CITATION] -> Replace with Verified Statutory Text
            │
            └── YES ──► Is Citation Active in Negative Citation Graph?
                             ├── OVERRULED ──► [SUPPRESS] -> Flag Overruled Precedent
                             │
                             └── ACTIVE ─────► [APPROVE & ATTACH CANONICAL LINK]
```

### Statutory Disclaimers & Integrity Standard
1. **No Claim of Government Endorsement:**
   * Every view displaying eCourts or India Code information contains the statement:
     > *"Court data and statutory texts are mirrored from official public government repositories (eCourts Services / India Code) for workflow management. LegalConnect is an independent platform and is not sponsored by, affiliated with, or endorsed by the Government of India or the Supreme Court of India."*
2. **Authority Standard:**
   * Summaries produced by secondary blogs, coaching materials, or unverified legal news websites are strictly forbidden as system authority.
