# Project memory

## Product intent & audience

- Wi-Fi signal coverage mapping and optimization tool for indoor spaces.
- Users survey a floor/building, visualize signal strength on a floor map, and receive recommended Wi-Fi extender placements.
- Audience: home users or small-business network optimizers troubleshooting weak coverage.

## Brand personality & voice

- Practical, technical, tool-oriented — focused on actionable signal insights.

## Visual design & UX direction

- Tab-based workspace navigation (existing tabs: "Map"; new tab: "Extenders").
- Floor map is the central visualization; reused across Map and Extender tabs.
- Signal heatmap overlay on floor plan using `heatmapGrid` and `estimateSignalAt`.
- Extender markers rendered on the map with shaded coverage circles.
- Hoverable info panel appears on hovering a marker or its corresponding list item.
- Info panel content: current signal, estimated improvement, weak-spots covered count, nearest reading.
- List-below-map pattern pairs each marker with a selectable list entry.

## Decisions, constraints & rationale

- Framework: Vite + React.
- Extender recommendations auto-derived from survey weak-signal areas — no manual placement.
- Shared signal logic: `estimateSignalAt`, `heatmapGrid`, `WIFI_THRESHOLDS` constants.
- Tab registration flows through `App` and `DashboardSection`; `WorkspaceSection` type union must be extended when adding tabs.
- Imports must stay at top of files; duplicate/unused imports cause build failures and were cleaned up.
- Build must pass after changes.

## Open questions & assumptions

- Exact extender-placement algorithm and threshold values not yet documented.
- Floor map data structure and whether multi-floor support exists is unconfirmed.
- Assumed single-floor context based on current "floor map" terminology.
- No `.bolt/prompt` authoritative instructions exist yet.