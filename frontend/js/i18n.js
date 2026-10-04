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
    
    intake_title: "Guided Multilingual Legal Intake",
    intake_subtitle: "Express your legal grievance in your mother tongue. Our system identifies statutory claims and governing court forums.",
    narrative_label: "Narrative of Grievance",
    narrative_placeholder: "Describe the events, dates, and entities involved in plain words...",
    dpdp_consent_label: "I affirmatively grant consent under Section 6 of the Digital Personal Data Protection Act, 2023 for LegalConnect to process my grievance details and generate encrypted vault records.",
    submit_intake: "Analyze Grievance & Extract Claims",
    
    quick_prompt_kannada: "Unpaid Salary (Kannada)",
    quick_prompt_hindi: "Tenancy Deposit (Hindi)",
    quick_prompt_cheque: "Cheque Dishonour NI 138",
    
    casegraph_title: "CaseGraph™ Persistent Knowledge Topology",
    casegraph_subtitle: "Deterministic 12-node relational graph mapping facts, claims, evidence hashes, and statutes.",
    evidentiary_gap_alert: "Evidentiary Gap Detected: 1 claim lacks substantiating primary evidence.",
    
    vault_title: "Cryptographic Evidence Vault",
    vault_subtitle: "Client-side SHA-256 streaming hashing & automated draft BSA Section 63 Schedule Part A/B certificate facility.",
    dropzone_prompt: "Click or drag & drop documents (PDF, JPG, PNG) to compute SHA-256 and store in encrypted vault",
    doc_name: "Document Name",
    doc_hash: "SHA-256 Digest",
    doc_status: "Integrity Status",
    doc_action: "Actions",
    view_cert_btn: "Draft BSA 63 Certificate",
    
    advocate_dir_title: "Verified Advocate Directory (BCI Rule 36)",
    advocate_dir_subtitle: "Factual, unranked directory of enrolled advocates. Zero star ratings, zero sponsored ranks, zero commercial solicitation.",
    filter_court: "Filter by Court Forum",
    filter_practice: "Practice Area",
    book_consultation: "Schedule Legal Consultation",
    
    casesolver_title: "Case Solver Reasoning Pipeline",
    casesolver_subtitle: "Evidence-grounded 6-stage legal decomposition and Limitation Act 1963 countdown.",
    run_solver_btn: "Execute 6-Stage Reasoning Pipeline",
    upl_disclaimer: "Notice: This analysis is an evidence-grounded structural brief and does not constitute formal legal advice. State Bar Council advocate review is mandatory.",
    
    tech_fee_title: "Platform Technology Fee Checkout",
    tech_fee_desc: "Itemized LegalConnect platform convenience and cryptographic evidence vault technology fee. Advocate professional fees are strictly segregated.",
    base_fee: "Platform Technology Fee:",
    gst_fee: "Goods & Services Tax (18% GST):",
    total_fee: "Total Payable (UPI / NetBanking):",
    pay_upi_btn: "Pay ₹116.82 via Dynamic UPI",
    
    admin_title: "Compliance & Regulatory Console",
    admin_subtitle: "Advocate Bar Council verification, DPDP privacy requests, and immutable audit ledger.",
    verify_advocate_btn: "Approve KSBC Enrolment",
    audit_chain_verified: "Cryptographic Audit Ledger: 100% SHA-256 Chain Verified"
  },
  kn: {
    brand_tagline: "ಭಾರತದ ಮೊದಲ ಕಾನೂನು ಕಾರ್ಯಾಚರಣಾ ವ್ಯವಸ್ಥೆ",
    role_litigant: "ದಾವೆದಾರ / ನಾಗರಿಕ",
    role_advocate: "ನ್ಯಾಯವಾದಿ / ವಕೀಲರು",
    role_sme: "ಕಾರ್ಪೊರೇಟ್ ಲೀಗಲ್",
    role_admin: "ಅನುಸರಣಾ ನಿರ್ವಾಹಕರು",
    
    statutory_disclaimer: "ಕಾನೂನು ಸೂಚನೆ: ಬಾರ್ ಕೌನ್ಸಿಲ್ ಆಫ್ ಇಂಡಿಯಾ ನಿಯಮ 36 ಮತ್ತು ಡಿಪಿಡಿಪಿ ಕಾಯ್ದೆ 2023 ಕ್ಕೆ ಬದ್ಧವಾಗಿದೆ. ಬಿಎಸ್ಎ ಸೆಕ್ಷನ್ 63 ಪ್ರಮಾಣಪತ್ರವು ತಾಂತ್ರಿಕ ಸಾಕ್ಷ್ಯ ಸಂರಕ್ಷಣಾ ದಾಖಲೆಯಾಗಿದೆ; ನ್ಯಾಯಾಲಯದ ಗ್ರಾಹ್ಯತೆಯು ನ್ಯಾಯಾಂಗ ತೀರ್ಮಾನಕ್ಕೆ ಒಳಪಟ್ಟಿರುತ್ತದೆ.",
    
    intake_title: "ಮಾರ್ಗದರ್ಶಿತ ಬಹುಭಾಷಾ ದೂರು ದಾಖಲಾತಿ",
    intake_subtitle: "ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ನಿಮ್ಮ ಮಾತೃಭಾಷೆಯಲ್ಲಿ ವಿವರಿಸಿ. ನಮ್ಮ ವ್ಯವಸ್ಥೆಯು ಸಂಬಂಧಿತ ಕಾನೂನು ಕಲಮುಗಳು ಮತ್ತು ನ್ಯಾಯಾಲಯಗಳನ್ನು ಗುರುತಿಸುತ್ತದೆ.",
    narrative_label: "ದೂರಿನ ಸಾರಾಂಶ",
    narrative_placeholder: "ದಿನಾಂಕಗಳು, ವ್ಯಕ್ತಿಗಳು ಮತ್ತು ಘಟನೆಗಳನ್ನು ಸರಳ ಕನ್ನಡದಲ್ಲಿ ಬರೆಯಿರಿ...",
    dpdp_consent_label: "ಡಿಜಿಟಲ್ ವೈಯಕ್ತಿಕ ಡೇಟಾ ಸಂರಕ್ಷಣಾ ಕಾಯ್ದೆ, 2023 ರ ಸೆಕ್ಷನ್ 6 ರ ಅಡಿಯಲ್ಲಿ ನನ್ನ ವಿವರಗಳನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ನಾನು ಸಮ್ಮತಿಸುತ್ತೇನೆ.",
    submit_intake: "ದೂರನ್ನು ವಿಶ್ಲೇಷಿಸಿ",
    
    quick_prompt_kannada: "ವೇತನ ಬಾಕಿ (ಕನ್ನಡ)",
    quick_prompt_hindi: "ಮನೆ ಬಾಡಿಗೆ ಠೇವಣಿ (ಹಿಂದಿ)",
    quick_prompt_cheque: "ಚೆಕ್ ಬೌನ್ಸ್ (ಎನ್ಐ 138)",
    
    casegraph_title: "ಕೇಸ್‌ಗ್ರಾಫ್™ ಸಂಬಂಧಿತ ಜ್ಞಾನ ನಕ್ಷೆ",
    casegraph_subtitle: "ಸಂಗತಿಗಳು, ಹಕ್ಕುಗಳು, ಸಾಕ್ಷ್ಯಗಳ ಹ್ಯಾಶ್ ಮತ್ತು ಕಾನೂನುಗಳ ನಡುವಿನ 12-ನೋಡ್ ಸಂಬಂಧಿತ ನಕ್ಷೆ.",
    evidentiary_gap_alert: "ಸಾಕ್ಷ್ಯ ಕೊರತೆ ಪತ್ತೆಯಾಗಿದೆ: ಒಂದು ಹಕ್ಕಿಗೆ ಪೂರಕ ಪ್ರಾಥಮಿಕ ಸಾಕ್ಷ್ಯ ಲಭ್ಯವಿಲ್ಲ.",
    
    vault_title: "ಸುರಕ್ಷಿತ ಸಾಕ್ಷ್ಯ ಕಣಜ (Vault)",
    vault_subtitle: "ಕ್ಲೈಂಟ್-ಸೈಡ್ SHA-256 ಹ್ಯಾಶಿಂಗ್ ಮತ್ತು ಕರಡು ಬಿಎಸ್ಎ ಸೆಕ್ಷನ್ 63 ಪ್ರಮಾಣಪತ್ರ ಸೌಲಭ್ಯ.",
    dropzone_prompt: "ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಇಲ್ಲಿ ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ ಎಳೆಯಿರಿ (SHA-256 ಹ್ಯಾಶ್ ಲೆಕ್ಕಹಾಕಲಾಗುತ್ತದೆ)",
    doc_name: "ದಾಖಲೆಯ ಹೆಸರು",
    doc_hash: "SHA-256 ಹ್ಯಾಶ್",
    doc_status: "ಸ್ಥಿತಿ",
    doc_action: "ಕ್ರಮಗಳು",
    view_cert_btn: "ಕರಡು ಬಿಎಸ್ಎ 63 ಪ್ರಮಾಣಪತ್ರ",
    
    advocate_dir_title: "ಪರಿಶೀಲಿತ ವಕೀಲರ ಡೈರೆಕ್ಟರಿ (BCI Rule 36)",
    advocate_dir_subtitle: "ನೋಂದಾಯಿತ ವಕೀಲರ ನೈಜ ವಿವರಗಳ ಡೈರೆಕ್ಟರಿ. ಯಾವುದೇ ಸ್ಟಾರ್ ರೇಟಿಂಗ್ ಅಥವಾ ಪ್ರಾಯೋಜಿತ ಶ್ರೇಯಾಂಕಗಳಿಲ್ಲ.",
    filter_court: "ನ್ಯಾಯಾಲಯದ ಪ್ರಕಾರ ಫಿಲ್ಟರ್ ಮಾಡಿ",
    filter_practice: "ಪ್ರಾಕ್ಟೀಸ್ ಕ್ಷೇತ್ರ",
    book_consultation: "ಕಾನೂನು ಸಮಾಲೋಚನೆ ಬುಕ್ ಮಾಡಿ",
    
    casesolver_title: "ಕೇಸ್ ಸಾಲ್ವರ್ ವಿಶ್ಲೇಷಣಾ ಎಂಜಿನ್",
    casesolver_subtitle: "ಸಾಕ್ಷ್ಯ-ಆಧಾರಿತ 6-ಹಂತದ ವಿಶ್ಲೇಷಣೆ ಮತ್ತು ಮಿತಿ ಕಾಯ್ದೆ 1963 ರ ಕಾಲಮಿತಿ ಲೆಕ್ಕಾಚಾರ.",
    run_solver_btn: "ವಿಶ್ಲೇಷಣೆಯನ್ನು ಪ್ರಾರಂಭಿಸಿ",
    upl_disclaimer: "ಸೂಚನೆ: ಇದು ಕೇವಲ ಸಾಕ್ಷ್ಯ-ಆಧಾರಿತ ಸಂರಚನಾ ವರದಿಯಾಗಿದ್ದು, ಔಪಚಾರಿಕ ಕಾನೂನು ಸಲಹೆಯಲ್ಲ. ವಕೀಲರ ಪರಿಶೀಲನೆ ಕಡ್ಡಾಯ.",
    
    tech_fee_title: "ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ತಂತ್ರಜ್ಞಾನ ಶುಲ್ಕ",
    tech_fee_desc: "ತಂತ್ರಜ್ಞಾನ ಮತ್ತು ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ವಾಲ್ಟ್ ಸೇವಾ ಶುಲ್ಕ. ವಕೀಲರ ಶುಲ್ಕವು ಪ್ರತ್ಯೇಕವಾಗಿರುತ್ತದೆ.",
    base_fee: "ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ತಂತ್ರಜ್ಞಾನ ಶುಲ್ಕ:",
    gst_fee: "ಜಿಎಸ್ಟಿ (18% GST):",
    total_fee: "ಒಟ್ಟು ಪಾವತಿಸಬೇಕಾದ ಮೊತ್ತ:",
    pay_upi_btn: "ಯುಪಿಐ ಮೂಲಕ ₹116.82 ಪಾವತಿಸಿ",
    
    admin_title: "ಅನುಸರಣೆ ಮತ್ತು ನಿಯಂತ್ರಣ ಕನ್ಸೋಲ್",
    admin_subtitle: "ವಕೀಲರ ಪರಿಶೀಲನೆ, ಡಿಪಿಡಿಪಿ ಗೌಪ್ಯತೆ ವಿನಂತಿಗಳು ಮತ್ತು ಆಡಿಟ್ ಲೆಡ್ಜರ್.",
    verify_advocate_btn: "ಕೆಎಸ್‌ಬಿಸಿ ನೋಂದಣಿ ಅನುಮೋದಿಸಿ",
    audit_chain_verified: "ಆಡಿಟ್ ಲೆಡ್ಜರ್: 100% SHA-256 ಚೈನ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ"
  },
  hi: {
    brand_tagline: "भारत का प्रथम विधिक ऑपरेटिंग सिस्टम",
    role_litigant: "मुकदमेबाज / नागरिक",
    role_advocate: "अधिवक्ता / बार सदस्य",
    role_sme: "एसएमई लीगल ऑप्स",
    role_admin: "अनुपालन व्यवस्थापक",
    
    statutory_disclaimer: "विधिक सूचना: बीसीआई नियम 36 और डीपीडीपी अधिनियम 2023 का पूर्ण अनुपालन। प्रारूप बीएसए धारा 63 प्रमाण पत्र तकनीकी साक्ष्य संरक्षण रिकॉर्ड है; न्यायालय में स्वीकार्यता न्यायिक निर्णय पर निर्भर है।",
    
    intake_title: "मार्गदर्शित बहुभाषी शिकायत पंजीकरण",
    intake_subtitle: "अपनी शिकायत अपनी मातृभाषा में दर्ज करें। हमारी प्रणाली कानूनी दावों और संबंधित अदालतों की पहचान करती है।",
    narrative_label: "शिकायत का विवरण",
    narrative_placeholder: "सरल शब्दों में घटना, तारीख और पक्षों का विवरण लिखें...",
    dpdp_consent_label: "मैं डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम, 2023 की धारा 6 के तहत अपने विवरण के प्रसंस्करण की सहमति देता हूँ।",
    submit_intake: "शिकायत का विश्लेषण करें",
    
    quick_prompt_kannada: "वेतन बकाया (कन्नड़)",
    quick_prompt_hindi: "किराया सुरक्षा जमा (हिंदी)",
    quick_prompt_cheque: "चेक बाउंस (एनआई 138)",
    
    casegraph_title: "केसग्राफ™ रिलेशनल नॉलेज मैप",
    casegraph_subtitle: "तथ्यों, दावों, साक्ष्य हैश और कानूनों को जोड़ने वाला 12-नोड रिलेशनल ग्राफ।",
    evidentiary_gap_alert: "साक्ष्य अंतराल: एक दावे के लिए प्राथमिक साक्ष्य अनुपलब्ध है।",
    
    vault_title: "सुरक्षित साक्ष्य वॉल्ट",
    vault_subtitle: "क्लाइंट-साइड SHA-256 हैशिंग और स्वचालित प्रारूप बीएसए धारा 63 प्रमाण पत्र।",
    dropzone_prompt: "दस्तावेज़ अपलोड करने के लिए क्लिक करें या खींचें (SHA-256 हैश की गणना होगी)",
    doc_name: "दस्तावेज़ का नाम",
    doc_hash: "SHA-256 हैश",
    doc_status: "स्थिति",
    doc_action: "कार्रवाई",
    view_cert_btn: "प्रारूप बीएसए 63 प्रमाण पत्र",
    
    advocate_dir_title: "सत्यापित अधिवक्ता निर्देशिका (BCI Rule 36)",
    advocate_dir_subtitle: "पंजीकृत अधिवक्ताओं की तथ्यात्मक निर्देशिका। कोई स्टार रेटिंग या प्रायोजित रैंकिंग नहीं।",
    filter_court: "न्यायालय द्वारा फ़िल्टर करें",
    filter_practice: "अभ्यास क्षेत्र",
    book_consultation: "परामर्श निर्धारित करें",
    
    casesolver_title: "केस सॉल्वर विश्लेषण पाइपलाइन",
    casesolver_subtitle: "साक्ष्य-आधारित 6-चरणीय विश्लेषण और परिसीमा अधिनियम 1963 गणना।",
    run_solver_btn: "विश्लेषण शुरू करें",
    upl_disclaimer: "सूचना: यह केवल साक्ष्य-आधारित संरचनात्मक सारांश है और विधिक सलाह नहीं है। अधिवक्ता समीक्षा अनिवार्य है।",
    
    tech_fee_title: "प्लेटफ़ॉर्म प्रौद्योगिकी शुल्क",
    tech_fee_desc: "सुविधा और एन्क्रिप्टेड वॉल्ट प्रौद्योगिकी शुल्क। अधिवक्ता शुल्क पूर्णतः पृथक है।",
    base_fee: "प्रौद्योगिकी शुल्क:",
    gst_fee: "वस्तु एवं सेवा कर (18% GST):",
    total_fee: "कुल देय राशि:",
    pay_upi_btn: "यूपीआई द्वारा ₹116.82 का भुगतान करें",
    
    admin_title: "अनुपालन और विनियामक कंसोल",
    admin_subtitle: "अधिवक्ता सत्यापन, डीपीडीपी गोपनीयता अनुरोध और ऑडिट लेज़र।",
    verify_advocate_btn: "बार नामांकन स्वीकृत करें",
    audit_chain_verified: "ऑडिट लेज़र: 100% SHA-256 शृंखला सत्यापित"
  }
};

let currentLanguage = 'en';

function setLanguage(lang) {
  if (['en', 'kn', 'hi'].includes(lang)) {
    currentLanguage = lang;
    document.documentElement.lang = lang;
    document.body.setAttribute('lang', lang);
    applyTranslations();
  }
}

function t(key) {
  const dict = I18N_DICTIONARY[currentLanguage] || I18N_DICTIONARY.en;
  return dict[key] || I18N_DICTIONARY.en[key] || key;
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.placeholder = t(key);
  });
}

window.I18n = {
  currentLanguage,
  setLanguage,
  t,
  applyTranslations
};
