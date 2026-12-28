# Testing Report

**Test Date:** 27 December 2026  
**Environment:** Windows, Google Chrome (headless V8 + Blink layout engine).  
**Important Environment Note:** `node.exe` is **not** installed in this local machine's environment, and `python.exe` is an unconfigured Windows Store stub. Therefore `npm test` (`node --test tests/validator.test.js`) was **not** executed via Node CLI in this environment. Instead, the **exact, unmodified `tests/validator.test.js`** file was executed directly in real Google Chrome V8 via `tests/browser-runner.html` using HTML5 import maps (`tests/browser-test-shim.js` and `tests/browser-assert-shim.js`).

---

## 1. Automated Test Suite Results (`tests/validator.test.js`)

| Run | Total Tests | Passed | Failed | Runtime | Engine |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Initial run | 54 | 54 | 0 | `<1 ms`* | Chrome V8 (`browser-runner.html`) |
| Post-fix regression run | **55** | **55** | **0** | `<1 ms`* | Chrome V8 (`browser-runner.html`) |

*\*Headless Chrome's `--virtual-time-budget` mode reports `0 ms` on `performance.now()` inside short synchronous runs. Real wall-clock execution of all 55 tests (including the 1,200-identifier batch test) completed instantaneously inside the headless run.*

### Coverage Breakdown (55 Tests)
- **Input normalization (4 tests):** outer trimming, ASCII-only uppercasing, preserving internal spaces/hyphens, preserving Unicode `ß` length, unchanged flag.
- **Valid CINs (11 tests):** Reliance Industries (`L17110MH1973PLC019786`), Infosys (`L85110KA1981PLC013115` — explicitly verified *not* to mislabel `85110` as health), TCS (`L22210MH1995PLC084781`), unlisted `PTC`, `GOI` (Coal India & NTPC), all 9 other verified company classes (`OPC`, `SGC`, `FTC`, `NPL`, `ULL`, `ULT`, `GAP`, `GAT`, `FLC`), 19th-century historical CINs (`1857`, `1863`, `1871`), current year boundary (`2026`), lowercase padded CIN, 21 standard State/UT codes (including `LA`, `DN`, `PY`, `SK`, `AN`, `LD`), 9 historical/dual-use State codes (`OR`, `OD`, `UR`, `UT`, `TG`, `TS`, `CT`, `CG`, `DD`).
- **CIN warnings / `needs_review` (7 tests):** unrecognized state code (`XX`), disputed codes (`PN`, `UK`), unrecognized classification (`XYZ`), `L` + `OPC` compliance anomaly, pre-1850 year (`1840`), registration number `000000`, foreign entity hints (`F01234` FCRN & `FL00123` FLLPIN).
- **Invalid CINs (12 tests):** 20-char and 22-char lengths without cascading errors, invalid listing status, non-numeric industry code, numeric state code, non-numeric year, future year (`2099`), `0000` and `1750` years, non-letter class code, non-numeric registration number, multiple simultaneous errors on 21-char CIN, internal spaces not auto-removed.
- **LLPIN validation & decoding (8 tests):** standard `AAA-1234` (verifying `Not encoded` / `Not applicable` fields), lowercase padded, `AAA-0000` warning, missing hyphen (`AAA1234`), Unicode en-dash (`AAA–1234`, U+2013), short/long/digit prefix, short/long/letter sequence, multiple hyphens & internal spaces.
- **Empty, special, Unicode, injection & routing (5 tests):** empty/whitespace inputs, HTML/JS injection payloads, Cyrillic lookalike & zero-width space (`U+200B`), special characters & emoji, hyphenated non-LLPIN string (`BAD-ENTRY-1` routed to `Unknown` — regression test added after QA bug catch).
- **Batch processing & duplicates (5 tests):** empty/whitespace batch, Windows CRLF + Unix LF + blank lines preserving 1-based line numbers, duplicate flagging without dropping rows, **1,200 mixed identifiers** batch, `maxLines` safety cap.
- **Export safety (3 tests):** CSV formula-injection neutralization (`=`, `+`, `-`, `@`, leading space), RFC 4180 CSV generation, single-result plain-text clipboard formatting.

---

## 2. Real Chrome End-to-End QA Checks

Executed against `http://127.0.0.1:4173/` using a temporary headless Chrome iframe harness (removed after verification):

- **Console / Runtime errors:** `0` (`errors: []`)
- **Initial empty state:** `liveCount = "0 identifiers entered"`, empty state visible, results hidden — PASS
- **Empty submission:** Alert feedback banner shown cleanly — PASS
- **Load Example:** `14` identifiers (`7` valid, `3` needs review, `4` invalid, `9` CINs, `4` LLPINs, `1` duplicate) — PASS
- **Expand CIN (`L17110MH1973PLC019786`):** 6 segment cards rendered, decoded Maharashtra/1973/019786 fields verified — PASS
- **Expand LLPIN (`AAA-1234`):** `Not encoded` and `Not applicable` displayed honestly — PASS
- **Filters (`Valid`, `Needs Review`, `Invalid`, `All`):** Counts matched summary (`7`, `3`, `4`, `14`) — PASS
- **Stale results banner:** Immediately shown and dimmed on textarea edit; hidden when re-checked or cleared — PASS
- **Clear button:** Resets textarea, live count, stale banner, and returns to empty state — PASS
- **XSS safety (`<script>window.__xss=true;alert(1)</script>`):** `xssExecuted = false`, rendered harmlessly as literal text with `Invalid` badge — PASS
- **Single-item auto-expand & empty filter state:** Single `AAA-1234` auto-expanded; switching to `Invalid` showed empty-filter message and `Show All Results` restored row — PASS
- **Large batch (1,200 lines: 500 CINs, 500 LLPINs, 200 `BAD-ENTRY-N`):**
  - Post-fix count: `500 CINs · 500 LLPINs` (exact!)
  - Initial render capped cleanly at `100` rows (`Showing 100 of 1,200 matching results.`)
  - Clicking `Show 100 More` updated to `200` rows (`Showing 200 of 1,200 matching results.`)
- **Computed contrast colors:** Primary button `rgb(126, 63, 148)` (`#7E3F94`) with `rgb(255, 255, 255)` text (~6.0:1 contrast ratio, WCAG AA compliant).

---

## 3. Responsive Viewport Overflow Measurements

Tested with populated example + Row 1 expanded:

| Viewport Width | `innerWidth` | `docScrollWidth` | Horizontal Overflow? |
| :--- | :---: | :---: | :---: |
| `1440px` | 1440 | 1425 | **No** |
| `1024px` | 1024 | 1009 | **No** |
| `768px` | 768 | 753 | **No** |
| `390px` | 390 | 375 | **No** |
| `320px` | 320 | 305 | **No** |

Screenshots captured and visually inspected for `1440px`, `768px`, `390px`, `320px`, and desktop Format Guide + Footer.

---

## 4. Genuine Bugs Found & Fixed During Testing

1. **Over-broad LLPIN routing in `js/validator.js` (`detectIdentifierKind`):**
   - *Symptom:* In the 1,200-line batch test, `BAD-ENTRY-1` through `BAD-ENTRY-99` (length 11–12, two hyphens) were counted as `LLPIN` (`599 LLPINs` instead of `500`).
   - *Fix:* Tightened dash-based LLPIN routing to match only single-dash `[A-Z0-9]{1,5}-[A-Z0-9]{1,6}` or repeated-dash `[A-Z]{2,4}--+[0-9]{3,5}` shapes.
   - *Verification:* Added regression test in `tests/validator.test.js` (55/55 passed) and re-ran E2E batch (`500 CINs · 500 LLPINs`).

2. **Stale banner always visible despite `hidden` attribute (`css/styles.css`):**
   - *Symptom:* Visual screenshot inspection showed the amber stale-results banner visible immediately after clicking `Load Example` because `.stale-banner { display: flex; }` overrode the browser's default `[hidden] { display: none; }` stylesheet rule.
   - *Fix:* Added global `[hidden] { display: none !important; }` right after the CSS reset.
   - *Verification:* Confirmed hidden cleanly in `shot-v2-1440.png`, `shot-v2-768.png`, and `shot-v2-390.png`, while still displaying correctly when editing after a check.

3. **Right-edge button clip inside desktop table at `768px` (`css/styles.css`):**
   - *Symptom:* In `shot-768.png`, the `Hide` button in the right column of the table was partially clipped inside `.table-wrapper`.
   - *Fix:* Moved the responsive stacked-card breakpoint from `max-width: 767px` to `max-width: 900px` and widened desktop `.col-id` to `245px`.
   - *Verification:* Confirmed clean full-width unclipped card layout at `768px` in `shot-v2-768.png`.

4. **Mobile button wrapping & dangling quote (`css/styles.css`, `js/app.js`):**
   - *Symptom:* On `390px`/`320px`, `Clear` wrapped onto a stray line; on `1440px`, `Entered: "  u72200ka2015ptc082145  "` wrapped its closing quote alone.
   - *Fix:* Stacked `Check Numbers` full-width above a balanced 2-column `Load Example` / `Clear` grid on mobile (`<= 900px`), and removed surrounding quotes from `Entered:` helper text.
   - *Verification:* Visually confirmed in `shot-v2-1440.png`, `shot-v2-768.png`, and `shot-v2-390.png`.

---

## 5. Known Testing Limitations
- **Node.js CLI (`npm test`)** could not be run on this machine because Node.js is not installed. Run `npm test` once Node.js >= 18 is installed.
- **Interactive keyboard Tab focus & live clipboard API (`navigator.clipboard.writeText`)** were not driven interactively because the `chrome_devtools` MCP server was unavailable in this session; `:focus-visible` CSS rules and a `document.execCommand('copy')` fallback are implemented.
- **Real wall-clock millisecond timing** for 1,200 lines was masked as `0 ms` by Chrome headless `--virtual-time-budget`. Test in a normal browser window to measure real wall-clock latency (expected ~2–15 ms).
