// The world: one state object, advanced in fixed steps. It owns the ship, the
// drifting ember cores, the spiralling debris, the waves, the score and the
// combo — and it reports what happened each step as event bits, so the loop
// can play the right sound and the renderer can show the right banner.
//
// Death always names its cause: DEATH_DEBRIS or DEATH_STAR, and the game-over
// screen says it in plain words.

import {
  CENTRE, CORE, DEBRIS, FIELD, LIVES, POOL_SIZE, RINGS, SHIP, STAR, WAVE,
} from './config.js';
import { bounceWalls, circlesHit, circlesNear, distanceFromStar, gravityAt, integrate } from './physics.js';

export const EVENT_PICKUP = 1;
export const EVENT_NEAR_MISS = 2;
export const EVENT_HIT = 4;
export const EVENT_WAVE_CLEAR = 8;
export const EVENT_OVER = 16;
export const EVENT_DASH = 32;

export const DEATH_NONE = 0;
export const DEATH_DEBRIS = 1;
export const DEATH_STAR = 2;

export function deathReason(death) {
  if (death === DEATH_DEBRIS) return 'SHATTERED BY DEBRIS';
  if (death === DEATH_STAR) return 'SWALLOWED BY THE EMBER STAR';
  return '';
}

function ringFor(x, y) {
  const distance = distanceFromStar(x, y);
  for (const ring of RINGS) {
    if (distance <= ring.maxRadius) return ring;
  }
  return RINGS[RINGS.length - 1];
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    lives: LIVES,
    wave: 1,
    waveCollected: 0,
    waveQuota: WAVE.quotaBase + WAVE.quotaPerWave,
    combo: 1,
    comboTimer: 0,
    comboCount: 0,
    coresCollected: 0,
    nearMisses: 0,
    dashes: 0,
    deaths: 0,
    death: DEATH_NONE,
    ship: null,
    cores: [],
    debris: [],
    particles: [],
    banners: [],
    shake: 0,
    flash: 0,
    attract: false,
  };

  let debrisTimer = 1.2;
  let wavePause = 0;

  function spawnShip() {
    return {
      x: CENTRE.x,
      y: CENTRE.y - 300,
      vx: 0,
      vy: 0,
      radius: SHIP.radius,
      angle: -Math.PI / 2,
      invulnerable: SHIP.respawnInvulnerable,
      dashTimer: 0,
      thrusting: false,
    };
  }

  function spawnCore() {
    const angle = random.range(0, Math.PI * 2);
    const orbit = random.range(CORE.minOrbit, CORE.maxOrbit);
    const x = CENTRE.x + Math.cos(angle) * orbit;
    const y = CENTRE.y + Math.sin(angle) * orbit;
    const tangent = angle + Math.PI / 2;
    // A near-circular orbit: the speed that balances the star's pull at this radius.
    const pull = Math.min(STAR.gravity / (orbit * orbit), STAR.maxGravityAccel);
    const orbitalSpeed = Math.sqrt(pull * orbit) * random.range(0.9, 1.1);
    return {
      x, y,
      vx: Math.cos(tangent) * orbitalSpeed,
      vy: Math.sin(tangent) * orbitalSpeed,
      radius: CORE.radius,
      pulse: random.range(0, Math.PI * 2),
      ring: ringFor(x, y),
    };
  }

  function spawnDebris() {
    const edge = random.int(0, 3);
    let x;
    let y;
    if (edge === 0) { x = random.range(0, FIELD.width); y = -30; } else if (edge === 1) { x = FIELD.width + 30; y = random.range(0, FIELD.height); } else if (edge === 2) { x = random.range(0, FIELD.width); y = FIELD.height + 30; } else { x = -30; y = random.range(0, FIELD.height); }
    const toCentre = Math.atan2(CENTRE.y - y, CENTRE.x - x);
    const speed = (DEBRIS.baseSpeed + DEBRIS.speedPerWave * (state.wave - 1)) * random.range(0.85, 1.2);
    const tangent = toCentre + random.pick([-1, 1]) * random.range(0.35, 0.8);
    const radius = random.range(DEBRIS.minRadius, DEBRIS.maxRadius);
    return {
      x, y,
      vx: Math.cos(tangent) * speed,
      vy: Math.sin(tangent) * speed,
      radius,
      spin: random.range(-2.4, 2.4),
      angle: random.range(0, Math.PI * 2),
      points: random.int(5, 7),
      nearMissed: false,
    };
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= POOL_SIZE) return;
      const angle = random.range(0, Math.PI * 2);
      const velocity = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: random.range(0.35, 0.8),
        maxLife: 0.8,
        size: random.range(1.5, 3.5),
        colour,
      });
    }
  }

  function addBanner(text, subtext, seconds) {
    state.banners.push({ text, subtext, timer: seconds, max: seconds });
  }

  function loseLife(death, events) {
    state.lives -= 1;
    state.deaths += 1;
    state.death = death;
    state.combo = 1;
    state.comboCount = 0;
    state.comboTimer = 0;
    state.shake = 0.5;
    state.flash = 0.35;
    burst(state.ship.x, state.ship.y, '#ff5a3c', 42, 260);
    burst(state.ship.x, state.ship.y, '#7df9ff', 20, 180);
    if (state.lives <= 0) return events | EVENT_OVER;
    addBanner(deathReason(death), state.lives === 1 ? 'ONE SKIFF LEFT' : `${state.lives} SKIFFS LEFT`, 1.6);
    state.ship = spawnShip();
    return events | EVENT_HIT;
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.waveCollected = 0;
    state.waveQuota = WAVE.quotaBase + WAVE.quotaPerWave;
    state.combo = 1;
    state.comboTimer = 0;
    state.comboCount = 0;
    state.coresCollected = 0;
    state.nearMisses = 0;
    state.dashes = 0;
    state.deaths = 0;
    state.death = DEATH_NONE;
    state.ship = spawnShip();
    state.cores = [];
    state.debris = [];
    state.particles = [];
    state.banners = [];
    state.shake = 0;
    state.flash = 0;
    state.attract = false;
    debrisTimer = 1.2;
    wavePause = 0;
    const target = Math.min(CORE.baseCount + CORE.countPerWave, CORE.maxCount);
    for (let i = 0; i < target; i += 1) state.cores.push(spawnCore());
    addBanner('WAVE 1', 'HARVEST THE EMBER CORES', 2.0);
  }

  /**
   * Advance the world one fixed step.
   * `thrust` is a unit vector (or 0, 0), `dash` is true on the frame the player
   * dashes, `attract` runs the title-screen drift with no ship and no deaths.
   */
  function step(dt, thrust, dash, attract) {
    let events = 0;
    state.time += dt;
    state.attract = attract;
    state.shake = Math.max(0, state.shake - dt);
    state.flash = Math.max(0, state.flash - dt);
    for (const banner of state.banners) banner.timer -= dt;
    state.banners = state.banners.filter((banner) => banner.timer > 0);

    for (const particle of state.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.98;
      particle.vy *= 0.98;
    }
    state.particles = state.particles.filter((particle) => particle.life > 0);

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    // Cores drift on their orbits; debris spirals in under the star's pull.
    for (const core of state.cores) {
      const gravity = gravityAt(core.x, core.y);
      core.vx += gravity.x * dt * 0.25;
      core.vy += gravity.y * dt * 0.25;
      core.x += core.vx * dt;
      core.y += core.vy * dt;
      core.pulse += dt * 4;
      bounceWalls(core, FIELD.width, FIELD.height);
    }
    for (const rock of state.debris) {
      const gravity = gravityAt(rock.x, rock.y);
      rock.vx += gravity.x * dt * 0.6;
      rock.vy += gravity.y * dt * 0.6;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (distanceFromStar(rock.x, rock.y) < STAR.radius * 0.8) rock.dead = true;
    }
    state.debris = state.debris.filter((rock) => !rock.dead
      && rock.x > -80 && rock.x < FIELD.width + 80 && rock.y > -80 && rock.y < FIELD.height + 80);

    if (wavePause > 0) {
      wavePause -= dt;
      if (wavePause <= 0 && !attract) {
        state.wave += 1;
        state.waveCollected = 0;
        state.waveQuota = WAVE.quotaBase + WAVE.quotaPerWave * state.wave;
        addBanner(`WAVE ${state.wave}`, 'THE FIELD GROWS HOSTILE', 2.0);
      }
    } else {
      debrisTimer -= dt;
      const interval = Math.max(
        DEBRIS.baseInterval - DEBRIS.intervalPerWave * (state.wave - 1),
        DEBRIS.minInterval,
      );
      if (debrisTimer <= 0) {
        debrisTimer = interval * random.range(0.8, 1.25);
        state.debris.push(spawnDebris());
        if (state.wave >= 3 && random.next() < 0.35) state.debris.push(spawnDebris());
      }
    }

    const ship = state.ship;
    if (ship === null || attract) {
      // Title-screen drift: cores and debris move, nothing can die.
      if (state.cores.length < CORE.baseCount) state.cores.push(spawnCore());
      return events;
    }

    ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    ship.dashTimer = Math.max(0, ship.dashTimer - dt);
    ship.thrusting = thrust.x !== 0 || thrust.y !== 0;
    if (ship.thrusting) ship.angle = Math.atan2(thrust.y, thrust.x);

    if (dash && ship.dashTimer <= 0) {
      const dir = ship.thrusting ? thrust : { x: Math.cos(ship.angle), y: Math.sin(ship.angle) };
      ship.vx += dir.x * SHIP.dashImpulse;
      ship.vy += dir.y * SHIP.dashImpulse;
      ship.dashTimer = SHIP.dashCooldown;
      ship.invulnerable = Math.max(ship.invulnerable, SHIP.dashInvulnerable);
      state.dashes += 1;
      burst(ship.x, ship.y, '#7df9ff', 10, 120);
      events |= EVENT_DASH;
    }

    integrate(ship, dt, { x: thrust.x * SHIP.thrust, y: thrust.y * SHIP.thrust }, SHIP.maxSpeed, SHIP.drag);
    bounceWalls(ship, FIELD.width, FIELD.height);

    // The star itself kills: drift too close and the skiff is gone.
    if (distanceFromStar(ship.x, ship.y) < STAR.killRadius + ship.radius * 0.4) {
      return loseLife(DEATH_STAR, events);
    }

    // Cores: collect, score by ring and combo, and keep the field stocked.
    for (let i = state.cores.length - 1; i >= 0; i -= 1) {
      const core = state.cores[i];
      if (!circlesHit(ship, core)) continue;
      const ring = ringFor(core.x, core.y);
      const points = Math.round(ring.value * state.combo);
      state.score += points;
      state.coresCollected += 1;
      state.comboCount += 1;
      state.combo = Math.min(CORE.comboMax, 1 + state.comboCount * CORE.comboStep);
      state.comboTimer = CORE.comboSeconds;
      state.waveCollected += 1;
      burst(core.x, core.y, ring.colour, 16, 160);
      state.cores.splice(i, 1);
      events |= EVENT_PICKUP;
      if (state.waveCollected >= state.waveQuota) {
        const bonus = WAVE.clearBonus * state.wave;
        state.score += bonus;
        state.waveCollected = 0;
        wavePause = 2.2;
        addBanner(`WAVE ${state.wave} CLEAR`, `BONUS +${bonus}`, 2.2);
        events |= EVENT_WAVE_CLEAR;
      }
    }
    const targetCores = Math.min(CORE.baseCount + CORE.countPerWave * state.wave, CORE.maxCount);
    while (state.cores.length < targetCores) state.cores.push(spawnCore());

    // Debris: a hit costs a life; a close shave pays and feeds the combo.
    for (const rock of state.debris) {
      if (circlesHit(ship, rock)) {
        if (ship.invulnerable > 0) continue;
        return loseLife(DEATH_DEBRIS, events);
      }
      if (!rock.nearMissed && circlesNear(ship, rock, DEBRIS.nearMissRadius)) {
        rock.nearMissed = true;
        state.nearMisses += 1;
        state.score += Math.round(DEBRIS.nearMissPoints * state.combo);
        state.comboTimer = Math.max(state.comboTimer, 1.5);
        events |= EVENT_NEAR_MISS;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
