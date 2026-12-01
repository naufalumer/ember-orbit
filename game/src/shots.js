// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and the
// same seed always gives the same frame.
//
// The play pilot steers toward the nearest core it can reach safely and away
// from debris and the star, so it survives with a score on the board. The end
// pilot chases cores blindly, straight through the debris field, so it is
// caught out — as a hurried player is — and the frame is a real game over.

import { CENTRE, FIELD, STAR, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** The thrust that steers the ship toward `target` while fleeing `threats`. */
function steer(ship, target, threats) {
  let x = target.x - ship.x;
  let y = target.y - ship.y;
  const distance = Math.hypot(x, y) || 1;
  x /= distance;
  y /= distance;
  for (const threat of threats) {
    const dx = ship.x - threat.x;
    const dy = ship.y - threat.y;
    const threatDistance = Math.hypot(dx, dy) || 1;
    if (threatDistance < threat.radius) {
      const push = (threat.radius - threatDistance) / threat.radius;
      x += (dx / threatDistance) * push * 2.2;
      y += (dy / threatDistance) * push * 2.2;
    }
  }
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

/** The nearest core, preferring one the ship can reach without crossing the star. */
function pickCore(state) {
  let best = null;
  let bestScore = Infinity;
  for (const core of state.cores) {
    const distance = Math.hypot(core.x - state.ship.x, core.y - state.ship.y);
    const starDistance = Math.hypot(core.x - CENTRE.x, core.y - CENTRE.y);
    const penalty = starDistance < STAR.killRadius + 60 ? 400 : 0;
    const value = distance + penalty - core.ring.value;
    if (value < bestScore) {
      bestScore = value;
      best = core;
    }
  }
  return best;
}

function autopilot(state, reckless) {
  const ship = state.ship;
  if (ship === null) return { x: 0, y: 0 };
  const core = pickCore(state);
  const target = core === null ? { x: CENTRE.x, y: CENTRE.y - 260 } : core;
  const threats = [];
  if (!reckless) {
    for (const rock of state.debris) {
      threats.push({ x: rock.x, y: rock.y, radius: rock.radius + 95 });
    }
    threats.push({ x: CENTRE.x, y: CENTRE.y, radius: STAR.killRadius + 110 });
  }
  return steer(ship, target, threats);
}

function dashWhenUseful(state) {
  // Dash when a rock is close and ahead of the ship's motion, to slip past it.
  const ship = state.ship;
  if (ship === null) return false;
  for (const rock of state.debris) {
    const dx = rock.x - ship.x;
    const dy = rock.y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 110) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const reckless = name === 'end';
  for (let index = 0; index < limit / STEP; index += 1) {
    const thrust = autopilot(world.state, reckless);
    const dash = !reckless && dashWhenUseful(world.state);
    if (world.step(STEP, thrust, dash, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
