/**
 * LegalConnect Frontend API Client
 * Connects to Express/PGlite Backend with Token Storage, Anti-IDOR Headers, and Complete Phase 2 APIs
 */

const API_BASE = window.location.origin;

class LegalConnectAPI {
  constructor() {
    this.token = localStorage.getItem('legalconnect_jwt') || null;
    this.currentUser = JSON.parse(localStorage.getItem('legalconnect_user') || 'null');
  }

  setSession(user, token) {
    this.currentUser = user;
    this.token = token;
    localStorage.setItem('legalconnect_jwt', token);
    localStorage.setItem('legalconnect_user', JSON.stringify(user));
  }

  clearSession() {
    this.token = null;
    this.currentUser = null;
    localStorage.removeItem('legalconnect_jwt');
    localStorage.removeItem('legalconnect_user');
  }

  async request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Request-Id': 'req-' + Math.random().toString(36).substring(2, 9),
      ...options.headers
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `HTTP ${response.status}: Request failed`);
      }
      return data;
    } catch (err) {
      console.warn(`API call failed for ${endpoint}:`, err.message);
      throw err;
    }
  }

  // 1. Health
  async checkHealth() {
    return this.request('/health');
  }

  // 2. Auth & Session
  async register(payload) {
    const res = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    this.setSession(res.user, res.token);
    return res;
  }

  async login(payload) {
    const res = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    this.setSession(res.user, res.token);
    return res;
  }

  async getMe() {
    return this.request('/auth/me');
  }

  // 3. Multilingual Intake & DPDP Consent
  async processIntake(payload) {
    return this.request('/intake/process', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async recordConsent(payload) {
    return this.request('/consent', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getDataPrincipalSummary() {
    return this.request('/consent/rights');
  }

  // 4. Advocates Directory (BCI Rule 36 Strict)
  async listAdvocates(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/advocates?${qs}`);
  }

  async getAdvocate(id) {
    return this.request(`/advocates/${id}`);
  }

  async submitAdvocateVerification(payload) {
    return this.request('/advocates/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // 5. Matters & Case Workspaces
  async listMatters() {
    return this.request('/matters');
  }

  async createMatter(payload) {
    return this.request('/matters', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getMatter(id) {
    return this.request(`/matters/${id}`);
  }

  async updateMatterStatus(id, status, notes = '') {
    return this.request(`/matters/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes })
    });
  }

  async getTimeline(id) {
    return this.request(`/matters/${id}/timeline`);
  }

  async listMessages(id) {
    return this.request(`/matters/${id}/messages`);
  }

  async postMessage(id, messageText, isPrivileged = true) {
    return this.request(`/matters/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ messageText, isPrivileged })
    });
  }

  async assignAdvocate(matterId, advocateId) {
    return this.request(`/matters/${matterId}/advocate`, {
      method: 'POST',
      body: JSON.stringify({ advocateId })
    });
  }

  // 6. CaseGraph Knowledge Topology & Operations
  async getCaseGraph(matterId) {
    return this.request(`/matters/${matterId}/graph`);
  }

  async addGraphNode(matterId, node) {
    return this.request(`/matters/${matterId}/graph/nodes`, {
      method: 'POST',
      body: JSON.stringify(node)
    });
  }

  async addGraphEdge(matterId, edge) {
    return this.request(`/matters/${matterId}/graph/edges`, {
      method: 'POST',
      body: JSON.stringify(edge)
    });
  }

  async getCaseReadiness(matterId) {
    return this.request(`/matters/${matterId}/readiness`);
  }

  async getEvidenceMatrix(matterId) {
    return this.request(`/matters/${matterId}/evidence-matrix`);
  }

  async getNextActions(matterId) {
    return this.request(`/matters/${matterId}/next-actions`);
  }

  // Tasks
  async listTasks(matterId) {
    return this.request(`/matters/${matterId}/tasks`);
  }

  async createTask(matterId, payload) {
    return this.request(`/matters/${matterId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateTask(matterId, taskId, payload) {
    return this.request(`/matters/${matterId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  // Deadlines
  async listDeadlines(matterId) {
    return this.request(`/matters/${matterId}/deadlines`);
  }

  async createDeadline(matterId, payload) {
    return this.request(`/matters/${matterId}/deadlines`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // Lawyer Instructions & Signing
  async listInstructions(matterId) {
    return this.request(`/matters/${matterId}/instructions`);
  }

  async createInstruction(matterId, payload) {
    return this.request(`/matters/${matterId}/instructions`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async signInstruction(matterId, instructionId, payload = {}) {
    return this.request(`/matters/${matterId}/instructions/${instructionId}/sign`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // 7. Evidence Vault & BSA 2023 Sec 63 Certificates
  async uploadEvidence(matterId, formData) {
    const headers = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const response = await fetch(`${API_BASE}/matters/${matterId}/evidence/upload`, {
      method: 'POST',
      headers,
      body: formData
    });
    return response.json();
  }

  async verifyDocumentHash(documentId) {
    return this.request(`/evidence/${documentId}/verify`);
  }

  async generateBSACertificate(documentId, declarantName, declarantDesignation) {
    return this.request(`/evidence/${documentId}/certificate`, {
      method: 'POST',
      body: JSON.stringify({ declarantName, declarantDesignation })
    });
  }

  async downloadEvidence(documentId) {
    return this.request(`/evidence/${documentId}/download`);
  }

  async listEvidenceRequests(matterId) {
    return this.request(`/matters/${matterId}/evidence-requests`);
  }

  async createEvidenceRequest(matterId, payload) {
    return this.request(`/matters/${matterId}/evidence-requests`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async fulfillEvidenceRequest(matterId, requestId, payload) {
    return this.request(`/matters/${matterId}/evidence-requests/${requestId}/fulfill`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // 8. Case Solver Reasoning Engine
  async runSolver(matterId, payload = {}) {
    return this.request(`/matters/${matterId}/solver/analyze`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getDossier(matterId) {
    return this.request(`/matters/${matterId}/solver/dossier`);
  }

  async submitSolverReview(matterId, payload) {
    return this.request(`/matters/${matterId}/solver/dossier/review`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getSolverReviews(matterId) {
    return this.request(`/matters/${matterId}/solver/reviews`);
  }

  // 9. Authoritative Legal Knowledge Engine
  async listSources() {
    return this.request('/authoritative/sources');
  }

  async syncSource(sourceCode) {
    return this.request(`/authoritative/sources/${sourceCode}/sync`, {
      method: 'POST'
    });
  }

  async listAuthoritativeDocs(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/authoritative/documents?${qs}`);
  }

  async getProvenance(id) {
    return this.request(`/authoritative/documents/${id}/provenance`);
  }

  async checkCurrency(payload) {
    return this.request('/authoritative/currency-check', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async listStatutes() {
    return this.request('/statutes');
  }

  async verifyCitation(payload) {
    return this.request('/citations/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // 10. Appointments
  async bookAppointment(payload) {
    return this.request('/appointments', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async listAppointments(matterId = null) {
    const qs = matterId ? `?matterId=${matterId}` : '';
    return this.request(`/appointments${qs}`);
  }

  // 11. Omnichannel Notifications
  async listNotifications() {
    return this.request('/notifications');
  }

  async markNotificationRead(id) {
    return this.request(`/notifications/${id}/read`, {
      method: 'PATCH'
    });
  }

  async markAllNotificationsRead() {
    return this.request('/notifications/read-all', {
      method: 'POST'
    });
  }

  async listNotificationLogs() {
    return this.request('/notifications/logs');
  }

  // 12. Billing & UPI / Razorpay Tech Fee
  async checkoutTechFee(matterId) {
    return this.request('/billing/tech-fee/checkout', {
      method: 'POST',
      body: JSON.stringify({ matterId })
    });
  }

  async createPaymentOrder(payload) {
    return this.request('/payments/order', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async verifyPaymentSignature(payload) {
    return this.request('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async processRefund(payload) {
    return this.request('/payments/refund', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getPaymentOrderStatus(orderReference) {
    return this.request(`/payments/orders/${orderReference}`);
  }

  async listMatterPayments(matterId) {
    return this.request(`/matters/${matterId}/payments`);
  }

  // 13. eCourts 16-Char CNR Tracker
  async trackCNR(matterId, cnrNumber) {
    return this.request(`/matters/${matterId}/cnr/track`, {
      method: 'POST',
      body: JSON.stringify({ cnrNumber })
    });
  }

  async listHearings(matterId) {
    return this.request(`/matters/${matterId}/cnr/hearings`);
  }

  // 14. Admin Console & Compliance
  async listAdminAdvocates(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/admin/advocates?${qs}`);
  }

  async setAdvocateVerification(advocateId, payload) {
    return this.request(`/admin/advocates/${advocateId}/verification`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  async listAdminDocuments() {
    return this.request('/admin/documents');
  }

  async moderateDocument(documentId, payload) {
    return this.request(`/admin/documents/${documentId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  async submitPrivacyRequest(payload) {
    return this.request('/privacy/requests', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async listPrivacyRequests() {
    return this.request('/admin/privacy-requests');
  }

  async resolvePrivacyRequest(requestId, payload) {
    return this.request(`/admin/privacy-requests/${requestId}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async listSecurityEvents() {
    return this.request('/admin/security-events');
  }

  async getAuditLedger(matterId = null) {
    const qs = matterId ? `?matterId=${matterId}` : '';
    return this.request(`/admin/audit-ledger${qs}`);
  }

  async getSystemStats() {
    return this.request('/admin/stats');
  }
}

window.api = new LegalConnectAPI();
