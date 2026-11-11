import { Stage, WORLDS } from './builder.js';

// 96x18. Floor top 15 => standing row 14.
const s = new Stage(96, 18);
s.ground(0, 58, 15);
s.rect(19, 0, 19, 13, '#'); // wall with a 1-cell opening closed by a door
s.obj('door', 19, 14, { channel: 'A' });
s.obj('crate', 8, 14).obj('pressure-plate', 14, 14, { channel: 'A' }); // first screen: push the crate onto the plate
s.plat(32, 46, 8); // one-way plank: the spring right below it carries you through and you land on top (no air-steering)
s.obj('spring', 33, 14, { dir: 'U', power: 4 });
s.rect(48, 14, 50, 14, '^'); s.plat(47, 51, 12); // spike strip with a safe one-way bypass
s.ground(62, 64, 13).ground(65, 75, 12); // after a 3-wide lethal pit: two 1-2 tile steps up (a normal jump has ~4 tiles of apex)
s.obj('spring', 74, 11, { dir: 'U', power: 4 });
s.plat(76, 84, 6); s.ground(85, 95, 7); // plank starts right beside the spring: the launch lands on it, no air-steering needed
s.spawn = { x: 2, y: 14 }; s.goal = { x: 93, y: 6 };
s.checkpoint(28, 14).checkpoint(68, 11);
s.soul(45, 6).soul(49, 9).soul(82, 3);
s.enemy('bat', 30, 9).enemy('bat', 70, 6);
export default s.build('crates-and-springs', 'Crates & Springs', WORLDS.gate, {
  purpose: 'Introduce pushable crates on plates, springs as vertical movement, and the first enemy (bat).',
  objective: 'Open the door, ride the springs and reach the gate.',
  introduces: ['crate', 'pressure-plate', 'door', 'spring', 'bat', 'checkpoint'], combines: ['crate+plate+door'],
  difficulty: 2, parSeconds: 70, learns: 'Weight opens doors; springs reach what jumps cannot; bats telegraph before they swoop.',
}, 'Push the crate onto the plate to open the door.');
