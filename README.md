# CIN & LLPIN Checker

CINScope is a browser-based tool for checking and decoding Indian Company Identification Numbers (CINs) and Limited Liability Partnership Identification Numbers (LLPINs) in bulk. It is aimed at people who handle company identifiers as part of compliance and due-diligence work.

**Live app:** https://cinscope-source.vercel.app  
**GitHub:** https://github.com/karthikrahul02/Cin-scope

## What it does

Paste mixed CINs and LLPINs, one per line. The app classifies each entry, checks its structure, explains the result part by part, merges duplicates, and allows the results to be exported as CSV.

- CIN and LLPIN recognition in the same batch.
- Three result states: **Valid**, **Valid with notes**, and **Invalid**.
- Field-level error messages rather than a single generic validation failure.
- CIN decoding: listing status, industry code, state/ROC code, year, company class, and registration number.
- LLPIN display split into its series and serial.
- Case and whitespace normalisation, Unicode dash handling, and visible normalisation notes.
- Duplicate merging with occurrence counts.
- Batch processing in chunks, progress feedback, and pagination for large result sets.
- CSV export with spreadsheet-formula escaping.
- Responsive layout, light/dark system theme support, keyboard affordances, and reduced-motion support.

## Important limitation

This application performs **structural validation only**. It does not query the Ministry of Corporate Affairs (MCA), confirm that an identifier exists, or determine whether a company or LLP is active, struck off, or otherwise current. A structurally valid identifier is not registry verification. Check official MCA records before relying on an identifier.

## Validation model

A CIN has 21 characters:

`L|U` + five-digit industry code + two-letter state/ROC code + four-digit year + three-letter company-class code + six-digit registration number.

| CIN component | Structural rule | Additional handling |
|---|---|---|
| Listing status | Must be `L` or `U` | A listed identifier with a private-company class is flagged as unusual. |
| Industry code | Five digits | The code is shown without an industry-name lookup. |
| State / ROC | Two letters | An unrecognised reference code is shown with a note, not automatically rejected. |
| Incorporation year | Four digits; not in the future | Very early years are flagged. |
| Company class | One of the class codes in the local reference table | Unknown class codes fail validation. |
| Registration number | Six digits | `000000` is flagged as unusual. |

An LLPIN is checked as three letters, a hyphen, and four digits (for example, `AAA-1234`). The tool does not invent a semantic decode for the LLPIN series or serial.

### Reference data caveat

The state and company-class tables are local reference data compiled from public compliance explainers, not an authoritative MCA specification. Some entries are explicitly marked unverified in `src/engine/data.ts`. These tables may lag official changes and should be checked against MCA master data.

## How it is built

This is a React + TypeScript + Vite static application. The validation engine is plain TypeScript and is separate from the React UI:

```
src/
  App.tsx                 main input and result states
  components.tsx          result rows, decoded fields and summary
  styles.css              responsive styling and theme variables
  main.tsx                React entry point
  engine/
    data.ts               local state and company-class reference tables
    validate.ts           normalisation, classification and single-ID rules
    batch.ts              batch splitting, deduplication, chunking and summary
    csv.ts                CSV output and spreadsheet-formula escaping
    validate.test.ts      validation, batch and CSV tests
```

### Why client-side?

The validation rules are deterministic and do not require a server. Keeping the processing in the browser means identifier lists are not sent to a backend. A future integration with an authoritative MCA source would need a separate design, including secure handling of credentials and source availability.

## Run locally

Requires Node.js 24.

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test
npm run typecheck
npm run build
```

The repository defines 47 Vitest test cases covering valid and invalid CINs, all configured class codes, LLPIN formats, input normalisation, unusual input, DIN/PAN/GSTIN recognition, batch limits, duplicate handling, summary counts, progress reporting, and CSV escaping.

The tests focus on the validation engine. The React layout and interactions still need manual browser, responsive, and accessibility review.

## Deployment

The repository is connected to Vercel. Pushes to `main` trigger a deployment. The Vercel build uses:

- Framework: Vite
- Install command: `npm install`
- Build command: `npm run build`
- Output directory: `dist`
- Node.js: 24.x

## Assessment handoff: AI chats

The `ai-chats/` directory is reserved for the original, unedited Markdown exports of the AI conversations used during development. Export each relevant conversation with the requested chat-export tool, put the original `.md` files in that folder, and check that each file contains your own full prompts and the complete AI replies.

**No AI transcript has been fabricated or reconstructed in this repository.** The assessment requires genuine conversation exports. Include the corresponding ChatGPT/Claude share links separately in the submission.
