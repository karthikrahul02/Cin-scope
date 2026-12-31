import { Component, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { processBatch, splitEntries, type Summary } from './engine/batch';
import { toCsv } from './engine/csv';
import type { Result } from './engine/validate';
import { ResultRow, SummaryBar } from './components';

const EXAMPLE = [
  'L17110MH1973PLC019786',
  'U12345KA2020PTC123456',
  'U12345ZZ2020PTC123456',
  'U12345KA2020PTC12345',
  'AAA-1234',
  'aaa1234',
  'AA-1234',
].join('\\n');

const PAGE = 200;

type View =
  | { kind: 'empty' }
  | { kind: 'processing'; done: number; total: number }
  | { kind: 'done'; results: Result[]; summary: Summary }
  | { kind: 'error' };

type Filter = 'all' | 'valid' | 'invalid';

function downloadCsv(results: Result[]) {
  const blob = new Blob([toCsv(results)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cin-llpin-results.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Banner({ s }: { s: Summary }) {
  let tone = 'ok';
  let text: string;
  if (s.valid === 0) {
    tone = 'bad';
    text = `None of the ${s.total} identifiers passed. The reason for each is listed below.`;
  } else if (s.invalid > 0) {
    tone = 'warn';
    text = `${s.valid} of ${s.total} identifiers pass the structural checks; ${s.invalid} need attention.`;
  } else if (s.withNotes > 0) {
    text = `All ${s.total} identifiers pass the structural checks. ${s.withNotes} carry notes worth reading.`;
  } else {
    text = s.total === 1 ? 'This identifier passes the structural checks.' : `All ${s.total} identifiers pass the structural checks.`;
  }
  return <p className={`banner banner-${tone}`} role="status">{text}</p>;
}

function Guide() {
  return (
    <div className="guide">
      <h2>Results appear here</h2>
      <p>Paste your list on the left and choose <strong>Check identifiers</strong>. Each entry is classified, checked part by part, and decoded.</p>
      <dl className="formats">
        <div><dt>CIN</dt><dd>21 characters, for example <code>L17110MH1973PLC019786</code></dd></div>
        <div><dt>LLPIN</dt><dd>3 letters, a hyphen and 4 digits, for example <code>AAA-1234</code></dd></div>
      </dl>
      <h3>How to read a result</h3>
      <ul className="legend">
        <li><span className="badge badge-valid"><span aria-hidden="true">✓</span> Valid</span> The format and every part pass.</li>
        <li><span className="badge badge-notes"><span aria-hidden="true">!</span> Valid with notes</span> The format passes, but something is unusual and worth checking.</li>
        <li><span className="badge badge-invalid"><span aria-hidden="true">✕</span> Invalid</span> A rule fails. The message says which part and why.</li>
      </ul>
    </div>
  );
}

function Checker() {
  const [text, setText] = useState('');
  const [view, setView] = useState<View>({ kind: 'empty' });
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(PAGE);
  const runId = useRef(0);
  const resultsRef = useRef<HTMLElement>(null);

  const entryCount = useMemo(() => splitEntries(text).length, [text]);

  async function check() {
    const id = ++runId.current;
    setFieldError(null);
    setFilter('all');
    setShown(PAGE);
    setView({ kind: 'processing', done: 0, total: entryCount });
    try {
      const out = await processBatch(text, {
        onProgress: (done, total) => { if (id === runId.current) setView({ kind: 'processing', done, total }); },
      });
      if (id !== runId.current) return;
      if (!out.ok) {
        setFieldError(out.error);
        setView({ kind: 'empty' });
        return;
      }
      setView({ kind: 'done', results: out.results, summary: out.summary });
      requestAnimationFrame(() => {
        resultsRef.current?.focus({ preventScroll: true });
        if (window.matchMedia('(max-width: 959px)').matches) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      console.error(err);
      if (id === runId.current) setView({ kind: 'error' });
    }
  }

  function clear() {
    runId.current++;
    setText('');
    setFieldError(null);
    setView({ kind: 'empty' });
  }

  const results = view.kind === 'done' ? view.results : [];
  const filtered = useMemo(
    () => results.filter((r) => filter === 'all' || (filter === 'invalid' ? r.status === 'invalid' : r.status !== 'invalid')),
    [results, filter],
  );
  const busy = view.kind === 'processing';

  return (
    <div className="grid">
      <section className="panel input-panel" aria-labelledby="in-h">
        <h2 id="in-h">Identifiers</h2>
        <label htmlFor="ids" className="hint">One per line. CINs and LLPINs can be mixed.</label>
        <textarea
          id="ids"
          value={text}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder={'L17110MH1973PLC019786\\nAAA-1234'}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? 'ids-err' : 'ids-count'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !busy) void check(); }}
        />
        <p id="ids-count" className="fine">{entryCount === 0 ? 'No entries yet.' : `${entryCount.toLocaleString('en-IN')} ${entryCount === 1 ? 'entry' : 'entries'} ready.`}</p>
        {fieldError && <p id="ids-err" className="field-error" role="alert">{fieldError}</p>}
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => void check()} disabled={busy}>
            {busy ? 'Checking…' : 'Check identifiers'}
          </button>
          <button type="button" className="btn" onClick={() => { setText(EXAMPLE); setFieldError(null); }} disabled={busy}>Load example</button>
          <button type="button" className="btn quiet" onClick={clear} disabled={text === '' && view.kind === 'empty'}>Clear</button>
        </div>
      </section>

      <section className="panel results-panel" aria-labelledby="out-h" ref={resultsRef} tabIndex={-1}>
        <h2 id="out-h" className="sr-only">Results</h2>
        {view.kind === 'empty' && <Guide />}

        {view.kind === 'processing' && (
          <div className="processing" role="status" aria-live="polite">
            <p>Checking {view.done.toLocaleString('en-IN')} of {view.total.toLocaleString('en-IN')}</p>
            <progress max={view.total} value={view.done} />
          </div>
        )}

        {view.kind === 'error' && (
          <div className="error-state" role="alert">
            <h3>The check could not finish</h3>
            <p>Something went wrong in the page, and none of your entries were lost. Try again; if it keeps happening, reload the page and paste the list again.</p>
            <button type="button" className="btn primary" onClick={() => void check()}>Try again</button>
          </div>
        )}

        {view.kind === 'done' && (
          <>
            <Banner s={view.summary} />
            <SummaryBar s={view.summary} />
            <div className="toolbar">
              <div className="filters" role="group" aria-label="Filter results">
                {(['all', 'valid', 'invalid'] as Filter[]).map((f) => (
                  <button key={f} type="button" className="filter" aria-pressed={filter === f} onClick={() => { setFilter(f); setShown(PAGE); }}>
                    {f === 'all' ? `All ${view.summary.total}` : f === 'valid' ? `Valid ${view.summary.valid}` : `Invalid ${view.summary.invalid}`}
                  </button>
                ))}
              </div>
              <button type="button" className="btn" onClick={() => downloadCsv(view.results)}>Download CSV</button>
            </div>
            {filtered.length === 0 ? (
              <p className="fine">No {filter} identifiers in this batch.</p>
            ) : (
              <ul className="rows">
                {filtered.slice(0, shown).map((r) => <ResultRow key={r.canonical} r={r} />)}
              </ul>
            )}
            {filtered.length > shown && (
              <button type="button" className="btn more" onClick={() => setShown((n) => n + PAGE)}>
                Show {Math.min(PAGE, filtered.length - shown)} more ({filtered.length - shown} remaining)
              </button>
            )}
          </>
        )}

        <p className="scope">
          This is a structural check. It does not confirm that a company or LLP is registered, or whether it is active. Confirm both on the MCA portal.
        </p>
      </section>
    </div>
  );
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="panel error-state" role="alert">
        <h2>This page hit a problem</h2>
        <p>Reload the page to start again.</p>
        <button type="button" className="btn primary" onClick={() => location.reload()}>Reload</button>
      </div>
    );
  }
}

export default function App() {
  return (
    <div className="wrap">
      <header className="site">
        <p className="brand">CIN &amp; LLPIN Checker</p>
        <h1>Check Indian company and LLP identifiers in bulk</h1>
        <p className="lede">
          Paste CINs and LLPINs, one per line. Each is checked part by part and decoded. Everything runs in your browser, so client lists are never uploaded.
        </p>
      </header>
      <main>
        <Boundary><Checker /></Boundary>
      </main>
      <footer className="site-foot">
        Reference tables are compiled from public sources and may lag MCA changes.
      </footer>
    </div>
  );
}
