// The shape of the alley. The rules and the 3D view both read it, so what you
// see is exactly what the ball hits.
export const WALL_X = 5;
export const BOUNDARY_Z = -44;
export const LANE = { z0: -23, z1: -27.5 }; // side street the scooter uses

const row = (side, list) => list.map(([z0, z1, h, style]) => ({ side, z0, z1, h, style }));

export const BUILDINGS = [
  ...row(-1, [
    [9, 2.5, 7.4, 'brick'],
    [2.5, -4, 6.3, 'cream'],
    [-4, -11, 7.6, 'brick'],
    [-11, -17, 6.5, 'teal'],
    [-17, -23, 7.8, 'brick'],
    [-27.5, -35, 6.8, 'ochre'],
    [-35, -44, 7.8, 'brick'],
  ]),
  ...row(1, [
    [9, 3, 6.6, 'ochre'],
    [3, -4.5, 7.7, 'brick'],
    [-4.5, -10.5, 6.4, 'pink'],
    [-10.5, -17.5, 7.6, 'brick'],
    [-17.5, -23, 6.6, 'cream'],
    [-27.5, -36, 7.7, 'brick'],
    [-36, -44, 6.7, 'teal'],
  ]),
];

export const WINDOW_SIZE = { w: 1.3, h: 1.45, out: 0.5 };

// Upper-floor windows. A few of them have glass (and an aunty) at any time.
export const SLOTS = BUILDINGS.flatMap((b) => {
  const len = b.z0 - b.z1;
  const n = Math.floor(len / 2.3);
  const slots = [];
  for (const y of [3.35, 5.45]) {
    if (y + 1 > b.h) continue;
    for (let i = 0; i < n; i++) {
      slots.push({ side: b.side, y, z: b.z0 - (len * (i + 0.5)) / n });
    }
  }
  return slots;
}).map((s, id) => ({ id, ...s, glassable: s.z < -5 && s.z > -22 }));

// Black rooftop water tanks: ten runs each.
export const TANKS = [
  { side: -1, z: -14 },
  { side: 1, z: -20.5 },
  { side: -1, z: -31.5 },
  { side: 1, z: -33 },
].map((t) => ({ ...t, x: t.side * 7.2, y: roofAt(t.side, t.z) + 1.35, r: 1.35 }));

export function roofAt(side, z) {
  const b = BUILDINGS.find((k) => k.side === side && z <= k.z0 && z > k.z1);
  return b ? b.h : 0;
}
