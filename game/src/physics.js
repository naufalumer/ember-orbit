// The small physics helpers every moving thing shares: gravity from the ember
// star, damped motion, circle collisions, and the near-miss test that pays for
// risk. Nothing here knows about screens or drawing.

import { CENTRE, STAR } from './config.js';

/** The star's pull on a point: stronger close in, capped so nothing explodes. */
export function gravityAt(x, y) {
  const dx = CENTRE.x - x;
  const dy = CENTRE.y - y;
  const distanceSq = dx * dx + dy * dy;
  const distance = Math.sqrt(distanceSq) || 1;
  const accel = Math.min(STAR.gravity / distanceSq, STAR.maxGravityAccel);
  return { x: (dx / distance) * accel, y: (dy / distance) * accel };
}

/** Move a body one step under thrust, gravity and drag, and clamp its speed. */
export function integrate(body, dt, thrust, maxSpeed, drag) {
  const gravity = gravityAt(body.x, body.y);
  body.vx += (thrust.x + gravity.x) * dt;
  body.vy += (thrust.y + gravity.y) * dt;
  const dragFactor = Math.max(0, 1 - drag * dt);
  body.vx *= dragFactor;
  body.vy *= dragFactor;
  const speed = Math.hypot(body.vx, body.vy);
  if (speed > maxSpeed) {
    body.vx = (body.vx / speed) * maxSpeed;
    body.vy = (body.vy / speed) * maxSpeed;
  }
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

/** True when two circles overlap. */
export function circlesHit(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const reach = a.radius + b.radius;
  return dx * dx + dy * dy < reach * reach;
}

/** True when two circles are close but not touching: the near-miss band. */
export function circlesNear(a, b, band) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const distance = Math.hypot(dx, dy);
  const reach = a.radius + b.radius;
  return distance >= reach && distance < reach + band;
}

/** Keep a point inside the field, bouncing it softly off the walls. */
export function bounceWalls(body, width, height) {
  if (body.x < body.radius) {
    body.x = body.radius;
    body.vx = Math.abs(body.vx) * 0.6;
  } else if (body.x > width - body.radius) {
    body.x = width - body.radius;
    body.vx = -Math.abs(body.vx) * 0.6;
  }
  if (body.y < body.radius) {
    body.y = body.radius;
    body.vy = Math.abs(body.vy) * 0.6;
  } else if (body.y > height - body.radius) {
    body.y = height - body.radius;
    body.vy = -Math.abs(body.vy) * 0.6;
  }
}

/** The distance from the star's centre, for the value rings. */
export function distanceFromStar(x, y) {
  return Math.hypot(x - CENTRE.x, y - CENTRE.y);
}
