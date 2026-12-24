function moveDefender(state, target, dt, speed = 4) {
  const step = Math.min(Math.max(dt, 0), 0.05);
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.001) return state;
  const travel = Math.min(distance, speed * step);
  state.x += (dx / distance) * travel;
  state.z += (dz / distance) * travel;
  return state;
}
module.exports = { moveDefender };
