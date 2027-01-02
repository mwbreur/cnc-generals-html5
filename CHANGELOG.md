# Changelog

All notable changes to C&C Generals HTML5 are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
The GitHub Pages build tracks `master`, so it can be ahead of the latest
release ZIP; entries under `[Unreleased]` are live on Pages but not yet in
a tagged release.

## [Unreleased]

Changes on `master` after the `0.9.0-beta` release:

- **Selection correctness fix (#86)** — selectable candidates are
  live-validated on in-place lifecycle changes and stale ray hits are
  skipped, so clicks no longer select dead or moved units.
- **Performance work** — cached click-selection raycasts, idle trajectory
  skipping, faction audio warm-up/priority, extended skirmish tests, and a
  repeatable profiling checklist (`docs/performance-profiling-checklist.md`);
  restoring fully effective selection caching is tracked in #87.
- **Build robustness (#81)** — build output replacement preserves the last
  working build instead of leaving a half-written one.
- **Community basics** — MIT scope clarified to original code only (EA
  assets carved out, see LICENSE), version aligned to `0.9.0-beta`,
  CONTRIBUTING/SECURITY/CODE_OF_CONDUCT, issue and discussion templates,
  Discussions invitation, and an optional donation link that supports the
  original code and hosting only.
- **CI hygiene** — Dependabot for Actions, npm, and the Docker base image;
  Playwright E2E pinned via `package-lock.json` (`npm ci`).

## [0.9.0-beta]

Playable beta pre-release (see `release/README_PLAY.txt` for the player
notes and known issues):

- All 3 factions (USA, China, GLA) with units, buildings, superweapons,
  and Generals' Powers.
- 17 official maps (2P, 4P, 6P, 8P), procedural skirmish maps, Map Editor,
  and `.map` / `.zip` SAGE map import.
- Skirmish AI, P2P multiplayer (PeerJS/WebRTC), and offline LAN play via
  the bundled launchers / `npm run lan` / Docker.
- Known limits: balance parity, large-army (200+ unit) pathing and
  performance, and multiplayer special-power sync are still being polished
  toward `1.0.0`.
