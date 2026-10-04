# Bharatiya Sakshya Adhiniyam (BSA), 2023 Section 63 Evidence Standards

**Document Version:** 1.0.0  
**Effective Date:** October 2026  
**Component:** Evidence Preservation Facility & Draft Certificate Generator  
**Statutory Basis:** Section 63 & The Schedule to the Bharatiya Sakshya Adhiniyam, 2023

---

## 1. Statutory Context: Transition from IEA 65B to BSA 63

Effective **July 1, 2024**, the Bharatiya Sakshya Adhiniyam, 2023 (BSA) repealed and replaced the Indian Evidence Act, 1872 (IEA). Section 63 of the BSA replaces Section 65B of the IEA regarding the admissibility of secondary electronic records (printouts, digital images, WhatsApp chats, emails, audio/video files, digital financial receipts).

### 1.1. Key Statutory Innovations in Section 63:
1. **Mandatory Cryptographic Hash Value:** Under Section 63(4)(c), the certificate must state the hash value of the electronic record, serving as an immutable mathematical fingerprint.
2. **Prescribed Dual-Signatory Schedule:** The statute introduces a formal Schedule prescribing:
   * **Part A:** Signed by the person in lawful possession or control of the device from which the electronic record was generated.
   * **Part B:** Signed by an authorized technical expert / system custodian verifying computing system integrity and hash generation.
3. **Broadened Device Scope:** Explicitly incorporates modern communication devices, smartphones, cloud servers, and messaging applications.

---

## 2. Judicial Principles of Admissibility (Supreme Court Jurisprudence)

Under binding Supreme Court precedents governing secondary electronic records (*Anvar P.V. v. P.K. Basheer*, (2014) 10 SCC 473; *Arjun Panditrao Khotkar v. Kailash Kushanrao Gorantyal*, (2020) 7 SCC 1):
1. **Condition Precedent:** A certificate under Section 63 is a mandatory condition precedent for admitting secondary electronic records into evidence.
2. **No Automatic Admissibility:** The production of a certificate does **not** automatically render a document admitted or conclusive proof of its contents.
3. **Judicial Inquiry:** The trial court retains full discretion to examine the declarant under oath, evaluate lawful custody, allow cross-examination by opposing counsel, and scrutinize potential manipulation before marking the document as an exhibit.

---

## 3. Scope of LegalConnect's Evidence Preservation Facility

> [!CAUTION]
> **NO AUTOMATIC ADMISSIBILITY GUARANTEE:**
> LegalConnect operates as an **evidence-preservation and draft certificate-generation facility**. LegalConnect does NOT warrant, promise, or guarantee that any electronic record or certificate generated on the platform will be held 'admissible' by any court, tribunal, or arbitrator.
> 
> Admissibility is a judicial determination governed exclusively by the trial court under Section 63(2) and Section 63(4) of the BSA, 2023.

### 3.1. Technical Controls Provided:
* **Immediate SHA-256 Computation:** As bytes stream into the secure vault, a 256-bit SHA-256 cryptographic digest is calculated and recorded in the immutable `document_hashes` table.
* **Tamper-Evident Access Ledger:** Every viewing, sharing, or downloading event is recorded in the `audit_ledger` table with timestamp, user ID, and client IP.
* **Draft Schedule Certificate Generation:** The platform produces a court-ready draft PDF containing:
  * **Part A Template:** Pre-filled with litigant details, device model, and capture date for the litigant's factual review and physical/digital signature.
  * **Part B Attestation:** Formal certification of server storage integrity, exact SHA-256 hexadecimal hash, byte size, and verification URL signed by the platform custodian.
  * **Verification QR Code:** Enables the presiding judge or advocate to scan and verify the stored hash on a public verification endpoint.

### 3.2. Advocate-in-the-Loop Requirement:
Litigating advocates must independently review the draft certificate, examine the client regarding device custody and original message generation, and determine whether supplemental forensic expert evidence is required for contested criminal or commercial proceedings.
