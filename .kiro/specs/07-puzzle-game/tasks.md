# Implementation Plan: Elemental Escape

> Prerequisites: Spec 10 tasks 1–6 (component contract, grid engine, audio core). Spec 11 (done).
> Legacy Crypt Slide code is a starting point only; mark tasks complete only after browser verification.

- [x] 1. Shared foundation consumed here (tracked in Spec 10): component registry, GridScene/resolveTurn, audio core, generated element art
- [x] 2. Level format and campaign
  - [x] 2.1 Level v2 schema + parser with metadata (`phaserkit` core) — _Req 2.2, 2.5_
  - [x] 2.2 Author 16 levels with solutions and metadata — _Req 2.1–2.4_
  - [x] 2.3 `solutions.test.ts` replay + BFS solver (minimal = par) — _Req 2.3_
- [x] 3. Session, bridge, scene
  - [x] 3.1 `session.ts` (scene, history, moves, sparks, stars) — _Req 1.3, 1.5–1.7_
  - [x] 3.2 `bridge.ts` contracts (move, undo, restart, load, pause, set-audio; snapshot, events) — _Req 1.7_
  - [x] 3.3 `EscapeScene.ts` skinned rendering, event animation queue, camera, particles — _Req 3.2–3.4_
  - [x] 3.4 Audio wiring through `AudioMap`; per-world music — _Req 4_
- [x] 4. React shell
  - [x] 4.1 Title, worlds/level select, HUD, pause, settings, victory, failure, ending, transitions — _Req 3.1_
  - [x] 4.2 Touch controls and responsive layout — _Req 3.5_
  - [x] 4.3 Progress persistence — _Req 1.5_
- [ ] 5. Verification
  - [x] 5.1 Session/app/scene-smoke/audio tests; lifecycle cleanup — _Req 6_
  - [x] 5.2 `verify:reuse`, typecheck, build — _Req 5_
  - [ ] 5.3 Browser playthrough of all levels (scripted solutions) + screenshots in `docs/screenshots/` — _all_ _(not done: screenshots exist, but no scripted browser playthrough of all 16 levels is recorded; solutions are verified headlessly in campaign.test.ts)_
  - [x] 5.4 README: controls, mechanics, asset and audio credits
