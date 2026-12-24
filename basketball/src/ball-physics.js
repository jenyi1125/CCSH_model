const COURT = require('./court-config.js');

function stepDribbleBall(state, dt, options = {}) {
  const gravity = options.gravity ?? 12;
  const floorY = options.floorY ?? 0.25;
  const restitution = options.restitution ?? 0.62;
  const bounceSpeed = options.bounceSpeed ?? 4.2;
  const step = Math.min(Math.max(dt, 0), 0.05);
  state.vy -= gravity * step;
  state.y += state.vy * step;
  if (state.y <= floorY) {
    state.y = floorY;
    state.vy = Math.max(-state.vy * restitution, bounceSpeed);
  }
  return state;
}


function resolveDribbleHandContact(ball, hand, options = {}) {
  const contactWindow = options.contactWindow ?? 0.2;
  const maxReach = options.maxReach ?? 0.52;
  if (ball.y < hand.y - contactWindow) return false;
  const dx = ball.x - hand.x;
  const dy = ball.y - hand.y;
  const dz = ball.z - hand.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance <= maxReach || distance < 0.0001) return false;
  const scale = maxReach / distance;
  ball.x = hand.x + dx * scale;
  ball.y = hand.y + dy * scale;
  ball.z = hand.z + dz * scale;
  return true;
}


function stepLooseBall(state, dt, options = {}) {
  const step = Math.min(Math.max(dt, 0), 0.05);
  const gravity = options.gravity ?? 9.81;
  const floorY = options.floorY ?? 0.25;
  const restitution = options.restitution ?? 0.38;
  const friction = Math.pow(options.friction ?? 0.985, step * 60);
  state.vy -= gravity * step;
  state.x += state.vx * step;
  state.y += state.vy * step;
  state.z += state.vz * step;
  state.vx *= friction;
  state.vz *= friction;
  state.age = (state.age || 0) + step;
  if (state.y <= floorY) {
    state.y = floorY;
    state.vy = Math.abs(state.vy) > 0.7 ? -state.vy * restitution : 0;
    state.vx *= 0.82;
    state.vz *= 0.82;
  }
  return state;
}


function canPickupLooseBall(ball, player, options = {}) {
  if ((ball.age || 0) < (options.minimumAge ?? 0.22)) return false;
  const dx = ball.x - player.x;
  const dy = ball.y - (options.playerCenterY ?? 0.9);
  const dz = ball.z - player.z;
  return Math.hypot(dx, dy, dz) < (options.radius ?? 0.95);
}

function stepProjectile(state, dt, gravity = 9.81) {
  const step = Math.min(Math.max(dt, 0), 0.05);
  state.previous = { x: state.x, y: state.y, z: state.z };
  state.vx *= Math.pow(0.999, step * 60);
  state.vz *= Math.pow(0.999, step * 60);
  state.vy -= gravity * step;
  state.x += state.vx * step;
  state.y += state.vy * step;
  state.z += state.vz * step;
  state.age = (state.age || 0) + step;
  return state;
}

function crossedHoop(previous, current, hoopZ, radius = 0.23) {
  const hoopY = COURT.hoopHeight;
  const descendingThroughRim = previous.y > hoopY && current.y <= hoopY;
  if (!descendingThroughRim) return false;
  const t = (hoopY - previous.y) / (current.y - previous.y);
  const x = previous.x + (current.x - previous.x) * t;
  const z = previous.z + (current.z - previous.z) * t;
  return Math.abs(x) <= radius && Math.abs(z - hoopZ) <= radius;
}

function resolveRimCollision(state, hoopZ, options = {}) {
  const hoopY = options.hoopY ?? COURT.hoopHeight;
  const ringRadius = options.ringRadius ?? 0.48;
  const contactDistance = options.ballRadius ?? 0.25 + (options.tubeRadius ?? 0.045);
  const dx = state.x;
  const dz = state.z - hoopZ;
  const radial = Math.hypot(dx, dz);
  if (radial < 0.0001) return false;
  const vertical = state.y - hoopY;
  const ringOffset = radial - ringRadius;
  const distance = Math.hypot(ringOffset, vertical);
  if (distance >= contactDistance || distance < 0.0001) return false;
  const nx = (dx / radial) * (ringOffset / distance);
  const nz = (dz / radial) * (ringOffset / distance);
  const ny = vertical / distance;
  const velocityAlongNormal = state.vx * nx + state.vy * ny + state.vz * nz;
  if (velocityAlongNormal >= 0) return false;
  const restitution = options.restitution ?? 0.58;
  const impulse = (1 + restitution) * velocityAlongNormal;
  state.vx -= impulse * nx;
  state.vy -= impulse * ny;
  state.vz -= impulse * nz;
  const correction = contactDistance - distance + 0.001;
  state.x += nx * correction;
  state.y += ny * correction;
  state.z += nz * correction;
  return true;
}

function resolveBackboardCollision(state, hoopZ, options = {}) {
  const previous = state.previous;
  if (!previous) return false;
  const sign = Math.sign(hoopZ) || 1;
  const planeZ = hoopZ + sign * (options.boardOffset ?? 0.65);
  const crossed = sign > 0
    ? previous.z < planeZ && state.z >= planeZ
    : previous.z > planeZ && state.z <= planeZ;
  if (!crossed || Math.abs(state.x) > 0.9 || state.y < 2.65 || state.y > 3.85) return false;
  state.z = planeZ - sign * (options.ballRadius ?? 0.25);
  state.vz = -sign * Math.abs(state.vz) * (options.restitution ?? 0.62);
  state.vx *= 0.82;
  state.vy *= 0.9;
  return true;
}

function resolvePlayerBallCollision(ball, player, options = {}) {
  if ((ball.age || 0) < (options.gracePeriod ?? 0.18)) return false;
  const dx = ball.x - player.x;
  const dy = ball.y - (options.bodyCenterY ?? 1.25);
  const dz = ball.z - player.z;
  const distance = Math.hypot(dx, dy, dz);
  const radius = options.radius ?? 0.75;
  if (distance >= radius || distance < 0.0001) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  const nz = dz / distance;
  const velocityAlongNormal = ball.vx * nx + ball.vy * ny + ball.vz * nz;
  if (velocityAlongNormal >= 0) return false;
  const restitution = options.restitution ?? 0.45;
  const impulse = (1 + restitution) * velocityAlongNormal;
  ball.vx -= impulse * nx;
  ball.vy -= impulse * ny;
  ball.vz -= impulse * nz;
  const correction = radius - distance + 0.001;
  ball.x += nx * correction;
  ball.y += ny * correction;
  ball.z += nz * correction;
  return true;
}


function resolveBlockCollision(ball, defender, options = {}) {
  if ((ball.age || 0) < (options.gracePeriod ?? 0.12)) return false;
  const dx = ball.x - defender.x;
  const dy = ball.y - (options.centerY ?? (2.05 + (defender.y || 0)));
  const dz = ball.z - defender.z;
  const distance = Math.hypot(dx, dy, dz);
  const radius = options.radius ?? 0.68;
  if (distance >= radius || distance < 0.0001) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  const nz = dz / distance;
  const velocityAlongNormal = ball.vx * nx + ball.vy * ny + ball.vz * nz;
  if (velocityAlongNormal >= 0) return false;
  const restitution = options.restitution ?? 0.68;
  const impulse = (1 + restitution) * velocityAlongNormal;
  ball.vx -= impulse * nx;
  ball.vy -= impulse * ny;
  ball.vz -= impulse * nz;
  const correction = radius - distance + 0.001;
  ball.x += nx * correction;
  ball.y += ny * correction;
  ball.z += nz * correction;
  return true;
}

function getFinishVelocity(start, target, angleDegrees = 55, gravity = 9.81) {
  const dx = target.x - start.x;
  const dz = target.z - start.z;
  const horizontalDistance = Math.hypot(dx, dz);
  const dy = target.y - start.y;
  if (horizontalDistance < 0.001) return null;
  const angle = angleDegrees * Math.PI / 180;
  const cosine = Math.cos(angle);
  const denominator = 2 * cosine * cosine * (horizontalDistance * Math.tan(angle) - dy);
  if (denominator <= 0) return null;
  const speed = Math.sqrt(gravity * horizontalDistance * horizontalDistance / denominator);
  const horizontalSpeed = speed * cosine;
  return {
    vx: dx / horizontalDistance * horizontalSpeed,
    vy: speed * Math.sin(angle),
    vz: dz / horizontalDistance * horizontalSpeed
  };
}

function getShotPoints(distanceToHoop, threePointDistance = COURT.threePointDistance) {
  return distanceToHoop >= threePointDistance ? 3 : 2;
}

function crossoverBlend(remaining, duration = 0.34) {
  if (remaining <= 0) return 0;
  const progress = Math.min(1, Math.max(0, 1 - remaining / duration));
  return Math.sin(progress * Math.PI);
}

module.exports = { resolveDribbleHandContact, stepDribbleBall, stepLooseBall, canPickupLooseBall, stepProjectile, crossedHoop, resolveRimCollision, resolveBackboardCollision, resolvePlayerBallCollision, resolveBlockCollision, getFinishVelocity, getShotPoints, crossoverBlend };
