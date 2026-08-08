/**
 * diceParser.js
 * Parsing and resolution of dice expressions within text strings.
 * 
 * Supports expressions like: d6, 1d4, 2d6+1, 3d8-2, d100
 */

const DICE_REGEX = /(\d*)d(\d+)([+-]\d+)?/gi;

/**
 * Roll a single random integer between min and max (inclusive).
 */
function rollSingle(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Roll a single dice expression.
 * @param {string} expr - e.g. "2d6+1"
 * @returns {{ result: number, details: { count: number, sides: number, modifier: number, rolls: number[], expression: string } }}
 */
export function roll(expr) {
  const match = expr.trim().match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if (!match) {
    return { result: 0, details: { count: 0, sides: 0, modifier: 0, rolls: [], expression: expr } };
  }

  const count = match[1] ? parseInt(match[1], 10) : 1;
  const sides = parseInt(match[2], 10);
  const modifier = match[3] ? parseInt(match[3], 10) : 0;

  const rolls = [];
  for (let i = 0; i < count; i++) {
    rolls.push(rollSingle(1, sides));
  }

  const sum = rolls.reduce((a, b) => a + b, 0) + modifier;

  return {
    result: sum,
    details: {
      count,
      sides,
      modifier,
      rolls,
      expression: expr.trim()
    }
  };
}

/**
 * Roll the table die (e.g. "d20" -> number between 1 and 20).
 * @param {string} diceType - e.g. "d20", "d100"
 * @returns {number}
 */
export function rollTable(diceType) {
  const match = diceType.trim().match(/^d(\d+)$/i);
  if (!match) return 1;
  const sides = parseInt(match[1], 10);
  return rollSingle(1, sides);
}

/**
 * Check if a text string contains dice expressions.
 * @param {string} text
 * @returns {boolean}
 */
export function hasDice(text) {
  DICE_REGEX.lastIndex = 0;
  return DICE_REGEX.test(text);
}

/**
 * Find and resolve ALL dice expressions in a string.
 * @param {string} text - e.g. "1d4 goblin e 1d2 orchi"
 * @returns {{ original: string, resolved: string, rolls: Array }}
 */
export function resolve(text) {
  const rolls = [];
  let resolved = text;

  // We need a fresh regex each time to avoid lastIndex issues
  const regex = /(\d*)d(\d+)([+-]\d+)?/gi;
  const matches = [];
  let m;

  while ((m = regex.exec(text)) !== null) {
    matches.push({
      fullMatch: m[0],
      index: m.index,
      count: m[1] ? parseInt(m[1], 10) : 1,
      sides: parseInt(m[2], 10),
      modifier: m[3] ? parseInt(m[3], 10) : 0
    });
  }

  // Process matches in reverse order to preserve indices
  for (let i = matches.length - 1; i >= 0; i--) {
    const mt = matches[i];
    const rollResult = roll(mt.fullMatch);
    rolls.unshift(rollResult);
    resolved = resolved.substring(0, mt.index) + rollResult.result + resolved.substring(mt.index + mt.fullMatch.length);
  }

  return {
    original: text,
    resolved,
    rolls
  };
}

/**
 * Format a breakdown of dice rolls for display.
 * @param {Array} rolls - Array of roll result objects
 * @returns {string}
 */
export function formatBreakdown(rolls) {
  if (!rolls || rolls.length === 0) return '';
  return rolls.map(r => {
    const d = r.details;
    let s = `${d.expression}: [${d.rolls.join(', ')}]`;
    if (d.modifier !== 0) {
      s += ` ${d.modifier > 0 ? '+' : ''}${d.modifier}`;
    }
    s += ` = ${r.result}`;
    return s;
  }).join('  |  ');
}

/**
 * Get the max value of a dice type string.
 * @param {string} diceType - e.g. "d20"
 * @returns {number}
 */
export function getDiceMax(diceType) {
  const match = diceType.trim().match(/^d(\d+)$/i);
  return match ? parseInt(match[1], 10) : 0;
}
