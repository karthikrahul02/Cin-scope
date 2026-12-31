# CIN & LLPIN Checker

Paste Indian Corporate Identification Numbers (CINs) and LLP Identification Numbers (LLPINs), one per line. Each is classified, validated part by part, and decoded. Built for CAs, company secretaries, lawyers and compliance teams.

**Everything runs in the browser.** No identifier is sent to a server, which matters when the list is a client's.

## What it does and does not verify

| Level | Status |
|---|---|
| Structural validation: does the identifier follow the format and its component rules? | **Yes** |
| Registry verification: does a registered entity with this number exist? | **No** |
| Current status: is the company or LLP active, struck off, etc.? | **No** |

A structurally valid identifier can still be mistyped (neither format has a check digit) or superseded (a company's CIN changes when its listing status, class or state changes). The UI says this on every screen.

## Features

- Mixed CIN and LLPIN batches, auto-detected; separators: newline, comma, semicolon, tab
- Specific messages per failing part, e.g. `Positions 13-15 (company class) "XYZ" is not a known class code`
- Three statuses: **Valid**, **Valid with notes** (well-formed but unusual), **Invalid**
- Duplicates merged (spelling variants too) with a ×N badge; summary counts unique identifiers
- Lenient input: case, inner whitespace, zero-width characters and Unicode dashes are normalised, with a visible note; a hyphenless LLPIN (`AAA1234`) is accepted
- Recognises DIN, PAN and GSTIN pastes and says so instead of a generic error
- Up to 10,000 entries per check, processed in chunks so the page stays responsive; results paginate 200 at a time
- CSV export (formula-injection safe), Valid/Invalid filter, light and dark themes, keyboard and screen-reader support, reduced-motion respected

## Validation rules

**CIN** (21 characters): `L|U` + 5-digit industry code + 2-letter state/ROC code + 4-digit year + 3-letter class + 6-digit registration number.

| Part | Hard fail | Warning only |
|---|---|---|
| Listing status | not L or U | L with a private class (PTC, OPC, FTC, GAT, ULT) |
| Industry code | not 5 digits | none (description not looked up) |
| State / ROC | not 2 letters | code missing from the reference table |
| Year | not 4 digits, or after the current year | before 1850 |
| Class | not one of the 12 known codes | none |
| Registration no. | not 6 digits | `000000` |

**LLPIN:** `AAA-1234`, three letters, a hyphen, four digits. It carries no coded information, so the tool shows series and serial only.

**Known limits of the reference data** (`src/engine/data.ts`): compiled from public compliance explainers, not an MCA specification. Entries marked `unverified` (LH, TZ, UT, UW state codes; FLC, GAP, GAT class descriptions) have single-source or conflicting descriptions. The state code identifies the ROC *jurisdiction*; it cannot tell, for example, ROC Mumbai from ROC Pune. Verify against MCA master data before relying on these.

## Architecture

```
src/
  engine/          pure TypeScript, no React imports
    data.ts        reference tables (the only place codes live)
    validate.ts    normalise, classify, validate one identifier
    batch.ts       split, dedupe, chunk, summarise
    csv.ts         export
    validate.test.ts
  components.tsx   result row, decoded strip, summary
  App.tsx          input, view states, filtering
```

**Why no backend.** Validation is deterministic and cheap; running it client-side removes hosting, cold starts and a data-handling concern. The engine is isolated so a thin API (FastAPI or Node) can wrap it later. A backend becomes justified when an authoritative registry source is integrated, because that needs credentials that must not ship to the browser. See `DECISIONS.md`.

## Run, test, build

```bash
npm install
npm run dev        # local dev server
npm test           # engine tests
npm run build      # type-check + production build into dist/
```

## Deployment

`dist/` is a static site (`base: './'`), so it can be served from a domain root or a sub-path on any static host or CDN. No environment variables, no secrets.

## Testing: what is and isn't covered

47 automated tests (Vitest) cover the engine: valid and invalid CINs with exact messages, every class code, LLPIN variants, normalisation, unusual characters, DIN/PAN/GSTIN detection, empty and oversized input, duplicates, mixed batches with exact summary counts, a 10,000-entry batch with progress and timing, and CSV escaping.

Not covered by automated tests: the React components and layout. The UI has been type-checked and builds, but visual review at phone, tablet and desktop widths, and a screen-reader pass, still need doing by hand before launch.

## Extending

Add a state or class code in `src/engine/data.ts` and a test. Change a rule in `validate.ts`; every rule has a matching test case in `validate.test.ts`.

## Live demo

Production deployment: https://cinscope-rahul002b-7010s-projects.vercel.app

The demo performs client-side structural validation only. It does not query MCA records or establish whether an entity exists or is currently active.

## Assessment handoff

Place the original, unedited Markdown exports of every relevant AI conversation in [`ai-chats/`](./ai-chats/). See [`ai-chats/README.md`](./ai-chats/README.md) for the export requirement. Do not put summaries or reconstructed transcripts there.
