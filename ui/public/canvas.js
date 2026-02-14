const tokenInput = document.getElementById('token');
const canvasPinned = document.getElementById('canvasPinned');
const canvasRecent = document.getElementById('canvasRecent');
const canvasRenderer = document.getElementById('canvasRenderer');
const canvasTitle = document.getElementById('canvasTitle');
const canvasMeta = document.getElementById('canvasMeta');
const canvasPin = document.getElementById('canvasPin');
const canvasExport = document.getElementById('canvasExport');
const canvasShare = document.getElementById('canvasShare');
const canvasEmpty = document.getElementById('canvasEmpty');
const canvasSample = document.getElementById('canvasSample');

const state = {
  token: '',
  docs: [],
  activeId: null,
};

function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  return fetch(path, { ...options, headers });
}

function pickActive(docId) {
  state.activeId = docId;
  renderSidebar();
  renderActive();
  focusFirstBlock();
}

function focusFirstBlock() {
  const first = document.querySelector('.canvasCard');
  if (first) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderSidebar() {
  const pinned = state.docs.filter((doc) => doc.pinned);
  const recent = state.docs.filter((doc) => !doc.pinned).slice(0, 10);

  canvasPinned.innerHTML = pinned.length ? '' : '<div class="sidebarItem">No pinned canvases</div>';
  pinned.forEach((doc) => {
    const el = document.createElement('div');
    el.className = `sidebarItem ${doc.id === state.activeId ? 'active' : ''}`;
    el.innerHTML = `<div class="sidebarItemTitle">${doc.title}</div><div class="sidebarItemMeta">${doc.updatedAt}</div>`;
    el.onclick = () => pickActive(doc.id);
    canvasPinned.appendChild(el);
  });

  canvasRecent.innerHTML = recent.length ? '' : '<div class="sidebarItem">No recent canvases</div>';
  recent.forEach((doc) => {
    const el = document.createElement('div');
    el.className = `sidebarItem ${doc.id === state.activeId ? 'active' : ''}`;
    el.innerHTML = `<div class="sidebarItemTitle">${doc.title}</div><div class="sidebarItemMeta">${doc.updatedAt}</div>`;
    el.onclick = () => pickActive(doc.id);
    canvasRecent.appendChild(el);
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderMarkdown(text) {
  return escapeHtml(text).replace(/\n/g, '<br>');
}

function renderBlock(block) {
  const card = document.createElement('div');
  card.className = `canvasCard ${block.meta?.density === 'compact' ? 'compact' : ''}`;
  if (block.type === 'notice') card.classList.add('notice', block.data.variant || 'info');
  if (block.meta?.title) {
    const title = document.createElement('div');
    title.className = 'canvasCardTitle';
    title.textContent = block.meta.title;
    card.appendChild(title);
  }

  if (block.type === 'markdown') {
    const body = document.createElement('div');
    body.innerHTML = renderMarkdown(block.data.text || '');
    card.appendChild(body);
  }

  if (block.type === 'checklist') {
    const list = document.createElement('div');
    list.className = 'canvasChecklist';
    block.data.items.forEach((item) => {
      const row = document.createElement('label');
      row.innerHTML = `<input type="checkbox" disabled ${item.checked ? 'checked' : ''} /> ${escapeHtml(item.text)}`;
      list.appendChild(row);
    });
    card.appendChild(list);
  }

  if (block.type === 'table') {
    const table = document.createElement('table');
    table.className = 'canvasTable';
    const head = document.createElement('thead');
    head.innerHTML = `<tr>${block.data.columns.map((col) => `<th>${escapeHtml(col.label)}</th>`).join('')}</tr>`;
    const body = document.createElement('tbody');
    body.innerHTML = block.data.rows
      .map((row) => `<tr>${block.data.columns.map((col) => `<td>${escapeHtml(String(row[col.key] ?? ''))}</td>`).join('')}</tr>`)
      .join('');
    table.appendChild(head);
    table.appendChild(body);
    card.appendChild(table);
  }

  if (block.type === 'form') {
    const form = document.createElement('div');
    form.className = 'canvasChecklist';
    block.data.fields.forEach((field) => {
      const wrap = document.createElement('div');
      wrap.innerHTML = `<div class="canvasRowMeta">${escapeHtml(field.label)}</div>`;
      if (field.kind === 'textarea') {
        wrap.innerHTML += `<textarea disabled rows="3">${escapeHtml(field.value || '')}</textarea>`;
      } else if (field.kind === 'select') {
        wrap.innerHTML += `<select disabled>${(field.options || []).map((opt) => `<option ${opt === field.value ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}</select>`;
      } else {
        wrap.innerHTML += `<input disabled value="${escapeHtml(field.value || '')}" />`;
      }
      form.appendChild(wrap);
    });
    card.appendChild(form);
  }

  if (block.type === 'diff') {
    const pre = document.createElement('pre');
    pre.textContent = `${block.data.before}\n---\n${block.data.after}`;
    card.appendChild(pre);
  }

  if (block.type === 'notice') {
    const text = document.createElement('div');
    text.innerHTML = `<strong>${escapeHtml(block.data.title)}</strong><div>${escapeHtml(block.data.body)}</div>`;
    card.appendChild(text);
  }

  if (block.meta?.actions?.length) {
    const actions = document.createElement('div');
    actions.className = 'canvasCardActions';
    block.meta.actions.forEach((action) => {
      const btn = document.createElement('button');
      btn.textContent = action.label;
      btn.onclick = () => handleAction(action);
      actions.appendChild(btn);
    });
    card.appendChild(actions);
  }

  return card;
}

function handleAction(action) {
  if (action.kind === 'request_permission') {
    api('/api/permissions/request', {
      method: 'POST',
      body: JSON.stringify({
        subject: { kind: 'canvas', id: 'action' },
        action: action.id,
        rationale: 'Canvas action requires permission',
      }),
    });
    return;
  }
  alert(`Action '${action.label}' is a placeholder in v1.`);
}

function renderActive() {
  const doc = state.docs.find((d) => d.id === state.activeId);
  canvasRenderer.innerHTML = '';
  if (!doc) {
    canvasTitle.textContent = 'No canvas selected';
    canvasMeta.textContent = '—';
    canvasEmpty.style.display = 'block';
    canvasPin.disabled = true;
    canvasExport.disabled = true;
    canvasShare.disabled = true;
    return;
  }

  canvasTitle.textContent = doc.title;
  canvasMeta.textContent = `${doc.source.kind} • ${doc.source.id} • ${doc.updatedAt}`;
  canvasEmpty.style.display = 'none';
  canvasPin.disabled = false;
  canvasExport.disabled = false;
  canvasShare.disabled = false;

  const sorted = [...doc.blocks].sort((a, b) => (a.meta?.order ?? 0) - (b.meta?.order ?? 0));
  sorted.forEach((block) => canvasRenderer.appendChild(renderBlock(block)));
}

async function refreshCanvas() {
  const res = await api('/api/canvas');
  if (!res.ok) return;
  const data = await res.json();
  state.docs = data.docs ?? [];
  if (!state.activeId && state.docs.length) state.activeId = state.docs[0].id;
  renderSidebar();
  renderActive();
  focusFirstBlock();
}

canvasPin.addEventListener('click', async () => {
  const doc = state.docs.find((d) => d.id === state.activeId);
  if (!doc) return;
  const res = await api(`/api/canvas/${doc.id}/pin`, {
    method: 'POST',
    body: JSON.stringify({ pinned: !doc.pinned }),
  });
  if (!res.ok) return;
  await refreshCanvas();
});

canvasExport.addEventListener('click', async () => {
  const doc = state.docs.find((d) => d.id === state.activeId);
  if (!doc) return;
  const res = await api(`/api/canvas/${doc.id}/export`, { method: 'POST' });
  if (!res.ok) return;
  const data = await res.json();
  const blob = new Blob([data.html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${doc.title.replace(/\s+/g, '_')}.html`;
  a.click();
  URL.revokeObjectURL(url);
});

canvasShare.addEventListener('click', () => {
  alert('Share is a placeholder in v1.');
});

canvasSample.addEventListener('click', async () => {
  const sample = {
    schemaVersion: 1,
    title: 'Sample Canvas',
    pinned: false,
    source: { kind: 'manual', id: 'sample' },
    blocks: [
      {
        type: 'notice',
        data: { variant: 'info', title: 'Welcome', body: 'This is a sample canvas.' },
        meta: { id: 'block:notice', order: 1 },
      },
      {
        type: 'markdown',
        data: { text: '### Next steps\n- Send a Telegram message\n- Pin the canvas', allowHtml: false },
        meta: { id: 'block:md', order: 2, title: 'Notes' },
      },
    ],
  };
  await api('/api/canvas/render', { method: 'POST', body: JSON.stringify(sample) });
  await refreshCanvas();
});

(function initToken() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  const canvasId = window.location.pathname.startsWith('/canvas/') ? window.location.pathname.split('/')[2] : null;
  if (token) state.token = token;
  refreshCanvas().then(() => {
    if (canvasId) pickActive(canvasId);
  });
})();
