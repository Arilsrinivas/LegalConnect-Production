/**
 * LegalConnect Universal TypeScript Contract
 * Contract Version: 1.0.0
 * Standard: CalmStacks Contract System
 * Compliant: BCI Rule 36 • DPDP Act 2023 • BSA 2023 Sec 63 • IT Act Sec 79
 */

// ============================================================================
// 1. ENUMS & DOMAIN CONSTANTS
// ============================================================================

export type UserRole = 'LITIGANT' | 'ADVOCATE' | 'SME_ADMIN' | 'SYSTEM_ADMIN';

export type MatterType =
  | 'EMPLOYMENT_DISPUTE'
  | 'TENANCY_DISPUTE'
  | 'CONSUMER_COMPLAINT'
  | 'CHEQUE_DISHONOUR_NI138'
  | 'SUMMARY_CONTRACT_DEBT'
  | 'MOTOR_ACCIDENT_CLAIMS'
  | 'FAMILY_MATRIMONIAL'
  | 'COMMERCIAL_DISPUTE'
  | 'GENERAL_CIVIL'
  | 'CRIMINAL_DEFENSE';

export type MatterStatus =
  | 'DRAFT_INTAKE'
  | 'SEEKER_CONSENTED'
  | 'ADVOCATE_MATCHED'
  | 'PRE_LITIGATION_NOTICE'
  | 'FILED_IN_COURT'
  | 'PLEADINGS_COMPLETE'
  | 'EVIDENCE_STAGE'
  | 'FINAL_ARGUMENTS'
  | 'DISPOSED'
  | 'APPEAL_OR_EXECUTION';

export type GraphNodeType =
  | 'MATTER'
  | 'PARTY'
  | 'ADVOCATE'
  | 'COURT_FORUM'
  | 'CLAIM'
  | 'FACT'
  | 'EVIDENCE_DOCUMENT'
  | 'DOCUMENT_HASH'
  | 'STATUTORY_SECTION'
  | 'PRECEDENT_CITATION'
  | 'COURT_ORDER'
  | 'PROCEDURAL_DEADLINE';

export type GraphEdgeType =
  | 'BINDS_PARTY'
  | 'REPRESENTED_BY'
  | 'FILED_IN'
  | 'HAS_CLAIM'
  | 'ASSERTED_BY'
  | 'ASSERTED_AGAINST'
  | 'SUBSTANTIATED_BY'
  | 'HAS_HASH_DIGEST'
  | 'GOVERNED_BY'
  | 'PRECEDENT_AUTHORITY'
  | 'ISSUED_ORDER'
  | 'NEXT_PROCEDURAL_STEP'
  | 'CALCULATES_DEADLINE'
  | 'CONTRADICTS_FACT'
  | 'CORROBORATES_FACT'
  | 'TRANSITIONED_TO';

export type LimitationStatus =
  | 'WITHIN_LIMITATION'
  | 'EXPIRING_SOON'
  | 'TIME_BARRED'
  | 'EXEMPT_OR_CONTINUING';

export type VerificationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PENDING_REVIEW'
  | 'NEEDS_MORE_INFORMATION'
  | 'RESUBMITTED'
  | 'PENDING'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED';

export type PaymentStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'CAPTURED'
  | 'FAILED'
  | 'REFUNDED';

export type SupportedLanguage = 'kn' | 'hi' | 'en';

// ============================================================================
// 2. USER & BCI RULE 36 ADVOCATE CONTRACTS
// ============================================================================

export interface UserProfile {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  phoneNumberMasked: string;
  preferredLanguage: SupportedLanguage;
  isActive: boolean;
  createdAt: string;
}

export interface AdvocateFactualProfile {
  id: string;
  fullName: string;
  barEnrolmentNo: string;
  barState: string;
  enrolmentDate: string;
  enrolmentYear?: number;
  primaryCourt: string;
  admittedCourts: string[];
  academicDegrees: string[];
  practiceAreas: string[];
  languagesSpoken: (SupportedLanguage | string)[];
  verificationStatus: VerificationStatus;
  verifiedAt?: string;
  subscriptionPlan: string;
  isAcceptingMatters: boolean;
  rejectionReason?: string | null;
  missingInformation?: string | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
}

export interface AdvocateVerificationDocument {
  id: string;
  advocateId: string;
  documentType: 'BAR_COUNCIL_ID' | 'ENROLMENT_CERTIFICATE' | 'DEGREE_CERTIFICATE' | 'IDENTITY_PROOF' | 'OTHER';
  fileName: string;
  fileSizeBytes: number;
  fileType: string;
  sha256Hex: string;
  isVerified: boolean;
  createdAt: string;
}

export interface AdvocateVerificationEvent {
  id: string;
  advocateId: string;
  actorUserId?: string | null;
  previousStatus?: string | null;
  newStatus: string;
  notes?: string | null;
  structuredData?: Record<string, unknown>;
  createdAt: string;
}

export interface UserSession {
  id: string;
  userId: string;
  expiresAt: string;
  revokedAt?: string | null;
  createdAt: string;
  lastUsedAt: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface RegisterRequestPayload {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  preferredLanguage?: SupportedLanguage;
}

export interface RegisterAdvocateRequestPayload {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  barEnrolmentNo: string;
  barState: string;
  enrolmentYear?: number;
  primaryCourt?: string;
  admittedCourts?: string[];
  academicDegrees?: string[];
  practiceAreas?: string[];
  languagesSpoken?: SupportedLanguage[];
  preferredLanguage?: SupportedLanguage;
}

export interface LoginRequestPayload {
  email: string;
  password: string;
}

export interface AuthResponsePayload {
  user: UserProfile;
  token: string;
  advocate?: AdvocateFactualProfile;
  message?: string;
}

export interface SessionRefreshResponsePayload {
  user: UserProfile;
  token: string;
}


// ============================================================================
// 3. MULTILINGUAL INTAKE & DPDP CONSENT
// ============================================================================

export interface IntakeRequestPayload {
  narrativeText: string;
  language: SupportedLanguage;
  jurisdictionState?: string;
  jurisdictionDistrict?: string;
  consentNoticeVersion: string;
  isConsentGranted: boolean;
}

export interface ExtractedParty {
  role: 'Complainant' | 'OppositeParty' | 'Witness' | 'ThirdParty';
  name: string;
  identifyingDetails?: string;
}

export interface IntakeResponsePayload {
  intakeId: string;
  matterType: MatterType;
  extractedClaims: string[];
  extractedParties: ExtractedParty[];
  governingStatutes: string[];
  plainLanguageSummary: string;
  recommendedCourts: string[];
  jurisdictionConfidence: number;
}

export interface ConsentRecord {
  id: string;
  userId: string;
  matterId?: string;
  noticeVersion: string;
  noticeSha256: string;
  clientIp: string;
  userAgent: string;
  isGranted: boolean;
  grantedAt: string;
  revokedAt?: string;
}

// ============================================================================
// 4. MATTER WORKSPACE & TIMELINE
// ============================================================================

export interface MatterSummary {
  id: string;
  referenceNumber: string;
  title: string;
  matterType: MatterType;
  status: MatterStatus;
  assignedAdvocateId?: string;
  assignedAdvocateName?: string;
  cnrNumber?: string;
  jurisdictionDistrict: string;
  createdAt: string;
  updatedAt: string;
}

export interface MatterDetail extends MatterSummary {
  primarySeekerId: string;
  matterSummary?: string;
  assignedAdvocate?: AdvocateFactualProfile;
  participants: Array<{
    userId: string;
    fullName: string;
    role: string;
  }>;
}

export interface TimelineEvent {
  id: string;
  matterId: string;
  eventType:
    | 'INTAKE_CREATED'
    | 'ADVOCATE_ASSIGNED'
    | 'NOTICE_DISPATCHED'
    | 'EVIDENCE_UPLOADED'
    | 'BSA_CERTIFICATE_GENERATED'
    | 'COURT_HEARING_SCHEDULED'
    | 'ORDER_PASSED'
    | 'STATUS_CHANGED';
  title: string;
  description: string;
  eventTimestamp: string;
  associatedDocumentId?: string;
}

// ============================================================================
// 5. CASEGRAPH PERSISTENT KNOWLEDGE TOPOLOGY
// ============================================================================

export interface CaseGraphNode<T = Record<string, unknown>> {
  id: string;
  matterId: string;
  nodeType: GraphNodeType;
  label: string;
  properties: T;
  createdAt: string;
  updatedAt: string;
}

export interface CaseGraphEdge<T = Record<string, unknown>> {
  id: string;
  matterId: string;
  sourceNodeId: string;
  targetNodeId: string;
  edgeType: GraphEdgeType;
  properties: T;
  createdAt: string;
}

export interface CaseGraphPayload {
  matterId: string;
  nodes: CaseGraphNode[];
  edges: CaseGraphEdge[];
}

// ============================================================================
// 6. EVIDENCE VAULT & BSA 2023 SEC 63 CERTIFICATE
// ============================================================================

export interface EvidenceDocument {
  id: string;
  matterId: string;
  uploadedByUserId: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  storageUri: string;
  classification: string;
  sha256Hex: string;
  createdAt: string;
}

export interface DocumentHashRecord {
  id: string;
  documentId: string;
  sha256Hex: string;
  byteSize: number;
  uploadIp: string;
  recordedUtc: string;
  hashAlgorithm: 'SHA-256';
}

export interface BsaSection63Certificate {
  id: string;
  certificateNumber: string;
  documentId: string;
  matterId: string;
  partADeclarantName: string;
  partADeviceInfo: string;
  partBCustodianName: string;
  sha256Hex: string;
  pdfStorageUri: string;
  verificationQrUrl: string;
  generatedAt: string;
}

// ============================================================================
// 7. CASE SOLVER REASONING & AI GROUNDING
// ============================================================================

export interface StatutoryIngredient {
  ingredientNumber: number;
  description: string;
  status: 'SATISFIED' | 'PENDING_PROOF' | 'NOT_APPLICABLE';
  substantiatingDocumentId?: string;
  substantiatingFactId?: string;
}

export interface LimitationAnalysis {
  status: LimitationStatus;
  governingArticle: string;
  limitationPeriod: string;
  causeOfActionDate: string;
  deadlineDate: string;
  daysRemaining: number;
}

export interface VerifiedCitation {
  neutralCitation: string;
  legacyCitation?: string;
  caseTitle: string;
  court: string;
  judgmentDate: string;
  isOverruled: boolean;
  relevanceSummary: string;
}

export interface CaseDossierFinding {
  claimId: string;
  claimTitle: string;
  statutoryAct: string;
  statutorySection: string;
  ingredients: StatutoryIngredient[];
  limitation: LimitationAnalysis;
  evidentiaryGaps: string[];
  recommendedProceduralSteps: string[];
  verifiedCitations: VerifiedCitation[];
}

export interface CaseDossier {
  dossierId: string;
  matterId: string;
  generatedAt: string;
  findings: CaseDossierFinding[];
  disclaimer: string;
}

// ============================================================================
// 8. ECOURTS CNR TRACKER & BILLING
// ============================================================================

export interface CourtCnrTracker {
  cnrNumber: string; // 16 characters
  stateCode: string;
  districtCode: string;
  courtComplexCode: string;
  registrationSerial: string;
  filingYear: string;
  lastSyncedAt?: string;
  syncStatus: 'ACTIVE' | 'DISPOSED' | 'NOT_FOUND';
}

export interface CourtHearing {
  id: string;
  matterId: string;
  cnrNumber: string;
  courtName: string;
  hearingDate: string;
  causelistSerial?: string;
  purposeOfHearing: string;
  interimOrderSummary?: string;
}

export interface TechFeeCheckoutIntent {
  orderId: string;
  amountInr: number;
  gstInr: number;
  totalInr: number;
  upiPaymentLink: string;
  upiQrString: string;
}
