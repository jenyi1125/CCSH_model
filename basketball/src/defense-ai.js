function getHesitationStunDuration(handle = 50) {
  const control = Math.max(0, Math.min(100, Number(handle) || 0));
  return 0.04 + (control / 100) * 0.11;
}

function getCrossoverStunDuration(handle = 50) {
  const control = Math.max(0, Math.min(100, Number(handle) || 0));
  return 0.08 + (control / 100) * 0.24;
}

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

function resolvePlayerContact(player, defender, minDistance = 0.84) {
  let dx = player.x - defender.x;
  let dz = player.z - defender.z;
  let distance = Math.hypot(dx, dz);
  if (distance >= minDistance) return false;
  if (distance < 0.001) {
    dx = 0.001;
    dz = 0;
    distance = 0.001;
  }
  const separation = (minDistance - distance) * 0.65;
  player.x += (dx / distance) * separation;
  player.z += (dz / distance) * separation;
  return true;
}

module.exports = { getHesitationStunDuration, getCrossoverStunDuration, moveDefender, resolvePlayerContact };
