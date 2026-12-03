# Performance review — 2026-12-03

## Scope and confidence

Reviewed the current `master` branch at HEAD `0433ef64316fc37dc469992427a3f937d417627f` (2026-11-29). This is a source inspection, not a browser benchmark. No game code was changed and no FPS, frame-time, GPU-memory, or GC measurements were available. Findings below separate directly observed code behavior from performance hypotheses.

## Findings and recommended follow-up

### 1. A* queue limits solve count, not elapsed time

**Evidence:** [src/js/13_ai.js:275-344](../src/js/13_ai.js) defines `MAX_ASTAR_PER_FRAME = 6`. `processPathfindBudgetQueue()` loops until six jobs have been attempted or the queue is empty, calling `findNavigationPath()` for each job. It uses `Array.shift()` to dequeue jobs.

**Verified:** The work limit is a fixed count per invocation; there is no elapsed-time deadline in this function. The direct-clear fast path and per-unit deduplication are already present.

**Risk (not measured):** Six difficult searches may take substantially longer than six easy searches. `shift()` also moves the remaining array entries, which may become measurable with a large backlog.

**Low-risk recommendation:** First instrument per-search duration, total queue-processing duration, queue depth, and jobs solved per frame. If traces show spikes, add a small elapsed-time budget while retaining the six-job hard cap. Consider a head index or deque only if queue operations show up in profiles.

**How to measure:** In a repeatable skirmish, issue group move/attack orders to 40, 80, and 120 ground units on obstacle-heavy and open maps. Record p50/p95/max queue-processing time, queue depth, and frame time. Compare identical runs before and after any change.

### 2. Click selection performs sequential raycasts and rebuilds candidate arrays

**Evidence:** [src/js/13b_input.js:1054-1225](../src/js/13b_input.js) builds the unit mesh array with `filter().map()`, raycasts units, obtains a ground intersection, then builds/raycasts the combined structure array and may subsequently build/raycast world-building and supply-point arrays. The particle-cannon steering branch at lines 1070-1077 performs additional unit and structure raycasts before the normal selection path.

**Verified:** The normal empty-ground path can reach the unit raycast, ground intersection, structure raycast, and supply-point raycast. The code already skips individual recursive raycasts when their candidate arrays are empty.

**Risk (not measured):** On large battles, repeated array construction and sequential raycasts may contribute to pointer-handler latency. This is a plausible profiling target, not proof that this path caused the previously reported 400–500 ms mouse handler.

**Low-risk recommendation:** Add timing marks around each selection stage first. If material, cache candidate mesh arrays and invalidate them only when units/structures are added, removed, or become non-selectable. Avoid a spatial index or behavior change until measurements justify it.

**How to measure:** Record Chrome Performance traces for (a) empty terrain, (b) a unit, (c) a structure, and (d) particle-cannon steering. Repeat with increasing entity counts; compare total handler time and per-stage durations.

### 3. Cannon effects allocate per-effect materials and dispose them at expiry

**Evidence:** [src/js/06_effects.js:383-643](../src/js/06_effects.js) creates new `THREE.SpriteMaterial` instances for impact fireballs, muzzle-flash/cone sprites, side vents, and smoke puffs. Each effect's update callback removes its sprite and calls `mat.dispose()` at expiry. The file already caches procedural sprite textures and shared geometries, and has several `activeFX.length` guards.

**Verified:** These effect paths allocate material objects during effect creation and dispose them when the effect expires. This is not a geometry-allocation problem for these sprite paths.

**Risk (not measured):** Heavy simultaneous firing may create allocation/cleanup churn and GC pressure. A pool is not automatically faster and can increase retained memory or complicate material ownership.

**Low-risk recommendation:** Profile first. If allocation/GC pauses correlate with battle effects, pool sprite objects and reuse a small set of immutable materials per texture/color/blending configuration. Keep the existing active-effect limits and ensure pooled objects are removed from the scene and reset fully.

**How to measure:** Compare a quiet scene and a repeatable artillery battle in Chrome Performance. Inspect allocation sampling, GC events, effect-spawn call stacks, activeFX count, and frame-time p95/max. Track renderer.info.memory before/after repeated battles to catch leaks.

### 4. Selected-unit trajectory lines are updated every animation frame

**Evidence:** [src/js/14_gameLoop.js:462-507](../src/js/14_gameLoop.js) iterates `units` each animation frame. For selected units with a target more than 2.5 units away, it obtains terrain height at the unit and target positions, updates the line position buffer, and calls `computeLineDistances()`.

**Verified:** This work occurs in the render/animation loop and repeats while the unit remains selected and moving.

**Risk (not measured):** With many selected units, repeated terrain sampling and dashed-line distance recomputation may add CPU work.

**Low-risk recommendation:** Measure this block separately. If it is significant, update trajectory geometry only when endpoints change beyond a small threshold or at a lower visual refresh rate (for example 15–30 Hz), while keeping selection feedback responsive.

**How to measure:** Compare frame time with 1, 10, and 30 selected moving units; temporarily instrument this block and record its total/p95 duration. Confirm visual responsiveness before retaining throttling.

### 5. Multiplayer host sync scans entities at 10 Hz; clients interpolate every frame

**Evidence:** [src/js/15_multiplayer.js:1853-1935](../src/js/15_multiplayer.js) rate-limits host snapshots to 100 ms, scans `units` and `enemyUnits`, builds a `Set` of current IDs, compares against snapshot maps, scans structures, and skips unchanged delta packets except keyframes. Client interpolation loops through both unit arrays each invocation. Keyframes are sent every 30 syncs.

**Verified:** The implementation already uses 10 Hz host sync, delta detection, empty-delta suppression, and a bounded interpolation sample buffer (`MP_MAX_ENTITY_SAMPLES = 5`).

**Risk (not measured):** Snapshot scans and temporary Sets/arrays may become noticeable at high entity counts or with multiple peers. The current code does not establish that networking is a present FPS bottleneck.

**Low-risk recommendation:** Add counters/timers for snapshot-build time, serialized packet bytes, changed entities, and interpolation time. Optimize only if these are material in a real multiplayer trace.

**How to measure:** Run host + one client with 40/80/120 moving units. Record snapshot-build duration, bytes/sec, packets/sec, interpolation duration, and host/client frame-time p95/max.

### 6. Rendering settings are known; actual GPU cost is not

**Evidence:** [src/js/02_textures.js:10-50](../src/js/02_textures.js) creates the WebGL renderer with antialiasing, caps initial pixel ratio at 1.5, enables a 2048×2048 shadow map with PCF, and exposes low/medium/high settings. Low disables shadows and uses pixel ratio 1; high allows pixel ratio up to 2 and enables PCF soft shadows.

**Verified:** These are the configured renderer and quality settings.

**Not established:** Source inspection cannot determine draw-call bottlenecks, actual texture/geometry GPU memory, shader cost, fill-rate limits, or whether cloud shadows are expensive on target hardware.

**Low-risk recommendation:** Benchmark the existing quality presets before changing defaults. Capture `renderer.info.render.calls`, triangles, geometries, textures, and GPU frame time where supported. Compare the same camera/map/battle at low, medium, and high quality.

## Prioritized measurement order

1. Selection handler stage timings (also relevant to the previously reported click pause).
2. A* queue duration and backlog under mass orders.
3. Effect allocation/GC during large battles.
4. Trajectory update cost with many selected units.
5. Multiplayer snapshot/interpolation cost under load.
6. GPU frame time and renderer memory across existing quality presets.

## Recent repository changes reviewed

The latest commits at review time were:
- `0433ef6` — artillery barrage balance adjustment (2026-11-29).
- `fc176b2` — cloud-shadow contrast and tank/building death explosion effects (2026-11-29).
- `1d7ac8f` — Tomahawk range parity and AI artillery spotting behavior (2026-11-29).
- `881690f` — victory/elimination conditions (2026-11-28).
- `9c8939c` — keep a safe position when queued A* returns no route (2026-11-28).
- `ec977b3` — A* pathfind budget queue and regression tests (2026-11-27).

The pathfinding queue, selection raycasts, effect allocations, trajectory updates, and multiplayer sync behavior described above were checked against the current source, not inferred from commit messages.

## Explicit non-findings / limitations

- No live browser session or repeatable benchmark was available; no before/after FPS claims are made.
- Draw calls, triangle counts, texture/geometry memory, GPU timings, and actual GC pause durations were not measured.
- Asset-loading behavior and multiplayer network throughput were not exhaustively audited in this pass.
- No source code or gameplay behavior is changed by this review document.
