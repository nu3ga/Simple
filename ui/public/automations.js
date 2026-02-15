const token = new URLSearchParams(window.location.search).get('token') || '';

function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(path, { ...options, headers });
}

function buildPlan(nl, scopesRaw = '') {
  const steps = nl
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean);
  const requestedScopes = scopesRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return { summary: nl || 'Automation plan', steps, requestedScopes };
}

async function loadList() {
  const list = document.getElementById('automationList');
  if (!list) return;
  const res = await api('/api/automations');
  const data = await res.json();
  list.innerHTML = '';
  (data.automations || []).forEach((auto) => {
    const card = document.createElement('div');
    card.className = 'approvalItem';
    card.innerHTML = `
      <strong>${auto.name}</strong>
      <div class="timelineMeta">${auto.trigger.kind} • ${auto.enabled ? 'enabled' : 'disabled'}</div>
      <div class="row"><a href="/automations/${auto.id}?token=${token}">Open</a></div>
    `;
    list.appendChild(card);
  });
  const btn = document.getElementById('newAutomation');
  if (btn) btn.onclick = () => (window.location.href = `/automations/new?token=${token}`);
}

async function loadNew() {
  const name = document.getElementById('autoName');
  if (!name) return;
  const triggerKind = document.getElementById('autoTriggerKind');
  const schedule = document.getElementById('triggerSchedule');
  const webhook = document.getElementById('triggerWebhook');
  const planEl = document.getElementById('autoPlan');
  const nl = document.getElementById('autoNL');
  const scopes = document.getElementById('autoScopes');
  triggerKind.addEventListener('change', () => {
    schedule.style.display = triggerKind.value === 'schedule' ? 'flex' : 'none';
    webhook.style.display = triggerKind.value === 'webhook' ? 'flex' : 'none';
  });
  document.getElementById('autoPreview').onclick = () => {
    const plan = buildPlan(nl.value.trim(), scopes.value);
    planEl.textContent = JSON.stringify(plan, null, 2);
  };
  document.getElementById('autoCreate').onclick = async () => {
    const trigger =
      triggerKind.value === 'schedule'
        ? { kind: 'schedule', cron: document.getElementById('autoCron').value, timezone: document.getElementById('autoTimezone').value }
        : {
            kind: 'webhook',
            path: document.getElementById('autoPath').value,
            secretRef: document.getElementById('autoSecret').value,
            rateLimit: document.getElementById('autoRate').value,
          };
    const plan = buildPlan(nl.value.trim(), scopes.value);
    const res = await api('/api/automations', {
      method: 'POST',
      body: JSON.stringify({
        name: name.value || 'Untitled automation',
        enabled: false,
        trigger,
        approvalPolicy: document.getElementById('autoPolicy').value,
        actionPlan: plan,
      }),
    });
    const data = await res.json();
    window.location.href = `/automations/${data.automation.id}?token=${token}`;
  };
}

async function loadDetail() {
  const title = document.getElementById('autoTitle');
  if (!title) return;
  const id = window.location.pathname.split('/')[2];
  const meta = document.getElementById('autoMeta');
  const enableBtn = document.getElementById('autoEnable');
  const runBtn = document.getElementById('autoRun');
  const dryRunBtn = document.getElementById('autoDryRun');
  const previewEl = document.getElementById('autoPreview');
  const runsEl = document.getElementById('autoRuns');

  const res = await api(`/api/automations/${id}`);
  const data = await res.json();
  const automation = data.automation;
  title.textContent = automation.name;
  meta.textContent = `${automation.trigger.kind} • ${automation.enabled ? 'enabled' : 'disabled'} • next: ${automation.nextRunAt || '—'}`;

  enableBtn.onclick = async () => {
    const updated = await api(`/api/automations/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled: !automation.enabled }),
    });
    const payload = await updated.json();
    meta.textContent = `${payload.automation.trigger.kind} • ${payload.automation.enabled ? 'enabled' : 'disabled'} • next: ${payload.automation.nextRunAt || '—'}`;
  };

  runBtn.onclick = async () => {
    await api(`/api/automations/${id}/run`, { method: 'POST' });
    await refreshRuns();
  };

  if (dryRunBtn) {
    dryRunBtn.onclick = async () => {
      const res = await api(`/api/automations/${id}/dry-run`, { method: 'POST' });
      const payload = await res.json();
      if (previewEl) {
        previewEl.innerHTML = payload.canvasId
          ? `Dry-run preview: <a href="/canvas/${payload.canvasId}?token=${token}">${payload.canvasId}</a>`
          : 'Dry-run completed (no preview generated)';
      }
      await refreshRuns();
    };
  }

  async function refreshRuns() {
    const runsRes = await api(`/api/automations/${id}/runs`);
    const runsData = await runsRes.json();
    runsEl.innerHTML = '';
    (runsData.runs || []).forEach((run) => {
      const card = document.createElement('div');
      card.className = 'approvalItem';
      card.innerHTML = `<strong>${run.status}</strong><div class="timelineMeta">${run.startedAt}</div><div>${run.summary || ''}</div>`;
      runsEl.appendChild(card);
    });
  }

  refreshRuns();
}

loadList();
loadNew();
loadDetail();
