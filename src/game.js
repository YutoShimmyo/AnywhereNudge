import { getConfig } from './config.js';
import { keys, consumeTrigger } from './input.js';

export const gameState = {
  people: [],
  spawnPoints: [],
  walkableGrid: [],
  canvasWidth: 0,
  canvasHeight: 0,
  survivalTime: 0,
  globalCongestion: 0,
  nudgeGauge: 0,
  activeNudges: {
    Y: null,
    S: null,
    W: null,
    T: null,
    I: null,
  },
  gameOverWarningTimer: 0,
  isGameOver: false,
  lastSpawnTime: 0,
  currentSpawnRate: 2000,
  difficultyTimer: 0,
};

let lastTime = 0;

export function initGame(spawnPoints, walkableGrid, width, height) {
  const config = getConfig();
  gameState.people = [];
  gameState.spawnPoints = spawnPoints;
  gameState.walkableGrid = walkableGrid;
  gameState.canvasWidth = width;
  gameState.canvasHeight = height;
  gameState.survivalTime = 0;
  gameState.globalCongestion = 0;
  gameState.nudgeGauge = config.nudge.maxGauge;
  gameState.activeNudges = { Y: null, S: null, W: null, T: null, I: null };
  gameState.gameOverWarningTimer = 0;
  gameState.isGameOver = false;
  gameState.lastSpawnTime = 0;
  gameState.currentSpawnRate = config.people.spawnRateInitial;
  gameState.difficultyTimer = 0;
  lastTime = performance.now();
  
  // Update hint UI initially
  updateHintUI();
}

function spawnPerson() {
  if (gameState.spawnPoints.length === 0) return;
  const config = getConfig();
  
  // Pick random spawn point
  const spawnIdx = Math.floor(Math.random() * gameState.spawnPoints.length);
  const spawn = gameState.spawnPoints[spawnIdx];
  
  // Pick random destination (different from spawn)
  let destIdx = Math.floor(Math.random() * gameState.spawnPoints.length);
  while (destIdx === spawnIdx && gameState.spawnPoints.length > 1) {
    destIdx = Math.floor(Math.random() * gameState.spawnPoints.length);
  }
  const dest = gameState.spawnPoints[destIdx];

  gameState.people.push({
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    destX: dest.x,
    destY: dest.y,
    speed: config.people.baseSpeed * (0.8 + Math.random() * 0.4) // slight variation
  });
}

function isWalkable(x, y) {
  if (x < 0 || x >= gameState.canvasWidth || y < 0 || y >= gameState.canvasHeight) return false;
  return gameState.walkableGrid[Math.floor(y)][Math.floor(x)];
}

export function updateGame(currentTime) {
  if (gameState.isGameOver) return;
  
  const dt = (currentTime - lastTime) || 16;
  lastTime = currentTime;
  const config = getConfig();

  gameState.survivalTime += dt;
  gameState.difficultyTimer += dt;

  // Increase difficulty
  if (gameState.difficultyTimer > 10000) { // Every 10 seconds
    gameState.difficultyTimer = 0;
    gameState.currentSpawnRate = Math.max(
      config.people.spawnRateMin, 
      gameState.currentSpawnRate * config.people.spawnRateDecay
    );
  }

  // Spawning
  gameState.lastSpawnTime += dt;
  if (gameState.lastSpawnTime > gameState.currentSpawnRate) {
    gameState.lastSpawnTime = 0;
    spawnPerson();
  }

  // Nudge Gauge Recovery
  gameState.nudgeGauge = Math.min(
    config.nudge.maxGauge,
    gameState.nudgeGauge + (config.nudge.gaugeRecoveryRate * (dt / 1000))
  );

  // Handle Nudge Activations
  handleNudges(dt);

  // Update People
  updatePeople(dt);

  // Calculate Congestion
  calculateCongestion();

  // Check Game Over
  if (gameState.globalCongestion >= config.congestion.gameOverThreshold) {
    gameState.gameOverWarningTimer += dt;
    if (gameState.gameOverWarningTimer >= config.congestion.gameOverDuration) {
      gameState.isGameOver = true;
    }
  } else {
    gameState.gameOverWarningTimer = Math.max(0, gameState.gameOverWarningTimer - dt * 2); // recover fast
  }
  
  updateHintUI();
}

function handleNudges(dt) {
  const config = getConfig().nudge.abilities;
  const abilities = ['Y', 'S', 'W', 'T', 'I'];
  
  for (const key of abilities) {
    // If not active, try to activate
    if (!gameState.activeNudges[key]) {
      if (consumeTrigger(key)) {
        if (gameState.nudgeGauge >= config[key].cost) {
          gameState.nudgeGauge -= config[key].cost;
          gameState.activeNudges[key] = {
            timeLeft: config[key].duration,
            x: gameState.canvasWidth / 2,
            y: gameState.canvasHeight / 2
          };
          if (key === 'Y' || key === 'I') {
            // Start at center for controllable nudges
            gameState.activeNudges[key].x = gameState.canvasWidth / 2;
            gameState.activeNudges[key].y = gameState.canvasHeight / 2;
          } else {
            // Random position on walkable area for others (or mouse pos if we had it, but we use keyboard)
            // Just place near center but randomized slightly
            gameState.activeNudges[key].x = gameState.canvasWidth / 2 + (Math.random() - 0.5) * 200;
            gameState.activeNudges[key].y = gameState.canvasHeight / 2 + (Math.random() - 0.5) * 200;
          }
        }
      }
    } else {
      // It is active, update it
      const nudge = gameState.activeNudges[key];
      nudge.timeLeft -= dt;
      
      // Control Y and I with arrow keys
      if (key === 'Y' || key === 'I') {
        const speed = (key === 'Y' ? config[key].speed : 5) * (dt/16);
        if (keys.ArrowUp) nudge.y -= speed;
        if (key === 'ArrowDown' || keys.ArrowDown) nudge.y += speed;
        if (keys.ArrowLeft) nudge.x -= speed;
        if (keys.ArrowRight) nudge.x += speed;
        
        // Clamp to screen
        nudge.x = Math.max(0, Math.min(gameState.canvasWidth, nudge.x));
        nudge.y = Math.max(0, Math.min(gameState.canvasHeight, nudge.y));
      }

      if (nudge.timeLeft <= 0) {
        if (key === 'I') {
          // Meteor hits! Destroy people in radius
          const radSq = config.I.radius * config.I.radius;
          gameState.people = gameState.people.filter(p => {
            const dx = p.x - nudge.x;
            const dy = p.y - nudge.y;
            return (dx*dx + dy*dy) > radSq;
          });
        }
        gameState.activeNudges[key] = null;
      }
    }
  }
}

function updatePeople(dt) {
  const config = getConfig();
  const radius = config.people.radius;
  
  for (let i = gameState.people.length - 1; i >= 0; i--) {
    const p = gameState.people[i];
    
    // Check if reached destination
    const dxDest = p.destX - p.x;
    const dyDest = p.destY - p.y;
    const distDestSq = dxDest*dxDest + dyDest*dyDest;
    if (distDestSq < 400) { // 20px radius
      gameState.people.splice(i, 1);
      continue;
    }

    // Base steering towards destination
    let dirX = dxDest;
    let dirY = dyDest;
    const len = Math.sqrt(dirX*dirX + dirY*dirY);
    if (len > 0) {
      dirX = (dirX / len) * p.speed;
      dirY = (dirY / len) * p.speed;
    }

    // Apply Nudge Effects
    if (gameState.activeNudges.Y) {
      // Optimize: push people gently away from center to avoid clumps? 
      // Actually Y makes them optimize congestion. Let's make them speed up and move smoothly away from Y.
      const yNudge = gameState.activeNudges.Y;
      const dx = p.x - yNudge.x;
      const dy = p.y - yNudge.y;
      const dSq = dx*dx + dy*dy;
      const radSq = config.nudge.abilities.Y.radius ** 2;
      if (dSq < radSq && dSq > 0) {
        const dist = Math.sqrt(dSq);
        dirX += (dx / dist) * 2; // gently push away
        dirY += (dy / dist) * 2;
        p.speed = config.people.maxSpeed; // boost speed
      }
    }

    if (gameState.activeNudges.S) {
      // Attract to Sale
      const sNudge = gameState.activeNudges.S;
      const dx = sNudge.x - p.x;
      const dy = sNudge.y - p.y;
      const dSq = dx*dx + dy*dy;
      const radSq = config.nudge.abilities.S.radius ** 2;
      if (dSq < radSq && dSq > 0) {
        const dist = Math.sqrt(dSq);
        dirX = (dx / dist) * p.speed * 1.5;
        dirY = (dy / dist) * p.speed * 1.5;
      }
    }

    if (gameState.activeNudges.W) {
      // Wind: blow right (for simplicity, or away from W center)
      const wNudge = gameState.activeNudges.W;
      const dx = p.x - wNudge.x;
      const dy = p.y - wNudge.y;
      const dSq = dx*dx + dy*dy;
      const radSq = config.nudge.abilities.W.radius ** 2;
      if (dSq < radSq && dSq > 0) {
        // blow away strongly
        const dist = Math.sqrt(dSq);
        dirX += (dx / dist) * 3;
        dirY += (dy / dist) * 3;
      }
    }

    if (gameState.activeNudges.T) {
      // Teleport: suck in and despawn
      const tNudge = gameState.activeNudges.T;
      const dx = tNudge.x - p.x;
      const dy = tNudge.y - p.y;
      const dSq = dx*dx + dy*dy;
      const radSq = config.nudge.abilities.T.radius ** 2;
      if (dSq < radSq) {
        if (dSq < 100) { // close enough to suck in
          gameState.people.splice(i, 1);
          continue;
        } else {
          const dist = Math.sqrt(dSq);
          dirX = (dx / dist) * p.speed * 2;
          dirY = (dy / dist) * p.speed * 2;
        }
      }
    }

    // Apply movement
    let nextX = p.x + dirX * (dt/16);
    let nextY = p.y + dirY * (dt/16);

    // Collision with walls
    if (!isWalkable(nextX, nextY)) {
      // Try sliding
      if (isWalkable(nextX, p.y)) {
        nextY = p.y;
      } else if (isWalkable(p.x, nextY)) {
        nextX = p.x;
      } else {
        // stuck, bounce slightly
        nextX = p.x - dirX * (dt/16);
        nextY = p.y - dirY * (dt/16);
      }
    }

    p.x = nextX;
    p.y = nextY;
  }
}

function calculateCongestion() {
  const config = getConfig();
  const gridSize = config.congestion.gridSize;
  const cols = Math.ceil(gameState.canvasWidth / gridSize);
  const rows = Math.ceil(gameState.canvasHeight / gridSize);
  const grid = new Array(rows * cols).fill(0);
  
  let congestedCells = 0;
  let totalWalkableCells = 0; // Rough estimation

  // Since calculating exact walkable cells per grid is slow, we just use a simplified global ratio
  // Or count cells that actually have people
  for (const p of gameState.people) {
    const col = Math.floor(p.x / gridSize);
    const row = Math.floor(p.y / gridSize);
    if (col >= 0 && col < cols && row >= 0 && row < rows) {
      grid[row * cols + col]++;
    }
  }

  let totalDensity = 0;
  let maxDens = config.congestion.maxSafeDensity;
  
  for (let c of grid) {
    if (c > 0) {
      totalDensity += Math.min(c, maxDens) / maxDens;
      congestedCells++;
    }
  }

  if (congestedCells === 0) {
    gameState.globalCongestion = 0;
  } else {
    // A simplified metric: average density of populated cells + scale by total people
    // If there are too many people overall, it becomes congested
    const avgDensity = totalDensity / congestedCells;
    const populationFactor = Math.min(1.0, gameState.people.length / 200); // 200 people is 100% capacity
    gameState.globalCongestion = Math.min(1.0, (avgDensity + populationFactor) / 2);
  }
}

function updateHintUI() {
  const config = getConfig().nudge;
  const abilities = ['Y', 'S', 'W', 'T', 'I'];
  
  for (const key of abilities) {
    const el = document.getElementById(`hint-${key}`);
    if (el) {
      if (gameState.activeNudges[key]) {
        el.className = 'key-hint active';
      } else if (gameState.nudgeGauge < config.abilities[key].cost) {
        el.className = 'key-hint cooldown';
      } else {
        el.className = 'key-hint';
      }
    }
  }
}
