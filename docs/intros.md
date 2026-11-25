# Object intros and level tours

Spec: `.kiro/specs/13-object-intros/`. The first time a level introduces an object the player has not met, the game pauses,
shows a card per object (real sprite with a short demo, what it is, how to use it, what to watch out for), resumes, and
pulses rings around those objects in the world. Seen objects are never explained again, but the **Object Guide** (title
screen and pause menu) reopens any card.

## Pieces
| Piece | Where | Notes |
|---|---|---|
| `IntroDef`, `defaultIntros`, `mergeIntros`, `planIntros` | `phaserkit/intros` (pure) | Cards for every shared component; games add or reword with `mergeIntros`. |
| `highlightSprites(scene, sprites, opts)` | `phaserkit/grid-view`, `phaserkit/platformer` | World-space rings (containers and zoom respected); static under reduced motion. |
| `IntroCard`, `ObjectGuide`, `IntroSprite`, `useSeenIntros` | `@phaserkit/react/ui` | Sprites drawn from the active theme's sheet; CSS demos (bounce, burst, teleport, pull, slide, press, open, flicker, pulse, push, float) are off under `prefers-reduced-motion`. |

## Wiring (both games)
```tsx
const [seen, markSeen] = useSeenIntros('my-game:intros-seen');
const list = planIntros(level.meta.introduces, seen, MY_INTROS);   // in level order, unseen, defined only
if (list.length) { bridge.send({ type: 'pause' }); showCards(list); }
// after the last card:
markSeen(ids); bridge.send({ type: 'resume' }); bridge.send({ type: 'highlight', ids });
```
The scene resolves ids to its own sprites (Elemental Escape: grid objects, terrain cells and the exit; Graveyard Dash:
runtime handles by component, enemies by kind, checkpoint lamps, moving platforms) and calls `highlightSprites`.

## Game content
Game-specific cards live in each app's `skin.ts` (the only file allowed to name ids): the exit in Elemental Escape; bats,
skeletons, ghosts, the Gravedigger, checkpoints and moving platforms in Graveyard Dash. Enemy wording follows the enemy
AI in `apps/platformer/src/game/enemies.ts`.
