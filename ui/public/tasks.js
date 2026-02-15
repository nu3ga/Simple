const taskTitle = document.getElementById('taskTitle');
const taskDescription = document.getElementById('taskDescription');
const taskPriority = document.getElementById('taskPriority');
const taskCreate = document.getElementById('taskCreate');
const inbox = document.getElementById('tasksInbox');
const doing = document.getElementById('tasksDoing');
const waiting = document.getElementById('tasksWaiting');
const done = document.getElementById('tasksDone');

const token = new URLSearchParams(window.location.search).get('token') || '';

function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(path, { ...options, headers });
}

function renderColumn(el, items) {
  el.innerHTML = items.length ? '' : '<div class="status">No tasks</div>';
  items.forEach((task) => {
    const card = document.createElement('div');
    card.className = 'approvalItem';
    card.innerHTML = `
      <strong>${task.title}</strong>
      <div class="timelineMeta">${task.priority} • ${task.source?.id || 'manual'}</div>
      <div class="row">
        <button data-action="move" data-id="${task.id}" data-status="inbox">Inbox</button>
        <button data-action="move" data-id="${task.id}" data-status="doing">Doing</button>
        <button data-action="move" data-id="${task.id}" data-status="waiting">Waiting</button>
        <button data-action="move" data-id="${task.id}" data-status="done">Done</button>
      </div>
    `;
    el.appendChild(card);
  });
}

async function refreshTasks() {
  const res = await api('/api/tasks');
  if (!res.ok) return;
  const data = await res.json();
  const tasks = data.tasks ?? [];
  renderColumn(inbox, tasks.filter((t) => t.status === 'inbox'));
  renderColumn(doing, tasks.filter((t) => t.status === 'doing'));
  renderColumn(waiting, tasks.filter((t) => t.status === 'waiting'));
  renderColumn(done, tasks.filter((t) => t.status === 'done'));
}

taskCreate.addEventListener('click', async () => {
  await api('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({
      title: taskTitle.value.trim() || 'Untitled',
      description: taskDescription.value.trim(),
      priority: taskPriority.value,
      status: 'inbox',
      labels: [],
      source: { kind: 'manual', id: 'user' },
    }),
  });
  taskTitle.value = '';
  taskDescription.value = '';
  await refreshTasks();
});

[inbox, doing, waiting, done].forEach((col) => {
  col.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const status = btn.dataset.status;
    await api(`/api/tasks/${btn.dataset.id}/move`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    await refreshTasks();
  });
});

refreshTasks();
