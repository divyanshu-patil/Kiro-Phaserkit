import { Stage, WORLDS } from './builder.js';

// 64x16 boss arena. Floor top 13 => standing row 12.
const s = new Stage(64, 16);
s.ground(0, 63, 13);
s.plat(4, 8, 10).plat(11, 15, 7).plat(18, 22, 6); // left stair
s.plat(55, 59, 10).plat(48, 52, 7).plat(41, 45, 6); // right stair (mirror)
s.plat(25, 38, 6);
s.obj('charged-crystal', 31, 5, { radius: 3, polarity: 'power' }).obj('charged-crystal', 32, 5, { radius: 3, polarity: 'power' });
s.obj('explosive-barrel', 14, 12).obj('explosive-barrel', 49, 12).obj('explosive-barrel', 20, 5).obj('explosive-barrel', 43, 5);
s.rect(61, 0, 61, 9, '#'); s.obj('door', 61, 10, { channel: 'gravedigger' }).obj('door', 61, 11, { channel: 'gravedigger' }).obj('door', 61, 12, { channel: 'gravedigger' });
s.spawn = { x: 3, y: 12 }; s.goal = { x: 62, y: 12 };
s.checkpoint(9, 12);
s.soul(6, 7).soul(31, 2).soul(57, 7);
s.enemy('gravedigger', 46, 12);
export default s.build('the-gravedigger', 'The Gravedigger', WORLDS.chapel, {
  purpose: 'Boss: dodge telegraphed barrel throws and use explosions (and the crystal field) to defeat the Gravedigger.',
  objective: 'Hit the Gravedigger with three explosions, then leave through the gate.',
  introduces: ['boss-phases'], combines: ['barrel+boss', 'crystal-stun', 'platforming'],
  difficulty: 5, parSeconds: 120, learns: 'Only explosions hurt the boss; every hit speeds him up.',
}, 'Only explosions hurt the Gravedigger.');
