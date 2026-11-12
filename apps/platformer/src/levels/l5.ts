import { Stage, WORLDS } from './builder.js';

// 110x18. Floor top 15 => standing row 14.
const s = new Stage(110, 18);
s.ground(0, 45, 15);
s.rect(20, 0, 20, 11, '#'); s.rect(20, 12, 20, 14, 'X'); // cracked barricade: one column, 3 tiles high so the torch can be hopped and still fit through (blast radius ~2.5 tiles)
s.obj('explosive-barrel', 12, 14, { fuse: 1100 }).put('F', [19, 14]); // push the barrel into the torch beside the wall, then back off: 1.1 s fuse
s.obj('explosive-barrel', 26, 14, { fuse: 1100 }).plat(24, 28, 11); // second barrel for the skeleton
s.plat(34, 38, 12);
s.ground(50, 70, 15);
s.rect(56, 0, 56, 11, '#'); s.rect(56, 12, 56, 14, 'X');
s.obj('explosive-barrel', 52, 14, { fuse: 1100 }).put('F', [55, 14]);
s.obj('explosive-barrel', 62, 14, { fuse: 1100 }).plat(60, 66, 11);
s.ground(76, 80, 14).ground(81, 85, 12).ground(86, 90, 10).ground(91, 109, 8);
s.rect(82, 13, 84, 14, '.'); s.rect(81, 13, 81, 14, 'X'); // sealed soul chamber
s.obj('explosive-barrel', 78, 13, { fuse: 1100 }).put('F', [80, 13]); // optional: torch + barrel open the sealed soul chamber
s.spawn = { x: 2, y: 14 }; s.goal = { x: 106, y: 7 };
s.checkpoint(24, 14).checkpoint(66, 14).checkpoint(88, 9);
s.soul(36, 9).soul(83, 14).soul(100, 5);
s.enemy('skeleton', 30, 14).enemy('skeleton', 60, 14).enemy('skeleton', 67, 14);
export default s.build('boom-barrels', 'Boom Barrels', WORLDS.vault, {
  purpose: 'Teach explosive barrels: ignite with torches, break cracked walls, and turn skeleton charges against them.',
  objective: 'Blast through the barricades and climb to the gate.',
  introduces: ['explosive-barrel', 'cracked-wall'], combines: ['barrel+torch+cracked-wall', 'barrel-vs-skeleton'],
  difficulty: 3, parSeconds: 110, learns: 'Fire lights barrels; blasts open walls and defeat skeletons; keep your distance.',
}, 'Push the barrel through the torch, then run!');
