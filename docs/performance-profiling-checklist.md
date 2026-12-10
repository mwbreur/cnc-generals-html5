# Performance profiling checklist

Use this checklist before changing rendering, input, simulation, or networking code. Record results on the same machine, browser, map, graphics preset, and game settings when comparing runs.

## Baseline scenarios

| Scenario | Setup |
| --- | --- |
| Idle | Match started, no units moving or fighting |
| Small skirmish | 20–30 units, ordinary movement and combat |
| Group orders | Select and move 40+ units through obstacle-heavy terrain |
| Large battle | 100–120+ units with sustained combat and explosions |
| Multiplayer | Host and client with 40, 80, then 120 moving entities |

Run each scenario for at least 60 seconds after the initial asset-loading period. Repeat three times and compare medians.

## Record

- Frame time p50, p95, and maximum (milliseconds); average FPS alone hides stutters.
- Three.js renderer counters: `renderer.info.render.calls`, `renderer.info.render.triangles`, and `renderer.info.memory`.
- Browser Performance trace: long tasks, event-handler duration, scripting, rendering, and garbage-collection pauses.
- Pathfinding: queue depth, number of A* solves per frame, and time spent in each solve.
- Effects: active effect count and allocation/cleanup activity during heavy combat.
- Multiplayer: host/client frame time, packet frequency, and serialized state size.

## Focused investigations

### Pointer selection

In `src/js/13b_input.js`, profile `evaluateClickSelection` separately for clicks on empty terrain, a single unit, a building, a dense unit group, and while Particle Cannon targeting is active. Separate time spent building candidate lists, raycasting units/structures/world buildings/supply points, and updating the HUD/sidebar. Do not assume the click handler is the cause of a freeze until a trace attributes the time.

### A* pathfinding

In `src/js/13_ai.js`, record queue depth and individual `findNavigationPath` duration during large group orders on open terrain and around water/buildings. The six-search-per-frame cap limits solve count, not total milliseconds. Compare p95 and worst-case solve time before considering a time budget.

### Effects and garbage collection

In `src/js/06_effects.js`, compare active FX count and browser GC events during quiet play and explosion-heavy combat. Only introduce pooling if allocation/GC pauses correlate with frame-time spikes.

### Trajectory lines

In `src/js/14_gameLoop.js`, compare frame time with no selected units, one selected moving unit, and 30+ selected moving units. Check whether terrain-height sampling and dashed-line distance updates are material before throttling updates.

### Multiplayer

In `src/js/15_multiplayer.js`, measure host and client separately at each entity count. Include packet size/frequency and CPU time spent constructing snapshots; do not infer network overhead from entity count alone.

## Reporting template

Record browser/version, OS, CPU/GPU, map, graphics preset, entity count, and whether the run is single-player or multiplayer. Include a table of p50/p95/max frame time and renderer counters, plus a link to the Performance trace when possible. Label each conclusion as **measured** or **hypothesis** and include the exact reproduction steps.
