// Estado global compartido
export const G = {
  W: 800, H: 400, dpr: 1, zoom: 1,
  cam: { x: 750, y: 500 },
  time: 0, realTime: 0,
  state: 'title', // title | play | pause | upgrade | dead
  debug: false,
  hitstop: 0, timeScale: 1, slowT: 0,
  player: null,
  enemies: [], projectiles: [], hazards: [], pickups: [],
  world: null, layout: null,
  run: null,
  record: { score: 0, stage: 0 },
  muted: false,
  tut: {},
  fps: 60,
};
