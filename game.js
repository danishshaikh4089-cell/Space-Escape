
'use strict';

// ==========================================
// SPACE ESCAPE - COMPLETE GAME
// ==========================================

// HTML ELEMENTS
const gameArea = document.getElementById('gameArea');
const spaceship = document.getElementById('spaceship');

const scoreElement = document.getElementById('score');
const bestScoreElement = document.getElementById('bestScore');
const livesElement = document.getElementById('lives');
const coinsElement = document.getElementById('coins');
const shieldStatus = document.getElementById('shieldStatus');

const message = document.getElementById('gameMessage');
const messageTitle = document.getElementById('messageTitle');
const messageText = document.getElementById('messageText');

const startButton = document.getElementById('startButton');
const leftButton = document.getElementById('leftButton');
const rightButton = document.getElementById('rightButton');
const pauseButton = document.getElementById('pauseButton');
const soundButton = document.getElementById('soundButton');

const menuOptions = document.getElementById('menuOptions');
const stars = document.getElementById('stars');

// CHECK REQUIRED HTML ELEMENTS
const requiredElements = {
    gameArea,
    spaceship,
    scoreElement,
    bestScoreElement,
    livesElement,
    coinsElement,
    shieldStatus,
    message,
    messageTitle,
    messageText,
    startButton,
    leftButton,
    rightButton,
    pauseButton,
    soundButton,
    menuOptions,
    stars
};

for (const [name, element] of Object.entries(requiredElements)) {
    if (!element) {
        console.error('Missing HTML element:', name);
        throw new Error('Missing HTML element: ' + name);
    }
}

// GAME SETTINGS
let soundEnabled = true;
let audioContext = null;
let difficulty = 'medium';

const difficultySettings = {
    easy: {
        speed: 0.75,
        spawn: 1250
    },
    medium: {
        speed: 1,
        spawn: 950
    },
    hard: {
        speed: 1.4,
        spawn: 650
    }
};

// GAME VARIABLES
let playerPosition = 50;

let score = 0;
let coins = 0;
let lives = 3;

let bestScore =
    Number(localStorage.getItem('spaceEscapeBest')) || 0;

let gameRunning = false;
let gamePaused = false;

let asteroids = [];
let collectibles = [];

let lastTime = 0;
let gameTime = 0;
let animationId = null;

let spawnTimer = 0;
let collectibleTimer = 0;

let shieldUntil = 0;
let invulnerableUntil = 0;

const keys = {
    left: false,
    right: false
};

// INITIAL HUD
bestScoreElement.textContent = bestScore;
soundButton.innerHTML = `
    <img src="assets/sound-on.png" alt="">
    <span>SOUND ON</span>
`;

// ==========================================
// BACKGROUND STARS
// ==========================================

for (let i = 0; i < 60; i++) {
    const star = document.createElement('div');

    star.className = 'star';

    star.style.left = Math.random() * 100 + '%';
    star.style.top = Math.random() * 100 + '%';

    star.style.animationDuration =
        (2 + Math.random() * 5) + 's';

    stars.appendChild(star);
}

// ==========================================
// UPDATE HUD
// ==========================================

function updateHUD() {
    scoreElement.textContent = score;
    bestScoreElement.textContent = bestScore;
    livesElement.textContent = lives;
    coinsElement.textContent = coins;

   if (gameTime < shieldUntil) {
    shieldStatus.innerHTML = `
        <img src="assets/shield.png" alt="Shield">
        <span>ACTIVE</span>
    `;
} else {
    shieldStatus.innerHTML = `
        <img src="assets/shield.png" alt="Shield">
        <span>OFF</span>
    `;
}
}

// ==========================================
// PLAYER MOVEMENT
// ==========================================

function updatePlayer() {
    playerPosition = Math.max(
        5,
        Math.min(95, playerPosition)
    );

    spaceship.style.left = playerPosition + '%';

    spaceship.classList.toggle(
        'shielded',
        gameTime < shieldUntil
    );

    spaceship.classList.toggle(
        'invulnerable',
        gameTime < invulnerableUntil
    );
}

// ==========================================
// KEYBOARD CONTROLS
// ==========================================

document.addEventListener('keydown', (event) => {

    const key = event.key.toLowerCase();

    if (
        ['arrowleft', 'arrowright', ' '].includes(key)
    ) {
        event.preventDefault();
    }

    if (key === 'arrowleft' || key === 'a') {
        keys.left = true;
    }

    if (key === 'arrowright' || key === 'd') {
        keys.right = true;
    }

    if (key === 'p' && !event.repeat) {
        togglePause();
    }
});

document.addEventListener('keyup', (event) => {

    const key = event.key.toLowerCase();

    if (key === 'arrowleft' || key === 'a') {
        keys.left = false;
    }

    if (key === 'arrowright' || key === 'd') {
        keys.right = false;
    }
});

window.addEventListener('blur', () => {
    keys.left = false;
    keys.right = false;
});

// ==========================================
// MOBILE CONTROLS
// ==========================================

function setupTouch(button, direction) {

    button.addEventListener('pointerdown', (event) => {
        event.preventDefault();

        if (button.setPointerCapture) {
            button.setPointerCapture(event.pointerId);
        }

        keys[direction] = true;
    });

    const stopMoving = () => {
        keys[direction] = false;
    };

    button.addEventListener('pointerup', stopMoving);
    button.addEventListener('pointercancel', stopMoving);
    button.addEventListener('lostpointercapture', stopMoving);

    button.addEventListener('contextmenu', (event) => {
        event.preventDefault();
    });
}

setupTouch(leftButton, 'left');
setupTouch(rightButton, 'right');

// ==========================================
// CREATE ASTEROID
// ==========================================

function createAsteroid() {

    const asteroid = document.createElement('div');

    asteroid.className = 'asteroid';
    const asteroidImage = Math.floor(Math.random() * 3) + 1;
asteroid.classList.add(`asteroid-${asteroidImage}`);

    const size = 25 + Math.random() * 18;

    asteroid.style.fontSize = size + 'px';

    const x = Math.random() *
        Math.max(1, gameArea.clientWidth - size);

    asteroid.style.left = x + 'px';
    asteroid.style.top = -size + 'px';

    gameArea.appendChild(asteroid);

    const levelDifficulty = Math.floor(score / 100);

    asteroids.push({
        element: asteroid,
        x: x,
        y: -size,
        size: size,

        speed:
            (2 + Math.random() * 1.5) *
            difficultySettings[difficulty].speed +
            levelDifficulty * 0.15
    });
}

// ==========================================
// CREATE COIN / SHIELD
// ==========================================

function createCollectible() {

    const item = document.createElement('div');

    item.className = 'collectible';

    const isShield = Math.random() < 0.25;

    item.innerHTML = isShield
    ? '<img src="assets/shield.png" alt="">'
    : '<img src="assets/coin.png" alt="">';

    const x = Math.random() *
        Math.max(1, gameArea.clientWidth - 40);

    item.style.left = x + 'px';
    item.style.top = '-40px';

    gameArea.appendChild(item);

    collectibles.push({
        element: item,
        x: x,
        y: -40,
        type: isShield ? 'shield' : 'coin',
        speed: 2.2 + Math.random() * 0.8
    });
}

// ==========================================
// COLLISION DETECTION
// ==========================================

function checkCollision(element) {

    const playerRect =
        spaceship.getBoundingClientRect();

    const objectRect =
        element.getBoundingClientRect();

    return (
        playerRect.left + 9 < objectRect.right - 5 &&
        playerRect.right - 9 > objectRect.left + 5 &&
        playerRect.top + 9 < objectRect.bottom - 5 &&
        playerRect.bottom - 9 > objectRect.top + 5
    );
}

// ==========================================
// EXPLOSION EFFECT
// ==========================================

function createExplosion(x, y) {

    const explosion = document.createElement('div');

    explosion.className = 'explosion-image';

    explosion.style.left = (x - 50) + 'px';
    explosion.style.top = (y - 50) + 'px';

    gameArea.appendChild(explosion);

    explosion.addEventListener('animationend', () => {
        explosion.remove();
    });
}

// ==========================================
// DAMAGE PLAYER
// ==========================================

function damagePlayer() {

    if (
        gameTime < shieldUntil ||
        gameTime < invulnerableUntil
    ) {
        return;
    }

    createExplosion(
        spaceship.offsetLeft + 20,
        spaceship.offsetTop + 25
    );

    playSound('hit');

    lives--;

    invulnerableUntil = gameTime + 1100;

    updateHUD();

    if (lives <= 0) {
        endGame();
    }
}

// ==========================================
// UPDATE ASTEROIDS
// ==========================================

function updateAsteroids(delta) {

    const height = gameArea.clientHeight;

    for (let i = asteroids.length - 1; i >= 0; i--) {

        const asteroid = asteroids[i];

        asteroid.y += asteroid.speed * delta;

        asteroid.element.style.top =
            asteroid.y + 'px';

        if (checkCollision(asteroid.element)) {

            asteroid.element.remove();

            asteroids.splice(i, 1);

            damagePlayer();

            if (!gameRunning) {
                return;
            }

            continue;
        }

        if (asteroid.y > height) {

            asteroid.element.remove();

            asteroids.splice(i, 1);

            score += 10;

            updateHUD();
        }
    }
}

// ==========================================
// UPDATE COLLECTIBLES
// ==========================================

function updateCollectibles(delta) {

    const height = gameArea.clientHeight;

    for (
        let i = collectibles.length - 1;
        i >= 0;
        i--
    ) {

        const item = collectibles[i];

        item.y += item.speed * delta;

        item.element.style.top = item.y + 'px';

        if (checkCollision(item.element)) {

            if (item.type === 'coin') {

                coins++;
                score += 25;

                playSound('coin');

            } else {

                shieldUntil = gameTime + 5000;

                playSound('shield');

                createExplosion(
                    spaceship.offsetLeft + 20,
                    spaceship.offsetTop + 25
                );
            }

            item.element.remove();

            collectibles.splice(i, 1);

            updateHUD();

            continue;
        }

        if (item.y > height) {

            item.element.remove();

            collectibles.splice(i, 1);
        }
    }
}

// ==========================================
// MAIN GAME LOOP
// ==========================================

function gameLoop(timestamp) {

    if (!gameRunning || gamePaused) {
        return;
    }

    const delta = lastTime
        ? Math.min((timestamp - lastTime) / 16.67, 2)
        : 1;

    lastTime = timestamp;

    gameTime += delta * 16.67;

    // MOVE PLAYER

    if (keys.left) {
        playerPosition -= 0.7 * delta;
    }

    if (keys.right) {
        playerPosition += 0.7 * delta;
    }

    updatePlayer();

    // ASTEROID SPAWNING

    spawnTimer += delta * 16.67;

    const levelDifficulty = Math.floor(score / 100);

    const spawnInterval = Math.max(
        300,
        difficultySettings[difficulty].spawn -
        levelDifficulty * 50
    );

    if (spawnTimer >= spawnInterval) {

        createAsteroid();

        spawnTimer = 0;
    }

    // COLLECTIBLE SPAWNING

    collectibleTimer += delta * 16.67;

    if (collectibleTimer >= 9000) {

        createCollectible();

        collectibleTimer = 0;
    }

    // UPDATE OBJECTS

    updateAsteroids(delta);

    if (!gameRunning) {
        return;
    }

    updateCollectibles(delta);

    updateHUD();

    animationId = requestAnimationFrame(gameLoop);
}

// ==========================================
// MAIN MENU
// ==========================================

function showMainMenu() {

    messageTitle.textContent = 'SPACE ESCAPE';

    messageText.textContent =
        'Survive in the galaxy! Current difficulty: ' +
        difficulty.toUpperCase();

    startButton.style.display = 'block';

    startButton.textContent = 'START GAME';

    menuOptions.style.display = 'flex';

    menuOptions.innerHTML = `
    <button id="difficultyButton" class="menu-image-button">
        <img src="assets/difficulty.png" alt="">
        <span>DIFFICULTY</span>
    </button>

    <button id="instructionsButton" class="menu-image-button">
        <img src="assets/how-to-play.png" alt="">
        <span>HOW TO PLAY</span>
    </button>

    <button id="settingsButton" class="menu-image-button">
        <img src="assets/settings.png" alt="">
        <span>SETTINGS</span>
    </button>
`;

    message.style.display = 'flex';
}

// ==========================================
// DIFFICULTY MENU
// ==========================================

function showDifficultyMenu() {

    messageTitle.textContent = 'SELECT DIFFICULTY';

    messageText.textContent =
        'Choose your space adventure level.';

    startButton.style.display = 'none';

    menuOptions.style.display = 'flex';

    menuOptions.innerHTML = `
        <button data-action="easy">
            🟢 EASY
        </button>

        <button data-action="medium">
            🟡 MEDIUM
        </button>

        <button data-action="hard">
            🔴 HARD
        </button>

        <button data-action="back">
             BACK
        </button>
    `;
}

// ==========================================
// HOW TO PLAY
// ==========================================

function showInstructions() {

    messageTitle.textContent = 'HOW TO PLAY';

    messageText.textContent =
        'Move: Arrow Keys or A / D. ' +
        'Mobile: LEFT and RIGHT buttons. ' +
        'Avoid asteroids, collect coins and shields. ' +
        'Press P to pause the game.';

    startButton.style.display = 'none';

    menuOptions.style.display = 'flex';

    menuOptions.innerHTML = `
        <button data-action="back">
             BACK TO MENU
        </button>
    `;
}

// ==========================================
// SETTINGS MENU
// ==========================================

function showSettings() {

    messageTitle.textContent = 'GAME SETTINGS';

    messageText.textContent =
        'Sound: ' +
        (soundEnabled ? 'ON' : 'OFF') +
        '. Use the SOUND button below the game to change it.';

    startButton.style.display = 'none';

    menuOptions.style.display = 'flex';

    menuOptions.innerHTML = `
        <button data-action="sound" class="menu-image-button">
    <img src="${soundEnabled ? 'assets/sound-on.png' : 'assets/sound-off.png'}" alt="">
    <span>${soundEnabled ? 'SOUND ON' : 'SOUND OFF'}</span>
</button>

        <button data-action="back">
             BACK TO MENU
        </button>
    `;
}

// ==========================================
// MENU BUTTON EVENTS
// ==========================================

menuOptions.addEventListener('click', (event) => {

    const button = event.target.closest('button');

    if (!button) {
        return;
    }

    const action = button.dataset.action || button.id;

    if (action === 'difficultyButton') {

        showDifficultyMenu();

    } else if (action === 'instructionsButton') {

        showInstructions();

    } else if (action === 'settingsButton') {

        showSettings();

    } else if (
        action === 'easy' ||
        action === 'medium' ||
        action === 'hard'
    ) {

        difficulty = action;

        showMainMenu();

    } else if (action === 'sound') {

        soundEnabled = !soundEnabled;

        soundButton.innerHTML = soundEnabled
    ? '<img src="assets/sound-on.png" alt=""> <span>SOUND ON</span>'
    : '<img src="assets/sound-off.png" alt=""> <span>SOUND OFF</span>';

        if (soundEnabled) {
            initializeAudio();
        }

        showSettings();

    } else if (action === 'back') {

        showMainMenu();
    }
});

// ==========================================
// START GAME
// ==========================================

function startGame() {

    initializeAudio();

    asteroids.forEach(item => item.element.remove());

    collectibles.forEach(item => item.element.remove());

    asteroids = [];
    collectibles = [];

    score = 0;
    coins = 0;
    lives = 3;

    playerPosition = 50;

    gameTime = 0;

    spawnTimer = 0;
    collectibleTimer = 0;

    shieldUntil = 0;
    invulnerableUntil = 0;

    keys.left = false;
    keys.right = false;

    gameRunning = true;
    gamePaused = false;

    lastTime = 0;

    pauseButton.textContent = 'PAUSE';

    message.style.display = 'none';

    updatePlayer();
    updateHUD();

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    animationId = requestAnimationFrame(gameLoop);
}

// ==========================================
// GAME OVER
// ==========================================

function endGame() {

    playSound('explosion');

    createExplosion(
        spaceship.offsetLeft + 20,
        spaceship.offsetTop + 25
    );

    gameRunning = false;
    gamePaused = false;

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    keys.left = false;
    keys.right = false;

    if (score > bestScore) {

        bestScore = score;

        localStorage.setItem(
            'spaceEscapeBest',
            String(bestScore)
        );
    }

    bestScoreElement.textContent = bestScore;

    messageTitle.textContent = 'GAME OVER';

    messageText.textContent =
        'Score: ' + score +
        ' | Coins: ' + coins;

    startButton.textContent = 'PLAY AGAIN';

    startButton.style.display = 'block';

    menuOptions.style.display = 'none';

    message.style.display = 'flex';

    pauseButton.textContent = 'PAUSE';
}

// ==========================================
// PAUSE / RESUME
// ==========================================

function togglePause() {

    if (!gameRunning) {
        return;
    }

    gamePaused = !gamePaused;

    keys.left = false;
    keys.right = false;

    if (gamePaused) {

        if (animationId !== null) {
            cancelAnimationFrame(animationId);
        }

        pauseButton.textContent = 'RESUME';

    } else {

        lastTime = 0;

        pauseButton.textContent = 'PAUSE';

        animationId = requestAnimationFrame(gameLoop);
    }
}

// ==========================================
// SOUND ENGINE
// ==========================================

function initializeAudio() {

    if (!audioContext) {

        const AudioContextClass =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!AudioContextClass) {
            return;
        }

        audioContext = new AudioContextClass();
    }

    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
}

function playSound(type) {

    if (!soundEnabled || !audioContext) {
        return;
    }

    const settings = {
        coin: [850, 1200, 0.12],
        shield: [400, 750, 0.25],
        hit: [180, 70, 0.3],
        explosion: [120, 35, 0.4]
    };

    const config = settings[type];

    if (!config) {
        return;
    }

    const oscillator = audioContext.createOscillator();

    const gain = audioContext.createGain();

    oscillator.type = type === 'explosion'
        ? 'sawtooth'
        : 'sine';

    const now = audioContext.currentTime;

    oscillator.frequency.setValueAtTime(
        config[0],
        now
    );

    oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(20, config[1]),
        now + config[2]
    );

    gain.gain.setValueAtTime(0.12, now);

    gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + config[2]
    );

    oscillator.connect(gain);

    gain.connect(audioContext.destination);

    oscillator.start(now);

    oscillator.stop(now + config[2]);
}

// ==========================================
// SOUND BUTTON
// ==========================================

soundButton.addEventListener('click', () => {

    soundEnabled = !soundEnabled;

    soundButton.innerHTML = soundEnabled
    ? '<img src="assets/sound-on.png" alt=""> <span>SOUND ON</span>'
    : '<img src="assets/sound-off.png" alt=""> <span>SOUND OFF</span>';

    if (soundEnabled) {
        initializeAudio();
    }
});

// ==========================================
// MAIN BUTTON EVENTS
// ==========================================

startButton.addEventListener('click', startGame);

pauseButton.addEventListener('click', togglePause);

// ==========================================
// INITIALIZE GAME
// ==========================================

showMainMenu();

updateHUD();