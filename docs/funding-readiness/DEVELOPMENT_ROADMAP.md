# LEGALCONNECT DEEPTECH DEVELOPMENT ROADMAP
## Phased Research & Development Plan, Technical Dependencies & Engineering Execution Framework
**Entity**: CalmStacks Systems Private Limited  
**Project**: LegalConnect  
**Target Duration**: 20 Weeks (5 Phased Sprints)  
**Document ID**: `CALM-LC-ROAD-2026-005`  
**Classification**: Engineering Roadmap & Operational Plan  

---

## 1. Executive Summary

This development roadmap translates the strategic findings of the Technical Audit (`CALM-LC-AUDIT-2026-001`) and AI/RAG Assessment (`CALM-LC-RAG-2026-002`) into an actionable, phased 20-week engineering workplan.

The roadmap is structured to advance the LegalConnect platform from **TRL 4.5 to TRL 7.5**, establishing a defensible DeepTech asset ready for commercial scaling, venture capital participation, and state government grant deployment (Karnataka ELEVATE NxT).

```
WEEKS:  01-04        05-08            09-12              13-16              17-20
       +------------+----------------+------------------+------------------+------------------+
PHASES:| Phase 1:   | Phase 2:       | Phase 3:         | Phase 4:         | Phase 5:         |
       | Ingestion  | Vector DB &    | Cross-Encoder    | Benchmarking &   | Hardening, VAPT  |
       | OCR &      | Hybrid Inverted| Re-Ranking &     | Quantitative     | & Advocate       |
       | Structure  | Dense Retrieval| Neural Concord.  | Legal Evals      | Pilot Deployment |
       +------------+----------------+------------------+------------------+------------------+
        (Data Layer) (Retrieval Core) (Inference Layer)   (Validation Gate)  (Production Launch)
```

---

## 2. Phased R&D Execution Workplan

### Phase 1: Multimodal Ingestion, OCR & Structure-Aware Document Parsing (Weeks 1–4)
**Primary Objective**: Eliminate the "Document Blindness" paradox by building high-throughput asynchronous parsing and legal structure extraction for uploaded Evidence Vault documents and official Gazette statutes.

| Task ID | Task Description | Deliverables & Module Paths | Dependencies | Testing Requirements | Complexity |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **T1.1** | Background Task Queue Worker Infrastructure | Redis + BullMQ asynchronous worker pipeline for document processing (`backend/src/workers/`) | Node.js Redis client | 100% queue durability test; worker crash restart test | **M** (5 pts) |
| **T1.2** | High-Throughput Legal OCR Pipeline | Ingest scanned court orders, notices, and challans using Surya / Tesseract OCR (`backend/src/services/ocrService.js`) | T1.1, Docker Tesseract | Character Error Rate (CER) < 3% on scanned English/Kannada documents | **L** (8 pts) |
| **T1.3** | PDF Layout & Tabular Extraction | Layout-aware parser extracting text, tables, and watermarks (`backend/src/services/pdfParser.js`) | `pdfplumber` / PyMuPDF service | Extraction fidelity check across 50 sample court orders | **M** (5 pts) |
| **T1.4** | Structure-Aware Indian Statutory Chunker | Chunker preserving `[Preamble -> Chapter -> Section -> Proviso -> Explanation]` hierarchy (`ai/src/chunkers/statuteChunker.js`) | T1.3 | Zero broken section provisos; metadata schema adherence | **XL** (13 pts) |
| **T1.5** | Judicial Judgment Structure Chunker | Chunker extracting `[Coram -> Facts -> Issues -> Ratio -> Operative Order]` (`ai/src/chunkers/judgmentChunker.js`) | T1.3 | Ratio extraction accuracy > 90% against e-SCR ground truth | **XL** (13 pts) |

---

### Phase 2: Vector Infrastructure & Hybrid Retrieval Engine (Weeks 5–8)
**Primary Objective**: Replace relational `ILIKE` pattern-matching with an enterprise hybrid retrieval engine combining BM25 sparse lexical search and `pgvector` dense vector embeddings.

| Task ID | Task Description | Deliverables & Module Paths | Dependencies | Testing Requirements | Complexity |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **T2.1** | PostgreSQL `pgvector` Integration | Enable `pgvector` extension, schema migration for `statutory_chunks` and `judgment_chunks` with `HNSW` indexes (`database/migrations/202611_pgvector.sql`) | PostgreSQL 16 | Migration rollback test; index creation speed test (< 60s) | **M** (5 pts) |
| **T2.2** | Domain-Adapted Multilingual Embeddings | Integrate fine-tuned InLegalBERT / BGE-Large-en-v1.5 embedding service (`backend/src/services/embeddingService.js`) | Local / VPC embedding container | Embedding generation latency < 80ms per 512 tokens | **L** (8 pts) |
| **T2.3** | Sparse Lexical Retrieval Index (BM25) | Build PostgreSQL `tsvector` or Tantivy/Quickwit BM25 search with Indian legal stop-words (`backend/src/services/sparseSearch.js`) | PostgreSQL full-text search | Exact section recall 100% across Indian Code | **M** (5 pts) |
| **T2.4** | Reciprocal Rank Fusion (RRF) Merger | Implement weighted RRF algorithm fusing top-k dense and sparse search results (`ai/src/retrieval/hybridFusion.js`) | T2.2, T2.3 | Fusion rank validation; deterministic tie-breaking test | **M** (5 pts) |
| **T2.5** | Vault Evidence Semantic Indexing | Asynchronously chunk, embed, and index evidence documents inside private matter workspaces with anti-IDOR isolation | T1.4, T2.2, T2.4 | Strict tenant isolation: Litigant B cannot query Litigant A's vector embeddings | **L** (8 pts) |

---

### Phase 3: Cross-Encoder Re-Ranking, Neural Concordance & Grounded Generation (Weeks 9–12)
**Primary Objective**: Deliver state-of-the-art retrieval precision through neural cross-encoders, dynamic Article 20(1) concordance routing, and citation-grounded synthesis.

| Task ID | Task Description | Deliverables & Module Paths | Dependencies | Testing Requirements | Complexity |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **T3.1** | Neural Cross-Encoder Re-Ranker | Deploy BGE-Reranker-Large cross-encoder computing query-passage relevance scores (`ai/src/retrieval/crossEncoder.js`) | T2.4, GPU / Fast CPU endpoint | Re-ranking latency < 150ms for 25 candidate passages | **L** (8 pts) |
| **T3.2** | Metadata & Judicial Hierarchy Boosting | Algorithmic boosting: Supreme Court (+0.25), High Court (+0.15), active statutory provision (+0.20) (`ai/src/retrieval/rankBooster.js`) | T3.1 | Precedent hierarchy rank ordering test suite | **S** (3 pts) |
| **T3.3** | Automated Temporal Concordance Router | Exhaustive 500+ section ontological mapper routing between IPC/CrPC/IEA and BNS/BNSS/BSA based on incident date (`ai/src/concordanceRouter.js`) | Existing `ai/src/concordance.js` | 100% compliance with Art 20(1) ex-post-facto tests | **L** (8 pts) |
| **T3.4** | Citation-Grounded LLM Generator | Constrained decoding synthesis ensuring every sentence links to a verified passage chunk (`ai/src/synthesis/groundedGenerator.js`) | T3.1, T3.3 | Zero citation hallucination; JSON-schema contract validation | **XL** (13 pts) |
| **T3.5** | Multi-Turn Conversation Memory Buffer | State machine tracking multi-turn dialogue, intent extraction, and matter workspace context (`backend/src/modules/conversation.js`) | PostgreSQL session store | Multi-turn slot-filling test across Kannada, Hindi, English | **M** (5 pts) |

---

### Phase 4: Quantitative Benchmarking, Red-Teaming & IR Evals (Weeks 13–16)
**Primary Objective**: Establish empirical scientific proof of technical differentiation through standard information retrieval metrics and adversarial red-teaming.

| Task ID | Task Description | Deliverables & Module Paths | Dependencies | Testing Requirements | Complexity |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **T4.1** | Curated Indian Legal IR Evaluation Dataset | 500+ ground-truth query-document pairs covering civil, penal, commercial, and matrimonial Indian law (`evals/datasets/indian_legal_ir_500.json`) | None (Domain Legal Experts) | Peer-reviewed by licensed advocate panel | **L** (8 pts) |
| **T4.2** | Automated IR Evaluation Harness | Continuous evaluation pipeline measuring Mean Reciprocal Rank (MRR), nDCG@10, and Recall@k (`evals/run-ir-benchmark.js`) | T4.1, T3.1 | Baseline target: nDCG@10 > 0.82, MRR > 0.85 | **M** (5 pts) |
| **T4.3** | Adversarial Legal Red-Teaming | 100+ prompt injection, citation spoofing, and temporal contradiction attack scenarios (`evals/adversarial-suite-v2.js`) | T3.4, Existing `adversarial.test.js` | 100% Interception rate; zero unauthorized practice of law | **M** (5 pts) |
| **T4.4** | Automated Citator Currency Auditor | Scheduled cron worker verifying database citations against live e-SCR / Supreme Court daily disposal registers (`backend/src/workers/currencyAuditor.js`) | Live NIC / eCourts gateway | Detection of newly overruled precedents within 24h | **L** (8 pts) |

---

### Phase 5: Production Hardening, VAPT & Advocate Pilot (Weeks 17–20)
**Primary Objective**: Secure formal third-party regulatory accreditations and execute a real-world advocate pilot in Karnataka.

| Task ID | Task Description | Deliverables & Module Paths | Dependencies | Testing Requirements | Complexity |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **T5.1** | Application Field-Level Envelope Encryption | Encrypt sensitive client grievance narratives and evidence metadata using AWS KMS envelope keys (`backend/src/security/encryption.js`) | AWS KMS | Zero cleartext narrative in PostgreSQL dump files | **M** (5 pts) |
| **T5.2** | Redis-Backed Multi-Tier Rate Limiting | Distributed token-bucket rate limiting for authentication, intake, and AI reasoning routes (`backend/src/middleware/rateLimiter.js`) | Redis | 429 Too Many Requests response on burst flooding | **S** (3 pts) |
| **T5.3** | Third-Party VAPT Audit & Remediation | Formal penetration testing executed by a CERT-In empanelled auditing firm | T5.1, T5.2 | Zero High / Critical findings; official VAPT certificate | **L** (8 pts) |
| **T5.4** | Karnataka Advocate Alpha Pilot Deployment | Closed trial with 20 practicing advocates across Bengaluru City Civil Court and Karnataka High Court | All Phases | Minimum 85% System Usability Scale (SUS) score | **L** (8 pts) |

---

## 3. Engineering Complexity & Resource Allocation

```
TOTAL ESTIMATED COMPLEXITY: 137 Story Points across 20 Weeks
```

| Phase | Duration | Focus Area | Story Points | Primary Engineering Roles |
| :---: | :---: | :--- | :---: | :--- |
| **Phase 1** | Weeks 1–4 | Ingestion, OCR & Document Parsing | 44 pts | Backend Engineer, OCR Specialist |
| **Phase 2** | Weeks 5–8 | Vector DB & Hybrid Retrieval | 31 pts | Database Architect, ML Engineer |
| **Phase 3** | Weeks 9–12 | Cross-Encoder & Neural Concordance | 34 pts | AI/ML Research Engineer, NLP Specialist |
| **Phase 4** | Weeks 13–16| Evals & Empirical Benchmarking | 23 pts | QA/Evals Engineer, Legal SME |
| **Phase 5** | Weeks 17–20| Security Hardening, VAPT & Pilot | 24 pts | Security Architect, DevOps Lead |

---

## 4. Risk Analysis & Mitigation Matrix

| Risk Factor | Probability | Impact | Mitigation Strategy |
| :--- | :---: | :---: | :--- |
| **GPU Compute Latency & Cost** | Medium | High | Utilize quantized models (e.g., INT8/FP16 BGE-Reranker via ONNX Runtime) running on high-memory CPU instances, eliminating costly GPU infrastructure. |
| **Vernacular OCR Quality on Worn Documents** | High | High | Implement multi-pass image pre-processing (binarization, deskewing, noise reduction) before OCR ingestion; flag low-confidence OCR scans for manual review. |
| **NIC / eCourts Portal Scrape Restrictions** | High | Medium | Strictly avoid unauthorized scraping; rely on official Open Government Data (OGD) platform bulk dumps, RSS feeds, and authenticated APIs. |
| **Ex Post Facto Legal Misalignments** | Low | Critical | Retain existing hard-blocking 10-point gatekeeper as a deterministic secondary circuit breaker; if neural concordance is uncertain, block output. |

---

## 5. Definition of Done (DoD) for Grant Milestone Closure

The R&D project will be considered complete and ready for government grant closure when:
1. **TRL 7.5 Demonstrated**: The hybrid retrieval system is operating on live production infrastructure, answering arbitrary legal queries with grounded citations.
2. **Quantitative IR Thresholds Met**: The system achieves an **nDCG@10 of $\ge 0.82$** and a **Recall@10 of $\ge 0.88$** on the curated Indian Legal Evaluation Dataset.
3. **Zero Hallucination Tolerance**: 100% of generated legal propositions are attributed to exact passage chunk IDs and verified `.gov.in` / `.nic.in` domains.
4. **Admissible Electronic Evidence**: Every generated case dossier produces a valid, cryptographically verifiable Section 63 BSA certificate.
5. **Accredited VAPT Certification**: System receives a clean security clearance from a CERT-In empanelled auditing agency.
