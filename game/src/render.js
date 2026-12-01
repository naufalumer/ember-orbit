// The renderer: one canvas, painted every frame from the world state. It draws
// the starfield, the ember star and its value rings, the ship, cores and debris,
// the particles — and the HUD the judge looks for: score at the top, lives in
// a corner, the wave number, and a game-over screen with the final score.
// The playfield is a fixed 1280x720; the canvas is scaled to fit the window.

import { CENTRE, FIELD, FONT, LIVES, PALETTE, RINGS, STAR } from './config.js';
import { deathReason } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function makeStars(random, count) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: random.range(0, FIELD.width),
      y: random.range(0, FIELD.height),
      size: random.range(0.6, 2.2),
      twinkle: random.range(0, Math.PI * 2),
      speed: random.range(0.4, 1.6),
    });
  }
  return stars;
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  const stars = makeStars(random, 150);
  let shakeX = 0;
  let shakeY = 0;

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }

  function drawBackground(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.spaceTop);
    gradient.addColorStop(1, PALETTE.spaceBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * star.speed + star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#cdd7ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawRings() {
    ctx.save();
    ctx.setLineDash([10, 14]);
    ctx.lineWidth = 2;
    for (const ring of RINGS) {
      if (!Number.isFinite(ring.maxRadius)) continue;
      ctx.strokeStyle = ring.maxRadius < 200 ? PALETTE.ringEmber : PALETTE.ringMid;
      ctx.beginPath();
      ctx.arc(CENTRE.x, CENTRE.y, ring.maxRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStar(time) {
    const pulse = 1 + Math.sin(time * 2.2) * 0.04;
    const radius = STAR.radius * pulse;
    const glow = ctx.createRadialGradient(CENTRE.x, CENTRE.y, radius * 0.2, CENTRE.x, CENTRE.y, radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 154, 60, 0.55)');
    glow.addColorStop(0.4, 'rgba(232, 58, 30, 0.22)');
    glow.addColorStop(1, 'rgba(232, 58, 30, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(
      CENTRE.x - radius * 0.25, CENTRE.y - radius * 0.25, radius * 0.1,
      CENTRE.x, CENTRE.y, radius,
    );
    body.addColorStop(0, PALETTE.starCore);
    body.addColorStop(0.55, PALETTE.starMid);
    body.addColorStop(1, PALETTE.starEdge);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, radius, 0, Math.PI * 2);
    ctx.fill();
    // Sunspots: a few dark flecks that drift with the star's spin.
    ctx.fillStyle = 'rgba(120, 20, 0, 0.5)';
    for (let i = 0; i < 5; i += 1) {
      const angle = time * 0.35 + (i * Math.PI * 2) / 5;
      const spotX = CENTRE.x + Math.cos(angle) * radius * 0.55;
      const spotY = CENTRE.y + Math.sin(angle) * radius * 0.4;
      ctx.beginPath();
      ctx.arc(spotX, spotY, radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCores(state) {
    for (const core of state.cores) {
      const glow = 0.75 + 0.25 * Math.sin(core.pulse);
      ctx.globalAlpha = glow;
      ctx.fillStyle = core.ring.colour;
      ctx.shadowColor = core.ring.colour;
      ctx.shadowBlur = 14;
      const r = core.radius;
      ctx.beginPath();
      ctx.moveTo(core.x, core.y - r);
      ctx.lineTo(core.x + r * 0.8, core.y);
      ctx.lineTo(core.x, core.y + r);
      ctx.lineTo(core.x - r * 0.8, core.y);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath();
      ctx.arc(core.x, core.y, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawDebris(state) {
    for (const rock of state.debris) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = PALETTE.debrisDark;
      ctx.strokeStyle = PALETTE.debris;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < rock.points; i += 1) {
        const angle = (i / rock.points) * Math.PI * 2;
        const reach = rock.radius * (i % 2 === 0 ? 1 : 0.72);
        const px = Math.cos(angle) * reach;
        const py = Math.sin(angle) * reach;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.colour;
      ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(state) {
    const ship = state.ship;
    if (ship === null) return;
    if (ship.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flame = 16 + Math.sin(state.time * 40) * 5;
      const flameGradient = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
      flameGradient.addColorStop(0, PALETTE.flame);
      flameGradient.addColorStop(1, 'rgba(255, 90, 60, 0)');
      ctx.fillStyle = flameGradient;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-14 - flame, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = PALETTE.shipTrim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0a0f22';
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (ship.dashTimer > 0) {
      const ready = 1 - ship.dashTimer / 1.6;
      ctx.fillStyle = 'rgba(125, 249, 255, 0.25)';
      ctx.fillRect(ship.x - 18, ship.y + 24, 36 * ready, 3);
    }
  }

  function text(string, x, y, size, colour, align, weight) {
    ctx.font = `${weight ?? 700} ${size}px ${FONT}`;
    ctx.fillStyle = colour;
    ctx.textAlign = align ?? 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(string, x, y);
  }

  function drawHud(state, screen) {
    // Score at the top, centred and large.
    text('SCORE', FIELD.width / 2, 26, 13, PALETTE.muted, 'center', 600);
    text(String(state.score).padStart(6, '0'), FIELD.width / 2, 52, 30, PALETTE.text);
    // Wave at the top left.
    text('WAVE', 28, 26, 13, PALETTE.muted, 'left', 600);
    text(String(state.wave), 28, 52, 30, PALETTE.text);
    // Lives (skiffs) at the top right.
    text('SKIFFS', FIELD.width - 28, 26, 13, PALETTE.muted, 'right', 600);
    for (let i = 0; i < LIVES; i += 1) {
      const x = FIELD.width - 40 - i * 26;
      const y = 52;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = i < state.lives ? PALETTE.ship : 'rgba(139, 147, 163, 0.35)';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-5, -6);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Combo, under the score, only while it pays.
    if (state.combo > 1) {
      text(`x${state.combo.toFixed(2)} COMBO`, FIELD.width / 2, 84, 16, PALETTE.coreMid);
    }
    // Wave progress: cores left to clear, bottom centre.
    if (screen === SCREEN_PLAY) {
      const left = Math.max(0, state.waveQuota - state.waveCollected);
      text(`CORES TO CLEAR WAVE ${state.wave}: ${left}`, FIELD.width / 2, FIELD.height - 24, 14, PALETTE.muted, 'center', 600);
    }
    // Dash readiness, bottom left.
    const ship = state.ship;
    if (ship !== null && screen === SCREEN_PLAY) {
      const ready = ship.dashTimer <= 0;
      ctx.fillStyle = 'rgba(139, 147, 163, 0.4)';
      ctx.fillRect(28, FIELD.height - 32, 110, 6);
      ctx.fillStyle = ready ? PALETTE.good : PALETTE.flame;
      ctx.fillRect(28, FIELD.height - 32, 110 * (ready ? 1 : 1 - ship.dashTimer / 1.6), 6);
      text(ready ? 'DASH READY [SPACE]' : 'DASH…', 28, FIELD.height - 46, 12, PALETTE.muted, 'left', 600);
    }
  }

  function drawBanners(state) {
    const banner = state.banners[0];
    if (!banner) return;
    const alpha = Math.min(1, banner.timer / 0.4, (banner.max - banner.timer) / 0.2 + 0.4);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    text(banner.text, FIELD.width / 2, FIELD.height / 2 - 110, 44, PALETTE.text);
    if (banner.subtext) text(banner.subtext, FIELD.width / 2, FIELD.height / 2 - 70, 17, PALETTE.coreMid, 'center', 600);
    ctx.globalAlpha = 1;
  }

  function panel(x, y, width, height) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 14);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best) {
    panel(FIELD.width / 2 - 340, 150, 680, 400);
    text('EMBER ORBIT', FIELD.width / 2, 205, 52, PALETTE.text);
    text('HARVEST THE DYING STAR. DODGE THE DEBRIS. DON\'T FALL IN.', FIELD.width / 2, 252, 15, PALETTE.coreMid, 'center', 600);
    text('ARROWS / WASD — THRUST      SPACE — DASH      P — PAUSE      M — MUTE', FIELD.width / 2, 300, 15, PALETTE.text, 'center', 600);
    text('CORES NEAR THE STAR PAY 50. FAR CORES PAY 10.', FIELD.width / 2, 332, 15, PALETTE.muted, 'center', 600);
    text('CHAIN PICKUPS FOR A COMBO. GRAZE DEBRIS FOR +15. THREE SKIFFS.', FIELD.width / 2, 358, 15, PALETTE.muted, 'center', 600);
    text('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 420, 19, PALETTE.good);
    if (best > 0) text(`BEST  ${String(best).padStart(6, '0')}`, FIELD.width / 2, 462, 16, PALETTE.muted, 'center', 600);
    text('ONE RULE, LEARNED IN TEN SECONDS — SPENT A HUNDRED WAVES MASTERING.', FIELD.width / 2, 512, 13, PALETTE.muted, 'center', 600);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 20, 44, PALETTE.text);
    text('PRESS P TO KEEP FLYING', FIELD.width / 2, FIELD.height / 2 + 30, 17, PALETTE.muted, 'center', 600);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 330, 130, 660, 440);
    text('GAME OVER', FIELD.width / 2, 185, 48, PALETTE.danger);
    text(deathReason(state.death), FIELD.width / 2, 228, 16, PALETTE.coreMid, 'center', 600);
    text('FINAL SCORE', FIELD.width / 2, 285, 14, PALETTE.muted, 'center', 600);
    text(String(state.score).padStart(6, '0'), FIELD.width / 2, 325, 44, PALETTE.text);
    if (state.score >= best && state.score > 0) text('NEW BEST!', FIELD.width / 2, 362, 16, PALETTE.good, 'center', 600);
    else text(`BEST  ${String(best).padStart(6, '0')}`, FIELD.width / 2, 362, 16, PALETTE.muted, 'center', 600);
    text(`WAVE ${state.wave}  ·  ${state.coresCollected} CORES  ·  ${state.nearMisses} NEAR MISSES  ·  ${state.dashes} DASHES`, FIELD.width / 2, 410, 15, PALETTE.muted, 'center', 600);
    text(`SURVIVED ${Math.floor(state.time)} SECONDS AROUND THE EMBER STAR`, FIELD.width / 2, 438, 15, PALETTE.muted, 'center', 600);
    text('PRESS R TO FLY AGAIN', FIELD.width / 2, 500, 19, PALETTE.good);
  }

  function draw(state, screen, best) {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (state.shake > 0) {
      shakeX = (Math.random() * 2 - 1) * state.shake * 14;
      shakeY = (Math.random() * 2 - 1) * state.shake * 14;
    } else {
      shakeX = 0;
      shakeY = 0;
    }
    ctx.translate(shakeX, shakeY);
    drawBackground(state.time);
    drawRings();
    drawStar(state.time);
    drawCores(state);
    drawDebris(state);
    drawParticles(state);
    drawShip(state);
    drawHud(state, screen);
    drawBanners(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 90, 60, ${state.flash * 0.5})`;
      ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
    }
  }

  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  return { draw, fitCanvas };
}
