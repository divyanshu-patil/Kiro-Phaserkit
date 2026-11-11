# Implementation Plan: Elemental Escape

> Prerequisites: Spec 10 tasks 1–6 (component contract, grid engine, audio core). Spec 11 (done).
> Legacy Crypt Slide code is a starting point only; mark tasks complete only after browser verification.

- [ ] 1. Shared foundation consumed here (tracked in Spec 10): component registry, GridScene/resolveTurn, audio core, generated element art
- [ ] 2. Level format and campaign
  - [ ] 2.1 Level v2 schema + parser with metadata (`phaserkit` core) — _Req 2.2, 2.5_
  - [ ] 2.2 Author 16 levels with solutions and metadata — _Req 2.1–2.4_
  - [ ] 2.3 `solutions.test.ts` replay + BFS solver (minimal = par) — _Req 2.3_
- [ ] 3. Session, bridge, scene
  - [ ] 3.1 `session.ts` (scene, history, moves, sparks, stars) — _Req 1.3, 1.5–1.7_
  - [ ] 3.2 `bridge.ts` contracts (move, undo, restart, load, pause, set-audio; snapshot, events) — _Req 1.7_
  - [ ] 3.3 `EscapeScene.ts` skinned rendering, event animation queue, camera, particles — _Req 3.2–3.4_
  - [ ] 3.4 Audio wiring through `AudioMap`; per-world music — _Req 4_
- [ ] 4. React shell
  - [ ] 4.1 Title, worlds/level select, HUD, pause, settings, victory, failure, ending, transitions — _Req 3.1_
  - [ ] 4.2 Touch controls and responsive layout — _Req 3.5_
  - [ ] 4.3 Progress persistence — _Req 1.5_
- [ ] 5. Verification
  - [ ] 5.1 Session/app/scene-smoke/audio tests; lifecycle cleanup — _Req 6_
  - [ ] 5.2 `verify:reuse`, typecheck, build — _Req 5_
  - [ ] 5.3 Browser playthrough of all levels (scripted solutions) + screenshots in `docs/screenshots/` — _all_
  - [ ] 5.4 README: controls, mechanics, asset and audio credits
