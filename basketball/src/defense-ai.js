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


function attemptSteal(ball, defender, handle = 50, options = {}) {
  if (options.protecting || options.postingUp || (options.cooldown ?? 0) > 0) return false;
  if (ball.y > (options.maxBallHeight ?? 0.82)) return false;
  const distance = Math.hypot(ball.x - defender.x, ball.z - defender.z);
  const control = Math.max(0, Math.min(100, Number(handle) || 0));
  const reach = (options.baseReach ?? 1.85) - control * 0.003;
  return distance < reach;
}


function isOffensiveFoul(movement, player, defender, options = {}) {
  if (options.protecting || options.postingUp) return false;
  if ((options.speed ?? 0) < (options.minimumSpeed ?? 6.5)) return false;
  const moveLength = Math.hypot(movement.x, movement.z);
  const dx = defender.x - player.x;
  const dz = defender.z - player.z;
  const distance = Math.hypot(dx, dz);
  if (moveLength < 0.0001 || distance < 0.0001) return false;
  const towardDot = (movement.x * dx + movement.z * dz) / (moveLength * distance);
  return towardDot > (options.directionThreshold ?? 0.72);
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

module.exports = { getHesitationStunDuration, getCrossoverStunDuration, attemptSteal, isOffensiveFoul, moveDefender, resolvePlayerContact };
