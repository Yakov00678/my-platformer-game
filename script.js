const btnPlay = document.getElementById('btn-play');
const btnPause = document.getElementById('btn-pause');
const btnRestart = document.getElementById('btn-restart');
const btnRules = document.getElementById('btn-rules');
const statusEl = document.getElementById('game-status');
const gameArea = document.getElementById('game-area');

let isPlaying = false;
let isPaused = false;
let animationId = null;

// Физика и состояние
const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const MOVE_SPEED = 5;
let onGround = false;

// РАЗМЕРЫ МИРА
const WORLD_WIDTH = 3000;
let cameraX = 0;

// Массив для хранения полукруглых порталов
let portals = [];

// РАЗДЕЛЬНЫЙ СЧЕТ МОНЕТ (🔵 🟢 🔴)
let coinCounts = {
  blue: 0,
  green: 0,
  red: 0
};

let player = { x: 0, y: 0, vx: 0, vy: 0, w: 30, h: 30, el: null };
let finishRaund = [];
let platforms = [];
let coins = [];
const keys = { left: false, right: false, down: false };

// СЮЖЕТНЫЙ ПЕРСОНАЖ (NPC)
let npcTriangle = { x: 350, y: 0, w: 30, h: 30, el: null, text: "Привет! Помоги нам! Доберись до розового портала!" };
let isDialogueOpen = false;
// Управление клавиатурой
document.addEventListener('keydown', e => {
  if (isDialogueOpen) {
    if (e.key.toLowerCase() === 'e' || e.key.toLowerCase() === 'у') closeDialogue();
    return;
  }

  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
  if (e.key === 'ArrowDown' || e.key === 's') keys.down = true;

  if ((e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') && onGround) {
    player.vy = JUMP_FORCE;
    onGround = false;
  }

  // Единая проверка нажатия кнопки [E]
  if (e.key.toLowerCase() === 'e' || e.key.toLowerCase() === 'у') {
    // 1. Проверяем диалог с NPC
    checkNPCInteraction();

    // 2. Проверяем телепортацию с эффектом вспышки
    portals.forEach(p => {
      if (player.x < p.x + p.w && player.x + player.w > p.x &&
        player.y < p.y + p.h && player.y + player.h > p.y) {

        const flash = document.getElementById('teleport-flash');
        if (flash) {
          flash.style.opacity = '1'; // Плавно затеняем экран

          setTimeout(() => {
            player.x = p.targetX;
            player.y = p.targetY;
            player.vx = 0;
            player.vy = 0;
            updateStatusText('🌀 Телепортация успешна!');
            flash.style.opacity = '0'; // Плавно возвращаем картинку
          }, 150); // Ждем 150мс пока экран потемнеет
        } else {
          player.x = p.targetX;
          player.y = p.targetY;
          player.vx = 0;
          player.vy = 0;
          updateStatusText('🌀 Телепортация успешна!');
        }
      }
    });
  }
});

document.addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
  if (e.key === 'ArrowDown' || e.key === 's') keys.down = false;
});
// --- ФУНКЦИИ РАНДОМА ---
function getRandomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function getRandomColor() {
  const hue = getRandomNumber(0, 360);
  return `hsl(${hue}, 85%, 60%)`;
}

// --- ОБНОВЛЕНИЕ ТЕКСТА СТАТУСА ---
function updateStatusText(additionalText = '') {
  const scoreBoard = `🔵: ${coinCounts.blue} | 🟢: ${coinCounts.green} | 🔴: ${coinCounts.red}`;
  statusEl.textContent = additionalText ? `${scoreBoard} | ${additionalText}` : scoreBoard;
}

function createPlatform(x, y, w, h) {
  const el = document.createElement('div');
  el.className = 'platform';
  el.style.cssText = `width:${w}px; height:${h}px; background:${getRandomColor()}; position: absolute;`;
  gameArea.appendChild(el);
  return { x, y, w, h, el };
}

function createGroundPlatform(x, y, w, h) {
  const el = document.createElement('div');
  el.className = 'platform ground-layer';
  el.style.cssText = `width:${w}px; height:${h}px; left:${x}px; top:${y}px; position: absolute;`;
  gameArea.appendChild(el);
  return { x, y, w, h, el };
}

function createFinishPlatform(x, y, w, h) {
  const el = document.createElement('div');
  el.className = 'finishRaund';
  el.style.cssText = `width:${w}px; height:${h}px; position: absolute;`;
  gameArea.appendChild(el);
  return { x, y, w, h, el };
}

function createCoin(x, y, type) {
  const el = document.createElement('div');
  el.className = `coin c-${type}`;
  el.style.cssText = `position: absolute; left:${x}px; top:${y}px;`;
  gameArea.appendChild(el);
  return { x, y, w: 14, h: 14, el, type, value: 1, isCollected: false };
}

function createPortal(x, y, targetX, targetY) {
  const el = document.createElement('div');
  el.className = 'portal-gate';
  el.style.cssText = `width: 60px; height: 30px; position: absolute; left:${x}px; top:${y}px;`;
  gameArea.appendChild(el);
  return { x, y, w: 60, h: 30, el, targetX, targetY };
}
function checkNPCInteraction() {
  const pCenterX = player.x + player.w / 2;
  const pCenterY = player.y + player.h / 2;
  const nCenterX = npcTriangle.x + npcTriangle.w / 2;
  const nCenterY = npcTriangle.y + npcTriangle.h / 2;
  const distance = Math.sqrt(Math.pow(pCenterX - nCenterX, 2) + Math.pow(pCenterY - nCenterY, 2));

  if (distance < 80) showDialogue(npcTriangle.text);
}

function showDialogue(text) {
  isDialogueOpen = true;
  player.vx = 0; keys.left = false; keys.right = false;

  let dialogEl = document.getElementById('dialogUE-box');
  if (!dialogEl) {
    dialogEl = document.createElement('div');
    dialogEl.id = 'dialogUE-box';
    gameArea.appendChild(dialogEl);
  }
  dialogEl.innerHTML = `<div class="dialogUE-content"><p>${text}</p><span class="dialogUE-hint">[E] Закрыть</span></div>`;
  dialogEl.style.display = 'block';
}

function closeDialogue() {
  isDialogueOpen = false;
  const dialogEl = document.getElementById('dialogUE-box');
  if (dialogEl) dialogEl.style.display = 'none';
}
function initLevel() {
  gameArea.innerHTML = '';

  const flashEl = document.createElement('div');
  flashEl.id = 'teleport-flash';
  gameArea.appendChild(flashEl);

  platforms = [];
  finishRaund = [];
  coins = [];
  portals = [];
  closeDialogue();
  cameraX = 0;

  const areaH = gameArea.clientHeight || 600;

  // 1. Земля в самом низу
  platforms.push(createGroundPlatform(0, areaH - 40, WORLD_WIDTH, 40));

  // 2. Начальная платформа с NPC
  platforms.push(createPlatform(10, areaH - 120, 200, 20));
  npcTriangle.x = 120;
  npcTriangle.y = areaH - 120 - 30;

  // === НАСТРОЙКА ПЛАТФОРМ И МОНЕТ ===
  platforms.push(createPlatform(300, areaH - 200, 150, 20));
  coins.push(createCoin(365, areaH - 240, 'blue'));

  platforms.push(createPlatform(520, areaH - 280, 120, 20));
  coins.push(createCoin(570, areaH - 320, 'green'));

  platforms.push(createPlatform(700, areaH - 220, 250, 20));
  coins.push(createCoin(750, areaH - 260, 'red'));
  coins.push(createCoin(800, areaH - 260, 'blue'));

  platforms.push(createPlatform(1020, areaH - 360, 100, 20));
  platforms.push(createPlatform(1020, areaH - 300, 100, 20));
  platforms.push(createPlatform(600, areaH - 140, 170, 100));

  platforms.push(createPlatform(1200, areaH - 260, 200, 20));
  platforms.push(createPlatform(WORLD_WIDTH - 300, areaH - 180, 150, 20));

  platforms.push(createPlatform(1200, areaH - 660, 200, 20));

  // === ТЕЛЕПОРТЫ НА КАРТЕ (ИСПРАВЛЕНО: СВЯЗАННЫЕ ДВЕРИ) ===
  // Создаем две двери на карте. Координаты выхода пока ставим 0, 0
  const portalA = createPortal(680, areaH - 70, 0, 0);
  const portalB = createPortal(1300, areaH - 690, 0, 0);

  // Связываем Дверь А с Дверью Б (+15 вбок, чтобы персонаж не телепортировался бесконечно туда-сюда)
  portalA.targetX = portalB.x + 15;
  portalA.targetY = portalB.y;

  // Связываем Дверь Б с Дверью А
  portalB.targetX = portalA.x + 15;
  portalB.targetY = portalA.y;

  // Добавляем созданные двери в рабочий массив игры
  portals.push(portalA);
  portals.push(portalB);

  // Портал финиша
  finishRaund.push(createFinishPlatform(WORLD_WIDTH - 150, areaH - 150, 100, 20));

  // Спавн NPC
  npcTriangle.el = document.createElement('div');
  npcTriangle.el.className = 'npc-triangle';
  gameArea.appendChild(npcTriangle.el);

  // Спавн игрока
  player.el = document.createElement('div');
  player.el.className = 'player';
  const playerColor = '#3b82f6';
  player.el.style.background = playerColor;
  player.el.style.boxShadow = `0 0 15px ${playerColor}`;
  gameArea.appendChild(player.el);

  player.x = 40;
  player.y = areaH - 220;
  player.vx = 0;
  player.vy = 0;

  updateStatusText();
}

function update() {
  if (!isPlaying || isPaused) return;

  // Движение игрока по горизонтали
  if (!isDialogueOpen) {
    if (keys.left) player.vx = -MOVE_SPEED;
    else if (keys.right) player.vx = MOVE_SPEED;
    else player.vx *= 0.85;
  } else {
    player.vx = 0;
  }

  // Физика гравитации
  player.vy += GRAVITY;
  player.x += player.vx;
  player.y += player.vy;

  const areaW = gameArea.clientWidth;
  const areaH = gameArea.clientHeight;

  if (player.x < 0) player.x = 0;
  if (player.x + player.w > WORLD_WIDTH) player.x = WORLD_WIDTH - player.w;

  // Падение в бездну
  if (player.y > areaH + 100) {
    initLevel();
    updateStatusText('💀 Вы упали в бездну!');
    return;
  }

  // Горизонтальная камера
  let targetCameraX = areaW / 2 - player.x;
  if (targetCameraX > 0) targetCameraX = 0;
  if (targetCameraX < areaW - WORLD_WIDTH) targetCameraX = areaW - WORLD_WIDTH;
  cameraX += (targetCameraX - cameraX) * 0.1;

  // Столкновение игрока с платформами (ИСПРАВЛЕНО: Защита от пролетания на высокой скорости)
  onGround = false;
  platforms.forEach(p => {
    const isGround = p.el.classList.contains('ground-layer');

    // 1. Проверяем, пересекаются ли игрок и платформа по горизонтали (X)
    const isWithinX = player.x < p.x + p.w && player.x + player.w > p.x;

    // 2. Проверяем, находился ли игрок НАД платформой в ПРОШЛОМ кадре
    const wasAbove = player.y + player.h - player.vy <= p.y + 2;

    // 3. Проверяем, находится ли игрок НАД или ВНУТРИ платформы в ТЕКУЩЕМ кадре
    const isInsideOrBelow = player.y + player.h >= p.y;

    // Игрок должен падать (vy >= 0) и находиться в границах платформы по X
    if (player.vy >= 0 && isWithinX && wasAbove && isInsideOrBelow) {

      // Если нажата кнопка вниз и это полуплатформа (НЕ земля) — проваливаемся
      if (keys.down && !isGround) {
        player.y += 5;     // Слегка проталкиваем игрока сквозь край платформы
        keys.down = false; // Мгновенно выключаем флаг, чтобы не пролететь следующую ниже!
      } else {
        // Жесткое приземление на платформу (даже при падении на огромной скорости)
        player.y = p.y - player.h;
        player.vy = 0;
        onGround = true;
      }
    }
  });

  // Сбор монеток
  coins.forEach(c => {
    if (c.isCollected) return;
    if (player.x < c.x + c.w && player.x + player.w > c.x &&
      player.y < c.y + c.h && player.y + player.h > c.y) {

      c.isCollected = true;
      c.el.style.display = 'none';

      if (c.type === 'blue') coinCounts.blue += 1;
      else if (c.type === 'green') coinCounts.green += 1;
      else if (c.type === 'red') coinCounts.red += 1;

      updateStatusText();
    }
  });

  // Проверка нахождения в портале-полукруге
  let inPortalThisFrame = false;
  portals.forEach(p => {
    const isTouchingPortal = player.x < p.x + p.w && player.x + player.w > p.x &&
      player.y < p.y + p.h && player.y + player.h > p.y;
    if (isTouchingPortal) {
      inPortalThisFrame = true;
    }
  });

  if (inPortalThisFrame) {
    updateStatusText('🌀 Нажмите [E], чтобы войти в телепорт');
  } else {
    updateStatusText();
  }

  // Проверка финиша
  finishRaund.forEach(f => {
    if (player.x < f.x + f.w && player.x + player.w > f.x &&
      player.y < f.y + f.h && player.y + player.h > f.y) {
      isPlaying = false;
      statusEl.textContent = `🎉 Уровень пройден! Собрано: 🔵:${coinCounts.blue} 🟢:${coinCounts.green} 🔴:${coinCounts.red}`;
      cancelAnimationFrame(animationId);
      btnPlay.disabled = false;
      btnPause.disabled = true;
    }
  });

  // Подсказка кнопки [E] над NPC
  let hintEl = document.getElementById('npc-hint-e');
  if (!hintEl && gameArea && isPlaying) {
    hintEl = document.createElement('div');
    hintEl.id = 'npc-hint-e'; hintEl.textContent = 'E';
    gameArea.appendChild(hintEl);
  }
  const distToNPC = Math.sqrt(Math.pow((player.x - npcTriangle.x), 2) + Math.pow((player.y - npcTriangle.y), 2));

  if (distToNPC < 80 && !isDialogueOpen) {
    if (hintEl) hintEl.classList.add('active');
  } else {
    if (hintEl) hintEl.classList.remove('active');
  }

  // --- ОТРИСОВКА С УЧЕТОМ КАМЕРЫ ---
  if (player.el) {
    player.el.style.left = (player.x + cameraX) + 'px';
    player.el.style.top = player.y + 'px';
  }
  if (npcTriangle.el) {
    npcTriangle.el.style.left = (npcTriangle.x + cameraX) + 'px';
    npcTriangle.el.style.top = npcTriangle.y + 'px';
  }
  if (hintEl) {
    hintEl.style.left = (npcTriangle.x + npcTriangle.w / 2 - 13 + cameraX) + 'px';
    hintEl.style.top = (npcTriangle.y - 35) + 'px';
  }

  let dialogEl = document.getElementById('dialogUE-box');
  if (dialogEl && isDialogueOpen) {
    dialogEl.style.left = (npcTriangle.x + npcTriangle.w / 2 - 110 + cameraX) + 'px';
    dialogEl.style.top = (npcTriangle.y - 110) + 'px';
  }

  platforms.forEach(p => {
    p.el.style.left = (p.x + cameraX) + 'px';
    p.el.style.top = p.y + 'px';
  });
  finishRaund.forEach(f => {
    f.el.style.left = (f.x + cameraX) + 'px';
    f.el.style.top = f.y + 'px';
  });
  coins.forEach(c => {
    if (!c.isCollected) {
      c.el.style.left = (c.x + cameraX) + 'px';
      c.el.style.top = c.y + 'px';
    }
  });

  portals.forEach(p => {
    p.el.style.left = (p.x + cameraX) + 'px';
    p.el.style.top = p.y + 'px';
  });

  if (isPlaying) {
    animationId = requestAnimationFrame(update);
  }
}
// Логика кнопок меню
btnPlay.addEventListener('click', () => {
  if (!isPlaying) {
    isPlaying = true;
    isPaused = false;
    initLevel();
    btnPlay.disabled = true;
    btnPause.disabled = false;
    btnRestart.disabled = false;
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(update);
  }
});

btnPause.addEventListener('click', () => {
  if (isPlaying) {
    isPaused = !isPaused;
    btnPause.textContent = isPaused ? '▶️ Продолжить' : '⏸️ Пауза';
    if (!isPaused) {
      cancelAnimationFrame(animationId);
      animationId = requestAnimationFrame(update);
    }
  }
});

btnRestart.addEventListener('click', () => {
  isPlaying = false;
  isPaused = false;
  coinCounts.blue = 0;
  coinCounts.green = 0;
  coinCounts.red = 0;
  cancelAnimationFrame(animationId);
  gameArea.innerHTML = '<div class="placeholder-text">Игровое поле</div>';
  btnPlay.disabled = false;
  btnPause.disabled = true;
  btnPause.textContent = '⏸️ Пауза';
  btnRestart.disabled = true;
  statusEl.textContent = 'Нажмите "Играть" для старта';
});

btnRules.addEventListener('click', () => alert('A D — движение\nW или Пробел — прыжок\nS или Стрелка Вниз — спрыгнуть\nE — действие'));
