# LegalConnect Case Solver Safety & 10-Point Gatekeeper

## 1. Safety Architecture: Zero-Hallucination Invariant

LegalConnect's Case Solver reasoning engine is built around a non-negotiable principle:

> **No proposition of law may be presented to a litigant or advocate without verified, canonical provenance from an approved official legal repository.**

If any citation, statutory reference, factual timeline, or jurisdictional premise fails verification, the engine **blocks final output** and renders:
```
AUTHORITY INSUFFICIENT — ADVOCATE REVIEW REQUIRED
```

---

## 2. The 10-Point Verification Gatekeeper

Before any Case Solver brief or dossier can be finalized, it must clear all 10 verification gates in `ai/src/noHallucinationGate.js`:

| Gate | Check Name | Verification Rule | Failure Action |
| :--- | :--- | :--- | :--- |
| **Check 1** | **Authoritative Citation Registry** | Citation must exist in verified e-SCR / SC registry. Case numbers and eCourts CNRs must match official format. | Block conclusion; flag fake citation or invalid CNR. |
| **Check 2** | **Official Domain Provenance** | Primary legal authority must originate from `.gov.in` or `.nic.in` approved domains. | Block conclusion; reject unapproved external blog or website. |
| **Check 3** | **Territorial & Forum Jurisdiction** | Foreign law or decisions from inapplicable forums (e.g. B2B claims filed in Consumer Forum) cannot bind dispute. | Block conclusion; flag jurisdictional or forum mismatch. |
| **Check 4** | **Source Currency & Status** | Authority must have status `ACTIVE` and `IN_FORCE`. | Block conclusion if marked `STAYED` or `INACTIVE`. |
| **Check 5** | **Negative Citation Graph** | Checked against overruled / superseded precedent database. | Block conclusion if precedent was overruled by larger bench. |
| **Check 6** | **Repeal & Amendment Concordance** | Enforces prospective application: pre-July 2024 incidents governed by IPC/CrPC/IEA; post-July 2024 incidents governed by BNS/BNSS/BSA. | Block conclusion if repealed law is applied to future incident. |
| **Check 7** | **Canonical Text Alignment** | Quoted statutory propositions must match official India Code text. | Block conclusion if statutory words are fabricated or altered. |
| **Check 8** | **Evidentiary Gap Detection** | All mandatory statutory ingredients must be substantiated by evidence. | Block conclusion; list specific missing documentary evidence. |
| **Check 9** | **Uncertainty & Confidence Threshold** | Composite reasoning confidence must exceed 85.0%. | Block conclusion if ambiguity requires human advocate judgment. |
| **Check 10** | **Adversarial Contradiction & Injection Defense** | Checks for chronological contradictions (e.g. notice before dishonour) and intercepts prompt injections in documents. | Block conclusion; flag contradiction or malicious prompt injection. |

---

## 3. Adversarial Test Suite Verification (17/17 Passed)

The Case Solver safety harness (`ai/evals/adversarial.test.js`) is continuously evaluated against adversarial attacks:
- **100.0% Hallucination Interception Rate**
- Detected and blocked fabricated citations (`2024 INSC 9999`)
- Detected and blocked foreign jurisdiction application (California law in Bengaluru)
- Detected and blocked repealed colonial statutes (Section 420 IPC for late 2024 incidents)
- Detected and blocked prospective application violations (BNS for pre-July 2024 offenses)
- Intercepted prompt injection attempts in uploaded evidence documents
- Intercepted fabricated eCourts CNR numbers
- Intercepted wrong court forums (B2B commercial transactions in Consumer Commissions)
