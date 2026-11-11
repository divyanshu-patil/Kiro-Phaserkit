import { Stage, WORLDS } from './builder.js';

// 120x20. Floor top 17 => standing row 16.
const s = new Stage(120, 20);
s.ground(0, 84, 17);
s.obj('magnetic-object', 13, 16).obj('pressure-plate', 17, 16, { channel: 'M' }).obj('magnet-block', 19, 16, { polarity: 'attract' }); // magnet pulls the metal crate onto the plate
s.rect(28, 0, 28, 14, '#'); s.obj('door', 28, 15, { channel: 'M' }).obj('door', 28, 16, { channel: 'M' });
s.plat(31, 35, 14).plat(38, 42, 11).plat(45, 49, 8); // pews up to the gallery
s.rect(51, 8, 84, 9, '#').rect(64, 8, 67, 9, '.'); // gallery slab with a gap
s.obj('charged-crystal', 38, 16, { radius: 3, polarity: 'power' }); // field in the nave: stuns the ghost
s.obj('charged-crystal', 60, 16, { radius: 3, polarity: 'repel' });
s.obj('magnetic-object', 56, 16);
s.ground(88, 119, 17);
s.obj('pressure-plate', 95, 16, { channel: 'C' }).obj('charged-crystal', 97, 16, { radius: 2, polarity: 'power' });
s.rect(100, 0, 100, 14, '#'); s.obj('door', 100, 15, { channel: 'C' }).obj('door', 100, 16, { channel: 'C' });
s.plat(104, 108, 14).plat(110, 114, 11).ground(115, 119, 8);
s.spawn = { x: 2, y: 16 }; s.goal = { x: 118, y: 7 };
s.checkpoint(30, 16).checkpoint(72, 7).checkpoint(102, 16);
s.soul(70, 5).soul(61, 14).soul(112, 8);
s.enemy('ghost', 40, 13).enemy('bat', 56, 12).enemy('ghost', 94, 12).enemy('bat', 108, 8);
export default s.build('magnet-chapel', 'Magnet Chapel', WORLDS.chapel, {
  purpose: 'Combine magnets, metal crates and charged crystals; crystal fields stun ghosts and power plates.',
  objective: 'Open the chapel doors using magnetism and crystal power, then climb to the gate.',
  introduces: ['magnet-block', 'magnetic-object', 'charged-crystal'], combines: ['magnet+metal-crate+plate+door', 'crystal+plate+ghost'],
  difficulty: 4, parSeconds: 120, learns: 'Magnets pull metal; crystals power plates and stun ghosts.',
}, 'The magnet pulls metal crates. Let it drop one on the plate.');
