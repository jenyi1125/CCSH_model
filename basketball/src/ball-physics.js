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
  const hoopY = 2.95;
  const descendingThroughRim = previous.y > hoopY && current.y <= hoopY;
  if (!descendingThroughRim) return false;
  const t = (hoopY - previous.y) / (current.y - previous.y);
  const x = previous.x + (current.x - previous.x) * t;
  const z = previous.z + (current.z - previous.z) * t;
  return Math.abs(x) <= radius && Math.abs(z - hoopZ) <= radius;
}

function getShotPoints(distanceToHoop, threePointDistance = 6.75) {
  return distanceToHoop >= threePointDistance ? 3 : 2;
}

function crossoverBlend(remaining, duration = 0.34) {
  if (remaining <= 0) return 0;
  const progress = Math.min(1, Math.max(0, 1 - remaining / duration));
  return Math.sin(progress * Math.PI);
}

module.exports = { stepDribbleBall, stepProjectile, crossedHoop, getShotPoints, crossoverBlend };
