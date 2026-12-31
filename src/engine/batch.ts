import { LIMITS, SEPARATORS, normalise, validateIdentifier, type Result } from './validate';

export interface Summary {
  /** Non-empty entries read, before duplicates are merged. */
  linesRead: number;
  /** Unique identifiers checked. */
  total: number;
  /** Structurally valid, including those with notes. */
  valid: number;
  /** Subset of `valid` that carry warnings. */
  withNotes: number;
  invalid: number;
  cin: number;
  llpin: number;
  /** Entries that matched neither format. */
  unrecognised: number;
  duplicatesMerged: number;
}

export type BatchOutcome =
  | { ok: true; results: Result[]; summary: Summary }
  | { ok: false; error: string };

export interface BatchOptions {
  now?: Date;
  /** How many identifiers to check before yielding to the browser. */
  chunkSize?: number;
  onProgress?: (done: number, total: number) => void;
}

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export function splitEntries(text: string): string[] {
  return text.split(SEPARATORS).map((s) => s.trim()).filter((s) => normalise(s) !== '');
}

/**
 * Validate a pasted batch. Blank lines are ignored, duplicates are merged (first spelling kept,
 * count recorded), order of first appearance is preserved, and work is chunked so the UI stays responsive.
 */
export async function processBatch(text: string, opts: BatchOptions = {}): Promise<BatchOutcome> {
  if (typeof text !== 'string') return { ok: false, error: 'Input must be text.' };
  if (text.length > LIMITS.maxChars) {
    return { ok: false, error: `That input is too large. The limit is ${LIMITS.maxChars.toLocaleString('en-IN')} characters.` };
  }
  const entries = splitEntries(text);
  if (entries.length === 0) return { ok: false, error: 'Enter at least one CIN or LLPIN, one per line.' };
  if (entries.length > LIMITS.maxLines) {
    return {
      ok: false,
      error: `That is ${entries.length.toLocaleString('en-IN')} entries. The limit is ${LIMITS.maxLines.toLocaleString('en-IN')} per check; split the list and run it in parts.`,
    };
  }

  const chunk = opts.chunkSize ?? 500;
  const now = opts.now ?? new Date();
  const seen = new Map<string, Result>();

  for (let i = 0; i < entries.length; i++) {
    const r = validateIdentifier(entries[i], now);
    const existing = seen.get(r.canonical);
    if (existing) existing.count += 1;
    else seen.set(r.canonical, r);
    if ((i + 1) % chunk === 0 && i + 1 < entries.length) {
      opts.onProgress?.(i + 1, entries.length);
      await yieldToUi();
    }
  }
  opts.onProgress?.(entries.length, entries.length);

  const results = [...seen.values()];
  const summary: Summary = {
    linesRead: entries.length,
    total: results.length,
    valid: 0, withNotes: 0, invalid: 0, cin: 0, llpin: 0, unrecognised: 0,
    duplicatesMerged: entries.length - results.length,
  };
  for (const r of results) {
    if (r.status === 'invalid') summary.invalid++;
    else summary.valid++;
    if (r.status === 'notes') summary.withNotes++;
    if (r.type === 'CIN') summary.cin++;
    else if (r.type === 'LLPIN') summary.llpin++;
    else summary.unrecognised++;
  }
  return { ok: true, results, summary };
}
