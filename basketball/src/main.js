import * as THREE from 'three';
const COURT = require('./court-config.js');
const audio = require('./audio.js');
const soundToggle = document.querySelector('#sound-toggle');
if (soundToggle) {
  soundToggle.addEventListener('click', () => {
    const muted = audio.setMuted(!audio.isMuted());
    soundToggle.textContent = muted ? '音效：關' : '音效：開';
    if (!muted) audio.unlockAudio();
  });
}
const { stepDribbleBall, resolveDribbleHandContact, stepLooseBall, canPickupLooseBall, stepProjectile, crossedHoop, resolveRimCollision, resolveBackboardCollision, resolvePlayerBallCollision, resolveBlockCollision, getFinishVelocity, getShotPoints, crossoverBlend } = require('./ball-physics.js');
const roster = require('./players.js');
const { stepMatchClock, formatMatchClock, isMatchExpired } = require('./match-clock.js');
const { createPossessionState, awardPossession, stepPossession, canControlBall } = require('./possession-flow.js');
const { getHesitationStunDuration, getCrossoverStunDuration, attemptSteal, isOffensiveFoul, moveDefender, resolvePlayerContact } = require('./defense-ai.js');

const root = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9cc8e8');
scene.fog = new THREE.Fog('#9cc8e8', 34, 78);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 140);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
root.append(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x52705b, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 2.4);
sun.position.set(-8, 16, 10);
sun.castShadow = true;
scene.add(sun);

const court = new THREE.Mesh(
  new THREE.BoxGeometry(COURT.width, 0.22, COURT.length),
  new THREE.MeshStandardMaterial({ color: '#b87948', roughness: 0.82 })
);
court.position.y = -0.12;
court.receiveShadow = true;
scene.add(court);

const lineMaterial = new THREE.MeshBasicMaterial({ color: '#fff0d2' });
function courtLine(x, z, width, depth) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.025, depth), lineMaterial);
  mesh.position.set(x, 0.01, z);
  scene.add(mesh);
}
courtLine(0, 0, COURT.width - 0.2, 0.07);
courtLine(0, -COURT.length / 2 + 0.2, COURT.width - 0.2, 0.07);
courtLine(0, COURT.length / 2 - 0.2, COURT.width - 0.2, 0.07);
courtLine(-COURT.width / 2 + 0.1, 0, 0.07, COURT.length - 0.4);
courtLine(COURT.width / 2 - 0.1, 0, 0.07, COURT.length - 0.4);
courtLine(0, 0, 0.07, COURT.length - 0.4);
function addThreePointArc(hoopZ, direction) {
  const points = [];
  for (let i = 0; i <= 80; i++) {
    const angle = Math.PI * i / 80;
    points.push(new THREE.Vector3(
      COURT.threePointDistance * Math.cos(angle),
      0.025,
      hoopZ - direction * COURT.threePointDistance * Math.sin(angle)
    ));
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  scene.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: '#fff0d2' })));
}
addThreePointArc(COURT.hoopZ, 1);
addThreePointArc(-COURT.hoopZ, -1);

const centerCircle = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.035, 8, 64), lineMaterial);
centerCircle.rotation.x = Math.PI / 2;
centerCircle.position.y = 0.03;
scene.add(centerCircle);

for (const z of [-COURT.poleZ, COURT.poleZ]) {
  const direction = z > 0 ? 1 : -1;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.12, 3.1, 12),
    new THREE.MeshStandardMaterial({ color: '#59636b' })
  );
  pole.position.set(0, 1.55, z + direction * COURT.poleBackOffset);
  scene.add(pole);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.05, 0.1),
    new THREE.MeshStandardMaterial({ color: '#eaf4f4' })
  );
  board.position.set(0, 3.25, z + direction * COURT.backboardOffset);
  scene.add(board);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.045, 10, 32),
    new THREE.MeshStandardMaterial({ color: '#e75b36' })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, COURT.hoopHeight, z + direction * COURT.rimOffset);
  scene.add(rim);
}

const player = new THREE.Group();
scene.add(player);

const defender = new THREE.Group();
const defenderBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.43, 1.18, 12), new THREE.MeshStandardMaterial({ color: '#a7353d' }));
defenderBody.position.y = 1.5;
defender.add(defenderBody);
const defenderHead = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), new THREE.MeshStandardMaterial({ color: '#bd805d' }));
defenderHead.position.y = 2.3;
defender.add(defenderHead);
const defenderShorts = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.18, 3, 8), new THREE.MeshStandardMaterial({ color: '#202a38' }));
defenderShorts.position.y = 0.85;
defender.add(defenderShorts);
const defenderArms = [];
for (const side of [-1, 1]) {
  const armPivot = new THREE.Group();
  armPivot.position.set(side * 0.44, 1.9, 0);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.52, 3, 8), new THREE.MeshStandardMaterial({ color: '#bd805d' }));
  arm.position.y = -0.3;
  armPivot.add(arm);
  defender.add(armPivot);
  defenderArms.push(armPivot);
}
scene.add(defender);
defender.position.set(0, 0, 5);

// 5-on-5 lineups: the controlled player + four spacing teammates,
// matched by four AI defenders plus the primary on-ball defender.
function createTeamActor(color) {
  const actor = new THREE.Group();
  const uniform = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
  const skinTone = new THREE.MeshStandardMaterial({ color: '#bd805d', roughness: 0.9 });
  const shortsMaterial = new THREE.MeshStandardMaterial({ color: '#17263b' });
  const shoeMaterial = new THREE.MeshStandardMaterial({ color: '#f1eee5' });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.39, 0.92, 12), uniform);
  body.position.y = 1.48;
  actor.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 10), skinTone);
  neck.position.y = 2.02;
  actor.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), skinTone);
  head.scale.set(0.88, 1.12, 0.9);
  head.position.y = 2.23;
  actor.add(head);
  const shortsMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.42, 12), shortsMaterial);
  shortsMesh.position.y = 0.82;
  actor.add(shortsMesh);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.72, 9), skinTone);
    arm.position.set(side * 0.43, 1.48, 0);
    arm.rotation.z = side * -0.12;
    actor.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), skinTone);
    hand.position.set(side * 0.46, 1.08, 0);
    actor.add(hand);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.105, 0.55, 9), skinTone);
    leg.position.set(side * 0.17, 0.35, 0);
    actor.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.38), shoeMaterial);
    shoe.position.set(side * 0.17, 0.08, 0.08);
    actor.add(shoe);
  }
  return actor;
}
const teammates = Array.from({ length: 4 }, () => {
  const actor = createTeamActor('#2368a0');
  scene.add(actor);
  return actor;
});
const opponentTeam = Array.from({ length: 4 }, () => {
  const actor = createTeamActor('#a7353d');
  scene.add(actor);
  return actor;
});
const teamSlots = [
  { x: -5.15, z: -2.4 },
  { x: -2.85, z: 2.8 },
  { x: 2.85, z: 2.8 },
  { x: 5.15, z: -2.4 }
];

const jersey = new THREE.MeshStandardMaterial({ color: '#2368a0' });
const skin = new THREE.MeshStandardMaterial({ color: '#bd805d' });
const shorts = new THREE.MeshStandardMaterial({ color: '#182b49' });
let currentPlayer = roster[0];
const numberCanvas = document.createElement('canvas');
numberCanvas.width = 256;
numberCanvas.height = 256;
const numberContext = numberCanvas.getContext('2d');
const numberTexture = new THREE.CanvasTexture(numberCanvas);
numberTexture.colorSpace = THREE.SRGBColorSpace;
const playerSelect = document.querySelector('#player-select');
const playerStats = document.querySelector('#player-stats');
function applyPlayer(id) {
  currentPlayer = roster.find((item) => item.id === id) || roster[0];
  jersey.color.set(currentPlayer.color);
  numberContext.clearRect(0, 0, 256, 256);
  numberContext.font = '900 156px system-ui';
  numberContext.textAlign = 'center';
  numberContext.textBaseline = 'middle';
  numberContext.lineWidth = 14;
  numberContext.strokeStyle = '#17232d';
  numberContext.fillStyle = '#ffffff';
  numberContext.strokeText(String(currentPlayer.number), 128, 132);
  numberContext.fillText(String(currentPlayer.number), 128, 132);
  numberTexture.needsUpdate = true;
  if (playerStats) playerStats.textContent = `速度 ${currentPlayer.speed} · 投籃 ${currentPlayer.shooting} · 控球 ${currentPlayer.handle} · ${currentPlayer.skill}`;
}
if (playerSelect) {
  roster.forEach((item) => {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name;
    playerSelect.append(option);
  });
  playerSelect.addEventListener('change', () => applyPlayer(playerSelect.value));
  playerSelect.value = currentPlayer.id;
}
applyPlayer(currentPlayer.id);
const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.43, 1.28, 12), jersey);
torso.position.y = 1.55;
player.add(torso);
const numberDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), new THREE.MeshBasicMaterial({ map: numberTexture, transparent: true, depthWrite: false }));
numberDecal.position.set(0, 1.62, 0.425);
player.add(numberDecal);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), skin);
head.position.y = 2.35;
player.add(head);

const legs = [];
const arms = [];
for (const side of [-1, 1]) {
  const legPivot = new THREE.Group();
  legPivot.position.set(side * 0.2, 0.92, 0);
  const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.62, 3, 8), shorts);
  leg.position.y = -0.3;
  legPivot.add(leg);
  player.add(legPivot);
  legs.push(legPivot);

  const armPivot = new THREE.Group();
  armPivot.position.set(side * 0.48, 1.88, 0);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 3, 8), skin);
  arm.position.y = -0.32;
  armPivot.add(arm);
  const handMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skin);
  handMesh.position.y = -0.69;
  armPivot.add(handMesh);
  player.add(armPivot);
  arms.push(armPivot);
}

const ball = new THREE.Group();
const ballCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.25, 20, 16),
  new THREE.MeshStandardMaterial({ color: '#d66b25', roughness: 0.8 })
);
ball.add(ballCore);
const seamMaterial = new THREE.MeshBasicMaterial({ color: '#43271d' });
for (let i = 0; i < 3; i++) {
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.008, 5, 32), seamMaterial);
  seam.rotation.set(i * 0.9, i * 1.2, i * 0.55);
  ball.add(seam);
}
scene.add(ball);

const keys = new Set();
document.querySelectorAll('[data-code]').forEach((button) => {
  const code = button.dataset.code;
  const release = () => window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
    window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});
let yaw = 0;
let dribbleHand = 1;
let crossTimer = 0;
let defenderStun = 0;
let trickTimer = 0;
let trickType = '';
let protecting = false;
let postingUp = false;
let drag = false;
let lastX = 0;
let charging = false;
let charge = 0;
let score = 0;
let opponentScore = 0;
let opponentAttackTimer = 0;
let shot = null;
let looseBall = null;
let stealCooldown = 0;
let foulCooldown = 0;
let shotAnimationTimer = 0;
let jumpTimer = 0;
let feedbackTimer = 0;
const feedbackElement = document.querySelector('#shot-feedback');
let gameOver = false;
let matchTimeRemaining = 180;
const gameClockElement = document.querySelector('#game-clock');
const gameOverMessage = document.querySelector('#game-over-message');
let paused = false;
const pausePanel = document.querySelector('#pause-panel');
const targetScore = 11;
const gameOverPanel = document.querySelector('#game-over');
const restartButton = document.querySelector('#restart-button');
let skillActive = 0;
let skillCooldown = 0;
const skillStatus = document.querySelector('#skill-status');
const scoreElement = document.querySelector('#score');
const opponentScoreElement = document.querySelector('#opponent-score');
const chargeElement = document.querySelector('#charge-fill');
const ballState = { y: 1.05, vy: -1.8 };
const possession = createPossessionState({ team: 'player', phase: 'live' });
const possessionElement = document.querySelector('#possession-status');
function syncPossessionHud() {
  if (possessionElement) possessionElement.textContent = possession.team === 'player' ? '我方持球' : '對方持球';
}
function startInbound(team, reason) {
  awardPossession(possession, team, reason, 0.9);
  shot = null; looseBall = null; charging = false; charge = 0; keys.clear();
  protecting = false; postingUp = false;
  opponentAttackTimer = 0;
  if (team === 'player') {
    player.position.set(0, 0, 0); defender.position.set(0, 0, 5);
    dribbleHand = 1; ballState.y = 1.05; ballState.vy = -1.8;
  } else {
    defender.position.set(0, 0, 0); player.position.set(0, 0, -4.5);
    ballState.y = 0.85; ballState.vy = -1.2;
  }
  syncPossessionHud();
}
addEventListener('keydown', (event) => {
  audio.unlockAudio();
  if (event.code === 'KeyP' && !gameOver) {
    paused = !paused;
    keys.clear();
    if (pausePanel) pausePanel.hidden = !paused;
    return;
  }
  if (gameOver || paused || possession.phase !== 'live') return;
  if (event.code === 'KeyG' && !keys.has(event.code) && !shot && !looseBall && skillCooldown <= 0 && canControlBall(possession, 'player')) {
    skillActive = 5;
    skillCooldown = 15;
  }
  if (event.code === 'KeyZ' && !keys.has(event.code) && !shot && !looseBall && canControlBall(possession, 'player')) {
    const hoopZ = player.position.z >= 0 ? COURT.hoopZ : -COURT.hoopZ;
    const sign = Math.sign(hoopZ - player.position.z) || 1;
    const start = { x: player.position.x, y: 1.8, z: player.position.z + sign * 0.35 };
    const target = { x: 0, y: COURT.hoopHeight, z: hoopZ };
    const distance = Math.hypot(target.x - start.x, target.z - start.z);
    if (distance > 0.8 && distance < 4.6) {
      const angle = 58 - currentPlayer.dunk * 0.08 - (skillActive > 0 && currentPlayer.skillType === 'finish' ? 3 : 0);
      const velocity = getFinishVelocity(start, target, angle);
      if (velocity) {
        shot = { ...start, ...velocity, age: 0, hoopZ, points: 2, accuracyRadius: 0.28, isFinish: true };
        jumpTimer = 0.48;
        shotAnimationTimer = 0.42;
      }
    }
  }
  if (event.code === 'Space' && !keys.has(event.code) && !shot && !looseBall && canControlBall(possession, 'player')) {
    charging = true;
    charge = 0;
  }
  if ((event.code === 'KeyE' || event.code === 'KeyQ') && !keys.has(event.code) && !shot && !looseBall && canControlBall(possession, 'player')) {
    trickType = event.code === 'KeyE' ? 'behind' : 'between';
    trickTimer = 0.42;
    dribbleHand *= -1;
  }
  if (event.code === 'KeyX' && !keys.has(event.code) && !shot && !looseBall && canControlBall(possession, 'player')) {
    trickType = 'hesitation';
    trickTimer = 0.36;
    defenderStun = Math.max(defenderStun, getHesitationStunDuration(currentPlayer.handle));
  }
  if (event.code === 'KeyF' && !shot && !looseBall && canControlBall(possession, 'player')) protecting = true;
  if (event.code === 'KeyR' && !shot && !looseBall && canControlBall(possession, 'player')) postingUp = true;
  if (event.code === 'KeyC' && !keys.has(event.code) && !shot && !looseBall && canControlBall(possession, 'player')) {
    dribbleHand *= -1;
    crossTimer = 0.34;
    defenderStun = Math.max(defenderStun, getCrossoverStunDuration(currentPlayer.handle));
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const crossoverStep = 0.32 + currentPlayer.handle / 100 * 0.12;
    player.position.addScaledVector(side, dribbleHand * crossoverStep * (currentPlayer.skillType === 'handle' && skillActive > 0 ? 1.2 : 1));
  }
  keys.add(event.code);
  const arrowAliases = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
  if (arrowAliases[event.code]) keys.add(arrowAliases[event.code]);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
    event.preventDefault();
  }
});
addEventListener('keyup', (event) => {
  keys.delete(event.code);
  const arrowAliases = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
  if (arrowAliases[event.code]) keys.delete(arrowAliases[event.code]);
  if (event.code === 'KeyF') protecting = false;
  if (event.code === 'KeyR') postingUp = false;
  if (event.code === 'Space' && charging && canControlBall(possession, 'player')) {
    charging = false;
    audio.playShot();
    // Shot assist: release direction is gently corrected toward the attacking hoop,
    // then a ballistic solution sends the ball into the rim's collision volume.
    const hoopZForShot = player.position.z >= 0 ? COURT.hoopZ : -COURT.hoopZ;
    const directionToHoop = hoopZForShot - player.position.z;
    const distanceToHoop = Math.hypot(player.position.x, directionToHoop);
    const nearRim = distanceToHoop < 4.5;
    const closeFinish = nearRim && currentPlayer.skillType === 'finish' && skillActive > 0;
    const skillShotBoost = skillActive > 0 && currentPlayer.skillType === 'shooting' ? 1.08 : (closeFinish ? 1.04 : 1);
    const defenderDistance = Math.hypot(player.position.x - defender.position.x, player.position.z - defender.position.z);
    const contest = THREE.MathUtils.clamp((2.5 - defenderDistance) / 2.5, 0, 1);
    const start = {
      x: player.position.x,
      y: 1.45,
      z: player.position.z + Math.sign(directionToHoop || 1) * 0.35
    };
    // Aim just inside the rim's collision envelope; charge changes the arc,
    // while shot quality and defensive pressure change the small lateral offset.
    const rimSide = player.position.x >= 0 ? -1 : 1;
    const rimTarget = {
      x: rimSide * (0.43 - charge * 0.035 + contest * 0.025),
      y: COURT.hoopHeight + 0.12,
      z: hoopZForShot
    };
    const angleDegrees = distanceToHoop < 2.5
      ? 75
      : (48 + charge * 8 + currentPlayer.shooting * 0.025) * skillShotBoost;
    const velocity = getFinishVelocity(start, rimTarget, angleDegrees)
      || getFinishVelocity(start, { x: 0, y: COURT.hoopHeight + 0.1, z: hoopZForShot }, 52);
    shotAnimationTimer = 0.3;
    charge = 0;
    if (velocity) {
      shot = {
        ...start,
        ...velocity,
        age: 0,
        hoopZ: hoopZForShot,
        points: getShotPoints(distanceToHoop),
        accuracyRadius: 0.23 * (1 - contest * 0.2)
      };
    } else {
      // Extremely close releases are redirected into a safe high-arc rim attempt.
      const fallbackTarget = { x: 0, y: COURT.hoopHeight + 0.1, z: hoopZForShot };
      const fallback = getFinishVelocity(start, fallbackTarget, 58);
      if (fallback) shot = { ...start, ...fallback, age: 0, hoopZ: hoopZForShot, points: 2, accuracyRadius: 0.2 };
    }
  }
});

renderer.domElement.addEventListener('pointerdown', (event) => {
  drag = true;
  lastX = event.clientX;
  renderer.domElement.setPointerCapture(event.pointerId);
});
renderer.domElement.addEventListener('pointerup', () => { drag = false; });
renderer.domElement.addEventListener('pointercancel', () => { drag = false; });
renderer.domElement.addEventListener('pointermove', (event) => {
  if (!drag) return;
  yaw -= (event.clientX - lastX) * 0.006;
  lastX = event.clientX;
});

if (restartButton) {
  restartButton.addEventListener('click', () => {
    score = 0;
    opponentScore = 0;
    opponentAttackTimer = 0;
    if (scoreElement) scoreElement.textContent = '0';
    if (opponentScoreElement) opponentScoreElement.textContent = '0';
    if (gameOverPanel) gameOverPanel.hidden = true;
    possession.team = 'player'; possession.phase = 'live'; possession.inboundRemaining = 0;
    syncPossessionHud();
    if (gameOverMessage) gameOverMessage.textContent = '先得到 11 分獲勝，或在 3 分鐘內爭取較高分數';
    matchTimeRemaining = 180;
    if (gameClockElement) gameClockElement.textContent = formatMatchClock(matchTimeRemaining);
    gameOver = false;
    paused = false;
    if (pausePanel) pausePanel.hidden = true;
    shot = null;
    looseBall = null;
    jumpTimer = 0;
    charge = 0;
    charging = false;
    player.position.set(0, 0, 0);
    defender.position.set(0, 0, 5);
    ballState.y = 1.05;
    ballState.vy = -1.8;
    dribbleHand = 1;
    defenderStun = 0;
    stealCooldown = 0;
    foulCooldown = 0;
    skillActive = 0;
    skillCooldown = 0;
  });
}

const clock = new THREE.Clock();
let elapsed = 0;
function animate() {
  requestAnimationFrame(animate);
  const frameDelta = clock.getDelta();
  const dt = paused ? 0 : Math.min(frameDelta, 0.04);
  elapsed += dt;
  if (!gameOver) {
    const previousPhase = possession.phase;
    stepPossession(possession, dt);
    if (previousPhase !== possession.phase) syncPossessionHud();
    matchTimeRemaining = stepMatchClock(matchTimeRemaining, dt);
    if (gameClockElement) gameClockElement.textContent = formatMatchClock(matchTimeRemaining);
    if (isMatchExpired(matchTimeRemaining)) {
      gameOver = true;
      keys.clear();
      charging = false;
      if (gameOverMessage) gameOverMessage.textContent = `時間到！我方 ${score}：${opponentScore} 對方`;
      if (gameOverPanel) gameOverPanel.hidden = false;
    }
  }
  crossTimer = Math.max(0, crossTimer - dt);
  skillActive = Math.max(0, skillActive - dt);
  defenderStun = Math.max(0, defenderStun - dt);
  stealCooldown = Math.max(0, stealCooldown - dt);
  foulCooldown = Math.max(0, foulCooldown - dt);
  skillCooldown = Math.max(0, skillCooldown - dt);
  shotAnimationTimer = Math.max(0, shotAnimationTimer - dt);
  jumpTimer = Math.max(0, jumpTimer - dt);
  player.position.y = jumpTimer > 0 ? Math.sin((1 - jumpTimer / 0.48) * Math.PI) * 0.55 : 0;
  feedbackTimer = Math.max(0, feedbackTimer - dt);
  if (feedbackElement && feedbackTimer <= 0) feedbackElement.hidden = true;
  if (skillStatus) skillStatus.textContent = skillActive > 0 ? `招牌技能啟動 ${skillActive.toFixed(1)}s` : (skillCooldown > 0 ? `技能冷卻 ${skillCooldown.toFixed(1)}s` : 'G 招牌技能可用');
  trickTimer = Math.max(0, trickTimer - dt);
  if (trickTimer === 0) trickType = '';
  if (charging) charge = Math.min(1, charge + dt * 0.7);
  if (chargeElement) chargeElement.style.width = `${charge * 100}%`;

  const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const right = new THREE.Vector3(forward.z, 0, -forward.x);
  const movement = new THREE.Vector3();
  if (keys.has('KeyW')) movement.add(forward);
  if (keys.has('KeyS')) movement.sub(forward);
  if (keys.has('KeyD')) movement.add(right);
  if (keys.has('KeyA')) movement.sub(right);

  const moving = movement.lengthSq() > 0;
  const previousPlayerPosition = { x: player.position.x, z: player.position.z };
  let speed = 0;
  if (moving && !gameOver && (canControlBall(possession, 'player') || (possession.team === 'defender' && possession.phase === 'live')) && !shot) {
    const baseSpeed = 4 + currentPlayer.speed / 100 * 2.8;
    if (trickType === 'hesitation' && trickTimer > 0) speed = baseSpeed * 0.28;
    else if (postingUp) speed = baseSpeed * 0.55;
    else if (skillActive > 0 && currentPlayer.skillType === 'speed') speed = baseSpeed * 1.2;
    else if (protecting) speed = baseSpeed * (skillActive > 0 && currentPlayer.skillType === 'strength' ? 0.82 : 0.58 + currentPlayer.strength / 100 * 0.16);
    else speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? baseSpeed + 3 : baseSpeed;
    movement.normalize().multiplyScalar(speed * dt);
    player.position.add(movement);
    player.rotation.y = Math.atan2(movement.x, movement.z);
  }
  if (postingUp) player.rotation.y = player.position.z >= 0 ? Math.PI : 0;
  player.position.x = THREE.MathUtils.clamp(player.position.x, -COURT.playerLimitX, COURT.playerLimitX);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -COURT.playerLimitZ, COURT.playerLimitZ);

  const defendingHoopZ = player.position.z >= 0 ? COURT.hoopZ : -COURT.hoopZ;
  const defendSign = Math.sign(defendingHoopZ - player.position.z) || 1;
  const defendTarget = looseBall
    ? { x: looseBall.x, z: looseBall.z }
    : {
        x: THREE.MathUtils.clamp(player.position.x, -COURT.defenderTargetLimitX, COURT.defenderTargetLimitX),
        z: player.position.z + defendSign * 1.6
      };
  const defenderPose = gameOver || defenderStun > 0 || possession.phase !== 'live' || possession.team === 'defender' ? { x: defender.position.x, z: defender.position.z } : moveDefender(
    { x: defender.position.x, z: defender.position.z },
    defendTarget,
    dt,
    looseBall ? 4.5 : 3.8
  );
  defender.position.x = defenderPose.x;
  defender.position.z = THREE.MathUtils.clamp(defenderPose.z, -COURT.defenderLimitZ, COURT.defenderLimitZ);
  const hadContact = possession.team === 'player' && resolvePlayerContact(player.position, defender.position, (protecting || postingUp) ? 1.0 : 0.84);
  if (hadContact && foulCooldown <= 0 && isOffensiveFoul(movement, player.position, defender.position, { speed, protecting, postingUp })) {
    player.position.x = previousPlayerPosition.x;
    player.position.z = previousPlayerPosition.z;
    foulCooldown = 2.5;
    stealCooldown = Math.max(stealCooldown, 1.2);
    if (feedbackElement) {
      feedbackElement.textContent = '進攻犯規：切入撞上已站位防守者';
      feedbackElement.hidden = false;
      feedbackTimer = 1.4;
    }
  }
  player.position.x = THREE.MathUtils.clamp(player.position.x, -COURT.playerLimitX, COURT.playerLimitX);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -COURT.playerLimitZ, COURT.playerLimitZ);
  defender.rotation.y = Math.atan2(
    player.position.x - defender.position.x,
    player.position.z - defender.position.z
  );
  const contesting = Boolean((shot || looseBall) && Math.hypot(player.position.x - defender.position.x, player.position.z - defender.position.z) < 2.8);
  defender.position.y = contesting ? 0.28 : 0;
  for (const arm of defenderArms) arm.rotation.x = contesting ? -1.05 : 0;

  // Both teams maintain five-out spacing; the off-ball team matches up defensively.
  const attackingTeam = possession.team === 'player' ? player : defender;
  const defendingTeam = possession.team === 'player' ? opponentTeam : teammates;
  const attackDirection = attackingTeam.position.z >= 0 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const slot = teamSlots[i];
    const attacker = possession.team === 'player' ? teammates[i] : opponentTeam[i];
    const marker = defendingTeam[i];
    const targetX = THREE.MathUtils.clamp(slot.x, -COURT.playerLimitX, COURT.playerLimitX);
    const targetZ = THREE.MathUtils.clamp(attackingTeam.position.z + attackDirection * slot.z, -COURT.playerLimitZ, COURT.playerLimitZ);
    const blend = 1 - Math.exp(-2.8 * dt);
    attacker.position.x += (targetX - attacker.position.x) * blend;
    attacker.position.z += (targetZ - attacker.position.z) * blend;
    attacker.rotation.y = Math.atan2(attackingTeam.position.x - attacker.position.x, attackingTeam.position.z - attacker.position.z);
    const dx = attacker.position.x - marker.position.x;
    const dz = attacker.position.z - marker.position.z;
    const distance = Math.hypot(dx, dz) || 1;
    const step = Math.min(distance - 1.05, 3.25 * dt);
    if (step > 0) {
      marker.position.x += dx / distance * step;
      marker.position.z += dz / distance * step;
    }
    marker.position.x = THREE.MathUtils.clamp(marker.position.x, -COURT.defenderLimitX, COURT.defenderLimitX);
    marker.position.z = THREE.MathUtils.clamp(marker.position.z, -COURT.defenderLimitZ, COURT.defenderLimitZ);
    marker.rotation.y = Math.atan2(attacker.position.x - marker.position.x, attacker.position.z - marker.position.z);
    const stride = Math.sin(elapsed * 8 + i * 1.7) * Math.min(0.22, distance * 0.035);
    attacker.position.y = Math.abs(stride);
    marker.position.y = Math.abs(stride * 0.8);
  }

  const gait = moving ? Math.sin(elapsed * (speed > 5 ? 13 : 9)) * 0.62 : 0;
  legs[0].rotation.x = gait;
  legs[1].rotation.x = -gait;
  const shootingPose = charging ? 0.9 + charge * 0.45 : (shotAnimationTimer > 0 ? 1.2 : 0);
  const dribbleArmAngle = THREE.MathUtils.clamp((1.1 - ballState.y) * 0.65, -0.2, 0.55);
  arms[0].rotation.x = shootingPose ? -shootingPose : (dribbleHand < 0 && !shot ? dribbleArmAngle : -gait * 0.65);
  arms[1].rotation.x = shootingPose ? -shootingPose : (dribbleHand > 0 && !shot ? dribbleArmAngle : gait * 0.65);
  arms[0].rotation.z = postingUp ? 0.42 : 0;
  arms[1].rotation.z = postingUp ? -0.42 : 0;

  if (shot && possession.team === 'player') {
    const previous = { x: shot.x, y: shot.y, z: shot.z };
    stepProjectile(shot, dt);
    const hoopZ = shot.hoopZ;
    resolvePlayerBallCollision(shot, player.position);
    if (!shot.blocked && resolveBlockCollision(shot, defender.position)) {
      shot.blocked = true;
      audio.playBlock();
      if (feedbackElement) {
        feedbackElement.textContent = '遭到阻攻';
        feedbackElement.hidden = false;
        feedbackTimer = 1.2;
      }
    }
    resolveRimCollision(shot, hoopZ);
    resolveBackboardCollision(shot, hoopZ);
    ball.position.set(shot.x, shot.y, shot.z);
    if (!shot.scored && !shot.blocked && crossedHoop(previous, shot, hoopZ, shot.accuracyRadius)) {
      shot.scored = true;
      score += shot.points;
      audio.playScore();
      if (scoreElement) scoreElement.textContent = String(score);
      if (feedbackElement) {
        feedbackElement.textContent = `命中 +${shot.points}`;
        feedbackElement.hidden = false;
        feedbackTimer = 1.4;
      }
      if (score >= targetScore || opponentScore >= targetScore) {
        gameOver = true;
        if (gameOverMessage) gameOverMessage.textContent = score >= targetScore ? `我方達成 ${targetScore} 分，獲勝！` : `對方達成 ${targetScore} 分，敗北。`;
        keys.clear();
        charging = false;
        if (gameOverPanel) gameOverPanel.hidden = false;
      }
    }
    if (shot.y <= 0.25 || shot.age > 3.2) {
      if (!shot.scored && !shot.blocked && feedbackElement) {
        feedbackElement.textContent = '未命中，追球搶籃板';
        feedbackElement.hidden = false;
        feedbackTimer = 1.1;
      }
      const missedShot = !shot.scored;
      if (missedShot) {
        looseBall = {
          x: shot.x,
          y: Math.max(0.25, shot.y),
          z: shot.z,
          vx: shot.vx * 0.55,
          vy: Math.max(0.7, Math.abs(shot.vy) * 0.2),
          vz: shot.vz * 0.55,
          age: 0
        };
      }
      shot = null;
      if (missedShot) {
        // A missed shot is a live rebound: keep player control available so
        // the user can move toward the ball and recover it.
        awardPossession(possession, 'player', '投籃未進', 0.25);
        syncPossessionHud();
      } else {
        ballState.y = 1.05; ballState.vy = -1.8;
        startInbound('defender', '成功得分');
      }
    }
  } else if (looseBall && possession.team === 'player') {
    stepLooseBall(looseBall, dt);
    ball.position.set(looseBall.x, looseBall.y, looseBall.z);
    if (canPickupLooseBall(looseBall, player.position, { radius: 1.35, minimumAge: 0.12 })) {
      looseBall = null;
      possession.phase = 'live';
      syncPossessionHud();
      audio.playPickup();
      ballState.y = 1.05;
      ballState.vy = -1.8;
      if (feedbackElement) {
        feedbackElement.textContent = '撿回球權，繼續進攻';
        feedbackElement.hidden = false;
        feedbackTimer = 1.2;
      }
    }
  } else if (canControlBall(possession, 'player')) {
    const ballWasFalling = ballState.y > 0.25 && ballState.vy < 0;
    stepDribbleBall(ballState, dt);
    if (ballWasFalling && ballState.y <= 0.25) audio.playDribble();
    const cross = crossoverBlend(crossTimer);
    const trickDuration = trickType === 'hesitation' ? 0.36 : 0.42;
    const trickBlend = trickTimer > 0 ? Math.sin((1 - trickTimer / trickDuration) * Math.PI) : 0;
    let handSide = dribbleHand * 0.48 * (1 - cross * 1.8);
    let forwardShift = 0.18 - cross * 0.22;
    let verticalShift = cross * 0.25;
    if (trickType === 'behind') forwardShift -= trickBlend * 0.7;
    if (trickType === 'hesitation') { forwardShift += trickBlend * 0.18; verticalShift -= trickBlend * 0.22; }
    if (trickType === 'between') { forwardShift += trickBlend * 0.3; verticalShift -= trickBlend * 0.18; }
    if (trickTimer > 0) handSide *= 1 - trickBlend * 1.8;
    if (protecting) { handSide *= 0.55; forwardShift -= 0.24; verticalShift -= 0.05; }
    if (postingUp) { handSide *= 0.45; forwardShift -= 0.2; verticalShift += 0.08; }
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const forwardOffset = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    ball.position.copy(player.position)
      .addScaledVector(side, handSide)
      .addScaledVector(forwardOffset, forwardShift);
    ball.position.y = ballState.y + verticalShift;
    player.updateMatrixWorld(true);
    const activeArm = arms[dribbleHand > 0 ? 1 : 0];
    const handAnchor = activeArm.localToWorld(new THREE.Vector3(0, -0.72, 0));
    resolveDribbleHandContact(ball.position, handAnchor, { maxReach: 0.42 + (100 - currentPlayer.handle) * 0.0015 });
    if (attemptSteal(ball.position, defender.position, currentPlayer.handle, {
      protecting,
      postingUp,
      cooldown: stealCooldown
    })) {
      const awayX = ball.position.x - defender.position.x;
      const awayZ = ball.position.z - defender.position.z;
      const awayLength = Math.hypot(awayX, awayZ) || 1;
      looseBall = {
        x: ball.position.x,
        y: Math.max(0.25, ball.position.y),
        z: ball.position.z,
        vx: awayX / awayLength * 2.1,
        vy: 1.25,
        vz: awayZ / awayLength * 2.1,
        age: 0
      };
      stealCooldown = 3.5;
      startInbound('defender', '抄截');
      audio.playSteal();
      if (feedbackElement) {
        feedbackElement.textContent = '被抄截！追球搶回來';
        feedbackElement.hidden = false;
        feedbackTimer = 1.2;
      }
    }
  }
  if (possession.team === 'defender' && possession.phase === 'live') {
    opponentAttackTimer += dt;
    const opponentHoopZ = player.position.z >= 0 ? -COURT.hoopZ : COURT.hoopZ;
    const direction = Math.sign(opponentHoopZ - defender.position.z) || 1;
    const targetZ = opponentHoopZ - direction * 1.65;
    const dx = -defender.position.x;
    const dz = targetZ - defender.position.z;
    const distanceToHoop = Math.hypot(dx, dz);
    const step = Math.min(distanceToHoop, 2.9 * dt);
    if (distanceToHoop > 0.05) {
      defender.position.x += dx / distanceToHoop * step;
      defender.position.z += dz / distanceToHoop * step;
    }
    defender.rotation.y = Math.atan2(dx, dz);
    ball.position.set(defender.position.x + 0.38, 0.9 + Math.abs(Math.sin(elapsed * 8)) * 0.38, defender.position.z);
    const userDefensivePressure = Math.hypot(player.position.x - defender.position.x, player.position.z - defender.position.z);
    if (userDefensivePressure < 1.15) {
      startInbound('player', '防守抄截成功');
      if (feedbackElement) { feedbackElement.textContent = '成功防守！球權轉換'; feedbackElement.hidden = false; feedbackTimer = 1.2; }
    } else if (distanceToHoop < 0.65 || opponentAttackTimer > 5.5) {
      opponentScore += 2;
      if (opponentScoreElement) opponentScoreElement.textContent = String(opponentScore);
      if (feedbackElement) { feedbackElement.textContent = '對方進球 +2'; feedbackElement.hidden = false; feedbackTimer = 1.2; }
      if (opponentScore >= targetScore) {
        gameOver = true;
        keys.clear();
        if (gameOverMessage) gameOverMessage.textContent = `對方達成 ${targetScore} 分，獲勝！`;
        if (gameOverPanel) gameOverPanel.hidden = false;
      }
      startInbound('player', '對方得分');
    }
  }
  ball.rotation.z += dt * 4.5;

  const target = new THREE.Vector3(
    player.position.x - Math.sin(yaw) * 7,
    5.1,
    player.position.z - Math.cos(yaw) * 7
  );
  camera.position.lerp(target, 1 - Math.exp(-5 * dt));
  camera.lookAt(player.position.x + Math.sin(yaw) * 1.8, 1.25, player.position.z + Math.cos(yaw) * 1.8);
  renderer.render(scene, camera);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
