# Product Requirements Document (PRD): LegalConnect Operating System

**Document Version:** 1.0.0  
**Status:** Approved for Implementation  
**Product Category:** India-First Legal Operating System  
**Product Lead:** Product Agent (CalmStacks Agent Factory)  
**Primary Brief:** LegalConnect Investor Pitch Deck (CalmStacks, 2026)  
**Target Market:** Karnataka-First (Bengaluru Wedge) → Pan-India

---

## 1. Executive Summary & Product Vision

### 1.1. The Mission
LegalConnect transforms the Indian legal experience from an opaque, stressful coordination breakdown into a transparent, structured, and continuous legal operating workflow. It is built as an **India-first legal operating system** comprising:
1. **A plain-language multilingual intake engine** that converts unstructured legal grievances into structured legal matters.
2. **A fact-based, Bar Council of India (BCI) Rule 36-compliant advocate matching layer** free of touting, paid rankings, or commercial lead-selling.
3. **A persistent CaseGraph engine** that models the real-world topology of a legal matter across parties, claims, statutory ingredients, evidence, deadlines, and court events.
4. **An evidence-grounded Case Solver** that synthesizes statutory grounds, limitation periods, and procedural strategies strictly grounded in authoritative sources (India Code, e-SCR, High Court repositories).
5. **A secure Matter Workspace & Evidence Vault** providing cryptographic SHA-256 hash preservation, audit chain-of-custody logging, and draft certificate generation under **Bharatiya Sakshya Adhiniyam (BSA), 2023 Section 63** (legal sufficiency and final admissibility subject to judicial determination).

### 1.2. The Core Problem
When a citizen, employee, or SME in India faces a legal problem, they encounter six severe friction points:
```
[1. DISCOVER]  Who has the right jurisdiction and subject matter competence?
      ▼
[2. ASSESS]    Are their bar credentials, courts, and languages verified?
      ▼
[3. PRICE]     What will I pay upfront, and what are the platform software charges?
      ▼
[4. EVIDENCE]  Where do sensitive WhatsApp chats, contracts, and PDFs go safely?
      ▼
[5. SCHEDULE]  When can we speak without leaking my personal phone number to lead spammers?
      ▼
[6. COORDINATE]What happens after the consultation? Who tracks hearings, notices, and filings?
```
Incumbent directories stop at Step 1 by auctioning user phone numbers as "leads" to 5–8 lawyers, resulting in aggressive spam calls, zero privacy, and a total collapse of workflow coordination once the consultation ends.

LegalConnect solves the entire continuum—from first intake through case resolution.

---

## 2. Target Personas

### Persona A: The First-Time Legal Seeker (Litigant)
* **Profile:** 28-year-old software engineer in Bengaluru whose startup employer withheld two months of salary and denied relieving letters; or a tenant whose landlord unlawfully withheld a ₹1.5L security deposit.
* **Language:** Prefers Kannada or Hindi for emotional narrative, English for technical documents.
* **Pain Points:** Intimidated by legal jargon, fearful of extortionate hidden legal fees, worried about sharing sensitive chats/bank statements, overwhelmed by procedural mystery.
* **Needs:** Multilingual voice/text intake, clear plain-language breakdown of legal rights, transparent ₹99 platform tech fee, verified advocate matching, organized matter timeline.

### Persona B: The Practicing Advocate (Trial Court & High Court)
* **Profile:** 34-year-old advocate with 7 years of standing practicing in Bengaluru City Civil Court, Magistrate Courts, and the High Court of Karnataka.
* **Pain Points:** Inundated with disorganized WhatsApp messages, client files scattered across email and physical red-tape dockets, lack of time to manually verify digital evidence under new BSA 2023 Section 63 rules, constant client calls asking "what is the next date?".
* **Needs:** A modern, desktop-and-mobile practice SaaS (₹999–₹1,999/mo) that delivers pre-structured client briefs, automated SHA-256 evidence hashing, court CNR causelist tracking, and organized client communication.

### Persona C: The SME Operator / Startup Founder
* **Profile:** Founder or Operations Head of a 25-person tech or D2C enterprise in Koramangala/Indiranagar.
* **Pain Points:** Recurring commercial friction: vendor defaults, unpaid invoices requiring Section 138 NI Act notices or Section 9 IBC demand notices, employment NDA breaches, trademark filings.
* **Needs:** A dedicated SME Legal Workspace (₹2,999/mo) with centralized contract storage, recurring lawyer advisory hours, structured dispute escalation, and board-ready legal health dashboards.

---

## 3. Product Architecture & Core Pillars

```
+---------------------------------------------------------------------------------------------------+
|                                 LEGALCONNECT OPERATING SYSTEM                                     |
+---------------------------------------------------------------------------------------------------+
|  1. MULTILINGUAL AI INTAKE       • Plain language (Kannada, Hindi, English)                       |
|                                  • Extraction of dates, parties, claims, and damages              |
+---------------------------------------------------------------------------------------------------+
|  2. RULE 36 ADVOCATE DISCOVERY   • Factual statutory profiles only (No paid ranking, no stars)    |
|                                  • State Bar enrolment, court jurisdiction, languages             |
+---------------------------------------------------------------------------------------------------+
|  3. PERSISTENT CASEGRAPH         • Knowledge graph linking Parties, Claims, Statutes, Evidence    |
|                                  • State machine tracking Pre-litigation -> Notice -> Trial       |
+---------------------------------------------------------------------------------------------------+
|  4. GROUNDED CASE SOLVER         • Statutory ingredients mapping (BNS, BNSS, BSA, NI Act, etc.)  |
|                                  • Limitation Act calculation, zero-hallucination citation check  |
+---------------------------------------------------------------------------------------------------+
|  5. MATTER WORKSPACE & VAULT     • SHA-256 Evidence Vault & BSA 2023 Section 63 Certificate       |
|                                  • 16-Char CNR eCourts tracker, timeline, client-advocate chat    |
+---------------------------------------------------------------------------------------------------+
|  6. IN-FLOW EXECUTION            • UPI Tech Fee (₹99+) + Advocate Direct Engagement               |
|                                  • Aadhaar eSign integration, SME Legal Ops Wedge                 |
+---------------------------------------------------------------------------------------------------+
```

---

## 4. Epics, User Stories & BDD Acceptance Criteria

### Epic 1: Multilingual AI-Assisted Intake Engine

#### User Story 1.1: Plain-Language Regional Intake
> *As a first-time legal seeker, I want to describe my legal problem in plain language (Kannada, Hindi, or English) so that I do not need to know complex statutory provisions to get help.*

```gherkin
Scenario: Litigant submits dispute narrative in Kannada
  Given an unauthenticated or authenticated user on the LegalConnect intake portal
  When the user selects "Kannada" as the intake language and enters a grievance:
    """
    ನನ್ನ ಮಾಲೀಕರು 3 ತಿಂಗಳ ಸಂಬಳವನ್ನು ನೀಡಿಲ್ಲ ಮತ್ತು ರಿಲೀವಿಂಗ್ ಲೆಟರ್ ನೀಡಲು ನಿರಾಕರಿಸುತ್ತಿದ್ದಾರೆ.
    """
  Then the Intake Engine identifies the primary domain as "Employment / Labor Dispute"
  And the Intake Engine extracts key fact attributes:
    | Field             | Extracted Value                 |
    | Issue Type        | Unpaid Wages & Relieving Denial |
    | Temporal Span     | 3 months                        |
    | Relief Sought     | Salary Arrears & Relieving Cert |
    | Applicable Acts   | Payment of Wages Act, Industrial Employment (Standing Orders) Act |
  And the user is presented with a structured, plain-language confirmation in Kannada and English
  And no confidential data is transmitted to third-party public LLM APIs without tenant-level isolation
```

#### User Story 1.2: Mandatory Multilingual DPDP Consent Notice
> *As a user submitting personal dispute information, I want to receive a clear, standalone DPDP consent notice before processing so that my privacy rights are fully protected.*

```gherkin
Scenario: Standalone DPDP consent presentation and cryptographic recording
  Given a user about to submit an intake narrative or upload documents
  When the intake form loads
  Then the user is presented with a standalone, clear consent notice in their selected language
  And the notice explicitly enumerates the data fiduciary, purpose of processing, and DPO contact
  When the user checks the explicit consent box and clicks "Proceed with Intake"
  Then a cryptographic Consent Record is generated with user IP, UTC timestamp, notice version hash
  And the record is saved to the immutable `consent_records` database table
```

---

### Epic 2: Fact-Based Verified Advocate Matching (BCI Rule 36 Compliant)

#### User Story 2.1: Objective Factual Search Without Commercial Ranking
> *As a legal seeker, I want to filter verified advocates by court jurisdiction, bar enrolment, practice area, and language without algorithmic bias or sponsored promotions.*

```gherkin
Scenario: Seeker filters advocates for Bengaluru City Civil Court
  Given a structured matter classified under "Commercial / Contract Dispute" in "Bengaluru Urban"
  When the seeker opens the Advocate Directory
  Then the platform queries advocates registered with the Karnataka State Bar Council (KSBC)
  And results are displayed with strict adherence to BCI Rule 36:
    | Display Item                   | Permitted Status |
    | Advocate Full Name             | Permitted (Factual) |
    | KSBC Enrolment Number & Year   | Permitted (Verified) |
    | Academic & Professional Degree | Permitted (Factual) |
    | Regularly Attended Courts      | Permitted (City Civil Court, HC) |
    | Languages Spoken               | Permitted (Kannada, English, Hindi) |
    | Sponsored Placement / "Top" Tag| STRICTLY PROHIBITED (0 instances) |
    | Star Rating / Subjective Review| STRICTLY PROHIBITED (0 instances) |
    | Price Bidding / Lead Auction   | STRICTLY PROHIBITED (0 instances) |
  And advocates pay zero fees per lead or per search appearance
```

#### User Story 2.2: State Bar Council Credential Verification
> *As an advocate onboarding onto LegalConnect, I want my State Bar Council enrolment verified so that prospective clients know my standing is authentic.*

```gherkin
Scenario: Advocate submits bar credentials for verification
  Given an advocate registering on LegalConnect
  When the advocate provides Enrolment No. "KAR/1420/2018" and uploads Bar Council ID / COP
  Then the system validates the format against KSBC registry schema
  And an internal verification task is created requiring human verification against Bar records
  When verified, the advocate receives a "Bar Verified" factual indicator
  And the verification timestamp and issuing authority are immutably logged
```

---

### Epic 3: Persistent CaseGraph Engine

#### User Story 3.1: Topological Matter State Representation
> *As an advocate or litigant, I want the matter represented as a persistent directed knowledge graph so that every claim, document, court event, and statutory basis is connected.*

```gherkin
Scenario: Automatic CaseGraph node instantiation from intake
  Given an approved matter intake with fact attributes
  When the matter workspace is created
  Then the CaseGraph Engine initializes the root `MatterNode`
  And automatically generates child nodes and edges:
    | Node Type       | Node Label                     | Edge to Matter           |
    | PartyNode       | Seeker (Petitioner/Complainant)| BINDS_PARTY (Role: Claim)|
    | PartyNode       | Employer (Opposite Party)      | BINDS_PARTY (Role: Resp) |
    | ClaimNode       | Withheld Wages (₹2,40,000)     | HAS_CLAIM                |
    | StatutoryNode   | Payment of Wages Act Sec 15    | GOVERNED_BY              |
    | ProceduralNode  | Demand Notice Required         | NEXT_PROCEDURAL_STEP     |
  And any update to matter state triggers an immutable graph delta event
```

---

### Epic 4: Evidence-Grounded Case Solver

#### User Story 4.1: Statutory Ingredients & Cause of Action Mapping
> *As an advocate preparing a matter strategy, I want the Case Solver to map our factual evidence to statutory ingredients so that I can immediately identify gaps in our legal position.*

```gherkin
Scenario: Case Solver analyzes Section 138 Negotiable Instruments Act claim
  Given a matter with Claim "Cheque Dishonour" under Section 138 of the NI Act
  And uploaded evidence: Cheque copy, Bank Return Memo, and Speed Post Notice Receipt
  When the user triggers "Case Solver Analysis"
  Then the Case Solver checks each mandatory statutory ingredient of Section 138:
    | Statutory Ingredient                             | Required Evidentiary Proof | Status in Matter |
    | Cheque drawn on valid bank account for debt     | Cheque leaf copy           | SATISFIED (Doc #1)|
    | Cheque presented within 3 months of validity     | Bank deposit slip / memo   | SATISFIED (Doc #2)|
    | Cheque returned unpaid (insufficient funds)      | Official Bank Return Memo  | SATISFIED (Doc #2)|
    | Statutory notice issued within 30 days of memo   | Speed Post Receipt & Notice| SATISFIED (Doc #3)|
    | Failure of drawer to pay within 15 days of notice| Bank statement after 15 d  | PENDING PROOF     |
  And the Case Solver highlights "Failure to pay within 15 days: Awaiting proof"
  And calculates the exact Limitation Period under Section 142(1)(b) of NI Act (1 month from cause of action)
```

#### User Story 4.2: Zero-Hallucination Authority Grounding
> *As a legal practitioner, I want every assertion and citation produced by Case Solver to be verified against India Code or e-SCR so that no false or overruled law is cited.*

```gherkin
Scenario: Case Solver verifies precedent citation before presentation
  Given an inference step proposing Supreme Court authority for landlord-tenant eviction
  When the Case Solver engine synthesizes the case memo
  Then it executes the Citation Verification Filter:
    1. Extracts Neutral Citation or SCR Citation (e.g., `2024 INSC 312`)
    2. Verifies the citation exists in the validated e-SCR / Supreme Court judgment cache
    3. Checks the Negative Citation Graph to ensure the decision has not been overruled
  If the citation cannot be verified with 100% confidence:
    Then the engine suppresses the citation and replaces it with the underlying statutory text
    And explicitly flags: "Citation unverified; human advocate review required"
```

---

### Epic 5: Secure Matter Workspace & BSA 2023 Section 63 Evidence Vault

#### User Story 5.1: SHA-256 Evidence Ingestion & Digital Fingerprinting
> *As a litigant or advocate uploading sensitive documents, I want each file cryptographically hashed and cataloged so that its evidentiary chain of custody is established.*

```gherkin
Scenario: User uploads employment contract PDF
  Given an authenticated user in a matter workspace
  When the user uploads "Employment_Agreement_Signed.pdf" (1.8 MB)
  Then the backend calculates the SHA-256 cryptographic digest in real-time
  And stores the file in private object storage with AES-256-GCM server-side encryption
  And inserts a record into `document_hashes`:
    | Field         | Value                                                              |
    | File Name     | Employment_Agreement_Signed.pdf                                    |
    | SHA-256 Hash  | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 |
    | Byte Size     | 1845210                                                            |
    | Upload UTC    | 2026-10-04T11:00:00Z                                               |
    | Upload IP     | 106.51.xxx.xxx                                                     |
  And binds the document to the corresponding EvidenceNode in the CaseGraph
```

#### User Story 5.2: Automated BSA 2023 Section 63 Electronic Evidence Certificate Facility
> *As an advocate filing electronic records in court, I want to generate a structured draft Bharatiya Sakshya Adhiniyam Section 63 certificate pre-populated with system hash and custody metadata for professional review.*

```gherkin
Scenario: Advocate generates draft BSA Section 63 electronic record certificate
  Given an evidence document with verified SHA-256 hash in the matter vault
  When the advocate clicks "Generate Draft BSA Section 63 Certificate"
  Then the platform generates a draft PDF following the prescribed Schedule of BSA 2023:
    * Part A: Template declaration of Custody and Device Details for litigant review
    * Part B: Technical Custodian Declaration with exact SHA-256 hash, algorithm used, and server audit log
  And the generated certificate is stamped with an immutable verification QR code and verification URL
  And the document displays a prominent legal notice: "Admissibility is subject to judicial determination by the presiding court under BSA Section 63."
```

#### User Story 5.3: Automated eCourts CNR Case Tracking
> *As an advocate or litigant, I want to track the court hearing status using the 16-character CNR number so that next hearing dates and court orders automatically update the matter timeline.*

```gherkin
Scenario: Case hearing sync via 16-character CNR number
  Given a matter with CNR "KABE01-002491-2026" (Bengaluru City Civil Court)
  When the daily eCourts ingestion pipeline runs
  Then the system retrieves the next hearing date, causelist serial, and latest interim order PDF
  And updates the `court_hearings` table
  And appends a "Court Hearing Scheduled" event to the unified matter timeline
  And sends a push notification and email alert to both advocate and litigant
```

---

### Epic 6: In-Flow Execution, Payments & Monetization

#### User Story 6.1: Transparent ₹99+ Platform Tech Fee Checkout
> *As a legal seeker booking a matter consultation, I want to pay the platform software tech fee via UPI without commingling with the advocate's professional fee.*

```gherkin
Scenario: Litigant completes UPI technology fee payment
  Given an intake completed and an advocate selected
  When the user proceeds to booking
  Then the platform displays an itemized fee breakdown:
    | Item                             | Amount  | Purpose                                   |
    | LegalConnect Technology Platform | ₹99.00  | AI intake, CaseGraph, Vault, BSA 63 Cert  |
    | GST @ 18%                        | ₹17.82  | Statutory Tax                             |
    | Total Tech Fee                   | ₹116.82 | Paid to CalmStacks LegalConnect           |
    | Advocate Consultation Fee        | ₹1,500  | Paid directly to Advocate (Independent)   |
  When the user authorizes payment via UPI (PhonePe / GPay / BHIM)
  Then the webhook verifies payment receipt from the payment gateway
  And unlocks the private matter workspace and direct messaging channel
```

---

## 5. Scope Boundaries

### In-Scope (Phase 1 & 2 Release)
1. Multilingual intake in Kannada, Hindi, and English with automated dispute taxonomy classification.
2. BCI Rule 36-compliant factual advocate profiles with Karnataka State Bar Council credential verification.
3. Persistent CaseGraph ontology and state machine tracking 6 core civil/criminal matter types (Employment, Tenancy, Consumer, Cheque Dishonour, Summary Contract Breach, Motor Accident).
4. Evidence-Grounded Case Solver with statutory ingredients mapping and Limitation Act computation.
5. BSA 2023 Section 63 Evidence Vault with SHA-256 cryptographic hashing and automated Schedule Part A & Part B certificate generation.
6. Unified chronological matter timeline with client-advocate direct messaging and document sharing.
7. eCourts 16-character CNR tracker integration for Karnataka trial courts and High Court.
8. UPI technology fee checkout and automated invoice generation.
9. DPDP Act 2023 compliance portal with self-service consent revocation and data erasure.

### Explicitly Out-of-Scope (Deferred to Prevent Non-Compliance & Creep)
1. **NO Commercial Lawyer Lead Auctions:** We will never auction client phone numbers to lawyers or charge per-lead fees.
2. **NO Subjective Star Ratings or Sponsored Rankings:** No advocate can pay for top search ranking or display promotional reviews (prohibited by BCI Rule 36).
3. **NO Autonomous Final Legal Advice:** The Case Solver generates structured analytical dossiers for advocate and litigant assistance; it never acts as autonomous legal counsel without an advocate in the loop.
4. **NO Government Affiliation Claims:** The platform will never present itself as a government portal or official court agency.
5. **NO Unregulated Escrow Fee Splitting:** LegalConnect does not deduct referral commissions from legal fees.

---

## 6. Non-Functional Requirements (NFRs)

| Dimension | Requirement Specification |
| :--- | :--- |
| **Security & Privacy** | End-to-end TLS 1.3 in transit; AES-256-GCM encryption at rest; envelope encryption for matter documents with tenant-level KMS isolation; zero unauthenticated access to matter vaults. |
| **DPDP Compliance** | Multilingual standalone consent collection; immutable audit logging; proactive 72-hour incident escalation readiness pipeline; self-service data erasure within 30 days of request. |
| **Evidence Preservation Facility** | SHA-256 hash generation on upload; zero byte alteration; draft BSA 2023 Section 63 Part A & Part B certificate generation (admissibility subject to judicial determination). |
| **Performance Latency** | Intake classification $\le 2,500\text{ ms}$; Case Solver reasoning dossier $\le 4,000\text{ ms}$; CNR case status query $\le 2,000\text{ ms}$; File upload hashing $\le 500\text{ ms}$ for 10MB payload. |
| **Responsive Standards** | Gate BV Real-Browser Verification: 0 uncaught console errors; full responsive fidelity across Desktop ($1280 \times 800$), Tablet ($768 \times 1024$), and Mobile ($375 \times 667$); zero unwanted horizontal overflow. |
| **Accessibility** | WCAG 2.1 Level AA compliance; minimum 4.5:1 color contrast; screen-reader accessible form labels; full keyboard navigation. |
| **High Availability** | 99.9% uptime for core API and matter workspace; multi-AZ PostgreSQL deployment with automated backups. |
