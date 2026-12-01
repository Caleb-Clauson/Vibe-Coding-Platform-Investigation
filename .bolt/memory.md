# Project memory

## Product intent & audience

- Wi-Fi signal coverage mapping and optimization tool for indoor spaces.
- Users survey a floor/building, visualize signal strength on a floor map, and receive recommended Wi-Fi extender placements.
- Audience: home users or small-business network optimizers troubleshooting weak coverage.

## Brand personality & voice

- Practical, technical, tool-oriented — focused on actionable signal insights.

## Visual design & UX direction

- Tab-based workspace navigation (existing tabs: "Map"; "Extenders").
- Floor map is the central visualization; reused across Map and Extender tabs.
- Signal heatmap overlay on floor plan using `heatmapGrid` and `estimateSignalAt`.
- Extender markers rendered on the map with shaded coverage circles.
- Hoverable info panel appears on hovering a marker or its corresponding list item.
- Info panel content: current signal, estimated improvement, weak-spots covered count, nearest reading, and now recommended extender type details (model name, price, max speed, wired vs. wireless backhaul, one-line reason).
- List-below-map pattern pairs each marker with a selectable list entry; list now includes an extender-type badge.
- Tooltip and list surface recommended extender type per placement spot.

## Decisions, constraints & rationale

- Framework: Vite + React.
- Extender recommendations auto-derived from survey weak-signal areas — no manual placement.
- Shared signal logic: `estimateSignalAt`, `heatmapGrid`, `WIFI_THRESHOLDS` constants.
- Extender-type recommender added: scores common extender types against spot coverage needs, balancing cost, coverage, and Wi-Fi speed.
- Heuristic: larger dead zones favor wired Wi-Fi 6 mesh nodes; small weak spots favor cheaper range extenders.
- Backhaul type (wired vs. wireless) is a factor in the recommendation.
- Tab registration flows through `App` and `DashboardSection`; `WorkspaceSection` type union must be extended when adding tabs.
- Imports must stay at top of files; duplicate/unused imports cause build failures and were cleaned up.
- Build must pass after changes.

## Open questions & assumptions

- Exact extender-placement algorithm and threshold values not yet documented.
- Extender-type scoring weights and catalog of models not yet documented.
- Threshold distinguishing "large dead zone" from "small weak spot" is not documented.
- Floor map data structure and whether multi-floor support exists is unconfirmed.
- Assumed single-floor context based on current "floor map" terminology.
- No `.bolt/prompt` authoritative instructions exist yet.