import { Stage, WORLDS } from './builder.js';

// 120x18. Floor top 15 => standing row 14.
const s = new Stage(120, 18);
s.ground(0, 40, 15);
s.rect(14, 0, 16, 14, '#'); // a full wall: only the portal gets past
s.obj('portal', 12, 14, { channel: 'P' }).obj('portal', 18, 14, { channel: 'P' });
s.mover(42, 12, 6, 0, 40, 3).mover(55, 12, 0, -4, 30, 3).mover(60, 9, 6, 0, 50, 3); // stepping stones over the chasm
s.ground(71, 85, 12);
s.rect(78, 0, 80, 10, '#'); s.rect(78, 11, 80, 11, '#'); // second wall with portal pair Q
s.obj('portal', 75, 11, { channel: 'Q' }).obj('portal', 83, 11, { channel: 'Q' });
s.ground(86, 100, 14);
s.mover(103, 13, 0, -8, 30, 3); // elevator
s.ground(106, 119, 5);
s.spawn = { x: 2, y: 14 }; s.goal = { x: 115, y: 4 };
s.checkpoint(21, 14).checkpoint(73, 11).checkpoint(88, 13);
s.soul(56, 5).soul(92, 10).soul(110, 2);
s.enemy('ghost', 34, 10).enemy('ghost', 112, 2);
export default s.build('portals', 'Portals', WORLDS.vault, {
  purpose: 'Portals teleport through walls; moving platforms and an elevator carry you over chasms; ghosts punish turning your back.',
  objective: 'Cross the chasm, take both portals and ride the elevator to the gate.',
  introduces: ['portal', 'moving-platform', 'ghost'], combines: ['portal+moving-platform', 'ghost+platforming'],
  difficulty: 4, parSeconds: 110, learns: 'Portals keep your speed; ghosts freeze when you look at them.',
}, 'Step into the glowing ring to pass the wall.');
