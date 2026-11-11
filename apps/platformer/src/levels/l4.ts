import { Stage, WORLDS } from './builder.js';

// 120x18. Floor top 15 => standing row 14.
const s = new Stage(120, 18);
s.ground(0, 22, 15);
for (let x = 10; x <= 16; x++) s.obj('conveyor', x, 15, { dir: 'R', speed: 2 }); // intro belt
for (let x = 18; x <= 22; x++) s.obj('conveyor', x, 15, { dir: 'R', speed: 3 }); // momentum belt into a 5-wide pit
s.ground(28, 44, 15);
s.plat(30, 34, 12).plat(36, 40, 9);
s.rect(44, 0, 44, 12, '#'); s.obj('door', 44, 13, { channel: 'A' }).obj('door', 44, 14, { channel: 'A' });
s.obj('crate', 31, 14).obj('pressure-plate', 38, 14, { channel: 'A' }); // hold the plate while a skeleton patrols the nave
s.ground(45, 99, 15);
for (let x = 48; x <= 56; x++) s.obj('conveyor', x, 15, { dir: 'L', speed: 2 }); // against the run
for (let x = 58; x <= 64; x++) s.obj('conveyor', x, 15, { dir: 'R', speed: 3 });
s.rect(65, 15, 69, 17, '.'); // 5-wide pit after the momentum belt
s.obj('crate', 86, 14).obj('pressure-plate', 92, 14, { channel: 'B' });
s.rect(99, 0, 99, 12, '#'); s.obj('door', 99, 13, { channel: 'B' }).obj('door', 99, 14, { channel: 'B' });
s.ground(100, 119, 15);
s.plat(101, 105, 12).plat(108, 112, 9).plat(103, 107, 6).plat(110, 114, 3);
s.spawn = { x: 2, y: 14 }; s.goal = { x: 112, y: 2 };
s.checkpoint(46, 14).checkpoint(72, 14).checkpoint(101, 14);
s.soul(38, 6).soul(52, 12).soul(105, 3);
s.enemy('skeleton', 34, 14).enemy('skeleton', 76, 14).enemy('skeleton', 84, 14);
export default s.build('conveyor-cathedral', 'Conveyor Cathedral', WORLDS.crypt, {
  purpose: 'Combine conveyors, plates and doors under pressure from patrolling skeletons; climb the nave.',
  objective: 'Open both doors and climb the cathedral tower to the gate.',
  introduces: ['conveyor', 'skeleton'], combines: ['conveyor+jump-momentum', 'crate+plate+door+enemy'],
  difficulty: 3, parSeconds: 100, learns: 'Belts add momentum to jumps; stomp skeletons after their wind-up.',
}, 'Jump off the end of a belt to carry its speed.');
