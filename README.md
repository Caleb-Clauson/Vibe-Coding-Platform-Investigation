# SignalSafe (Demo)

SignalSafe is a small-business Wi-Fi survey demonstration with measurement entry, coverage maps, Wi-Fi risk assessment, a printable fix report, and before-and-after survey comparisons.

This is a demonstration. It uses sample, demo, or user-entered measurements only. It has no accounts, no database, no external services, and no live Wi-Fi scanning. Readings are saved in the browser's local storage, so they stay on the device where they were entered.

## Current features

- **Navigation** includes Overview, Survey, Map, Extenders, Interference, Findings, Fix Report, and Compare Surveys.
- **Survey section** (complete):
  - Add, edit, and delete Wi-Fi readings.
  - Each reading has a location name, zone (Indoor or Parking Lot), horizontal and vertical map positions (0-100), network name (SSID), access point ID (BSSID), and signal strength in dBm.
  - Inline validation messages explain what to correct before a reading is saved.
  - Deleting asks for confirmation.
  - **Load Demo Survey** replaces the readings with 14 fictional Maple Street Bakery measurements. It preserves the original ten locations and adds examples of business SSID impersonation, staff-network leakage, WEP, and open sensitive-business traffic. Loading again replaces rather than duplicates readings, with confirmation before replacing edited data.
  - An approved access point inventory lists the two access points the fictional business owns.
- **Shared data:** one measurement list is used by every section.
- **Saving:** readings persist across page refreshes using browser local storage. A warning appears if the browser blocks saving.
- **Sample data:** one clearly fictional reading ("SAMPLE: Front lobby (fictional)") is included for first-time testing.

- **Map:** plots each reading on a floor-style map, colored by signal strength (good, fair, or weak). Unrecognized access points appear as diamonds. Each reading is labeled on the map, hovering a reading shows its details, and clicking the map places a "Your location" marker with the estimated signal strength at that spot.
- **Extenders:** estimates indoor placement candidates and suggests device types using the demo catalog's coverage, rated speed, and cost assumptions. Requires valid indoor readings; parking-lot-only surveys prompt users to add indoor measurements.
- **Findings:** shows LOW, MEDIUM, and CRITICAL security and reliability findings, overall assessment, exact issue counts, severity filters, evidence, and issue-specific remediation.
- **Fix Report:** a printable summary of findings, recommended fixes, approved access points, and all readings. Use Print to save it as a PDF.
- **Shared data:** one measurement list is used by every section.
- **Saving:** readings persist across page refreshes using browser local storage. A warning appears if the browser blocks saving.
- **Sample data:** one clearly fictional reading ("SAMPLE: Front lobby (fictional)") is included for first-time testing.

## Workspace overview

The Overview screen guides users through recording, exploring and comparing surveys. It includes current reading/network counts, recent snapshots, a confirmed new-survey action and a fictional demo entry point. The responsive workspace uses desktop sidebar navigation and compact navigation on smaller screens.

Export current readings as a SignalSafe JSON file and import them on another device from Overview. Imports are validated before replacement and require confirmation. Exports contain current readings only, not snapshot history or drafts. Keep exported files as backups before clearing browser data.

## Before-and-after comparisons

Open **Compare Surveys** to save the current readings as a named baseline. Choose **Record follow-up**, enter fresh signal readings for every location, and select **Save and compare**. The comparison preserves the original snapshot and does not replace the active Survey readings. You can also compare two saved snapshots and print the result.

Pairs must have the same coordinates, zone, network name and access point ID. Unmatched or duplicate readings are excluded and counted separately. Positive dB changes mean stronger recorded signal, not a proven speed improvement or proof that a particular change caused it. Fictional readings produce simulated results. Snapshot history is stored only in this browser; follow-up drafts are saved separately for recovery after a page refresh.

Follow-up drafts now recover after a refresh in the same browser. A warning appears if browser storage prevents draft saving. Saving or cancelling a follow-up clears its draft. Comparison bars show the magnitude and direction of recorded changes alongside the precise results table.

This feature adds survey history and measurement comparisons only. Security risk assessment and range-extender placement remain separate teammate features. New workspace code is isolated in `DashboardSection.tsx`, `workspace.css`, and the draft/transfer helpers; navigation integration is in `App.tsx`.

## Extender recommendation behavior

Open **Extenders** after adding indoor measurements. Only readings marked Indoor with valid map coordinates and signal values contribute to this section's coverage estimate, nearest-reading references, and placement suggestions. Outdoor readings remain available in the other sections. An empty survey prompts users to add readings; an outdoor-only survey prompts users to add indoor readings rather than claiming indoor coverage is adequate.

Device selection balances estimated weak-area size, the existing rated-speed heuristic, and relative catalog cost. Smaller coverage needs no longer automatically favor the largest wired model, and cheaper catalog options receive a meaningful cost advantage. Recommendations can differ as the estimated area and signal-lift inputs change.

These are planning estimates based on manually supplied or fictional readings, not verified coverage, throughput, or current shopping advice. The catalog's prices and specifications are illustrative. Wired devices require an ethernet connection; wireless devices need adequate upstream signal. Verify connectivity at a suggested location and re-survey afterward. A few indoor readings do not establish complete floor coverage.

Regression tests cover device-selection variation, outdoor-only and invalid-input rejection, mixed indoor/outdoor surveys, and the corresponding empty-state messages. Run `npm test` and `npm run build` before merging.

### Local development

```
npm install
npm run dev
```

To build for production, run `npm run build`.

For a clean installation and validation, use Node.js 22 or later, `npm ci`, `npm test`, and `npm run build`. The build includes TypeScript checking. No separate lint or type-check script is configured.

## Wi-Fi security risk assessment

The existing `analyzeWifiMeasurements` engine and shared `useMeasurements()` context drive both Findings and Fix Report. `findings` includes stable IDs, severity, evidence basis, affected measurement IDs, location/network/configuration evidence, descriptions, and actionable recommendations. `riskAssessment` provides unique issue counts, the highest applicable severity, and configuration completeness. These results update after adding, editing, deleting, importing, or loading demo readings.

| Risk | Detection rule | Remediation focus |
| --- | --- | --- |
| LOW | Strongest valid approved indoor reading at a location is below -70 dBm (weak), or from -70 through -67 dBm inclusive (fair) | Placement, obstructions, additional approved wired AP if needed; remeasure |
| LOW | Approved AP explicitly intended to cover the parking lot is below -70 dBm outside | Improve intended outdoor coverage; remeasure |
| MEDIUM | BSSID not in approved inventory, without stronger identity evidence | Verify ownership and inventory; remove only if confirmed unauthorized |
| MEDIUM | Approved AP stronger than -67 dBm outside, with outdoor coverage not documented as intended | Review coverage intent, placement and transmit power; remeasure |
| MEDIUM | Reported WPA/TKIP | Disable legacy protection; use WPA3 or WPA2-AES |
| MEDIUM | Guest network reported not isolated; or open public guest service with isolation unassessed | Verify or configure separation from internal resources |
| MEDIUM | Open network without explicit sensitive-business traffic or documented isolated public guest use | Verify purpose/sensitivity; secure business service or isolate public guest service |
| CRITICAL | Unrecognized BSSID uses an approved business SSID | Potential impersonation only; verify identity and isolate only if confirmed unauthorized |
| CRITICAL | Reported WEP | Disable WEP; use WPA3 or WPA2-AES; replace incompatible equipment |
| CRITICAL | Reported open network explicitly carrying sensitive business traffic | Stop sensitive traffic on open service and enable suitable encryption |
| CRITICAL | Administrator explicitly reports unauthorized status AND internal connection, with supporting notes | Administrator-led isolation/removal and evidence review |

WPA2-AES, WPA2-Enterprise, WPA3, and WPA2/WPA3 transition mode are not automatically labeled insecure solely because of their mode. WPA3 can be considered where supported; support is not inferred. An intentionally public open guest network documented as isolated does not generate a critical or open-network finding solely for being open. The inventory marks the existing outdoor guest AP as intended outdoor service, so strong readings from it are not treated as unwanted leakage. Approved SSIDs documented as public guest service do not trigger the business-SSID impersonation rule.

BSSIDs match case-insensitively with surrounding whitespace ignored; SSIDs remain case-sensitive. Identity concerns are mutually exclusive per BSSID: administrator-confirmed internal unauthorized status supersedes suspected impersonation, which supersedes a generic unrecognized finding. Configuration issues remain separate actionable findings. Repeated observations group by issue type and BSSID, while indoor coverage retains the existing strongest-approved-reading-per-location rule. Affected IDs appear once. Counts represent distinct issues, not distinct APs, readings, or confirmed attacks.

### Configuration and saved surveys

Survey adds optional wireless security, network purpose (including explicitly sensitive business traffic), guest isolation, administrator verification, and evidence notes. No passwords are collected. Confirmation of an unauthorized internal AP requires notes documenting both facts. Missing or invalid saved configuration defaults to Unknown, never to Open or WEP. Existing local storage keys, imports, comparison snapshots, coordinates, and map layout remain compatible. Security is never inferred from signal strength, SSID, or BSSID.

An empty survey or a survey with only unassessed security and no findings shows **Insufficient data**, rather than declaring the network safe. Assessed readings without detected issues show **No detected issues**. When findings exist, the overall level is their highest severity; a separate notice discloses missing security/isolation information. Both Findings and the printable Fix Report include these limitations.

Assessment uses fictional or manually supplied data only. It does not independently confirm vulnerabilities, unauthorized access, active attacks, throughput, or channel congestion. Configuration and administrator confirmations are supplied evidence, not scanner results. All information stays in browser local storage; no accounts, backend, database, paid APIs, or live scanning are added.

### Class demonstration

1. Open Survey and load the fictional demo. Review the optional security configuration fields.
2. Open Map to show the existing coverage view and preserved original locations.
3. Open Findings: the demo has **9 distinct findings: 3 CRITICAL, 4 MEDIUM, 2 LOW**. Two neighbor readings remain unassessed for security.
4. Filter CRITICAL and show the suspected business SSID impersonation, WEP, and open sensitive-business examples. Explain that suspected impersonation requires verification.
5. Edit Temporary POS setup to WPA3-Personal. Its open sensitive-business finding disappears; its unrecognized inventory identity still requires review.
6. Open Fix Report, explain prioritized recommendations and assessment limitations, then choose Print report to preview or save a PDF.

The accuracy suite covers thresholds, all security modes, identity evidence, guest isolation, deduplication, counts, sorting, reactive edits, legacy storage, imports, demo reloads, Findings filters, report printing, and existing map/comparison workflows.

## Project structure

- `src/App.tsx`: navigation and section layout.
- `src/context/MeasurementContext.tsx`: shared measurement data and saving.
- `src/data/demoSurvey.ts`: fictional demo readings, approved access point inventory, and demo detection.
- `src/lib/`: validation rules, Wi-Fi analysis, finding presentation, and local storage helpers.
- `src/sections/`: Overview, Survey, Map, Extenders, Interference, Findings, Fix Report, and Compare Surveys.
- `src/survey/`: the reading form, reading list, and approved access point inventory.
- `src/map/`: the floor map drawing.
- `src/findings/`: the finding card shown in Findings and the Fix Report.
- `src/index.css`: app styling.
