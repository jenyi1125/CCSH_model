const TEAMS = new Set(['player', 'defender']);

function createPossessionState(options = {}) {
  const team = TEAMS.has(options.team) ? options.team : 'player';
  return {
    team,
    phase: options.phase === 'live' ? 'live' : 'inbound',
    inboundRemaining: Math.max(0, Number(options.inboundSeconds ?? 0.8) || 0),
    reason: options.reason || '開賽',
    sequence: 0
  };
}

function awardPossession(state, team, reason = '球權轉換', inboundSeconds = 0.8) {
  if (!state || !TEAMS.has(team)) return state;
  state.team = team;
  state.phase = 'inbound';
  state.inboundRemaining = Math.max(0, Number(inboundSeconds) || 0);
  state.reason = reason;
  state.sequence = (state.sequence || 0) + 1;
  return state;
}

function stepPossession(state, dt) {
  if (!state || state.phase !== 'inbound') return state;
  state.inboundRemaining = Math.max(0, state.inboundRemaining - Math.max(0, Number(dt) || 0));
  if (state.inboundRemaining <= 0) state.phase = 'live';
  return state;
}

function canControlBall(state, team) {
  return Boolean(state && state.phase === 'live' && state.team === team);
}

function getOtherTeam(team) {
  if (team === 'player') return 'defender';
  if (team === 'defender') return 'player';
  return null;
}

module.exports = { createPossessionState, awardPossession, stepPossession, canControlBall, getOtherTeam };
