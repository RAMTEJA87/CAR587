(() => {
  const gameEl = document.getElementById('game');
  const obstaclesEl = document.getElementById('obstacles');
  const playerEl = document.getElementById('player');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const overlayEl = document.getElementById('overlay');
  const startBtn = document.getElementById('startBtn');
  const restartBtn = document.getElementById('restartBtn');
  const titleEl = document.getElementById('title');
  const messageEl = document.getElementById('message');

  const gameState = {
    isRunning: false,
    isPaused: false,
    score: 0,
    best: Number(localStorage.getItem('car_game_best') || 0),
    speed: 280, // px/sec base obstacle speed
    spawnIntervalMs: 900,
    lastSpawnAt: 0,
    lastFrameAt: 0,
    laneCount: 3,
    laneX: [],
    playerLane: 1, // 0..2
    obstacleIdCounter: 0,
    obstacles: [],
  };
  bestEl.textContent = String(gameState.best);

  // Calculate lanes based on road inner width
  function computeLanePositions() {
    const road = document.getElementById('road');
    const rect = road.getBoundingClientRect();
    const left = rect.left;
    const width = rect.width;
    gameState.laneX = [
      left + (width * 1) / 6,
      left + (width * 3) / 6,
      left + (width * 5) / 6,
    ];
    // Convert to container-local X
    const containerLeft = gameEl.getBoundingClientRect().left;
    gameState.laneX = gameState.laneX.map(x => Math.round(x - containerLeft - playerEl.offsetWidth / 2));
    setPlayerPosition();
  }

  function setPlayerPosition() {
    const x = gameState.laneX[gameState.playerLane] ?? 0;
    playerEl.style.transform = `translateX(${x}px)`;
  }

  function startGame() {
    resetGame();
    overlayEl.classList.add('hidden');
    gameState.isRunning = true;
    gameState.isPaused = false;
    gameState.lastFrameAt = performance.now();
    requestAnimationFrame(tick);
  }

  function resetGame() {
    // clear obstacles
    gameState.obstacles = [];
    obstaclesEl.innerHTML = '';
    gameState.score = 0;
    scoreEl.textContent = '0';
    gameState.speed = 280;
    gameState.spawnIntervalMs = 900;
    gameState.lastSpawnAt = 0;
    gameState.playerLane = 1;
    setPlayerPosition();
  }

  function gameOver() {
    gameState.isRunning = false;
    gameState.isPaused = false;
    // update best
    if (gameState.score > gameState.best) {
      gameState.best = gameState.score;
      localStorage.setItem('car_game_best', String(gameState.best));
      bestEl.textContent = String(gameState.best);
    }
    titleEl.textContent = 'Game Over';
    messageEl.textContent = `Score: ${Math.floor(gameState.score)}  •  Best: ${gameState.best}`;
    startBtn.classList.add('hidden');
    restartBtn.classList.remove('hidden');
    overlayEl.classList.remove('hidden');
  }

  function spawnObstacle() {
    const lane = Math.floor(Math.random() * gameState.laneCount);
    const el = document.createElement('div');
    el.className = 'car obstacle';
    el.style.top = '-80px';
    el.style.transform = `translateX(${gameState.laneX[lane]}px)`;
    const id = ++gameState.obstacleIdCounter;
    obstaclesEl.appendChild(el);
    gameState.obstacles.push({ id, el, lane, y: -80 });
  }

  function updateObstacles(dt) {
    const pixels = gameState.speed * dt;
    for (const obs of gameState.obstacles) {
      obs.y += pixels;
      obs.el.style.top = `${obs.y}px`;
    }
    // remove offscreen
    gameState.obstacles = gameState.obstacles.filter(o => {
      if (o.y > gameEl.clientHeight + 100) {
        o.el.remove();
        return false;
      }
      return true;
    });
  }

  function checkCollision() {
    const playerRect = playerEl.getBoundingClientRect();
    for (const o of gameState.obstacles) {
      const r = o.el.getBoundingClientRect();
      if (
        r.left < playerRect.right - 8 &&
        r.right > playerRect.left + 8 &&
        r.top < playerRect.bottom - 8 &&
        r.bottom > playerRect.top + 8
      ) {
        return true;
      }
    }
    return false;
  }

  function increaseDifficulty(dt) {
    // Gradually increase speed and spawn rate
    gameState.speed += 6 * dt * 60; // ~6 px/sec each frame
    gameState.spawnIntervalMs = Math.max(420, gameState.spawnIntervalMs - 0.6 * dt * 1000);
  }

  function tick(now) {
    if (!gameState.isRunning) return;
    if (gameState.isPaused) {
      gameState.lastFrameAt = now;
      requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(0.033, (now - gameState.lastFrameAt) / 1000);
    gameState.lastFrameAt = now;

    // score over time
    gameState.score += dt * 10;
    scoreEl.textContent = String(Math.floor(gameState.score));

    // spawn obstacles
    if (!gameState.lastSpawnAt) gameState.lastSpawnAt = now;
    if (now - gameState.lastSpawnAt >= gameState.spawnIntervalMs) {
      gameState.lastSpawnAt = now;
      spawnObstacle();
    }

    updateObstacles(dt);

    if (checkCollision()) {
      gameOver();
      return;
    }

    increaseDifficulty(dt);

    requestAnimationFrame(tick);
  }

  function moveLeft() {
    if (!gameState.isRunning || gameState.isPaused) return;
    if (gameState.playerLane > 0) {
      gameState.playerLane -= 1;
      setPlayerPosition();
    }
  }
  function moveRight() {
    if (!gameState.isRunning || gameState.isPaused) return;
    if (gameState.playerLane < gameState.laneCount - 1) {
      gameState.playerLane += 1;
      setPlayerPosition();
    }
  }
  function togglePause() {
    if (!gameState.isRunning) return;
    gameState.isPaused = !gameState.isPaused;
    overlayEl.classList.toggle('hidden', !gameState.isPaused);
    titleEl.textContent = 'Paused';
    messageEl.textContent = 'Press P to resume';
    startBtn.classList.add('hidden');
    restartBtn.classList.remove('hidden');
  }

  // Input
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') moveLeft();
    else if (key === 'arrowright' || key === 'd') moveRight();
    else if (key === 'p') togglePause();
    else if (key === 'r') { if (!gameState.isRunning) startGame(); }
  });

  // Touch controls: tap left/right halves
  gameEl.addEventListener('touchstart', (e) => {
    if (!gameState.isRunning) return;
    const x = e.touches[0].clientX - gameEl.getBoundingClientRect().left;
    if (x < gameEl.clientWidth / 2) moveLeft(); else moveRight();
  }, { passive: true });

  startBtn.addEventListener('click', startGame);
  restartBtn.addEventListener('click', () => {
    startGame();
  });

  // Resize handling to keep lanes aligned
  window.addEventListener('resize', computeLanePositions);
  window.addEventListener('load', computeLanePositions);

  // Show intro overlay
  overlayEl.classList.remove('hidden');
  titleEl.textContent = '1-Player Car Game';
  messageEl.textContent = 'Avoid oncoming cars and score points over time.';
})(); 