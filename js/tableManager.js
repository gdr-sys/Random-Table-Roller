/**
 * tableManager.js
 * Operazioni CRUD per le tabelle randomiche.
 * Persiste tutto in localStorage con chiave 'randomTableRoller_tables'.
 */

import { getDiceMax } from './diceParser.js';

const STORAGE_KEY = 'randomTableRoller_tables';

/**
 * Genera un UUID v4.
 */
function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/**
 * Carica le tabelle da localStorage.
 */
function loadAll() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error('Errore nel caricamento delle tabelle:', e);
    return [];
  }
}

/**
 * Salva le tabelle in localStorage.
 */
function saveAll(tables) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tables));
}

/**
 * Ottieni tutte le tabelle.
 * @returns {Array}
 */
export function getAll() {
  return loadAll();
}

/**
 * Ottieni una singola tabella per ID.
 * @param {string} id
 * @returns {Object|null}
 */
export function getById(id) {
  const tables = loadAll();
  return tables.find(t => t.id === id) || null;
}

/**
 * Salva una tabella. Crea se nuova, aggiorna se esistente.
 * @param {Object} table
 * @returns {Object} La tabella salvata
 */
export function save(table) {
  const tables = loadAll();
  const now = new Date().toISOString();

  if (!table.id) {
    // Nuova tabella
    table.id = uuid();
    table.createdAt = now;
    table.updatedAt = now;
    tables.push(table);
  } else {
    // Aggiorna esistente
    const idx = tables.findIndex(t => t.id === table.id);
    table.updatedAt = now;
    if (idx >= 0) {
      table.createdAt = tables[idx].createdAt;
      tables[idx] = table;
    } else {
      table.createdAt = now;
      tables.push(table);
    }
  }

  saveAll(tables);
  return table;
}

/**
 * Elimina una tabella per ID.
 * @param {string} id
 * @returns {boolean}
 */
export function remove(id) {
  const tables = loadAll();
  const idx = tables.findIndex(t => t.id === id);
  if (idx >= 0) {
    tables.splice(idx, 1);
    saveAll(tables);
    return true;
  }
  return false;
}

/**
 * Ottieni tutti i tag unici da tutte le tabelle, ordinati.
 * @returns {string[]}
 */
export function getAllTags() {
  const tables = loadAll();
  const tagSet = new Set();
  tables.forEach(t => {
    if (t.tags && Array.isArray(t.tags)) {
      t.tags.forEach(tag => {
        if (tag.trim()) tagSet.add(tag.trim());
      });
    }
  });
  return [...tagSet].sort((a, b) => a.localeCompare(b));
}

/**
 * Ottieni tabelle filtrate per tag.
 * @param {string} tag
 * @returns {Array}
 */
export function getByTag(tag) {
  const tables = loadAll();
  return tables.filter(t => t.tags && t.tags.includes(tag));
}

/**
 * Cerca tabelle per nome e tag.
 * @param {string} query
 * @returns {Array}
 */
export function search(query) {
  const tables = loadAll();
  const q = query.toLowerCase().trim();
  if (!q) return tables;
  return tables.filter(t => {
    const nameMatch = t.name.toLowerCase().includes(q);
    const tagMatch = t.tags && t.tags.some(tag => tag.toLowerCase().includes(q));
    return nameMatch || tagMatch;
  });
}

/**
 * Valida un oggetto tabella.
 * @param {Object} table
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validate(table) {
  const errors = [];
  const warnings = [];

  // Nome obbligatorio
  if (!table.name || !table.name.trim()) {
    errors.push('Il nome della tabella è obbligatorio.');
  }

  // Tipo di dado obbligatorio
  if (!table.diceType || !/^d\d+$/i.test(table.diceType)) {
    errors.push('È richiesto un tipo di dado valido (es. d20).');
  }

  // Almeno 1 entry
  if (!table.entries || table.entries.length === 0) {
    errors.push('È richiesta almeno una entry.');
  }

  if (table.entries && table.entries.length > 0) {
    const maxDice = getDiceMax(table.diceType || 'd20');

    table.entries.forEach((entry, i) => {
      const min = parseInt(entry.min, 10);
      const max = parseInt(entry.max, 10);

      if (isNaN(min) || isNaN(max)) {
        errors.push(`Entry ${i + 1}: min e max devono essere numeri.`);
        return;
      }

      if (min > max) {
        errors.push(`Entry ${i + 1}: min (${min}) non può essere maggiore di max (${max}).`);
      }

      if (!entry.text || !entry.text.trim()) {
        errors.push(`Entry ${i + 1}: il testo non può essere vuoto.`);
      }
    });

    // Controlla range sovrapposti
    const sorted = [...table.entries]
      .map((e, i) => ({ ...e, idx: i }))
      .sort((a, b) => parseInt(a.min) - parseInt(b.min));

    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (parseInt(curr.min) <= parseInt(prev.max)) {
        warnings.push(`Range sovrapposti: entry ${prev.idx + 1} (${prev.min}-${prev.max}) e entry ${curr.idx + 1} (${curr.min}-${curr.max}).`);
      }
    }

    // Controlla buchi nei range
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (parseInt(curr.min) > parseInt(prev.max) + 1) {
        warnings.push(`Buco nei range: da ${parseInt(prev.max) + 1} a ${parseInt(curr.min) - 1} non è coperto.`);
      }
    }

    // Controlla copertura completa
    if (sorted.length > 0 && maxDice > 0) {
      const firstMin = parseInt(sorted[0].min);
      const lastMax = parseInt(sorted[sorted.length - 1].max);
      if (firstMin > 1) {
        warnings.push(`Il range non inizia da 1 (inizia da ${firstMin}).`);
      }
      if (lastMax < maxDice) {
        warnings.push(`Il range non copre tutto il dado: max è ${lastMax}, ma ${table.diceType} arriva a ${maxDice}.`);
      }
      if (lastMax > maxDice) {
        warnings.push(`Il range eccede il massimo del dado: max è ${lastMax}, ma ${table.diceType} arriva solo a ${maxDice}.`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Esporta tutte le tabelle come stringa JSON.
 * @returns {string}
 */
export function exportAll() {
  return JSON.stringify({ version: 1, tables: loadAll() }, null, 2);
}

/**
 * Esporta una singola tabella come stringa JSON.
 * @param {string} id
 * @returns {string}
 */
export function exportOne(id) {
  const table = getById(id);
  return table ? JSON.stringify({ version: 1, tables: [table] }, null, 2) : '';
}

/**
 * Converti una tabella in righe CSV.
 */
function tableToCSV(table) {
  const lines = [];
  lines.push(`name,${csvEscape(table.name)}`);
  lines.push(`dice,${table.diceType}`);
  if (table.tags && table.tags.length > 0) {
    lines.push(`tags,${table.tags.join(';')}`);
  }
  lines.push('---');
  table.entries.forEach(e => {
    lines.push(`${e.min},${e.max},${csvEscape(e.text)}`);
  });
  return lines.join('\n');
}

function csvEscape(str) {
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * Esporta tutte le tabelle come stringa CSV.
 * @returns {string}
 */
export function exportAllCSV() {
  const tables = loadAll();
  return tables.map(t => tableToCSV(t)).join('\n===\n');
}

/**
 * Esporta una singola tabella come stringa CSV.
 * @param {string} id
 * @returns {string}
 */
export function exportOneCSV(id) {
  const table = getById(id);
  return table ? tableToCSV(table) : '';
}

/**
 * Importa un array di oggetti tabella.
 * @param {Array} tablesArray
 * @returns {number} Numero di tabelle importate
 */
export function importTables(tablesArray) {
  const existing = loadAll();
  let count = 0;

  tablesArray.forEach(t => {
    // Ogni tabella importata riceve un nuovo ID per evitare conflitti
    t.id = uuid();
    t.createdAt = t.createdAt || new Date().toISOString();
    t.updatedAt = new Date().toISOString();
    t.tags = t.tags || [];
    t.entries = t.entries || [];
    existing.push(t);
    count++;
  });

  saveAll(existing);
  return count;
}

/**
 * Ottieni una tabella di esempio per dimostrazione.
 * @returns {Object}
 */
export function getSampleTable() {
  return {
    name: 'Incontri nella Foresta',
    tags: ['Fantasy', 'Incontri', 'Natura'],
    diceType: 'd20',
    entries: [
      { min: 1, max: 3, text: 'Nulla di interessante' },
      { min: 4, max: 7, text: '1d4 goblin' },
      { min: 8, max: 12, text: '1d6+1 banditi armati' },
      { min: 13, max: 16, text: 'Un mercante con 1d4 muli' },
      { min: 17, max: 19, text: '1d2 orsi inferociti' },
      { min: 20, max: 20, text: 'Un giovane drago (buona fortuna!)' }
    ]
  };
}
