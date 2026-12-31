import { describe, expect, it } from 'vitest';
import { validateIdentifier as v } from './validate';
import { processBatch } from './batch';
import { cell, toCsv } from './csv';

const NOW = new Date('2026-12-28T00:00:00Z');
const val = (s: string) => v(s, NOW);
const part = (s: string, key: string) => val(s).parts.find((p) => p.key === key);

describe('CIN: valid', () => {
  it('accepts and decodes the brief example', () => {
    const r = val('L17110MH1973PLC019786');
    expect(r.type).toBe('CIN');
    expect(r.status).toBe('valid');
    expect(r.errors).toEqual([]);
    const get = (k: string) => r.parts.find((p) => p.key === k)?.value;
    expect([get('listing'), get('industry'), get('state'), get('year'), get('class'), get('regno')])
      .toEqual(['L', '17110', 'MH', '1973', 'PLC', '019786']);
    expect(part('L17110MH1973PLC019786', 'state')?.meaning).toContain('Maharashtra');
  });
  it('accepts an unlisted private company', () => {
    expect(val('U12345KA2020PTC123456').status).toBe('valid');
  });
  it('accepts every known class code', () => {
    for (const c of ['PTC', 'PLC', 'OPC', 'NPL', 'FTC', 'FLC', 'GOI', 'SGC', 'GAP', 'GAT', 'ULL', 'ULT']) {
      expect(val(`U12345DL2020${c}123456`).errors).toEqual([]);
    }
  });
  it('accepts both Telangana codes', () => {
    expect(val('U12345TS2020PTC123456').status).toBe('valid');
    expect(val('U12345TG2015PTC123456').status).toBe('valid');
  });
  it('accepts the current year but rejects next year', () => {
    expect(val('U12345KA2026PTC123456').status).toBe('valid');
    expect(val('U12345KA2027PTC123456').errors[0]).toContain('in the future');
  });
});

describe('CIN: invalid, with specific messages', () => {
  it.each([
    ['U12345KA2020PTC12345', '21 characters; this has 20'],
    ['U12345KA2020PTC1234567', '21 characters; this has 22'],
    ['X12345KA2020PTC123456', 'listing status) must be L or U'],
    ['U12A45KA2020PTC123456', 'industry code) must be 5 digits'],
    ['U12345K12020PTC123456', 'state code) must be two letters'],
    ['U12345KA20X0PTC123456', 'incorporation year) must be 4 digits'],
    ['U12345KA2020XYZ123456', 'not a known class code'],
    ['U12345KA2020PTC12345A', 'registration number) must be 6 digits'],
  ])('%s', (id, fragment) => {
    const r = val(id);
    expect(r.status).toBe('invalid');
    expect(r.errors.join(' ')).toContain(fragment);
  });
  it('reports every failing component, not just the first', () => {
    const r = val('X12A45K12020XYZ12345A');
    expect(r.errors.length).toBeGreaterThanOrEqual(5);
  });
  it('marks bad components as not ok', () => {
    expect(part('U12345KA2020XYZ123456', 'class')?.ok).toBe(false);
    expect(part('U12345KA2020XYZ123456', 'state')?.ok).toBe(true);
  });
});

describe('CIN: warnings (valid with notes)', () => {
  it('unknown but well-formed state code is a warning, not an error', () => {
    const r = val('U12345ZZ2020PTC123456');
    expect(r.status).toBe('notes');
    expect(r.errors).toEqual([]);
    expect(r.warnings[0]).toContain('reference table');
  });
  it('listed + private class is flagged', () => {
    const r = val('L12345MH2020PTC123456');
    expect(r.status).toBe('notes');
    expect(r.warnings.join(' ')).toContain('private');
  });
  it('listed + GOI is not flagged', () => {
    expect(val('L40101DL1975GOI007966').status).toBe('valid');
  });
  it('very early year and zero registration number are flagged', () => {
    expect(val('U12345MH1800PLC123456').status).toBe('notes');
    expect(val('U12345MH2020PTC000000').status).toBe('notes');
  });
});

describe('LLPIN', () => {
  it('accepts and decodes AAA-1234', () => {
    const r = val('AAA-1234');
    expect(r.type).toBe('LLPIN');
    expect(r.status).toBe('valid');
    expect(r.parts.map((p) => p.value)).toEqual(['AAA', '1234']);
  });
  it.each(['ABC-9999', 'ZZZ-0001'])('accepts %s', (id) => expect(val(id).status).toBe('valid'));
  it('normalises lowercase, missing hyphen and unicode dashes with a notice', () => {
    for (const id of ['aaa-1234', 'AAA1234', 'AAA\u20131234', 'AAA\u22121234', 'AAA - 1234']) {
      const r = val(id);
      expect(r.status).toBe('valid');
      expect(r.canonical).toBe('AAA-1234');
      expect(r.notices[0]).toContain('normalised');
    }
  });
  it.each([
    ['AA-1234', 'exactly 3 letters'],
    ['AAAA-1234', 'exactly 3 letters'],
    ['AAA-123', 'exactly 4 digits'],
    ['AAA-12345', 'exactly 4 digits'],
  ])('rejects %s', (id, fragment) => {
    const r = val(id);
    expect(r.type).toBe('LLPIN');
    expect(r.status).toBe('invalid');
    expect(r.errors.join(' ')).toContain(fragment);
  });
  it('does not treat digits in the letter block as valid', () => {
    expect(val('A1A-1234').status).toBe('invalid');
  });
});

describe('normalisation and odd input', () => {
  it('ignores surrounding whitespace silently', () => {
    const r = val('   U12345KA2020PTC123456\t ');
    expect(r.status).toBe('valid');
    expect(r.notices).toEqual([]);
  });
  it('handles lowercase CINs and strips zero-width / non-breaking characters', () => {
    expect(val('u12345ka2020ptc123456').status).toBe('valid');
    expect(val('U12345KA\u200B2020PTC\u00A0123456').status).toBe('valid');
  });
  it('does not let non-ASCII letters sneak through upper-casing', () => {
    expect(val('AAß-1234').status).toBe('invalid');
  });
  it('catches the letter O typed for zero', () => {
    expect(val('U12345KA2O20PTC123456').errors[0]).toContain('4 digits');
  });
  it('names other identifiers instead of a generic error', () => {
    expect(val('12345678').errors[0]).toContain('DIN');
    expect(val('ABCDE1234F').errors[0]).toContain('PAN');
    expect(val('29ABCDE1234F1Z5').errors[0]).toContain('GSTIN');
  });
  it('rejects garbage safely', () => {
    for (const s of ['hello', '???', '😀😀😀', "'; DROP TABLE x;--", '<script>alert(1)</script>', 'AAA-', '-', '123']) {
      const r = val(s);
      expect(r.status).toBe('invalid');
      expect(r.errors.length).toBeGreaterThan(0);
    }
  });
  it('names the offending character', () => {
    expect(val('U12345KA2020PT@123456!').errors[0]).toContain('"@"');
  });
  it('rejects absurdly long entries without heavy work', () => {
    const r = val('A'.repeat(50_000));
    expect(r.status).toBe('invalid');
    expect(r.input.length).toBeLessThanOrEqual(81);
  });
});

describe('batch', () => {
  it('rejects empty and whitespace-only submissions', async () => {
    for (const t of ['', '   \n\n \t ', '\u200B\u200B']) {
      const out = await processBatch(t);
      expect(out.ok).toBe(false);
    }
  });
  it('rejects non-string input', async () => {
    expect((await processBatch(undefined as unknown as string)).ok).toBe(false);
  });
  it('ignores blank lines, handles CRLF and keeps order', async () => {
    const out = await processBatch('AAA-1234\r\n\r\n\r\nU12345KA2020PTC123456\r\n', { now: NOW });
    if (!out.ok) throw new Error('expected ok');
    expect(out.results.map((r) => r.type)).toEqual(['LLPIN', 'CIN']);
  });
  it('accepts commas, semicolons and tabs as separators', async () => {
    const out = await processBatch('AAA-1234, BBB-2345;CCC-3456\tDDD-4567', { now: NOW });
    if (!out.ok) throw new Error('expected ok');
    expect(out.summary.total).toBe(4);
  });
  it('merges duplicates, including differently written ones, and counts them', async () => {
    const out = await processBatch('AAA-1234\naaa1234\n AAA-1234 \nBBB-1111', { now: NOW });
    if (!out.ok) throw new Error('expected ok');
    expect(out.results).toHaveLength(2);
    expect(out.results[0].count).toBe(3);
    expect(out.results[0].input).toBe('AAA-1234');
    expect(out.summary).toMatchObject({ linesRead: 4, total: 2, duplicatesMerged: 2 });
  });
  it('summarises a mixed batch correctly', async () => {
    const text = [
      'L17110MH1973PLC019786', // valid CIN
      'U12345ZZ2020PTC123456', // CIN with notes
      'U12345KA2020PTC12345',  // invalid CIN
      'AAA-1234',              // valid LLPIN
      'AA-1234',               // invalid LLPIN
      'hello',                 // unrecognised
    ].join('\n');
    const out = await processBatch(text, { now: NOW });
    if (!out.ok) throw new Error('expected ok');
    expect(out.summary).toEqual({
      linesRead: 6, total: 6, valid: 3, withNotes: 1, invalid: 3, cin: 3, llpin: 2, unrecognised: 1, duplicatesMerged: 0,
    });
    expect(out.summary.valid + out.summary.invalid).toBe(out.summary.total);
  });
  it('enforces the line limit with a clear message', async () => {
    const out = await processBatch('AAA-1234\n'.repeat(10_001));
    expect(out).toMatchObject({ ok: false });
    if (!out.ok) expect(out.error).toContain('limit');
  });
  it('enforces the character limit', async () => {
    const out = await processBatch('A'.repeat(1_000_001));
    expect(out.ok).toBe(false);
  });
  it('processes 10,000 distinct identifiers, yields between chunks and reports progress', async () => {
    const lines: string[] = [];
    for (let i = 0; i < 10_000; i++) {
      const a = String.fromCharCode(65 + (i % 26), 65 + (Math.floor(i / 26) % 26), 65 + (Math.floor(i / 676) % 26));
      lines.push(`${a}-${String(i % 10_000).padStart(4, '0')}`);
    }
    const progress: number[] = [];
    const t0 = Date.now();
    const out = await processBatch(lines.join('\n'), { now: NOW, onProgress: (d) => progress.push(d) });
    if (!out.ok) throw new Error('expected ok');
    expect(out.summary.linesRead).toBe(10_000);
    expect(out.summary.invalid).toBe(0);
    expect(progress.length).toBeGreaterThan(5);
    expect(progress[progress.length - 1]).toBe(10_000);
    expect(Date.now() - t0).toBeLessThan(5_000);
  });
});

describe('csv export', () => {
  it('defuses spreadsheet formulas and quotes commas/quotes', () => {
    expect(cell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(cell('+1')).toBe("'+1");
    expect(cell('a,b')).toBe('"a,b"');
    expect(cell('plain')).toBe('plain');
  });
  it('writes a header and one row per result with decoded columns', async () => {
    const out = await processBatch('L17110MH1973PLC019786\nAAA-1234\nbad', { now: NOW });
    if (!out.ok) throw new Error('expected ok');
    const lines = toCsv(out.results).trim().split('\r\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('Incorporation year');
    expect(lines[1]).toContain('L17110MH1973PLC019786,CIN,valid,1,L,17110,MH,1973,PLC,019786');
    expect(lines[2]).toContain('AAA-1234,LLPIN,valid,1,,,,,,,AAA,1234');
    expect(lines[3]).toContain('invalid');
  });
});
