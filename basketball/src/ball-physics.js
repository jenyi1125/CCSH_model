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
function crossoverBlend(remaining, duration = 0.34) {
  if (remaining <= 0) return 0;
  const progress = Math.min(1, Math.max(0, 1 - remaining / duration));
  return Math.sin(progress * Math.PI);
}
module.exports = { stepDribbleBall, crossoverBlend };
