# CaseGraph Design & Ontological Specification: LegalConnect

**Document Version:** 1.0.0  
**Architect:** Architect & AI/ML Agents (CalmStacks Agent Factory)  
**Status:** Approved Architectural Standard  
**Component:** CaseGraph Engine & Persistent Knowledge Topology

---

## 1. Architectural Philosophy of CaseGraph

In Indian legal practice, a case is never a static text document or a flat folder of PDFs. A legal case is a **dynamic, multi-entity, evolving directed graph** of relationships between parties, factual occurrences, statutory grounds, physical/digital evidence, procedural deadlines, and judicial orders.

When an advocate prepares a case, they mentally construct:
1. *What are the core claims?*
2. *Which atomic facts prove each claim?*
3. *What cryptographic document substantiates each fact?*
4. *What statutory section gives the court jurisdiction and grants relief?*
5. *What limitation deadline applies?*
6. *What court forum is competent?*

**CaseGraph** is LegalConnect's proprietary, persistent knowledge graph engine. It formalizes this mental model into a queryable, persistent topological data structure that stays live throughout the entire lifecycle of a legal matter.

```
                    ┌───────────────────────────────┐
                    │          MatterNode           │
                    │   (Root Matter & Lifecycle)   │
                    └───────┬───────────────┬───────┘
           FILED_IN         │               │        BINDS_PARTY
      ┌─────────────────────┘               └─────────────────────┐
      ▼                                                           ▼
┌───────────────┐                                         ┌───────────────┐
│CourtForumNode │                                         │   PartyNode   │
│(City Civil Ct)│                                         │ (Seeker/Resp) │
└───────┬───────┘                                         └───────┬───────┘
        │ ISSUED_ORDER                                            │ HAS_CLAIM
        ▼                                                         ▼
┌───────────────┐                                         ┌───────────────┐
│CourtOrderNode │                                         │   ClaimNode   │
│(Notice/Summon)│                                         │(Salary Arrear)│
└───────────────┘                                         └───────┬───────┘
                                       SUBSTANTIATED_BY           │ GOVERNED_BY
                                ┌─────────────────────────────────┼──────────────────┐
                                ▼                                 ▼                  ▼
                        ┌───────────────┐                 ┌───────────────┐  ┌───────────────┐
                        │   FactNode    │                 │StatutoryNode  │  │ DeadlineNode  │
                        │(Worked 3 mos) │                 │(Pay of Wages) │  │(Limitation)   │
                        └───────┬───────┘                 └───────────────┘  └───────────────┘
                                │ SUBSTANTIATED_BY
                                ▼
                        ┌──────────────────┐
                        │EvidenceDocNode   │
                        │(Pay Slip PDF)    │
                        └───────┬──────────┘
                                │ HAS_HASH_DIGEST
                                ▼
                        ┌──────────────────┐
                        │DocumentHashNode  │
                        │(SHA-256 Digest)  │
                        └──────────────────┘
```

---

## 2. Complete Node Taxonomy

CaseGraph defines **12 first-class Node Entities**:

| Node Type | Description & Purpose | Core Properties / Attributes |
| :--- | :--- | :--- |
| `MatterNode` | The root anchor of a legal proceeding or dispute. | `id` (UUID), `title`, `matter_type` (Civil, Criminal, Commercial, Employment, Tenancy, Consumer), `status` (Enum), `jurisdiction_state`, `jurisdiction_district`, `created_at`. |
| `PartyNode` | An individual or entity involved in the matter. | `id` (UUID), `party_role` (Petitioner, Complainant, Respondent, Defendant, ThirdParty, Witness), `entity_type` (Individual, PrivateCompany, LLP, GovernmentAgency), `legal_name`, `contact_masked`. |
| `AdvocateNode` | A verified practicing counsel representing a party. | `id` (UUID), `bar_enrolment_no` (e.g. `KAR/1420/2018`), `full_name`, `verification_status` (VERIFIED), `primary_court`, `years_standing`. |
| `CourtForumNode` | The judicial, quasi-judicial, or arbitral forum with jurisdiction. | `id` (UUID), `forum_name` (e.g. "City Civil Court, Bengaluru"), `court_code` (`KABE01`), `hierarchy_level` (District, HighCourt, SupremeCourt, Tribunal), `state`. |
| `ClaimNode` | A legal grievance, cause of action, or defense asserted. | `id` (UUID), `claim_type` (DebtRecovery, UnpaidWages, Injunction, ChequeDishonour, ConsumerDefect), `claimed_amount_inr`, `status` (Asserted, Admitted, Disputed, Decreed). |
| `FactNode` | An atomic, verifiable factual proposition. | `id` (UUID), `statement`, `occurrence_date`, `location`, `evidentiary_status` (Unsubstantiated, Corroborated, Contested). |
| `EvidenceDocumentNode`| A digital or digitized evidentiary asset uploaded to the vault. | `id` (UUID), `file_name`, `file_type` (PDF, JPEG, Audio), `storage_uri`, `classification` (Contract, Invoice, WhatsAppChat, BankMemo, PoliceNotice). |
| `DocumentHashNode` | The immutable cryptographic record satisfying BSA 2023 Sec 63. | `id` (UUID), `sha256_hex` (64-char string), `byte_size`, `upload_ip`, `recorded_utc`, `hash_algorithm` ("SHA-256"). |
| `StatutorySectionNode`| A canonical legislative section granting rights or penalties. | `id` (UUID), `act_name` (e.g. "Bharatiya Nyaya Sanhita, 2023"), `section_number` ("318"), `sub_section` ("4"), `india_code_urn`, `is_active` (boolean). |
| `PrecedentCitationNode`| A binding judicial ruling from Supreme Court or High Courts. | `id` (UUID), `neutral_citation` (e.g. `2024 INSC 582`), `court_name`, `judgment_date`, `bench_strength`, `ratio_decidendi_summary`. |
| `CourtOrderNode` | An official order, decree, or notice issued by the forum. | `id` (UUID), `order_type` (InterimOrder, Summons, Warrant, ExParteStay, FinalJudgment), `order_date`, `judge_name`, `order_pdf_hash`. |
| `ProceduralDeadlineNode`| A mandatory statutory or judicial limitation/filing deadline. | `id` (UUID), `deadline_type` (LimitationFiling, NoticeResponse, WrittenStatement, EvidenceAffidavit), `due_date`, `governing_statute`. |

---

## 3. Complete Edge Taxonomy

CaseGraph defines **16 typed, directed relationship edges**:

```
[PartyNode] ─────────(BINDS_PARTY)──────────> [MatterNode]
[AdvocateNode] ──────(REPRESENTED_BY)───────> [PartyNode]
[MatterNode] ────────(FILED_IN)─────────────> [CourtForumNode]
[MatterNode] ────────(HAS_CLAIM)────────────> [ClaimNode]
[ClaimNode] ─────────(ASSERTED_BY)──────────> [PartyNode]
[ClaimNode] ─────────(ASSERTED_AGAINST)─────> [PartyNode]
[ClaimNode] ─────────(SUBSTANTIATED_BY)─────> [FactNode]
[FactNode] ──────────(SUBSTANTIATED_BY)─────> [EvidenceDocumentNode]
[EvidenceDocumentNode] ──(HAS_HASH_DIGEST)──> [DocumentHashNode]
[ClaimNode] ─────────(GOVERNED_BY)──────────> [StatutorySectionNode]
[StatutorySectionNode] ─(PRECEDENT_AUTHORITY)─> [PrecedentCitationNode]
[CourtForumNode] ────(ISSUED_ORDER)─────────> [CourtOrderNode]
[MatterNode] ────────(NEXT_PROCEDURAL_STEP)─> [ProceduralDeadlineNode]
[ClaimNode] ─────────(CALCULATES_DEADLINE)──> [ProceduralDeadlineNode]
[FactNode] ──────────(CONTRADICTS_FACT)─────> [FactNode]
[FactNode] ──────────(CORROBORATES_FACT)────> [FactNode]
```

### Detailed Edge Semantics:
1. **`SUBSTANTIATED_BY`:** Connects a `ClaimNode` to a `FactNode`, and a `FactNode` to an `EvidenceDocumentNode`. If a claim has no fact with a substantiating document, the Case Solver flags it as an **Evidentiary Gap**.
2. **`HAS_HASH_DIGEST`:** Links each document directly to its cryptographic SHA-256 fingerprint. This edge is immutable.
3. **`GOVERNED_BY`:** Links a claim to its canonical statutory ground. Used by Case Solver to look up mandatory statutory ingredients.
4. **`CALCULATES_DEADLINE`:** Connects the cause of action date in a claim to the statutory limitation deadline under the Limitation Act, 1963.
5. **`CONTRADICTS_FACT` / `CORROBORATES_FACT`:** Connects opposing claims or corroborating evidence, enabling the advocate to evaluate evidentiary weight.

---

## 4. Matter Lifecycle State Machine

CaseGraph governs matter progression through a formal finite state machine:

```mermaid
stateDiagram-v2
    [*] --> DRAFT_INTAKE: Litigant submits plain-language grievance
    DRAFT_INTAKE --> SEEKER_CONSENTED: Standalone DPDP consent recorded
    SEEKER_CONSENTED --> ADVOCATE_MATCHED: Litigant books verified advocate & pays tech fee
    ADVOCATE_MATCHED --> PRE_LITIGATION: Advocate accepts matter; notices/replies drafted
    PRE_LITIGATION --> FILED_IN_COURT: Plaint/Complaint filed; CNR generated
    FILED_IN_COURT --> PLEADINGS_COMPLETE: Summons served; Written Statement on record
    PLEADINGS_COMPLETE --> EVIDENCE_STAGE: Issues framed; Section 63 certs filed; cross-exam
    EVIDENCE_STAGE --> FINAL_ARGUMENTS: Arguments heard; case reserved for judgment
    FINAL_ARGUMENTS --> DISPOSED: Final Judgment / Decree passed
    DISPOSED --> EXECUTION_OR_APPEAL: Execution petition or Appeal filed
    DISPOSED --> [*]
```

---

## 5. Storage Implementation & High-Performance Querying

In Phase 1 & 2, CaseGraph is implemented directly within PostgreSQL 16 using a **Relational Property Graph Schema** (`case_graph_nodes` and `case_graph_edges` tables) with recursive Common Table Expressions (CTEs). This guarantees **100% transactional ACID consistency** with zero synchronization lag between matter data and the graph.

### Core CaseGraph Query Patterns

#### Query A: Discover All Unsubstantiated Claims in a Matter (Evidentiary Gap Analysis)
```sql
SELECT 
    c.id AS claim_id,
    c.properties->>'claim_type' AS claim_type,
    c.properties->>'claimed_amount_inr' AS amount
FROM case_graph_nodes c
WHERE c.matter_id = :matterId 
  AND c.node_type = 'CLAIM'
  AND NOT EXISTS (
      -- Check if claim is substantiated by a fact that is substantiated by a verified document
      SELECT 1 
      FROM case_graph_edges e1
      JOIN case_graph_nodes f ON f.id = e1.target_node_id AND f.node_type = 'FACT'
      JOIN case_graph_edges e2 ON e2.source_node_id = f.id AND e2.edge_type = 'SUBSTANTIATED_BY'
      JOIN case_graph_nodes d ON d.id = e2.target_node_id AND d.node_type = 'EVIDENCE_DOCUMENT'
      WHERE e1.source_node_id = c.id 
        AND e1.edge_type = 'SUBSTANTIATED_BY'
  );
```

#### Query B: Trace Complete Cryptographic Chain of Custody for Court Filing
```sql
WITH RECURSIVE EvidenceChain AS (
    -- Anchor: Find the Evidence Document Node
    SELECT 
        d.id AS document_node_id,
        d.properties->>'file_name' AS file_name,
        h.properties->>'sha256_hex' AS sha256_hex,
        h.properties->>'recorded_utc' AS recorded_utc,
        h.properties->>'byte_size' AS byte_size
    FROM case_graph_nodes d
    JOIN case_graph_edges e ON e.source_node_id = d.id AND e.edge_type = 'HAS_HASH_DIGEST'
    JOIN case_graph_nodes h ON h.id = e.target_node_id AND h.node_type = 'DOCUMENT_HASH'
    WHERE d.id = :documentNodeId
)
SELECT * FROM EvidenceChain;
```

#### Query C: Get Full Matter Topology (JSON Graph Structure for UI Render)
```sql
SELECT 
    json_build_object(
        'matter_id', :matterId,
        'nodes', (
            SELECT json_agg(json_build_object(
                'id', id,
                'type', node_type,
                'label', label,
                'properties', properties
            ))
            FROM case_graph_nodes
            WHERE matter_id = :matterId
        ),
        'edges', (
            SELECT json_agg(json_build_object(
                'id', id,
                'source', source_node_id,
                'target', target_node_id,
                'type', edge_type,
                'properties', properties
            ))
            FROM case_graph_edges
            WHERE matter_id = :matterId
        )
    ) AS case_graph_payload;
```

This ontological architecture ensures that as a case progresses through trial or settlement, every factual claim remains anchored to cryptographic evidence and authoritative statutory grounds.
