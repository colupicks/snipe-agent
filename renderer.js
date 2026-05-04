// ─────────────────────────────────────────────────────────────────────
// Snipe Agent - renderer.js
// ─────────────────────────────────────────────────────────────────────

const MOCK_MODE = false;
const API_BASE  = 'https://snipe-backend-production.up.railway.app';

// ─────────────────────────────────────────────
// ESTADO GLOBAL
// ─────────────────────────────────────────────
const state = {
  isFloating:       true,
  isLoading:        false,
  companyInfo:      null,
  messages:         [],
  usageUsed:        0,
  usageLimit:       500,
  convLimit:        20,
  currentTab:       'chat',
  uploadScope:      'personal',
  documents:        [],
  conversations:    [],
  activeConvId:     null,
};

// ─────────────────────────────────────────────
// DOM
// ─────────────────────────────────────────────
const $ = (id) => document.getElementById(id);

const activationScreen  = $('activation-screen');
const chatScreen        = $('chat-screen');
const historyScreen     = $('history-screen');
const docsScreen        = $('docs-screen');
const tokenInput        = $('token-input');
const activateBtn       = $('activate-btn');
const errorMsg          = $('error-msg');
const errorText         = $('error-text');
const messagesEl        = $('messages');
const suggestionsEl     = $('suggestions');
const userInput         = $('user-input');
const sendBtn           = $('send-btn');
const tbCompany         = $('tb-company');
const tbSub             = $('tb-sub');
const usageBadge        = $('usage-badge');
const badgeDot          = $('badge-dot');
const badgeText         = $('badge-text');
const btnFloat          = $('btn-float');
const btnMinimize       = $('btn-minimize');
const btnClose          = $('btn-close');
const tabsEl            = $('tabs');
const uploadZone        = $('upload-zone');
const fileInput         = $('file-input');
const docsList          = $('docs-list');
const uploadProgress    = $('upload-progress');
const progressFilename  = $('progress-filename');
const progressStatus    = $('progress-status');
const conversationsList = $('conversations-list');
const historyLimit      = $('history-limit');
const currentConvTitle  = $('current-conv-title');
const newChatBtn        = $('new-chat-btn');

// ─────────────────────────────────────────────
// API
// ─────────────────────────────────────────────
async function apiValidateLicense(token) {
  const res = await fetch(`${API_BASE}/agent/validate-license`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  if (res.status === 401) throw new Error('Licencia inválida o expirada.');
  if (!res.ok) throw new Error('Error de conexión. Inténtalo de nuevo.');
  return res.json();
}

async function apiSendMessage(text, history, conversationId) {
  const token = await window.snipe.getToken();
  const res = await fetch(`${API_BASE}/agent/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ message: text, history: history.slice(-10), conversationId }),
  });
  if (res.status === 429) throw new Error('Has alcanzado el límite de consultas de tu plan.');
  if (res.status === 401) throw new Error('Sesión expirada. Reactiva tu licencia.');
  if (!res.ok) throw new Error('Error al procesar la consulta.');
  const data = await res.json();
  return data.response;
}

async function apiGetUsage() {
  const token = await window.snipe.getToken();
  const res = await fetch(`${API_BASE}/agent/usage`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  if (!res.ok) return { used: 0, limit: 500, plan: 'basic', conversationLimit: 20 };
  return res.json();
}

async function apiGetDocuments() {
  const token = await window.snipe.getToken();
  const res = await fetch(`${API_BASE}/documents`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  if (!res.ok) return [];
  return res.json();
}

async function apiUploadDocument(file, scope) {
  const token = await window.snipe.getToken();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('scope', scope);
  const res = await fetch(`${API_BASE}/documents/upload`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: formData,
  });
  if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Error al subir.'); }
  return res.json();
}

async function apiDeleteDocument(id) {
  const token = await window.snipe.getToken();
  await fetch(`${API_BASE}/documents/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
}

async function apiGetDocStatus(id) {
  const token = await window.snipe.getToken();
  const res = await fetch(`${API_BASE}/documents/${id}/status`, { headers: { 'Authorization': `Bearer ${token}` } });
  if (!res.ok) return null;
  return res.json();
}

async function apiGetConversations() {
  const token = await window.snipe.getToken();
  const res = await fetch(`${API_BASE}/conversations`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  if (!res.ok) return [];
  return res.json();
}

async function apiCreateConversation() {
  const token = await window.snipe.getToken();
  const res = await fetch(`${API_BASE}/conversations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Error creando conversación.');
  return res.json();
}

async function apiGetConversation(id) {
  const token = await window.snipe.getToken();
  const res = await fetch(`${API_BASE}/conversations/${id}`, {
    headers: { 'Authorization': `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

async function apiDeleteConversation(id) {
  const token = await window.snipe.getToken();
  await fetch(`${API_BASE}/conversations/${id}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${token}` },
  });
}

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────
async function init() {
  const token = await window.snipe.getToken();
  if (token) {
    try {
      const company = await apiValidateLicense(token);
      state.companyInfo = company;
      showChatScreen();
    } catch {
      await window.snipe.clearToken();
      showActivationScreen();
    }
  } else {
    showActivationScreen();
  }
  setupWindowControls();
  setupFloatingListener();
}

// ─────────────────────────────────────────────
// PANTALLAS
// ─────────────────────────────────────────────
function showActivationScreen() {
  activationScreen.style.display = 'flex';
  chatScreen.style.display       = 'none';
  historyScreen.style.display    = 'none';
  docsScreen.style.display       = 'none';
  tabsEl.classList.remove('visible');
  tokenInput.focus();
}

async function showChatScreen() {
  activationScreen.style.display = 'none';
  tabsEl.classList.add('visible');

  const name         = state.companyInfo?.companyName  || 'Empresa';
  const plan         = state.companyInfo?.plan          || 'standard';
  const employeeName = state.companyInfo?.employeeName  || '';
  const role         = state.companyInfo?.role          || 'employee';

  tbCompany.textContent = employeeName ? `${employeeName} · ${name}` : name;
  tbSub.textContent     = `Snipe · Plan ${plan.toUpperCase()}`;

  const companyScopeBtn = $('company-scope-btn');
  if (role !== 'admin' && companyScopeBtn) companyScopeBtn.style.display = 'none';

  switchTab('chat');
  loadUsage();
  buildSuggestions();

  // Crear conversación inicial
  await startNewConversation(true);
  userInput.focus();
}

// ─────────────────────────────────────────────
// TABS
// ─────────────────────────────────────────────
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => switchTab(tab.dataset.tab));
});

function switchTab(tab) {
  state.currentTab = tab;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));

  chatScreen.style.display    = tab === 'chat'    ? 'flex' : 'none';
  historyScreen.style.display = tab === 'history' ? 'flex' : 'none';
  docsScreen.style.display    = tab === 'docs'    ? 'flex' : 'none';

  if (tab === 'history') loadConversations();
  if (tab === 'docs')    loadDocuments();
}

// ─────────────────────────────────────────────
// ACTIVATION
// ─────────────────────────────────────────────
activateBtn.addEventListener('click', handleActivation);
tokenInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleActivation(); });

async function handleActivation() {
  const token = tokenInput.value.trim();
  if (!token) return showError('Introduce tu código de licencia.');
  setActivationLoading(true);
  hideError();
  try {
    const company = await apiValidateLicense(token);
    await window.snipe.saveToken(token);
    state.companyInfo = company;
    showChatScreen();
  } catch (err) {
    showError(err.message);
    setActivationLoading(false);
  }
}

function setActivationLoading(v) {
  activateBtn.disabled = v;
  activateBtn.innerHTML = v ? '<div class="spinner"></div>' : 'Activar agente';
}
function showError(msg) { errorText.textContent = msg; errorMsg.classList.add('show'); }
function hideError()    { errorMsg.classList.remove('show'); }

// ─────────────────────────────────────────────
// CONVERSACIONES
// ─────────────────────────────────────────────
newChatBtn.addEventListener('click', () => startNewConversation(false));

async function startNewConversation(isInit = false) {
  try {
    const conv = await apiCreateConversation();
    state.activeConvId = conv._id;
    state.messages     = [];
    messagesEl.innerHTML = '';
    currentConvTitle.textContent = 'Nueva conversación';
    suggestionsEl.style.display = 'flex';

    const name = state.companyInfo?.companyName  || 'Empresa';
    const emp  = state.companyInfo?.employeeName || '';
    addWelcomeMessage(name, emp);
  } catch (err) {
    console.error('Error creando conversación:', err);
  }
}

async function loadConversations() {
  try {
    const convs = await apiGetConversations();
    state.conversations = convs;
    renderConversations(convs);
  } catch {
    conversationsList.innerHTML = '<div class="history-empty">Error cargando historial.</div>';
  }
}

function renderConversations(convs) {
  historyLimit.textContent = `${convs.length}/${state.convLimit}`;

  if (convs.length === 0) {
    conversationsList.innerHTML = '<div class="history-empty">Aún no tienes conversaciones guardadas.<br>Empieza a chatear con Snipe para verlas aquí.</div>';
    return;
  }

  conversationsList.innerHTML = convs.map((c) => {
    const date    = formatDate(c.lastActivityAt);
    const isActive = c._id === state.activeConvId;
    return `
      <div class="conv-item ${isActive ? 'active' : ''}" data-id="${c._id}">
        <div class="conv-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </div>
        <div class="conv-info">
          <div class="conv-title">${escapeHtml(c.title)}</div>
          <div class="conv-preview">${escapeHtml(c.preview || 'Sin mensajes')}</div>
        </div>
        <div class="conv-meta">${date}</div>
        <button class="conv-delete" data-id="${c._id}" title="Eliminar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
          </svg>
        </button>
      </div>`;
  }).join('');

  // Cargar conversación al hacer clic
  conversationsList.querySelectorAll('.conv-item').forEach((item) => {
    item.addEventListener('click', (e) => {
      if (e.target.closest('.conv-delete')) return;
      loadConversation(item.dataset.id);
    });
  });

  // Eliminar conversación
  conversationsList.querySelectorAll('.conv-delete').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm('¿Eliminar esta conversación?')) return;
      await apiDeleteConversation(btn.dataset.id);
      if (btn.dataset.id === state.activeConvId) {
        await startNewConversation(false);
      }
      loadConversations();
    });
  });
}

async function loadConversation(id) {
  try {
    const conv = await apiGetConversation(id);
    if (!conv) return;

    state.activeConvId = id;
    state.messages     = conv.messages.map((m) => ({ role: m.role, content: m.content }));

    messagesEl.innerHTML = '';
    conv.messages.forEach((m) => addMessage(m.role, m.content));
    currentConvTitle.textContent = conv.title;
    suggestionsEl.style.display  = 'none';

    switchTab('chat');
    scrollToBottom();
  } catch (err) {
    console.error('Error cargando conversación:', err);
  }
}

function formatDate(dateStr) {
  const date = new Date(dateStr);
  const now  = new Date();
  const diff = now - date;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  if (days < 7)  return `Hace ${days} días`;
  return date.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ─────────────────────────────────────────────
// CHAT
// ─────────────────────────────────────────────
function addWelcomeMessage(companyName, employeeName) {
  const greeting = employeeName ? `¡Hola, **${employeeName}**!` : '¡Hola!';
  addMessage('assistant',
    `${greeting} Soy **Snipe**, tu asistente financiero de **${companyName}**.\n\n` +
    `Estoy aquí para acompañarte en tus tareas del día a día:\n\n` +
    `- 📊 **Análisis de gastos** y presupuestos\n` +
    `- 🔄 **Conciliación bancaria**\n` +
    `- 🧾 **Contabilidad** y plan de cuentas\n` +
    `- 📋 **Fiscalidad** y obligaciones tributarias\n` +
    `- 📁 **Tareas administrativas**\n\n` +
    `¿En qué puedo ayudarte hoy?`
  );
}

sendBtn.addEventListener('click', sendMessage);
userInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});
userInput.addEventListener('input', () => {
  userInput.style.height = 'auto';
  userInput.style.height = Math.min(userInput.scrollHeight, 100) + 'px';
});

async function sendMessage(quickText) {
  const text = typeof quickText === 'string' ? quickText : userInput.value.trim();
  if (!text || state.isLoading) return;

  userInput.value = '';
  userInput.style.height = 'auto';
  suggestionsEl.style.display = 'none';

  addMessage('user', text);
  state.messages.push({ role: 'user', content: text });

  const typingId = addTypingIndicator();
  setLoading(true);

  try {
    const reply = await apiSendMessage(text, state.messages, state.activeConvId);
    removeTypingIndicator(typingId);
    addMessage('assistant', reply);
    state.messages.push({ role: 'assistant', content: reply });
    state.usageUsed++;
    updateUsageBadge();

    // Actualizar título de la conversación con el primer mensaje
    if (state.messages.length === 2) {
      currentConvTitle.textContent = text.length > 40 ? text.slice(0, 40) + '...' : text;
    }
  } catch (err) {
    removeTypingIndicator(typingId);
    addMessage('assistant', `❌ ${err.message}`);
  }

  setLoading(false);
  scrollToBottom();
  userInput.focus();
}

function setLoading(v) { state.isLoading = v; sendBtn.disabled = v; }

// ─────────────────────────────────────────────
// RENDER MESSAGES
// ─────────────────────────────────────────────
function addMessage(role, content) {
  const row = document.createElement('div');
  row.className = `msg-row ${role === 'user' ? 'user' : 'ai'}`;

  const avatar = document.createElement('div');
  avatar.className = `msg-avatar ${role === 'user' ? 'usr' : 'ai'}`;
  avatar.innerHTML = role === 'user'
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  bubble.innerHTML = renderMarkdownLite(content);

  row.appendChild(avatar);
  row.appendChild(bubble);
  messagesEl.appendChild(row);
  scrollToBottom();
}

function addTypingIndicator() {
  const id  = 'typing-' + Date.now();
  const row = document.createElement('div');
  row.className = 'msg-row ai';
  row.id = id;
  row.innerHTML = `
    <div class="msg-avatar ai">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
      </svg>
    </div>
    <div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div>`;
  messagesEl.appendChild(row);
  scrollToBottom();
  return id;
}

function removeTypingIndicator(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function renderMarkdownLite(text) {
  return text
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')
    .replace(/`([^`]+)`/g,'<code>$1</code>')
    .replace(/^- (.+)$/gm,'<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs,'<ul>$1</ul>')
    .replace(/\n/g,'<br>');
}

function scrollToBottom() {
  requestAnimationFrame(() => { messagesEl.scrollTop = messagesEl.scrollHeight; });
}

// ─────────────────────────────────────────────
// SUGGESTIONS
// ─────────────────────────────────────────────
const SUGGESTIONS = [
  '¿Cómo clasifico este gasto?',
  'Ayúdame con la conciliación',
  '¿Qué cuenta contable uso?',
  'Explícame esta factura',
  'Impuestos pendientes',
  'Analiza mis gastos del mes',
];

function buildSuggestions() {
  suggestionsEl.innerHTML = '';
  SUGGESTIONS.forEach((s) => {
    const btn = document.createElement('button');
    btn.className = 'suggestion';
    btn.textContent = s;
    btn.addEventListener('click', () => sendMessage(s));
    suggestionsEl.appendChild(btn);
  });
}

// ─────────────────────────────────────────────
// USAGE BADGE
// ─────────────────────────────────────────────
async function loadUsage() {
  try {
    const data = await apiGetUsage();
    state.usageUsed  = data.used;
    state.usageLimit = data.limit;
    state.convLimit  = data.conversationLimit || 20;
    updateUsageBadge();
  } catch {}
}

function updateUsageBadge() {
  const pct = state.usageLimit > 0 ? state.usageUsed / state.usageLimit : 0;
  let color, bg, border;
  if      (pct > 0.85) { color = '#E05A5A'; bg = 'rgba(224,90,90,0.1)';  border = 'rgba(224,90,90,0.3)'; }
  else if (pct > 0.65) { color = '#E8B94F'; bg = 'rgba(232,185,79,0.1)'; border = 'rgba(232,185,79,0.3)'; }
  else                 { color = '#34C77B'; bg = 'rgba(52,199,123,0.1)';  border = 'rgba(52,199,123,0.3)'; }

  badgeDot.style.background   = color;
  badgeText.textContent        = `${state.usageUsed}/${state.usageLimit}`;
  usageBadge.style.background  = bg;
  usageBadge.style.borderColor = border;
  usageBadge.style.color       = color;
}

// ─────────────────────────────────────────────
// DOCUMENTS
// ─────────────────────────────────────────────
document.querySelectorAll('.scope-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.scope-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.uploadScope = btn.dataset.scope;
  });
});

uploadZone.addEventListener('click', () => fileInput.click());
uploadZone.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadZone.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file) handleFileUpload(file);
});
fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) handleFileUpload(fileInput.files[0]);
  fileInput.value = '';
});

async function handleFileUpload(file) {
  if (file.size > 10 * 1024 * 1024) { alert('El archivo no puede superar los 10MB.'); return; }
  progressFilename.textContent = file.name;
  progressStatus.textContent   = 'Subiendo archivo...';
  uploadProgress.classList.add('show');
  uploadZone.style.opacity        = '0.5';
  uploadZone.style.pointerEvents  = 'none';
  try {
    const result = await apiUploadDocument(file, state.uploadScope);
    progressStatus.textContent = 'Procesando e indexando...';
    if (result.documentId) await pollDocumentStatus(result.documentId);
    await loadDocuments();
  } catch (err) {
    progressStatus.textContent = `Error: ${err.message}`;
    setTimeout(() => uploadProgress.classList.remove('show'), 3000);
  } finally {
    uploadZone.style.opacity       = '1';
    uploadZone.style.pointerEvents = 'auto';
    setTimeout(() => uploadProgress.classList.remove('show'), 2000);
  }
}

async function pollDocumentStatus(docId) {
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const status = await apiGetDocStatus(docId);
    if (!status) break;
    if (status.status === 'ready')  { progressStatus.textContent = '✅ Documento indexado'; break; }
    if (status.status === 'error')  { progressStatus.textContent = `❌ ${status.errorMessage}`; break; }
    progressStatus.textContent = `Procesando... (${i + 1}/30)`;
  }
}

async function loadDocuments() {
  try {
    const docs = await apiGetDocuments();
    state.documents = docs;
    renderDocuments(docs);
  } catch {
    docsList.innerHTML = '<div class="docs-empty">Error al cargar documentos.</div>';
  }
}

function renderDocuments(docs) {
  if (docs.length === 0) {
    docsList.innerHTML = '<div class="docs-empty">No hay documentos todavía.<br>Sube archivos para que Snipe los use como contexto.</div>';
    return;
  }
  const personal = docs.filter((d) => d.scope === 'personal');
  const company  = docs.filter((d) => d.scope === 'company');
  let html = '';
  if (personal.length > 0) { html += `<div class="docs-section-title">🔒 PERSONALES</div>${personal.map(renderDocItem).join('')}`; }
  if (company.length  > 0) { html += `<div class="docs-section-title" style="margin-top:14px">🏢 EMPRESA</div>${company.map(renderDocItem).join('')}`; }
  docsList.innerHTML = html;
  docsList.querySelectorAll('.doc-delete').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar este documento?')) return;
      await apiDeleteDocument(btn.dataset.id);
      await loadDocuments();
    });
  });
}

function renderDocItem(doc) {
  const icons = { pdf: '📄', xlsx: '📊', csv: '📊', docx: '📝', image: '🖼️' };
  const icon  = icons[doc.fileType] || '📄';
  const date  = new Date(doc.createdAt).toLocaleDateString('es-MX');
  const size  = doc.fileSize ? `${(doc.fileSize / 1024).toFixed(0)} KB · ` : '';
  const statusLabels = { ready: 'Listo', processing: 'Procesando', error: 'Error' };
  return `
    <div class="doc-item">
      <div class="doc-icon">${icon}</div>
      <div class="doc-info">
        <div class="doc-name">${doc.filename}</div>
        <div class="doc-meta">${size}${date}</div>
      </div>
      <div class="doc-status ${doc.status}">${statusLabels[doc.status] || doc.status}</div>
      <button class="doc-delete" data-id="${doc._id}" title="Eliminar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
        </svg>
      </button>
    </div>`;
}

// ─────────────────────────────────────────────
// WINDOW CONTROLS
// ─────────────────────────────────────────────
function setupWindowControls() {
  btnMinimize.addEventListener('click', () => window.snipe.minimize());
  btnClose.addEventListener('click',   () => window.snipe.minimizeToTray());
  btnFloat.addEventListener('click', () => {
    state.isFloating = !state.isFloating;
    window.snipe.toggleFloating(state.isFloating);
    btnFloat.classList.toggle('active', state.isFloating);
  });
}

function setupFloatingListener() {
  window.snipe.onFloatingChanged((val) => {
    state.isFloating = val;
    btnFloat.classList.toggle('active', val);
  });
}

// START
init();