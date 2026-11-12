import { Stage, WORLDS } from './builder.js';

// 100x20. Ground top 13 => standing row 12; pools sink below it.
const s = new Stage(100, 20);
s.ground(0, 72, 13);
s.water(14, 22, 13); // shallow pool: teaches swimming (surface level with the ground)
s.water(32, 58, 13); // big pool: spikes on the bed, torches over the surface
s.rect(36, 13, 37, 19, '#'); s.rect(46, 13, 47, 19, '#'); // pillars: islands with frost vents (freeze the water between them)
s.obj('frost-vent', 37, 13).obj('frost-vent', 46, 13);
s.rect(34, 19, 56, 19, '^').put('^', [40, 19]);
s.put('F', [40, 12], [41, 12], [42, 12], [43, 12]); // torches: do not hop out of the water here
s.put('I', [39, 13], [44, 13]); // pre-formed ice stepping stones
s.plat(60, 66, 10).put('F', [70, 12]);
s.ground(73, 86, 13, 'I').rect(80, 12, 81, 12, '^'); // slippery ice with a spike pair
s.ground(87, 89, 12).ground(90, 92, 10).ground(93, 95, 8).ground(96, 99, 6);
s.spawn = { x: 2, y: 12 }; s.goal = { x: 98, y: 5 };
s.checkpoint(26, 12).checkpoint(62, 12).checkpoint(88, 11);
s.soul(18, 17).soul(41, 16).soul(63, 8);
s.enemy('bat', 62, 7).enemy('bat', 80, 9);
export default s.build('swim', 'Swim', WORLDS.crypt, {
  purpose: 'Teach swimming, water as a safe-but-slow route, torches as visible hazards and ice as a low-friction surface.',
  objective: 'Cross the flooded crypt to the gate.',
  introduces: ['water', 'fire', 'ice', 'frost-vent', 'hazard'], combines: ['freeze-water+vent', 'bat+ice'],
  difficulty: 2, parSeconds: 80, learns: 'Water slows you but is safe; ice keeps your momentum; torches burn.',
}, 'Swim with Space. Frost vents freeze the water into ice; water puts out torches.');
