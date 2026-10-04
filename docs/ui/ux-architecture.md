# UX Architecture & Design System: LegalConnect

**Document Version:** 1.0.0  
**Lead:** UI/UX Agent (CalmStacks Agent Factory)  
**Status:** Approved Specification  
**Compliance Standard:** Gate BV Real-Browser Verification • WCAG 2.1 AA • BCI Rule 36

---

## 1. Design System & Visual Philosophy

Legal systems are intimidating, stressful, and shrouded in archaic jargon. LegalConnect's UX philosophy is anchored in **Sovereign Trust, Extreme Clarity, and Calm Predictability**.

```
+───────────────────────────────────────────────────────────────────────────────────────────────────+
|                                    LEGALCONNECT DESIGN SYSTEM                                     |
+────────────────────────────────----+────────────────────────────────--+---------------------------+
| COLOR TOKENS                       | TYPOGRAPHY SYSTEM                | ACCESSIBILITY & LAYOUT    |
| • Deep Navy (Brand): #0B192C       | • Primary: Inter / SF Pro Display| • WCAG 2.1 Level AA       |
| • Sandstone Ivory: #F8F9FA         | • Kannada: Noto Sans Kannada     | • Minimum 4.5:1 contrast  |
| • Judicial Slate: #1E3E62          | • Hindi: Noto Sans Devanagari    | • Gate BV Multi-Viewport  |
| • Regulatory Amber: #D97706        | • Monospace: JetBrains Mono (Hash|   (1280x800, 768x1024,    |
| • Verifiable Emerald: #059669      |   and CNR Numbers)               |    375x667)               |
+────────────────────────────────----+────────────────────────────────--+---------------------------+
```

### 1.1. Color Tokens & Semantic Meaning
* **Brand Foundation (`--color-navy` / `#0B192C`):** High authority, grounded, institutional sobriety. Used for primary navigation, headings, and high-emphasis controls.
* **Surface Background (`--color-surface` / `#F8F9FA`):** Warm sandstone ivory, reducing eye fatigue during intensive reading of legal documents.
* **Card & Vault Elevation (`--color-card` / `#FFFFFF`):** Crisp white with subtle 1px border (`#E2E8F0`) and soft elevation shadow.
* **Verifiable Emerald (`--color-emerald` / `#059669`):** Indicates verified Bar Council status, valid SHA-256 hash match, and active limitation status.
* **Regulatory Amber (`--color-amber` / `#D97706`):** Highlights procedural deadlines nearing expiration (< 30 days) and pending evidentiary gaps.
* **Crimson Alert (`--color-crimson` / `#DC2626`):** Time-barred limitation alerts and file tampering warnings.

### 1.2. Typography Standards
* **Heading & Display:** Clean, modern sans-serif (`Inter`, `system-ui`).
* **Indic Language Fonts:** Native script support with `Noto Sans Kannada` and `Noto Sans Devanagari` embedded with high glyph legibility.
* **Evidentiary Monospace:** `JetBrains Mono` or `Courier New` for:
  * 64-character SHA-256 hexadecimal hash values
  * 16-character eCourts CNR identifiers (`KABE01-001234-2026`)
  * Statutory section codes (`Section 138 NI Act`)

---

## 2. Information Architecture & Navigation Structure

```
                             ┌────────────────────────────────┐
                             │       LEGALCONNECT ROOT        │
                             └───────────────┬────────────────┘
                                             │
      ┌──────────────────────────────────────┼──────────────────────────────────────┐
      ▼                                      ▼                                      ▼
┌──────────────────┐               ┌──────────────────┐               ┌──────────────────┐
│  LEGAL SEEKER    │               │  ADVOCATE SAAS   │               │  SME LEGAL OPS   │
├──────────────────┤               ├──────────────────┤               ├──────────────────┤
│• Multilingual    │               │• Chamber Docket  │               │• Matter Dashboard│
│  Intake Wizard   │               │• Daily Causelist │               │• Corporate Vault │
│• Verified Search │               │• Evidence Vault  │               │• Contract Tracker│
│• Matter Hub      │               │• Case Solver Tool│               │• Notice Dispatch │
│• UPI Tech Fee    │               │• BSA 63 Generator│               │• Retainer Billing│
└──────────────────┘               └──────────────────┘               └──────────────────┘
```

---

## 3. Screen-by-Screen UX Specifications

### Screen 1: Multilingual Plain-Language Intake Wizard
* **Route:** `/intake`
* **Purpose:** Converts emotional, unstructured grievance narrative into structured legal matter taxonomy without intimidating jargon.
* **Layout & Components:**
  * **Language Selector Bar:** High-contrast buttons for Kannada (ಕನ್ನಡ), Hindi (हिंदी), and English.
  * **Prompt Narrative Input:** Large auto-expanding textarea supporting voice-to-text dictation and regional text input.
  * **DPDP Standalone Consent Card:** Unchecked explicit checkbox detailing data processing scope, with link to DPO contact.
  * **Live Structured Preview Card:** Dynamically displays detected dispute category, party roles, and potential remedies as the user types.
* **Multi-Viewport Rules:**
  * Desktop (1280x800): Two-column layout (Input on left, real-time extraction summary on right).
  * Tablet (768x1024) & Mobile (375x667): Single column with floating "Proceed" button pinned above keyboard.

### Screen 2: Fact-Based Verified Advocate Match Explorer
* **Route:** `/advocates`
* **Purpose:** Enables seekers to select counsel on objective statutory facts per BCI Rule 36.
* **Layout & Components:**
  * **Strict BCI Rule 36 Adherence:**
    * Zero star ratings or review counts.
    * Zero sponsored placements or "Top Choice" tags.
    * Alphabetical or experience-based default sorting.
  * **Factual Filter Panel:** Court Complex (e.g. City Civil Court Bengaluru, High Court of Karnataka), Enrolment Year, Languages Spoken, Specific Act Practice.
  * **Advocate Card Anatomy:**
    * Full Legal Name + Bar Enrolment No. (e.g. `KAR/1420/2018`).
    * "KSBC Verified" Emerald Badge.
    * Admitted Courts list.
    * Languages spoken badges.
    * "Initiate Workspace Consultation" CTA.

### Screen 3: Unified Matter Hub & Chronological Timeline
* **Route:** `/matters/[id]`
* **Purpose:** The permanent digital home of the legal proceeding, connecting client and counsel.
* **Layout & Components:**
  * **Matter Header Bar:** Matter Title, Unique Reference (`LC-BLR-2026-0842`), Lifecycle Status Pill, 16-Char CNR badge.
  * **Chronological Timeline Feed:** Interactive vertical timeline showing every key milestone:
    * Intake Created $\rightarrow$ Advocate Engaged $\rightarrow$ Demand Notice Issued $\rightarrow$ Evidence Uploaded $\rightarrow$ BSA 63 Certificate Stamped $\rightarrow$ Court Hearing Scheduled.
  * **Active Participants Card:** Direct secure messaging channel between litigant and assigned advocate.

### Screen 4: Interactive CaseGraph Topology Explorer
* **Route:** `/matters/[id]/graph`
* **Purpose:** Visual, interactive exploration of the matter's underlying knowledge graph.
* **Layout & Components:**
  * **Interactive Force-Directed Canvas:** Renders nodes with distinct shapes and color-coded icons:
    * Parties (Hexagons), Claims (Rectangles), Evidence Documents (Diamonds), Statutes (Ovals).
  * **Edge Inspector:** Hovering over `SUBSTANTIATED_BY` highlights the supporting document and cryptographic hash.
  * **Gap Highlighter Toggle:** One-click toggle that illuminates all claims currently missing evidence.

### Screen 5: Evidence-Grounded Case Solver Dossier
* **Route:** `/matters/[id]/solver`
* **Purpose:** Pre-litigation strategic dossier breaking down statutory grounds, mandatory ingredients, and limitation periods.
* **Layout & Components:**
  * **Statutory Grounds Card:** Displays applicable Act and Section (e.g. Section 138 NI Act) with canonical link to India Code.
  * **Ingredients Checklist:**
    * Ingredient statement.
    * Proof status indicator (`SATISFIED` in emerald, `MISSING PROOF` in amber).
    * Linked document thumbnail with SHA-256 fingerprint.
  * **Limitation Act Countdown Bar:** Progress gauge showing days remaining before limitation expiry, with Article reference.
  * **Grounded Precedents Panel:** Supreme Court e-SCR neutral citations with active ratio summaries.
  * **Mandatory UPL Disclaimer Footer:**
    > *"Pre-litigation analytical dossier for advocate review. Does not constitute formal legal advice."*

### Screen 6: Evidence Vault with Real-Time SHA-256 & BSA 2023 Sec 63 Generator
* **Route:** `/matters/[id]/vault`
* **Purpose:** Cryptographically secure document store with one-click court evidence certification.
* **Layout & Components:**
  * **Drag-and-Drop Ingestion Zone:** Accepts PDF, JPEG, PNG, MP3, MP4 up to 50MB.
  * **Document Row:**
    * File Name + File Size.
    * Monospace SHA-256 Hash Digest (copyable with one click).
    * Verification status badge ("Integrity Verified").
    * Action button: "Generate BSA 63 Certificate".
  * **BSA Certificate Modal:** Previews draft Schedule Part A & Part B PDF certificate with embedded verification QR code and statutory admissibility notice.

### Screen 7: Transparent UPI Platform Tech Fee Checkout
* **Route:** `/matters/[id]/checkout`
* **Purpose:** Transparent payment of platform software tech fee (₹99+ GST) completely segregated from advocate professional fees.
* **Layout & Components:**
  * **Itemized Ledger Card:**
    * Technology Platform Fee: ₹99.00
    * GST @ 18%: ₹17.82
    * Total Tech Fee: ₹116.82
  * **Dynamic UPI QR Code & App Deeplinks:** Instant payment via PhonePe, Google Pay, Paytm, or BHIM.
  * **Advocate Fee Separation Notice:**
    > *"Note: This ₹99 software fee covers digital intake, CaseGraph, encrypted storage, and BSA Section 63 certification. Professional legal fees charged by your advocate are billed and paid separately without platform commission."*

---

## 4. Multi-Viewport Responsive Standards (Gate BV Quality Gate)

In strict adherence to CalmStacks **Quality Gate BV**, all LegalConnect client interfaces must pass real-browser verification without horizontal overflow:

| Viewport | Dimensions | Target Device | Layout Rule |
| :--- | :--- | :--- | :--- |
| **Desktop** | $1280 \times 800$ | Laptops & Monitors | Full multi-column layout; persistent sidebar navigation; split-screen Case Solver dossier. |
| **Tablet** | $768 \times 1024$ | iPads & Android Tablets | Collapsible drawer navigation; stacked card timeline; touch-optimized canvas controls. |
| **Mobile** | $375 \times 667$ | Smartphones (iPhone SE / Android) | Single-column fluid layout; bottom navigation bar; swipeable timeline cards; fixed sticky primary CTA. |

### Strict Quality Gate Invariants:
1. `scrollWidth <= innerWidth` across all screens (0 unwanted horizontal scrollbars).
2. 0 unhandled JavaScript exceptions or console errors (`TypeError`, `ReferenceError`).
3. 0 broken asset 404s or 5xx API responses.
