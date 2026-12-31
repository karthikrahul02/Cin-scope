# Decision log

Each entry: the decision, the alternatives, and why.

1. **Client-only static app, engine isolated for a future API.** Alternatives: React + FastAPI; client-only with no separation. Chosen because validation needs no server, privacy is a selling point for professionals, and isolation keeps the API option open.
2. **"ROC code" is not a separate CIN field.** The brief listed seven components; a CIN has six. The ROC is derived from the state code, and is shown as part of that field.
3. **Three statuses, not two.** Unknown state codes and unusual combinations are warnings, because rejecting genuine IDs over stale reference data is worse than flagging them. Class codes are a small closed set and fail hard.
4. **LLPIN "decoding" is limited to series and serial.** The format carries no coded information; nothing else is invented.
5. **Lenient input with visible normalisation.** Pasted data from PDFs and Excel contains stray whitespace, case differences and odd dashes. Normalising silently would hide what changed, so a note is shown.
6. **Duplicates merged by canonical form**, counted once in the summary, with a ×N badge.
7. **Limits:** 10,000 entries and 1,000,000 characters per check, 100 characters per entry; over-limit input is rejected with a message rather than silently truncated.
8. **Chunked processing instead of a Web Worker.** Checks are microsecond-scale; yielding every 500 entries keeps the page responsive without extra moving parts.
9. **Industry shown as a code only.** No verified NIC dataset was available, and old CINs use older NIC versions.
10. **CSV export escapes formulas.** Input is untrusted and CSVs are opened in Excel.
11. **Reference data is unverified in places.** Flagged in `data.ts` and the README rather than presented as authoritative.
