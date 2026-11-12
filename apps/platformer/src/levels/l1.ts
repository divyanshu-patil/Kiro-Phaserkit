import { Stage, WORLDS } from './builder.js';

// 72x16. Ground top 13 => standing row 12.
const s = new Stage(72, 16);
s.ground(0, 13, 13).ground(14, 17, 12).ground(18, 24, 13); // first screen: flat run, then a 1-tile hop
s.ground(25, 27, 15); // forgiving 3-wide trench (not lethal): teaches the gap jump
s.ground(28, 36, 13).put('^', [32, 12], [33, 12]); // visible spikes, jumpable (four tiles of safe ledge after the trench exit)
s.ground(41, 48, 13); // 4-wide lethal pit before it (teaches coyote time)
s.plat(43, 45, 10); // one-way ledge: tap for a hop, hold for a high jump
s.ground(49, 51, 12).ground(52, 54, 11).ground(55, 57, 10).ground(58, 62, 9); // stairs up to a plateau
s.ground(63, 65, 10).ground(66, 71, 12);
s.spawn = { x: 2, y: 12 }; s.goal = { x: 70, y: 11 };
s.checkpoint(35, 12).checkpoint(60, 8);
s.soul(44, 8).soul(60, 6).soul(39, 10); // ledge, plateau, and over the pit (risk)
export default s.build('run', 'Run', WORLDS.gate, {
  purpose: 'Teach move, jump height control, coyote time and gap jumps in a risk-free first screen.',
  objective: 'Reach the gate at the far end of the graveyard.',
  introduces: ['run', 'variable-jump', 'coyote-time', 'spikes', 'checkpoint'], combines: [],
  difficulty: 1, parSeconds: 40, learns: 'Hold jump for height, tap for a hop; you can still jump just after leaving a ledge.',
}, 'Arrows/WASD to run, Space/Z to jump. Hold for height, tap for a hop.');
