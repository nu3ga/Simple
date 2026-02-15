const tabPairing = document.getElementById('tabPairing');
const tabPermissions = document.getElementById('tabPermissions');
const tabOther = document.getElementById('tabOther');
const approvalsList = document.getElementById('approvalsList');
const approvalSearch = document.getElementById('approvalSearch');
const riskFilter = document.getElementById('riskFilter');

let activeTab = 'pairing';
let state = { pairing: [], permissions: [], failures: [] };
let token = new URLSearchParams(window.location.search).get('token') || '';

function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(path, { ...options, headers });
}

async function refreshApprovals() {
  const missionRes = await api('/api/mission-control');
  if (!missionRes.ok) return;
  const data = await missionRes.json();
  const approvalsRes = await api('/api/approvals');
  const approvalsData = approvalsRes.ok ? await approvalsRes.json() : { approvals: [] };
  state = {
    pairing: data.approvals?.pairing ?? [],
    permissions: data.approvals?.permissions ?? [],
    failures: data.failures ?? [],
    automations: approvalsData.approvals ?? [],
  };
  render();
}

function matchesSearch(text) {
  const q = approvalSearch.value.trim().toLowerCase();
  if (!q) return true;
  return text.toLowerCase().includes(q);
}

function matchesRisk(item) {
  const risk = riskFilter.value;
  if (!risk) return true;
  return (item.scopes || []).some((scope) => scope.risk === risk);
}

function render() {
  approvalsList.innerHTML = '';
  if (activeTab === 'pairing') {
    const items = state.pairing.filter((req) => matchesSearch(`${req.channel} ${req.sender}`));
    approvalsList.innerHTML = items.length ? '' : '<div class="status">No pairing requests</div>';
    items.forEach((req) => {
      const card = document.createElement('div');
      card.className = 'approvalItem';
      card.innerHTML = `
        <strong>Pairing request</strong>
        <div class="timelineMeta">${req.channel} • ${req.sender}</div>
        <div class="approvalActions">
          <button data-action="approve" data-channel="${req.channel}" data-code="${req.code}">Approve</button>
        </div>
      `;
      approvalsList.appendChild(card);
    });
    return;
  }

  if (activeTab === 'permissions') {
    const items = state.permissions.filter((req) => matchesSearch(`${req.action} ${req.subject?.kind || ''}`) && matchesRisk(req));
    approvalsList.innerHTML = items.length ? '' : '<div class="status">No permission requests</div>';
    items.forEach((req) => {
      const trace = req.correlationId
        ? `<div class="timelineMeta">Trace: ${req.correlationId} <a href="/?token=${token}&audit=${req.correlationId}">View audit</a></div>`
        : '';
      const card = document.createElement('div');
      card.className = 'approvalItem';
      card.innerHTML = `
        <strong>${req.action}</strong>
        <div class="timelineMeta">${req.subject?.kind || 'unknown'} • ${req.subject?.skillId || ''}</div>
        ${trace}
        <div class="timelineMeta">${req.rationale}</div>
        <div class="approvalActions">
          <button data-action="allow" data-id="${req.id}">Approve</button>
          <button data-action="allow_once" data-id="${req.id}">Allow once</button>
          <button data-action="deny" data-id="${req.id}">Deny</button>
          <button data-action="expiry" data-id="${req.id}" data-expiry="1h">1h</button>
          <button data-action="expiry" data-id="${req.id}" data-expiry="24h">24h</button>
        </div>
      `;
      approvalsList.appendChild(card);
    });
    return;
  }

  if (activeTab === 'other') {
    const failures = state.failures.filter((fail) => matchesSearch(`${fail.displayName} ${fail.lastError || ''}`));
    const automations = (state.automations || []).filter((req) => matchesSearch(req.subject?.automationId || ''));
    approvalsList.innerHTML = failures.length || automations.length ? '' : '<div class="status">No alerts</div>';

    automations.forEach((req) => {
      const card = document.createElement('div');
      card.className = 'approvalItem';
      card.innerHTML = `
        <strong>Automation approval</strong>
        <div class="timelineMeta">${req.subject?.automationId}</div>
        <div class="approvalActions">
          <button data-action="approve-automation" data-id="${req.id}">Approve</button>
          <button data-action="deny-automation" data-id="${req.id}">Deny</button>
        </div>
      `;
      approvalsList.appendChild(card);
    });

    failures.forEach((fail) => {
      const card = document.createElement('div');
      card.className = 'approvalItem';
      card.innerHTML = `
        <strong>Channel issue</strong>
        <div class="timelineMeta">${fail.displayName} • ${fail.lastError || fail.status}</div>
        <div class="approvalActions">
          <button data-action="retry" data-id="${fail.id}">Retry</button>
        </div>
      `;
      approvalsList.appendChild(card);
    });
  }
}

approvalsList.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const action = btn.dataset.action;
  if (activeTab === 'pairing' && action === 'approve') {
    await api('/pairing/approve', {
      method: 'POST',
      body: JSON.stringify({ channel: btn.dataset.channel, code: btn.dataset.code }),
    });
    refreshApprovals();
  }
  if (activeTab === 'permissions') {
    const req = state.permissions.find((item) => item.id === btn.dataset.id);
    if (!req) return;
    if (action === 'allow' || action === 'deny' || action === 'allow_once') {
      await api('/api/permissions/decide', {
        method: 'POST',
        body: JSON.stringify({
          subject: req.subject,
          decision: action === 'deny' ? 'deny' : action === 'allow_once' ? 'allow_once' : 'allow',
          scopes: req.scopes,
          requestId: req.id,
          actorId: 'user:local',
        }),
      });
    }
    if (action === 'expiry') {
      const hours = btn.dataset.expiry === '24h' ? 24 : 1;
      const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
      await api('/api/permissions/decide', {
        method: 'POST',
        body: JSON.stringify({
          subject: req.subject,
          decision: 'allow',
          scopes: req.scopes,
          requestId: req.id,
          expiresAt,
          actorId: 'user:local',
        }),
      });
    }
    refreshApprovals();
  }
  if (activeTab === 'other' && action === 'retry') {
    await api(`/api/channels/${btn.dataset.id}/retry`, { method: 'POST' });
    refreshApprovals();
  }
  if (activeTab === 'other' && (action === 'approve-automation' || action === 'deny-automation')) {
    await api(`/api/approvals/${btn.dataset.id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision: action === 'approve-automation' ? 'approved' : 'denied', actorId: 'user:local' }),
    });
    refreshApprovals();
  }
});

(function initToken() {
  const params = new URLSearchParams(window.location.search);
  const audit = params.get('audit');
  if (audit) {
    activeTab = 'permissions';
  }
})();

tabPairing.addEventListener('click', () => {
  activeTab = 'pairing';
  render();
});

tabPermissions.addEventListener('click', () => {
  activeTab = 'permissions';
  render();
});

tabOther.addEventListener('click', () => {
  activeTab = 'other';
  render();
});

approvalSearch.addEventListener('input', render);
riskFilter.addEventListener('change', render);

refreshApprovals();
