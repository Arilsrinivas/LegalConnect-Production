/**
 * LegalConnect Frontend API Client
 * Connects to Express/PGlite Backend with Token Storage, Anti-IDOR Headers, and Complete Phase 2 APIs
 */

const API_BASE = window.location.origin;

class LegalConnectAPI {
  constructor() {
    // Access token is held STRICTLY in memory for security
    this.token = null;
    this.currentUser = null;
    this.onAuthExpiredCallback = null;

    // Purge any legacy token storage to guarantee clean zero-leak state
    try {
      localStorage.removeItem('legalconnect_jwt');
      localStorage.removeItem('legalconnect_user');
      localStorage.removeItem('legalconnect_refresh');
      sessionStorage.removeItem('legalconnect_jwt');
      sessionStorage.removeItem('legalconnect_user');
      sessionStorage.removeItem('legalconnect_refresh');
    } catch (e) {
      // Ignore storage access restrictions in hardened contexts
    }
  }

  setSession(user, token) {
    this.currentUser = user || null;
    this.token = token || null;
  }

  clearSession() {
    this.token = null;
    this.currentUser = null;
    try {
      localStorage.removeItem('legalconnect_jwt');
      localStorage.removeItem('legalconnect_user');
      localStorage.removeItem('legalconnect_refresh');
      sessionStorage.removeItem('legalconnect_refresh');
    } catch (e) {}
  }

  getToken() {
    return this.token;
  }

  getUser() {
    return this.currentUser;
  }

  onAuthExpired(cb) {
    this.onAuthExpiredCallback = cb;
  }

  async request(endpoint, options = {}, isRetry = false) {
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
        headers,
        credentials: 'include' // Enforce transmission of HTTP-only refresh cookies
      });

      // Handle 401 Unauthorized with single automatic token refresh attempt
      const isAuthRoute = [
        '/auth/login',
        '/auth/register',
        '/auth/register-advocate',
        '/auth/refresh',
        '/auth/logout'
      ].some(route => endpoint.startsWith(route));

      if (response.status === 401 && !isRetry && !isAuthRoute) {
        try {
          const refreshRes = await this.refreshSession();
          if (refreshRes && refreshRes.token) {
            // Re-execute original request with fresh access token
            return await this.request(endpoint, options, true);
          }
        } catch (refreshErr) {
          this.clearSession();
          if (this.onAuthExpiredCallback) {
            this.onAuthExpiredCallback();
          }
          const err = new Error('Your session has expired. Please sign in again.');
          err.code = 'SESSION_EXPIRED';
          throw err;
        }
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.message || `HTTP ${response.status}: Request failed`);
        error.code = data.code || 'REQUEST_FAILED';
        error.status = response.status;
        error.details = data.details || [];
        throw error;
      }
      return data;
    } catch (err) {
      if (err.code !== 'SESSION_EXPIRED') {
        console.warn(`API call failed for ${endpoint}:`, err.message);
      }
      throw err;
    }
  }

  // 1. Health
  async checkHealth() {
    return this.request('/health');
  }

  // 2. Auth & Session Management
  async register(payload) {
    // Enforce strictly litigant public signup payload - never send a role
    const cleanPayload = {
      fullName: payload.fullName,
      email: payload.email,
      phoneNumber: payload.phoneNumber,
      password: payload.password,
      preferredLanguage: payload.preferredLanguage || 'en'
    };

    const res = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(cleanPayload)
    });
    this.setSession(res.user, res.token);
    return res;
  }

  async registerAdvocate(payload) {
    const res = await this.request('/auth/register-advocate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const user = {
      ...res.user,
      verificationStatus: (res.advocate && res.advocate.verification_status) || 'PENDING',
      advocate: res.advocate
    };
    this.setSession(user, res.token);
    return { ...res, user };
  }

  async login(payload) {
    const res = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: payload.email,
        password: payload.password
      })
    });
    this.setSession(res.user, res.token);
    try {
      const me = await this.getMe();
      if (me) {
        this.currentUser = { ...res.user, ...me.user, ...me };
      }
    } catch (e) {
      // If getMe fails, preserve user from login response
    }
    return { ...res, user: this.currentUser };
  }

  async refreshSession() {
    const res = await this.request('/auth/refresh', {
      method: 'POST'
    });
    if (res && res.token) {
      this.setSession(res.user, res.token);
    }
    return res;
  }

  async restoreSession() {
    try {
      const res = await this.refreshSession();
      if (res && res.token) {
        try {
          const me = await this.getMe();
          if (me) {
            this.currentUser = { ...res.user, ...me.user, ...me };
          }
        } catch (e) {}
        return this.currentUser;
      }
      return null;
    } catch (err) {
      this.clearSession();
      return null;
    }
  }

  async logout() {
    try {
      await this.request('/auth/logout', {
        method: 'POST'
      });
    } catch (e) {
      // Ignore network errors on logout
    } finally {
      this.clearSession();
    }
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

  // 4. Advocates Directory (BCI Rule 36 Strict) & Practitioner Onboarding
  async listAdvocates(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/advocates?${qs}`);
  }

  async getAdvocate(id) {
    return this.request(`/advocates/${id}`);
  }

  async getMyAdvocateProfile() {
    return this.request('/advocates/me');
  }

  async updateMyAdvocateProfile(payload) {
    return this.request('/advocates/me', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  async submitAdvocateVerificationApplication(payload = {}) {
    return this.request('/advocates/me/submit', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async listMyVerificationDocuments() {
    return this.request('/advocates/me/documents');
  }

  async uploadVerificationDocument(fileOrData, docType = 'BAR_COUNCIL_ID') {
    if (fileOrData instanceof FormData) {
      return this.request('/advocates/me/documents', {
        method: 'POST',
        body: fileOrData
      });
    } else if (fileOrData instanceof File || fileOrData instanceof Blob) {
      const formData = new FormData();
      formData.append('file', fileOrData);
      formData.append('documentType', docType);
      return this.request('/advocates/me/documents', {
        method: 'POST',
        body: formData
      });
    } else {
      return this.request('/advocates/me/documents', {
        method: 'POST',
        body: JSON.stringify(fileOrData)
      });
    }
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

  async getIntakeClarifications(matterId) {
    return this.request(`/matters/${matterId}/clarifications`);
  }

  async submitClarifications(matterId, answers) {
    return this.request(`/matters/${matterId}/clarifications`, {
      method: 'POST',
      body: JSON.stringify({ answers })
    });
  }

  async getMatterIntake(matterId) {
    return this.request(`/matters/${matterId}/intake`);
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
  async uploadDocument(matterId, formData) {
    const headers = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const response = await fetch(`${API_BASE}/matters/${matterId}/documents`, {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || `HTTP ${response.status}: Document upload failed`);
      error.code = data.code || 'UPLOAD_FAILED';
      error.status = response.status;
      throw error;
    }
    return data;
  }

  async uploadEvidence(matterId, formData) {
    return this.uploadDocument(matterId, formData);
  }

  async listDocuments(matterId) {
    return this.request(`/matters/${matterId}/documents`);
  }

  async getDocument(documentId) {
    return this.request(`/documents/${documentId}`);
  }

  async downloadDocument(documentId) {
    const headers = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const response = await fetch(`${API_BASE}/documents/${documentId}/download`, {
      headers,
      credentials: 'include'
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const error = new Error(data.message || 'Download failed');
      error.code = data.code || 'DOWNLOAD_FAILED';
      error.status = response.status;
      throw error;
    }
    const blob = await response.blob();
    const contentDisposition = response.headers.get('content-disposition') || '';
    let fileName = `evidence-${documentId.slice(0, 8)}.bin`;
    const match = contentDisposition.match(/filename="?([^"]+)"?/);
    if (match && match[1]) fileName = match[1];
    return { blob, fileName };
  }

  async deleteDocument(documentId) {
    return this.request(`/documents/${documentId}`, {
      method: 'DELETE'
    });
  }

  async verifyDocumentHash(documentId) {
    return this.request(`/documents/${documentId}/verify`);
  }

  async generateBSACertificate(documentId, declarantName, declarantDesignation) {
    return this.request(`/documents/${documentId}/certificate`, {
      method: 'POST',
      body: JSON.stringify({ declarantName, declarantDesignation })
    });
  }

  async downloadEvidence(documentId) {
    return this.downloadDocument(documentId);
  }

  async deleteEvidence(documentId) {
    return this.deleteDocument(documentId);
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

  async askRagAssistant(matterId, question, incidentDate = null) {
    return this.request(`/matters/${matterId}/assistant/ask`, {
      method: 'POST',
      body: JSON.stringify({ question, incidentDate })
    });
  }

  async getRagHistory(matterId) {
    return this.request(`/matters/${matterId}/assistant/history`);
  }

  async searchRagCorpus(query, incidentDate = null, topK = 6) {
    return this.request('/rag/search', {
      method: 'POST',
      body: JSON.stringify({ query, incidentDate, topK })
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

  async getAdminAdvocateDetails(advocateId) {
    return this.request(`/admin/advocates/${advocateId}`);
  }

  async approveAdvocate(advocateId, payload = {}) {
    return this.request(`/admin/advocates/${advocateId}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async rejectAdvocate(advocateId, payload) {
    return this.request(`/admin/advocates/${advocateId}/reject`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async requestAdvocateInformation(advocateId, payload) {
    return this.request(`/admin/advocates/${advocateId}/request-information`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async suspendAdvocate(advocateId, payload = {}) {
    return this.request(`/admin/advocates/${advocateId}/suspend`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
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
