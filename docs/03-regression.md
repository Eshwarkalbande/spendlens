# Stage 4 · Local regression and privacy checks

This pass used synthetic inputs and the Vite production preview at `/spendlens/`. The browser was Chrome Headless Shell 145.0.7632.77 on Windows, driven by Playwright Core 1.58.2 from a temporary installation. The browser checks below are separate from `npm test`. No validation or final test scoring ran. The categorizer and detector settings are unchanged.

## Workflow and totals

| Check | Observed result |
| --- | --- |
| Default demo | 127 payments totaling ₹2,98,260.20. All six category amounts summed to that total. |
| Category buttons | Clicked every category and paged through every match. IDs, amounts, categories and statuses matched the corresponding analysis rows in order. |
| Flagged amounts | Both flags showed amount, cutoff, multiplier, median and prior count. The insufficient-history button showed all 36 affected payments. Expanded details explained why the amount check was unavailable. |
| Invalid input | A valid row followed by a bad row reported row 3, timestamp and amount_inr. Empty and header-only files reported rows 1 and 2 respectively. Latin-1 and UTF-16 inputs failed the UTF-8 check. Errors left the total, chart, flags and ledger empty. |
| Literal descriptions | `=1+1`, `@cmd`, `<b>probeAmber</b>` and `<img src=probeAmber>` appeared unchanged as text. No formula result, new HTML elements or image requests appeared. |
| Reset and replacement | Replacing a filtered file with a bad one cleared the old results. Reset after both valid and invalid files restored the unfiltered demo, first page, closed details and empty picker. Reload from a local statement returned to the demo. |

The automated totals check regenerates all 90 dev accounts in memory. For each account it compares the six buckets and statement total independently with the original event amounts in integer paise. It also checks the payment count. The existing demo test reconciles each category and its guesses against the filters.

**Known limitation.** Food includes ₹94,875.18 in category guesses out of ₹1,18,207.77 (80.3%). Missing or conflicting clues default to Food. The displayed sum reconciles even when the suggested category is wrong.

## Large-file regression

The original page read files without a size limit and created an element for every error. Chrome's Long Tasks observer recorded a 2,916 ms task for an 8,838,946-byte file with 50,000 invalid amounts and a 1,430 ms task for 25,000 invalid amounts in 938,946 bytes. These are single local observations with files on disk.

The picker now rejects files over 1 MiB before reading them. For smaller files the page shows the first 50 errors and the total error count when truncated. The two fixtures produced a size warning and 50 listed errors respectively, with no partial spending results. The limit applies to browser imports. It does not guarantee a response time for every smaller input.

## Privacy and build

1. Start a fresh browser context. Monitor requests and WebSockets before navigation, with Chrome DevTools Protocol network events as a second check. Allow only local asset GETs during initial load and reload. Use distinctive synthetic filenames and cell text. Open, filter, inspect, replace and reset both valid and invalid files. Repeat with the context offline after load.
2. Watch DevTools DOM Storage mutation events and IndexedDB list and content changes. Count calls to the cookie setter, Cookie Store writes and IndexedDB open/delete before app code runs. Inspect local and session storage, IndexedDB databases, document cookies and browser context cookies at each checkpoint. Check the URL, console and page errors as well.
3. Across 34 checkpoints, there were zero requests from file interactions, zero WebSockets, zero observed storage writes and no stored entries or cookies. The URL stayed fixed. No console messages or uncaught page errors appeared.
4. Inspect `dist/` after `npm run build`. The four files were HTML, CSS, JavaScript and the local SVG. The script embedded the demo CSV once. No other generated transaction IDs, answer-key fields, CSV or JSON assets appeared. The build regression test also checks the Vite module list and static files in a fresh temporary build.

## Keyboard and visual checks

Tab, Shift+Tab, Enter, Space, Escape, typing and selection keys covered the picker, reset, help, category selection, search, filters, details, insufficient history and pagination. Enter opened the file chooser. Automation supplied its file. Focused controls showed a 3 px blue outline. All 25 default controls had names in Chrome's accessibility tree.

Using computed foreground and background colours and relative luminance, heading contrast was 14.21:1, Open CSV 6.16:1, Reset 15.25:1 and the insufficient-history button 6.69:1. The lowest sampled ratio was 4.83:1 for the search placeholder. A 390 × 844 viewport fit without horizontal page overflow and supported category selection and reset.

This pass did not cover a screen reader, native file-dialog navigation, a physical phone, other browser engines or a deployed site. Repeat the privacy checks on the live origin before release.
