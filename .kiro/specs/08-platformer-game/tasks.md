# Implementation Plan: Graveyard Dash

> Prerequisites: Spec 10 tasks 1–5, 7 (component contract, platformer behaviors, audio core, generated art). Existing prototype scaffold (React shell, bridge, DashScene, 4 levels) is reused where suitable.

- [x] 1. Platformer runtime and physics
  - [x] 1.1 `PHYSICS` config + pure movement helpers + tests — _Req 1.1, 1.2_
  - [x] 1.2 Player controller (coyote, buffer, variable jump, hit/i-frames, respawn) — _Req 1.1, 2.2_
  - [x] 1.3 Platformer behaviors for shared components (Spec 10 task 5) wired in scene — _Req 1.3, 1.4_
- [x] 2. Enemies and boss
  - [x] 2.1 Bat, Skeleton, Ghost AI + animations + tests — _Req 2.1, 2.3_
  - [x] 2.2 Gravedigger boss — _Req 2.4_
- [x] 3. Levels
  - [x] 3.1 Level v2 format with objects/enemies/checkpoints/meta — _Req 3.3_
  - [x] 3.2 Author 8 levels + boss — _Req 3.1, 3.2_
  - [x] 3.3 Kinematic reachability test + scripted replays — _Req 3.4_
- [x] 4. Presentation and audio
  - [x] 4.1 Skin, spritesheets, animations, parallax, particles, lantern light — _Req 4_
  - [x] 4.2 `AudioMap`, SFX/music, crossfade, settings — _Req 5_
- [x] 5. React shell
  - [x] 5.1 Title, level select, HUD, pause/settings, death, victory, transitions, touch — _Req 4.1_
  - [x] 5.2 Progress persistence — _Req 3.5_
- [x] 6. Verification
  - [x] 6.1 Tests, `verify:reuse`, typecheck, build — _Req 6_
  - [x] 6.2 Browser playthrough of every level + screenshots — _all_
  - [x] 6.3 README with controls, component mapping (shared vs Elemental Escape), credits
