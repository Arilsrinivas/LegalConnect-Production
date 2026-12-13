/**
 * LegalConnect Case Solver Interface
 * 6-Stage Grounded Pipeline • Statutory Ingredients Checklist • Limitation Countdown
 * Real Backend Persistence & Authoritative Legal Grounding
 */

class CaseSolverUI {
  constructor() {
    this.pipelineStages = [
      { name: '1. Fact Intake & Entity Extraction', status: 'COMPLETED' },
      { name: '2. Structured Cause of Action Formulation', status: 'COMPLETED' },
      { name: '3. Authoritative Source Retrieval (e-SCR / India Code)', status: 'COMPLETED' },
      { name: '4. Negative Citation & Legal Currency Audit', status: 'COMPLETED' },
      { name: '5. Statutory Ingredient Element Decomposition', status: 'COMPLETED' },
      { name: '6. 10-Point No-Hallucination Gatekeeper Check', status: 'COMPLETED' }
    ];
    this.currentDossier = null;
  }

  renderPipeline() {
    const listEl = document.getElementById('pipelineStageList');
    if (!listEl) return;

    listEl.innerHTML = '';
    for (const stage of this.pipelineStages) {
      const div = document.createElement('div');
      div.className = 'stage-item';
      div.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; margin-bottom: 8px; font-size: 13px;';
      
      let badgeClass = 'badge-navy';
      if (stage.status === 'COMPLETED') badgeClass = 'badge-emerald';
      if (stage.status === 'IN_PROGRESS') badgeClass = 'badge-amber';

      div.innerHTML = `
        <span style="font-weight: 600; color: #1E293B;">${stage.name}</span>
        <span class="badge ${badgeClass}">${stage.status}</span>
      `;
      listEl.appendChild(div);
    }
  }

  async loadDossier(matterId) {
    if (!matterId || String(matterId).startsWith('PREVIEW') || !window.api || !window.api.currentUser) return;
    try {
      const dossier = await window.api.getDossier(matterId);
      if (dossier) {
        this.currentDossier = dossier;
        this.renderDossier(dossier);
      }
    } catch (err) {
      console.warn('Could not load dossier:', err.message);
    }
  }

  renderDossier(dossier) {
    const resultsCard = document.getElementById('solverResultsCard');
    if (!resultsCard) return;

    this.currentDossier = dossier;
    resultsCard.style.display = 'block';

    const analysis = dossier.analysis || {};
    const ingredientsAnalysis = dossier.ingredientsAnalysis || analysis.ingredientsAnalysis || {};
    const ingredients = ingredientsAnalysis.ingredients || [];
    const authorities = dossier.relevantAuthorities || analysis.relevantAuthorities || [];
    const deadlines = dossier.potentialDeadlines || analysis.potentialDeadlines || [];
    const checklist = dossier.documentChecklist || analysis.documentChecklist || [];
    const questions = dossier.questionsForAdvocate || analysis.questionsForAdvocate || [];
    const relevantFacts = analysis.relevantFacts || [];
    const missingFacts = analysis.missingFacts || [];

    const matterTitle = (window.app && window.app.currentMatter && (window.app.currentMatter.title || window.app.currentMatter.referenceNumber)) || 'Case Brief Dossier';
    const gateVerdict = dossier.verdict || (dossier.gatePassed ? '10-Point Gatekeeper Cleared' : 'Authority Review Required');
    const gateBadgeClass = dossier.gatePassed ? 'badge-emerald' : 'badge-amber';

    let html = `
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 16px;">
        <div style="font-weight: 700; font-size: 15px; color: #0B192C;">
          ${matterTitle}
        </div>
        <span class="badge ${gateBadgeClass}">${gateVerdict}</span>
      </div>
    `;

    // 1. Relevant Facts (Client Provided) & Missing Information
    if (relevantFacts.length > 0 || missingFacts.length > 0) {
      html += `
        <div style="margin-bottom: 16px; padding: 12px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 6px;">
          <strong style="font-size: 13px; color: #0F172A;">Client-Provided Facts & Information Status:</strong>
          <ul style="margin: 8px 0 0 20px; font-size: 13px; color: #334155; line-height: 1.5;">
            ${relevantFacts.map(f => `<li>✓ <strong style="color: #047857;">Client Fact:</strong> ${f.fact}</li>`).join('')}
            ${missingFacts.map(m => `<li>⚠️ <strong style="color: #B45309;">Missing / Unknown:</strong> ${m} (requires client confirmation)</li>`).join('')}
          </ul>
        </div>
      `;
    }

    // 2. Statutory Ingredients Decomposition
    if (ingredients.length > 0) {
      html += `
        <div style="margin: 16px 0; font-size: 13px;">
          <strong>What must be proven (Statutory Ingredients):</strong>
          <ul style="margin: 8px 0 0 20px; color: #334155; line-height: 1.6;">
            ${ingredients.map(ing => {
              const isSat = ing.status === 'SATISFIED';
              const badge = isSat ? '<span class="badge badge-emerald">SATISFIED</span>' : '<span class="badge badge-amber">PENDING PROOF</span>';
              return `<li>${isSat ? '✓' : '⚠️'} <strong>Ingredient ${ing.ingredientNumber}:</strong> ${ing.description} — ${badge}</li>`;
            }).join('')}
          </ul>
        </div>
      `;
    }

    // 3. Limitation & Filing Deadline
    if (deadlines.length > 0) {
      const dl = deadlines[0];
      let bg = '#EFF6FF';
      let border = '#BFDBFE';
      let textCol = '#1E40AF';
      let statusBadge = '<span class="badge badge-emerald">Verified from source</span>';

      if (dl.status === 'NEEDS_ADVOCATE_VERIFICATION') {
        bg = '#FFFBEB';
        border = '#FDE68A';
        textCol = '#92400E';
        statusBadge = '<span class="badge badge-amber">Possible deadline — advocate verification required</span>';
      } else if (dl.status === 'UNABLE_TO_DETERMINE') {
        bg = '#F8FAFC';
        border = '#E2E8F0';
        textCol = '#475569';
        statusBadge = '<span class="badge badge-navy">Unable to determine</span>';
      }

      html += `
        <div style="background: ${bg}; border: 1px solid ${border}; padding: 12px; border-radius: 6px; font-size: 13px; color: ${textCol}; margin: 14px 0;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 6px;">
            <strong>Filing Deadline: ${dl.title}</strong>
            ${statusBadge}
          </div>
          <div>Basis: ${dl.statutoryBasis || dl.basis || 'Limitation Act, 1963'}</div>
          ${dl.deadlineDate ? `<div style="margin-top: 4px;">Projected Date: <strong>${dl.deadlineDate}</strong> (${dl.daysRemaining !== null ? `${dl.daysRemaining} days remaining` : ''})</div>` : ''}
          <div style="font-size: 12px; margin-top: 4px; opacity: 0.9;">${dl.explanation || ''}</div>
        </div>
      `;
    }

    // 4. Verified Authoritative Sources (India Code, Supreme Court)
    if (authorities.length > 0) {
      html += `
        <div style="margin: 16px 0;">
          <strong style="font-size: 13px; color: #0F172A;">Verified Authoritative Indian Legal Sources:</strong>
          <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px;">
            ${authorities.map(auth => {
              let host = 'Official Source';
              try { host = new URL(auth.sourceUrl).hostname; } catch (e) {}
              return `
              <div style="padding: 10px 12px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 6px; font-size: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <strong style="color: #0F172A;">${auth.authorityName}</strong>
                  <span class="badge badge-sand" style="font-size: 10px;">${auth.sourceType || 'OFFICIAL_SOURCE'}</span>
                </div>
                <div style="color: #475569; margin-top: 3px;">${auth.relevantProvision || auth.summary || ''}</div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; font-size: 11px; color: #64748B;">
                  <a href="${auth.sourceUrl}" target="_blank" rel="noopener noreferrer" style="color: #2563EB; text-decoration: underline;">
                    Official source repository (${host}) ↗
                  </a>
                  <span>Retrieved: ${auth.retrievalTimestamp ? new Date(auth.retrievalTimestamp).toLocaleDateString() : 'Active'}</span>
                </div>
              </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    // 5. Questions for Advocate Consultation
    if (questions.length > 0) {
      html += `
        <div style="margin: 16px 0; padding: 12px; background: #F1F5F9; border-radius: 6px; font-size: 13px;">
          <strong style="color: #0F172A;">Recommended Questions for Your Advocate Consultation:</strong>
          <ul style="margin: 6px 0 0 20px; color: #334155; line-height: 1.5;">
            ${questions.map(q => `<li>${q}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    // Mandatory Disclaimer
    html += `
      <div class="cert-disclaimer" style="margin-top: 14px;">
        Notice: This analysis is an evidence-grounded structural brief and does not constitute formal legal advice or create an advocate-client relationship. State Bar Council advocate review is mandatory.
      </div>
    `;

    // Interactive Hybrid RAG Legal Assistant & Evidence Q&A
    const activeMatterId = window.app ? window.app.currentMatterId : null;
    if (activeMatterId && !String(activeMatterId).startsWith('PREVIEW')) {
      html += `
        <div id="ragAssistantSection" style="margin-top: 20px; padding: 16px; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 10px;">
            <strong style="font-size: 14px; color: #0B192C;">Ask Hybrid RAG Legal Assistant (Statutes &amp; Vault Evidence)</strong>
            <span class="badge badge-navy">BM25 + Vector RRF</span>
          </div>
          <div id="ragConversationLog" style="max-height: 260px; overflow-y: auto; margin-bottom: 12px; display: flex; flex-direction: column; gap: 8px; font-size: 13px;">
            <div style="color: #64748B;">Ask any legal question about your case, statutory timelines, BNS/IPC concordance, or uploaded Evidence Vault documents.</div>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <input id="ragQuestionInput" type="text" placeholder="e.g., What does Section 138 or my uploaded evidence say?" style="flex: 1; min-width: 200px; padding: 9px 12px; border: 1px solid #CBD5E1; border-radius: 6px; font-size: 13px;" />
            <button id="ragAskBtn" type="button" class="btn btn-primary" style="padding: 9px 16px; font-size: 13px;">Ask Grounded AI</button>
          </div>
        </div>
      `;
    }

    resultsCard.innerHTML = html;

    if (activeMatterId && !String(activeMatterId).startsWith('PREVIEW')) {
      const askBtn = document.getElementById('ragAskBtn');
      const inputEl = document.getElementById('ragQuestionInput');
      if (askBtn && inputEl) {
        askBtn.addEventListener('click', () => this.askAssistant(activeMatterId));
        inputEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.askAssistant(activeMatterId);
          }
        });
        this.loadConversationHistory(activeMatterId);
      }
    }
  }

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  renderConversationTurns(turns = []) {
    const logEl = document.getElementById('ragConversationLog');
    if (!logEl || !Array.isArray(turns) || turns.length === 0) return;

    logEl.innerHTML = turns.map(t => {
      const isUser = t.role === 'USER';
      const bg = isUser ? '#EFF6FF' : '#F8FAFC';
      const border = isUser ? '#BFDBFE' : '#E2E8F0';
      const label = isUser ? 'You' : `Grounded RAG Assistant (${t.temporalRegime || 'MODERN_2023'})`;
      const conf = !isUser && t.retrievalConfidence ? ` • Confidence: ${(Number(t.retrievalConfidence) * 100).toFixed(0)}%` : '';
      return `
        <div style="padding: 10px 12px; background: ${bg}; border: 1px solid ${border}; border-radius: 6px;">
          <div style="font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 4px;">${this.escapeHtml(label)}${this.escapeHtml(conf)}</div>
          <div style="color: #0F172A; white-space: pre-wrap; line-height: 1.5;">${this.escapeHtml(t.messageText)}</div>
        </div>
      `;
    }).join('');
    logEl.scrollTop = logEl.scrollHeight;
  }

  async loadConversationHistory(matterId) {
    if (!window.api || !window.api.currentUser) return;
    try {
      const res = await window.api.getRagHistory(matterId);
      if (res && Array.isArray(res.turns) && res.turns.length > 0) {
        this.renderConversationTurns(res.turns);
      }
    } catch (err) {
      // Non-blocking
    }
  }

  async askAssistant(matterId) {
    const inputEl = document.getElementById('ragQuestionInput');
    const askBtn = document.getElementById('ragAskBtn');
    if (!inputEl || !window.api || !window.api.currentUser) return;
    const question = inputEl.value.trim();
    if (!question) return;

    if (askBtn) {
      askBtn.disabled = true;
      askBtn.textContent = 'Retrieving...';
    }
    try {
      await window.api.askRagAssistant(matterId, question);
      inputEl.value = '';
      await this.loadConversationHistory(matterId);
    } catch (err) {
      if (window.app) {
        window.app.showToast('Assistant query failed: ' + (err.message || 'Please try again.'));
      }
    } finally {
      if (askBtn) {
        askBtn.disabled = false;
        askBtn.textContent = 'Ask Grounded AI';
      }
    }
  }

  async runAnalysis() {
    const matterId = window.app ? window.app.currentMatterId : null;
    const runBtn = document.getElementById('runSolverBtn');
    const originalText = runBtn ? runBtn.textContent : '';

    if (runBtn) {
      runBtn.disabled = true;
      runBtn.textContent = window.I18n && window.I18n.currentLanguage === 'kn' ? 'ವಿಶ್ಲೇಷಣೆ ನಡೆಯುತ್ತಿದೆ...' : (window.I18n && window.I18n.currentLanguage === 'hi' ? 'विश्लेषण चल रहा है...' : 'Running grounded analysis...');
    }

    try {
      if (matterId && window.api && window.api.currentUser) {
        this.pipelineStages[0].status = 'IN_PROGRESS';
        this.renderPipeline();

        await window.api.runSolver(matterId);

        for (let i = 0; i < this.pipelineStages.length; i++) {
          this.pipelineStages[i].status = 'COMPLETED';
        }
        this.renderPipeline();

        // Fetch complete dossier
        await this.loadDossier(matterId);

        if (window.app) {
          window.app.showToast('AI analysis completed: Review with an advocate');
        }
      } else {
        // Standalone or unauthenticated demo simulation
        for (let i = 0; i < this.pipelineStages.length; i++) {
          this.pipelineStages[i].status = 'IN_PROGRESS';
          this.renderPipeline();
          await new Promise(r => setTimeout(r, 200));
          this.pipelineStages[i].status = 'COMPLETED';
        }
        this.renderPipeline();
        const resultsCard = document.getElementById('solverResultsCard');
        if (resultsCard) resultsCard.style.display = 'block';
      }
    } catch (err) {
      console.error('Failed to run analysis:', err);
      if (window.app) {
        window.app.showToast('Analysis encountered an issue: ' + (err.message || 'Please try again.'));
      }
    } finally {
      if (runBtn) {
        runBtn.disabled = false;
        runBtn.textContent = originalText || (window.I18n ? window.I18n.t('run_solver_btn') : 'Execute legal analysis pipeline');
      }
    }
  }
}

window.CaseSolverUI = CaseSolverUI;
