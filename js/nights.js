// Noches especiales, persecución al amanecer y la Candileja (mito secreto)
import { G } from './state.js';
import { Audio } from './audio.js';
import { FX } from './fx.js';
import { spawnEnemy } from './enemies.js';
import { Fire } from './fire.js';
import { rand } from './util.js';
import { Album } from './album.js';

const M = 40;
function spotAround(W, P, dmin, dmax) {
  for (let i = 0; i < 30; i++) {
    const a = rand(0, Math.PI * 2), d = rand(dmin, dmax) * M;
    const x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d;
    if (W.cell(x, y) === 0) return { x, y };
  }
  return null;
}

export const Nights = {
  // al caer la noche se decide si es especial
  start(R) {
    const r = Math.random();
    R.special = R.nights >= 1 && r < 0.2 ? 'luna' : R.nights >= 1 && r < 0.36 ? 'animas' : null;
    R.coinMul = R.special === 'luna' ? 2 : 1;
    R.huntAt = R.nights >= 1 && Math.random() < 0.3 ? rand(0.8, 0.88) : null;
    R.hunt = null;
    G.fullMoon = R.special === 'luna'; G.animasNight = R.special === 'animas';
    if (R.special) { Audio.play(R.special === 'luna' ? 'roar' : 'scream', { f: 60 }); FX.flash(R.special === 'luna' ? '200,210,255' : '120,230,255', 0.25); }
  },
  end(R) {
    if (R.hunt && !R.hunt.dead) { this.endHunt(R, true); }
    // la Candileja huye con el sol
    if (R.candi && !R.candi.dead) { R.candi.dead = true; R.candi.deathT = 0; Audio.setMode('explore'); }
    R.candi = null;
    R.special = null; R.coinMul = 1; G.fullMoon = false; G.animasNight = false;
  },
  // cómo cambian las apariciones según la noche
  pool(R, base) { return R.special === 'animas' ? ['anima', 'anima', 'anima', 'fatuo'] : base; },
  rate(R) { return R.special === 'animas' ? 0.5 : R.special === 'luna' ? 0.8 : 1; },
  extra(R) { return R.special === 'animas' ? 2 : R.special === 'luna' ? 1 : 0; },
  lvMul(R) { return R.special === 'luna' ? 1.3 : 1; },

  update(dt, R, P, W, inPueblo, night, lv) {
    // persecución: un espanto te caza; hay que llegar al pueblo o aguantar hasta el sol
    if (night && R.huntAt && !R.hunt && G.clock >= R.huntAt && !G.boss && !inPueblo) {
      const s = spotAround(W, P, 24, 30);
      if (s) {
        const e = spawnEnemy('espanto', s.x, s.y, { hp: lv.hp * 2.2, dmg: lv.dmg * 1.2, wind: lv.wind * 0.9 }, { spawnT: 0.6 });
        e.hunter = true; e.speed *= 1.6; e.score = 0;
        R.hunt = e; R.huntAt = null;
        Audio.play('roar', { f: 55 }); FX.shake(0.4); FX.flash('255,40,40', 0.2);
        G.tut.hunt = true;
      }
    }
    if (R.hunt) {
      const e = R.hunt;
      if (e.dead) { R.score += 30; R.hunt = null; Audio.play('victory'); }
      else if (inPueblo) this.endHunt(R, true);
      else if (Math.random() < dt * 0.8) Audio.at('growl', e);
    }
    // la Candileja: si quemas mucho monte de noche, sale del fuego
    if (night && !R.quest.candileja && !R.candi && Fire.ashCount - (R.ashBase || 0) >= 40 && Fire.list.length) {
      const k = Fire.list[(Math.random() * Fire.list.length) | 0], c = Fire.cellXY(k);
      const e = spawnEnemy('candileja', c.x, c.y, lv, { spawnT: 1.2 });
      R.candi = e;
      Audio.play('scream'); Audio.play('ignite'); FX.flash('255,140,40', 0.4); FX.shake(0.5);
      Audio.setMode('boss');
    }
    if (R.candi && R.candi.dead) {
      R.candi = null; R.quest.candileja = 1; Album.beat('candileja'); R.quest.fpend = 'candileja';
      P.abilities.fireproof = true; R.score += 60;
      Audio.play('victory'); Audio.setMode('explore'); FX.ring(P.x, P.y, 10, 130, 0.8, 'orange', 6);
      G.onSecret && G.onSecret('candileja');
      G.Game && G.Game.write && G.Game.write();
    }
    if (!night) R.ashBase = Fire.ashCount;
  },
  endHunt(R, won) {
    const e = R.hunt; if (!e) return;
    if (!e.dead) {
      Audio.at('scream', e); FX.burst(e.x, e.y, 30, { type: 'ecto', col: 'purple', smin: 60, smax: 220, lmin: 0.4, lmax: 0.9 });
      e.dead = true; e.deathT = 0;
    }
    if (won) { R.score += 20; Audio.play('victory'); }
    R.hunt = null;
  },
};
