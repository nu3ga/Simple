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

const state = {
  status: 'offline',
  pairing: 'idle',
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

checkBtn.addEventListener('click', refreshStatus);
requestBtn.addEventListener('click', requestPairing);
approveBtn.addEventListener('click', approvePairing);

refreshStatus();
refreshPairingList();
refreshAudit();
