const statusEl = document.getElementById('status');
const pairingStateEl = document.getElementById('pairingState');
const tokenInput = document.getElementById('token');
const checkBtn = document.getElementById('check');
const requestBtn = document.getElementById('request');
const approveBtn = document.getElementById('approve');
const channelInput = document.getElementById('channel');
const senderInput = document.getElementById('sender');
const approveCodeInput = document.getElementById('approveCode');
const pairingListEl = document.getElementById('pairingList');
const auditEl = document.getElementById('audit');
const skillSourceType = document.getElementById('skillSourceType');
const skillSource = document.getElementById('skillSource');
const skillVersion = document.getElementById('skillVersion');
const scanSkillBtn = document.getElementById('scanSkill');
const scanResultEl = document.getElementById('scanResult');
const riskCardEl = document.getElementById('riskCard');
const permissionPromptEl = document.getElementById('permissionPrompt');
const sandboxSelect = document.getElementById('sandbox');
const installSkillBtn = document.getElementById('installSkill');
const disableSkillBtn = document.getElementById('disableSkill');
const removeSkillBtn = document.getElementById('removeSkill');
const skillsListEl = document.getElementById('skillsList');
const permissionsPanel = document.getElementById('permissionsPanel');
const tabRequests = document.getElementById('tabRequests');
const tabGrants = document.getElementById('tabGrants');
const tabDenied = document.getElementById('tabDenied');
const auditSearch = document.getElementById('auditSearch');
const auditTime = document.getElementById('auditTime');
const auditActor = document.getElementById('auditActor');
const auditAction = document.getElementById('auditAction');
const auditRisk = document.getElementById('auditRisk');
const auditExport = document.getElementById('auditExport');
const auditGroupTrace = document.getElementById('auditGroupTrace');
const auditList = document.getElementById('auditList');
const auditDrawer = document.getElementById('auditDrawer');
const channelGallery = document.getElementById('channelGallery');
const telegramToken = document.getElementById('telegramToken');
const telegramConnect = document.getElementById('telegramConnect');
const telegramDisconnect = document.getElementById('telegramDisconnect');
const telegramChatId = document.getElementById('telegramChatId');
const telegramPair = document.getElementById('telegramPair');
const telegramApproveCode = document.getElementById('telegramApproveCode');
const telegramApprove = document.getElementById('telegramApprove');
const telegramPairing = document.getElementById('telegramPairing');
const routeChannel = document.getElementById('routeChannel');
const routeChatId = document.getElementById('routeChatId');
const routeThreadId = document.getElementById('routeThreadId');
const routeAgent = document.getElementById('routeAgent');
const routeAdd = document.getElementById('routeAdd');
const routeList = document.getElementById('routeList');
const channelInbox = document.getElementById('channelInbox');
const homePinnedWidgets = document.getElementById('homePinnedWidgets');
const homePinnedEmpty = document.getElementById('homePinnedEmpty');
const systemStrip = document.getElementById('systemStrip');
const timeline = document.getElementById('timeline');
const approvalsPanel = document.getElementById('approvalsPanel');
const quickTask = document.getElementById('quickTask');
const quickAutomation = document.getElementById('quickAutomation');
const quickSkill = document.getElementById('quickSkill');
const quickChannel = document.getElementById('quickChannel');
const quickCanvas = document.getElementById('quickCanvas');

const state = {
  status: 'offline',
  pairing: 'idle',
  scan: null,
  request: null,
  correlationId: null,
  grant: null,
  install: null,
  permissions: null,
  audit: [],
  channels: [],
  routes: [],
  inbox: [],
  pinnedCanvas: [],
  mission: null,
};

function setStatus(text, cls) {
  statusEl.textContent = text;
  statusEl.className = 'status ' + (cls || '');
}

function setPairing(text, cls) {
  pairingStateEl.textContent = text;
  pairingStateEl.className = 'status ' + (cls || '');
}

async function api(path, options = {}) {
  const token = tokenInput.value.trim();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  return res;
}

async function refreshStatus() {
  try {
    const res = await api('/status');
    if (res.status === 401) {
      state.status = 'unauthorized';
      setStatus('Token mismatch / unauthorized', 'warn');
      return;
    }
    if (!res.ok) {
      state.status = 'error';
      setStatus('Gateway error', 'warn');
      return;
    }
    const data = await res.json();
    state.status = 'online';
    setStatus(`Online on ${data.gateway.host}:${data.gateway.port}`, 'ok');
  } catch {
    state.status = 'offline';
    setStatus('Gateway offline', 'error');
  }
}

async function refreshPairingList() {
  try {
    const res = await api('/pairing/list');
    if (res.status === 401) {
      setPairing('Unauthorized', 'warn');
      return;
    }
    const data = await res.json();
    pairingListEl.textContent = JSON.stringify(data.requests, null, 2);
    const pending = data.requests.find((r) => !r.approved && new Date(r.expiresAt).getTime() > Date.now());
    if (pending) {
      setPairing('Pairing pending', 'warn');
    } else {
      setPairing('No pending pairing', 'ok');
    }
  } catch {
    setPairing('Pairing unavailable', 'error');
  }
}

async function requestPairing() {
  const channel = channelInput.value.trim();
  const sender = senderInput.value.trim();
  if (!channel || !sender) {
    setPairing('Pairing failed: missing channel or sender', 'error');
    return;
  }
  try {
    const res = await api('/pairing/request', {
      method: 'POST',
      body: JSON.stringify({ channel, sender }),
    });
    if (res.status === 401) {
      setPairing('Token mismatch / unauthorized', 'warn');
      return;
    }
    if (!res.ok) {
      setPairing('Pairing failed', 'error');
      return;
    }
    const data = await res.json();
    setPairing(`Pairing pending (code ${data.request.code})`, 'warn');
    await refreshPairingList();
  } catch {
    setPairing('Pairing failed (offline)', 'error');
  }
}

async function refreshChannels() {
  try {
    const res = await api('/api/channels');
    if (!res.ok) return;
    const data = await res.json();
    state.channels = data.channels ?? [];
    renderChannelGallery(state.channels);
  } catch {}
}

async function refreshPinnedWidgets() {
  try {
    const res = await api('/api/canvas?pinned=true&limit=50');
    if (!res.ok) return;
    const data = await res.json();
    state.pinnedCanvas = data.docs ?? [];
    renderPinnedWidgets(state.pinnedCanvas);
  } catch {}
}

async function refreshMissionControl() {
  try {
    const res = await api('/api/mission-control');
    if (!res.ok) return;
    const data = await res.json();
    state.mission = data;
    renderSystemStrip(data.system);
    renderTimeline(data.recentEvents ?? []);
    renderApprovals(data.approvals, data.failures ?? []);
  } catch {}
}

function renderSystemStrip(system) {
  if (!systemStrip) return;
  if (!system) {
    systemStrip.innerHTML = '<div class="statusTile">System unavailable</div>';
    return;
  }
  const channelsLine = system.channelsConnected === 0 ? 'No channels connected' : `${system.channelsConnected}`;
  systemStrip.innerHTML = `
    <div class="statusTile"><strong>Gateway</strong><div>${system.gateway.status} • ${system.gateway.bind}:${system.gateway.port}</div></div>
    <div class="statusTile"><strong>Last event</strong><div>${system.lastEventAt || '—'}</div></div>
    <div class="statusTile"><strong>Channels connected</strong><div>${channelsLine}</div></div>
    <div class="statusTile"><strong>Pending approvals</strong><div>${system.pendingApprovals}</div></div>
  `;
}

function renderTimeline(events = []) {
  if (!timeline) return;
  if (!events.length) {
    timeline.innerHTML = '<div class="status">No recent activity yet</div>';
    return;
  }
  timeline.innerHTML = '';
  events.forEach((event) => {
    const item = document.createElement('div');
    item.className = 'timelineItem';
    const risk = event.meta?.riskLevel ? `<span class="chip ${event.meta.riskLevel}">Risk: ${event.meta.riskLevel}</span>` : '';
    item.innerHTML = `
      <div><strong>${event.action}</strong></div>
      <div class="timelineMeta">
        <span>${new Date(event.at).toLocaleTimeString()}</span>
        <span>${event.actor?.kind || 'system'}</span>
        <span>${event.target || '—'}</span>
        ${risk}
      </div>
    `;
    item.addEventListener('click', () => {
      auditSearch.value = event.correlationId || event.action;
      refreshAudit();
      document.getElementById('auditList')?.scrollIntoView({ behavior: 'smooth' });
    });
    timeline.appendChild(item);
  });
}

function renderApprovals(approvals, failures = []) {
  if (!approvalsPanel) return;
  const pairing = approvals?.pairing ?? [];
  const permissions = approvals?.permissions ?? [];
  let html = '';
  if (!pairing.length && !permissions.length && !failures.length) {
    approvalsPanel.innerHTML = '<div class="status">No approvals pending</div><div class="row"><a href="/approvals">View all approvals</a></div>';
    return;
  }

  pairing.forEach((req) => {
    html += `
      <div class="approvalItem">
        <strong>Pairing request</strong>
        <div class="timelineMeta">${req.channel} • ${req.sender}</div>
        <div class="approvalActions">
          <button data-action="approve-pair" data-channel="${req.channel}" data-code="${req.code}">Approve</button>
        </div>
      </div>
    `;
  });

  permissions.forEach((req) => {
    html += `
      <div class="approvalItem">
        <strong>Permission request</strong>
        <div class="timelineMeta">${req.action} • ${req.subject?.kind || 'unknown'}</div>
        <div class="approvalActions">
          <button data-action="approve-permission" data-id="${req.id}">Approve</button>
          <button data-action="deny-permission" data-id="${req.id}">Deny</button>
        </div>
      </div>
    `;
  });

  failures.forEach((fail) => {
    html += `
      <div class="approvalItem">
        <strong>Channel issue</strong>
        <div class="timelineMeta">${fail.displayName} • ${fail.lastError || fail.status}</div>
        <div class="approvalActions">
          <button data-action="retry-channel" data-id="${fail.id}">Retry</button>
        </div>
      </div>
    `;
  });

  html += `<div class="row"><a href="/approvals?token=${tokenInput?.value ?? ''}">View all approvals</a></div>`;

  approvalsPanel.innerHTML = html;

  approvalsPanel.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const action = btn.dataset.action;
      if (action === 'approve-pair') {
        await api('/pairing/approve', {
          method: 'POST',
          body: JSON.stringify({ channel: btn.dataset.channel, code: btn.dataset.code }),
        });
        showToast('Pairing approved');
        refreshPairingList();
        refreshMissionControl();
      }
      if (action === 'approve-permission' || action === 'deny-permission') {
        const req = permissions.find((item) => item.id === btn.dataset.id);
        if (!req) return;
        await api('/api/permissions/decide', {
          method: 'POST',
          body: JSON.stringify({
            subject: req.subject,
            decision: action === 'deny-permission' ? 'deny' : 'allow',
            scopes: req.scopes,
            requestId: req.id,
            actorId: 'user:local',
          }),
        });
        showToast(action === 'deny-permission' ? 'Permission denied' : 'Permission approved');
        refreshPermissions();
        refreshMissionControl();
      }
      if (action === 'retry-channel') {
        await api(`/api/channels/${btn.dataset.id}/retry`, { method: 'POST' });
        showToast('Retry started');
        refreshMissionControl();
        refreshChannels();
      }
    });
  });
}

function renderPinnedWidgets(docs = []) {
  if (!homePinnedWidgets || !homePinnedEmpty) return;
  if (!docs.length) {
    homePinnedWidgets.innerHTML = '';
    homePinnedEmpty.innerHTML = `
      <h3>Nothing pinned yet</h3>
      <p>Pin a canvas to keep it on your dashboard.</p>
      <button id="openCanvas">Open Canvas</button>
    `;
    const btn = document.getElementById('openCanvas');
    if (btn) btn.onclick = () => window.open('/canvas', '_blank');
    return;
  }
  homePinnedEmpty.innerHTML = '';
  homePinnedWidgets.innerHTML = '';
  docs.forEach((doc) => {
    const card = document.createElement('div');
    card.className = 'widgetCard';
    card.tabIndex = 0;
    const previewBlocks = [...(doc.blocks ?? [])]
      .sort((a, b) => (a.meta?.order ?? 0) - (b.meta?.order ?? 0))
      .slice(0, 3)
      .map((block) => ({
        ...block,
        meta: { ...(block.meta ?? {}), density: 'compact' },
      }));
    const more = Math.max((doc.blocks?.length || 0) - previewBlocks.length, 0);
    const updatedAt = new Date(doc.updatedAt);
    const live = Date.now() - updatedAt.getTime() < 2 * 60 * 1000;

    card.innerHTML = `
      <div class="widgetHeader">
        <div>
          <div><strong>${doc.title}</strong></div>
          <div class="widgetMeta">
            <span>${doc.source?.kind} • ${doc.source?.id}</span>
            <span>${doc.updatedAt}</span>
            ${live ? '<span class="widgetLive">Live</span>' : ''}
          </div>
        </div>
        <button class="widgetAction" title="Unpin" aria-label="Unpin">✕</button>
      </div>
      <div class="widgetPreview"></div>
      ${more ? `<div class="widgetMeta">+${more} more</div>` : ''}
      <div class="widgetHover">View full canvas</div>
    `;

    const preview = card.querySelector('.widgetPreview');
    previewBlocks.forEach((block) => {
      const line = document.createElement('div');
      line.className = 'widgetMeta';
      if (block.type === 'notice') {
        line.textContent = `${block.data.title}: ${block.data.body}`.slice(0, 120);
      } else if (block.type === 'checklist') {
        line.textContent = `Checklist (${block.data.items.length} items)`;
      } else if (block.type === 'table') {
        line.textContent = `Table (${block.data.rows.length} rows)`;
      } else if (block.type === 'form') {
        line.textContent = `Form (${block.data.fields.length} fields)`;
      } else if (block.type === 'diff') {
        line.textContent = `Diff (${block.data.before.length + block.data.after.length} chars)`;
      } else if (block.type === 'markdown') {
        line.textContent = block.data.text.slice(0, 120);
      }
      preview.appendChild(line);
    });

    card.addEventListener('click', () => {
      window.location.href = `/canvas/${doc.id}?token=${tokenInput?.value ?? ''}`;
    });

    const unpinBtn = card.querySelector('.widgetAction');
    unpinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showUnpinDialog(doc.id, doc.title);
    });

    homePinnedWidgets.appendChild(card);
  });
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'status';
  toast.style.position = 'fixed';
  toast.style.bottom = '16px';
  toast.style.right = '16px';
  toast.style.zIndex = '20';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2200);
}

function showUnpinDialog(canvasId, title) {
  const backdrop = document.createElement('div');
  backdrop.className = 'dialogBackdrop';
  backdrop.innerHTML = `
    <div class="dialogCard" role="dialog" aria-modal="true">
      <h3>Unpin from dashboard?</h3>
      <p>This removes it from Home. The canvas remains available in Canvas.</p>
      <div class="row">
        <button id="confirmUnpin">Unpin</button>
        <button id="cancelUnpin">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);
  const close = () => backdrop.remove();
  backdrop.querySelector('#cancelUnpin').onclick = close;
  backdrop.querySelector('#confirmUnpin').onclick = async () => {
    await api(`/api/canvas/${canvasId}/pin`, {
      method: 'POST',
      body: JSON.stringify({ pinned: false }),
    });
    close();
    await refreshPinnedWidgets();
  };
}

function renderChannelGallery(channels = []) {
  if (!channelGallery) return;
  if (!channels.length) {
    channelGallery.innerHTML = '<div>No channels configured</div>';
    return;
  }
  channelGallery.innerHTML = channels
    .map((ch) => {
      const showRetry = ch.status === 'error' || ch.lastError;
      return `
        <div class="channelCard" data-id="${ch.id}">
          <div><strong>${ch.displayName}</strong></div>
          <div class="channelMeta">
            <span class="pill">${ch.status}</span>
            <span>${ch.configSummary || 'No token'}</span>
          </div>
          <div class="channelMeta">
            <span>Last seen: ${ch.lastSeenAt || '—'}</span>
            <span>${ch.lastError ? `Error: ${ch.lastError}` : ''}</span>
          </div>
          ${showRetry ? '<button class="channelRetry">Retry</button>' : ''}
        </div>
      `;
    })
    .join('');
}

async function connectTelegram() {
  const token = telegramToken?.value.trim();
  const res = await api('/api/channels/telegram/connect', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
  if (!res.ok) return;
  await refreshChannels();
}

async function disconnectTelegram() {
  const res = await api('/api/channels/telegram/disconnect', { method: 'POST' });
  if (!res.ok) return;
  await refreshChannels();
}

async function requestTelegramPairing() {
  const chatId = telegramChatId?.value.trim();
  if (!chatId) return;
  const res = await api('/api/channels/telegram/pair', {
    method: 'POST',
    body: JSON.stringify({ chatId }),
  });
  if (!res.ok) return;
  const data = await res.json();
  if (telegramPairing) {
    telegramPairing.textContent = JSON.stringify(data.request, null, 2);
  }
}

async function approveTelegramPairing() {
  const code = telegramApproveCode?.value.trim();
  if (!code) return;
  const res = await api('/api/channels/telegram/approve', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
  if (!res.ok) return;
  const data = await res.json();
  if (telegramPairing) {
    telegramPairing.textContent = JSON.stringify(data.request, null, 2);
  }
}

async function refreshRoutes() {
  try {
    const res = await api('/api/routes');
    if (!res.ok) return;
    const data = await res.json();
    state.routes = data.routes ?? [];
    renderRoutes(state.routes);
  } catch {}
}

function renderRoutes(routes = []) {
  if (!routeList) return;
  routeList.innerHTML = routes
    .map(
      (route) => `
        <div class="routeItem" data-id="${route.id}">
          <div class="routeItemHeader">
            <strong>${route.channelId}</strong>
            <span class="pill">${route.enabled ? 'enabled' : 'disabled'}</span>
          </div>
          <div class="channelMeta">
            <span>Chat: ${route.chatId || 'any'}</span>
            <span>Thread: ${route.threadId || 'any'}</span>
            <span>Agent: ${route.targetAgentId}</span>
          </div>
          <div class="row">
            <button class="routeToggle">${route.enabled ? 'Disable' : 'Enable'}</button>
          </div>
        </div>
      `,
    )
    .join('');
  if (!routes.length) routeList.innerHTML = '<div>No routes yet</div>';
}

async function addRouteRule() {
  const channelId = routeChannel?.value;
  if (!channelId) return;
  const res = await api('/api/routes', {
    method: 'POST',
    body: JSON.stringify({
      channelId,
      chatId: routeChatId?.value.trim() || null,
      threadId: routeThreadId?.value.trim() || null,
      targetAgentId: routeAgent?.value || 'main',
      enabled: true,
    }),
  });
  if (!res.ok) return;
  routeChatId.value = '';
  routeThreadId.value = '';
  await refreshRoutes();
}

async function toggleRoute(id, enabled) {
  const res = await api(`/api/routes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) return;
  await refreshRoutes();
}

async function refreshInbox() {
  try {
    const res = await api('/api/channels/inbox');
    if (!res.ok) return;
    const data = await res.json();
    state.inbox = data.inbox ?? [];
    renderInbox(state.inbox);
  } catch {}
}

function renderInbox(items = []) {
  if (!channelInbox) return;
  channelInbox.innerHTML = items
    .map(
      (item) => `
        <div class="inboxItem">
          <div class="routeItemHeader">
            <strong>${item.channelId}</strong>
            <span class="pill">${item.status}</span>
          </div>
          <div class="channelMeta">
            <span>Chat: ${item.chatId}</span>
            <span>Thread: ${item.threadId || '—'}</span>
            <span>Agent: ${item.assignedAgentId || 'Unassigned'}</span>
          </div>
          <div>${item.preview}</div>
        </div>
      `,
    )
    .join('');
  if (!items.length) channelInbox.innerHTML = '<div>No inbox items</div>';
}

async function approvePairing() {
  const channel = channelInput.value.trim();
  const code = approveCodeInput.value.trim();
  try {
    const res = await api('/pairing/approve', {
      method: 'POST',
      body: JSON.stringify({ channel, code }),
    });
    if (res.status === 401) {
      setPairing('Token mismatch / unauthorized', 'warn');
      return;
    }
    if (res.status === 404) {
      setPairing('Pairing failed/expired', 'error');
      return;
    }
    const data = await res.json();
    setPairing(`Pairing approved for ${data.request.sender}`, 'ok');
    await refreshPairingList();
    await refreshAudit();
  } catch {
    setPairing('Pairing failed (offline)', 'error');
  }
}

function toRange(value) {
  const now = Date.now();
  if (value === '15m') return new Date(now - 15 * 60 * 1000).toISOString();
  if (value === '1h') return new Date(now - 60 * 60 * 1000).toISOString();
  if (value === '24h') return new Date(now - 24 * 60 * 60 * 1000).toISOString();
  if (value === '7d') return new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  return undefined;
}

async function fetchAudit() {
  const params = new URLSearchParams();
  const q = auditSearch.value.trim();
  if (q) params.set('q', q);
  const from = toRange(auditTime.value);
  if (from) params.set('from', from);
  if (auditActor.value) params.set('actorKind', auditActor.value);
  if (auditAction.value.trim()) params.set('actionPrefix', auditAction.value.trim());
  if (auditRisk.value) params.set('riskLevel', auditRisk.value);
  if (auditGroupTrace.checked) params.set('groupByTrace', 'true');
  const res = await api(`/api/audit?${params.toString()}`);
  if (!res.ok) return { events: [] };
  return res.json();
}

function renderAuditList(events) {
  if (!auditList) return;
  const rows = events
    .map((e) => {
      const traceLabel = e.correlationId ? `Trace • ${e.traceCount || 1} events (filtered)` : '';
      const summary = e.summary || '';
      const actionLabel = `${e.action} ${e.actor.kind} ${e.target || ''}`.trim();
      return `
        <div class="auditRow" data-id="${e.id}" data-trace="${e.correlationId || ''}" role="listitem" tabindex="0" aria-label="${actionLabel}">
          <div class="auditRowMain">
            <span>${new Date(e.at).toLocaleString()}</span>
            <span>${e.action}</span>
          </div>
          <div class="auditRowMeta">
            <span>${e.actor.kind}</span>
            <span>${e.target || '—'}</span>
            ${traceLabel ? `<span class="chip" title="Count reflects current filters and time range.">${traceLabel}</span>` : ''}
          </div>
          ${summary ? `<div class="auditRowSummary">${summary}</div>` : ''}
          <div class="auditRowActions">
            <button class="auditRowButton" type="button">View timeline</button>
          </div>
        </div>
      `;
    })
    .join('');
  auditList.innerHTML = rows || '<div>No events</div>';
}

function buildTraceItem(e) {
  const time = new Date(e.at).toLocaleTimeString();
  const summary = e.summary || e.action;
  return `
    <li class="timelineItem">
      <div class="timelineItemHeader">
        <span>${time}</span>
        <span>${e.action}</span>
      </div>
      <div class="timelineItemMeta">
        <span>${e.actor.kind}</span>
        <span>${e.target || '—'}</span>
      </div>
      <div>${summary}</div>
    </li>
  `;
}

function closeAuditDrawer() {
  if (!auditDrawer) return;
  auditDrawer.innerHTML = '';
  auditDrawer.dataset.open = 'false';
}

async function renderAuditDrawer(event) {
  if (!auditDrawer) return;
  if (!event) {
    closeAuditDrawer();
    return;
  }
  const traceRes = event.correlationId ? await api(`/api/audit/trace?correlationId=${event.correlationId}`) : null;
  const traceData = traceRes && traceRes.ok ? await traceRes.json() : { events: [] };
  const timeline = traceData.events.map(buildTraceItem).join('');
  const riskLevel = event.meta?.riskLevel;
  const sandbox = event.meta?.sandbox;
  const riskChip = riskLevel ? `<span class="chip ${riskLevel === 'high' ? 'high' : riskLevel === 'medium' ? 'medium' : ''}">Risk: ${riskLevel}</span>` : '';
  const sandboxChip = sandbox ? `<span class="chip sandbox">Sandbox: ${sandbox}</span>` : '';
  auditDrawer.innerHTML = `
    <div class="drawerHeader">
      <h3>Audit detail</h3>
      <div class="drawerActions">
        <button id="auditBackTop" type="button">Back to top</button>
        <button id="auditClose" type="button" aria-label="Close audit detail">Close</button>
      </div>
    </div>
    <section>
      <div class="sectionTitle">Summary</div>
      <div class="row">
        ${riskChip}
        ${sandboxChip}
      </div>
      <div>${event.summary || ''}</div>
    </section>
    <section>
      <div class="sectionTitle">Event details</div>
      <div class="detailGrid">
        <div><strong>Action</strong><div>${event.action}</div></div>
        <div><strong>Actor</strong><div>${event.actor.kind} (${event.actor.id})</div></div>
        <div><strong>Target</strong><div>${event.target || '—'}</div></div>
        <div><strong>Trace ID</strong><div>${event.correlationId || '—'} ${event.correlationId ? '<button id="copyTrace" type="button">Copy</button>' : ''}</div></div>
      </div>
    </section>
    <section>
      <div class="sectionTitle">Trace timeline</div>
      <ul class="timeline">${timeline || '<li class="timelineItem">No trace events</li>'}</ul>
    </section>
    <section>
      <div class="sectionTitle">Meta</div>
      <pre>${JSON.stringify(event.meta || {}, null, 2)}</pre>
    </section>
  `;
  auditDrawer.dataset.open = 'true';
  auditDrawer.focus();

  const copyBtn = document.getElementById('copyTrace');
  const liveRegion = document.getElementById('auditLive');
  if (copyBtn && event.correlationId) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard?.writeText(event.correlationId);
        if (liveRegion) liveRegion.textContent = 'Trace ID copied to clipboard.';
      } catch {
        if (liveRegion) liveRegion.textContent = 'Unable to copy Trace ID.';
      }
      if (liveRegion) {
        setTimeout(() => {
          liveRegion.textContent = '';
        }, 1200);
      }
    });
  }

  const backTop = document.getElementById('auditBackTop');
  if (backTop) {
    backTop.addEventListener('click', () => {
      auditDrawer.scrollTop = 0;
      auditDrawer.focus();
    });
  }

  const closeBtn = document.getElementById('auditClose');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeAuditDrawer);
  }
}

async function refreshAudit() {
  try {
    const data = await fetchAudit();
    state.audit = data.events;
    renderAuditList(data.events);
  } catch {}
}

function resolveEffectivePolicyPreview(selectedScopes = []) {
  const policies = state.permissions?.policies || [];
  const pickPolicy = (kind) =>
    policies.find((p) => p.subject.kind === kind && (p.scopes || []).some((s) => selectedScopes.includes(s.scope)));

  const workspace = pickPolicy('workspace');
  const agent = pickPolicy('agent');
  const skill = pickPolicy('skill');

  const result = workspace?.decision || agent?.decision || skill?.decision || 'none';
  const reason = workspace
    ? workspace.decision === 'deny'
      ? 'Blocked by workspace policy.'
      : 'Allowed by workspace policy.'
    : agent
      ? agent.decision === 'deny'
        ? 'Blocked by agent policy.'
        : 'Allowed by agent policy.'
      : skill
        ? skill.decision === 'deny'
          ? 'Blocked by skill policy.'
          : 'Allowed by skill policy.'
        : 'No explicit policy found — using safe default.';
  return {
    result,
    reason,
    workspace: workspace?.decision || 'Not set',
    agent: agent?.decision || 'Not set',
    skill: skill?.decision || 'Not set',
  };
}

function renderRiskCard(scan) {
  if (!scan) {
    riskCardEl.innerHTML = '';
    return;
  }
  const signatureStatus = scan.signatureStatus || 'none';
  const riskLevel = scan.scan?.risk?.level || 'low';
  const signals = scan.scan?.risk?.signals || [];

  const signatureBlock =
    signatureStatus === 'none'
      ? `
        <h3>Publisher signature</h3>
        <strong>Unsigned</strong>
        <p>This skill is not cryptographically signed by a verified publisher. That doesn’t mean it’s unsafe — it means provenance can’t be confirmed.</p>
        <p>Prefer installing only if you trust the source or you’ve reviewed the code.</p>
        <button id="readCode">Read code</button>
        <small>How verification works</small>
      `
      : `
        <h3>Publisher signature</h3>
        <strong>Invalid signature</strong>
        <p>The signature doesn’t match the contents we scanned. This can indicate tampering or a packaging error.</p>
        <p>We recommend <strong>not installing</strong> unless you can verify the source.</p>
        <button id="viewScan">View scan details</button>
        <small>Troubleshoot signatures</small>
      `;

  const capabilityBlocks = [
    signals.includes('network')
      ? `<div><strong>Network access detected</strong><p>This skill appears to make outbound network requests. If allowed, it could send data outside your machine.</p><em>Install with Strict sandbox unless you explicitly need connectivity.</em></div>`
      : '',
    signals.includes('filesystem')
      ? `<div><strong>File access detected</strong><p>This skill may read or write files. Limit access to the smallest folder needed.</p><em>Use scoped folder access and set an expiry if this is a one-time task.</em></div>`
      : '',
    signals.includes('shell')
      ? `<div><strong>Command execution requested</strong><p>This skill asks to run commands on your system. This is high-impact and should be granted only if you fully trust the skill.</p><em>If you didn’t expect this, don’t install.</em></div>`
      : '',
  ].join('');

  const riskText =
    riskLevel === 'high'
      ? 'High-impact capabilities detected. Install only if you trust the source and can restrict access.'
      : riskLevel === 'medium'
        ? 'Some elevated capabilities were detected. Review code and limit permissions.'
        : 'Low risk signals. Still review permissions and source.';

  riskCardEl.innerHTML = `
    <h3>Security check</h3>
    <p>We ran a local static scan. This doesn’t execute code.</p>
    ${signatureBlock}
    <h4>Detected capabilities</h4>
    <p>Based on static analysis of the manifest and code patterns.</p>
    ${capabilityBlocks || '<p>No elevated capabilities detected.</p>'}
    <h4>Overall risk (heuristic)</h4>
    <p>${riskText}</p>
    <small>Heuristic rating — not a guarantee of safety.</small>
    <h4>Recommended sandbox</h4>
    <p><strong>Strict (recommended)</strong>: No network. Restricted file access. No shell. Safest default for first run.</p>
    <p><strong>Standard</strong>: Limited file access. Network opt-in. No shell. For trusted skills that need basic I/O.</p>
    <p><strong>Developer</strong>: Broader access, with loud warnings and detailed logs. For development/testing only.</p>
  `;
}

function renderPermissionPrompt(scan, request) {
  if (!scan) {
    permissionPromptEl.innerHTML = '';
    return;
  }
  const scopes = scan.manifest?.scopes || [];
  const scopeRows = scopes
    .map(
      (s) => `
        <label>
          <input type="checkbox" class="scopeToggle" data-scope="${s.scope}" data-risk="${s.risk}" ${s.risk === 'high' ? '' : 'checked'} />
          <strong>${s.scope}</strong> <em>${s.risk === 'high' ? 'High impact' : s.risk}</em>
          <div><small>Requested for: ${s.rationale}</small></div>
        </label>
      `,
    )
    .join('');

  const selectedScopes = scopes.map((s) => s.scope);
  const effective = resolveEffectivePolicyPreview(selectedScopes);
  permissionPromptEl.innerHTML = `
    <h3>Permission request</h3>
    <p>Review what this action needs. Nothing runs until you approve.</p>
    <div><strong>Requested by:</strong> ${scan.manifest?.name} ${scan.version}</div>
    <div><small>Hash: ${scan.contentHash} • Trace: ${state.correlationId}</small></div>
    <details>
      <summary>Why this is needed</summary>
      <p>${request?.rationale || 'Requested for install'}</p>
      <small>Action: ${request?.action || 'Install skill'}</small>
    </details>
    <h4>Scopes</h4>
    ${scopeRows}
    <div id="highImpactConfirm"></div>
    <div id="effectivePolicy">
      <h4>Effective access</h4>
      <div id="effectiveResult" class="status">${effective.result === 'none' ? 'Denied' : 'Allowed'}</div>
      <div id="effectiveSubline"><small>No expiry — revoke anytime</small></div>
      <div id="effectiveReason"><small>${effective.reason}</small></div>
      <div><small>Workspace policy: ${effective.workspace} • Agent policy: ${effective.agent} • Skill policy: ${effective.skill}</small></div>
      <div><small><a href="#" id="viewAudit">View in Audit</a></small></div>
      <small>Resolved using precedence: Workspace → Agent → Skill.</small>
    </div>
    <h4>Access duration</h4>
    <label>Expiry (optional ISO)</label>
    <input id="permissionExpiry" placeholder="2026-02-15T01:35:00Z" />
    <label><input type="checkbox" id="allowOnce" /> Allow once</label>
    <div class="row">
      <button id="grantAllow">Allow</button>
      <button id="grantAllowOnce">Allow once</button>
      <button id="grantDeny">Deny</button>
    </div>
    <small>Your decision is recorded in the Audit log.</small>
  `;
}

async function scanSkill() {
  const sourceType = skillSourceType.value;
  const sourceRef = skillSource.value.trim();
  const version = skillVersion.value.trim() || '0.0.0';
  const res = await api('/api/skills/scan', {
    method: 'POST',
    body: JSON.stringify({ sourceType, sourceRef, version, correlationId: state.correlationId }),
  });
  const data = await res.json();
  if (!res.ok) {
    scanResultEl.textContent = JSON.stringify(data, null, 2);
    return;
  }
  state.scan = data.scan;
  state.request = data.request;
  state.correlationId = data.correlationId;
  scanResultEl.textContent = JSON.stringify(data.scan, null, 2);
  renderRiskCard(data.scan);
  renderPermissionPrompt(data.scan, data.request);
  bindPermissionActions();
  await refreshPermissions();
  const viewAudit = document.getElementById('viewAudit');
  if (viewAudit) {
    viewAudit.addEventListener('click', (e) => {
      e.preventDefault();
      auditSearch.value = state.correlationId || '';
      refreshAudit();
    });
  }
}

function bindPermissionActions() {
  const allowBtn = document.getElementById('grantAllow');
  const allowOnceBtn = document.getElementById('grantAllowOnce');
  const denyBtn = document.getElementById('grantDeny');
  const scopeToggles = Array.from(document.querySelectorAll('.scopeToggle'));
  const expiryInput = document.getElementById('permissionExpiry');
  const allowOnceInput = document.getElementById('allowOnce');
  if (!allowBtn || !allowOnceBtn || !denyBtn) return;

  function updateEffectiveAccess() {
    const selected = scopeToggles.filter((el) => el.checked).map((el) => el.dataset.scope);
    const effective = resolveEffectivePolicyPreview(selected);
    const effectiveResult = document.getElementById('effectiveResult');
    const effectiveSubline = document.getElementById('effectiveSubline');
    const effectiveReason = document.getElementById('effectiveReason');
    const allowOnceSelected = allowOnceInput?.checked ?? false;
    const expiry = expiryInput?.value || null;

    let result = 'Allowed';
    let reason = effective.reason;
    if (selected.length === 0) {
      result = 'Denied';
      reason = 'No explicit policy found — using safe default.';
    } else if (effective.result === 'deny') {
      result = 'Denied';
    } else if (effective.result === 'allow_once' || allowOnceSelected) {
      result = 'Allowed once';
    }

    if (effectiveResult) effectiveResult.textContent = result;
    if (effectiveReason) effectiveReason.textContent = reason;
    if (effectiveSubline) {
      if (result === 'Allowed once') {
        effectiveSubline.textContent = '1 use remaining';
      } else if (result === 'Allowed' && expiry) {
        effectiveSubline.textContent = `Expires ${expiry}`;
      } else if (result === 'Allowed') {
        effectiveSubline.textContent = 'No expiry — revoke anytime';
      } else {
        effectiveSubline.textContent = 'No expiry — revoke anytime';
      }
    }
  }

  function updateHighImpactConfirm() {
    const highSelected = scopeToggles.some((el) => el.checked && el.dataset.risk === 'high');
    const container = document.getElementById('highImpactConfirm');
    if (!container) return;
    if (highSelected) {
      container.innerHTML = `
        <label><input type="checkbox" id="highConfirm" /> I understand this grants high-impact access</label>
      `;
    } else {
      container.innerHTML = '';
    }
    updateEffectiveAccess();
  }

  function canProceed() {
    const highConfirm = document.getElementById('highConfirm');
    if (highConfirm && !highConfirm.checked) return false;
    return true;
  }

  scopeToggles.forEach((toggle) => {
    toggle.addEventListener('change', updateHighImpactConfirm);
  });
  expiryInput?.addEventListener('input', updateEffectiveAccess);
  allowOnceInput?.addEventListener('change', updateEffectiveAccess);
  updateHighImpactConfirm();

  allowBtn.onclick = () => {
    if (!canProceed()) return;
    decidePermission('allow');
  };
  allowOnceBtn.onclick = () => {
    if (!canProceed()) return;
    decidePermission('allow_once');
  };
  denyBtn.onclick = () => decidePermission('deny');
}

async function decidePermission(decision) {
  if (!state.scan) return;
  const expiry = document.getElementById('permissionExpiry')?.value || null;
  const allowOnce = document.getElementById('allowOnce')?.checked || false;
  const selected = Array.from(document.querySelectorAll('.scopeToggle'))
    .filter((el) => el.checked)
    .map((el) => el.dataset.scope);
  const scopes = (state.scan.manifest?.scopes || []).filter((s) => selected.includes(s.scope));

  const res = await api('/api/permissions/decide', {
    method: 'POST',
    body: JSON.stringify({
      subject: { kind: 'skill', skillId: state.scan.skillId, version: state.scan.version },
      decision,
      scopes,
      expiresAt: expiry || null,
      allowOnce,
      correlationId: state.correlationId,
      actorId: 'user:local',
      requestId: state.request?.id,
    }),
  });
  const data = await res.json();
  state.grant = data.grant;
  state.correlationId = data.correlationId;
  await refreshPermissions();
}

async function installSkill() {
  if (!state.scan || !state.grant) return;
  const sandbox = sandboxSelect.value;
  const res = await api('/api/skills/install', {
    method: 'POST',
    body: JSON.stringify({
      skillId: state.scan.skillId,
      version: state.scan.version,
      sourceType: 'local',
      sourceRef: skillSource.value.trim(),
      permissionGrantId: state.grant.id,
      sandbox,
      correlationId: state.correlationId,
      actorId: 'user:local',
    }),
  });
  const data = await res.json();
  if (res.ok) {
    state.install = data.install;
    state.correlationId = data.correlationId;
    await refreshSkills();
    await refreshAudit();
  }
}

async function disableSkill() {
  if (!state.install) return;
  const res = await api(`/api/skills/${state.install.id}/disable`, {
    method: 'POST',
    body: JSON.stringify({ correlationId: state.correlationId, actorId: 'user:local' }),
  });
  const data = await res.json();
  if (res.ok) {
    state.install = data.install;
    await refreshSkills();
    await refreshAudit();
  }
}

async function removeSkill() {
  if (!state.install) return;
  const res = await api(`/api/skills/${state.install.id}`, {
    method: 'DELETE',
    body: JSON.stringify({ correlationId: state.correlationId, actorId: 'user:local' }),
  });
  const data = await res.json();
  if (res.ok) {
    state.install = data.install;
    await refreshSkills();
    await refreshAudit();
  }
}

async function refreshSkills() {
  try {
    const res = await api('/api/skills');
    if (!res.ok) return;
    const data = await res.json();
    skillsListEl.textContent = JSON.stringify(data, null, 2);
  } catch {}
}

function renderPermissionsTab(tab, data) {
  if (!permissionsPanel) return;
  if (tab === 'requests') {
    const rows = data.requests
      .filter((r) => r.status === 'pending')
      .map(
        (r) => `<li>${r.subject.kind}: ${r.action} (${r.id})
          <details><summary>Why this is needed</summary>${r.rationale} • ${r.action}</details>
        </li>`,
      )
      .join('');
    permissionsPanel.innerHTML = `<ul>${rows || '<li>No pending requests</li>'}</ul>`;
  }
  if (tab === 'grants') {
    const rows = data.grants
      .map((g) => `<li>${g.subject.kind}: ${g.decision} (${g.id})</li>`)
      .join('');
    permissionsPanel.innerHTML = `<ul>${rows || '<li>No grants</li>'}</ul>`;
  }
  if (tab === 'denied') {
    const rows = data.requests
      .filter((r) => r.status === 'denied')
      .map((r) => `<li>${r.subject.kind}: denied (${r.id})</li>`)
      .join('');
    permissionsPanel.innerHTML = `<ul>${rows || '<li>No denied requests</li>'}</ul>`;
  }
}

async function refreshPermissions(tab = 'requests') {
  try {
    const res = await api('/api/permissions');
    if (!res.ok) return;
    const data = await res.json();
    state.permissions = data;
    renderPermissionsTab(tab, data);
  } catch {}
}

checkBtn.addEventListener('click', refreshStatus);
requestBtn.addEventListener('click', requestPairing);
approveBtn.addEventListener('click', approvePairing);
scanSkillBtn.addEventListener('click', scanSkill);
installSkillBtn.addEventListener('click', installSkill);
disableSkillBtn.addEventListener('click', disableSkill);
removeSkillBtn.addEventListener('click', removeSkill);

telegramConnect?.addEventListener('click', connectTelegram);
telegramDisconnect?.addEventListener('click', disconnectTelegram);
telegramPair?.addEventListener('click', requestTelegramPairing);
telegramApprove?.addEventListener('click', approveTelegramPairing);
routeAdd?.addEventListener('click', addRouteRule);

quickTask?.addEventListener('click', () => alert('New Task is a placeholder in v1.'));
quickAutomation?.addEventListener('click', () => alert('New Automation is a placeholder in v1.'));
quickSkill?.addEventListener('click', () => document.getElementById('skillSource')?.scrollIntoView({ behavior: 'smooth' }));
quickChannel?.addEventListener('click', () => document.getElementById('channelGallery')?.scrollIntoView({ behavior: 'smooth' }));
quickCanvas?.addEventListener('click', () => window.open('/canvas', '_blank'));

routeList?.addEventListener('click', (e) => {
  const card = e.target.closest('.routeItem');
  if (!card) return;
  if (!e.target.classList.contains('routeToggle')) return;
  const id = card.dataset.id;
  const route = state.routes.find((r) => r.id === id);
  if (!route) return;
  toggleRoute(id, !route.enabled);
});

channelGallery?.addEventListener('click', async (e) => {
  const btn = e.target.closest('.channelRetry');
  if (!btn) return;
  const card = e.target.closest('.channelCard');
  if (!card) return;
  btn.disabled = true;
  btn.textContent = 'Retrying...';
  const res = await api(`/api/channels/${card.dataset.id}/retry`, { method: 'POST' });
  if (res.ok) {
    const data = await res.json();
    const status = data.channel?.status;
    showToast(status === 'connected' ? 'Connection restored' : 'Retry started');
  } else {
    showToast('Retry failed');
  }
  await refreshChannels();
});

tabRequests.addEventListener('click', () => refreshPermissions('requests'));
tabGrants.addEventListener('click', () => refreshPermissions('grants'));
tabDenied.addEventListener('click', () => refreshPermissions('denied'));
auditSearch.addEventListener('input', refreshAudit);
const auditParam = new URLSearchParams(window.location.search).get('audit');
if (auditParam) {
  auditSearch.value = auditParam;
  refreshAudit();
}
auditTime.addEventListener('change', refreshAudit);
auditActor.addEventListener('change', refreshAudit);
auditAction.addEventListener('input', refreshAudit);
auditRisk.addEventListener('change', refreshAudit);
auditGroupTrace.addEventListener('change', refreshAudit);
auditExport.addEventListener('click', async () => {
  const data = await fetchAudit();
  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
  const blob = new Blob([JSON.stringify(data.events, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `audit_${stamp}_filtered.json`;
  a.click();
  URL.revokeObjectURL(url);
});

function openAuditFromRow(btn) {
  const id = btn.dataset.id;
  const event = state.audit.find((ev) => ev.id === id);
  if (!event) return;
  renderAuditDrawer(event);
}

auditList.addEventListener('click', (e) => {
  const row = e.target.closest('.auditRow');
  if (!row) return;
  openAuditFromRow(row);
});

auditList.addEventListener('keydown', (e) => {
  const active = document.activeElement;
  if (!active || !active.classList?.contains('auditRow')) return;
  const rows = Array.from(auditList.querySelectorAll('.auditRow'));
  const index = rows.indexOf(active);
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    rows[Math.min(index + 1, rows.length - 1)]?.focus();
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    rows[Math.max(index - 1, 0)]?.focus();
  }
  if (e.key === 'Home') {
    e.preventDefault();
    rows[0]?.focus();
  }
  if (e.key === 'End') {
    e.preventDefault();
    rows[rows.length - 1]?.focus();
  }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    openAuditFromRow(active);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && auditDrawer?.dataset.open === 'true') {
    e.preventDefault();
    closeAuditDrawer();
  }
});

const urlToken = new URLSearchParams(window.location.search).get('token');
if (urlToken && tokenInput) tokenInput.value = urlToken;

refreshStatus();
refreshPairingList();
refreshSkills();
refreshPermissions();
refreshChannels();
refreshRoutes();
refreshInbox();
refreshPinnedWidgets();
refreshMissionControl();
refreshAudit();
