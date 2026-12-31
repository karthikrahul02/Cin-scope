import type { Result, Status } from './engine/validate';
import type { Summary } from './engine/batch';

const LABEL: Record<Status, string> = { valid: 'Valid', notes: 'Valid with notes', invalid: 'Invalid' };
const ICON: Record<Status, string> = { valid: '✓', notes: '!', invalid: '✕' };

/** Status is always icon + words, never colour alone. */
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true">{ICON[status]}</span> {LABEL[status]}
    </span>
  );
}

const SHORT: Record<string, string> = {
  listing: 'Listing', industry: 'Industry', state: 'State / ROC', year: 'Year', class: 'Class', regno: 'Reg. no.', series: 'Series', serial: 'Serial',
};

/** The identifier split into its parts, like the ruled boxes on a statutory form. */
function Strip({ r }: { r: Result }) {
  if (r.parts.length === 0) return null;
  return (
    <ol className="strip" aria-label="Decoded parts">
      {r.parts.map((p) => (
        <li key={p.key} className={p.ok ? 'seg' : 'seg seg-bad'}>
          <span className="seg-val">{p.value || '(none)'}</span>
          <span className="seg-label">{SHORT[p.key] ?? p.label}</span>
        </li>
      ))}
    </ol>
  );
}

export function ResultRow({ r }: { r: Result }) {
  const typeLabel = r.type === 'Unknown' ? 'Unrecognised' : r.type;
  return (
    <li className={`row row-${r.status}`}>
      <div className="row-head">
        <code className="id">{r.input}</code>
        <span className="chips">
          <span className="chip">{typeLabel}</span>
          {r.count > 1 && <span className="chip" title="This identifier appeared more than once">×{r.count}</span>}
          <StatusBadge status={r.status} />
        </span>
      </div>
      {(r.errors.length > 0 || r.warnings.length > 0 || r.notices.length > 0) && (
        <ul className="msgs">
          {r.errors.map((m, i) => <li key={`e${i}`} className="msg msg-bad"><span aria-hidden="true">✕</span> {m}</li>)}
          {r.warnings.map((m, i) => <li key={`w${i}`} className="msg msg-warn"><span aria-hidden="true">!</span> {m}</li>)}
          {r.notices.map((m, i) => <li key={`n${i}`} className="msg msg-info">{m}</li>)}
        </ul>
      )}
      <Strip r={r} />
      {r.parts.length > 0 && (
        <details className="meaning">
          <summary>What each part means</summary>
          <dl>
            {r.parts.map((p) => (
              <div key={p.key}>
                <dt>{p.label}</dt>
                <dd><code>{p.value}</code> {p.meaning}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </li>
  );
}

export function SummaryBar({ s }: { s: Summary }) {
  const stats: [string, number, string][] = [
    ['Checked', s.total, ''],
    ['Valid', s.valid, 'ok'],
    ['Invalid', s.invalid, s.invalid ? 'bad' : ''],
    ['CIN', s.cin, ''],
    ['LLPIN', s.llpin, ''],
  ];
  return (
    <>
      <dl className="stats">
        {stats.map(([k, n, tone]) => (
          <div key={k} className={`stat ${tone}`}>
            <dd>{n.toLocaleString('en-IN')}</dd>
            <dt>{k}</dt>
          </div>
        ))}
      </dl>
      {(s.duplicatesMerged > 0 || s.withNotes > 0 || s.unrecognised > 0) && (
        <p className="fine">
          {[
            s.withNotes > 0 && `${s.withNotes} valid ${s.withNotes === 1 ? 'entry has' : 'entries have'} notes to read`,
            s.unrecognised > 0 && `${s.unrecognised} matched neither format`,
            s.duplicatesMerged > 0 && `${s.duplicatesMerged} duplicate ${s.duplicatesMerged === 1 ? 'entry was' : 'entries were'} merged`,
          ].filter(Boolean).join('; ')}.
        </p>
      )}
    </>
  );
}
