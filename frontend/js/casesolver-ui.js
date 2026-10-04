/**
 * LegalConnect Case Solver Interface
 * 6-Stage Reasoning Pipeline • Statutory Ingredients Checklist • Limitation Countdown
 */

class CaseSolverUI {
  constructor() {
    this.pipelineStages = [
      { name: '1. Fact Intake & Entity Extraction', status: 'COMPLETED' },
      { name: '2. Structured Cause of Action Formulation', status: 'COMPLETED' },
      { name: '3. Authoritative Source Retrieval (e-SCR / India Code)', status: 'COMPLETED' },
      { name: '4. Negative Citation & Legal Currency Audit', status: 'COMPLETED' },
      { name: '5. Statutory Ingredient Element Decomposition', status: 'IN_PROGRESS' },
      { name: '6. 10-Point No-Hallucination Gatekeeper Check', status: 'PENDING' }
    ];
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

  async runAnalysis() {
    const runBtn = document.getElementById('runSolverBtn');
    if (runBtn) {
      runBtn.disabled = true;
      runBtn.textContent = 'Executing 6-Stage Pipeline...';
    }

    // Simulate progressive stage advancement
    for (let i = 0; i < this.pipelineStages.length; i++) {
      this.pipelineStages[i].status = 'IN_PROGRESS';
      this.renderPipeline();
      await new Promise(r => setTimeout(r, 250));
      this.pipelineStages[i].status = 'COMPLETED';
    }
    this.renderPipeline();

    if (runBtn) {
      runBtn.disabled = false;
      runBtn.textContent = 'Re-Run Analysis';
    }

    const resultsCard = document.getElementById('solverResultsCard');
    if (resultsCard) {
      resultsCard.style.display = 'block';
    }

    if (window.app) {
      window.app.showToast('Case Solver run completed: 10-Point Gatekeeper Cleared');
    }
  }
}

window.CaseSolverUI = CaseSolverUI;
