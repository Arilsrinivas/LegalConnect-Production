/**
 * LegalConnect Multilingual Translation Engine
 * Supported: English (en) • Kannada (kn) • Hindi (hi)
 */

const I18N_DICTIONARY = {
  en: {
    brand_tagline: "India's First Legal Operating System",
    role_litigant: "Litigant / Citizen",
    role_advocate: "Advocate / Bar Member",
    role_sme: "SME Legal Ops",
    role_admin: "Compliance Admin",

    statutory_disclaimer: "Legal Notice: Strictly compliant with BCI Rule 36 (non-solicitation) & DPDP Act 2023. Draft BSA 2023 Sec 63 certificates are technical evidence preservation records; court admissibility remains subject to judicial determination.",

    intake_title: "What happened?",
    intake_subtitle: "Tell us what happened in your own words. You don't need to know the legal terms.",
    narrative_label: "What happened?",
    narrative_placeholder: "Example: I gave a cheque to someone, but the bank returned it unpaid...",
    speak_your_problem: "Speak your problem",
    listening_state: "Listening…",
    listening_hint: "Listening… Speak clearly",
    voice_unsupported: "Voice input not supported in this browser",
    examples_label: "Examples",
    example_prompt_cheque: "Someone gave me a cheque, but the bank returned it.",
    example_prompt_salary: "My employer has not paid my salary.",
    example_prompt_deposit: "My landlord has not returned my security deposit.",
    example_prompt_builder: "The builder has delayed my apartment.",
    dpdp_consent_short: "I agree that LegalConnect may use the information I provide to prepare this case summary and workflow.",
    dpdp_consent_label: "I affirmatively grant consent under Section 6 of the Digital Personal Data Protection Act, 2023 for LegalConnect to process my grievance details and generate encrypted vault records.",
    show_less: "Show less",
    submit_intake: "Understand my situation →",

    what_this_looks_like: "WHAT THIS LOOKS LIKE",
    situation_appears_prefix: "Your situation appears to involve",
    here_is_what_next: "Here is what to do next.",
    legal_basis_label: "Legal basis:",
    recommended_court_label: "Recommended court:",
    disclaimer_note: "Based on the information provided. This is a possible legal pathway, not a judicial determination.",
    next_step_label: "NEXT STEP",
    filing_deadline_label: "FILING DEADLINE",
    days_remaining_suffix: "days remaining",
    what_you_may_need: "WHAT YOU MAY NEED",
    docs_ready_status: "documents ready",
    doc_still_needed: "document still needed",
    discuss_with_advocate_title: "Want to discuss this with an advocate?",
    discuss_with_advocate_desc: "Connect with an enrolled, Bar Council–verified advocate to review these details and guide your next steps.",
    find_advocate_cta: "Find an advocate →",
    details_expand_label: "Legal & technical details (Case map, evidence verification, statutory matrix)",
    demo_result_badge: "DEMO RESULT",
    demo_matter_prefix: "Sample matter",
    case_map_label: "Case map",
    what_must_be_proven: "What must be proven",
    missing_document: "Missing document",
    document_fingerprint: "Document fingerprint",

    // Step 3: Matter Workspace Keys
    matter_label: "Matter",
    status_label: "Status",
    stage_intake: "INTAKE",
    stage_lawyer: "LAWYER",
    stage_documents: "DOCUMENTS",
    stage_filing: "FILING",
    stage_01_intake: "01 Intake",
    stage_02_lawyer: "02 Lawyer",
    stage_03_documents: "03 Documents",
    stage_04_filing: "04 Filing",
    stage_status_submitted: "Recorded",
    stage_status_action_needed: "Action needed",
    stage_status_in_progress: "Verification",
    stage_status_pending: "Pending",
    tab_overview: "Overview",
    tab_documents: "Documents",
    tab_evidence: "Documents & Evidence",
    tab_casemap: "Case Map",
    tab_aianalysis: "AI Analysis",
    tab_activity: "Activity",
    evidence_title: "Documents & Evidence",
    evidence_explainer: "Upload your documents. LegalConnect creates a tamper-evident fingerprint so changes can be detected.",
    ai_analysis_title: "AI-assisted analysis",
    ai_advisory_disclaimer: "AI analysis is advisory. Review important information with a qualified advocate.",
    ready_for_advocate_title: "Ready for an advocate?",
    ready_for_advocate_desc: "Discuss your matter with a qualified advocate.",
    assigned_advocate_label: "Assigned Advocate",

    quick_prompt_kannada: "Unpaid Salary (Kannada)",
    quick_prompt_hindi: "Tenancy Deposit (Hindi)",
    quick_prompt_cheque: "Cheque Dishonour NI 138",

    casegraph_title: "Case map",
    casegraph_subtitle: "Visual map connecting facts, parties, claims, and statutory rules.",
    evidentiary_gap_alert: "Missing document: 1 claim lacks supporting primary evidence.",

    vault_title: "Documents & Evidence",
    vault_subtitle: "Upload your documents. LegalConnect creates a tamper-evident fingerprint so changes can be detected.",
    dropzone_prompt: "Click or drag & drop documents (PDF, JPG, PNG) to compute document fingerprint and store in vault",
    doc_name: "Document Name",
    doc_hash: "Document fingerprint",
    doc_status: "Integrity Status",
    doc_action: "Actions",
    view_cert_btn: "Court-ready certificate (draft)",
    bsa_cert_title: "Court-ready certificate (draft) — Section 63 BSA",
    bsa_cert_explainer: "This is a draft document intended to assist with electronic-record documentation. An advocate should review it before use in court.",

    sign_instruction_title: "Confirm these dates are correct",
    sign_instruction_btn: "Confirm these dates are correct",
    sign_instruction_confirmed: "✓ Dates confirmed correct",

    activity_title: "Activity & Tasks",
    activity_subtitle: "Prioritized action steps, filing deadline countdown, and lawyer instructions.",
    readiness_label: "Documents ready",
    technical_details_label: "Technical details",
    filing_deadline_pillar: "Filing deadline",
    step_2_meta: "Case map • Missing document detection",
    filing_deadline_feature_title: "Filing Deadline & Calculations",

    advocate_dir_title: "Find an advocate",
    advocate_dir_subtitle: "Choose an advocate based on practice area, language, availability and consultation format.",
    filter_court: "All Court Complexes",
    filter_practice: "Practice Area",
    filter_language: "Language",
    filter_availability: "Availability",
    filter_mode: "Consultation Format",
    clear_filters_btn: "Clear filters",
    advocate_empty_title: "No advocates match these filters.",
    advocate_empty_subtitle: "Try clearing one or more filters to view available advocates.",
    schedule_consultation_btn: "Schedule consultation",
    book_consultation: "Schedule consultation",
    bar_verified_badge: "Bar credentials verified",
    advocate_workspace_title: "Advocate Workspace",
    advocate_workspace_subtitle: "Matters requiring your attention",
    queue_today_kicker: "TODAY • Matters needing action",
    queue_today_subtitle: "Priority queue of active matters, procedural deadlines, and incoming client requests.",
    ai_case_brief_title: "AI-assisted case brief",
    advocate_ai_advisory: "AI analysis is advisory. Verify important information before relying on it.",
    review_ai_brief_btn: "Review AI brief",
    request_missing_doc_btn: "Request missing document",
    confirm_consultation_btn: "Confirm consultation",
    send_reminder_btn: "Send reminder",

    casesolver_title: "AI-assisted analysis",
    casesolver_subtitle: "Structured legal reasoning brief and limitation analysis.",
    run_solver_btn: "Execute legal analysis pipeline",
    upl_disclaimer: "Notice: This analysis is an evidence-grounded structural brief and does not constitute formal legal advice. State Bar Council advocate review is mandatory.",

    tech_fee_title: "LegalConnect Technology Fee Checkout",
    tech_fee_desc: "Itemized LegalConnect platform convenience and cryptographic evidence vault technology fee. Advocate professional fees are strictly segregated.",
    base_fee: "LegalConnect technology fee:",
    gst_fee: "Goods & Services Tax (18% GST):",
    total_fee: "Total Payable (UPI / NetBanking):",
    pay_upi_btn: "Pay ₹116.82 via Dynamic UPI",

    admin_title: "Compliance & Regulatory Console",
    admin_subtitle: "Advocate Bar Council verification, DPDP privacy requests, and immutable audit ledger.",
    verify_advocate_btn: "Approve KSBC Enrolment",
    audit_chain_verified: "Cryptographic Audit Ledger: 100% SHA-256 Chain Verified",

    landing_hero_headline: "Understand your legal problem. Know what to do next.",
    landing_hero_sub: "LegalConnect helps you describe what happened, understand the legal path ahead, organize your documents, and connect with an advocate.",
    landing_cta_primary: "Describe your legal problem",
    landing_cta_secondary: "How it works",
    demo_mode_badge: "DEMO MODE — SAMPLE DATA",
    demo_mode_sub: "This demonstration uses sample matters, documents, deadlines and advocate information.",
    concise_disclaimer_text: "LegalConnect provides technology-assisted information and workflow support. It is not a substitute for advice from a qualified advocate.",
    read_more: "Read more",
    nav_about: "About",
    nav_how_it_works: "How it Works",
    nav_for_clients: "For Clients",
    nav_for_advocates: "For Advocates",
    nav_resources: "Resources",
    im_an_advocate: "I’m an Advocate",
    admin_login: "Admin Login",
    nav_admin: "Admin",
    nav_language: "Language",
    back_to_home: "← Return to Overview",
    how_it_works_title: "How It Works",
    how_it_works_subtitle: "A clear, guided path from grievance to professional representation.",
    step_1_title: "01 Describe what happened",
    step_1_desc: "Express your legal grievance in plain words or your regional language. The platform extracts core facts and identifies relevant statutory claims and court forums.",
    step_2_title: "02 Understand your next step",
    step_2_desc: "Review a document checklist, procedural roadmap, and statutory limitation countdowns under the Limitation Act 1963 and governing laws.",
    step_3_title: "03 Connect with an advocate",
    step_3_desc: "Consult an enrolled, Bar Council–verified advocate from an unranked, non-sponsored directory compliant with BCI Rule 36.",

    // Step 6: Loading states
    loading_text: "Loading...",
    preparing_case_text: "Preparing your case...",
    saving_text: "Saving...",
    opening_docs_text: "Opening documents...",

    // Step 6: Plain-language client errors
    error_generic: "Something went wrong. Please try again.",
    error_invalid_request: "We couldn't process that request. Please check the information and try again.",
    error_intake_short: "Please enter at least 5 characters describing what happened.",
    error_consent_required: "Please confirm consent before submitting.",
    error_mic_denied: "Microphone access was denied. You can continue by typing your problem.",

    // Step 6: Dynamic ARIA and accessibility labels
    voice_input_aria: "Speak your problem",
    modal_close_aria: "Close dialog",
    toggle_menu_aria: "Toggle navigation menu",
    select_lang_aria: "Select language",
    brand_home_aria: "LegalConnect Home",

    // Step 6: Landing & Framework keys
    hero_eyebrow: "A LEGAL TECHNOLOGY PLATFORM FOR CITIZENS & ADVOCATES",
    trust_regional_lang: "Regional Language Intake",
    trust_vault: "Client-Side BSA 63 Evidence Vault",
    trust_bci: "BCI Rule 36 Non-Solicitation Standard",
    plaque_tag: "LEGALCONNECT FRAMEWORK",
    plaque_heading: "Procedural Clarity for Every Citizen Dispute",
    plaque_desc: "From dishonoured cheques and wage recovery to tenancy deposit claims, navigate statutory provisions with algorithmic accuracy and advocate oversight.",
    plaque_fact_synth: "Fact Synthesis",
    plaque_evidence_verif: "Evidence Verification",
    plaque_bar_dir: "Bar Directory",
    plaque_cta: "Start Guided Problem Intake →",
    methodology_kicker: "METHODOLOGY",
    citizen_empowerment_kicker: "CITIZEN EMPOWERMENT",
    citizen_empowerment_title: "A Simple, Dignified Legal Experience",
    for_the_bar_kicker: "FOR THE BAR",
    for_the_bar_title: "Institutional Technology for Verified Practitioners",
    institutional_purpose_kicker: "INSTITUTIONAL PURPOSE",
    jurisprudence_title: "Grounded in Indian Jurisprudence",
    statutory_repositories_kicker: "STATUTORY REPOSITORIES",
    statutory_sources_title: "Authoritative Legal Sources",
    statutory_sources_desc: "LegalConnect integrates strictly with official government legislative and judicial databases.",

    // Step 6: Modals and dialogs
    modal_booking_title: "Schedule Advocate Consultation",
    modal_evidence_req_title: "Request Missing Evidence Document",
    modal_disclaimer_title: "Regulatory Disclosures & Statutory Legal Notice",
    cancel_btn: "Cancel",
    close_btn: "Close",
    i_acknowledge_btn: "I Acknowledge & Understand",
    adopt_approve_btn: "✓ Adopt & Approve Dossier",
    modify_approve_btn: "✎ Approve with Modifications",
    reject_dossier_btn: "✕ Reject Dossier",

    // Step 6: Empty states
    vault_empty_title: "No documents uploaded yet",
    vault_empty_desc: "Upload essential case documents to compute cryptographic fingerprints and verify integrity.",
    activity_empty_title: "No active procedural tasks",
    activity_empty_desc: "Tasks and deadlines will appear as your matter progresses.",
    queue_empty_title: "No matters in queue",
    queue_empty_desc: "New citizen matters requiring your review will appear here.",

    // Step 6: Landing sections & Features
    for_clients_p1: "Citizens encountering legal disputes often face intimidating procedural hurdles, uncertainty regarding limitation dates, and confusion about where to turn.",
    for_clients_p2: "LegalConnect replaces obscurity with systematic transparency. Formulate your dispute in natural language, securely hash essential evidentiary files within your browser, and receive a structured procedural brief ready for an advocate's review.",
    zero_data_leakage_title: "Zero Data Leakage:",
    zero_data_leakage_desc: "Your personal narrative is processed with affirmative DPDP Act 2023 consent.",
    transparent_tech_fee_title: "Transparent Tech Fee:",
    transparent_tech_fee_desc: "Predictable platform technology fee of ₹99 (+18% GST). Professional legal fees are strictly segregated.",
    draft_bsa_cert_title: "Draft BSA 63 Certificate:",
    draft_bsa_cert_desc: "Generate client-side cryptographic proof of your electronic records.",
    start_intake_btn: "Start Citizen Grievance Intake →",

    for_advocates_p1: "LegalConnect is designed to honour the dignity and ethics of legal practice in India. We reject commercial aggregator models that violate Bar Council regulations.",
    bci_rule_36_title: "BCI Rule 36 Strict Compliance:",
    bci_rule_36_desc: "No star ratings, no client reviews, no bidding, and no sponsored directory placement.",
    structured_briefs_title: "Structured Evidentiary Briefs:",
    structured_briefs_desc: "Review pre-organized matter dossiers with statutory ingredient checklists before consultation.",
    professional_autonomy_title: "Complete Professional Autonomy:",
    professional_autonomy_desc: "The advocate exercises sole professional supervisory judgment to adopt, amend, or dismiss AI-generated structural briefs.",
    direct_evidence_req_title: "Direct Client Evidence Requests:",
    direct_evidence_req_desc: "Request missing documents directly from clients with automated statutory reminders.",
    open_advocate_ws_btn: "Open Advocate Workspace →",

    archetype_tag: "SAMPLE MATTER ARCHETYPES",
    archetype_heading: "Supported Grievance Workflows",
    archetype_ni_title: "Negotiable Instruments Act (Section 138)",
    archetype_ni_desc: "Dishonoured cheques, bank return memos, statutory 30-day demand notices, and Section 142 filing deadline.",
    archetype_wage_title: "Unpaid Wages & Salary Recovery",
    archetype_wage_desc: "Payment of Wages Act 1936 claims, relieving letter disputes, and Labour Court jurisdiction mapping.",
    archetype_rent_title: "Tenancy & Security Deposit Recovery",
    archetype_rent_desc: "Lease agreement disputes, wrongful deposit withholding, and Court of Small Causes procedure.",

    bci_box_tag: "BAR COUNCIL OF INDIA COMPLIANCE",
    bci_box_heading: "Unranked Directory Standards",
    bci_box_desc: "Advocates listed on LegalConnect are verified against official State Bar Council enrolment registers (KSBC). Directories are sorted purely by jurisdiction and practice area.",
    stat_zero_comm_val: "0%",
    stat_zero_comm_lbl: "Commission on Legal Fees",
    stat_bar_verif_val: "100%",
    stat_bar_verif_lbl: "Bar Enrolment Verified",

    jurisprudence_sub: "Modernizing legal service delivery while upholding traditional statutory safeguards.",
    bsa_feature_title: "Bharatiya Sakshya Adhiniyam, 2023",
    bsa_feature_desc: "Automated production of draft certificates under Section 63 Schedule Part A/B for electronic record admissibility, computing document fingerprints in-browser.",
    dpdp_feature_title: "DPDP Act, 2023 Compliance",
    dpdp_feature_desc: "End-to-end affirmative Section 6 consent logging, granular Data Principal rights (correction, erasure, portability), and immutable activity ledgering.",

    repo_th_repo: "Repository",
    repo_th_domain: "Official Domain",
    repo_th_level: "Authority Level",
    repo_th_app: "Application",

    footer_mission: "A public legal operating system dedicated to transparent dispute resolution, cryptographic evidence preservation, and ethical practitioner connectivity across India.",
    footer_bci_strict: "Strictly Compliant with BCI Rule 36",
    footer_nav_heading: "Navigation",
    footer_portals_heading: "Portals",
    footer_disclosures_heading: "Regulatory Disclosures",
    footer_disclosure_text: "Under Bar Council of India Rule 36, this site does not solicit work or advertise services. Information provided is for procedural guidance only and does not constitute formal legal representation.",
    footer_terms_link: "Full Statutory Notice & Terms →",
    footer_copyright: "© 2026 LegalConnect. All rights reserved. Technology infrastructure compliant with DPDP Act 2023 & BSA 2023.",
    footer_link_bci: "BCI Disclaimer",
    footer_link_privacy: "Privacy Policy",
    footer_link_admin: "Admin Console",

    // Auth & Users Phase 3 Keys
    sign_in: "Sign In",
    sign_up: "Register",
    create_account: "Create Account",
    sign_out: "Sign Out",
    login_modal_title: "Sign In to LegalConnect",
    login_modal_sub: "Enter your registered email and password to access your secure legal workspace.",
    email_label: "Email Address",
    password_label: "Password",
    forgot_password: "Forgot password?",
    forgot_password_notice: "Password recovery is not yet available online. Please contact LegalConnect support.",
    no_account_prompt: "Don't have an account?",
    register_as_citizen: "Register as Citizen / Litigant",
    advocate_apply_prompt: "Practicing advocate?",
    apply_as_advocate: "Apply for Advocate Enrolment",
    client_register_title: "Citizen Registration",
    client_register_sub: "Create your secure account to manage legal grievances, track timelines, and preserve digital evidence.",
    full_name_label: "Full Name",
    phone_label: "Phone Number",
    preferred_language_label: "Preferred Language",
    register_btn: "Create Account & Enter Workspace",
    already_have_account: "Already have an account?",
    advocate_register_title: "Advocate Onboarding Application",
    advocate_register_sub: "Apply for Bar Council verified listing and access privileged practitioner tools.",
    bar_enrolment_no_label: "Bar Enrolment Number",
    bar_state_label: "Bar State",
    enrolment_year_label: "Enrolment Year",
    primary_court_label: "Primary Court Forum",
    admitted_courts_label: "Admitted Courts (Comma-separated)",
    practice_areas_label: "Practice Areas",
    languages_spoken_label: "Languages Spoken (Comma-separated)",
    submit_advocate_app_btn: "Submit Advocate Application",
    advocate_pending_title: "Application Submitted • Verification Pending",
    advocate_pending_banner: "Your advocate profile is currently pending verification with the Karnataka State Bar Council (KSBC) / Registry.",
    advocate_pending_reason: "Under Bar Council of India Rule 36 and platform regulations, privileged practitioner features (matter brief review, filing queue, evidence requests) are restricted until Bar enrolment verification is complete.",
    demo_mode_active_label: "DEMO MODE — SAMPLE DATA",
    authenticated_active_label: "AUTHENTICATED SESSION",
    demo_switch_to_real: "Sign in for live data",
    role_mismatch_error: "Access restricted: Your account is not authorized for this workspace.",
    session_expired_msg: "Your session has expired. Please sign in again.",
    admin_auth_required_hint: "Administrative credentials required for Compliance Console.",
    my_workspace_btn: "Go to My Workspace"
  },
  kn: {
    brand_tagline: "ಭಾರತದ ಮೊದಲ ಕಾನೂನು ಕಾರ್ಯಾಚರಣಾ ವ್ಯವಸ್ಥೆ",
    role_litigant: "ದಾವೆದಾರ / ನಾಗರಿಕ",
    role_advocate: "ನ್ಯಾಯವಾದಿ / ವಕೀಲರು",
    role_sme: "ಕಾರ್ಪೊರೇಟ್ ಲೀಗಲ್",
    role_admin: "ಅನುಸರಣಾ ನಿರ್ವಾಹಕರು",

    statutory_disclaimer: "ಕಾನೂನು ಸೂಚನೆ: ಬಾರ್ ಕೌನ್ಸಿಲ್ ಆಫ್ ಇಂಡಿಯಾ ನಿಯಮ 36 ಮತ್ತು ಡಿಪಿಡಿಪಿ ಕಾಯ್ದೆ 2023 ಕ್ಕೆ ಬದ್ಧವಾಗಿದೆ. ಬಿಎಸ್ಎ ಸೆಕ್ಷನ್ 63 ಪ್ರಮಾಣಪತ್ರವು ತಾಂತ್ರಿಕ ಸಾಕ್ಷ್ಯ ಸಂರಕ್ಷಣಾ ದಾಖಲೆಯಾಗಿದೆ; ನ್ಯಾಯಾಲಯದ ಗ್ರಾಹ್ಯತೆಯು ನ್ಯಾಯಾಂಗ ತೀರ್ಮಾನಕ್ಕೆ ಒಳಪಟ್ಟಿರುತ್ತದೆ.",

    intake_title: "ಏನಾಯಿತು?",
    intake_subtitle: "ನಿಮ್ಮ ಸ್ವಂತ ಮಾತುಗಳಲ್ಲಿ ಏನಾಯಿತು ಎಂದು ತಿಳಿಸಿ. ನಿಮಗೆ ಕಾನೂನು ಪದಗಳು ತಿಳಿದಿರಬೇಕಾಗಿಲ್ಲ.",
    narrative_label: "ಏನಾಯಿತು?",
    narrative_placeholder: "ಉದಾಹರಣೆ: ನಾನು ಯಾರಿಗೋ ಚೆಕ್ ನೀಡಿದ್ದೆ, ಆದರೆ ಬ್ಯಾಂಕ್ ಅದನ್ನು ಅಮಾನ್ಯಗೊಳಿಸಿ ಹಿಂತಿರುಗಿಸಿತು...",
    speak_your_problem: "ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಮಾತನಾಡಿ",
    listening_state: "ಆಲಿಸುತ್ತಿದೆ…",
    listening_hint: "ಆಲಿಸುತ್ತಿದೆ… ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ",
    voice_unsupported: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಬೆಂಬಲಿಸುವುದಿಲ್ಲ",
    examples_label: "ಉದಾಹರಣೆಗಳು",
    example_prompt_cheque: "ಯಾರೋ ನನಗೆ ಚೆಕ್ ನೀಡಿದ್ದರು, ಆದರೆ ಬ್ಯಾಂಕ್ ಅದನ್ನು ಅಮಾನ್ಯಗೊಳಿಸಿ ಹಿಂತಿರುಗಿಸಿದೆ.",
    example_prompt_salary: "ನನ್ನ ಉದ್ಯೋಗದಾತರು ನನ್ನ ಸಂಬಳವನ್ನು ಪಾವತಿಸಿಲ್ಲ.",
    example_prompt_deposit: "ನನ್ನ ಮನೆ ಮಾಲೀಕರು ನನ್ನ ಸೆಕ್ಯುರಿಟಿ ಠೇವಣಿಯನ್ನು ಹಿಂತಿರುಗಿಸಿಲ್ಲ.",
    example_prompt_builder: "ಬಿಲ್ಡರ್ ನನ್ನ ಅಪಾರ್ಟ್‌ಮೆಂಟ್ ಹಸ್ತಾಂತರವನ್ನು ವಿಳಂಬ ಮಾಡಿದ್ದಾರೆ.",
    dpdp_consent_short: "ಈ ಪ್ರಕರಣದ ಸಾರಾಂಶ ಮತ್ತು ಕಾರ್ಯಪ್ರವಾಹವನ್ನು ಸಿದ್ಧಪಡಿಸಲು ನಾನು ಒದಗಿಸಿದ ಮಾಹಿತಿಯನ್ನು ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ಬಳಸಲು ನಾನು ಸಮ್ಮತಿಸುತ್ತೇನೆ.",
    dpdp_consent_label: "ಡಿಜಿಟಲ್ ವೈಯಕ್ತಿಕ ಡೇಟಾ ಸಂರಕ್ಷಣಾ ಕಾಯ್ದೆ, 2023 ರ ಸೆಕ್ಷನ್ 6 ರ ಅಡಿಯಲ್ಲಿ ನನ್ನ ವಿವರಗಳನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ನಾನು ಸಮ್ಮತಿಸುತ್ತೇನೆ.",
    show_less: "ಕಡಿಮೆ ತೋರಿಸಿ",
    submit_intake: "ನನ್ನ ಪರಿಸ್ಥಿತಿಯನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ →",

    what_this_looks_like: "ಇದು ಏನನ್ನು ಸೂಚಿಸುತ್ತದೆ",
    situation_appears_prefix: "ನಿಮ್ಮ ಪರಿಸ್ಥಿತಿಯು ಇದಕ್ಕೆ ಸಂಬಂಧಿಸಿದೆ ಎಂದು ತೋರುತ್ತದೆ:",
    here_is_what_next: "ಮುಂದೆ ಏನು ಮಾಡಬೇಕೆಂದು ಇಲ್ಲಿದೆ.",
    legal_basis_label: "ಕಾನೂನು ಆಧಾರ:",
    recommended_court_label: "ಶಿಫಾರಸು ಮಾಡಿದ ನ್ಯಾಯಾಲಯ:",
    disclaimer_note: "ಒದಗಿಸಿದ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ. ಇದು ಸಂಭಾವ್ಯ ಕಾನೂನು ಮಾರ್ಗವಾಗಿದೆ, ನ್ಯಾಯಾಂಗ ತೀರ್ಮಾನವಲ್ಲ.",
    next_step_label: "ಮುಂದಿನ ಹೆಜ್ಜೆ",
    filing_deadline_label: "ದಾಖಲಿಸುವ ಗಡುವು",
    days_remaining_suffix: "ದಿನಗಳು ಬಾಕಿ ಇವೆ",
    what_you_may_need: "ನಿಮಗೆ ಬೇಕಾಗಬಹುದಾದ ದಾಖಲೆಗಳು",
    docs_ready_status: "ದಾಖಲೆಗಳು ಸಿದ್ಧವಾಗಿವೆ",
    doc_still_needed: "ದಾಖಲೆ ಇನ್ನೂ ಅಗತ್ಯವಿದೆ",
    discuss_with_advocate_title: "ಇದನ್ನು ವಕೀಲರೊಂದಿಗೆ ಚರ್ಚಿಸಲು ಬಯಸುವಿರಾ?",
    discuss_with_advocate_desc: "ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲು ಮತ್ತು ನಿಮ್ಮ ಪ್ರಕರಣಕ್ಕೆ ಮಾರ್ಗದರ್ಶನ ಪಡೆಯಲು ಬಾರ್ ಕೌನ್ಸಿಲ್ ಪರಿಶೀಲಿಸಿದ ವಕೀಲರನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    find_advocate_cta: "ವಕೀಲರನ್ನು ಹುಡುಕಿ →",
    details_expand_label: "ಕಾನೂನು ಮತ್ತು ತಾಂತ್ರಿಕ ವಿವರಗಳು (ಕೇಸ್ ಮ್ಯಾಪ್, ಸಾಕ್ಷ್ಯ ಪರಿಶೀಲನೆ, ಶಾಸನಬದ್ಧ ಮ್ಯಾಟ್ರಿಕ್ಸ್)",
    demo_result_badge: "ಡೆಮೊ ಫಲಿತಾಂಶ",
    demo_matter_prefix: "ಮಾದರಿ ಪ್ರಕರಣ",
    case_map_label: "ಕೇಸ್ ಮ್ಯಾಪ್",
    what_must_be_proven: "ಏನನ್ನು ಸಾಬೀತುಪಡಿಸಬೇಕು",
    missing_document: "ದಾಖಲೆಯ ಕೊರತೆ",
    document_fingerprint: "ದಾಖಲೆಯ ಫಿಂಗರ್‌ಪ್ರಿಂಟ್",

    // Step 3: Matter Workspace Keys
    matter_label: "ಪ್ರಕರಣ",
    status_label: "ಸ್ಥಿತಿ",
    stage_intake: "ಸ್ವೀಕಾರ",
    stage_lawyer: "ವಕೀಲರು",
    stage_documents: "ದಾಖಲೆಗಳು",
    stage_filing: "ದಾಖಲಾತಿ",
    stage_01_intake: "01 ಸ್ವೀಕಾರ",
    stage_02_lawyer: "02 ವಕೀಲರು",
    stage_03_documents: "03 ದಾಖಲೆಗಳು",
    stage_04_filing: "04 ದಾಖಲಾತಿ",
    stage_status_submitted: "ದಾಖಲಿಸಲಾಗಿದೆ",
    stage_status_action_needed: "ಕ್ರಮ ಅಗತ್ಯವಿದೆ",
    stage_status_in_progress: "ಪರಿಶೀಲನೆ",
    stage_status_pending: "ಬಾಕಿ ಉಳಿದಿದೆ",
    tab_overview: "ಅವಲೋಕನ",
    tab_documents: "ದಾಖಲೆಗಳು",
    tab_evidence: "ದಾಖಲೆಗಳು ಮತ್ತು ಸಾಕ್ಷ್ಯಗಳು",
    tab_casemap: "ಕೇಸ್ ಮ್ಯಾಪ್",
    tab_aianalysis: "ಎಐ ವಿಶ್ಲೇಷಣೆ",
    tab_activity: "ಚಟುವಟಿಕೆಗಳು",
    evidence_title: "ದಾಖಲೆಗಳು ಮತ್ತು ಸಾಕ್ಷ್ಯಗಳು",
    evidence_explainer: "ನಿಮ್ಮ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. ಯಾವುದೇ ಬದಲಾವಣೆಗಳನ್ನು ಪತ್ತೆಹಚ್ಚಲು ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ತಿರುಚಲಾಗದ ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ರಚಿಸುತ್ತದೆ.",
    ai_analysis_title: "ಎಐ-ಸಹಾಯದ ವಿಶ್ಲೇಷಣೆ",
    ai_advisory_disclaimer: "ಎಐ ವಿಶ್ಲೇಷಣೆಯು ಸಲಹಾತ್ಮಕವಾಗಿದೆ. ಪ್ರಮುಖ ಮಾಹಿತಿಯನ್ನು ಅರ್ಹ ವಕೀಲರೊಂದಿಗೆ ಪರಿಶೀಲಿಸಿ.",
    ready_for_advocate_title: "ವಕೀಲರನ್ನು ಸಂಪರ್ಕಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ?",
    ready_for_advocate_desc: "ಅರ್ಹ ವಕೀಲರೊಂದಿಗೆ ನಿಮ್ಮ ವಿಷಯವನ್ನು ಚರ್ಚಿಸಿ.",
    assigned_advocate_label: "ನಿಯೋಜಿತ ವಕೀಲರು",

    quick_prompt_kannada: "ವೇತನ ಬಾಕಿ (ಕನ್ನಡ)",
    quick_prompt_hindi: "ಮನೆ ಬಾಡಿಗೆ ಠೇವಣಿ (ಹಿಂದಿ)",
    quick_prompt_cheque: "ಚೆಕ್ ಬೌನ್ಸ್ (ಎನ್ಐ 138)",

    casegraph_title: "ಕೇಸ್ ಮ್ಯಾಪ್",
    casegraph_subtitle: "ಸಂಗತಿಗಳು, ಪಕ್ಷಗಳು, ಹಕ್ಕುಗಳು ಮತ್ತು ಕಾನೂನು ನಿಯಮಗಳನ್ನು ಸಂಪರ್ಕಿಸುವ ದೃಶ್ಯ ನಕ್ಷೆ.",
    evidentiary_gap_alert: "ದಾಖಲೆಯ ಕೊರತೆ: 1 ಹಕ್ಕಿಗೆ ಪೂರಕ ಪ್ರಾಥಮಿಕ ಸಾಕ್ಷ್ಯ ಲಭ್ಯವಿಲ್ಲ.",

    vault_title: "ದಾಖಲೆಗಳು ಮತ್ತು ಸಾಕ್ಷ್ಯಗಳು",
    vault_subtitle: "ನಿಮ್ಮ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. ಯಾವುದೇ ಬದಲಾವಣೆಗಳನ್ನು ಪತ್ತೆಹಚ್ಚಲು ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ತಿರುಚಲಾಗದ ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ರಚಿಸುತ್ತದೆ.",
    dropzone_prompt: "ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಇಲ್ಲಿ ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ ಎಳೆಯಿರಿ (ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ಲೆಕ್ಕಹಾಕಲಾಗುತ್ತದೆ)",
    doc_name: "ದಾಖಲೆಯ ಹೆಸರು",
    doc_hash: "ದಾಖಲೆಯ ಫಿಂಗರ್‌ಪ್ರಿಂಟ್",
    doc_status: "ಸ್ಥಿತಿ",
    doc_action: "ಕ್ರಮಗಳು",
    view_cert_btn: "ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಿದ್ಧವಾದ ಪ್ರಮಾಣಪತ್ರ (ಕರಡು)",
    bsa_cert_title: "ನ್ಯಾಯಾಲಯಕ್ಕೆ ಸಿದ್ಧವಾದ ಪ್ರಮಾಣಪತ್ರ (ಕರಡು) — ಸೆಕ್ಷನ್ 63 ಬಿಎಸ್ಎ",
    bsa_cert_explainer: "ಇದು ಎಲೆಕ್ಟ್ರಾನಿಕ್ ದಾಖಲೆಗಳ ಸಂರಕ್ಷಣೆಗೆ ನೆರವಾಗುವ ಕರಡು ದಾಖಲೆಯಾಗಿದೆ. ನ್ಯಾಯಾಲಯದಲ್ಲಿ ಬಳಸುವ ಮೊದಲು ವಕೀಲರು ಇದನ್ನು ಪರಿಶೀಲಿಸಬೇಕು.",

    sign_instruction_title: "ಈ ದಿನಾಂಕಗಳು ಸರಿಯಾಗಿವೆ ಎಂದು ದೃಢೀಕರಿಸಿ",
    sign_instruction_btn: "ಈ ದಿನಾಂಕಗಳು ಸರಿಯಾಗಿವೆ ಎಂದು ದೃಢೀಕರಿಸಿ",
    sign_instruction_confirmed: "✓ ದಿನಾಂಕಗಳು ಸರಿಯಾಗಿವೆ ಎಂದು ದೃಢೀಕರಿಸಲಾಗಿದೆ",

    activity_title: "ಚಟುವಟಿಕೆಗಳು ಮತ್ತು ಕಾರ್ಯಗಳು",
    activity_subtitle: "ಆದ್ಯತೆಯ ಕ್ರಮಗಳು, ಗಡುವು ಕೌಂಟ್‌ಡೌನ್ ಮತ್ತು ವಕೀಲರ ಸೂಚನೆಗಳು.",
    readiness_label: "ದಾಖಲೆಗಳು ಸಿದ್ಧವಾಗಿವೆ",
    technical_details_label: "ತಾಂತ್ರಿಕ ವಿವರಗಳು",
    filing_deadline_pillar: "ದಾಖಲಿಸುವ ಗಡುವು",
    step_2_meta: "ಕೇಸ್ ಮ್ಯಾಪ್ • ದಾಖಲೆಯ ಕೊರತೆ ಪತ್ತೆ",
    filing_deadline_feature_title: "ದಾಖಲಿಸುವ ಗಡುವು ಮತ್ತು ಲೆಕ್ಕಾಚಾರಗಳು",

    advocate_dir_title: "ವಕೀಲರನ್ನು ಹುಡುಕಿ",
    advocate_dir_subtitle: "ಪ್ರಾಕ್ಟೀಸ್ ಕ್ಷೇತ್ರ, ಭಾಷೆ, ಲಭ್ಯತೆ ಮತ್ತು ಸಮಾಲೋಚನೆ ಮಾದರಿಯ ಆಧಾರದ ಮೇಲೆ ವಕೀಲರನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
    filter_court: "ಎಲ್ಲಾ ನ್ಯಾಯಾಲಯಗಳು",
    filter_practice: "ಪ್ರಾಕ್ಟೀಸ್ ಕ್ಷೇತ್ರ",
    filter_language: "ಭಾಷೆ",
    filter_availability: "ಲಭ್ಯತೆ",
    filter_mode: "ಸಮಾಲೋಚನೆ ಮಾದರಿ",
    clear_filters_btn: "ಫಿಲ್ಟರ್‌ಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ",
    advocate_empty_title: "ಈ ಫಿಲ್ಟರ್‌ಗಳಿಗೆ ಯಾವುದೇ ವಕೀಲರು ಹೊಂದಿಕೆಯಾಗುತ್ತಿಲ್ಲ.",
    advocate_empty_subtitle: "ಲಭ್ಯವಿರುವ ವಕೀಲರನ್ನು ನೋಡಲು ಒಂದಥವಾ ಹೆಚ್ಚಿನ ಫಿಲ್ಟರ್‌ಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ.",
    schedule_consultation_btn: "ಸಮಾಲೋಚನೆ ನಿಗದಿಪಡಿಸಿ",
    book_consultation: "ಸಮಾಲೋಚನೆ ನಿಗದಿಪಡಿಸಿ",
    bar_verified_badge: "ಬಾರ್ ರುಜುವಾತು ಪರಿಶೀಲಿಸಲಾಗಿದೆ",
    advocate_workspace_title: "ವಕೀಲರ ಕಾರ್ಯಕ್ಷೇತ್ರ",
    advocate_workspace_subtitle: "ನಿಮ್ಮ ಗಮನ ಅಗತ್ಯವಿರುವ ಪ್ರಕರಣಗಳು",
    queue_today_kicker: "ಇಂದು • ಕ್ರಮ ಅಗತ್ಯವಿರುವ ಪ್ರಕರಣಗಳು",
    queue_today_subtitle: "ಸಕ್ರಿಯ ಪ್ರಕರಣಗಳು, ಕಾರ್ಯವಿಧಾನದ ಗಡುವುಗಳು ಮತ್ತು ಕ್ಲೈಂಟ್ ವಿನಂತಿಗಳ ಆದ್ಯತೆಯ ಕ್ಯೂ.",
    ai_case_brief_title: "ಎಐ-ಸಹಾಯದ ಕೇಸ್ ಬ್ರೀಫ್",
    advocate_ai_advisory: "ಎಐ ವಿಶ್ಲೇಷಣೆಯು ಸಲಹಾತ್ಮಕವಾಗಿದೆ. ಅವಲಂಬಿಸುವ ಮೊದಲು ಪ್ರಮುಖ ಮಾಹಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
    review_ai_brief_btn: "ಎಐ ಬ್ರೀಫ್ ಪರಿಶೀಲಿಸಿ",
    request_missing_doc_btn: "ಕೊರತೆಯಿರುವ ದಾಖಲೆಯನ್ನು ವಿನಂತಿಸಿ",
    confirm_consultation_btn: "ಸಮಾಲೋಚನೆಯನ್ನು ದೃಢೀಕರಿಸಿ",
    send_reminder_btn: "ಜ್ಞಾಪನೆ ಕಳುಹಿಸಿ",

    casesolver_title: "ಎಐ-ಸಹಾಯದ ವಿಶ್ಲೇಷಣೆ",
    casesolver_subtitle: "ರಚನಾತ್ಮಕ ಕಾನೂನು ವಿಶ್ಲೇಷಣೆ ಮತ್ತು ಕಾಲಮಿತಿ ವಿವರಗಳು.",
    run_solver_btn: "ವಿಶ್ಲೇಷಣೆಯನ್ನು ಪ್ರಾರಂಭಿಸಿ",
    upl_disclaimer: "ಸೂಚನೆ: ಇದು ಕೇವಲ ಸಾಕ್ಷ್ಯ-ಆಧಾರಿತ ಸಂರಚನಾ ವರದಿಯಾಗಿದ್ದು, ಔಪಚಾರಿಕ ಕಾನೂನು ಸಲಹೆಯಲ್ಲ. ವಕೀಲರ ಪರಿಶೀಲನೆ ಕಡ್ಡಾಯ.",

    tech_fee_title: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ತಂತ್ರಜ್ಞಾನ ಶುಲ್ಕ",
    tech_fee_desc: "ತಂತ್ರಜ್ಞಾನ ಮತ್ತು ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ವಾಲ್ಟ್ ಸೇವಾ ಶುಲ್ಕ. ವಕೀಲರ ಶುಲ್ಕವು ಪ್ರತ್ಯೇಕವಾಗಿರುತ್ತದೆ.",
    base_fee: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ತಂತ್ರಜ್ಞಾನ ಶುಲ್ಕ:",
    gst_fee: "ಜಿಎಸ್ಟಿ (18% GST):",
    total_fee: "ಒಟ್ಟು ಪಾವತಿಸಬೇಕಾದ ಮೊತ್ತ:",
    pay_upi_btn: "ಯುಪಿಐ ಮೂಲಕ ₹116.82 ಪಾವತಿಸಿ",

    admin_title: "ಅನುಸರಣೆ ಮತ್ತು ನಿಯಂತ್ರಣ ಕನ್ಸೋಲ್",
    admin_subtitle: "ವಕೀಲರ ಪರಿಶೀಲನೆ, ಡಿಪಿಡಿಪಿ ಗೌಪ್ಯತೆ ವಿನಂತಿಗಳು ಮತ್ತು ಆಡಿಟ್ ಲೆಡ್ಜರ್.",
    verify_advocate_btn: "ಕೆಎಸ್‌ಬಿಸಿ ನೋಂದಣಿ ಅನುಮೋದಿಸಿ",
    audit_chain_verified: "ಆಡಿಟ್ ಲೆಡ್ಜರ್: 100% SHA-256 ಚೈನ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ",

    landing_hero_headline: "ನಿಮ್ಮ ಕಾನೂನು ಸಮಸ್ಯೆಯನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ. ಮುಂದಿನ ಹೆಜ್ಜೆಯನ್ನು ತಿಳಿಯಿರಿ.",
    landing_hero_sub: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಲು, ಕಾನೂನು ಮಾರ್ಗವನ್ನು ತಿಳಿಯಲು, ದಾಖಲೆಗಳನ್ನು ಸಂಘಟಿಸಲು ಮತ್ತು ವಕೀಲರೊಂದಿಗೆ ಸಂಪರ್ಕ ಸಾಧಿಸಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.",
    landing_cta_primary: "ನಿಮ್ಮ ಕಾನೂನು ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ",
    landing_cta_secondary: "ಇದು ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ",
    demo_mode_badge: "ಡೆಮೊ ಮೋಡ್ — ಮಾದರಿ ಡೇಟಾ",
    demo_mode_sub: "ಈ ಪ್ರದರ್ಶನವು ಮಾದರಿ ಪ್ರಕರಣಗಳು, ದಾಖಲೆಗಳು, ಗಡುವುಗಳು ಮತ್ತು ವಕೀಲರ ಮಾಹಿತಿಯನ್ನು ಬಳಸುತ್ತದೆ.",
    concise_disclaimer_text: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ತಂತ್ರಜ್ಞಾನ-ನೆರವಿನ ಮಾಹಿತಿ ಮತ್ತು ಕಾರ್ಯಪ್ರವಾಹ ಬೆಂಬಲವನ್ನು ಒದಗಿಸುತ್ತದೆ. ಇದು ಅರ್ಹ ವಕೀಲರ ಸಲಹೆಗೆ ಬದಲಿಯಾಗಿಲ್ಲ.",
    read_more: "ಇನ್ನಷ್ಟು ಓದಿ",
    nav_about: "ನಮ್ಮ ಬಗ್ಗೆ",
    nav_how_it_works: "ಕಾರ್ಯವಿಧಾನ",
    nav_for_clients: "ನಾಗರಿಕರಿಗೆ",
    nav_for_advocates: "ವಕೀಲರಿಗೆ",
    nav_resources: "ಸಂಪನ್ಮೂಲಗಳು",
    im_an_advocate: "ನಾನು ವಕೀಲರು",
    admin_login: "ನಿರ್ವಾಹಕರ ಲಾಗಿನ್",
    nav_admin: "ನಿರ್ವಾಹಕರು",
    nav_language: "ಭಾಷೆ",
    back_to_home: "← ಮುಖ್ಯ ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ",
    how_it_works_title: "ಇದು ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ",
    how_it_works_subtitle: "ದೂರಿನಿಂದ ವೃತ್ತಿಪರ ಕಾನೂನು ಪ್ರಾತಿನಿಧ್ಯದವರೆಗಿನ ಸರಳ ಹಾಗೂ ಸ್ಪಷ್ಟ ಮಾರ್ಗ.",
    step_1_title: "01 ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ",
    step_1_desc: "ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಸರಳ ಭಾಷೆಯಲ್ಲಿ ವಿವರಿಸಿ. ವ್ಯವಸ್ಥೆಯು ಮುಖ್ಯ ಸಂಗತಿಗಳನ್ನು ಗುರುತಿಸಿ ಸೂಕ್ತ ಕಾನೂನು ವಿಭಾಗಗಳು ಮತ್ತು ನ್ಯಾಯಾಲಯಗಳನ್ನು ತೋರಿಸುತ್ತದೆ.",
    step_2_title: "02 ಮುಂದಿನ ಹೆಜ್ಜೆಯನ್ನು ತಿಳಿಯಿರಿ",
    step_2_desc: "ದಾಖಲೆಗಳ ಪರಿಶೀಲನಾ ಪಟ್ಟಿ, ಕಾರ್ಯವಿಧಾನದ ನಕ್ಷೆ ಮತ್ತು ಕಾನೂನು ಕಾಲಮಿತಿ ಕೌಂಟ್‌ಡೌನ್ ಪರಿಶೀಲಿಸಿ.",
    step_3_title: "03 ವಕೀಲರೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಿ",
    step_3_desc: "ಬಾರ್ ಕೌನ್ಸಿಲ್ ಪರಿಶೀಲಿಸಿದ ನೈಜ ವಕೀಲರ ಡೈರೆಕ್ಟರಿಯಿಂದ ಸಮಾಲೋಚನೆ ಪಡೆಯಿರಿ. ಯಾವುದೇ ಪ್ರಾಯೋಜಿತ ಶ್ರೇಯಾಂಕಗಳಿಲ್ಲ.",

    // Step 6: Loading states
    loading_text: "ಲೋಡ್ ಆಗುತ್ತಿದೆ...",
    preparing_case_text: "ನಿಮ್ಮ ಪ್ರಕರಣವನ್ನು ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ...",
    saving_text: "ಉಳಿಸಲಾಗುತ್ತಿದೆ...",
    opening_docs_text: "ದಾಖಲೆಗಳನ್ನು ತೆರೆಯಲಾಗುತ್ತಿದೆ...",

    // Step 6: Plain-language client errors
    error_generic: "ಏನೋ ತಪ್ಪಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    error_invalid_request: "ಆ ವಿನಂತಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮಾಹಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    error_intake_short: "ದಯವಿಟ್ಟು ಏನು ಸಂಭವಿಸಿದೆ ಎಂಬುದನ್ನು ವಿವರಿಸುವ ಕನಿಷ್ಠ 5 ಅಕ್ಷರಗಳನ್ನು ನಮೂದಿಸಿ.",
    error_consent_required: "ಸಲ್ಲಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ಒಪ್ಪಿಗೆಯನ್ನು ದೃಢೀಕರಿಸಿ.",
    error_mic_denied: "ಮೈಕ್ರೊಫೋನ್ ಪ್ರವೇಶ ನಿರಾಕರಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಟೈಪ್ ಮಾಡುವ ಮೂಲಕ ಮುಂದುವರಿಯಬಹುದು.",

    // Step 6: Dynamic ARIA and accessibility labels
    voice_input_aria: "ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಮಾತನಾಡಿ",
    modal_close_aria: "ಡೈಲಾಗ್ ಮುಚ್ಚಿ",
    toggle_menu_aria: "ನ್ಯಾವಿಗೇಷನ್ ಮೆನು ಟಾಗಲ್ ಮಾಡಿ",
    select_lang_aria: "ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",
    brand_home_aria: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ಮುಖಪುಟ",

    // Step 6: Landing & Framework keys
    hero_eyebrow: "ನಾಗರಿಕರು ಮತ್ತು ವಕೀಲರಿಗಾಗಿ ಕಾನೂನು ತಂತ್ರಜ್ಞಾನ ವೇದಿಕೆ",
    trust_regional_lang: "ಪ್ರಾದೇಶಿಕ ಭಾಷಾ ದೂರು ಸಲ್ಲಿಕೆ",
    trust_vault: "ಕ್ಲೈಂಟ್-ಬದಿಯ ಬಿಎಸ್‌ಎ ೬೩ ಸಾಕ್ಷ್ಯ ವಾಲ್ಟ್",
    trust_bci: "ಬಿಸಿಐ ನಿಯಮ ೩೬ ಜಾಹೀರಾತು ರಹಿತ ಮಾನದಂಡ",
    plaque_tag: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ಚೌಕಟ್ಟು",
    plaque_heading: "ಪ್ರತಿಯೊಬ್ಬ ನಾಗರಿಕನ ವಿವಾದಕ್ಕೂ ಕಾರ್ಯವಿಧಾನದ ಸ್ಪಷ್ಟತೆ",
    plaque_desc: "ಅಮಾನ್ಯಗೊಂಡ ಚೆಕ್‌ಗಳು ಮತ್ತು ವೇತನ ವಸೂಲಾತಿಯಿಂದ ಹಿಡಿದು ಬಾಡಿಗೆ ಠೇವಣಿ ಕ್ಲೈಮ್‌ಗಳವರೆಗೆ, ಶಾಸನಬದ್ಧ ನಿಬಂಧನೆಗಳನ್ನು ನಿಖರವಾಗಿ ಮತ್ತು ವಕೀಲರ ಮೇಲ್ವಿಚಾರಣೆಯೊಂದಿಗೆ ನ್ಯಾವಿಗೇಟ್ ಮಾಡಿ.",
    plaque_fact_synth: "ಸಂಗತಿಗಳ ಸಂಶ್ಲೇಷಣೆ",
    plaque_evidence_verif: "ಸಾಕ್ಷ್ಯ ಪರಿಶೀಲನೆ",
    plaque_bar_dir: "ಬಾರ್ ಡೈರೆಕ್ಟರಿ",
    plaque_cta: "ಮಾರ್ಗದರ್ಶಿ ಸಮಸ್ಯೆ ಸಲ್ಲಿಕೆ ಪ್ರಾರಂಭಿಸಿ →",
    methodology_kicker: "ಕಾರ್ಯವಿಧಾನ",
    citizen_empowerment_kicker: "ನಾಗರಿಕ ಸಬಲೀಕರಣ",
    citizen_empowerment_title: "ಸರಳ ಮತ್ತು ಘನತೆಯುಕ್ತ ಕಾನೂನು ಅನುಭವ",
    for_the_bar_kicker: "ವಕೀಲರ ವೃಂದಕ್ಕಾಗಿ",
    for_the_bar_title: "ಪರಿಶೀಲಿತ ವಕೀಲರಿಗಾಗಿ ಸಾಂಸ್ಥಿಕ ತಂತ್ರಜ್ಞಾನ",
    institutional_purpose_kicker: "ಸಾಂಸ್ಥಿಕ ಉದ್ದೇಶ",
    jurisprudence_title: "ಭಾರತೀಯ ನ್ಯಾಯಶಾಸ್ತ್ರದಲ್ಲಿ ಆಧಾರಿತ",
    statutory_repositories_kicker: "ಶಾಸನಬದ್ಧ ಭಂಡಾರಗಳು",
    statutory_sources_title: "ಅಧಿಕೃತ ಕಾನೂನು ಮೂಲಗಳು",
    statutory_sources_desc: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ಕೇವಲ ಅಧಿಕೃತ ಸರ್ಕಾರಿ ಶಾಸಕಾಂಗ ಮತ್ತು ನ್ಯಾಯಾಂಗ ಡೇಟಾಬೇಸ್‌ಗಳೊಂದಿಗೆ ಮಾತ್ರ ಸಂಯೋಜನೆಗೊಳ್ಳುತ್ತದೆ.",

    // Step 6: Modals and dialogs
    modal_booking_title: "ವಕೀಲರ ಸಮಾಲೋಚನೆಯನ್ನು ನಿಗದಿಪಡಿಸಿ",
    modal_evidence_req_title: "ಕೊರತೆಯಿರುವ ಸಾಕ್ಷ್ಯ ದಾಖಲೆಯನ್ನು ವಿನಂತಿಸಿ",
    modal_disclaimer_title: "ನಿಯಂತ್ರಕ ಬಹಿರಂಗಪಡಿಸುವಿಕೆಗಳು ಮತ್ತು ಶಾಸನಬದ್ಧ ಕಾನೂನು ಸೂಚನೆ",
    cancel_btn: "ರದ್ದುಮಾಡಿ",
    close_btn: "ಮುಚ್ಚಿ",
    i_acknowledge_btn: "ನಾನು ಒಪ್ಪುತ್ತೇನೆ ಮತ್ತು ಅರ್ಥಮಾಡಿಕೊಂಡಿದ್ದೇನೆ",
    adopt_approve_btn: "✓ ಸ್ವೀಕರಿಸಿ ಮತ್ತು ಅನುಮೋದಿಸಿ",
    modify_approve_btn: "✎ ಮಾರ್ಪಾಡುಗಳೊಂದಿಗೆ ಅನುಮೋದಿಸಿ",
    reject_dossier_btn: "✕ ತಿರಸ್ಕರಿಸಿ",

    // Step 6: Empty states
    vault_empty_title: "ಇನ್ನೂ ಯಾವುದೇ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿಲ್ಲ",
    vault_empty_desc: "ಕ್ರಿಪ್ಟೋಗ್ರಾಫಿಕ್ ಫಿಂಗರ್‌ಪ್ರಿಂಟ್‌ಗಳನ್ನು ಲೆಕ್ಕಹಾಕಲು ಮತ್ತು ಸಮಗ್ರತೆಯನ್ನು ಪರಿಶೀಲಿಸಲು ಅಗತ್ಯ ಪ್ರಕರಣ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
    activity_empty_title: "ಯಾವುದೇ ಸಕ್ರಿಯ ಕಾರ್ಯವಿಧಾನದ ಕಾರ್ಯಗಳಿಲ್ಲ",
    activity_empty_desc: "ನಿಮ್ಮ ಪ್ರಕರಣ ಮುಂದುವರಿದಂತೆ ಕಾರ್ಯಗಳು ಮತ್ತು ಗಡುವುಗಳು ಇಲ್ಲಿ ಕಾಣಿಸಿಕೊಳ್ಳುತ್ತವೆ.",
    queue_empty_title: "ಸರದಿಯಲ್ಲಿ ಯಾವುದೇ ಪ್ರಕರಣಗಳಿಲ್ಲ",
    queue_empty_desc: "ನಿಮ್ಮ ಪರಿಶೀಲನೆ ಅಗತ್ಯವಿರುವ ಹೊಸ ಪ್ರಕರಣಗಳು ಇಲ್ಲಿ ಕಾಣಿಸಿಕೊಳ್ಳುತ್ತವೆ.",

    // Step 6: Landing sections & Features
    for_clients_p1: "ಕಾನೂನು ವಿವಾದಗಳನ್ನು ಎದುರಿಸುವ ನಾಗರಿಕರು ಸಾಮಾನ್ಯವಾಗಿ ಕಾರ್ಯವಿಧಾನದ ಗೊಂದಲ ಮತ್ತು ಕಾಲಮಿತಿಯ ಅನಿಶ್ಚಿತತೆಯನ್ನು ಎದುರಿಸುತ್ತಾರೆ.",
    for_clients_p2: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ವ್ಯವಸ್ಥಿತ ಪಾರದರ್ಶಕತೆಯನ್ನು ನೀಡುತ್ತದೆ. ನಿಮ್ಮ ವಿವಾದವನ್ನು ಸರಳ ಭಾಷೆಯಲ್ಲಿ ವ್ಯಕ್ತಪಡಿಸಿ, ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಸಾಕ್ಷ್ಯಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಪರಿಶೀಲಿಸಿ ಮತ್ತು ವಕೀಲರ ಪರಿಶೀಲನೆಗೆ ಸಿದ್ಧವಾಗಿರುವ ಸಂಕ್ಷಿಪ್ತ ವರದಿಯನ್ನು ಪಡೆಯಿರಿ.",
    zero_data_leakage_title: "ಶೂನ್ಯ ಡೇಟಾ ಸೋರಿಕೆ:",
    zero_data_leakage_desc: "ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ಡಿಪಿಡಿಪಿ ಕಾಯ್ದೆ 2023 ರ ಸಮ್ಮತಿಯೊಂದಿಗೆ ಸಂಸ್ಕರಿಸಲಾಗುತ್ತದೆ.",
    transparent_tech_fee_title: "ಪಾರದರ್ಶಕ ತಂತ್ರಜ್ಞಾನ ಶುಲ್ಕ:",
    transparent_tech_fee_desc: "ರೂ. 99 (+18% ಜಿಎಸ್‌ಟಿ) ಪಾರದರ್ಶಕ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಶುಲ್ಕ. ವಕೀಲರ ವೃತ್ತಿಪರ ಶುಲ್ಕ ಸಂಪೂರ್ಣ ಪ್ರತ್ಯೇಕವಾಗಿದೆ.",
    draft_bsa_cert_title: "ಕರಡು ಬಿಎಸ್‌ಎ 63 ಪ್ರಮಾಣಪತ್ರ:",
    draft_bsa_cert_desc: "ನಿಮ್ಮ ಎಲೆಕ್ಟ್ರಾನಿಕ್ ದಾಖಲೆಗಳಿಗೆ ಬ್ರೌಸರ್‌ನಲ್ಲಿಯೇ ಕ್ರಿಪ್ಟೋಗ್ರಾಫಿಕ್ ಪುರಾವೆ ರಚಿಸಿ.",
    start_intake_btn: "ನಾಗರಿಕ ಕುಂದುಕೊರತೆ ಸ್ವೀಕಾರ ಪ್ರಾರಂಭಿಸಿ →",

    for_advocates_p1: "ಭಾರತದಲ್ಲಿ ಕಾನೂನು ವೃತ್ತಿಯ ಘನತೆ ಮತ್ತು ನೀತಿಶಾಸ್ತ್ರವನ್ನು ಗೌರವಿಸಲು ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ಅನ್ನು ವಿನ್ಯಾಸಗೊಳಿಸಲಾಗಿದೆ. ಬಾರ್ ಕೌನ್ಸಿಲ್ ನಿಯಮಗಳನ್ನು ಉಲ್ಲಂಘಿಸುವ ವಾಣಿಜ್ಯ ಮಾದರಿಗಳನ್ನು ನಾವು ತಿರಸ್ಕರಿಸುತ್ತೇವೆ.",
    bci_rule_36_title: "ಬಿಸಿಐ ನಿಯಮ 36 ಕಟ್ಟುನಿಟ್ಟಾದ ಅನುಸರಣೆ:",
    bci_rule_36_desc: "ಯಾವುದೇ ರೇಟಿಂಗ್‌ಗಳಿಲ್ಲ, ವಿಮರ್ಶೆಗಳಿಲ್ಲ, ಬಿಡ್ಡಿಂಗ್ ಇಲ್ಲ ಮತ್ತು ಪ್ರಾಯೋಜಿತ ಸ್ಥಾನಗಳಿಲ್ಲ.",
    structured_briefs_title: "ರಚನಾತ್ಮಕ ಸಾಕ್ಷ್ಯ ಬ್ರೀಫ್‌ಗಳು:",
    structured_briefs_desc: "ಸಮಾಲೋಚನೆಗೆ ಮುಂಚಿತವಾಗಿ ಶಾಸನಬದ್ಧ ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯೊಂದಿಗೆ ಸಿದ್ಧಪಡಿಸಲಾದ ಕೇಸ್ ಡಾಕ್ಯುಮೆಂಟ್‌ಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.",
    professional_autonomy_title: "ಸಂಪೂರ್ಣ ವೃತ್ತಿಪರ ಸ್ವಾಯತ್ತತೆ:",
    professional_autonomy_desc: "ಎಐ ರಚಿಸಿದ ವರದಿಗಳನ್ನು ಸ್ವೀಕರಿಸಲು, ತಿದ್ದುಪಡಿ ಮಾಡಲು ಅಥವಾ ತಿರಸ್ಕರಿಸಲು ವಕೀಲರು ಸಂಪೂರ್ಣ ವೃತ್ತಿಪರ ನಿರ್ಧಾರದ ಅಧಿಕಾರ ಹೊಂದಿರುತ್ತಾರೆ.",
    direct_evidence_req_title: "ನೇರ ಸಾಕ್ಷ್ಯ ವಿನಂತಿಗಳು:",
    direct_evidence_req_desc: "ಸ್ವಯಂಚಾಲಿತ ಶಾಸನಬದ್ಧ ಜ್ಞಾಪನೆಗಳೊಂದಿಗೆ ಕಕ್ಷಿದಾರರಿಂದ ನೇರವಾಗಿ ಕೊರತೆಯಿರುವ ದಾಖಲೆಗಳನ್ನು ವಿನಂತಿಸಿ.",
    open_advocate_ws_btn: "ವಕೀಲರ ಕಾರ್ಯಕ್ಷೇತ್ರ ತೆರೆಯಿರಿ →",

    archetype_tag: "ಮಾದರಿ ಪ್ರಕರಣಗಳು",
    archetype_heading: "ಬೆಂಬಲಿತ ಕುಂದುಕೊರತೆ ಪ್ರಕ್ರಿಯೆಗಳು",
    archetype_ni_title: "ನೆಗೋಶಿಯೇಬಲ್ ಇನ್ಸ್ಟ್ರುಮೆಂಟ್ಸ್ ಕಾಯ್ದೆ (ಸೆಕ್ಷನ್ 138)",
    archetype_ni_desc: "ಬೌನ್ಸ್ ಆದ ಚೆಕ್‌ಗಳು, ಬ್ಯಾಂಕ್ ರಿಟರ್ನ್ ಮೆಮೊಗಳು, 30 ದಿನಗಳ ಡಿಮಾಂಡ್ ನೋಟಿಸ್ ಮತ್ತು ಸೆಕ್ಷನ್ 142 ಗಡುವು.",
    archetype_wage_title: "ಪಾವತಿಸದ ವೇತನ ಮತ್ತು ಸಂಬಳ ವಸೂಲಾತಿ",
    archetype_wage_desc: "ವೇತನ ಪಾವತಿ ಕಾಯ್ದೆ 1936 ಕ್ಲೈಮ್‌ಗಳು, ರಿಲೀವಿಂಗ್ ಲೆಟರ್ ವಿವಾದಗಳು ಮತ್ತು ಲೇಬರ್ ಕೋರ್ಟ್ ನ್ಯಾಯವ್ಯಾಪ್ತಿ.",
    archetype_rent_title: "ಬಾಡಿಗೆ ಮತ್ತು ಭದ್ರತಾ ಠೇವಣಿ ಮರುಪಾವತಿ",
    archetype_rent_desc: "ಬಾಡಿಗೆ ಒಪ್ಪಂದದ ವಿವಾದಗಳು, ಅನ್ಯಾಯದ ಠೇವಣಿ ತಡೆಹಿಡಿಯುವಿಕೆ ಮತ್ತು ಸ್ಮಾಲ್ ಕಾಸಸ್ ಕೋರ್ಟ್ ಪ್ರಕ್ರಿಯೆ.",

    bci_box_tag: "ಬಾರ್ ಕೌನ್ಸಿಲ್ ಆಫ್ ಇಂಡಿಯಾ ಅನುಸರಣೆ",
    bci_box_heading: "ಶ್ರೇಣಿರಹಿತ ಡೈರೆಕ್ಟರಿ ಮಾನದಂಡಗಳು",
    bci_box_desc: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್‌ನಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾದ ವಕೀಲರನ್ನು ರಾಜ್ಯ ಬಾರ್ ಕೌನ್ಸಿಲ್ (KSBC) ದಾಖಲಾತಿಗಳೊಂದಿಗೆ ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ಡೈರೆಕ್ಟರಿಯನ್ನು ನ್ಯಾಯವ್ಯಾಪ್ತಿ ಮತ್ತು ಅಭ್ಯಾಸ ಕ್ಷೇತ್ರದ ಆಧಾರದ ಮೇಲೆ ವಿಂಗಡಿಸಲಾಗಿದೆ.",
    stat_zero_comm_val: "0%",
    stat_zero_comm_lbl: "ಕಾನೂನು ಶುಲ್ಕದಲ್ಲಿ ಕಮಿಷನ್",
    stat_bar_verif_val: "100%",
    stat_bar_verif_lbl: "ಬಾರ್ ದಾಖಲಾತಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ",

    jurisprudence_sub: "ಸಾಂಪ್ರದಾಯಿಕ ಶಾಸನಬದ್ಧ ಸುರಕ್ಷತೆಗಳನ್ನು ಎತ್ತಿಹಿಡಿಯುವ ಮೂಲಕ ಕಾನೂನು ಸೇವೆಗಳನ್ನು ಆಧುನೀಕರಿಸುವುದು.",
    bsa_feature_title: "ಭಾರತೀಯ ಸಾಕ್ಷ್ಯ ಅಧಿನಿಯಮ, 2023",
    bsa_feature_desc: "ಎಲೆಕ್ಟ್ರಾನಿಕ್ ದಾಖಲೆಗಳ ಸ್ವೀಕಾರಾರ್ಹತೆಗಾಗಿ ಸೆಕ್ಷನ್ 63 ಶೆಡ್ಯೂಲ್ ಭಾಗ ಎ/ಬಿ ಅಡಿಯಲ್ಲಿ ಕರಡು ಪ್ರಮಾಣಪತ್ರಗಳ ಸ್ವಯಂಚಾಲಿತ ಉತ್ಪಾದನೆ.",
    dpdp_feature_title: "ಡಿಪಿಡಿಪಿ ಕಾಯ್ದೆ, 2023 ಅನುಸರಣೆ",
    dpdp_feature_desc: "ಸೆಕ್ಷನ್ 6 ಸಮ್ಮತಿ ದಾಖಲಾತಿ, ಡೇಟಾ ಪ್ರಿನ್ಸಿಪಾಲ್ ಹಕ್ಕುಗಳು ಮತ್ತು ಬದಲಾಯಿಸಲಾಗದ ಲೆಡ್ಜರ್ ನಿರ್ವಹಣೆ.",

    repo_th_repo: "ರೆಪೊಸಿಟರಿ",
    repo_th_domain: "ಅಧಿಕೃತ ಡೊಮೇನ್",
    repo_th_level: "ಅಧಿಕಾರ ಮಟ್ಟ",
    repo_th_app: "ಅನ್ವಯ",

    footer_mission: "ಭಾರತದಾದ್ಯಂತ ಪಾರದರ್ಶಕ ವಿವಾದ ಪರಿಹಾರ, ಕ್ರಿಪ್ಟೋಗ್ರಾಫಿಕ್ ಸಾಕ್ಷ್ಯ ಸಂರಕ್ಷಣೆ ಮತ್ತು ನೈತಿಕ ವಕೀಲರ ಸಂಪರ್ಕಕ್ಕೆ ಸಮರ್ಪಿತವಾದ ರಾಷ್ಟ್ರೀಯ ಕಾನೂನು ವ್ಯವಸ್ಥೆ.",
    footer_bci_strict: "ಬಿಸಿಐ ನಿಯಮ 36 ಕಟ್ಟುನಿಟ್ಟಾದ ಅನುಸರಣೆ",
    footer_nav_heading: "ನ್ಯಾವಿಗೇಷನ್",
    footer_portals_heading: "ಪೋರ್ಟಲ್‌ಗಳು",
    footer_disclosures_heading: "ನಿಯಂತ್ರಕ ಬಹಿರಂಗಪಡಿಸುವಿಕೆಗಳು",
    footer_disclosure_text: "ಬಾರ್ ಕೌನ್ಸಿಲ್ ಆಫ್ ಇಂಡಿಯಾ ನಿಯಮ 36 ರ ಪ್ರಕಾರ, ಈ ಸೈಟ್ ಕೆಲಸವನ್ನು ಕೋರುವುದಿಲ್ಲ ಅಥವಾ ಜಾಹೀರಾತು ಮಾಡುವುದಿಲ್ಲ. ಒದಗಿಸಲಾದ ಮಾಹಿತಿಯು ಕೇವಲ ಮಾರ್ಗದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ.",
    footer_terms_link: "ಸಂಪೂರ್ಣ ಶಾಸನಬದ್ಧ ಸೂಚನೆ ಮತ್ತು ನಿಯಮಗಳು →",
    footer_copyright: "© 2026 ಲೀಗಲ್‌ಕನೆಕ್ಟ್. ಎಲ್ಲ ಹಕ್ಕುಗಳನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ. ಡಿಪಿಡಿಪಿ ಕಾಯ್ದೆ 2023 ಮತ್ತು ಬಿಎಸ್‌ಎ 2023 ಕಟ್ಟುನಿಟ್ಟಾದ ಅನುಸರಣೆ.",
    footer_link_bci: "ಬಿಸಿಐ ಹಕ್ಕುತ್ಯಾಗ",
    footer_link_privacy: "ಗೌಪ್ಯತೆ ನೀತಿ",
    footer_link_admin: "ಅಡ್ಮಿನ್ ಕನ್ಸೋಲ್",

    // Auth & Users Phase 3 Keys
    sign_in: "ಸೈನ್ ಇನ್",
    sign_up: "ನೋಂದಣಿ",
    create_account: "ಖಾತೆ ರಚಿಸಿ",
    sign_out: "ಸೈನ್ ಔಟ್",
    login_modal_title: "ಲೀಗಲ್‌ಕನೆಕ್ಟ್‌ಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ",
    login_modal_sub: "ನಿಮ್ಮ ಸುರಕ್ಷಿತ ಕಾನೂನು ಕಾರ್ಯಕ್ಷೇತ್ರವನ್ನು ಪ್ರವೇಶಿಸಲು ನೋಂದಾಯಿತ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.",
    email_label: "ಇಮೇಲ್ ವಿಳಾಸ",
    password_label: "ಪಾಸ್‌ವರ್ಡ್",
    forgot_password: "ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರಾ?",
    forgot_password_notice: "ಪಾಸ್‌ವರ್ಡ್ ಮರುಪ್ರಾಪ್ತಿ ಇನ್ನೂ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಲೀಗಲ್‌ಕನೆಕ್ಟ್ ಬೆಂಬಲವನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    no_account_prompt: "ಖಾತೆ ಇಲ್ಲವೇ?",
    register_as_citizen: "ನಾಗರಿಕ / ದಾವೆದಾರರಾಗಿ ನೋಂದಾಯಿಸಿ",
    advocate_apply_prompt: "ನ್ಯಾಯವಾದಿಗಳೇ?",
    apply_as_advocate: "ನ್ಯಾಯವಾದಿ ನೋಂದಣಿಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ",
    client_register_title: "ನಾಗರಿಕ ನೋಂದಣಿ",
    client_register_sub: "ಕಾನೂನು ಕುಂದುಕೊರತೆಗಳನ್ನು ನಿರ್ವಹಿಸಲು ಮತ್ತು ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯವನ್ನು ಸಂರಕ್ಷಿಸಲು ನಿಮ್ಮ ಸುರಕ್ಷಿತ ಖಾತೆಯನ್ನು ರಚಿಸಿ.",
    full_name_label: "ಪೂರ್ಣ ಹೆಸರು",
    phone_label: "ದೂರವಾಣಿ ಸಂಖ್ಯೆ",
    preferred_language_label: "ಆದ್ಯತೆಯ ಭಾಷೆ",
    register_btn: "ಖಾತೆ ರಚಿಸಿ ಮತ್ತು ಕಾರ್ಯಕ್ಷೇತ್ರವನ್ನು ಪ್ರವೇಶಿಸಿ",
    already_have_account: "ಈಗಾಗಲೇ ಖಾತೆ ಹೊಂದಿದ್ದೀರಾ?",
    advocate_register_title: "ನ್ಯಾಯವಾದಿ ನೋಂದಣಿ ಅರ್ಜಿ",
    advocate_register_sub: "ಬಾರ್ ಕೌನ್ಸಿಲ್ ಪರಿಶೀಲಿಸಿದ ಪಟ್ಟಿಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಿ ಮತ್ತು ವಿಶೇಷ ವಕೀಲರ ಪರಿಕರಗಳನ್ನು ಪ್ರವೇಶಿಸಿ.",
    bar_enrolment_no_label: "ಬಾರ್ ನೋಂದಣಿ ಸಂಖ್ಯೆ",
    bar_state_label: "ಬಾರ್ ರಾಜ್ಯ",
    enrolment_year_label: "ನೋಂದಣಿ ವರ್ಷ",
    primary_court_label: "ಪ್ರಾಥಮಿಕ ನ್ಯಾಯಾಲಯ",
    admitted_courts_label: "ಪ್ರವೇಶ ಪಡೆದ ನ್ಯಾಯಾಲಯಗಳು (ವಿರಾಮಚಿಹ್ನೆಯಿಂದ ಬೇರ್ಪಡಿಸಿ)",
    practice_areas_label: "ಕಾರ್ಯಾಚರಣಾ ಕ್ಷೇತ್ರಗಳು",
    languages_spoken_label: "ಮಾತನಾಡುವ ಭಾಷೆಗಳು (ವಿರಾಮಚಿಹ್ನೆಯಿಂದ ಬೇರ್ಪಡಿಸಿ)",
    submit_advocate_app_btn: "ನ್ಯಾಯವಾದಿ ಅರ್ಜಿಯನ್ನು ಸಲ್ಲಿಸಿ",
    advocate_pending_title: "ಅರ್ಜಿ ಸಲ್ಲಿಸಲಾಗಿದೆ • ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ",
    advocate_pending_banner: "ನಿಮ್ಮ ನ್ಯಾಯವಾದಿ ಪ್ರೊಫೈಲ್ ಪ್ರಸ್ತುತ ಕರ್ನಾಟಕ ರಾಜ್ಯ ಬಾರ್ ಕೌನ್ಸಿಲ್ (KSBC) / ನೋಂದಣಿಯಿಂದ ಪರಿಶೀಲನೆಗೆ ಬಾಕಿ ಇದೆ.",
    advocate_pending_reason: "ಬಾರ್ ಕೌನ್ಸಿಲ್ ಆಫ್ ಇಂಡಿಯಾ ನಿಯಮ 36 ಮತ್ತು ನಿಯಮಗಳ ಪ್ರಕಾರ, ಬಾರ್ ನೋಂದಣಿ ಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಳ್ಳುವವರೆಗೆ ವಕೀಲರ ಸವಲತ್ತುಗಳನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ.",
    demo_mode_active_label: "ಡೆಮೊ ಮೋಡ್ — ಮಾದರಿ ಡೇಟಾ",
    authenticated_active_label: "ದೃಢೀಕೃತ ಅಧಿವೇಶನ",
    demo_switch_to_real: "ನೈಜ ಡೇಟಾಕ್ಕಾಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ",
    role_mismatch_error: "ಪ್ರವೇಶ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ: ಈ ಕಾರ್ಯಕ್ಷೇತ್ರಕ್ಕೆ ನಿಮ್ಮ ಖಾತೆಗೆ ಅಧಿಕಾರವಿಲ್ಲ.",
    session_expired_msg: "ನಿಮ್ಮ ಅಧಿವೇಶನ ಅವಧಿ ಮುಗಿದಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    admin_auth_required_hint: "ಅನುಸರಣಾ ಕನ್ಸೋಲ್‌ಗಾಗಿ ಆಡಳಿತಾತ್ಮಕ ರುಜುವಾತುಗಳು ಅಗತ್ಯವಿದೆ.",
    my_workspace_btn: "ನನ್ನ ಕಾರ್ಯಕ್ಷೇತ್ರಕ್ಕೆ ಹೋಗಿ"
  },
  hi: {
    brand_tagline: "भारत का प्रथम विधिक ऑपरेटिंग सिस्टम",
    role_litigant: "मुकदमेबाज / नागरिक",
    role_advocate: "अधिवक्ता / बार सदस्य",
    role_sme: "एसएमई लीगल ऑप्स",
    role_admin: "अनुपालन व्यवस्थापक",

    statutory_disclaimer: "विधिक सूचना: बीसीआई नियम 36 और डीपीडीपी अधिनियम 2023 का पूर्ण अनुपालन। प्रारूप बीएसए धारा 63 प्रमाण पत्र तकनीकी साक्ष्य संरक्षण रिकॉर्ड है; न्यायालय में स्वीकार्यता न्यायिक निर्णय पर निर्भर है।",

    intake_title: "क्या हुआ?",
    intake_subtitle: "अपने शब्दों में बताएं कि क्या हुआ। आपको कानूनी शब्दों को जानने की आवश्यकता नहीं है।",
    narrative_label: "क्या हुआ?",
    narrative_placeholder: "उदाहरण: मैंने किसी को चेक दिया था, लेकिन बैंक ने उसे अनादरित (बाउंस) करके लौटा दिया...",
    speak_your_problem: "अपनी समस्या बोलें",
    listening_state: "सुन रहा है…",
    listening_hint: "सुन रहा है… स्पष्ट रूप से बोलें",
    voice_unsupported: "इस ब्राउज़र में वॉयस इनपुट समर्थित नहीं है",
    examples_label: "उदाहरण",
    example_prompt_cheque: "किसी ने मुझे चेक दिया था, लेकिन बैंक ने उसे वापस कर दिया।",
    example_prompt_salary: "मेरे नियोक्ता ने मेरा वेतन नहीं दिया है।",
    example_prompt_deposit: "मकान मालिक ने मेरा सिक्योरिटी डिपॉजिट वापस नहीं किया है।",
    example_prompt_builder: "बिल्डर ने मेरे अपार्टमेंट के पजेशन में देरी की है।",
    dpdp_consent_short: "मैं सहमत हूँ कि लीगलकनेक्ट इस मामले का सारांश और वर्कफ़्लो तैयार करने के लिए मेरे द्वारा प्रदान की गई जानकारी का उपयोग कर सकता है।",
    dpdp_consent_label: "मैं डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 की धारा 6 के तहत अपने विवरण के प्रसंस्करण की सहमति देता हूँ।",
    show_less: "कम दिखाएं",
    submit_intake: "मेरी स्थिति को समझें →",

    what_this_looks_like: "यह किस प्रकार का मामला प्रतीत होता है",
    situation_appears_prefix: "आपकी स्थिति इस विषय से संबंधित प्रतीत होती है:",
    here_is_what_next: "यहाँ बताया गया है कि आगे क्या करना है।",
    legal_basis_label: "कानूनी आधार:",
    recommended_court_label: "अनुशंसित न्यायालय:",
    disclaimer_note: "प्रदान की गई जानकारी के आधार पर। यह एक संभावित कानूनी मार्ग है, कोई न्यायिक निर्णय नहीं।",
    next_step_label: "अगला कदम",
    filing_deadline_label: "दायर करने की अंतिम तिथि",
    days_remaining_suffix: "दिन शेष",
    what_you_may_need: "आपको किन दस्तावेज़ों की आवश्यकता हो सकती है",
    docs_ready_status: "दस्तावेज़ तैयार हैं",
    doc_still_needed: "दस्तावेज़ अभी आवश्यक है",
    discuss_with_advocate_title: "क्या आप किसी अधिवक्ता से इस पर चर्चा करना चाहते हैं?",
    discuss_with_advocate_desc: "दस्तावेज़ों की समीक्षा और मार्गदर्शन के लिए बार काउंसिल द्वारा सत्यापित अधिवक्ता से संपर्क करें।",
    find_advocate_cta: "अधिवक्ता खोजें →",
    details_expand_label: "कानूनी और तकनीकी विवरण (केस मैप, साक्ष्य सत्यापन, वैधानिक मैट्रिक्स)",
    demo_result_badge: "डेमो परिणाम",
    demo_matter_prefix: "नमूना मामला",
    case_map_label: "केस मैप",
    what_must_be_proven: "क्या सिद्ध किया जाना चाहिए",
    missing_document: "लापता दस्तावेज़",
    document_fingerprint: "दस्तावेज़ फ़िंगरप्रिंट",

    // Step 3: Matter Workspace Keys
    matter_label: "मामला",
    status_label: "स्थिति",
    stage_intake: "प्रारंभिक विवरण",
    stage_lawyer: "अधिवक्ता",
    stage_documents: "दस्तावेज़",
    stage_filing: "दाखिल करना",
    stage_01_intake: "01 प्रारंभिक विवरण",
    stage_02_lawyer: "02 अधिवक्ता",
    stage_03_documents: "03 दस्तावेज़",
    stage_04_filing: "04 दाखिल करना",
    stage_status_submitted: "दर्ज किया गया",
    stage_status_action_needed: "कार्रवाई आवश्यक",
    stage_status_in_progress: "सत्यापन",
    stage_status_pending: "लंबित",
    tab_overview: "अवलोकन",
    tab_documents: "दस्तावेज़",
    tab_evidence: "दस्तावेज़ और साक्ष्य",
    tab_casemap: "केस मैप",
    tab_aianalysis: "एआई विश्लेषण",
    tab_activity: "गतिविधियाँ",
    evidence_title: "दस्तावेज़ और साक्ष्य",
    evidence_explainer: "अपने दस्तावेज़ अपलोड करें। लीगलकनेक्ट एक सुरक्षित फ़िंगरप्रिंट बनाता है जिससे किसी भी बदलाव का पता लगाया जा सके।",
    ai_analysis_title: "एआई-सहायक विश्लेषण",
    ai_advisory_disclaimer: "एआई विश्लेषण केवल सलाह के रूप में है। महत्वपूर्ण जानकारी की समीक्षा योग्य अधिवक्ता के साथ करें।",
    ready_for_advocate_title: "क्या आप अधिवक्ता से परामर्श के लिए तैयार हैं?",
    ready_for_advocate_desc: "योग्य अधिवक्ता के साथ अपने मामले पर चर्चा करें।",
    assigned_advocate_label: "नियुक्त अधिवक्ता",

    quick_prompt_kannada: "वेतन बकाया (कन्नड़)",
    quick_prompt_hindi: "किराया सुरक्षा जमा (हिंदी)",
    quick_prompt_cheque: "चेक बाउंस (एनआई 138)",

    casegraph_title: "केस मैप",
    casegraph_subtitle: "तथ्यों, पक्षों, दावों और कानूनी नियमों को जोड़ने वाला दृश्य मानचित्र।",
    evidentiary_gap_alert: "लापता दस्तावेज़: 1 दावे के लिए प्राथमिक साक्ष्य अनुपलब्ध है।",

    vault_title: "दस्तावेज़ और साक्ष्य",
    vault_subtitle: "अपने दस्तावेज़ अपलोड करें। लीगलकनेक्ट एक सुरक्षित फ़िंगरप्रिंट बनाता है जिससे किसी भी बदलाव का पता लगाया जा सके।",
    dropzone_prompt: "दस्तावेज़ अपलोड करने के लिए क्लिक करें या खींचें (फ़िंगरप्रिंट की गणना होगी)",
    doc_name: "दस्तावेज़ का नाम",
    doc_hash: "दस्तावेज़ फ़िंगरप्रिंट",
    doc_status: "स्थिति",
    doc_action: "कार्रवाई",
    view_cert_btn: "न्यायालय हेतु प्रमाण पत्र (प्रारूप)",
    bsa_cert_title: "न्यायालय हेतु प्रमाण पत्र (प्रारूप) — धारा 63 बीएसए",
    bsa_cert_explainer: "यह इलेक्ट्रॉनिक रिकॉर्ड प्रलेखन में सहायता के लिए एक मसौदा दस्तावेज़ है। न्यायालय में उपयोग से पहले किसी अधिवक्ता द्वारा इसकी समीक्षा की जानी चाहिए।",

    sign_instruction_title: "पुष्टि करें कि ये तिथियां सही हैं",
    sign_instruction_btn: "पुष्टि करें कि ये तिथियां सही हैं",
    sign_instruction_confirmed: "✓ तिथियों की पुष्टि हो गई",

    activity_title: "गतिविधियाँ और कार्य",
    activity_subtitle: "प्राथमिकता प्राप्त कदम, अंतिम तिथि उलटी गिनती और अधिवक्ता निर्देश।",
    readiness_label: "दस्तावेज़ तैयार हैं",
    technical_details_label: "तकनीकी विवरण",
    filing_deadline_pillar: "दायर करने की अंतिम तिथि",
    step_2_meta: "केस मैप • लापता दस्तावेज़ पहचान",
    filing_deadline_feature_title: "दायर करने की अंतिम तिथि और गणना",

    advocate_dir_title: "अधिवक्ता खोजें",
    advocate_dir_subtitle: "अभ्यास क्षेत्र, भाषा, उपलब्धता और परामर्श प्रारूप के आधार पर अधिवक्ता चुनें।",
    filter_court: "सभी न्यायालय परिसर",
    filter_practice: "अभ्यास क्षेत्र",
    filter_language: "भाषा",
    filter_availability: "उपलब्धता",
    filter_mode: "परामर्श प्रारूप",
    clear_filters_btn: "फ़िल्टर साफ़ करें",
    advocate_empty_title: "इन फ़िल्टरों से कोई अधिवक्ता मेल नहीं खाता।",
    advocate_empty_subtitle: "उपलब्ध अधिवक्ताओं को देखने के लिए एक या अधिक फ़िल्टर साफ़ करें।",
    schedule_consultation_btn: "परामर्श निर्धारित करें",
    book_consultation: "परामर्श निर्धारित करें",
    bar_verified_badge: "बार क्रेडेंशियल सत्यापित",
    advocate_workspace_title: "अधिवक्ता कार्यक्षेत्र",
    advocate_workspace_subtitle: "आपके ध्यान की आवश्यकता वाले मामले",
    queue_today_kicker: "आज • कार्रवाई योग्य मामले",
    queue_today_subtitle: "सक्रिय मामलों, प्रक्रियात्मक समय-सीमाओं और क्लाइंट अनुरोधों की प्राथमिकता कतार।",
    ai_case_brief_title: "एआई-सहायक केस सारांश",
    advocate_ai_advisory: "एआई विश्लेषण केवल सलाह के रूप में है। भरोसा करने से पहले महत्वपूर्ण जानकारी सत्यापित करें।",
    review_ai_brief_btn: "एआई सारांश की समीक्षा करें",
    request_missing_doc_btn: "लापता दस्तावेज़ का अनुरोध करें",
    confirm_consultation_btn: "परामर्श की पुष्टि करें",
    send_reminder_btn: "अनुस्मारक भेजें",

    casesolver_title: "एआई-सहायक विश्लेषण",
    casesolver_subtitle: "संरचित विधिक विश्लेषण और समय-सीमा विवरण।",
    run_solver_btn: "विश्लेषण शुरू करें",
    upl_disclaimer: "सूचना: यह केवल साक्ष्य-आधारित संरचनात्मक सारांश है और विधिक सलाह नहीं है। अधिवक्ता समीक्षा अनिवार्य है।",

    tech_fee_title: "लीगलकनेक्ट प्रौद्योगिकी शुल्क",
    tech_fee_desc: "सुविधा और एन्क्रिप्टेड वॉल्ट प्रौद्योगिकी शुल्क। अधिवक्ता शुल्क पूर्णतः पृथक है।",
    base_fee: "लीगलकनेक्ट प्रौद्योगिकी शुल्क:",
    gst_fee: "वस्तु एवं सेवा कर (18% GST):",
    total_fee: "कुल देय राशि:",
    pay_upi_btn: "यूपीआई द्वारा ₹116.82 का भुगतान करें",

    admin_title: "अनुपालन और विनियामक कंसोल",
    admin_subtitle: "अधिवक्ता सत्यापन, डीपीडीपी गोपनीयता अनुरोध और ऑडिट लेज़र।",
    verify_advocate_btn: "बार नामांकन स्वीकृत करें",
    audit_chain_verified: "ऑडिट लेज़र: 100% SHA-256 शृंखला सत्यापित",

    landing_hero_headline: "अपनी कानूनी समस्या को समझें। जानें कि आगे क्या करना है।",
    landing_hero_sub: "लीगलकनेक्ट आपको क्या हुआ यह बताने, आगे का कानूनी रास्ता समझने, अपने दस्तावेज़ व्यवस्थित करने और किसी अधिवक्ता से जुड़ने में मदद करता है।",
    landing_cta_primary: "अपनी कानूनी समस्या का विवरण दें",
    landing_cta_secondary: "यह कैसे काम करता है",
    demo_mode_badge: "डेमो मोड — नमूना डेटा",
    demo_mode_sub: "यह प्रदर्शन नमूना मामलों, दस्तावेज़ों, समय-सीमाओं और अधिवक्ता जानकारी का उपयोग करता है।",
    concise_disclaimer_text: "लीगलकनेक्ट प्रौद्योगिकी-सहायता प्राप्त जानकारी और वर्कफ़्लो सहायता प्रदान करता है। यह किसी योग्य अधिवक्ता की सलाह का विकल्प नहीं है।",
    read_more: "और पढ़ें",
    nav_about: "परिचय",
    nav_how_it_works: "कार्यप्रणाली",
    nav_for_clients: "नागरिकों के लिए",
    nav_for_advocates: "अधिवक्ताओं के लिए",
    nav_resources: "संसाधन",
    im_an_advocate: "मैं एक अधिवक्ता हूँ",
    admin_login: "व्यवस्थापक लॉगिन",
    nav_admin: "व्यवस्थापक",
    nav_language: "भाषा",
    back_to_home: "← मुख्य पृष्ठ पर वापस जाएँ",
    how_it_works_title: "यह कैसे काम करता है",
    how_it_works_subtitle: "शिकायत से लेकर पेशेवर विधिक प्रतिनिधित्व तक एक स्पष्ट और निर्देशित मार्ग।",
    step_1_title: "01 क्या हुआ यह बताएं",
    step_1_desc: "अपनी शिकायत को सरल शब्दों या अपनी भाषा में दर्ज करें। प्रणाली तथ्यों को निकालकर उचित कानूनी दावों और अदालतों की पहचान करती है।",
    step_2_title: "02 अगला कदम समझें",
    step_2_desc: "दस्तावेज़ चेकलिस्ट, प्रक्रियात्मक रोडमैप और परिसीमा अधिनियम 1963 के तहत कानूनी समय-सीमा की समीक्षा करें।",
    step_3_title: "03 अधिवक्ता से संपर्क करें",
    step_3_desc: "बार काउंसिल द्वारा सत्यापित अधिवक्ताओं की निष्पक्ष और गैर-प्रायोजित निर्देशिका से कानूनी परामर्श प्राप्त करें।",

    // Step 6: Loading states
    loading_text: "लोड हो रहा है...",
    preparing_case_text: "आपका मामला तैयार किया जा रहा है...",
    saving_text: "सुरक्षित किया जा रहा है...",
    opening_docs_text: "दस्तावेज़ खोले जा रहे हैं...",

    // Step 6: Plain-language client errors
    error_generic: "कुछ गलत हो गया। कृपया पुन: प्रयास करें।",
    error_invalid_request: "हम उस अनुरोध को संसाधित नहीं कर सके। कृपया जानकारी की जाँच करें और पुनः प्रयास करें।",
    error_intake_short: "कृपया क्या हुआ यह बताते हुए कम से कम 5 अक्षर दर्ज करें।",
    error_consent_required: "जमा करने से पहले कृपया सहमति की पुष्टि करें।",
    error_mic_denied: "माइक्रोफ़ोन एक्सेस अस्वीकार कर दिया गया। आप अपनी समस्या लिखकर जारी रख सकते हैं।",

    // Step 6: Dynamic ARIA and accessibility labels
    voice_input_aria: "अपनी समस्या बोलें",
    modal_close_aria: "संवाद बंद करें",
    toggle_menu_aria: "नेविगेशन मेनू टॉगल करें",
    select_lang_aria: "भाषा चुनें",
    brand_home_aria: "लीगलकनेक्ट मुख्य पृष्ठ",

    // Step 6: Landing & Framework keys
    hero_eyebrow: "नागरिकों और अधिवक्ताओं के लिए विधिक प्रौद्योगिकी मंच",
    trust_regional_lang: "क्षेत्रीय भाषा में शिकायत दर्ज",
    trust_vault: "क्लाइंट-साइड बीएसए 63 साक्ष्य वॉल्ट",
    trust_bci: "बीसीआई नियम 36 गैर-विज्ञापन मानक",
    plaque_tag: "लीगलकनेक्ट रूपरेखा",
    plaque_heading: "प्रत्येक नागरिक विवाद के लिए प्रक्रियात्मक स्पष्टता",
    plaque_desc: "अनादरित चेक और वेतन वसूली से लेकर किराये की जमा राशि के दावों तक, सटीकता और अधिवक्ता की देखरेख के साथ वैधानिक प्रावधानों को समझें।",
    plaque_fact_synth: "तथ्य विश्लेषण",
    plaque_evidence_verif: "साक्ष्य सत्यापन",
    plaque_bar_dir: "बार निर्देशिका",
    plaque_cta: "निर्देशित समस्या विवरण शुरू करें →",
    methodology_kicker: "कार्यप्रणाली",
    citizen_empowerment_kicker: "नागरिक सशक्तिकरण",
    citizen_empowerment_title: "सरल और गरिमापूर्ण कानूनी अनुभव",
    for_the_bar_kicker: "अधिवक्ताओं के लिए",
    for_the_bar_title: "सत्यापित अधिवक्ताओं के लिए संस्थागत प्रौद्योगिकी",
    institutional_purpose_kicker: "संस्थागत उद्देश्य",
    jurisprudence_title: "भारतीय न्यायशास्त्र पर आधारित",
    statutory_repositories_kicker: "वैधानिक स्रोत",
    statutory_sources_title: "प्रामाणिक कानूनी स्रोत",
    statutory_sources_desc: "लीगलकनेक्ट केवल आधिकारिक सरकारी विधायी और न्यायिक डेटाबेस के साथ एकीकृत होता है।",

    // Step 6: Modals and dialogs
    modal_booking_title: "अधिवक्ता परामर्श निर्धारित करें",
    modal_evidence_req_title: "लापता साक्ष्य दस्तावेज़ का अनुरोध करें",
    modal_disclaimer_title: "नियामक प्रकटीकरण और वैधानिक कानूनी नोटिस",
    cancel_btn: "रद्द करें",
    close_btn: "बंद करें",
    i_acknowledge_btn: "मैं स्वीकार करता हूँ और समझता हूँ",
    adopt_approve_btn: "✓ स्वीकारें और अनुमोदित करें",
    modify_approve_btn: "✎ संशोधनों के साथ अनुमोदित करें",
    reject_dossier_btn: "✕ अस्वीकार करें",

    // Step 6: Empty states
    vault_empty_title: "अभी तक कोई दस्तावेज़ अपलोड नहीं किया गया है",
    vault_empty_desc: "क्रिप्टोग्राफ़िक फ़िंगरप्रिंट की गणना करने और अखंडता सत्यापित करने के लिए आवश्यक दस्तावेज़ अपलोड करें।",
    activity_empty_title: "कोई सक्रिय प्रक्रियात्मक कार्य नहीं",
    activity_empty_desc: "जैसे-जैसे आपका मामला आगे बढ़ेगा, कार्य और समय-सीमाएँ यहाँ दिखाई देंगी।",
    queue_empty_title: "कतार में कोई मामला नहीं है",
    queue_empty_desc: "आपकी समीक्षा के लिए आवश्यक नए मामले यहाँ दिखाई देंगे।",

    // Step 6: Landing sections & Features
    for_clients_p1: "कानूनी विवादों का सामना करने वाले नागरिकों को अक्सर प्रक्रियात्मक बाधाओं और समय-सीमा की अनिश्चितता का सामना करना पड़ता है।",
    for_clients_p2: "लीगलकनेक्ट व्यवस्थित पारदर्शिता प्रदान करता है। अपने विवाद को सहज भाषा में व्यक्त करें, ब्राउज़र में साक्ष्य सुरक्षित रूप से सत्यापित करें और अधिवक्ता की समीक्षा के लिए तैयार संक्षिप्त विवरण प्राप्त करें।",
    zero_data_leakage_title: "शून्य डेटा रिसाव:",
    zero_data_leakage_desc: "आपका व्यक्तिगत विवरण डीपीडीपी अधिनियम 2023 की सहमति के साथ संसाधित किया जाता है।",
    transparent_tech_fee_title: "पारदर्शी तकनीकी शुल्क:",
    transparent_tech_fee_desc: "₹99 (+18% जीएसटी) का पारदर्शी प्लेटफ़ॉर्म शुल्क। अधिवक्ता पेशेवर शुल्क पूरी तरह से अलग है।",
    draft_bsa_cert_title: "प्रारूप बीएसए 63 प्रमाण पत्र:",
    draft_bsa_cert_desc: "अपने इलेक्ट्रॉनिक रिकॉर्ड का ब्राउज़र में ही क्रिप्टोग्राफ़िक प्रमाण तैयार करें।",
    start_intake_btn: "नागरिक शिकायत विवरण शुरू करें →",

    for_advocates_p1: "भारत में विधिक पेशे की गरिमा और नैतिकता का सम्मान करने के लिए लीगलकनेक्ट तैयार किया गया है। हम बार काउंसिल नियमों का उल्लंघन करने वाले वाणिज्यिक मॉडलों को अस्वीकार करते हैं।",
    bci_rule_36_title: "बीसीआई नियम 36 का सख्त अनुपालन:",
    bci_rule_36_desc: "कोई स्टार रेटिंग नहीं, कोई समीक्षा नहीं, कोई बोली नहीं, और कोई प्रायोजित प्लेसमेंट नहीं।",
    structured_briefs_title: "संरचित साक्ष्य सारांश:",
    structured_briefs_desc: "परामर्श से पहले वैधानिक चेकलिस्ट के साथ पूर्व-व्यवस्थित केस फ़ाइलों की समीक्षा करें।",
    professional_autonomy_title: "पूर्ण पेशेवर स्वायत्तता:",
    professional_autonomy_desc: "एआई-निर्मित सारांशों को अपनाने, संशोधित करने या खारिज करने का पूर्ण पेशेवर अधिकार अधिवक्ता के पास है।",
    direct_evidence_req_title: "प्रत्यक्ष साक्ष्य अनुरोध:",
    direct_evidence_req_desc: "स्वचालित वैधानिक अनुस्मारकों के साथ पक्षकारों से सीधे लापता दस्तावेज़ों का अनुरोध करें।",
    open_advocate_ws_btn: "अधिवक्ता कार्यक्षेत्र खोलें →",

    archetype_tag: "नमूना मामले",
    archetype_heading: "समर्थित शिकायत वर्कफ़्लो",
    archetype_ni_title: "परक्राम्य लिखत अधिनियम (धारा 138)",
    archetype_ni_desc: "अनादरित (बाउंस) चेक, बैंक रिटर्न मेमो, 30-दिवसीय वैधानिक मांग नोटिस और धारा 142 दाखिल करने की अंतिम तिथि।",
    archetype_wage_title: "बकाया वेतन एवं भत्ते की वसूली",
    archetype_wage_desc: "वेतन भुगतान अधिनियम 1936 दावे, रिलीविंग लेटर विवाद और श्रम न्यायालय अधिकार क्षेत्र।",
    archetype_rent_title: "किराया एवं सुरक्षा जमा (सिक्योरिटी डिपॉजिट) वापसी",
    archetype_rent_desc: "किराया अनुबंध विवाद, अनधिकृत जमा रोक और लघु वाद न्यायालय प्रक्रिया।",

    bci_box_tag: "बार काउंसिल ऑफ इंडिया अनुपालन",
    bci_box_heading: "अवर्गीकृत निर्देशिका मानक",
    bci_box_desc: "लीगलकनेक्ट पर सूचीबद्ध अधिवक्ताओं को राज्य बार काउंसिल (KSBC) नामांकन रजिस्टरों से सत्यापित किया जाता है। निर्देशिका को केवल अधिकार क्षेत्र और अभ्यास क्षेत्र के अनुसार क्रमबद्ध किया जाता है।",
    stat_zero_comm_val: "0%",
    stat_zero_comm_lbl: "विधिक शुल्क पर कमीशन",
    stat_bar_verif_val: "100%",
    stat_bar_verif_lbl: "बार नामांकन सत्यापित",

    jurisprudence_sub: "पारंपरिक वैधानिक सुरक्षा उपायों को बनाए रखते हुए कानूनी सेवाओं का आधुनिकीकरण।",
    bsa_feature_title: "भारतीय साक्ष्य अधिनियम, 2023",
    bsa_feature_desc: "इलेक्ट्रॉनिक रिकॉर्ड की ग्राह्यता के लिए धारा 63 अनुसूची भाग ए/बी के तहत मसौदा प्रमाण पत्र तैयार करना।",
    dpdp_feature_title: "डीपीडीपी अधिनियम, 2023 अनुपालन",
    dpdp_feature_desc: "धारा 6 के तहत स्पष्ट सहमति, डेटा प्रिंसिपल के अधिकार और सुरक्षित ऑडिट लेज़र।",

    repo_th_repo: "रिपॉजिटरी",
    repo_th_domain: "आधिकारिक डोमेन",
    repo_th_level: "प्राधिकरण स्तर",
    repo_th_app: "अनुप्रयोग",

    footer_mission: "पारदर्शी विवाद समाधान, साक्ष्य संरक्षण और नैतिक अधिवक्ता संपर्क के लिए समर्पित एक राष्ट्रीय कानूनी प्रणाली।",
    footer_bci_strict: "बीसीआई नियम 36 का पूर्ण अनुपालन",
    footer_nav_heading: "नेविगेशन",
    footer_portals_heading: "पोर्टल",
    footer_disclosures_heading: "नियामक प्रकटीकरण",
    footer_disclosure_text: "बार काउंसिल ऑफ इंडिया नियम 36 के अनुसार, यह साइट कार्य की मांग या विज्ञापन नहीं करती है। दी गई जानकारी केवल प्रक्रियात्मक मार्गदर्शन के लिए है।",
    footer_terms_link: "पूर्ण वैधानिक सूचना एवं शर्तें →",
    footer_copyright: "© 2026 लीगलकनेक्ट। सर्वाधिकार सुरक्षित। डीपीडीपी अधिनियम 2023 और बीएसए 2023 के तहत अनुपालित।",
    footer_link_bci: "बीसीआई अस्वीकरण",
    footer_link_privacy: "गोपनीयता नीति",
    footer_link_admin: "एडमिन कंसोल",

    // Auth & Users Phase 3 Keys
    sign_in: "साइन इन",
    sign_up: "पंजीकरण",
    create_account: "खाता बनाएं",
    sign_out: "साइन आउट",
    login_modal_title: "लीगलकनेक्ट में साइन इन करें",
    login_modal_sub: "अपने सुरक्षित कानूनी कार्यक्षेत्र तक पहुंचने के लिए पंजीकृत ईमेल और पासवर्ड दर्ज करें।",
    email_label: "ईमेल पता",
    password_label: "पासवर्ड",
    forgot_password: "पासवर्ड भूल गए?",
    forgot_password_notice: "पासवर्ड रिकवरी अभी ऑनलाइन उपलब्ध नहीं है। कृपया लीगलकनेक्ट सहायता से संपर्क करें।",
    no_account_prompt: "खाता नहीं है?",
    register_as_citizen: "नागरिक / वादी के रूप में पंजीकरण करें",
    advocate_apply_prompt: "अभ्यासरत अधिवक्ता हैं?",
    apply_as_advocate: "अधिवक्ता नामांकन के लिए आवेदन करें",
    client_register_title: "नागरिक पंजीकरण",
    client_register_sub: "कानूनी शिकायतों का प्रबंधन करने और डिजिटल साक्ष्य संरक्षित करने के लिए अपना सुरक्षित खाता बनाएं।",
    full_name_label: "पूरा नाम",
    phone_label: "फ़ोन नंबर",
    preferred_language_label: "पसंदीदा भाषा",
    register_btn: "खाता बनाएं और कार्यक्षेत्र में प्रवेश करें",
    already_have_account: "पहले से एक खाता है?",
    advocate_register_title: "अधिवक्ता नामांकन आवेदन",
    advocate_register_sub: "बार काउंसिल सत्यापित सूची के लिए आवेदन करें और विशेषाधिकार प्राप्त अधिवक्ता उपकरणों का उपयोग करें।",
    bar_enrolment_no_label: "बार नामांकन संख्या",
    bar_state_label: "बार राज्य",
    enrolment_year_label: "नामांकन वर्ष",
    primary_court_label: "प्राथमिक न्यायालय",
    admitted_courts_label: "प्रवेशित न्यायालय (अल्पविराम से अलग करें)",
    practice_areas_label: "अभ्यास क्षेत्र",
    languages_spoken_label: "बोली जाने वाली भाषाएं (अल्पविराम से अलग करें)",
    submit_advocate_app_btn: "अधिवक्ता आवेदन जमा करें",
    advocate_pending_title: "आवेदन जमा किया गया • सत्यापन लंबित",
    advocate_pending_banner: "आपका अधिवक्ता प्रोफ़ाइल वर्तमान में कर्नाटक राज्य बार काउंसिल (KSBC) / रजिस्ट्री द्वारा सत्यापन के लिए लंबित है।",
    advocate_pending_reason: "बार काउंसिल ऑफ इंडिया नियम 36 और मंच के नियमों के तहत, बार नामांकन सत्यापन पूरा होने तक विशेषाधिकार प्राप्त सुविधाएं प्रतिबंधित हैं।",
    demo_mode_active_label: "डेमो मोड — नमूना डेटा",
    authenticated_active_label: "सत्यापित सत्र",
    demo_switch_to_real: "लाइव डेटा के लिए साइन इन करें",
    role_mismatch_error: "पहुंच प्रतिबंधित: आपके खाते के पास इस कार्यक्षेत्र के लिए अधिकार नहीं है।",
    session_expired_msg: "आपका सत्र समाप्त हो गया है। कृपया पुनः साइन इन करें।",
    admin_auth_required_hint: "अनुपालन कंसोल के लिए प्रशासनिक क्रेडेंशियल आवश्यक हैं।",
    my_workspace_btn: "मेरे कार्यक्षेत्र पर जाएं"
  }
};

let currentLanguage = 'en';

function getSavedLanguage() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage !== null) {
      const saved = localStorage.getItem('legalconnect_lang');
      if (saved && ['en', 'kn', 'hi'].includes(saved)) {
        return saved;
      }
    }
  } catch (e) {
    // Graceful fallback for sandboxed iframe / private mode
  }
  return 'en';
}

function saveLanguage(lang) {
  try {
    if (typeof localStorage !== 'undefined' && localStorage !== null) {
      localStorage.setItem('legalconnect_lang', lang);
    }
  } catch (e) {
    // Silently ignore storage errors in private browsing
  }
}

function setLanguage(lang) {
  if (['en', 'kn', 'hi'].includes(lang)) {
    currentLanguage = lang;
    if (window.I18n) {
      window.I18n.currentLanguage = lang;
    }
    saveLanguage(lang);

    if (typeof document !== 'undefined' && document) {
      if (document.documentElement) {
        document.documentElement.lang = lang;
      }
      if (document.body) {
        document.body.setAttribute('lang', lang);
      }

      const desktopSel = document.getElementById('languageSelector');
      if (desktopSel && desktopSel.value !== lang) {
        desktopSel.value = lang;
      }
      const mobileSel = document.getElementById('mobileLanguageSelector');
      if (mobileSel && mobileSel.value !== lang) {
        mobileSel.value = lang;
      }

      applyTranslations();
    }
  }
}

function initLanguage() {
  const initial = getSavedLanguage();
  setLanguage(initial);
  return initial;
}

function t(key) {
  const dict = I18N_DICTIONARY[currentLanguage] || I18N_DICTIONARY.en;
  return dict[key] || I18N_DICTIONARY.en[key] || key;
}

function applyTranslations() {
  if (typeof document === 'undefined' || !document || !document.querySelectorAll) return;

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = t(key);
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    el.title = t(key);
  });
  document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
    const key = el.getAttribute('data-i18n-aria-label');
    el.setAttribute('aria-label', t(key));
  });
  document.querySelectorAll('.prompt-chip[data-prompt-key]').forEach(chip => {
    const key = chip.getAttribute('data-prompt-key');
    const txt = t(key);
    chip.setAttribute('data-text', txt);
    chip.textContent = txt;
  });

  // Dynamic voice input accessibility label
  const voiceBtn = document.getElementById('voiceInputBtn');
  if (voiceBtn) {
    const spk = t('speak_your_problem');
    voiceBtn.setAttribute('aria-label', spk);
    voiceBtn.title = spk;
    const voiceText = document.getElementById('voiceBtnText');
    if (voiceText && !voiceBtn.classList.contains('is-listening')) {
      voiceText.textContent = spk;
    }
  }

  // Component re-renders
  if (typeof window !== 'undefined' && window) {
    if (window.app && typeof window.app.updateIntakeResultLanguage === 'function') {
      window.app.updateIntakeResultLanguage();
    }
    if (window.app && typeof window.app.renderAdvocates === 'function') {
      window.app.renderAdvocates();
    }
    if (window.evidenceVault && typeof window.evidenceVault.render === 'function') {
      window.evidenceVault.render();
    }
    if (window.caseSolver && typeof window.caseSolver.renderPipeline === 'function') {
      window.caseSolver.renderPipeline();
    }
  }
}

window.I18n = {
  currentLanguage,
  getSavedLanguage,
  initLanguage,
  setLanguage,
  t,
  applyTranslations
};
