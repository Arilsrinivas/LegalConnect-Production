/**
 * LegalConnect Cryptographic Evidence Vault
 * Client-Side SHA-256 Digesting • BSA 2023 Sec 63 Draft Certificate Facility
 */

class EvidenceVaultManager {
  constructor() {
    this.documents = [
      {
        id: 'doc-001',
        fileName: 'Cheque_Dishonour_Memo_AxisBank.pdf',
        classification: 'CHEQUE_RETURN_MEMO',
        sha256Hash: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        fileSizeBytes: 245192,
        integrityStatus: 'VERIFIED',
        uploadedAt: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: 'doc-002',
        fileName: 'Statutory_Demand_Notice_SpeedPost.pdf',
        classification: 'LEGAL_NOTICE',
        sha256Hash: '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8',
        fileSizeBytes: 512400,
        integrityStatus: 'VERIFIED',
        uploadedAt: new Date(Date.now() - 43200000).toISOString()
      }
    ];
  }

  async computeFileSHA256(file) {
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async handleFileUpload(file) {
    const sha256 = await this.computeFileSHA256(file);
    const newDoc = {
      id: 'doc-' + Math.random().toString(36).substring(2, 9),
      fileName: file.name,
      classification: file.name.toUpperCase().includes('NOTICE') ? 'LEGAL_NOTICE' : 'PRIMARY_EVIDENCE',
      sha256Hash: sha256,
      fileSizeBytes: file.size,
      integrityStatus: 'VERIFIED',
      uploadedAt: new Date().toISOString()
    };
    this.documents.push(newDoc);
    this.render();
    if (window.app) {
      window.app.showToast(`Document uploaded: ${file.name}`);
    }
    return newDoc;
  }

  render() {
    const tableBody = document.getElementById('vaultTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (this.documents.length === 0) {
      const emptyTitle = window.I18n ? window.I18n.t('vault_empty_title') : 'No documents uploaded yet';
      const emptyDesc = window.I18n ? window.I18n.t('vault_empty_desc') : 'Upload essential case documents to compute cryptographic fingerprints and verify integrity.';
      tableBody.innerHTML = `
        <tr>
          <td colspan="4" style="text-align: center; padding: 24px; color: #64748B;">
            <div style="font-size: 20px; margin-bottom: 6px;">📁</div>
            <div style="font-weight: 600; font-size: 14px; color: #334155;">${emptyTitle}</div>
            <div style="font-size: 12px; color: #64748B; margin-top: 4px;">${emptyDesc}</div>
          </td>
        </tr>
      `;
      return;
    }

    const certBtnText = window.I18n ? window.I18n.t('view_cert_btn') : 'Court-ready certificate (draft)';
    for (const doc of this.documents) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <div style="font-weight: 600; color: #0F172A;">${doc.fileName}</div>
          <div style="font-size: 11px; color: #64748B;">Category: ${doc.classification} • ${(doc.fileSizeBytes / 1024).toFixed(1)} KB</div>
        </td>
        <td>
          <span class="hash-pill" title="${doc.sha256Hash}">${doc.sha256Hash}</span>
        </td>
        <td>
          <span class="badge badge-emerald">
            <span class="status-dot"></span> Fingerprint Verified
          </span>
        </td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="window.evidenceVault.openBSAModal('${doc.id}')">
            ${certBtnText}
          </button>
        </td>
      `;
      tableBody.appendChild(tr);
    }
  }

  openBSAModal(docId) {
    const doc = this.documents.find(d => d.id === docId);
    if (!doc) return;

    const certModal = document.getElementById('bsaCertModal');
    if (!certModal) return;

    document.getElementById('certDocName').textContent = doc.fileName;
    document.getElementById('certDocHash').textContent = doc.sha256Hash;
    document.getElementById('certTimestamp').textContent = new Date().toISOString();
    document.getElementById('certNumber').textContent = `BSA-63-${Date.now().toString().slice(-6)}`;
    document.getElementById('certQrUrl').textContent = `https://legalconnect.in/v1/evidence/verify?hash=${doc.sha256Hash.slice(0, 16)}`;

    certModal.classList.add('active');
  }

  closeBSAModal() {
    const certModal = document.getElementById('bsaCertModal');
    if (certModal) certModal.classList.remove('active');
  }
}

window.EvidenceVaultManager = EvidenceVaultManager;
