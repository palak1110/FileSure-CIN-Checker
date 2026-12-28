# Development Log

Factual record of key decisions, research uncertainties, real issues discovered, and fixes made during development.  
*(Supplementary only — see `ai-chats/README.md` regarding original unedited AI conversations.)*

---

## 1. Research & Design Decisions

1. **No inferred 5-digit NIC industry descriptions:**
   - During research, we cross-checked real active CINs: Infosys (`L85110KA1981PLC013115`) carries `85110` (NIC-2004 health/hospital activities) and TCS (`L22210MH1995PLC084781`) carries `22210` (NIC-2004 printing), despite both being IT services leaders.
   - *Decision:* Display the exact 5-digit NIC code and explain why no description is inferred, avoiding misleading output for CAs and lawyers.

2. **Three-tier State/UT classification instead of binary valid/invalid:**
   - Third-party sources conflicted on `PN` (some cited Maharashtra/ROC Pune, others Punjab) and varied on `UT`/`UR`/`UK`, `TG`/`TS`, `OR`/`OD`, and `CT`/`CG`.
   - *Decision:* Standard active codes (`standard`) and verified legacy/dual-use codes (`historical`, e.g., `OR`, `UR`, `DD`, `TG`, `TS`, `CT`, `CG`, `OD`) remain `valid` (with informational notes for historical/dual codes), while disputed codes (`PN`, `UK`) and unknown 2-letter codes are flagged `needs_review` instead of falsely rejected.

3. **Compliance cross-field checks & foreign identifier hints:**
   - Added `needs_review` warning for `L` + `OPC` (One Person Companies are private single-member entities and cannot list shares).
   - Added `needs_review` routing for `FCRN`/`FLLPIN`-like prefixes (`F01234`, `FL00123`) so foreign entity IDs are explained rather than dismissed as random errors.
   - Set historical year anchor to `1850` (Joint Stock Companies Act, 1850); years `1800`–`1849` trigger `needs_review` and years `< 1800` or `> currentYear` are `invalid`.

4. **Accessible brand purple contrast adjustment:**
   - `#A05CB5` on white button text has contrast slightly under WCAG AA `4.5:1` for normal body-sized text.
   - *Decision:* Used `#7E3F94` for solid primary button fills (~6.0:1 contrast with white text) while retaining `#A05CB5` for decorative accents, borders, focus outlines, and tinted highlights.

5. **ASCII-only uppercasing during normalization:**
   - Used `trimmed.replace(/[a-z]/g, (ch) => ch.toUpperCase())` rather than `.toUpperCase()` so non-ASCII characters (like `ß`) are never silently expanded to ASCII characters or altered in length.

---

## 2. Environment Issues Encountered

- **Node.js not installed locally:** `node --test tests/validator.test.js` returned `node: The term 'node' is not recognized`. `python.exe` also mapped to an unavailable Windows Store stub.
  - *Resolution:* Served the app locally using a temporary PowerShell `System.Net.HttpListener` script in scratch storage, and added `tests/browser-runner.html` with HTML5 import maps (`browser-test-shim.js`, `browser-assert-shim.js`) so the exact unmodified `tests/validator.test.js` executes in real Google Chrome V8.
- **`chrome_devtools` MCP unavailable in session:** The browser subagent reported no registered browser tools.
  - *Resolution:* Used locally installed Google Chrome (`--headless=new`) to execute `tests/browser-runner.html`, run an end-to-end DOM QA harness, check viewport overflow across 5 widths, and capture + visually inspect screenshots via `read_file`.

---

## 3. Genuine Bugs Discovered & Fixed

| Bug | Found By | Fix |
| :--- | :--- | :--- |
| Redundant ternary `r.wasNormalized ? r.normalizedInput : r.normalizedInput` in `js/export.js` | Self-review | Simplified to `r.normalizedInput`. |
| `BAD-ENTRY-1..99` misclassified as `LLPIN` in 1,200-line batch test (`599` instead of `500`) | Real Chrome E2E QA | Tightened hyphen routing inside `detectIdentifierKind()` in `js/validator.js` and added regression test. |
| `.stale-banner { display: flex; }` overrode HTML `[hidden]` attribute, keeping the amber banner permanently visible | Visual screenshot inspection (`shot-1440.png`) | Added global `[hidden] { display: none !important; }` rule in `css/styles.css`. |
| `Hide` button clipped inside table wrapper at `768px` | Visual screenshot inspection (`shot-768.png`) | Changed responsive stacked-card breakpoint from `max-width: 767px` to `max-width: 900px` and widened desktop `.col-id` to `245px`. |
| Stray `Clear` button wrap on mobile & dangling quote on `Entered:` normalization line | Visual screenshot inspection (`shot-390.png`, `shot-1440.png`) | Added balanced mobile action grid (`Check Numbers` full width, `Load Example` + `Clear` 50/50) and removed redundant outer quotes on `Entered:`. |
