/**
 * LegalConnect Backend Configuration
 * Compliant: BCI Rule 36 • DPDP Act 2023 • BSA 2023 Sec 63 • IT Act Sec 79
 */

const path = require('path');

module.exports = {
  PORT: process.env.PORT || 8080,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL,
  PG_DATA_DIR: process.env.PG_DATA_DIR || path.join(__dirname, '..', '..', '.data', 'postgres'),
  JWT_SECRET: process.env.JWT_SECRET || 'legalconnect-calmstacks-jwt-secret-2026-production',
  JWT_EXPIRES_IN: '7d',
  
  // DPDP Act 2023 Section 8 / 11-13 Compliance
  DPO_CONTACT: {
    title: 'Data Protection Officer',
    email: 'dpo@legalconnect.in',
    phone: '+91-80-4567-8900',
    address: 'CalmStacks LegalConnect DPDP Compliance Desk, Bengaluru, Karnataka 560001, India'
  },
  
  // Bar Council of India Rule 36 Strict Compliance
  BCI_COMPLIANCE: {
    allowPaidRankings: false,
    allowReviewsOrRatings: false,
    allowCommercialSolicitation: false,
    stateBarCouncil: 'Karnataka State Bar Council (KSBC)'
  },
  
  // Bharatiya Sakshya Adhiniyam, 2023 Section 63 Schedule Part A/B
  BSA_COMPLIANCE: {
    statute: 'Bharatiya Sakshya Adhiniyam, 2023',
    section: 'Section 63',
    disclaimer: 'Draft Section 63 Schedule Part A/B Certificate. Admissibility and evidentiary weight of electronic records remain subject to judicial determination by the presiding court under Section 63 of Bharatiya Sakshya Adhiniyam, 2023.'
  },
  
  // Platform Technology Fee (Strictly segregated from advocate fees)
  PLATFORM_TECH_FEE: {
    baseInr: 99.00,
    gstRate: 0.18,
    gstInr: 17.82,
    totalInr: 116.82,
    currency: 'INR',
    description: 'LegalConnect Platform Convenience & Encrypted Vault Tech Fee'
  },
  
  // Rate Limiting
  RATE_LIMIT: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 300
  },
  
  UPLOAD_DIR: path.join(__dirname, '..', 'uploads'),
  STORAGE_DIR: path.join(__dirname, '..', 'storage')
};