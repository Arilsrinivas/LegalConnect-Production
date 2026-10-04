/**
 * LegalConnect Master Application Coordinator
 * Handles State, Navigation, Role Switching, Modals, and UI Orchestration
 */

class LegalConnectApp {
  constructor() {
    this.currentRole = 'LITIGANT';
    this.currentMatterId = 'demo-matter-blr-2026';
    this.toastContainer = null;
    
    this.advocates = [
      {
        id: 'adv-001',
        fullName: 'Adv. Rajeshwari Hegde',
        barEnrolmentNo: 'KAR/1420/2012',
        barState: 'Karnataka',
        enrolmentYear: 2012,
        primaryCourt: 'High Court of Karnataka, Bengaluru',
        admittedCourts: ['City Civil Court Bengaluru', 'High Court of Karnataka'],
        practiceAreas: ['CIVIL_LITIGATION', 'COMMERCIAL_DISPUTES', 'CHEQUE_DISHONOUR'],
        languagesSpoken: ['English', 'Kannada', 'Hindi'],
        verificationStatus: 'VERIFIED'
      },
      {
        id: 'adv-002',
        fullName: 'Adv. Venkatesh Prasad',
        barEnrolmentNo: 'KAR/0984/2015',
        barState: 'Karnataka',
        enrolmentYear: 2015,
        primaryCourt: 'City Civil Court, Bengaluru',
        admittedCourts: ['City Civil Court Bengaluru', 'Court of Small Causes'],
        practiceAreas: ['TENANCY_DISPUTES', 'PROPERTY_LAW', 'EMPLOYMENT_DISPUTES'],
        languagesSpoken: ['Kannada', 'English'],
        verificationStatus: 'VERIFIED'
      },
      {
        id: 'adv-003',
        fullName: 'Adv. Ananya Deshmukh',
        barEnrolmentNo: 'KAR/2180/2018',
        barState: 'Karnataka',
        enrolmentYear: 2018,
        primaryCourt: 'District Consumer Disputes Redressal Commission, Bengaluru',
        admittedCourts: ['Consumer Commissions', 'City Civil Court'],
        practiceAreas: ['CONSUMER_COMPLAINTS', 'CONTRACT_BREACH'],
        languagesSpoken: ['English', 'Hindi', 'Marathi'],
        verificationStatus: 'VERIFIED'
      }
    ];

    this.defaultCaseGraph = {
      nodes: [
        { id: 'node-matter', nodeType: 'MATTER', label: 'LC-BLR-2026-0042' },
        { id: 'node-litigant', nodeType: 'PARTY', label: 'A. K. Sharma (Litigant)' },
        { id: 'node-respondent', nodeType: 'PARTY', label: 'V. R. Enterprises (Drawer)' },
        { id: 'node-court', nodeType: 'COURT_FORUM', label: 'JMFC Court, Bengaluru' },
        { id: 'node-claim-1', nodeType: 'CLAIM', label: 'Dishonour of Cheque ₹3,50,000' },
        { id: 'node-claim-2', nodeType: 'CLAIM', label: 'Demand for Statutory Interest' },
        { id: 'node-doc-1', nodeType: 'EVIDENCE_DOCUMENT', label: 'Cheque Return Memo' },
        { id: 'node-statute', nodeType: 'STATUTORY_SECTION', label: 'NI Act Sec 138' },
        { id: 'node-citation', nodeType: 'PRECEDENT_CITATION', label: '2020 INSC 452 (Arjun Panditrao)' },
        { id: 'node-deadline', nodeType: 'PROCEDURAL_DEADLINE', label: 'Filing Deadline: 1 Month' }
      ],
      edges: [
        { sourceNodeId: 'node-litigant', targetNodeId: 'node-matter', edgeType: 'BINDS_PARTY' },
        { sourceNodeId: 'node-respondent', targetNodeId: 'node-matter', edgeType: 'BINDS_PARTY' },
        { sourceNodeId: 'node-matter', targetNodeId: 'node-claim-1', edgeType: 'HAS_CLAIM' },
        { sourceNodeId: 'node-matter', targetNodeId: 'node-claim-2', edgeType: 'HAS_CLAIM' },
        { sourceNodeId: 'node-claim-1', targetNodeId: 'node-doc-1', edgeType: 'SUBSTANTIATED_BY' },
        { sourceNodeId: 'node-claim-1', targetNodeId: 'node-statute', edgeType: 'GOVERNED_BY' },
        { sourceNodeId: 'node-doc-1', targetNodeId: 'node-citation', edgeType: 'PRECEDENT_AUTHORITY' },
        { sourceNodeId: 'node-statute', targetNodeId: 'node-deadline', edgeType: 'CALCULATES_DEADLINE' },
        { sourceNodeId: 'node-matter', targetNodeId: 'node-court', edgeType: 'FILED_IN' }
      ]
    };
  }

  init() {
    this.toastContainer = document.getElementById('toastContainer');
    
    // Components
    window.evidenceVault = new EvidenceVaultManager();
    window.evidenceVault.render();

    window.casegraphVis = new CaseGraphVisualizer('casegraphCanvas');
    window.casegraphVis.render(this.defaultCaseGraph);

    window.caseSolver = new CaseSolverUI();
    window.caseSolver.renderPipeline();

    this.renderAdvocates();
    this.renderAuditLedger();
    this.bindEvents();
    
    // Default language translation
    if (window.I18n) {
      window.I18n.applyTranslations();
    }
  }

  switchRole(role) {
    this.currentRole = role;
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-role') === role);
    });

    document.querySelectorAll('.view-panel').forEach(panel => {
      panel.classList.remove('active');
    });

    const targetPanelId = `view-${role.toLowerCase()}`;
    const targetPanel = document.getElementById(targetPanelId);
    if (targetPanel) {
      targetPanel.classList.add('active');
    }

    this.showToast(`Switched active workspace role: ${role}`);
  }

  bindEvents() {
    // Role switcher
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const role = e.currentTarget.getAttribute('data-role');
        this.switchRole(role);
      });
    });

    // Language selector
    const langSelect = document.getElementById('languageSelector');
    if (langSelect) {
      langSelect.addEventListener('change', (e) => {
        if (window.I18n) {
          window.I18n.setLanguage(e.target.value);
        }
      });
    }

    // Quick prompts
    document.querySelectorAll('.prompt-chip').forEach(chip => {
      chip.addEventListener('click', (e) => {
        const text = e.currentTarget.getAttribute('data-text');
        const textarea = document.getElementById('intakeNarrative');
        if (textarea) {
          textarea.value = text;
        }
      });
    });

    // Intake form submission
    const intakeBtn = document.getElementById('submitIntakeBtn');
    if (intakeBtn) {
      intakeBtn.addEventListener('click', () => this.handleIntakeSubmission());
    }

    // Vault dropzone file input
    const dropzone = document.getElementById('vaultDropzone');
    const fileInput = document.getElementById('vaultFileInput');
    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          window.evidenceVault.handleFileUpload(e.target.files[0]);
        }
      });
    }

    // Advocate filter
    const courtFilter = document.getElementById('advocateCourtFilter');
    if (courtFilter) {
      courtFilter.addEventListener('change', (e) => {
        this.renderAdvocates(e.target.value);
      });
    }
  }

  handleIntakeSubmission() {
    const textarea = document.getElementById('intakeNarrative');
    const consent = document.getElementById('dpdpConsentCheckbox');
    
    if (!textarea || textarea.value.trim().length < 5) {
      alert('Please provide your grievance details (minimum 5 characters).');
      return;
    }

    if (!consent || !consent.checked) {
      alert('Affirmative consent under Section 6 of DPDP Act 2023 is required before proceeding.');
      return;
    }

    const text = textarea.value;
    const lower = text.toLowerCase();
    
    let matterType = 'CHEQUE_DISHONOUR_NI138';
    let summary = 'Dishonour of Cheque under Section 138 Negotiable Instruments Act';
    let forum = 'JMFC / Metropolitan Magistrate Court, Bengaluru';
    
    if (lower.includes('salary') || lower.includes('ವೇತನ') || lower.includes('ಸಂಬಳ') || lower.includes('वेतन')) {
      matterType = 'EMPLOYMENT_DISPUTE';
      summary = 'Unpaid Wage Arrears under Payment of Wages Act, 1936';
      forum = 'Labour Court, Bengaluru';
    } else if (lower.includes('rent') || lower.includes('ಬಾಡಿಗೆ') || lower.includes('किराया')) {
      matterType = 'TENANCY_DISPUTE';
      summary = 'Recovery of Tenancy Security Deposit';
      forum = 'Court of Small Causes, Bengaluru';
    }

    // Update Matter Card in Litigant View
    document.getElementById('matterSummaryPill').textContent = summary;
    document.getElementById('matterForumPill').textContent = forum;
    document.getElementById('matterStatusPill').textContent = 'SEEKER_CONSENTED';
    document.getElementById('intakeResultsCard').style.display = 'block';

    this.showToast('Grievance analyzed and DPDP affirmative consent logged.');
  }

  renderAdvocates(courtFilter = '') {
    const listEl = document.getElementById('advocateDirectoryList');
    if (!listEl) return;

    let filtered = this.advocates;
    if (courtFilter) {
      filtered = this.advocates.filter(a => a.primaryCourt.includes(courtFilter));
    }

    listEl.innerHTML = '';
    for (const adv of filtered) {
      const card = document.createElement('div');
      card.className = 'advocate-card';
      card.innerHTML = `
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div>
              <div class="advocate-name">${adv.fullName}</div>
              <div class="advocate-bar">${adv.barEnrolmentNo} • Enrolled ${adv.enrolmentYear} (${adv.barState})</div>
            </div>
            <span class="badge badge-emerald">KSBC Verified</span>
          </div>
          <div class="advocate-details">
            <div style="margin-bottom: 4px;"><strong>Primary Court:</strong> ${adv.primaryCourt}</div>
            <div style="margin-bottom: 4px;"><strong>Practice Areas:</strong> ${adv.practiceAreas.map(p => p.replace('_', ' ')).join(', ')}</div>
            <div><strong>Languages:</strong> ${adv.languagesSpoken.join(', ')}</div>
          </div>
        </div>
        <div style="margin-top: 14px; display: flex; gap: 8px;">
          <button class="btn btn-primary btn-sm" style="flex: 1;" onclick="window.app.openBookingModal('${adv.id}')">
            Schedule Consultation
          </button>
        </div>
      `;
      listEl.appendChild(card);
    }
  }

  openBookingModal(advocateId) {
    const adv = this.advocates.find(a => a.id === advocateId);
    if (!adv) return;

    const modal = document.getElementById('bookingModal');
    if (!modal) return;

    document.getElementById('modalAdvocateName').textContent = adv.fullName;
    document.getElementById('modalAdvocateCourt').textContent = adv.primaryCourt;
    modal.classList.add('active');
  }

  closeBookingModal() {
    const modal = document.getElementById('bookingModal');
    if (modal) modal.classList.remove('active');
  }

  confirmBooking() {
    this.closeBookingModal();
    this.openPaymentModal();
  }

  openPaymentModal() {
    const modal = document.getElementById('paymentModal');
    if (modal) modal.classList.add('active');
  }

  closePaymentModal() {
    const modal = document.getElementById('paymentModal');
    if (modal) modal.classList.remove('active');
  }

  processUPIPayment() {
    this.closePaymentModal();
    this.showToast('UPI Tech Fee Payment Confirmed: ₹116.82 (Txn Ref: UPI-2026-BLR-8921)');
    document.getElementById('matterStatusPill').textContent = 'ADVOCATE_MATCHED';
  }

  renderAuditLedger() {
    const ledgerTable = document.getElementById('auditLedgerBody');
    if (!ledgerTable) return;

    const auditRows = [
      {
        seq: 1,
        actor: 'user-litigant-001',
        action: 'CONSENT_GRANTED_DPDP_SEC6',
        entity: 'consent_records',
        hash: 'b5d4045c3f466fa91fe2cc6abe79232a1a57cdf104f7a26e716e0a1e2789df78',
        timestamp: new Date(Date.now() - 3600000).toISOString()
      },
      {
        seq: 2,
        actor: 'user-litigant-001',
        action: 'EVIDENCE_INGESTED',
        entity: 'evidence_documents',
        hash: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
        timestamp: new Date(Date.now() - 1800000).toISOString()
      },
      {
        seq: 3,
        actor: 'system-casesolver',
        action: 'GATEKEEPER_EVALUATION',
        entity: 'case_solver_runs',
        hash: '3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b',
        timestamp: new Date().toISOString()
      }
    ];

    ledgerTable.innerHTML = '';
    for (const r of auditRows) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>#${r.seq}</td>
        <td><strong>${r.action}</strong></td>
        <td>${r.entity}</td>
        <td><span class="hash-pill">${r.hash}</span></td>
        <td><span class="badge badge-emerald">Verified Chain</span></td>
      `;
      ledgerTable.appendChild(tr);
    }
  }

  showToast(message) {
    if (!this.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    this.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3500);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.app = new LegalConnectApp();
  window.app.init();
});
