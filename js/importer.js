/**
 * importer.js
 * Importa tabelle da testo JSON o CSV.
 */

/**
 * Rileva il formato del testo in input.
 * @param {string} text
 * @returns {"json"|"csv"|"unknown"}
 */
export function detectFormat(text) {
  const trimmed = text.trim();
  if (!trimmed) return 'unknown';

  // JSON inizia con { o [
  if (trimmed[0] === '{' || trimmed[0] === '[') {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch (e) {
      // Non è JSON valido
    }
  }

  // Rilevamento CSV: cerca righe "name," o "dice," o "---"
  const lines = trimmed.split('\n').map(l => l.trim());
  const hasCSVHeaders = lines.some(l => /^name,/i.test(l) || /^dice,/i.test(l));
  const hasDataSep = lines.some(l => l === '---');

  if (hasCSVHeaders || hasDataSep) {
    return 'csv';
  }

  return 'unknown';
}

/**
 * Parsa testo JSON per importazione.
 * Supporta:
 * - { version: 1, tables: [...] }
 * - [table, table, ...]
 * - { name, entries, ... } (singola tabella)
 * 
 * @param {string} jsonString
 * @returns {{ tables: Array, errors: string[] }}
 */
export function fromJSON(jsonString) {
  const errors = [];
  let tables = [];

  try {
    const data = JSON.parse(jsonString.trim());

    if (Array.isArray(data)) {
      tables = data;
    } else if (data.version && Array.isArray(data.tables)) {
      tables = data.tables;
    } else if (data.name && data.entries) {
      tables = [data];
    } else {
      errors.push('Struttura JSON non riconosciuta. Atteso un array di tabelle o formato { version, tables }.');
    }

    // Valida struttura base
    tables = tables.filter((t, i) => {
      if (!t.name) {
        errors.push(`La tabella all'indice ${i} non ha nome.`);
        return false;
      }
      if (!t.entries || !Array.isArray(t.entries) || t.entries.length === 0) {
        errors.push(`La tabella "${t.name}" non ha entry.`);
        return false;
      }
      // Assicura diceType
      if (!t.diceType) {
        t.diceType = 'd20';
      }
      // Assicura tags come array
      if (!t.tags) {
        t.tags = [];
      } else if (typeof t.tags === 'string') {
        t.tags = t.tags.split(/[;,]/).map(s => s.trim()).filter(Boolean);
      }
      // Assicura che le entry abbiano i tipi corretti
      t.entries = t.entries.map(e => ({
        min: parseInt(e.min, 10) || 1,
        max: parseInt(e.max, 10) || 1,
        text: String(e.text || '')
      }));
      return true;
    });

  } catch (e) {
    errors.push(`JSON non valido: ${e.message}`);
  }

  return { tables, errors };
}

/**
 * Parsa un valore CSV che potrebbe essere quotato.
 */
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

/**
 * Parsa un singolo blocco CSV di una tabella.
 */
function parseCSVBlock(block) {
  const lines = block.split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0)
    .filter(l => !l.startsWith('#')); // Ignora righe di commento
  
  const table = { name: '', diceType: 'd20', tags: [], entries: [] };
  let inEntries = false;
  const errors = [];

  for (const line of lines) {
    if (line === '---') {
      inEntries = true;
      continue;
    }

    if (!inEntries) {
      // Righe header
      const parts = parseCSVLine(line);
      const key = (parts[0] || '').toLowerCase().trim();
      const val = parts.slice(1).join(',').trim();

      switch (key) {
        case 'name':
          table.name = val;
          break;
        case 'dice':
          table.diceType = val.toLowerCase();
          break;
        case 'tags':
          table.tags = val.split(';').map(s => s.trim()).filter(Boolean);
          break;
      }
    } else {
      // Righe entry: min,max,testo
      const parts = parseCSVLine(line);
      if (parts.length >= 3) {
        table.entries.push({
          min: parseInt(parts[0], 10),
          max: parseInt(parts[1], 10),
          text: parts.slice(2).join(',').trim()
        });
      } else if (parts.length === 2) {
        // Solo min e testo (min=max)
        table.entries.push({
          min: parseInt(parts[0], 10),
          max: parseInt(parts[0], 10),
          text: parts[1].trim()
        });
      }
    }
  }

  if (!table.name) {
    errors.push('Il blocco CSV non ha nome.');
  }
  if (table.entries.length === 0) {
    errors.push(`La tabella CSV "${table.name || 'senza nome'}" non ha entry.`);
  }

  return { table, errors };
}

/**
 * Parsa testo CSV per importazione. Tabelle multiple separate da "===" su riga a sé.
 * @param {string} csvString
 * @returns {{ tables: Array, errors: string[] }}
 */
export function fromCSV(csvString) {
  const blocks = csvString.split(/\n===\n/).map(b => b.trim()).filter(Boolean);
  const tables = [];
  const errors = [];

  for (const block of blocks) {
    const result = parseCSVBlock(block);
    errors.push(...result.errors);
    if (result.table.name && result.table.entries.length > 0) {
      tables.push(result.table);
    }
  }

  return { tables, errors };
}

/**
 * Auto-rileva il formato e parsa.
 * @param {string} text
 * @returns {{ tables: Array, errors: string[], format: string }}
 */
export function autoImport(text) {
  const format = detectFormat(text);

  switch (format) {
    case 'json':
      return { ...fromJSON(text), format };
    case 'csv':
      return { ...fromCSV(text), format };
    default:
      return { tables: [], errors: ['Impossibile rilevare il formato. Usa JSON o CSV.'], format: 'unknown' };
  }
}
