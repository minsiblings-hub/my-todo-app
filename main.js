(() => {
  const GRID_SIZE = 20; // 한 칸(셀)의 픽셀 크기
  const TILE_COUNT = 20; // 가로/세로 칸 개수 (400 / 20)
  const DEFAULT_SPEED_MS = 150; // 난이도 "보통"의 기본 속도
  const MIN_SPEED_MS = 20; // 레벨업으로 아무리 빨라져도 이보다 빨라지지 않도록 하는 하한선
  const LEVEL_UP_SCORE = 50; // 이 점수마다 레벨업
  const LEVEL_UP_SPEEDUP_MS = 10; // 레벨업마다 감소시킬 속도(ms)
  const HIGH_SCORE_KEY = "snakeHighScore"; // localStorage 저장 키

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("score");
  const highScoreEl = document.getElementById("high-score");
  const levelEl = document.getElementById("level");
  const difficultySelect = document.getElementById("difficulty");
  const pauseBtn = document.getElementById("pause-btn");
  const overlay = document.getElementById("overlay");
  const overlayMessage = document.getElementById("overlay-message");
  const actionBtn = document.getElementById("action-btn");
  const pauseOverlay = document.getElementById("pause-overlay");

  // 게임 상태 변수들 (startGame 시점에 초기화됨)
  let snake, direction, nextDirection, food, score, level, currentSpeed;
  let highScore, loopId, running, paused;

  // localStorage에서 최고 점수 불러오기
  function loadHighScore() {
    return Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0;
  }

  // localStorage에 최고 점수 저장하기
  function saveHighScore(value) {
    localStorage.setItem(HIGH_SCORE_KEY, String(value));
  }

  // 뱀의 몸과 겹치지 않는 위치에 먹이를 무작위로 생성
  function randomFoodPosition() {
    let pos;
    do {
      pos = {
        x: Math.floor(Math.random() * TILE_COUNT),
        y: Math.floor(Math.random() * TILE_COUNT),
      };
    } while (snake.some((seg) => seg.x === pos.x && seg.y === pos.y));
    return pos;
  }

  // 새 게임을 위해 뱀, 방향, 점수, 레벨, 먹이 위치를 초기 상태로 리셋
  function resetState() {
    snake = [
      { x: 9, y: 10 },
      { x: 8, y: 10 },
      { x: 7, y: 10 },
    ];
    direction = { x: 1, y: 0 }; // 오른쪽으로 시작
    nextDirection = { x: 1, y: 0 };
    score = 0;
    level = 1;
    food = randomFoodPosition();
    scoreEl.textContent = score;
    levelEl.textContent = level;
  }

  // 격자 좌표 (x, y)에 색칠된 사각형 한 칸을 그림
  function drawCell(x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x * GRID_SIZE, y * GRID_SIZE, GRID_SIZE, GRID_SIZE);
    ctx.strokeStyle = "#12121c";
    ctx.strokeRect(x * GRID_SIZE, y * GRID_SIZE, GRID_SIZE, GRID_SIZE);
  }

  // 캔버스를 지우고 먹이와 뱀을 다시 그림
  function draw() {
    ctx.fillStyle = "#12121c";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawCell(food.x, food.y, "#ff5252"); // 먹이 (빨간색)

    snake.forEach((seg, i) => {
      // 머리는 밝은 초록, 몸통은 진한 초록으로 구분
      drawCell(seg.x, seg.y, i === 0 ? "#81c784" : "#4caf50");
    });
  }

  // 점수가 레벨업 기준을 넘었는지 확인하고, 넘었다면 레벨과 속도를 갱신
  function checkLevelUp() {
    const newLevel = Math.floor(score / LEVEL_UP_SCORE) + 1;
    if (newLevel > level) {
      level = newLevel;
      levelEl.textContent = level;
      // 레벨업마다 속도를 높임 (틱 간격을 줄여서 더 빠르게 움직이도록 함)
      currentSpeed = Math.max(MIN_SPEED_MS, currentSpeed - LEVEL_UP_SPEEDUP_MS);
    }
  }

  // 한 프레임의 게임 로직: 이동, 충돌 판정, 먹이 섭취 처리
  function update() {
    direction = nextDirection;
    const head = {
      x: snake[0].x + direction.x,
      y: snake[0].y + direction.y,
    };

    // 벽 충돌 판정
    const hitWall =
      head.x < 0 || head.x >= TILE_COUNT || head.y < 0 || head.y >= TILE_COUNT;
    // 자기 몸 충돌 판정
    const hitSelf = snake.some((seg) => seg.x === head.x && seg.y === head.y);

    if (hitWall || hitSelf) {
      gameOver();
      return;
    }

    snake.unshift(head); // 새 머리를 앞에 추가

    if (head.x === food.x && head.y === food.y) {
      // 먹이를 먹으면 점수 +10, 꼬리를 자르지 않아 몸이 길어짐
      score += 10;
      scoreEl.textContent = score;
      checkLevelUp();
      food = randomFoodPosition();
    } else {
      // 먹이를 못 먹으면 꼬리를 제거해 길이를 유지
      snake.pop();
    }

    draw();
  }

  // setTimeout으로 구현한 게임 루프 (currentSpeed가 레벨업마다 짧아짐)
  function tick() {
    update();
    if (running && !paused) {
      loopId = setTimeout(tick, currentSpeed);
    }
  }

  // "게임 시작" / "다시 시작" 버튼 클릭 시 실행
  function startGame() {
    currentSpeed = Number(difficultySelect.value) || DEFAULT_SPEED_MS;
    difficultySelect.disabled = true; // 게임 중에는 난이도 변경 불가

    paused = false;
    pauseBtn.textContent = "일시정지";
    pauseBtn.classList.remove("hidden");
    pauseOverlay.classList.add("hidden");

    resetState();
    running = true;
    overlay.classList.add("hidden");
    draw();
    clearTimeout(loopId);
    loopId = setTimeout(tick, currentSpeed);
  }

  // 충돌 발생 시 게임 종료 처리 및 최고 점수 갱신
  function gameOver() {
    running = false;
    paused = false;
    clearTimeout(loopId);

    pauseBtn.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    difficultySelect.disabled = false;

    if (score > highScore) {
      highScore = score;
      saveHighScore(highScore);
      highScoreEl.textContent = highScore;
    }

    overlayMessage.textContent = `게임 오버!\n점수: ${score} / 레벨: ${level}`;
    actionBtn.textContent = "다시 시작";
    overlay.classList.remove("hidden");
  }

  // 일시정지 버튼 클릭 시 게임을 멈추거나 다시 진행
  function togglePause() {
    if (!running) return; // 게임이 진행 중이 아니면 무시

    paused = !paused;

    if (paused) {
      clearTimeout(loopId);
      pauseBtn.textContent = "재개";
      pauseOverlay.classList.remove("hidden");
    } else {
      pauseBtn.textContent = "일시정지";
      pauseOverlay.classList.add("hidden");
      loopId = setTimeout(tick, currentSpeed);
    }
  }

  // 방향키 입력 처리 (진행 중인 방향의 반대로는 즉시 꺾을 수 없도록 방지)
  function handleKeydown(e) {
    const key = e.key;
    const goingUp = direction.y === -1;
    const goingDown = direction.y === 1;
    const goingLeft = direction.x === -1;
    const goingRight = direction.x === 1;

    if (key === "ArrowUp" && !goingDown) {
      nextDirection = { x: 0, y: -1 };
      e.preventDefault();
    } else if (key === "ArrowDown" && !goingUp) {
      nextDirection = { x: 0, y: 1 };
      e.preventDefault();
    } else if (key === "ArrowLeft" && !goingRight) {
      nextDirection = { x: -1, y: 0 };
      e.preventDefault();
    } else if (key === "ArrowRight" && !goingLeft) {
      nextDirection = { x: 1, y: 0 };
      e.preventDefault();
    }
  }

  actionBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);
  document.addEventListener("keydown", handleKeydown);

  // 페이지 로드 시 저장된 최고 점수를 화면에 표시
  highScore = loadHighScore();
  highScoreEl.textContent = highScore;
  running = false;
  paused = false;
})();
