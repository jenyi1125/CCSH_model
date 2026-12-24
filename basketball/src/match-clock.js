function stepMatchClock(remainingSeconds, dt) {
  const remaining = Math.max(0, Number(remainingSeconds) || 0);
  const elapsed = Math.max(0, Number(dt) || 0);
  return Math.max(0, remaining - elapsed);
}

function formatMatchClock(remainingSeconds) {
  const total = Math.max(0, Math.ceil(Number(remainingSeconds) || 0));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function isMatchExpired(remainingSeconds) {
  return Number(remainingSeconds) <= 0;
}

module.exports = { stepMatchClock, formatMatchClock, isMatchExpired };
