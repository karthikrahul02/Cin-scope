import { CLASS_CODES, EARLIEST_PLAUSIBLE_YEAR, STATE_CODES } from './data';

export type IdType = 'CIN' | 'LLPIN' | 'Unknown';
export type Status = 'valid' | 'notes' | 'invalid';

/** One decoded piece of an identifier. */
export interface Part {
  key: 'listing' | 'industry' | 'state' | 'year' | 'class' | 'regno' | 'series' | 'serial';
  label: string;
  value: string;
  meaning: string;
  ok: boolean;
}

export interface Result {
  /** What the user typed (trimmed, truncated for display if very long). */
  input: string;
  /** Normalised form; used to detect duplicates. */
  canonical: string;
  type: IdType;
  /** valid = structurally fine; notes = fine but worth a look; invalid = fails a rule. */
  status: Status;
  parts: Part[];
  errors: string[];
  warnings: string[];
  /** Informational only (e.g. how the input was normalised). Does not affect status. */
  notices: string[];
  /** How many times this identifier appeared in the batch. */
  count: number;
}

export const LIMITS = { maxLines: 10_000, maxLineLength: 100, maxChars: 1_000_000 };

const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF]/g;
const DASHES = /[\u2010-\u2015\u2212]/g;

/** Strip invisible characters and all whitespace, unify dashes, upper-case ASCII. */
export function normalise(raw: string): string {
  const s = raw.replace(INVISIBLE, '').replace(DASHES, '-').replace(/\s+/g, '');
  // Don't upper-case non-ASCII: 'ß' -> 'SS' would turn invalid input into something that passes.
  return /[^\x00-\x7F]/.test(s) ? s : s.toUpperCase();
}

/** Characters that separate identifiers when pasted: newline, comma, semicolon, tab. */
export const SEPARATORS = /[\r\n,;\t]+/;

interface Kind {
  type: IdType;
  hint?: string;
}

/** Decide which validator an identifier should go to. Looks at shape only. */
function classify(n: string): Kind {
  if (/^[A-Z]{3}-?\d{4}$/.test(n)) return { type: 'LLPIN' };
  if (n.length === 21) return { type: 'CIN' };
  if (/^\d{8}$/.test(n)) return { type: 'Unknown', hint: 'This looks like a DIN (8 digits), not a CIN or LLPIN.' };
  if (/^[A-Z]{5}\d{4}[A-Z]$/.test(n)) return { type: 'Unknown', hint: 'This looks like a PAN, not a CIN or LLPIN.' };
  if (/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(n)) {
    return { type: 'Unknown', hint: 'This looks like a GSTIN, not a CIN or LLPIN.' };
  }
  if (/^[A-Z]{1,4}-?\d{1,6}$/.test(n)) return { type: 'LLPIN' };
  if (/^[LU][A-Z0-9]{9,30}$/.test(n)) return { type: 'CIN' };
  return { type: 'Unknown' };
}

interface Outcome {
  parts: Part[];
  errors: string[];
  warnings: string[];
  canonical: string;
}

function validateCin(n: string, now: Date): Outcome {
  const out: Outcome = { parts: [], errors: [], warnings: [], canonical: n };
  if (n.length !== 21) {
    const hint = n.length < 21 ? ' Check for a missing character.' : ' Check for an extra character.';
    out.errors.push(`A CIN has exactly 21 characters; this has ${n.length}.${hint}`);
    return out;
  }
  const listing = n[0];
  const industry = n.slice(1, 6);
  const state = n.slice(6, 8);
  const year = n.slice(8, 12);
  const cls = n.slice(12, 15);
  const reg = n.slice(15);

  const listingOk = listing === 'L' || listing === 'U';
  out.parts.push({
    key: 'listing', label: 'Listing status', value: listing, ok: listingOk,
    meaning: listingOk ? (listing === 'L' ? 'Listed on a stock exchange' : 'Unlisted') : 'Not a valid listing status',
  });
  if (!listingOk) out.errors.push(`Position 1 (listing status) must be L or U; found "${listing}".`);

  const industryOk = /^\d{5}$/.test(industry);
  out.parts.push({
    key: 'industry', label: 'Industry code', value: industry, ok: industryOk,
    meaning: industryOk ? 'Industry classification (NIC-based); description not looked up' : 'Not a 5-digit code',
  });
  if (!industryOk) out.errors.push(`Positions 2-6 (industry code) must be 5 digits; found "${industry}".`);

  const stateFormatOk = /^[A-Z]{2}$/.test(state);
  const stateInfo = stateFormatOk ? STATE_CODES[state] : undefined;
  let stateMeaning = 'Not a two-letter code';
  if (stateInfo) {
    stateMeaning = `${stateInfo.name} (ROC jurisdiction${stateInfo.note ? `; ${stateInfo.note}` : ''}${stateInfo.unverified ? '; unconfirmed' : ''})`;
  } else if (stateFormatOk) {
    stateMeaning = 'Not in our reference table';
    out.warnings.push(`State code "${state}" is not in our reference table. It may be new, or mistyped; check it against MCA records.`);
  }
  out.parts.push({ key: 'state', label: 'State / ROC code', value: state, meaning: stateMeaning, ok: stateFormatOk });
  if (!stateFormatOk) out.errors.push(`Positions 7-8 (state code) must be two letters; found "${state}".`);

  const yearFormatOk = /^\d{4}$/.test(year);
  const yearNum = yearFormatOk ? Number(year) : NaN;
  const thisYear = now.getFullYear();
  const yearOk = yearFormatOk && yearNum <= thisYear;
  out.parts.push({
    key: 'year', label: 'Incorporation year', value: year, ok: yearOk,
    meaning: yearOk ? `Incorporated in ${year}` : yearFormatOk ? 'Year is in the future' : 'Not a 4-digit year',
  });
  if (!yearFormatOk) out.errors.push(`Positions 9-12 (incorporation year) must be 4 digits; found "${year}".`);
  else if (yearNum > thisYear) out.errors.push(`Incorporation year ${year} is in the future.`);
  else if (yearNum < EARLIEST_PLAUSIBLE_YEAR) out.warnings.push(`Incorporation year ${year} is unusually early; check it.`);

  const classInfo = CLASS_CODES[cls];
  out.parts.push({
    key: 'class', label: 'Company class', value: cls, ok: !!classInfo,
    meaning: classInfo ? `${classInfo.label}${classInfo.unverified ? ' (unconfirmed)' : ''}` : 'Not a known company class',
  });
  if (!classInfo) {
    out.errors.push(`Positions 13-15 (company class) "${cls}" is not a known class code (${Object.keys(CLASS_CODES).join(', ')}).`);
  }

  const regOk = /^\d{6}$/.test(reg);
  out.parts.push({
    key: 'regno', label: 'Registration number', value: reg, ok: regOk,
    meaning: regOk ? 'Registration number issued by the ROC' : 'Not a 6-digit number',
  });
  if (!regOk) out.errors.push(`Positions 16-21 (registration number) must be 6 digits; found "${reg}".`);
  else if (reg === '000000') out.warnings.push('Registration number 000000 is unusual; check it.');

  if (listingOk && listing === 'L' && classInfo?.private) {
    out.warnings.push(`Listed (L) with a private-company class (${cls}) is unusual; private companies cannot be listed.`);
  }
  return out;
}

function validateLlpin(n: string): Outcome {
  const out: Outcome = { parts: [], errors: [], warnings: [], canonical: n };
  const m = /^([A-Z]*)-?(\d*)$/.exec(n);
  const letters = m ? m[1] : '';
  const digits = m ? m[2] : '';
  const lettersOk = letters.length === 3;
  const digitsOk = digits.length === 4;
  out.parts.push({
    key: 'series', label: 'Series', value: letters, ok: lettersOk,
    meaning: lettersOk ? 'Three-letter series prefix' : 'Should be 3 letters',
  });
  out.parts.push({
    key: 'serial', label: 'Serial', value: digits, ok: digitsOk,
    meaning: digitsOk ? 'Four-digit serial. LLPINs are allotted in sequence and carry no coded information' : 'Should be 4 digits',
  });
  if (!lettersOk) out.errors.push(`An LLPIN needs exactly 3 letters before the hyphen; found ${letters.length}.`);
  if (!digitsOk) out.errors.push(`An LLPIN needs exactly 4 digits after the hyphen; found ${digits.length}.`);
  if (lettersOk && digitsOk) out.canonical = `${letters}-${digits}`;
  return out;
}

/** Validate one identifier. Pure and synchronous; `now` is injectable for tests. */
export function validateIdentifier(raw: string, now: Date = new Date()): Result {
  const trimmed = raw.trim();
  const result: Result = {
    input: trimmed.length > 80 ? `${trimmed.slice(0, 80)}…` : trimmed,
    canonical: trimmed,
    type: 'Unknown',
    status: 'invalid',
    parts: [],
    errors: [],
    warnings: [],
    notices: [],
    count: 1,
  };

  if (trimmed.length > LIMITS.maxLineLength) {
    result.errors.push(`This entry is ${trimmed.length.toLocaleString('en-IN')} characters long; no CIN or LLPIN is that long.`);
    return result;
  }

  const n = normalise(trimmed);
  result.canonical = n;
  if (!n) {
    result.errors.push('Empty entry.');
    return result;
  }

  const { type, hint } = classify(n);
  result.type = type;

  if (type === 'CIN' || type === 'LLPIN') {
    const o = type === 'CIN' ? validateCin(n, now) : validateLlpin(n);
    Object.assign(result, { parts: o.parts, errors: o.errors, warnings: o.warnings, canonical: o.canonical });
    if (result.canonical !== trimmed) result.notices.push(`Read as ${result.canonical} (normalised from "${result.input}").`);
  } else {
    const bad = /[^A-Z0-9-]/.exec(n);
    result.errors.push(
      hint ??
        (bad
          ? `Contains a character that is not a letter, digit or hyphen: ${JSON.stringify(bad[0])}.`
          : 'Not recognised as a CIN (21 characters) or an LLPIN (format AAA-1234).'),
    );
  }

  result.status = result.errors.length ? 'invalid' : result.warnings.length ? 'notes' : 'valid';
  return result;
}
