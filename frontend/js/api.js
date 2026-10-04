/**
 * LegalConnect Frontend API Client
 * Connects to Express/PGlite Backend with Token Storage & Anti-IDOR Headers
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

  // Health
  async checkHealth() {
    return this.request('/health');
  }

  // Auth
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

  // Intake
  async processIntake(payload) {
    return this.request('/intake/process', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // Matters
  async createMatter(payload) {
    return this.request('/matters', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async listMatters() {
    return this.request('/matters');
  }

  async getMatter(id) {
    return this.request(`/matters/${id}`);
  }

  async getTimeline(id) {
    return this.request(`/matters/${id}/timeline`);
  }

  // CaseGraph
  async getCaseGraph(matterId) {
    return this.request(`/matters/${matterId}/graph`);
  }

  async addGraphNode(matterId, node) {
    return this.request(`/matters/${matterId}/graph/nodes`, {
      method: 'POST',
      body: JSON.stringify(node)
    });
  }

  // Evidence Vault
  async listDocuments(matterId) {
    return this.request(`/evidence?matterId=${matterId}`);
  }

  async generateBSACertificate(matterId, documentId, declarantName, declarantDesignation) {
    return this.request('/evidence/bsa-certificate', {
      method: 'POST',
      body: JSON.stringify({
        matterId,
        documentId,
        declarantName,
        declarantDesignation
      })
    });
  }

  // Advocates
  async listAdvocates(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/advocates?${qs}`);
  }

  // Case Solver
  async runSolver(matterId, payload = {}) {
    return this.request(`/matters/${matterId}/solver/analyze`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getDossier(matterId) {
    return this.request(`/matters/${matterId}/solver/dossier`);
  }

  // Billing
  async checkoutTechFee(matterId) {
    return this.request('/billing/tech-fee/checkout', {
      method: 'POST',
      body: JSON.stringify({ matterId })
    });
  }

  // Admin
  async getAuditLedger(matterId) {
    const ep = matterId ? `/admin/audit-ledger?matterId=${matterId}` : '/admin/audit-ledger';
    return this.request(ep);
  }

  async getSystemStats() {
    return this.request('/admin/stats');
  }
}

window.api = new LegalConnectAPI();
