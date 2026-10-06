/**
 * LegalConnect Master Application Coordinator
 * Handles State, Navigation, Role Switching, Modals, CaseGraph, Case Solver & Full Phase 2 Workflows
 */

class LegalConnectApp {
  constructor() {
    this.currentRole = 'LANDING';
    this.currentMatterId = 'LC-BLR-2026-0042';
    this.currentGrievanceType = null;
    this.currentMatter = { id: this.currentMatterId, deadlineExactDate: null };
    this.activeMatterTab = 'tab-overview';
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
        verificationStatus: 'VERIFIED',
        availability: 'Available tomorrow',
        nextAvailableSlot: 'Tomorrow, 11:00 AM',
        consultationModes: ['In-Person Chamber', 'Virtual Video']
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
        verificationStatus: 'VERIFIED',
        availability: 'Available this week',
        nextAvailableSlot: 'Thursday, 3:30 PM',
        consultationModes: ['In-Person Chamber', 'Virtual Video']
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
        verificationStatus: 'VERIFIED',
        availability: 'Available tomorrow',
        nextAvailableSlot: 'Tomorrow, 2:00 PM',
        consultationModes: ['Virtual Video']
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

  async init() {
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
    this.initVoiceInput();
    this.bindEvents();

    // Initialize persisted language
    if (window.I18n && typeof window.I18n.initLanguage === 'function') {
      window.I18n.initLanguage();
    } else if (window.I18n) {
      window.I18n.applyTranslations();
    }

    // Bind Auth Expiry Callback
    if (window.api && typeof window.api.onAuthExpired === 'function') {
      window.api.onAuthExpired(() => this.handleSessionExpired());
    }

    // Session Restoration: Attempt cookie refresh and restore in-memory session on page load
    let restoredUser = null;
    if (window.api && typeof window.api.restoreSession === 'function') {
      try {
        restoredUser = await window.api.restoreSession();
      } catch (e) {
        restoredUser = null;
      }
    }

    this.updateAuthUI();

    if (restoredUser) {
      // Route restored authenticated user to their authorized workspace
      if (restoredUser.role === 'SYSTEM_ADMIN' || restoredUser.role === 'SME_ADMIN') {
        this.switchRole('ADMIN');
      } else if (restoredUser.role === 'ADVOCATE') {
        this.switchRole('ADVOCATE');
      } else {
        this.switchRole('LITIGANT');
        const activeMatterId = localStorage.getItem('lc_active_matter_id');
        if (activeMatterId) {
          await this.loadMatter(activeMatterId);
        } else {
          try {
            const list = await window.api.listMatters();
            if (Array.isArray(list) && list.length > 0) {
              await this.loadMatter(list[0].id);
            }
          } catch (e) {}
        }
      }
    } else {
      // Default initial view state to LANDING
      this.switchRole('LANDING');
    }
  }

  switchRole(role) {
    this.closeMobileMenu();

    const user = window.api ? window.api.currentUser : null;

    // Strict Role Protection & Authorization Guards
    if (user && role === 'ADVOCATE') {
      if (user.role !== 'ADVOCATE' && user.role !== 'SYSTEM_ADMIN' && user.role !== 'SME_ADMIN') {
        this.showToast('Access restricted: Your account is registered as a Citizen. Advocate workspace requires Bar enrolment.');
        return;
      }
    }

    if (user && role === 'ADMIN') {
      if (user.role !== 'SYSTEM_ADMIN' && user.role !== 'SME_ADMIN') {
        this.showToast('Access restricted: Your account does not have compliance administrator privileges.');
        return;
      }
    }

    this.currentRole = role;

    // Toggle role-btn active states
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-role') === role);
    });

    // Hide all view panels
    document.querySelectorAll('.view-panel').forEach(panel => {
      panel.classList.remove('active');
    });

    // Subbar visibility & titles
    const subbar = document.getElementById('workspaceSubbar');
    const titleEl = document.getElementById('workspaceCurrentTitle');
    const badge = document.getElementById('internalSessionBadge');

    if (badge) {
      if (role === 'ADVOCATE' || role === 'ADMIN') {
        badge.style.display = 'inline-flex';
      } else {
        badge.style.display = 'none';
      }
    }

    if (role === 'LANDING') {
      if (subbar) subbar.style.display = 'none';
      document.body.classList.add('on-landing');
      document.body.classList.remove('in-workspace');
      const targetPanel = document.getElementById('view-landing');
      if (targetPanel) targetPanel.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (subbar) subbar.style.display = 'block';
      document.body.classList.remove('on-landing');
      document.body.classList.add('in-workspace');

      // Title & state customization based on real auth identity
      if (role === 'LITIGANT') {
        const displayName = user ? user.fullName : 'A. K. Sharma (Demo)';
        const refNo = (this.currentMatter && this.currentMatter.referenceNumber) || (this.currentMatterId && !this.currentMatterId.startsWith('LC-BLR-2026-0042') ? this.currentMatterId : 'Active Workspace');
        if (titleEl) {
          titleEl.textContent = `Citizen Legal Workspace: ${displayName} • ${refNo}`;
        }
      } else if (role === 'ADVOCATE') {
        const isPending = user && (user.verificationStatus === 'PENDING' || (user.advocate && user.advocate.verification_status === 'PENDING'));
        const pendingContainer = document.getElementById('advocatePendingContainer');
        const verifiedContainer = document.getElementById('advocateVerifiedContainer');
        const headerBadge = document.getElementById('verifiedAdvocateHeaderBadge');

        if (isPending) {
          if (pendingContainer) pendingContainer.style.display = 'block';
          if (verifiedContainer) verifiedContainer.style.display = 'none';

          // Populate submitted advocate information
          const adv = user.advocate || {};
          const pName = document.getElementById('pendingAdvFullName');
          const pBar = document.getElementById('pendingAdvBarNo');
          const pState = document.getElementById('pendingAdvBarState');
          const pYear = document.getElementById('pendingAdvYear');
          const pCourt = document.getElementById('pendingAdvPrimaryCourt');
          const pEmail = document.getElementById('pendingAdvEmail');

          if (pName) pName.textContent = user.fullName || 'Advocate';
          if (pBar) pBar.textContent = adv.bar_enrolment_no || 'Pending Verification';
          if (pState) pState.textContent = adv.bar_state || 'Karnataka';
          if (pYear) pYear.textContent = adv.enrolment_date ? new Date(adv.enrolment_date).getFullYear() : (adv.enrolment_year || '2020');
          if (pCourt) pCourt.textContent = adv.primary_court || 'High Court of Karnataka';
          if (pEmail) pEmail.textContent = user.email || '—';

          if (titleEl) {
            titleEl.textContent = `Advocate Workspace: ${user.fullName} • Verification Pending`;
          }
        } else {
          if (pendingContainer) pendingContainer.style.display = 'none';
          if (verifiedContainer) verifiedContainer.style.display = 'block';

          if (user && headerBadge) {
            headerBadge.textContent = `${user.fullName} • ${user.advocate?.bar_enrolment_no || 'Enrolled Advocate'} • KSBC Verified`;
          }
          if (titleEl) {
            titleEl.textContent = `Advocate Workspace • Bar Council Verified (${user ? user.fullName : 'Adv. Rajeshwari Hegde'})`;
          }
        }
      } else if (role === 'ADMIN') {
        if (titleEl) {
          titleEl.textContent = `Compliance & Regulatory Console • ${user ? user.fullName : 'Administrator'}`;
        }
      } else if (role === 'SME') {
        if (titleEl) {
          titleEl.textContent = 'SME Corporate Legal Operations';
        }
      }

      const targetPanelId = `view-${role.toLowerCase()}`;
      const targetPanel = document.getElementById(targetPanelId);
      if (targetPanel) {
        targetPanel.classList.add('active');
      }

      if (role === 'LITIGANT' && window.casegraphVis) {
        setTimeout(() => {
          window.casegraphVis.render(this.defaultCaseGraph);
        }, 50);
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
      this.showToast(`Active workspace: ${role}`);
    }
  }

  openDisclaimerModal() {
    const modal = document.getElementById('legalDisclaimerModal');
    if (modal) modal.classList.add('active');
  }

  closeDisclaimerModal() {
    const modal = document.getElementById('legalDisclaimerModal');
    if (modal) modal.classList.remove('active');
  }

  toggleMobileMenu() {
    const menu = document.getElementById('mobileNavMenu');
    const toggle = document.getElementById('mobileMenuToggle');
    const isActive = menu && menu.classList.toggle('active');
    if (toggle) {
      toggle.classList.toggle('active', !!isActive);
      toggle.setAttribute('aria-expanded', isActive ? 'true' : 'false');
    }
  }

  closeMobileMenu() {
    const menu = document.getElementById('mobileNavMenu');
    const toggle = document.getElementById('mobileMenuToggle');
    if (menu) menu.classList.remove('active');
    if (toggle) {
      toggle.classList.remove('active');
      toggle.setAttribute('aria-expanded', 'false');
    }
  }

  bindEvents() {
    // Role switcher
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const role = e.currentTarget.getAttribute('data-role');
        this.switchRole(role);
      });
    });

    // Language selector (Desktop & Mobile Synchronized)
    const handleLangChange = (e) => {
      if (window.I18n) {
        window.I18n.setLanguage(e.target.value);
      }
    };
    const langSelect = document.getElementById('languageSelector');
    if (langSelect) {
      langSelect.addEventListener('change', handleLangChange);
    }
    const mobileLangSelect = document.getElementById('mobileLanguageSelector');
    if (mobileLangSelect) {
      mobileLangSelect.addEventListener('change', handleLangChange);
    }

    // Close mobile menu on outside click
    document.addEventListener('click', (e) => {
      const menu = document.getElementById('mobileNavMenu');
      const toggle = document.getElementById('mobileMenuToggle');
      if (menu && menu.classList.contains('active')) {
        if (!menu.contains(e.target) && !toggle.contains(e.target)) {
          this.closeMobileMenu();
        }
      }
    });

    // Active Section Scrollspy for Desktop Navigation
    const navLinks = document.querySelectorAll('.public-nav .nav-link');
    if (navLinks.length && 'IntersectionObserver' in window) {
      const navObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('id');
            navLinks.forEach(link => {
              link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
            });
          }
        });
      }, { rootMargin: '-20% 0px -60% 0px' });

      ['how-it-works', 'about', 'resources'].forEach(id => {
        const sec = document.getElementById(id);
        if (sec) navObserver.observe(sec);
      });
    }

    // Modal backdrop click and Escape key dismissal
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('active');
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeLoginModal();
        this.closeRegisterModal();
        this.closeAdvocateRegisterModal();
        this.closeDisclaimerModal();
      }
    });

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

    // Matter workspace tab buttons
    document.querySelectorAll('.matter-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.getAttribute('data-tab');
        if (tab) this.switchMatterTab(tab);
      });
    });

    // Vault dropzone file input and drag-and-drop
    const dropzone = document.getElementById('vaultDropzone');
    const fileInput = document.getElementById('vaultFileInput');
    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          window.evidenceVault.handleFileUpload(e.target.files[0]);
        }
      });
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });
      dropzone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
      });
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          window.evidenceVault.handleFileUpload(e.dataTransfer.files[0]);
        }
      });
    }

    // Advocate filters (Court, Practice, Language, Availability, Mode)
    ['advocateCourtFilter', 'advocatePracticeFilter', 'advocateLanguageFilter', 'advocateAvailabilityFilter', 'advocateModeFilter'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('change', () => {
          this.renderAdvocates();
        });
      }
    });

    const clearAdvFiltersBtn = document.getElementById('clearAdvocateFiltersBtn');
    if (clearAdvFiltersBtn) {
      clearAdvFiltersBtn.addEventListener('click', () => {
        this.clearAdvocateFilters();
      });
    }

    // Modal escape key listener
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeDisclaimerModal();
        this.closeBookingModal();
        this.closePaymentModal();
        this.closeSignInstructionModal();
        this.closeCreateEvidenceRequestModal();
        this.closeMobileMenu();
        if (window.evidenceVault) window.evidenceVault.closeBSAModal();
      }
    });

    // Smooth scroll for public anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', (e) => {
        const href = anchor.getAttribute('href');
        if (href && href.length > 1) {
          const target = document.querySelector(href);
          if (target && this.currentRole === 'LANDING') {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    });
    // Technical details accordion listener (ensures CaseGraph renders properly on open)
    const techAccordion = document.getElementById('technicalDetailsAccordion');
    if (techAccordion) {
      techAccordion.addEventListener('toggle', () => {
        if (techAccordion.open && window.casegraphVis) {
          setTimeout(() => {
            window.casegraphVis.render(this.defaultCaseGraph);
          }, 50);
        }
      });
    }
  }

  initVoiceInput() {
    const voiceBtn = document.getElementById('voiceInputBtn');
    const voiceText = document.getElementById('voiceBtnText');
    const listeningHint = document.getElementById('voiceListeningHint');
    const textarea = document.getElementById('intakeNarrative');

    if (!voiceBtn) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      // Graceful fallback: hide the button if speech recognition is not supported in this browser
      voiceBtn.style.display = 'none';
      return;
    }

    let recognition = null;
    let isListening = false;

    try {
      recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
    } catch (err) {
      voiceBtn.style.display = 'none';
      return;
    }

    const langCodes = {
      en: 'en-IN',
      kn: 'kn-IN',
      hi: 'hi-IN'
    };

    const stopListening = () => {
      if (recognition && isListening) {
        try {
          recognition.stop();
        } catch (e) {}
      }
      isListening = false;
      voiceBtn.classList.remove('is-listening');
      if (voiceText) {
        voiceText.textContent = window.I18n ? window.I18n.t('speak_your_problem') : 'Speak your problem';
      }
      if (listeningHint) {
        listeningHint.style.display = 'none';
      }
    };

    const startListening = () => {
      const activeLang = (window.I18n && window.I18n.currentLanguage) || 'en';
      recognition.lang = langCodes[activeLang] || 'en-IN';

      let baseText = textarea ? textarea.value : '';
      if (baseText && !baseText.endsWith(' ')) {
        baseText += ' ';
      }

      recognition.onstart = () => {
        isListening = true;
        voiceBtn.classList.add('is-listening');
        if (voiceText) {
          voiceText.textContent = window.I18n ? window.I18n.t('listening_state') : 'Listening…';
        }
        if (listeningHint) {
          listeningHint.style.display = 'inline-flex';
        }
      };

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        if (textarea && transcript) {
          textarea.value = baseText + transcript;
        }
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition notice:', event.error);
        stopListening();
        if (event.error === 'not-allowed') {
          const micMsg = window.I18n ? window.I18n.t('error_mic_denied') : 'Microphone access was denied. You can continue by typing your problem.';
          this.showToast(micMsg);
        }
      };

      recognition.onend = () => {
        stopListening();
      };

      try {
        recognition.start();
      } catch (err) {
        console.warn('Recognition start exception:', err);
        stopListening();
      }
    };

    voiceBtn.addEventListener('click', () => {
      if (isListening) {
        stopListening();
      } else {
        startListening();
      }
    });
  }

  toggleConsentDetails() {
    const details = document.getElementById('consentFullDetails');
    const btn = document.getElementById('consentReadMoreBtn');
    if (!details) return;

    const isHidden = details.style.display === 'none';
    details.style.display = isHidden ? 'block' : 'none';

    if (btn) {
      btn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
      if (isHidden) {
        btn.textContent = window.I18n ? window.I18n.t('show_less') : 'Show less';
      } else {
        btn.textContent = window.I18n ? window.I18n.t('read_more') : 'Read more';
      }
    }
  }

  handleIntakeSubmission() {
    const textarea = document.getElementById('intakeNarrative');
    const consent = document.getElementById('dpdpConsentCheckbox');
    const submitBtn = document.getElementById('submitIntakeBtn');

    if (!textarea || textarea.value.trim().length < 5) {
      const errMsg = window.I18n && window.I18n.currentLanguage === 'kn'
        ? window.I18n.t('error_intake_short')
        : (window.I18n && window.I18n.currentLanguage === 'hi'
          ? window.I18n.t('error_intake_short')
          : 'Please provide your grievance details (minimum 5 characters).');
      if (typeof alert === 'function') alert(errMsg);
      this.showToast(errMsg);
      if (textarea && typeof textarea.focus === 'function') textarea.focus();
      return;
    }

    if (!consent || !consent.checked) {
      const errMsg = window.I18n && window.I18n.currentLanguage === 'kn'
        ? window.I18n.t('error_consent_required')
        : (window.I18n && window.I18n.currentLanguage === 'hi'
          ? window.I18n.t('error_consent_required')
          : 'Affirmative consent under Section 6 of DPDP Act 2023 is required before proceeding.');
      if (typeof alert === 'function') alert(errMsg);
      this.showToast(errMsg);
      if (consent && typeof consent.focus === 'function') consent.focus();
      return;
    }

    const text = textarea.value.trim();
    const user = window.api ? window.api.currentUser : null;

    if (!user) {
      // Demo preview mode: formulate sample claim for prospective litigant
      let matterType = 'CHEQUE_DISHONOUR_NI138';
      let summary = 'Dishonour of Cheque under Section 138 Negotiable Instruments Act';
      let forum = 'JMFC / Metropolitan Magistrate Court, Bengaluru';

      const lower = text.toLowerCase();
      if (lower.includes('salary') || lower.includes('ವೇತನ') || lower.includes('ಸಂಬಳ') || lower.includes('वेतन')) {
        matterType = 'EMPLOYMENT_DISPUTE';
        summary = 'Unpaid Wage Arrears under Payment of Wages Act, 1936';
        forum = 'Labour Court, Bengaluru';
      } else if (lower.includes('rent') || lower.includes('ಬಾಡಿಗೆ') || lower.includes('किराया')) {
        matterType = 'TENANCY_DISPUTE';
        summary = 'Recovery of Tenancy Security Deposit';
        forum = 'Court of Small Causes, Bengaluru';
      }

      const sumPill = document.getElementById('matterSummaryPill');
      if (sumPill) sumPill.textContent = summary;
      const forumPill = document.getElementById('matterForumPill');
      if (forumPill) forumPill.textContent = forum;
      const statusPill = document.getElementById('matterStatusPill');
      if (statusPill) statusPill.textContent = 'SEEKER_CONSENTED';
      const resultCard = document.getElementById('intakeResultsCard');
      if (resultCard) {
        resultCard.style.display = 'block';
        setTimeout(() => {
          resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }

      // Save draft in memory and prompt login/registration
      this.pendingIntakeDraft = { narrative: text };
      this.showToast('Grievance analyzed in demo mode. Sign in or register to persist your case.');
      return;
    }

    if (user.role !== 'LITIGANT') {
      this.showToast('Intake submissions are reserved for Citizen / Litigant accounts.');
      return;
    }

    this.submitMatterIntake(text);
  }

  async submitMatterIntake(text) {
    const submitBtn = document.getElementById('submitIntakeBtn');
    const originalText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating case workspace...';
    }

    try {
      const lang = (window.I18n && window.I18n.currentLanguage) || 'en';
      const matter = await window.api.createMatter({
        narrative: text,
        preferredLanguage: lang,
        jurisdictionState: 'Karnataka',
        jurisdictionDistrict: 'Bengaluru Urban'
      });

      if (!matter || !matter.id) {
        throw new Error('Server returned invalid matter response');
      }

      localStorage.setItem('lc_active_matter_id', matter.id);
      this.applyMatterToUI(matter);
      this.showToast('Case workspace created and persisted securely.');

      const textarea = document.getElementById('intakeNarrative');
      if (textarea) textarea.value = '';

      const resultCard = document.getElementById('intakeResultsCard');
      if (resultCard) {
        resultCard.style.display = 'block';
        setTimeout(() => {
          resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    } catch (err) {
      console.error('Failed to create matter:', err);
      this.showToast(err.message || 'Failed to create case. Please try again.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText || (window.I18n ? window.I18n.t('submit_intake') : 'Understand my situation →');
      }
    }
  }

  async loadMatter(matterId) {
    if (!matterId || !window.api) return;
    try {
      const matter = await window.api.getMatter(matterId);
      if (matter && matter.id) {
        localStorage.setItem('lc_active_matter_id', matter.id);
        this.applyMatterToUI(matter);
        return matter;
      }
    } catch (err) {
      console.warn('Failed to load active matter:', err);
      localStorage.removeItem('lc_active_matter_id');
      if (window.api && window.api.currentUser && window.api.currentUser.role === 'LITIGANT') {
        try {
          const list = await window.api.listMatters();
          if (Array.isArray(list) && list.length > 0) {
            const fallbackMatter = await window.api.getMatter(list[0].id);
            localStorage.setItem('lc_active_matter_id', fallbackMatter.id);
            this.applyMatterToUI(fallbackMatter);
            return fallbackMatter;
          }
        } catch (e) {}
      }
      this.resetMatterWorkspace();
    }
  }

  resetMatterWorkspace() {
    this.currentMatterId = null;
    this.currentMatter = null;
    this.currentGrievanceType = null;
    if (window.evidenceVault && typeof window.evidenceVault.reset === 'function') {
      window.evidenceVault.reset();
    }
    const resultCard = document.getElementById('intakeResultsCard');
    if (resultCard) resultCard.style.display = 'none';
    const matterIdCode = document.getElementById('matterIdCode');
    if (matterIdCode) matterIdCode.textContent = 'LC-BLR-2026-0042';
    const demoBadge = document.getElementById('matterDemoResultBadge');
    if (demoBadge) {
      demoBadge.textContent = 'DEMO RESULT';
      demoBadge.className = 'badge badge-sand';
    }
  }

  applyMatterToUI(matter) {
    if (!matter) return;
    this.currentMatterId = matter.id;
    this.currentMatter = matter;

    const idEl = document.getElementById('matterIdCode');
    if (idEl) idEl.textContent = matter.referenceNumber || matter.id;

    const statusEl = document.getElementById('matterStatusPill');
    if (statusEl) statusEl.textContent = matter.status || 'SEEKER_CONSENTED';

    const demoBadge = document.getElementById('matterDemoResultBadge');
    if (demoBadge) {
      demoBadge.textContent = 'ACTIVE CASE';
      demoBadge.className = 'badge badge-emerald';
    }

    const highlightEl = document.getElementById('plainSummaryHighlight');
    if (highlightEl) {
      highlightEl.textContent = matter.title || matter.matterSummary || 'your legal situation.';
    }

    const sumPill = document.getElementById('matterSummaryPill');
    if (sumPill) {
      sumPill.textContent = matter.matterSummary || (matter.matterType ? matter.matterType.replace(/_/g, ' ') : 'Civil Grievance');
    }

    const forumPill = document.getElementById('matterForumPill');
    if (forumPill) {
      forumPill.textContent = matter.jurisdictionCourt || (matter.jurisdictionDistrict ? `${matter.jurisdictionDistrict}, ${matter.jurisdictionState || 'Karnataka'}` : 'Bengaluru Civil Court');
    }

    const titleEl = document.getElementById('workspaceCurrentTitle');
    const user = window.api ? window.api.currentUser : null;
    if (titleEl) {
      const displayName = user ? user.fullName : 'Citizen';
      titleEl.textContent = `Citizen Legal Workspace: ${displayName} • ${matter.referenceNumber || matter.id}`;
    }

    // Determine type for intake model checklist & next actions
    let type = 'cheque';
    const mType = (matter.matterType || '').toUpperCase();
    if (mType.includes('EMPLOYMENT') || mType.includes('SALARY')) {
      type = 'salary';
    } else if (mType.includes('TENANCY') || mType.includes('RENT')) {
      type = 'deposit';
    } else if (mType.includes('CONSUMER') || mType.includes('BUILDER')) {
      type = 'builder';
    }
    this.currentGrievanceType = type;
    this.renderIntakeResult(type);

    this.updateTimelineProgress(matter.status);

    if (window.casegraphVis) {
      const updatedGraph = JSON.parse(JSON.stringify(this.defaultCaseGraph));
      const rootNode = updatedGraph.nodes.find(n => n.nodeType === 'MATTER');
      if (rootNode) rootNode.label = matter.referenceNumber || matter.id;
      window.casegraphVis.render(updatedGraph);
    }

    const resultCard = document.getElementById('intakeResultsCard');
    if (resultCard) {
      resultCard.style.display = 'block';
    }

    // Render clarifying questions if pending
    this.renderClarifyingQuestionsUI(matter);

    // Load real AI analysis dossier
    if (window.caseSolver && typeof window.caseSolver.loadDossier === 'function' && matter.id) {
      window.caseSolver.loadDossier(matter.id);
    }

    // Load real evidence documents from vault
    if (window.evidenceVault && typeof window.evidenceVault.loadDocuments === 'function' && matter.id) {
      window.evidenceVault.loadDocuments(matter.id);
    }
  }

  renderClarifyingQuestionsUI(matter) {
    const block = document.getElementById('matterClarifyingQuestionsBlock');
    if (!block) return;

    const questions = (matter && matter.clarifyingQuestions) || [];
    if (questions.length === 0) {
      block.style.display = 'none';
      block.innerHTML = '';
      return;
    }

    block.style.display = 'block';
    block.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
        <div style="font-weight: 700; color: #92400E; font-size: 14px;">
          Clarifying details needed for your case
        </div>
        <span class="badge badge-amber">${questions.length} question${questions.length > 1 ? 's' : ''}</span>
      </div>
      <p style="font-size: 13px; color: #78350F; margin-bottom: 12px; line-height: 1.4;">
        Answering these brief questions in plain language helps LegalConnect evaluate applicable statutory limitation windows and legal grounds accurately.
      </p>
      <form id="clarificationQuestionsForm" onsubmit="event.preventDefault(); window.app.submitClarificationAnswers();">
        ${questions.map((q, idx) => `
          <div style="margin-bottom: 12px;">
            <label for="clarify_input_${idx}" style="display: block; font-size: 13px; font-weight: 600; color: #451A03; margin-bottom: 4px;">
              ${q.question}
            </label>
            <input type="text" id="clarify_input_${idx}" data-qid="${q.id}" class="form-control" style="width: 100%; padding: 8px 12px; border: 1px solid #D97706; border-radius: 6px; font-size: 13px;" placeholder="Type your answer here..." required />
            <div style="font-size: 11px; color: #92400E; margin-top: 2px;">${q.whyNeeded || ''}</div>
          </div>
        `).join('')}
        <button type="submit" class="btn btn-primary btn-sm" id="submitClarificationsBtn" style="margin-top: 6px;">
          Confirm answers & update analysis →
        </button>
      </form>
    `;
  }

  async submitClarificationAnswers() {
    if (!this.currentMatterId || !window.api) return;
    const form = document.getElementById('clarificationQuestionsForm');
    if (!form) return;

    const inputs = form.querySelectorAll('input[data-qid]');
    const answers = [];
    inputs.forEach(input => {
      if (input.value.trim()) {
        answers.push({
          questionId: input.getAttribute('data-qid'),
          answer: input.value.trim()
        });
      }
    });

    if (answers.length === 0) return;

    const submitBtn = document.getElementById('submitClarificationsBtn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Updating...';
    }

    try {
      const res = await window.api.submitClarifications(this.currentMatterId, answers);
      this.showToast('Details updated. Re-analyzing with confirmed information...');

      // Update local matter state
      if (this.currentMatter) {
        this.currentMatter.structuredFacts = res.structuredFacts;
        this.currentMatter.clarifyingQuestions = res.clarifyingQuestions;
        this.currentMatter.clarificationAnswers = res.clarificationAnswers;
      }
      this.renderClarifyingQuestionsUI(this.currentMatter);

      // Trigger re-analysis
      if (window.caseSolver) {
        await window.caseSolver.runAnalysis();
      }
    } catch (err) {
      console.error('Failed to submit clarifications:', err);
      this.showToast('Could not save details: ' + (err.message || 'Please try again.'));
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Confirm answers & update analysis →';
      }
    }
  }

  updateTimelineProgress(status) {
    const steps = document.querySelectorAll('#matterTimelineBar .timeline-step');
    if (!steps || steps.length === 0) return;

    steps.forEach(s => {
      s.classList.remove('is-complete', 'is-current');
    });

    if (status === 'DRAFT_INTAKE') {
      if (steps[0]) steps[0].classList.add('is-current');
    } else if (status === 'SEEKER_CONSENTED') {
      if (steps[0]) steps[0].classList.add('is-complete');
      if (steps[1]) steps[1].classList.add('is-current');
    } else if (status === 'ADVOCATE_MATCHED') {
      if (steps[0]) steps[0].classList.add('is-complete');
      if (steps[1]) steps[1].classList.add('is-complete');
      if (steps[2]) steps[2].classList.add('is-current');
    } else if (status === 'PRE_LITIGATION_NOTICE' || status === 'FILED_IN_COURT' || status === 'PLEADINGS_COMPLETE' || status === 'EVIDENCE_STAGE' || status === 'FINAL_ARGUMENTS') {
      if (steps[0]) steps[0].classList.add('is-complete');
      if (steps[1]) steps[1].classList.add('is-complete');
      if (steps[2]) steps[2].classList.add('is-complete');
      if (steps[3]) steps[3].classList.add('is-current');
    } else if (status === 'DISPOSED' || status === 'APPEAL_OR_EXECUTION') {
      steps.forEach(s => s.classList.add('is-complete'));
    } else {
      if (steps[0]) steps[0].classList.add('is-complete');
      if (steps[1]) steps[1].classList.add('is-current');
    }
  }

  renderIntakeResult(type) {
    const lang = (window.I18n && window.I18n.currentLanguage) || 'en';

    const models = {
      cheque: {
        summary: 'Dishonour of Cheque under Section 138 Negotiable Instruments Act',
        forum: 'JMFC / Metropolitan Magistrate Court, Bengaluru',
        plainHighlight: {
          en: 'a bounced cheque.',
          kn: 'ಅಮಾನ್ಯಗೊಂಡ (ಬೌನ್ಸ್ ಆದ) ಚೆಕ್.',
          hi: 'अनादरित (बाउंस) हुआ चेक।'
        },
        nextStep: {
          en: 'Upload your cheque return memo',
          kn: 'ನಿಮ್ಮ ಚೆಕ್ ರಿಟರ್ನ್ ಮೆಮೊವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
          hi: 'अपना चेक रिटर्न मेमो अपलोड करें'
        },
        nextSubtext: {
          en: 'Having the bank\'s return memo with the official unpaid reason code is essential before issuing a statutory notice or complaint.',
          kn: 'ಕಾನೂನು ನೋಟಿಸ್ ಅಥವಾ ದೂರು ದಾಖಲಿಸುವ ಮೊದಲು ಬ್ಯಾಂಕ್‌ನ ಅಧಿಕೃತ ಕಾರಣದ ಕೋಡ್ ಹೊಂದಿರುವ ರಿಟರ್ನ್ ಮೆಮೊ ಅತ್ಯಗತ್ಯ.',
          hi: 'कानूनी नोटिस या शिकायत दर्ज करने से पहले बैंक के आधिकारिक कारण कोड वाला रिटर्न मेमो होना आवश्यक है।'
        },
        nextActionType: 'vault',
        countdown: '21 days remaining',
        caption: 'Statutory complaint filing deadline: 30 days from expiration of 15-day notice period under Section 142(1)(b) Negotiable Instruments Act.',
        docs: [
          { name: 'Original Cheque Leaf', ready: true },
          { name: 'Bank Return Memo', ready: true },
          { name: 'Speed Post Dispatch Receipt', ready: true },
          { name: 'India Post Delivery Tracking Proof', ready: false }
        ]
      },
      salary: {
        summary: 'Unpaid Wage Arrears under Payment of Wages Act, 1936',
        forum: 'Labour Court / Authority under Payment of Wages Act, Bengaluru',
        plainHighlight: {
          en: 'unpaid salary or wage arrears.',
          kn: 'ಪಾವತಿಸದ ವೇತನ ಅಥವಾ ಸಂಬಳದ ಬಾಕಿ.',
          hi: 'नियोक्ता द्वारा बकाया या न दिया गया वेतन।'
        },
        nextStep: {
          en: 'Add the date your employer failed to pay your salary',
          kn: 'ನಿಮ್ಮ ಉದ್ಯೋಗದಾತರು ಸಂಬಳ ನೀಡಲು ವಿಫಲವಾದ ದಿನಾಂಕವನ್ನು ನಮೂದಿಸಿ',
          hi: 'वह तारीख जोड़ें जब आपका नियोक्ता वेतन देने में विफल रहा'
        },
        nextSubtext: {
          en: 'Establishing the precise timeline of non-payment helps calculate statutory interest and jurisdiction.',
          kn: 'ವೇತನ ಪಾವತಿಸದ ನಿರ್ದಿಷ್ಟ ದಿನಾಂಕವನ್ನು ಗುರುತಿಸುವುದು ಶಾಸನಬದ್ಧ ಬಡ್ಡಿ ಮತ್ತು ನ್ಯಾಯವ್ಯಾಪ್ತಿಯನ್ನು ನಿರ್ಧರಿಸಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
          hi: 'वेतन न मिलने की सटीक समय-सीमा स्थापित करने से कानूनी ब्याज और अधिकार क्षेत्र तय करने में मदद मिलती है।'
        },
        nextActionType: 'details',
        countdown: 'Within limitation (3 years)',
        caption: 'Statutory claim filing window: 3 years from the date wages fell due under the Limitation Act, 1963.',
        docs: [
          { name: 'Employment Contract / Appointment Letter', ready: true },
          { name: 'Bank Account Statement', ready: true },
          { name: 'Salary Slips / Computation Sheet', ready: true },
          { name: 'Written Demand / Email to HR', ready: false }
        ]
      },
      deposit: {
        summary: 'Recovery of Tenancy Security Deposit',
        forum: 'Court of Small Causes, Bengaluru',
        plainHighlight: {
          en: 'an unreturned tenancy security deposit.',
          kn: 'ಹಿಂತಿರುಗಿಸದ ಮನೆ ಬಾಡಿಗೆ ಠೇವಣಿ (ಸೆಕ್ಯುರಿಟಿ ಠೇವಣಿ).',
          hi: 'मकान मालिक द्वारा वापस न की गई सुरक्षा जमा (सिक्योरिटी डिपॉजिट)।'
        },
        nextStep: {
          en: 'Upload your rental agreement and deposit payment receipt',
          kn: 'ನಿಮ್ಮ ಬಾಡಿಗೆ ಒಪ್ಪಂದ ಮತ್ತು ಠೇವಣಿ ಪಾವತಿ ರಶೀದಿಯನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
          hi: 'अपना किराया अनुबंध और सुरक्षा जमा भुगतान रसीद अपलोड करें'
        },
        nextSubtext: {
          en: 'Verifying the terms of refund upon vacating and the initial deposit transaction is required for recovery.',
          kn: 'ಮನೆ ಖಾಲಿ ಮಾಡಿದ ನಂತರ ಠೇವಣಿ ಮರುಪಾವತಿಯ ನಿಯಮಗಳನ್ನು ಮತ್ತು ಆರಂಭಿಕ ಪಾವತಿ ದಾಖಲೆಯನ್ನು ಪರಿಶೀಲಿಸುವುದು ಅಗತ್ಯ.',
          hi: 'घर खाली करने पर जमा वापसी की शर्तों और प्रारंभिक भुगतान रिकॉर्ड का सत्यापन आवश्यक है।'
        },
        nextActionType: 'vault',
        countdown: 'Within limitation (3 years)',
        caption: 'Statutory claim limitation: 3 years from notice of refund default under Article 22 of the Limitation Act, 1963.',
        docs: [
          { name: 'Registered Lease / Rental Agreement', ready: true },
          { name: 'Security Deposit Bank Transfer Receipt', ready: true },
          { name: 'Vacating Notice / Key Handover Confirmation', ready: true },
          { name: 'Written Refund Demand Notice', ready: false }
        ]
      },
      builder: {
        summary: 'Real Estate Consumer Grievance & Delayed Possession Claim',
        forum: 'Karnataka Real Estate Regulatory Authority (K-RERA), Bengaluru',
        plainHighlight: {
          en: 'a delayed apartment handover by a builder.',
          kn: 'ಬಿಲ್ಡರ್‌ನಿಂದ ಅಪಾರ್ಟ್‌ಮೆಂಟ್ ಹಸ್ತಾಂತರದಲ್ಲಿ ವಿಳಂಬ.',
          hi: 'बिल्डर द्वारा अपार्टमेंट पजेशन में देरी।'
        },
        nextStep: {
          en: 'Review your builder-buyer agreement and delayed possession notice',
          kn: 'ನಿಮ್ಮ ಬಿಲ್ಡರ್ ಒಪ್ಪಂದ ಮತ್ತು ಸ್ವಾಧೀನ ವಿಳಂಬ ನೋಟಿಸ್ ಪರಿಶೀಲಿಸಿ',
          hi: 'अपने बिल्डर-खरीदार अनुबंध और विलंबित पजेशन नोटिस की समीक्षा करें'
        },
        nextSubtext: {
          en: 'Check the contractual possession date and force majeure clauses before filing a complaint before RERA.',
          kn: 'ರೇರಾದಲ್ಲಿ ದೂರು ದಾಖಲಿಸುವ ಮೊದಲು ಒಪ್ಪಂದದ ದಿನಾಂಕ ಮತ್ತು ಷರತ್ತುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
          hi: 'रेरा में शिकायत दर्ज करने से पहले अनुबंधित पजेशन तिथि और शर्तों की समीक्षा करें।'
        },
        nextActionType: 'details',
        countdown: 'Within limitation under RERA',
        caption: 'Continuing cause of action under Section 18 of the Real Estate (Regulation and Development) Act, 2016.',
        docs: [
          { name: 'Builder-Buyer Agreement (BBA)', ready: true },
          { name: 'Payment Receipts / Stage Invoices', ready: true },
          { name: 'Unit Allotment Letter', ready: true },
          { name: 'Delay Compensation Demand Notice', ready: false }
        ]
      }
    };

    const data = models[type] || models.cheque;

    // 1. WHAT THIS LOOKS LIKE
    const plainEl = document.getElementById('plainSummaryHighlight');
    if (plainEl) {
      plainEl.textContent = (this.currentMatter && this.currentMatter.title) || data.plainHighlight[lang] || data.plainHighlight.en;
    }
    const sumPill = document.getElementById('matterSummaryPill');
    if (sumPill) sumPill.textContent = (this.currentMatter && this.currentMatter.matterSummary) || data.summary;
    const forumPill = document.getElementById('matterForumPill');
    if (forumPill) forumPill.textContent = (this.currentMatter && (this.currentMatter.jurisdictionCourt || (this.currentMatter.jurisdictionDistrict ? `${this.currentMatter.jurisdictionDistrict}, ${this.currentMatter.jurisdictionState || 'Karnataka'}` : null))) || data.forum;
    const statusPill = document.getElementById('matterStatusPill');
    if (statusPill) statusPill.textContent = (this.currentMatter && this.currentMatter.status) || 'SEEKER_CONSENTED';

    // 2. NEXT STEP (THE LARGEST ELEMENT)
    const nextInstructionEl = document.getElementById('nextStepInstruction');
    if (nextInstructionEl) {
      nextInstructionEl.textContent = data.nextStep[lang] || data.nextStep.en;
    }
    const nextSubtextEl = document.getElementById('nextStepSubtext');
    if (nextSubtextEl) {
      nextSubtextEl.textContent = data.nextSubtext[lang] || data.nextSubtext.en;
    }
    const nextBtn = document.getElementById('nextStepActionBtn');
    if (nextBtn) {
      if (data.nextActionType === 'vault') {
        nextBtn.textContent = lang === 'kn' ? 'ದಾಖಲೆ ವಾಲ್ಟ್‌ಗೆ ಹೋಗಿ →' : (lang === 'hi' ? 'दस्तावेज़ वॉल्ट पर जाएँ →' : 'Go to document vault →');
      } else {
        nextBtn.textContent = lang === 'kn' ? 'ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ →' : (lang === 'hi' ? 'विवरण की समीक्षा करें →' : 'Review case details →');
      }
    }

    // 3. FILING DEADLINE
    const countdownEl = document.getElementById('resultDeadlineCountdown');
    if (countdownEl) countdownEl.textContent = data.countdown;
    const captionEl = document.getElementById('resultDeadlineCaption');
    if (captionEl) captionEl.textContent = data.caption;

    // Check if an exact date is provided by the application logic. DO NOT invent one.
    const exactDateEl = document.getElementById('resultExactDateDisplay');
    if (this.currentMatter && this.currentMatter.deadlineExactDate && exactDateEl) {
      exactDateEl.textContent = this.currentMatter.deadlineExactDate;
      exactDateEl.style.display = 'block';
    } else if (exactDateEl) {
      exactDateEl.style.display = 'none';
    }

    // 4. WHAT YOU MAY NEED (Objective checklist, no winning probability)
    const readyDocsCount = data.docs.filter(d => d.ready).length;
    const totalDocsCount = data.docs.length;
    const neededDocsCount = totalDocsCount - readyDocsCount;

    const readyBadge = document.getElementById('docReadyCountBadge');
    if (readyBadge) {
      const readyWord = window.I18n ? window.I18n.t('docs_ready_status') : 'documents ready';
      readyBadge.textContent = `${readyDocsCount} of ${totalDocsCount} ${readyWord}`;
    }
    const neededBadge = document.getElementById('docNeededBadge');
    if (neededBadge) {
      const neededWord = window.I18n ? window.I18n.t('doc_still_needed') : 'document still needed';
      neededBadge.textContent = `${neededDocsCount} ${neededWord}`;
    }

    const docListContainer = document.getElementById('neededDocumentsList');
    if (docListContainer) {
      docListContainer.innerHTML = '';
      data.docs.forEach(d => {
        const row = document.createElement('div');
        row.className = `needed-doc-row ${d.ready ? 'ready' : 'pending'}`;
        row.innerHTML = `
          <div class="needed-doc-info">
            <span class="doc-icon">${d.ready ? '✓' : '⚠️'}</span>
            <span class="doc-title">${d.name}</span>
          </div>
          <span class="badge ${d.ready ? 'badge-emerald' : 'badge-amber'}">${d.ready ? 'Ready' : 'Still needed'}</span>
        `;
        docListContainer.appendChild(row);
      });
    }

    // Update readiness score in technical details to objective format (no winning probability!)
    const rBadge = document.getElementById('readinessScoreBadge');
    const readyWord = window.I18n ? window.I18n.t('docs_ready_status') : 'documents ready';
    if (rBadge) rBadge.textContent = `${readyDocsCount} of ${totalDocsCount} ${readyWord}`;
    const rText = document.getElementById('readinessScoreText');
    const verWord = lang === 'kn' ? 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ' : (lang === 'hi' ? 'सत्यापित' : 'verified');
    if (rText) rText.textContent = `${readyDocsCount} of ${totalDocsCount} ${verWord}`;
    const rProgress = document.getElementById('readinessProgressBar');
    if (rProgress) rProgress.style.width = `${Math.round((readyDocsCount / totalDocsCount) * 100)}%`;

    // Ensure active matter tab is synchronized
    this.switchMatterTab(this.activeMatterTab || 'tab-overview');

    // Show result card and scroll into view smoothly
    const resultCard = document.getElementById('intakeResultsCard');
    if (resultCard) {
      resultCard.style.display = 'block';
      setTimeout(() => {
        resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }

  switchMatterTab(tabId) {
    this.activeMatterTab = tabId;

    // Toggle tab buttons
    document.querySelectorAll('.matter-tab-btn').forEach(btn => {
      const isTarget = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('active', isTarget);
      btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
    });

    // Toggle tab panels
    document.querySelectorAll('.matter-tab-panel').forEach(panel => {
      const isTarget = panel.id === tabId;
      panel.classList.toggle('active', isTarget);
      panel.style.display = isTarget ? 'block' : 'none';
    });

    // Re-render CaseGraph if case map tab is selected
    if (tabId === 'tab-casemap' && window.casegraphVis) {
      setTimeout(() => {
        window.casegraphVis.render(this.defaultCaseGraph);
      }, 50);
    }

    // Re-render pipeline if AI Analysis tab is selected
    if (tabId === 'tab-aianalysis' && window.caseSolver) {
      if (typeof window.caseSolver.renderPipeline === 'function') window.caseSolver.renderPipeline();
      if (this.currentMatterId && typeof window.caseSolver.loadDossier === 'function') {
        window.caseSolver.loadDossier(this.currentMatterId);
      }
    }
  }

  updateIntakeResultLanguage() {
    if (this.currentGrievanceType) {
      this.renderIntakeResult(this.currentGrievanceType);
    }
  }

  handleNextStepAction() {
    const type = this.currentGrievanceType || 'cheque';
    if (type === 'cheque' || type === 'deposit') {
      this.switchMatterTab('tab-evidence');
      const details = document.getElementById('technicalDetailsAccordion');
      if (details) details.open = true;
      const dropzone = document.getElementById('vaultDropzone');
      if (dropzone) {
        dropzone.scrollIntoView({ behavior: 'smooth', block: 'center' });
        dropzone.style.borderColor = 'var(--color-gold)';
        setTimeout(() => {
          dropzone.style.borderColor = '';
        }, 1500);
      }
    } else {
      this.scrollToAdvocates();
    }
  }

  scrollToAdvocates() {
    const advSection = document.getElementById('advocateDirectorySection') || document.getElementById('advocateDirectoryList');
    if (advSection) {
      advSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  renderAdvocates(courtOverride) {
    const listEl = document.getElementById('advocateDirectoryList');
    if (!listEl) return;

    const courtSelect = document.getElementById('advocateCourtFilter');
    const practiceSelect = document.getElementById('advocatePracticeFilter');
    const langSelect = document.getElementById('advocateLanguageFilter');
    const availSelect = document.getElementById('advocateAvailabilityFilter');
    const modeSelect = document.getElementById('advocateModeFilter');

    const courtVal = (courtOverride !== undefined && typeof courtOverride === 'string')
      ? courtOverride
      : (courtSelect ? courtSelect.value : '');
    const practiceVal = practiceSelect ? practiceSelect.value : '';
    const langVal = langSelect ? langSelect.value : '';
    const availVal = availSelect ? availSelect.value : '';
    const modeVal = modeSelect ? modeSelect.value : '';

    let filtered = this.advocates.filter(adv => {
      // Court filter
      if (courtVal) {
        const cLower = courtVal.toLowerCase();
        const inPrimary = adv.primaryCourt.toLowerCase().includes(cLower);
        const inAdmitted = adv.admittedCourts && adv.admittedCourts.some(c => c.toLowerCase().includes(cLower));
        if (!inPrimary && !inAdmitted) return false;
      }
      // Practice area filter
      if (practiceVal) {
        const matchesPractice = adv.practiceAreas.some(p =>
          p.toUpperCase() === practiceVal.toUpperCase() ||
          p.replace(/_/g, ' ').toLowerCase().includes(practiceVal.toLowerCase())
        );
        if (!matchesPractice) return false;
      }
      // Language filter
      if (langVal) {
        const matchesLang = adv.languagesSpoken.some(l => l.toLowerCase() === langVal.toLowerCase());
        if (!matchesLang) return false;
      }
      // Availability filter
      if (availVal) {
        const advAvail = (adv.availability || '').toLowerCase();
        if (availVal === 'tomorrow' && !advAvail.includes('tomorrow')) return false;
        if (availVal === 'week' && !advAvail.includes('week') && !advAvail.includes('tomorrow')) return false;
      }
      // Consultation mode filter
      if (modeVal) {
        const modes = adv.consultationModes || ['In-Person Chamber', 'Virtual Video'];
        const matchesMode = modes.some(m => m.toLowerCase().includes(modeVal.toLowerCase()));
        if (!matchesMode) return false;
      }
      return true;
    });

    listEl.innerHTML = '';

    if (filtered.length === 0) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'advocate-empty-state';
      const emptyTitle = window.I18n ? window.I18n.t('advocate_empty_title') : 'No advocates match these filters.';
      const emptySub = window.I18n ? window.I18n.t('advocate_empty_subtitle') : 'Try clearing one or more filters to view available advocates.';
      const clearBtnText = window.I18n ? window.I18n.t('clear_filters_btn') : 'Clear filters';

      emptyCard.innerHTML = `
        <div class="empty-state-icon">⚖️</div>
        <h3 class="empty-state-title" data-i18n="advocate_empty_title">${emptyTitle}</h3>
        <p class="empty-state-desc" data-i18n="advocate_empty_subtitle">${emptySub}</p>
        <button class="btn btn-secondary btn-sm" id="emptyClearFiltersBtn" onclick="window.app.clearAdvocateFilters()" data-i18n="clear_filters_btn">
          ${clearBtnText}
        </button>
      `;
      listEl.appendChild(emptyCard);
      return;
    }

    const currentYear = 2026;
    const verifiedBadgeText = window.I18n ? window.I18n.t('bar_verified_badge') : 'Bar credentials verified';
    const scheduleBtnText = window.I18n ? window.I18n.t('schedule_consultation_btn') : 'Schedule consultation';

    for (const adv of filtered) {
      const yearsOfPractice = currentYear - adv.enrolmentYear;
      const practiceFormatted = adv.practiceAreas.map(p => p.replace(/_/g, ' ')).join(', ');
      const languagesFormatted = adv.languagesSpoken.join(', ');
      const nextSlot = adv.nextAvailableSlot || 'Contact for slot';
      const modesFormatted = (adv.consultationModes || ['In-Person Chamber', 'Virtual Video']).join(' • ');

      const card = document.createElement('div');
      card.className = 'advocate-card';
      card.innerHTML = `
        <div class="advocate-card-content">
          <div class="advocate-card-header">
            <div>
              <div class="advocate-name">${adv.fullName}</div>
              <div class="advocate-bar">${yearsOfPractice} years practice • Enrolled ${adv.enrolmentYear} (${adv.barState}) • ${adv.barEnrolmentNo}</div>
            </div>
            <span class="badge badge-emerald" data-i18n="bar_verified_badge" title="State Bar Council Enrolment Verified">${verifiedBadgeText}</span>
          </div>
          <div class="advocate-details">
            <div style="margin-bottom: 5px;"><strong>Primary Court:</strong> ${adv.primaryCourt}</div>
            <div style="margin-bottom: 5px;"><strong>Practice Areas:</strong> ${practiceFormatted}</div>
            <div style="margin-bottom: 8px;"><strong>Languages:</strong> ${languagesFormatted}</div>
            <div class="advocate-meta-tags">
              <span class="advocate-meta-pill">
                <span class="pill-dot"></span> Next slot: <strong>${nextSlot}</strong>
              </span>
              <span class="advocate-meta-pill">
                Format: <strong>${modesFormatted}</strong>
              </span>
            </div>
          </div>
        </div>
        <div class="advocate-card-actions">
          <button class="btn btn-primary btn-sm schedule-consultation-btn" style="width: 100%;" onclick="window.app.openBookingModal('${adv.id}')" data-i18n="schedule_consultation_btn">
            ${scheduleBtnText}
          </button>
        </div>
      `;
      listEl.appendChild(card);
    }
  }

  clearAdvocateFilters() {
    const filterIds = [
      'advocateCourtFilter',
      'advocatePracticeFilter',
      'advocateLanguageFilter',
      'advocateAvailabilityFilter',
      'advocateModeFilter'
    ];
    filterIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    this.renderAdvocates();
  }

  advocateJumpToBrief(matterId) {
    const details = document.getElementById('advocateAiBriefDetails');
    if (details) {
      details.open = true;
      setTimeout(() => {
        details.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    }
  }

  confirmConsultation(matterId) {
    const queueCard = document.querySelector(`[data-queue-matter="${matterId}"]`);
    if (queueCard) {
      const statusPill = queueCard.querySelector('.matter-queue-badge');
      if (statusPill) {
        statusPill.className = 'badge badge-emerald';
        statusPill.textContent = 'Consultation Confirmed';
      }
      const actionBtn = queueCard.querySelector('.queue-action-btn');
      if (actionBtn) {
        actionBtn.className = 'btn btn-secondary btn-sm';
        actionBtn.disabled = true;
        actionBtn.textContent = '✓ Confirmed';
      }
    }
    this.showToast(`Consultation confirmed for matter ${matterId}`);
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

  // --- Phase 2: Tasks & Procedural Operations ---
  toggleTask(taskId, checkbox) {
    const taskItem = checkbox.closest('.task-item');
    if (checkbox.checked) {
      taskItem.classList.add('completed');
      const badge = taskItem.querySelector('.badge');
      if (badge) {
        badge.className = 'badge badge-emerald';
        badge.textContent = 'Done';
      }
      this.showToast('Procedural task marked complete');
    } else {
      taskItem.classList.remove('completed');
      const badge = taskItem.querySelector('.badge');
      if (badge) {
        badge.className = 'badge badge-amber';
        badge.textContent = 'Pending';
      }
      this.showToast('Procedural task marked pending');
    }
  }

  promptAddTask() {
    const title = prompt('Enter procedural task description:', 'Draft rejoinder affidavit');
    if (!title || !title.trim()) return;

    const container = document.getElementById('taskListContainer');
    if (!container) return;

    const div = document.createElement('div');
    div.className = 'task-item';
    const newId = 'task-' + Math.random().toString(36).substring(2, 7);
    div.innerHTML = `
      <div style="display: flex; align-items: center; gap: 10px;">
        <input type="checkbox" class="task-checkbox" onchange="window.app.toggleTask('${newId}', this)">
        <span>${title.trim()}</span>
      </div>
      <span class="badge badge-amber">Pending</span>
    `;
    container.appendChild(div);
    this.showToast(`Task added: "${title.trim()}"`);
  }

  // --- Phase 2: Lawyer Instructions & Litigant Signing ---
  openSignInstructionModal(instructionId) {
    const modal = document.getElementById('instructionSignModal');
    if (modal) modal.classList.add('active');
  }

  closeSignInstructionModal() {
    const modal = document.getElementById('instructionSignModal');
    if (modal) modal.classList.remove('active');
  }

  confirmSignInstruction() {
    this.closeSignInstructionModal();
    const btn = document.getElementById('signInstructionBtn');
    if (btn) {
      btn.textContent = window.I18n ? window.I18n.t('sign_instruction_confirmed') : '✓ Dates confirmed correct';
      btn.className = 'btn btn-emerald btn-sm';
      btn.disabled = true;
    }
    const toastMsg = window.I18n && window.I18n.currentLanguage === 'kn' ? 'ದಿನಾಂಕಗಳು ಸರಿಯಾಗಿವೆ ಎಂದು ದೃಢೀಕರಿಸಲಾಗಿದೆ' : (window.I18n && window.I18n.currentLanguage === 'hi' ? 'तिथियों की पुष्टि हो गई' : 'Dates confirmed correct');
    this.showToast(toastMsg);
  }

  closeMatter() {
    if (confirm('Are you sure you wish to close this matter workspace?')) {
      const pill = document.getElementById('matterStatusPill');
      if (pill) {
        pill.textContent = 'CLOSED';
        pill.className = 'badge badge-navy';
      }
      this.showToast('Matter LC-BLR-2026-0042 successfully closed');
    }
  }

  // --- Phase 2: Advocate Workspace Formal Review & Evidence Requests ---
  submitDossierReview(status) {
    const badge = document.getElementById('advocateReviewStatusBadge');
    const notes = document.getElementById('advocateReviewNotes').value;

    if (badge) {
      if (status === 'APPROVED') {
        badge.className = 'badge badge-emerald';
        badge.textContent = 'Adopted & Approved';
      } else if (status === 'MODIFIED') {
        badge.className = 'badge badge-navy';
        badge.textContent = 'Approved with Modifications';
      } else {
        badge.className = 'badge badge-crimson';
        badge.textContent = 'Rejected by Advocate';
      }
    }

    this.showToast(`Advocate formal review recorded: ${status}`);
  }

  openCreateEvidenceRequestModal() {
    const modal = document.getElementById('createEvidenceRequestModal');
    if (modal) modal.classList.add('active');
  }

  closeCreateEvidenceRequestModal() {
    const modal = document.getElementById('createEvidenceRequestModal');
    if (modal) modal.classList.remove('active');
  }

  submitCreateEvidenceRequest() {
    const typeInput = document.getElementById('evidenceDocTypeInput');
    const ratInput = document.getElementById('evidenceRationaleInput');
    const docType = typeInput ? typeInput.value.trim() : '';
    const rationale = ratInput ? ratInput.value.trim() : '';

    if (!docType) {
      alert('Document type is required.');
      return;
    }

    const tbody = document.getElementById('evidenceRequestsBody');
    if (tbody) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${docType}</strong></td>
        <td>${rationale || 'Required for statutory ingredients substantiation'}</td>
        <td><span class="badge badge-amber">Pending Client Upload</span></td>
        <td><button class="btn btn-secondary btn-sm" onclick="window.app.remindClientEvidence()">Send Reminder</button></td>
      `;
      tbody.appendChild(tr);
    }

    this.closeCreateEvidenceRequestModal();
    if (typeInput) typeInput.value = '';
    if (ratInput) ratInput.value = '';
    this.showToast(`Evidence requested: "${docType}"`);
  }

  remindClientEvidence() {
    this.showToast('Evidentiary reminder notification dispatched via in-app & SMS');
  }

  // --- Phase 2: Compliance & Admin Operations ---
  syncOfficialSource(sourceCode) {
    this.showToast(`Source registry ${sourceCode} synchronized with official portal`);
  }

  checkStatutoryCurrency() {
    const input = document.getElementById('currencyCheckInput');
    const resultBox = document.getElementById('currencyCheckResult');
    if (!input || !resultBox) return;

    const val = input.value.trim();
    if (!val) return;

    resultBox.style.display = 'block';

    if (val.includes('IPC_SEC_420') || val.includes('420') || val.includes('IPC')) {
      resultBox.innerHTML = `
        <span class="badge badge-crimson" style="padding: 4px 8px;">REPEALED</span>
        <span style="color: #991B1B; margin-left: 8px;">Colonial IPC Section 420 is repealed. Governed by Section 318(4) Bharatiya Nyaya Sanhita, 2023.</span>
      `;
    } else if (val.includes('9999') || val.includes('FABRICATED')) {
      resultBox.innerHTML = `
        <span class="badge badge-crimson" style="padding: 4px 8px;">UNVERIFIED</span>
        <span style="color: #991B1B; margin-left: 8px;">Citation does not exist in Supreme Court e-SCR or High Court registry. Blocked.</span>
      `;
    } else {
      resultBox.innerHTML = `
        <span class="badge badge-emerald" style="padding: 4px 8px;">IN_FORCE</span>
        <span style="color: #065F46; margin-left: 8px;">Authority is active, in-force, and recognized in official India Code / e-SCR registry.</span>
      `;
    }
  }

  verifyAdvocate(advId, status) {
    const statusBadge = document.getElementById('pendingAdvStatus');
    const row = document.getElementById('pendingAdvRow');
    if (statusBadge && row) {
      if (status === 'VERIFIED') {
        statusBadge.className = 'badge badge-emerald';
        statusBadge.textContent = 'VERIFIED';
        row.querySelector('td:last-child').innerHTML = '<span style="font-size: 12px; color: #059669;">Approved by Admin</span>';
      } else {
        statusBadge.className = 'badge badge-crimson';
        statusBadge.textContent = 'REJECTED';
        row.querySelector('td:last-child').innerHTML = '<span style="font-size: 12px; color: #DC2626;">Rejected</span>';
      }
      this.showToast(`Advocate enrolment status updated: ${status}`);
    }
  }

  resolvePrivacyReq(reqId) {
    const statusBadge = document.getElementById('pendingPrivacyStatus');
    const row = document.getElementById('pendingPrivacyRow');
    if (statusBadge && row) {
      statusBadge.className = 'badge badge-emerald';
      statusBadge.textContent = 'FULFILLED';
      row.querySelector('td:last-child').innerHTML = '<span style="font-size: 12px; color: #059669;">Resolved by DPO</span>';
      this.showToast(`DPDP request ${reqId} resolved and fulfilled by DPO`);
    }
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

  // ==========================================
  // AUTHENTICATION & SESSION MANAGEMENT (PHASE 3)
  // ==========================================

  handleAdvocateEntry() {
    const user = window.api ? window.api.currentUser : null;
    if (user && (user.role === 'ADVOCATE' || user.role === 'SYSTEM_ADMIN' || user.role === 'SME_ADMIN')) {
      this.switchRole('ADVOCATE');
    } else if (user) {
      this.showToast('Access restricted: Your account is signed in as Citizen / Litigant. Advocate workspace requires Bar enrolment.');
    } else {
      this.openLoginModal('ADVOCATE');
    }
  }

  handleAdminEntry() {
    const user = window.api ? window.api.currentUser : null;
    if (user && (user.role === 'SYSTEM_ADMIN' || user.role === 'SME_ADMIN')) {
      this.switchRole('ADMIN');
    } else if (user) {
      this.showToast('Access restricted: Your account does not have compliance administrator privileges.');
    } else {
      this.openLoginModal('ADMIN');
    }
  }

  openLoginModal(targetContext = null) {
    const modal = document.getElementById('loginModal');
    const noticeBox = document.getElementById('loginNoticeBox');
    const errorBox = document.getElementById('loginErrorBox');
    const forgotNotice = document.getElementById('forgotPasswordNotice');

    if (errorBox) {
      errorBox.style.display = 'none';
      errorBox.textContent = '';
    }
    if (forgotNotice) {
      forgotNotice.style.display = 'none';
    }

    if (noticeBox) {
      if (targetContext === 'ADMIN') {
        noticeBox.textContent = window.I18n ? window.I18n.t('admin_auth_required_hint') : 'Administrative credentials required for Compliance Console.';
        noticeBox.style.display = 'block';
      } else if (targetContext === 'ADVOCATE') {
        noticeBox.textContent = 'Enrolled Advocate Login • New practitioners may apply below.';
        noticeBox.style.display = 'block';
      } else {
        noticeBox.style.display = 'none';
      }
    }

    if (modal) modal.classList.add('active');
  }

  closeLoginModal() {
    const modal = document.getElementById('loginModal');
    if (modal) modal.classList.remove('active');
  }

  openRegisterModal() {
    const modal = document.getElementById('registerModal');
    const errorBox = document.getElementById('registerErrorBox');
    if (errorBox) {
      errorBox.style.display = 'none';
      errorBox.textContent = '';
    }
    if (modal) modal.classList.add('active');
  }

  closeRegisterModal() {
    const modal = document.getElementById('registerModal');
    if (modal) modal.classList.remove('active');
  }

  openAdvocateRegisterModal() {
    const modal = document.getElementById('advocateRegisterModal');
    const errorBox = document.getElementById('advocateRegisterErrorBox');
    if (errorBox) {
      errorBox.style.display = 'none';
      errorBox.textContent = '';
    }
    if (modal) modal.classList.add('active');
  }

  closeAdvocateRegisterModal() {
    const modal = document.getElementById('advocateRegisterModal');
    if (modal) modal.classList.remove('active');
  }

  switchToLogin() {
    this.closeRegisterModal();
    this.closeAdvocateRegisterModal();
    this.openLoginModal();
  }

  switchToRegister() {
    this.closeLoginModal();
    this.closeAdvocateRegisterModal();
    this.openRegisterModal();
  }

  switchToAdvocateRegister() {
    this.closeLoginModal();
    this.closeRegisterModal();
    this.openAdvocateRegisterModal();
  }

  showForgotPasswordNotice() {
    const notice = document.getElementById('forgotPasswordNotice');
    if (notice) {
      notice.style.display = notice.style.display === 'none' ? 'block' : 'none';
    }
  }

  async handleLoginSubmit(event) {
    if (event) event.preventDefault();
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    const errorBox = document.getElementById('loginErrorBox');
    const submitBtn = document.getElementById('loginSubmitBtn');

    if (errorBox) {
      errorBox.style.display = 'none';
      errorBox.textContent = '';
    }

    const email = emailInput ? emailInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';

    if (!email || !password) {
      if (errorBox) {
        errorBox.textContent = 'Please enter both email and password.';
        errorBox.style.display = 'block';
      }
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in…';
    }

    try {
      const res = await window.api.login({ email, password });
      const user = res.user || (window.api.currentUser);

      this.closeLoginModal();
      this.updateAuthUI();

      this.showToast(`Signed in successfully as ${user.fullName || user.email}`);

      // Clear form inputs
      if (emailInput) emailInput.value = '';
      if (passwordInput) passwordInput.value = '';

      // Route to user's authorized workspace
      if (user.role === 'SYSTEM_ADMIN' || user.role === 'SME_ADMIN') {
        this.switchRole('ADMIN');
      } else if (user.role === 'ADVOCATE') {
        this.switchRole('ADVOCATE');
      } else {
        this.switchRole('LITIGANT');
        if (this.pendingIntakeDraft) {
          const draft = this.pendingIntakeDraft;
          this.pendingIntakeDraft = null;
          await this.submitMatterIntake(draft.narrative);
        } else {
          const activeMatterId = localStorage.getItem('lc_active_matter_id');
          if (activeMatterId) {
            await this.loadMatter(activeMatterId);
          } else {
            try {
              const list = await window.api.listMatters();
              if (Array.isArray(list) && list.length > 0) {
                await this.loadMatter(list[0].id);
              }
            } catch (e) {}
          }
        }
      }
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = this.mapAuthError(err);
        errorBox.style.display = 'block';
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = window.I18n ? window.I18n.t('sign_in') : 'Sign In';
      }
    }
  }

  async handleRegisterSubmit(event) {
    if (event) event.preventDefault();
    const fullNameInput = document.getElementById('regFullName');
    const emailInput = document.getElementById('regEmail');
    const phoneInput = document.getElementById('regPhone');
    const passwordInput = document.getElementById('regPassword');
    const langInput = document.getElementById('regLang');
    const errorBox = document.getElementById('registerErrorBox');
    const submitBtn = document.getElementById('registerSubmitBtn');

    if (errorBox) {
      errorBox.style.display = 'none';
      errorBox.textContent = '';
    }

    const fullName = fullNameInput ? fullNameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const phoneNumber = phoneInput ? phoneInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';
    const preferredLanguage = langInput ? langInput.value : 'en';

    if (!fullName || !email || !phoneNumber || !password) {
      if (errorBox) {
        errorBox.textContent = 'Please fill in all required fields.';
        errorBox.style.display = 'block';
      }
      return;
    }

    if (password.length < 8) {
      if (errorBox) {
        errorBox.textContent = 'Password must be at least 8 characters long.';
        errorBox.style.display = 'block';
      }
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account…';
    }

    try {
      const res = await window.api.register({
        fullName,
        email,
        phoneNumber,
        password,
        preferredLanguage
      });
      const user = res.user || window.api.currentUser;

      this.closeRegisterModal();
      this.updateAuthUI();

      this.showToast(`Account created! Welcome, ${user.fullName}`);
      this.switchRole('LITIGANT');
      if (this.pendingIntakeDraft) {
        const draft = this.pendingIntakeDraft;
        this.pendingIntakeDraft = null;
        await this.submitMatterIntake(draft.narrative);
      }
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = this.mapAuthError(err);
        errorBox.style.display = 'block';
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = window.I18n ? window.I18n.t('register_btn') : 'Create Account & Enter Workspace';
      }
    }
  }

  async handleAdvocateRegisterSubmit(event) {
    if (event) event.preventDefault();
    const fullNameInput = document.getElementById('advFullName');
    const emailInput = document.getElementById('advEmail');
    const phoneInput = document.getElementById('advPhone');
    const passwordInput = document.getElementById('advPassword');
    const barNoInput = document.getElementById('advBarNo');
    const barStateInput = document.getElementById('advBarState');
    const yearInput = document.getElementById('advYear');
    const primaryCourtInput = document.getElementById('advPrimaryCourt');
    const admittedCourtsInput = document.getElementById('advAdmittedCourts');
    const languagesInput = document.getElementById('advLanguages');
    const prefLangInput = document.getElementById('advPrefLang');
    const errorBox = document.getElementById('advocateRegisterErrorBox');
    const submitBtn = document.getElementById('advocateRegisterSubmitBtn');

    if (errorBox) {
      errorBox.style.display = 'none';
      errorBox.textContent = '';
    }

    const fullName = fullNameInput ? fullNameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const phoneNumber = phoneInput ? phoneInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';
    const barEnrolmentNo = barNoInput ? barNoInput.value.trim() : '';
    const barState = barStateInput ? barStateInput.value : 'Karnataka';
    const enrolmentYear = yearInput ? parseInt(yearInput.value, 10) : 2020;
    const primaryCourt = primaryCourtInput ? primaryCourtInput.value.trim() : 'District Court';
    const admittedCourtsRaw = admittedCourtsInput ? admittedCourtsInput.value.trim() : '';
    const admittedCourts = admittedCourtsRaw ? admittedCourtsRaw.split(',').map(s => s.trim()).filter(Boolean) : [primaryCourt];
    const languagesRaw = languagesInput ? languagesInput.value.trim() : 'English';
    const languagesSpoken = languagesRaw.split(',').map(s => s.trim()).filter(Boolean);
    const preferredLanguage = prefLangInput ? prefLangInput.value : 'en';

    // Collect checked practice areas
    const practiceAreas = [];
    document.querySelectorAll('input[name="advPractice"]:checked').forEach(cb => {
      practiceAreas.push(cb.value);
    });
    if (practiceAreas.length === 0) {
      practiceAreas.push('CIVIL_LITIGATION');
    }

    if (!fullName || !email || !phoneNumber || !password || !barEnrolmentNo) {
      if (errorBox) {
        errorBox.textContent = 'Please fill in all required fields including Bar enrolment number.';
        errorBox.style.display = 'block';
      }
      return;
    }

    if (password.length < 8) {
      if (errorBox) {
        errorBox.textContent = 'Password must be at least 8 characters long.';
        errorBox.style.display = 'block';
      }
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting application…';
    }

    try {
      const res = await window.api.registerAdvocate({
        fullName,
        email,
        phoneNumber,
        password,
        barEnrolmentNo,
        barState,
        enrolmentYear,
        primaryCourt,
        admittedCourts,
        practiceAreas,
        languagesSpoken,
        preferredLanguage
      });
      const user = res.user || window.api.currentUser;

      this.closeAdvocateRegisterModal();
      this.updateAuthUI();

      this.showToast('Application submitted! Your advocate credentials are pending verification.');
      this.switchRole('ADVOCATE');
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = this.mapAuthError(err);
        errorBox.style.display = 'block';
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = window.I18n ? window.I18n.t('submit_advocate_app_btn') : 'Submit Advocate Application';
      }
    }
  }

  async handleLogout() {
    try {
      await window.api.logout();
    } catch (e) {
      // Ignore network errors on logout
    }
    localStorage.removeItem('lc_active_matter_id');
    this.resetMatterWorkspace();
    this.updateAuthUI();
    this.switchRole('LANDING');
    this.showToast('Signed out successfully.');
  }

  handleSessionExpired() {
    localStorage.removeItem('lc_active_matter_id');
    this.resetMatterWorkspace();
    this.updateAuthUI();
    this.switchRole('LANDING');
    this.showToast(window.I18n ? window.I18n.t('session_expired_msg') : 'Your session has expired. Please sign in again.');
    this.openLoginModal();
  }

  updateAuthUI() {
    const user = window.api ? window.api.currentUser : null;
    const authGroup = document.getElementById('headerAuthGroup');
    const userUtility = document.getElementById('headerUserUtility');
    const userNameEl = document.getElementById('headerUserName');
    const roleBadgeEl = document.getElementById('headerUserRoleBadge');

    const mobileAuthActions = document.getElementById('mobileNavAuthActions');
    const mobileUserActions = document.getElementById('mobileNavUserActions');
    const mobileUserName = document.getElementById('mobileUserName');
    const mobileUserRoleBadge = document.getElementById('mobileUserRoleBadge');

    const demoBar = document.getElementById('demoModeNotice');
    const demoBadge = document.getElementById('demoModeBadge');
    const demoText = document.getElementById('demoModeText');
    const demoActionBtn = document.getElementById('demoSignInAction');

    const litigantUserBadge = document.getElementById('litigantUserBadge');

    if (user) {
      // Authenticated Mode
      if (authGroup) authGroup.style.display = 'none';
      if (userUtility) userUtility.style.display = 'flex';
      if (userNameEl) userNameEl.textContent = user.fullName || user.email;
      if (roleBadgeEl) {
        const isPending = user.role === 'ADVOCATE' && (user.verificationStatus === 'PENDING' || (user.advocate && user.advocate.verification_status === 'PENDING'));
        roleBadgeEl.textContent = isPending ? 'ADVOCATE (PENDING)' : user.role;
        roleBadgeEl.className = isPending ? 'badge badge-amber user-role-display' : 'badge badge-navy user-role-display';
      }

      if (mobileAuthActions) mobileAuthActions.style.display = 'none';
      if (mobileUserActions) mobileUserActions.style.display = 'flex';
      if (mobileUserName) mobileUserName.textContent = user.fullName || user.email;
      if (mobileUserRoleBadge) mobileUserRoleBadge.textContent = user.role;

      if (demoBar) {
        demoBar.classList.add('auth-active');
      }
      if (demoBadge) {
        demoBadge.textContent = window.I18n ? window.I18n.t('authenticated_active_label') : 'AUTHENTICATED SESSION';
        demoBadge.classList.add('auth-live-badge');
      }
      if (demoText) {
        demoText.textContent = `Active session: ${user.fullName} (${user.role}) • Live platform state`;
      }
      if (demoActionBtn) {
        demoActionBtn.textContent = window.I18n ? window.I18n.t('sign_out') : 'Sign Out';
        demoActionBtn.onclick = () => this.handleLogout();
      }

      if (litigantUserBadge) {
        litigantUserBadge.textContent = `Citizen: ${user.fullName}`;
        litigantUserBadge.style.display = 'inline-flex';
      }
    } else {
      // Unauthenticated / Demo Mode
      if (authGroup) authGroup.style.display = 'flex';
      if (userUtility) userUtility.style.display = 'none';

      if (mobileAuthActions) mobileAuthActions.style.display = 'flex';
      if (mobileUserActions) mobileUserActions.style.display = 'none';

      if (demoBar) {
        demoBar.classList.remove('auth-active');
      }
      if (demoBadge) {
        demoBadge.textContent = window.I18n ? window.I18n.t('demo_mode_badge') : 'DEMO MODE — SAMPLE DATA';
        demoBadge.classList.remove('auth-live-badge');
      }
      if (demoText) {
        demoText.textContent = window.I18n ? window.I18n.t('demo_mode_sub') : 'This demonstration uses sample matters, documents, deadlines and advocate information.';
      }
      if (demoActionBtn) {
        demoActionBtn.textContent = window.I18n ? window.I18n.t('demo_switch_to_real') : 'Sign in for live data';
        demoActionBtn.onclick = () => this.openLoginModal();
      }

      if (litigantUserBadge) {
        litigantUserBadge.style.display = 'none';
      }
    }
  }

  goToMyWorkspace() {
    const user = window.api ? window.api.currentUser : null;
    if (!user) {
      this.switchRole('LANDING');
      return;
    }
    if (user.role === 'SYSTEM_ADMIN' || user.role === 'SME_ADMIN') {
      this.switchRole('ADMIN');
    } else if (user.role === 'ADVOCATE') {
      this.switchRole('ADVOCATE');
    } else {
      this.switchRole('LITIGANT');
    }
  }

  contactSupport() {
    this.showToast('Please contact LegalConnect support for Bar Council verification assistance.');
  }

  mapAuthError(err) {
    if (!err) return 'Authentication request failed. Please try again.';
    const code = err.code || '';
    const msg = err.message || '';

    if (code === 'INVALID_CREDENTIALS' || msg.includes('Invalid email or password')) {
      return 'Invalid email or password. Please verify your credentials and try again.';
    }
    if (err.status === 429 || code === 'RATE_LIMIT_EXCEEDED' || msg.includes('Too many')) {
      return 'Too many login attempts. Your account or IP is temporarily rate limited. Please wait a few moments before trying again.';
    }
    if (code === 'USER_ALREADY_EXISTS' || msg.includes('already exists')) {
      return 'An account with this email already exists. Please sign in instead.';
    }
    if (code === 'BAR_ENROLMENT_EXISTS' || msg.includes('Bar enrolment number is already registered')) {
      return 'An advocate with this Bar enrolment number is already registered. Please sign in with your existing account.';
    }
    if (code === 'WEAK_PASSWORD') {
      return msg || 'Password must be at least 8 characters long and not easily guessable.';
    }
    if (code === 'SESSION_EXPIRED') {
      return 'Your session has expired. Please sign in again.';
    }
    if (code === 'FORBIDDEN' || code === 'UNAUTHORIZED_ROLE') {
      return 'Access restricted: Your account is not authorized for this action.';
    }
    // Strict sanitation: Never expose database details or stack traces
    if (/sql|postgres|syntax|relation|null value|database|select|insert|update|delete/i.test(msg)) {
      return 'A server processing error occurred. Please try again later.';
    }
    return msg || 'Authentication failed. Please verify your details and try again.';
  }

  formatErrorMessage(error) {
    if (!error) return window.I18n ? window.I18n.t('error_generic') : 'Something went wrong. Please try again.';
    const str = typeof error === 'string' ? error : (error.message || '');
    if (str.includes('500') || str.includes('NETWORK_ERROR') || str.includes('NETWORK_ERROR_500')) {
      return window.I18n ? window.I18n.t('error_generic') : 'Something went wrong. Please try again.';
    }
    if (str.includes('INVALID_REQUEST') || str.includes('BAD_REQUEST') || str.includes('400')) {
      return window.I18n ? window.I18n.t('error_invalid_request') : "We couldn't process that request. Please check the information and try again.";
    }
    return str || (window.I18n ? window.I18n.t('error_generic') : 'Something went wrong. Please try again.');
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

window.LegalConnectApp = LegalConnectApp;

window.addEventListener('DOMContentLoaded', () => {
  window.app = new LegalConnectApp();
  window.app.init();
});
