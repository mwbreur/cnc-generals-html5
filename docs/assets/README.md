# README / social-preview imagery

Target files (not yet captured — see issue #92):

- `gameplay.png` — a real mid-skirmish shot with HUD/minimap visible,
  1280×720 or larger. Shown under the status banner in the root README.
- Social preview: a 1280×640 crop of the same shot, uploaded in
  Settings → General → Social preview (GitHub does not read it from the repo).

Capture with the existing Playwright E2E, which renders the actual game in
headless Chromium (SwiftShader WebGL) — no generated or mock imagery:

```bash
npm ci
npx playwright install --only-shell chromium
npm run build
CNC_SCREENSHOT=docs/assets/gameplay.png npm run e2e
```

Inspect the result before committing: it must show real gameplay (terrain,
units/structures, HUD), no debug overlays. For a livelier shot, capture
manually from the Play Online build mid-battle instead and save to the same
path. Suggested README snippet once `gameplay.png` exists, directly under
the status banner:

```markdown
![Skirmish gameplay — 3D battlefield with command bar and minimap](docs/assets/gameplay.png)
```
