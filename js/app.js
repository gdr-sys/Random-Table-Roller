/**
 * app.js
 * Controller principale della UI. Gestisce rendering, eventi e stato.
 */

import * as dice from './diceParser.js';
import * as tables from './tableManager.js';
import * as importer from './importer.js';

// ─── Stato ───────────────────────────────────────────────────────────
const state = {
  currentView: 'welcome',    // 'welcome' | 'view' | 'edit'
  selectedTableId: null,
  filterTag: null,
  searchQuery: '',
  editingTable: null,
  rollHistory: [],
  lastRollNumber: null,
  lastRollResult: null,
  exportFormat: 'json',
  pendingImport: null
};

// ─── Cache DOM ───────────────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ─── Init ────────────────────────────────────────────────────────────
export function init() {
  loadTheme();
  bindEvents();
  renderSidebar();
  renderMainContent();
}

// ─── Tema ────────────────────────────────────────────────────────────
function loadTheme() {
  const saved = localStorage.getItem('randomTableRoller_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcon();
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('randomTableRoller_theme', next);
  updateThemeIcon();
}

function updateThemeIcon() {
  const btn = $('#theme-toggle');
  if (!btn) return;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  btn.textContent = isDark ? '☀️' : '🌙';
  btn.title = isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro';
}

// ─── Toast ───────────────────────────────────────────────────────────
function toast(message, type = 'info') {
  const container = $('#toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  el.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${escapeHTML(message)}</span>`;
  container.appendChild(el);

  setTimeout(() => {
    el.classList.add('leaving');
    el.addEventListener('animationend', () => el.remove());
  }, 3000);
}

// ─── Escape HTML ─────────────────────────────────────────────────────
function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ─── Binding Eventi ──────────────────────────────────────────────────
function bindEvents() {
  // Toggle tema
  $('#theme-toggle').addEventListener('click', toggleTheme);

  // Hamburger
  $('#hamburger-btn').addEventListener('click', () => {
    const sidebar = $('#sidebar');
    sidebar.classList.toggle('open');
    toggleOverlay(sidebar.classList.contains('open'));
  });

  // Bottoni header
  $('#btn-template').addEventListener('click', showTemplateModal);
  $('#btn-import').addEventListener('click', showImportModal);
  $('#btn-export').addEventListener('click', () => showExportModal('all'));

  // Sidebar
  $('#btn-new-table').addEventListener('click', () => startNewTable());
  $('#search-input').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderTableList();
  });

  // Scorciatoia tastiera: Spazio per tirare
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && state.currentView === 'view' && state.selectedTableId) {
      const active = document.activeElement;
      const isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable);
      if (!isInput) {
        e.preventDefault();
        performRoll();
      }
    }
  });
}

function toggleOverlay(show) {
  let overlay = $('#sidebar-overlay');
  if (show && !overlay) {
    overlay = document.createElement('div');
    overlay.id = 'sidebar-overlay';
    overlay.className = 'sidebar-overlay';
    overlay.addEventListener('click', () => {
      $('#sidebar').classList.remove('open');
      toggleOverlay(false);
    });
    document.body.appendChild(overlay);
  } else if (!show && overlay) {
    overlay.remove();
  }
}

function closeSidebarMobile() {
  const sidebar = $('#sidebar');
  if (sidebar.classList.contains('open')) {
    sidebar.classList.remove('open');
    toggleOverlay(false);
  }
}

// ─── Rendering Sidebar ──────────────────────────────────────────────
function renderSidebar() {
  renderTagsFilter();
  renderTableList();
}

function renderTagsFilter() {
  const container = $('#tags-filter');
  const allTags = tables.getAllTags();

  if (allTags.length === 0) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = allTags.map(tag => {
    const active = state.filterTag === tag ? 'active' : '';
    return `<span class="tag-pill ${active}" data-tag="${escapeHTML(tag)}">${escapeHTML(tag)}</span>`;
  }).join('');

  container.querySelectorAll('.tag-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const tag = pill.dataset.tag;
      state.filterTag = state.filterTag === tag ? null : tag;
      renderSidebar();
    });
  });
}

function renderTableList() {
  const container = $('#table-list');
  let items = [];

  if (state.searchQuery) {
    items = tables.search(state.searchQuery);
  } else if (state.filterTag) {
    items = tables.getByTag(state.filterTag);
  } else {
    items = tables.getAll();
  }

  if (items.length === 0) {
    container.innerHTML = `<div class="sidebar-empty">Nessuna tabella trovata.</div>`;
    return;
  }

  container.innerHTML = items.map(t => {
    const active = state.selectedTableId === t.id ? 'active' : '';
    const tagsHTML = (t.tags || []).map(tag => `<span class="mini-tag">${escapeHTML(tag)}</span>`).join('');
    return `
      <div class="table-list-item ${active}" data-id="${t.id}">
        <div class="table-list-item-name">${escapeHTML(t.name)}</div>
        <div class="table-list-item-meta">
          <span class="dice-badge">${t.diceType}</span>
          <span>${t.entries.length} entry</span>
        </div>
        ${tagsHTML ? `<div class="table-list-item-tags">${tagsHTML}</div>` : ''}
      </div>
    `;
  }).join('');

  container.querySelectorAll('.table-list-item').forEach(item => {
    item.addEventListener('click', () => {
      state.selectedTableId = item.dataset.id;
      state.currentView = 'view';
      state.rollHistory = [];
      state.lastRollNumber = null;
      state.lastRollResult = null;
      renderSidebar();
      renderMainContent();
      closeSidebarMobile();
    });
  });
}

// ─── Rendering Main Content ─────────────────────────────────────────
function renderMainContent() {
  const container = $('#main-content');

  switch (state.currentView) {
    case 'welcome':
      container.innerHTML = renderWelcome();
      bindWelcomeEvents();
      break;
    case 'view':
      container.innerHTML = renderTableView();
      bindTableViewEvents();
      break;
    case 'edit':
      container.innerHTML = renderTableEditor();
      bindEditorEvents();
      break;
  }
}

// ─── Schermata Welcome ──────────────────────────────────────────────
function renderWelcome() {
  return `
    <div class="welcome-screen">
      <div class="welcome-icon">🎲</div>
      <h2>Random Table Roller</h2>
      <p>Crea, gestisci e tira su tabelle randomiche per qualsiasi GDR da tavolo.<br>
      Dragonbane, Forbidden Lands, D&D, OSR — qualsiasi sistema con tabelle random.</p>
      <div class="welcome-actions">
        <button class="btn btn-primary btn-lg" id="welcome-new">✚ Nuova Tabella</button>
        <button class="btn btn-ghost btn-lg" id="welcome-template">📥 Scarica Template</button>
        <button class="btn btn-ghost btn-lg" id="welcome-import">↓ Importa</button>
        <button class="btn btn-ghost btn-lg" id="welcome-sample">📋 Carica Esempio</button>
      </div>
    </div>
  `;
}

function bindWelcomeEvents() {
  const btnNew = $('#welcome-new');
  const btnTemplate = $('#welcome-template');
  const btnImport = $('#welcome-import');
  const btnSample = $('#welcome-sample');

  if (btnNew) btnNew.addEventListener('click', () => startNewTable());
  if (btnTemplate) btnTemplate.addEventListener('click', showTemplateModal);
  if (btnImport) btnImport.addEventListener('click', showImportModal);
  if (btnSample) btnSample.addEventListener('click', loadSampleTable);
}

function loadSampleTable() {
  const sample = tables.getSampleTable();
  const saved = tables.save(sample);
  state.selectedTableId = saved.id;
  state.currentView = 'view';
  renderSidebar();
  renderMainContent();
  toast('Tabella di esempio caricata!', 'success');
}

// ─── Vista Tabella ──────────────────────────────────────────────────
function renderTableView() {
  const table = tables.getById(state.selectedTableId);
  if (!table) {
    state.currentView = 'welcome';
    state.selectedTableId = null;
    return renderWelcome();
  }

  const tagsHTML = (table.tags || []).map(t => `<span class="tag-pill">${escapeHTML(t)}</span>`).join('');

  let rollResultHTML = '';
  if (state.lastRollResult) {
    const r = state.lastRollResult;
    const hasResolved = r.resolvedText && r.resolvedText !== r.originalText;

    rollResultHTML = `
      <div class="roll-result">
        <div class="roll-result-number">${r.diceNumber}</div>
        <div class="roll-result-original">${escapeHTML(r.originalText)}</div>
        ${hasResolved ? `
          <div class="roll-result-resolved">
            <span class="roll-result-arrow">→</span>
            <span class="roll-result-final">${escapeHTML(r.resolvedText)}</span>
          </div>
          <div class="roll-result-breakdown">${escapeHTML(r.breakdown)}</div>
        ` : ''}
      </div>
    `;
  }

  const entriesHTML = table.entries.map((e, i) => {
    const range = e.min === e.max ? `${e.min}` : `${e.min}–${e.max}`;
    const highlight = state.lastRollNumber !== null &&
      state.lastRollNumber >= parseInt(e.min) &&
      state.lastRollNumber <= parseInt(e.max) ? 'highlight-row' : '';
    return `
      <tr class="${highlight}">
        <td class="range-cell">${range}</td>
        <td>${escapeHTML(e.text)}</td>
      </tr>
    `;
  }).join('');

  const historyHTML = state.rollHistory.length > 0
    ? state.rollHistory.map(h => {
        const resolved = h.resolvedText && h.resolvedText !== h.originalText
          ? `<span class="roll-result-arrow">→</span> <span class="history-item-resolved">${escapeHTML(h.resolvedText)}</span>`
          : '';
        return `
          <div class="history-item">
            <span class="history-item-number">${h.diceNumber}</span>
            <span class="history-item-text">${escapeHTML(h.originalText)} ${resolved}</span>
            <span class="history-item-time">${h.time}</span>
          </div>
        `;
      }).join('')
    : '<div class="history-empty">Nessun tiro ancora.</div>';

  return `
    <div class="table-view">
      <div class="table-view-header">
        <h2>${escapeHTML(table.name)}</h2>
        ${tagsHTML ? `<div class="table-view-tags">${tagsHTML}</div>` : ''}
        <div class="table-view-actions">
          <button class="btn btn-ghost btn-sm" id="tv-edit">✎ Modifica</button>
          <button class="btn btn-ghost btn-sm" id="tv-export">↑ Esporta</button>
          <button class="btn btn-danger btn-sm" id="tv-delete">✕ Elimina</button>
        </div>
      </div>

      <div class="roll-section">
        <div class="roll-dice-label">Tira ${table.diceType}</div>
        <button class="roll-btn" id="tv-roll">🎲 Tira</button>
        <div class="roll-hint">oppure premi <kbd>Spazio</kbd></div>
        ${rollResultHTML}
      </div>

      <div class="entries-section">
        <h3>Entry</h3>
        <table class="entries-table">
          <thead>
            <tr><th>Range</th><th>Risultato</th></tr>
          </thead>
          <tbody>${entriesHTML}</tbody>
        </table>
      </div>

      <div class="history-section">
        <h3>
          Storico Tiri
          ${state.rollHistory.length > 0 ? `<button class="btn btn-ghost btn-sm" id="tv-clear-history">Svuota</button>` : ''}
        </h3>
        <div class="history-list">${historyHTML}</div>
      </div>
    </div>
  `;
}

function bindTableViewEvents() {
  const rollBtn = $('#tv-roll');
  const editBtn = $('#tv-edit');
  const exportBtn = $('#tv-export');
  const deleteBtn = $('#tv-delete');
  const clearBtn = $('#tv-clear-history');

  if (rollBtn) rollBtn.addEventListener('click', performRoll);
  if (editBtn) editBtn.addEventListener('click', () => startEditTable(state.selectedTableId));
  if (exportBtn) exportBtn.addEventListener('click', () => showExportModal('one'));
  if (deleteBtn) deleteBtn.addEventListener('click', () => confirmDeleteTable(state.selectedTableId));
  if (clearBtn) clearBtn.addEventListener('click', () => {
    state.rollHistory = [];
    renderMainContent();
  });
}

function performRoll() {
  const table = tables.getById(state.selectedTableId);
  if (!table) return;

  const diceNumber = dice.rollTable(table.diceType);
  state.lastRollNumber = diceNumber;

  // Trova entry corrispondente
  let matchedEntry = null;
  for (const entry of table.entries) {
    if (diceNumber >= parseInt(entry.min) && diceNumber <= parseInt(entry.max)) {
      matchedEntry = entry;
      break;
    }
  }

  if (!matchedEntry) {
    state.lastRollResult = {
      diceNumber,
      originalText: `Nessuna entry per ${diceNumber}`,
      resolvedText: null,
      breakdown: ''
    };
  } else {
    const originalText = matchedEntry.text;
    let resolvedText = originalText;
    let breakdown = '';

    if (dice.hasDice(originalText)) {
      const resolved = dice.resolve(originalText);
      resolvedText = resolved.resolved;
      breakdown = dice.formatBreakdown(resolved.rolls);
    }

    state.lastRollResult = {
      diceNumber,
      originalText,
      resolvedText,
      breakdown
    };
  }

  // Aggiungi allo storico (max 50)
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  state.rollHistory.unshift({
    diceNumber: state.lastRollResult.diceNumber,
    originalText: state.lastRollResult.originalText,
    resolvedText: state.lastRollResult.resolvedText,
    time: timeStr
  });

  if (state.rollHistory.length > 50) {
    state.rollHistory.pop();
  }

  renderMainContent();
}

// ─── Editor Tabella ─────────────────────────────────────────────────
function startNewTable() {
  state.currentView = 'edit';
  state.editingTable = {
    id: null,
    name: '',
    tags: [],
    diceType: 'd20',
    entries: [
      { min: 1, max: 1, text: '' }
    ]
  };
  renderMainContent();
}

function startEditTable(id) {
  const table = tables.getById(id);
  if (!table) return;
  state.currentView = 'edit';
  state.editingTable = JSON.parse(JSON.stringify(table)); // deep clone
  renderMainContent();
}

function renderTableEditor() {
  const t = state.editingTable;
  const isNew = !t.id;
  const diceOptions = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];

  const entriesHTML = t.entries.map((e, i) => `
    <div class="entry-row" data-index="${i}">
      <input type="number" class="form-input range-input entry-min" value="${e.min}" min="1" placeholder="Min">
      <span class="range-sep">–</span>
      <input type="number" class="form-input range-input entry-max" value="${e.max}" min="1" placeholder="Max">
      <input type="text" class="form-input entry-text-input entry-text" value="${escapeHTML(e.text)}" placeholder="Testo entry (es. 1d4 goblin)">
      <button class="btn-remove" title="Rimuovi riga" ${t.entries.length <= 1 ? 'disabled style="opacity:0.2;cursor:default"' : ''}>✕</button>
    </div>
  `).join('');

  return `
    <div class="table-editor">
      <h2>${isNew ? 'Nuova Tabella' : 'Modifica Tabella'}</h2>

      <div class="form-row">
        <div class="form-group">
          <label for="ed-name">Nome Tabella *</label>
          <input type="text" class="form-input" id="ed-name" value="${escapeHTML(t.name)}" placeholder="es. Incontri nella Foresta" required>
        </div>
        <div class="form-group" style="max-width:140px">
          <label for="ed-dice">Tipo di Dado</label>
          <select class="form-select" id="ed-dice">
            ${diceOptions.map(d => `<option value="${d}" ${t.diceType === d ? 'selected' : ''}>${d}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="form-group">
        <label for="ed-tags">Tag (separati da virgola)</label>
        <input type="text" class="form-input" id="ed-tags" value="${escapeHTML((t.tags || []).join(', '))}" placeholder="es. Fantasy, Incontri">
      </div>

      <div class="entries-editor-header">
        <label>Entry</label>
      </div>

      <div id="entries-container">
        ${entriesHTML}
      </div>

      <div class="entries-editor-actions">
        <button class="btn btn-ghost btn-sm" id="ed-add-row">+ Aggiungi Riga</button>
        <button class="btn btn-ghost btn-sm" id="ed-auto-fill">⚡ Auto-compila Range</button>
      </div>

      <div id="validation-messages" class="validation-messages"></div>

      <div class="editor-footer">
        <button class="btn btn-primary" id="ed-save">💾 Salva</button>
        <button class="btn btn-ghost" id="ed-cancel">Annulla</button>
      </div>
    </div>
  `;
}

function bindEditorEvents() {
  // Sincronizza input con lo stato
  const syncFromForm = () => {
    const t = state.editingTable;
    t.name = ($('#ed-name') || {}).value || '';
    t.diceType = ($('#ed-dice') || {}).value || 'd20';
    t.tags = (($('#ed-tags') || {}).value || '').split(',').map(s => s.trim()).filter(Boolean);

    const rows = $$('.entry-row');
    t.entries = Array.from(rows).map(row => ({
      min: parseInt(row.querySelector('.entry-min').value, 10) || 1,
      max: parseInt(row.querySelector('.entry-max').value, 10) || 1,
      text: row.querySelector('.entry-text').value || ''
    }));
  };

  // Aggiungi riga
  $('#ed-add-row').addEventListener('click', () => {
    syncFromForm();
    const t = state.editingTable;
    const lastMax = t.entries.length > 0 ? parseInt(t.entries[t.entries.length - 1].max, 10) : 0;
    t.entries.push({ min: lastMax + 1, max: lastMax + 1, text: '' });
    renderMainContent();
    // Focus sul nuovo input testo
    const allTextInputs = $$('.entry-text');
    if (allTextInputs.length > 0) {
      allTextInputs[allTextInputs.length - 1].focus();
    }
  });

  // Auto-compila range
  $('#ed-auto-fill').addEventListener('click', () => {
    syncFromForm();
    const t = state.editingTable;
    const maxDice = dice.getDiceMax(t.diceType);
    const count = t.entries.length;
    if (count === 0 || maxDice === 0) return;

    const perEntry = Math.floor(maxDice / count);
    const remainder = maxDice % count;
    let current = 1;

    t.entries.forEach((e, i) => {
      e.min = current;
      e.max = current + perEntry - 1 + (i < remainder ? 1 : 0);
      current = e.max + 1;
    });

    renderMainContent();
    toast('Range auto-compilati!', 'info');
  });

  // Bottoni rimuovi riga
  $$('.btn-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      syncFromForm();
      const row = btn.closest('.entry-row');
      const idx = parseInt(row.dataset.index, 10);
      if (state.editingTable.entries.length > 1) {
        state.editingTable.entries.splice(idx, 1);
        renderMainContent();
      }
    });
  });

  // Salva
  $('#ed-save').addEventListener('click', () => {
    syncFromForm();
    const t = state.editingTable;
    const validation = tables.validate(t);

    // Mostra messaggi di validazione
    const msgContainer = $('#validation-messages');
    msgContainer.innerHTML = '';

    if (!validation.valid) {
      msgContainer.innerHTML = validation.errors.map(e =>
        `<div class="validation-msg error">✕ ${escapeHTML(e)}</div>`
      ).join('') + validation.warnings.map(w =>
        `<div class="validation-msg warning">⚠ ${escapeHTML(w)}</div>`
      ).join('');
      toast('Correggi gli errori prima di salvare.', 'error');
      return;
    }

    if (validation.warnings.length > 0) {
      msgContainer.innerHTML = validation.warnings.map(w =>
        `<div class="validation-msg warning">⚠ ${escapeHTML(w)}</div>`
      ).join('');
    }

    const saved = tables.save(t);
    state.selectedTableId = saved.id;
    state.currentView = 'view';
    state.editingTable = null;
    state.lastRollNumber = null;
    state.lastRollResult = null;
    state.rollHistory = [];
    renderSidebar();
    renderMainContent();
    toast('Tabella salvata!', 'success');
  });

  // Annulla
  $('#ed-cancel').addEventListener('click', () => {
    state.editingTable = null;
    if (state.selectedTableId) {
      state.currentView = 'view';
    } else {
      state.currentView = 'welcome';
    }
    renderMainContent();
  });
}

// ─── Conferma Eliminazione ──────────────────────────────────────────
function confirmDeleteTable(id) {
  const table = tables.getById(id);
  if (!table) return;

  showModal('Elimina Tabella', `
    <div class="confirm-text">
      Sei sicuro di voler eliminare <strong>${escapeHTML(table.name)}</strong>?<br>
      Questa azione non può essere annullata.
    </div>
    <div class="confirm-actions">
      <button class="btn btn-ghost" id="confirm-cancel">Annulla</button>
      <button class="btn btn-danger" id="confirm-delete">Elimina</button>
    </div>
  `);

  $('#confirm-cancel').addEventListener('click', closeModal);
  $('#confirm-delete').addEventListener('click', () => {
    tables.remove(id);
    state.selectedTableId = null;
    state.currentView = 'welcome';
    state.lastRollNumber = null;
    state.lastRollResult = null;
    state.rollHistory = [];
    closeModal();
    renderSidebar();
    renderMainContent();
    toast('Tabella eliminata.', 'success');
  });
}

// ─── Modal Template ─────────────────────────────────────────────────
function showTemplateModal() {
  showModal('Scarica Template CSV', `
    <p class="muted text-sm mb-4">Scegli un template, compilalo in Excel o Google Sheets, poi importalo.</p>
    
    <div class="template-options">
      <div class="template-card" id="tpl-empty">
        <div class="template-icon">📄</div>
        <div class="template-info">
          <strong>Template Vuoto</strong>
          <span class="muted text-sm">Struttura d20 base con righe vuote da compilare</span>
        </div>
        <span class="template-dl-icon">↓</span>
      </div>
      
      <div class="template-card" id="tpl-example">
        <div class="template-icon">📋</div>
        <div class="template-info">
          <strong>Template con Esempio</strong>
          <span class="muted text-sm">Tabella "Incontri Foresta" completa come guida</span>
        </div>
        <span class="template-dl-icon">↓</span>
      </div>
      
      <div class="template-card" id="tpl-multi">
        <div class="template-icon">📚</div>
        <div class="template-info">
          <strong>Template Multi-Tabella</strong>
          <span class="muted text-sm">Tre tabelle di esempio per import multiplo</span>
        </div>
        <span class="template-dl-icon">↓</span>
      </div>
    </div>

    <div class="template-instructions mt-4">
      <h4>Come fare:</h4>
      <ol>
        <li>Clicca su un template per scaricarlo</li>
        <li>Aprilo in <strong>Excel</strong> o <strong>Google Sheets</strong></li>
        <li>Compila i tuoi dati seguendo la struttura</li>
        <li>Salva come CSV</li>
        <li>Clicca <strong>"↓ Importa"</strong> e carica il file</li>
      </ol>
    </div>
  `);

  $('#tpl-empty').addEventListener('click', () => { downloadTemplate('empty'); });
  $('#tpl-example').addEventListener('click', () => { downloadTemplate('example'); });
  $('#tpl-multi').addEventListener('click', () => { downloadTemplate('multi'); });
}

// ─── Template CSV ───────────────────────────────────────────────────
function downloadTemplate(type) {
  let content = '';
  let filename = '';

  switch (type) {
    case 'empty':
      filename = 'template-tabella-vuoto.csv';
      content = `# TEMPLATE TABELLA RANDOMICA
# Cancella queste righe di commento (iniziano con #) prima di importare
# 
# ISTRUZIONI:
# 1. Compila il nome della tabella dopo "name,"
# 2. Scegli il tipo di dado (d4, d6, d8, d10, d12, d20, d100)
# 3. Aggiungi tag opzionali separati da punto e virgola
# 4. Dopo la riga "---" inserisci le entry
# 5. Ogni entry ha: min,max,testo
# 6. Il testo può contenere espressioni dado come 1d4, 2d6+1, ecc.

name,
dice,d20
tags,
---
1,1,
2,2,
3,3,
4,4,
5,5,
6,6,
7,7,
8,8,
9,9,
10,10,
11,11,
12,12,
13,13,
14,14,
15,15,
16,16,
17,17,
18,18,
19,19,
20,20,
`;
      break;

    case 'example':
      filename = 'template-tabella-esempio.csv';
      content = `# TEMPLATE CON ESEMPIO
# Puoi modificare questa tabella o usarla come riferimento
# Cancella le righe # prima di importare

name,Incontri nella Foresta
dice,d20
tags,Fantasy;Incontri;Natura
---
1,3,Nulla di interessante
4,7,1d4 goblin ostili
8,12,1d6+1 banditi armati
13,16,Un mercante con 1d4 muli carichi di merci
17,19,1d2 orsi inferociti
20,20,Un giovane drago (buona fortuna!)
`;
      break;

    case 'multi':
      filename = 'template-multi-tabella.csv';
      content = `# TEMPLATE MULTI-TABELLA
# Usa === su una riga a sé per separare le tabelle
# Cancella le righe # prima di importare

name,Incontri Dungeon
dice,d12
tags,Fantasy;Dungeon
---
1,2,Stanza vuota
3,5,1d4 scheletri
6,8,1d6 goblin
9,10,1 ogre
11,11,Trappola! 1d6 danni
12,12,Tesoro! 2d6 x 10 monete d'oro
===
name,Meteo
dice,d6
tags,Ambiente;Viaggio
---
1,1,Tempesta violenta
2,2,Pioggia battente
3,4,Nuvoloso
5,5,Sereno
6,6,Sole splendente
===
name,PNG Taverna
dice,d8
tags,PNG;Sociale
---
1,1,Mercante ubriaco con segreti
2,2,Avventuriero in pensione
3,3,Spia travestita da bardo
4,4,Cacciatore di taglie
5,5,Nobile in incognito
6,6,Mago eccentrico
7,7,Soldato disertore
8,8,Ladro in cerca di complici
`;
      break;
  }

  // Rimuovi le righe di commento per il file effettivo
  // Ma le teniamo come guida per l'utente
  
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  
  toast(`Template "${filename}" scaricato!`, 'success');
}

// ─── Modal Importa ──────────────────────────────────────────────────
function showImportModal() {
  showModal('Importa Tabelle', `
    <div class="tabs">
      <button class="tab-btn active" data-tab="paste">Incolla</button>
      <button class="tab-btn" data-tab="file">File</button>
      <button class="tab-btn" data-tab="template">Template</button>
    </div>

    <div id="tab-paste">
      <p class="muted text-sm mb-4">Incolla contenuto JSON o CSV qui sotto.</p>
      <textarea class="import-textarea" id="import-text" placeholder='{"version": 1, "tables": [...]}
oppure formato CSV:
name,La Mia Tabella
dice,d20
tags,Tag1;Tag2
---
1,3,Non succede nulla
4,7,1d4 goblin'></textarea>
    </div>

    <div id="tab-file" class="hidden">
      <div class="drop-zone" id="drop-zone">
        <div class="drop-zone-icon">📁</div>
        <div>Trascina un file .json o .csv qui<br>oppure <strong>clicca per sfogliare</strong></div>
        <input type="file" id="file-input" accept=".json,.csv,.txt,.xls,.xlsx">
      </div>
    </div>

    <div id="tab-template" class="hidden">
      <div class="template-section">
        <p class="text-sm" style="text-align:center;padding:32px 0;">
          <span style="font-size:32px;display:block;margin-bottom:12px;">📥</span>
          Non hai ancora un file?<br>
          <button class="btn btn-primary mt-4" id="import-open-templates" style="margin-top:14px;">Scarica un Template CSV</button>
          <br><span class="muted text-sm" style="margin-top:8px;display:inline-block;">Compilalo in Excel, poi torna qui per importarlo.</span>
        </p>
      </div>
    </div>

    <div id="import-preview"></div>
  `, `
    <button class="btn btn-ghost" id="import-cancel">Annulla</button>
    <button class="btn btn-primary" id="import-confirm" disabled>Importa</button>
  `);

  // Cambio tab
  $$('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      $('#tab-paste').classList.toggle('hidden', tab !== 'paste');
      $('#tab-file').classList.toggle('hidden', tab !== 'file');
      $('#tab-template').classList.toggle('hidden', tab !== 'template');
    });
  });

  // Link a modal template dalla tab template dell'import
  const openTplBtn = $('#import-open-templates');
  if (openTplBtn) {
    openTplBtn.addEventListener('click', () => {
      closeModal();
      setTimeout(showTemplateModal, 200);
    });
  }

  // Incolla
  const textarea = $('#import-text');
  textarea.addEventListener('input', () => processImportText(textarea.value));

  // Input file
  const fileInput = $('#file-input');
  const dropZone = $('#drop-zone');

  dropZone.addEventListener('click', () => fileInput.click());

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) readFile(file);
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files[0]) readFile(fileInput.files[0]);
  });

  function readFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      processImportText(reader.result);
      // Passa al tab incolla e riempi la textarea
      $$('.tab-btn').forEach(b => b.classList.remove('active'));
      $$('.tab-btn')[0].classList.add('active');
      $('#tab-paste').classList.remove('hidden');
      $('#tab-file').classList.add('hidden');
      textarea.value = reader.result;
    };
    reader.readAsText(file);
  }

  function processImportText(text) {
    const preview = $('#import-preview');
    const confirmBtn = $('#import-confirm');

    if (!text.trim()) {
      preview.innerHTML = '';
      state.pendingImport = null;
      confirmBtn.disabled = true;
      return;
    }

    const result = importer.autoImport(text);

    if (result.errors.length > 0 && result.tables.length === 0) {
      preview.innerHTML = `<div class="import-preview">
        ${result.errors.map(e => `<div class="validation-msg error">✕ ${escapeHTML(e)}</div>`).join('')}
      </div>`;
      state.pendingImport = null;
      confirmBtn.disabled = true;
      return;
    }

    state.pendingImport = result.tables;
    confirmBtn.disabled = false;

    const errorsHTML = result.errors.length > 0
      ? result.errors.map(e => `<div class="validation-msg warning">⚠ ${escapeHTML(e)}</div>`).join('')
      : '';

    preview.innerHTML = `<div class="import-preview">
      <div style="margin-bottom:8px;font-size:12px;color:var(--text-muted)">
        Formato rilevato: <strong>${result.format.toUpperCase()}</strong> — ${result.tables.length} tabella/e trovata/e
      </div>
      ${errorsHTML}
      ${result.tables.map(t => `
        <div class="import-preview-item">
          <span class="preview-check">✓</span>
          <strong>${escapeHTML(t.name)}</strong>
          <span class="muted">(${t.diceType}, ${t.entries.length} entry)</span>
        </div>
      `).join('')}
    </div>`;
  }

  // Bottoni
  $('#import-cancel').addEventListener('click', closeModal);
  $('#import-confirm').addEventListener('click', () => {
    if (!state.pendingImport || state.pendingImport.length === 0) return;
    const count = tables.importTables(state.pendingImport);
    state.pendingImport = null;
    closeModal();
    renderSidebar();
    toast(`${count} tabella/e importata/e!`, 'success');
  });
}

// ─── Modal Esporta ──────────────────────────────────────────────────
function showExportModal(mode) {
  const isAll = mode === 'all';
  const title = isAll ? 'Esporta Tutte le Tabelle' : 'Esporta Tabella';

  state.exportFormat = 'json';

  function getExportContent(format) {
    if (format === 'json') {
      return isAll ? tables.exportAll() : tables.exportOne(state.selectedTableId);
    } else {
      return isAll ? tables.exportAllCSV() : tables.exportOneCSV(state.selectedTableId);
    }
  }

  const initialContent = getExportContent('json');

  showModal(title, `
    <div class="export-options">
      <button class="btn btn-sm selected" data-format="json">JSON</button>
      <button class="btn btn-sm btn-ghost" data-format="csv">CSV</button>
    </div>
    <textarea class="export-output" id="export-output" readonly>${escapeHTML(initialContent)}</textarea>
  `, `
    <button class="btn btn-ghost" id="export-close">Chiudi</button>
    <button class="btn btn-ghost" id="export-download">↓ Scarica</button>
    <button class="btn btn-primary" id="export-copy">📋 Copia</button>
  `);

  // Toggle formato
  $$('.export-options .btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.export-options .btn').forEach(b => {
        b.classList.remove('selected');
        b.classList.add('btn-ghost');
      });
      btn.classList.add('selected');
      btn.classList.remove('btn-ghost');
      state.exportFormat = btn.dataset.format;
      $('#export-output').value = getExportContent(state.exportFormat);
    });
  });

  // Copia
  $('#export-copy').addEventListener('click', () => {
    const text = $('#export-output').value;
    navigator.clipboard.writeText(text).then(() => {
      toast('Copiato negli appunti!', 'success');
    }).catch(() => {
      // Fallback
      $('#export-output').select();
      document.execCommand('copy');
      toast('Copiato negli appunti!', 'success');
    });
  });

  // Scarica
  $('#export-download').addEventListener('click', () => {
    const content = $('#export-output').value;
    const ext = state.exportFormat === 'json' ? 'json' : 'csv';
    const mime = state.exportFormat === 'json' ? 'application/json' : 'text/csv';
    const filename = isAll ? `tabelle-random.${ext}` : `tabella.${ext}`;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast('File scaricato!', 'success');
  });

  // Chiudi
  $('#export-close').addEventListener('click', closeModal);
}

// ─── Modal Generica ─────────────────────────────────────────────────
function showModal(title, bodyHTML, footerHTML) {
  closeModal(); // chiudi eventuale esistente

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-overlay';

  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="btn-icon" id="modal-close-x" title="Chiudi">✕</button>
      </div>
      <div class="modal-body">${bodyHTML}</div>
      ${footerHTML ? `<div class="modal-footer">${footerHTML}</div>` : ''}
    </div>
  `;

  document.body.appendChild(overlay);

  // Chiudi su X
  overlay.querySelector('#modal-close-x').addEventListener('click', closeModal);

  // Chiudi su click overlay
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  // Chiudi su Escape
  const escHandler = (e) => {
    if (e.key === 'Escape') {
      closeModal();
      document.removeEventListener('keydown', escHandler);
    }
  };
  document.addEventListener('keydown', escHandler);
}

function closeModal() {
  const overlay = $('#modal-overlay');
  if (overlay) overlay.remove();
}

// ─── Avvio ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
