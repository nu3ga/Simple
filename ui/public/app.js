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

const state = {
  status: 'offline',
  pairing: 'idle',
  scan: null,
  correlationId: null,
  grant: null,
  install: null,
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

async function refreshAudit() {
  try {
    const res = await api('/audit/recent');
    if (!res.ok) return;
    const data = await res.json();
    auditEl.textContent = JSON.stringify(data.events, null, 2);
  } catch {}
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

function renderPermissionPrompt(scan) {
  if (!scan) {
    permissionPromptEl.innerHTML = '';
    return;
  }
  const scopes = scan.manifest?.scopes || [];
  permissionPromptEl.innerHTML = `
    <h3>Review permissions</h3>
    <p>You’re in control: nothing runs until you approve.</p>
    <ul>
      ${scopes
        .map(
          (s) => `<li><strong>${s.scope}</strong> — ${s.rationale} <em>(${s.risk} risk)</em></li>`,
        )
        .join('')}
    </ul>
    <label>Expiry (optional ISO)</label>
    <input id="permissionExpiry" placeholder="2026-02-15T01:35:00Z" />
    <label><input type="checkbox" id="allowOnce" /> Allow once</label>
    <div class="row">
      <button id="grantAllow">Allow</button>
      <button id="grantAllowOnce">Allow once</button>
      <button id="grantDeny">Deny</button>
    </div>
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
  state.correlationId = data.correlationId;
  scanResultEl.textContent = JSON.stringify(data.scan, null, 2);
  renderRiskCard(data.scan);
  renderPermissionPrompt(data.scan);
  bindPermissionActions();
}

function bindPermissionActions() {
  const allowBtn = document.getElementById('grantAllow');
  const allowOnceBtn = document.getElementById('grantAllowOnce');
  const denyBtn = document.getElementById('grantDeny');
  if (!allowBtn || !allowOnceBtn || !denyBtn) return;

  allowBtn.onclick = () => decidePermission('allow');
  allowOnceBtn.onclick = () => decidePermission('allow_once');
  denyBtn.onclick = () => decidePermission('deny');
}

async function decidePermission(decision) {
  if (!state.scan) return;
  const expiry = document.getElementById('permissionExpiry')?.value || null;
  const allowOnce = document.getElementById('allowOnce')?.checked || false;
  const res = await api('/api/permissions/decide', {
    method: 'POST',
    body: JSON.stringify({
      subject: { kind: 'skill', skillId: state.scan.skillId, version: state.scan.version },
      decision,
      scopes: state.scan.manifest?.scopes || [],
      expiresAt: expiry || null,
      allowOnce,
      correlationId: state.correlationId,
      actorId: 'user:local',
    }),
  });
  const data = await res.json();
  state.grant = data.grant;
  state.correlationId = data.correlationId;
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

checkBtn.addEventListener('click', refreshStatus);
requestBtn.addEventListener('click', requestPairing);
approveBtn.addEventListener('click', approvePairing);
scanSkillBtn.addEventListener('click', scanSkill);
installSkillBtn.addEventListener('click', installSkill);
disableSkillBtn.addEventListener('click', disableSkill);
removeSkillBtn.addEventListener('click', removeSkill);

refreshStatus();
refreshPairingList();
refreshSkills();
refreshAudit();
