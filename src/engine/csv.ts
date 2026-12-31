import type { Part, Result } from './validate';

const COLUMNS = ['Original', 'Identifier', 'Type', 'Status', 'Occurrences', 'Listing status', 'Industry code',
  'State code', 'Incorporation year', 'Company class', 'Registration number', 'LLPIN series', 'LLPIN serial', 'Errors', 'Warnings'];

const PART_KEYS: Part['key'][] = ['listing', 'industry', 'state', 'year', 'class', 'regno', 'series', 'serial'];

/** Quote a cell, and defuse spreadsheet formulas (a pasted "=HYPERLINK(...)" must not execute in Excel). */
export function cell(value: string | number): string {
  let s = String(value);
  if (/^[=+\-@\\t\\r]/.test(s)) s = `'${s}`;
  return /[",\\n\\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(results: Result[]): string {
  const rows = results.map((r) => {
    const byKey = new Map(r.parts.map((p) => [p.key, p.value]));
    return [
      r.input, r.canonical, r.type, r.status, r.count,
      ...PART_KEYS.map((k) => byKey.get(k) ?? ''),
      r.errors.join(' | '), r.warnings.join(' | '),
    ].map(cell).join(',');
  });
  return `\\uFEFF${[COLUMNS.map(cell).join(','), ...rows].join('\\r\\n')}\\r\\n`;
}
