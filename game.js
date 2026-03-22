// ============================================================
// Sky & Ground - 2P Co-op Shooting Game
// ============================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = 800, H = 900;
const SKY_BOTTOM = 450;
const GROUND_TOP = 450;

// Game States
const LOADING = 0, TITLE = 1, PLAYING = 2, BOSS = 3, GAMEOVER = 4, WIN = 5;
let gameState = LOADING;

// Images
const morganImg = new Image();
const suaImg = new Image();
let loadCount = 0;
morganImg.onload = suaImg.onload = () => { if (++loadCount >= 2) gameState = TITLE; };
morganImg.src = '모건이.png';
suaImg.src = '수아.png';

// Input
const keys = {};
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','ControlLeft','Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

// Game variables
let score, killCount, spawnTimer, spawnInterval;
let playerBullets, enemyBullets, enemies, particles;
let helicopter, tank;
let boss;
let scrollOffset;
let clouds, stars, groundDetails;
let screenShake, shakeTimer;
let gameTime;

// ============================================================
// INIT
// ============================================================
function initGame() {
    score = 0;
    killCount = 0;
    spawnTimer = 0;
    spawnInterval = 1.5;
    playerBullets = [];
    enemyBullets = [];
    enemies = [];
    particles = [];
    scrollOffset = 0;
    screenShake = 0;
    shakeTimer = 0;
    gameTime = 0;

    helicopter = {
        x: 100, y: 200, width: 70, height: 50,
        speed: 250, hp: 3, maxHp: 3,
        shootCooldown: 0, shootDelay: 0.25,
        invincible: 0, alive: true,
        rotorPhase: 0
    };

    tank = {
        x: 100, y: 700, width: 60, height: 40,
        speed: 200, hp: 3, maxHp: 3,
        shootCooldown: 0, shootDelay: 0.3,
        invincible: 0, alive: true
    };

    boss = null;

    // Background elements
    clouds = [];
    for (let i = 0; i < 8; i++) {
        clouds.push({ x: Math.random() * W, y: Math.random() * SKY_BOTTOM, w: 60 + Math.random() * 80, h: 25 + Math.random() * 20 });
    }
    stars = [];
    for (let i = 0; i < 25; i++) {
        stars.push({ x: Math.random() * W, y: Math.random() * SKY_BOTTOM, size: 1 + Math.random() * 2 });
    }
    groundDetails = [];
    for (let i = 0; i < 12; i++) {
        groundDetails.push({ x: Math.random() * W, y: GROUND_TOP + 20 + Math.random() * (H - GROUND_TOP - 40), size: 4 + Math.random() * 8 });
    }
}

// ============================================================
// COLLISION
// ============================================================
function collides(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x &&
           a.y < b.y + b.height && a.y + a.height > b.y;
}

// ============================================================
// SPAWN PARTICLES
// ============================================================
function spawnExplosion(x, y, count, colors) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 50 + Math.random() * 150;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.4 + Math.random() * 0.4,
            maxLife: 0.8,
            radius: 2 + Math.random() * 4,
            color: colors[Math.floor(Math.random() * colors.length)]
        });
    }
}

// ============================================================
// UPDATE
// ============================================================
function update(dt) {
    gameTime += dt;

    if (gameState === PLAYING || gameState === BOSS) {
        updateBackground(dt);
        updateHelicopter(dt);
        updateTank(dt);
        updatePlayerBullets(dt);
        updateEnemies(dt);
        updateEnemyBullets(dt);
        updateParticles(dt);
        checkCollisions();
        if (gameState === PLAYING) updateSpawning(dt);
        if (gameState === BOSS) updateBoss(dt);
        if (shakeTimer > 0) shakeTimer -= dt;

        // Check game over
        if (!helicopter.alive && !tank.alive) {
            gameState = GAMEOVER;
        }
    }
}

function updateBackground(dt) {
    const scrollSpeed = gameState === BOSS ? 0 : 100;
    scrollOffset += scrollSpeed * dt;

    for (const c of clouds) {
        c.y += scrollSpeed * 0.5 * dt;
        if (c.y > SKY_BOTTOM + 20) { c.y = -30; c.x = Math.random() * W; }
    }
    for (const s of stars) {
        s.y += scrollSpeed * 0.3 * dt;
        if (s.y > SKY_BOTTOM) { s.y = -5; s.x = Math.random() * W; }
    }
    for (const g of groundDetails) {
        g.y += scrollSpeed * dt;
        if (g.y > H + 10) { g.y = GROUND_TOP - 10; g.x = Math.random() * W; }
    }
}

function updateHelicopter(dt) {
    if (!helicopter.alive) return;
    const h = helicopter;
    if (keys['KeyW']) h.y -= h.speed * dt;
    if (keys['KeyS']) h.y += h.speed * dt;
    if (keys['KeyA']) h.x -= h.speed * dt;
    if (keys['KeyD']) h.x += h.speed * dt;
    h.x = Math.max(0, Math.min(W - h.width, h.x));
    h.y = Math.max(10, Math.min(SKY_BOTTOM - h.height - 10, h.y));
    h.rotorPhase += dt * 20;

    h.shootCooldown -= dt;
    if (keys['ControlLeft'] && h.shootCooldown <= 0) {
        h.shootCooldown = h.shootDelay;
        const bx = h.x + h.width / 2 - 3;
        const by = h.y;
        if (gameState === BOSS) {
            playerBullets.push({ x: bx, y: by + h.height / 2 - 3, width: 10, height: 10, vx: 500, vy: 0, color: '#00FFFF', owner: 'heli' });
        } else {
            playerBullets.push({ x: bx, y: by, width: 10, height: 10, vx: 0, vy: -450, color: '#00FFFF', owner: 'heli' });
        }
    }
    if (h.invincible > 0) h.invincible -= dt;
}

function updateTank(dt) {
    if (!tank.alive) return;
    const t = tank;
    if (keys['ArrowUp']) t.y -= t.speed * dt;
    if (keys['ArrowDown']) t.y += t.speed * dt;
    if (keys['ArrowLeft']) t.x -= t.speed * dt;
    if (keys['ArrowRight']) t.x += t.speed * dt;
    t.x = Math.max(0, Math.min(W - t.width, t.x));
    t.y = Math.max(GROUND_TOP + 10, Math.min(H - t.height - 10, t.y));

    t.shootCooldown -= dt;
    if (keys['Enter'] && t.shootCooldown <= 0) {
        t.shootCooldown = t.shootDelay;
        const bx = t.x + t.width / 2 - 3;
        const by = t.y;
        if (gameState === BOSS) {
            playerBullets.push({ x: bx, y: by + t.height / 2 - 3, width: 12, height: 12, vx: 450, vy: 0, color: '#FF8800', owner: 'tank' });
        } else {
            playerBullets.push({ x: bx, y: by, width: 12, height: 12, vx: 0, vy: -400, color: '#FF8800', owner: 'tank' });
        }
    }
    if (t.invincible > 0) t.invincible -= dt;
}

function updatePlayerBullets(dt) {
    for (let i = playerBullets.length - 1; i >= 0; i--) {
        const b = playerBullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -20 || b.y > H + 20 || b.x > W + 20 || b.x < -20) {
            playerBullets.splice(i, 1);
        }
    }
}

function updateEnemyBullets(dt) {
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -20 || b.y > H + 20 || b.x < -20 || b.x > W + 20) {
            enemyBullets.splice(i, 1);
        }
    }
}

function updateSpawning(dt) {
    spawnTimer += dt;
    spawnInterval = Math.max(0.6, 1.5 - killCount * 0.09);
    if (spawnTimer >= spawnInterval && enemies.length < 8) {
        spawnTimer = 0;
        const isJet = Math.random() < 0.5;
        if (isJet) {
            enemies.push({
                x: Math.random() * (W - 40), y: -40,
                width: 40, height: 30, type: 'jet',
                hp: 1, speed: 120, shootTimer: 1 + Math.random() * 2,
                shootInterval: 2, alive: true
            });
        } else {
            enemies.push({
                x: Math.random() * (W - 50), y: -50,
                width: 50, height: 35, type: 'tank',
                hp: 2, speed: 80, shootTimer: 1 + Math.random() * 2.5,
                shootInterval: 2.5, alive: true
            });
        }
    }

    // Check boss trigger
    if (killCount >= 10) {
        enemies = [];
        enemyBullets = [];
        gameState = BOSS;
        boss = {
            x: W, y: 0, targetX: 430, width: 370, height: H,
            hp: 50, maxHp: 50,
            phase: 0, phaseTimer: 0,
            enterTimer: 0, entered: false,
            oscillateTime: 0,
            shootTimer: 0,
            alive: true,
            flashTimer: 0, deathTimer: 0, dying: false
        };
    }
}

function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.y += e.speed * dt;
        if (e.y > H + 50) { enemies.splice(i, 1); continue; }

        // Enemy shooting
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
            e.shootTimer = e.shootInterval;
            let target = e.type === 'jet' ? helicopter : tank;
            if (!target.alive) target = e.type === 'jet' ? tank : helicopter;
            if (target.alive) {
                const dx = (target.x + target.width / 2) - (e.x + e.width / 2);
                const dy = (target.y + target.height / 2) - (e.y + e.height / 2);
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                enemyBullets.push({
                    x: e.x + e.width / 2 - 4, y: e.y + e.height,
                    width: 8, height: 8,
                    vx: (dx / dist) * 200,
                    vy: (dy / dist) * 200,
                    color: '#FF0000'
                });
            }
        }
    }
}

function updateBoss(dt) {
    if (!boss || !boss.alive) return;
    const b = boss;

    // Enter animation
    if (!b.entered) {
        b.enterTimer += dt;
        b.x = W + (b.targetX - W) * Math.min(1, b.enterTimer / 2);
        if (b.enterTimer >= 2) { b.entered = true; b.x = b.targetX; }
        return;
    }

    // Dying animation
    if (b.dying) {
        b.deathTimer += dt;
        b.flashTimer += dt;
        if (b.deathTimer > 2) {
            gameState = WIN;
            score += 1000;
        }
        if (b.deathTimer < 1) {
            shakeTimer = 0.1;
        }
        return;
    }

    // Oscillate
    b.oscillateTime += dt;
    b.y = Math.sin(b.oscillateTime * 0.8) * 30;

    // Attack phases
    b.phaseTimer += dt;
    if (b.phaseTimer > 8) { b.phaseTimer = 0; b.phase = (b.phase + 1) % 2; }

    b.shootTimer -= dt;
    if (b.phase === 0 && b.shootTimer <= 0) {
        // Fireball spread
        b.shootTimer = 1.0;
        const mouthX = b.x + 20;
        const mouthY = b.y + 180;
        for (let i = -2; i <= 2; i++) {
            const angle = Math.PI + i * 0.2;
            enemyBullets.push({
                x: mouthX, y: mouthY,
                width: 16, height: 16,
                vx: Math.cos(angle) * 180,
                vy: Math.sin(angle) * 180,
                color: '#FF6600', isBoss: true
            });
        }
    } else if (b.phase === 1 && b.shootTimer <= 0) {
        // Ground shockwave + sky tail swipe
        b.shootTimer = 1.5;
        // Shockwave on ground
        enemyBullets.push({
            x: b.x, y: GROUND_TOP + 50,
            width: 30, height: 350,
            vx: -300, vy: 0,
            color: '#FF2200', isBoss: true
        });
        // Tail swipe in sky
        enemyBullets.push({
            x: b.x, y: 50,
            width: 30, height: 300,
            vx: -280, vy: 0,
            color: '#FF2200', isBoss: true
        });
    }
}

function checkCollisions() {
    // Player bullets vs enemies
    for (let i = playerBullets.length - 1; i >= 0; i--) {
        const b = playerBullets[i];
        for (let j = enemies.length - 1; j >= 0; j--) {
            if (collides(b, enemies[j])) {
                enemies[j].hp--;
                playerBullets.splice(i, 1);
                if (enemies[j].hp <= 0) {
                    spawnExplosion(enemies[j].x + enemies[j].width / 2, enemies[j].y + enemies[j].height / 2, 10, ['#FF4400', '#FFAA00', '#FFFF00']);
                    score += enemies[j].type === 'jet' ? 100 : 150;
                    killCount++;
                    enemies.splice(j, 1);
                }
                break;
            }
        }
    }

    // Player bullets vs boss
    if (boss && boss.alive && boss.entered && !boss.dying) {
        for (let i = playerBullets.length - 1; i >= 0; i--) {
            const b = playerBullets[i];
            if (b.x + b.width > boss.x && b.x < boss.x + boss.width &&
                b.y + b.height > boss.y && b.y < boss.y + boss.height) {
                boss.hp--;
                playerBullets.splice(i, 1);
                spawnExplosion(b.x, b.y, 3, ['#FF4400', '#FFAA00']);
                if (boss.hp <= 0) {
                    boss.dying = true;
                    boss.deathTimer = 0;
                    enemyBullets = [];
                    spawnExplosion(boss.x + 100, boss.y + 300, 40, ['#FF4400', '#FFAA00', '#FFFF00', '#FF0000']);
                    spawnExplosion(boss.x + 50, boss.y + 600, 40, ['#FF4400', '#FFAA00', '#FFFF00', '#FF0000']);
                }
            }
        }
    }

    // Enemy bullets vs players
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        if (helicopter.alive && helicopter.invincible <= 0 && collides(b, helicopter)) {
            helicopter.hp--;
            helicopter.invincible = 1.5;
            enemyBullets.splice(i, 1);
            if (helicopter.hp <= 0) helicopter.alive = false;
            continue;
        }
        if (tank.alive && tank.invincible <= 0 && collides(b, tank)) {
            tank.hp--;
            tank.invincible = 1.5;
            enemyBullets.splice(i, 1);
            if (tank.hp <= 0) tank.alive = false;
            continue;
        }
    }

    // Enemy bodies vs players
    for (const e of enemies) {
        if (helicopter.alive && helicopter.invincible <= 0 && collides(e, helicopter)) {
            helicopter.hp--;
            helicopter.invincible = 1.5;
            if (helicopter.hp <= 0) helicopter.alive = false;
        }
        if (tank.alive && tank.invincible <= 0 && collides(e, tank)) {
            tank.hp--;
            tank.invincible = 1.5;
            if (tank.hp <= 0) tank.alive = false;
        }
    }
}

function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
    }
}

// ============================================================
// RENDER
// ============================================================
function render() {
    ctx.save();

    // Screen shake
    if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }

    if (gameState === LOADING) renderLoading();
    else if (gameState === TITLE) renderTitle();
    else if (gameState === PLAYING || gameState === BOSS) renderGame();
    else if (gameState === GAMEOVER) { renderGame(); renderGameOver(); }
    else if (gameState === WIN) { renderGame(); renderWin(); }

    ctx.restore();
}

function renderLoading() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#FFF';
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Loading...', W / 2, H / 2);
}

function renderTitle() {
    // Background
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0a0a2e');
    grad.addColorStop(0.5, '#1a1a5e');
    grad.addColorStop(1, '#2a4a2a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Title
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SKY & GROUND', W / 2, 180);

    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#AAF';
    ctx.fillText('2-Player Co-op Shooting', W / 2, 230);

    // Character images
    ctx.save();
    // Sua (helicopter)
    ctx.beginPath();
    ctx.arc(280, 380, 55, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(suaImg, 200, 100, 800, 800, 225, 325, 110, 110);
    ctx.restore();

    ctx.save();
    // Morgan (tank)
    ctx.beginPath();
    ctx.arc(520, 380, 55, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(morganImg, 80, 50, 480, 480, 465, 325, 110, 110);
    ctx.restore();

    // Labels
    ctx.fillStyle = '#8CF';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('수아 (헬리콥터)', 280, 460);
    ctx.fillStyle = '#FC8';
    ctx.fillText('모건이 (탱크)', 520, 460);

    // Controls
    ctx.fillStyle = '#CCC';
    ctx.font = '16px sans-serif';
    ctx.fillText('헬리콥터: W / A / S / D  +  Left Ctrl', W / 2, 530);
    ctx.fillText('탱크: ↑ / ↓ / ← / →  +  Enter', W / 2, 560);

    // Start prompt
    if (Math.floor(gameTime * 2) % 2 === 0) {
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText('PRESS ENTER TO START', W / 2, 680);
    }

    gameTime += 1 / 60;

    if (keys['Enter']) {
        initGame();
        gameState = PLAYING;
    }
}

function renderGame() {
    drawBackground();
    drawEnemies();
    drawPlayerBullets();
    drawEnemyBullets();
    if (boss) drawBoss();
    drawHelicopter();
    drawTank();
    drawParticles();
    drawUI();
}

// ============================================================
// BACKGROUND
// ============================================================
function drawBackground() {
    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, SKY_BOTTOM);
    skyGrad.addColorStop(0, '#0a0a3e');
    skyGrad.addColorStop(1, '#3a5a8e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, SKY_BOTTOM);

    // Stars
    ctx.fillStyle = '#FFF';
    for (const s of stars) {
        ctx.globalAlpha = 0.5 + Math.sin(gameTime * 3 + s.x) * 0.3;
        ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // Clouds
    for (const c of clouds) {
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w / 2, c.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // Ground
    const gndGrad = ctx.createLinearGradient(0, GROUND_TOP, 0, H);
    gndGrad.addColorStop(0, '#5A7A3A');
    gndGrad.addColorStop(1, '#3A5A2A');
    ctx.fillStyle = gndGrad;
    ctx.fillRect(0, GROUND_TOP, W, H - GROUND_TOP);

    // Road lines
    ctx.fillStyle = '#888';
    const dashH = 20, gapH = 30, totalH = dashH + gapH;
    const offset = scrollOffset % totalH;
    for (let lineX of [350, 450]) {
        for (let y = GROUND_TOP - totalH + offset; y < H; y += totalH) {
            ctx.fillRect(lineX, y, 4, dashH);
        }
    }

    // Ground details
    for (const g of groundDetails) {
        ctx.fillStyle = '#4A6A2A';
        ctx.fillRect(g.x, g.y, g.size, g.size * 0.6);
    }

    // Horizon line
    const horizGrad = ctx.createLinearGradient(0, SKY_BOTTOM - 10, 0, SKY_BOTTOM + 10);
    horizGrad.addColorStop(0, '#5A7A5A');
    horizGrad.addColorStop(0.5, '#8A7A5A');
    horizGrad.addColorStop(1, '#5A7A3A');
    ctx.fillStyle = horizGrad;
    ctx.fillRect(0, SKY_BOTTOM - 10, W, 20);
}

// ============================================================
// HELICOPTER
// ============================================================
function drawHelicopter() {
    if (!helicopter.alive) return;
    const h = helicopter;
    if (h.invincible > 0 && Math.floor(h.invincible * 8) % 2 === 0) return;

    const cx = h.x + h.width / 2;
    const cy = h.y + h.height / 2;

    ctx.save();

    // Tail boom
    ctx.fillStyle = '#1a3a7a';
    ctx.fillRect(cx + 15, cy - 3, 28, 6);

    // Tail rotor
    ctx.fillStyle = '#AAA';
    ctx.fillRect(cx + 42, cy - 8, 3, 16);

    // Fuselage
    ctx.fillStyle = '#2244AA';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#66AAFF';
    ctx.beginPath();
    ctx.arc(cx - 10, cy, 14, 0, Math.PI * 2);
    ctx.fill();

    // Sua face (clipped circle)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx - 10, cy, 12, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(suaImg, 250, 150, 750, 750, cx - 22, cy - 12, 24, 24);
    ctx.restore();

    // Main rotor
    ctx.fillStyle = '#999';
    const rotorW = Math.abs(Math.cos(h.rotorPhase)) * 70;
    ctx.fillRect(cx - rotorW / 2, h.y - 4, rotorW, 3);

    // Rotor mast
    ctx.fillStyle = '#555';
    ctx.fillRect(cx - 1, h.y - 2, 3, 8);

    // Landing skids
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy + 14);
    ctx.lineTo(cx - 18, cy + 20);
    ctx.lineTo(cx + 10, cy + 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 5, cy + 14);
    ctx.lineTo(cx + 5, cy + 20);
    ctx.stroke();

    ctx.restore();
}

// ============================================================
// TANK
// ============================================================
function drawTank() {
    if (!tank.alive) return;
    const t = tank;
    if (t.invincible > 0 && Math.floor(t.invincible * 8) % 2 === 0) return;

    const cx = t.x + t.width / 2;
    const cy = t.y + t.height / 2;

    ctx.save();

    // Treads
    ctx.fillStyle = '#444';
    ctx.fillRect(t.x, t.y + t.height - 10, t.width, 10);
    ctx.fillRect(t.x, t.y + t.height - 12, t.width, 2);

    // Tread detail
    ctx.fillStyle = '#555';
    for (let i = 0; i < 6; i++) {
        ctx.fillRect(t.x + 4 + i * 10, t.y + t.height - 9, 6, 8);
    }

    // Hull
    ctx.fillStyle = '#556B2F';
    ctx.fillRect(t.x + 5, t.y + 8, t.width - 10, t.height - 20);

    // Turret
    ctx.fillStyle = '#3B5323';
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 14, 0, Math.PI * 2);
    ctx.fill();

    // Gun barrel
    ctx.fillStyle = '#2A3A1A';
    ctx.fillRect(cx - 2, t.y - 16, 5, 22);

    // Muzzle
    ctx.fillStyle = '#444';
    ctx.fillRect(cx - 3, t.y - 18, 7, 4);

    // Morgan face (clipped circle)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 11, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(morganImg, 100, 60, 440, 440, cx - 11, cy - 15, 22, 22);
    ctx.restore();

    ctx.restore();
}

// ============================================================
// ENEMIES
// ============================================================
function drawEnemies() {
    for (const e of enemies) {
        if (e.type === 'jet') drawEnemyJet(e);
        else drawEnemyTank(e);
    }
}

function drawEnemyJet(e) {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;

    ctx.save();
    // Body (triangle pointing down)
    ctx.fillStyle = '#777';
    ctx.beginPath();
    ctx.moveTo(cx, e.y + e.height);
    ctx.lineTo(cx - 20, e.y);
    ctx.lineTo(cx + 20, e.y);
    ctx.closePath();
    ctx.fill();

    // Wings
    ctx.fillStyle = '#666';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy);
    ctx.lineTo(cx - 25, cy - 5);
    ctx.lineTo(cx - 5, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 8, cy);
    ctx.lineTo(cx + 25, cy - 5);
    ctx.lineTo(cx + 5, cy + 5);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#FF6600';
    ctx.beginPath();
    ctx.arc(cx, e.y + 10, 4, 0, Math.PI * 2);
    ctx.fill();

    // Exhaust
    ctx.fillStyle = Math.random() > 0.5 ? '#FF4400' : '#FFAA00';
    ctx.beginPath();
    ctx.arc(cx, e.y - 2, 2 + Math.random() * 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawEnemyTank(e) {
    const cx = e.x + e.width / 2;

    ctx.save();
    // Treads
    ctx.fillStyle = '#5A2222';
    ctx.fillRect(e.x, e.y + e.height - 8, e.width, 8);

    // Hull
    ctx.fillStyle = '#882222';
    ctx.fillRect(e.x + 5, e.y + 8, e.width - 10, e.height - 18);

    // Turret
    ctx.fillStyle = '#661111';
    ctx.beginPath();
    ctx.arc(cx, e.y + e.height / 2, 10, 0, Math.PI * 2);
    ctx.fill();

    // Gun barrel pointing down
    ctx.fillStyle = '#441111';
    ctx.fillRect(cx - 2, e.y + e.height / 2, 4, 18);

    ctx.restore();
}

// ============================================================
// BOSS (T-Rex)
// ============================================================
function drawBoss() {
    if (!boss) return;
    const b = boss;

    // Flash during death
    if (b.dying && Math.floor(b.deathTimer * 6) % 2 === 0) {
        ctx.globalAlpha = 0.5;
    }

    const bx = b.x;
    const by = b.y;

    ctx.save();

    // Damage color shift
    const hpRatio = b.hp / b.maxHp;
    const r = Math.floor(45 + (1 - hpRatio) * 100);
    const g = Math.floor(90 * hpRatio + 50 * (1 - hpRatio));
    const bl = Math.floor(30 * hpRatio + 20 * (1 - hpRatio));
    const bodyColor = `rgb(${r},${g},${bl})`;
    const darkColor = `rgb(${Math.floor(r * 0.7)},${Math.floor(g * 0.7)},${Math.floor(bl * 0.7)})`;

    // === LEGS ===
    ctx.fillStyle = darkColor;
    // Left leg
    ctx.fillRect(bx + 60, by + 550, 55, 350);
    // Right leg
    ctx.fillRect(bx + 180, by + 550, 55, 350);
    // Feet
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(bx + 40, by + 880);
    ctx.lineTo(bx + 120, by + 880);
    ctx.lineTo(bx + 120, by + 900);
    ctx.lineTo(bx + 30, by + 900);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx + 170, by + 880);
    ctx.lineTo(bx + 240, by + 880);
    ctx.lineTo(bx + 250, by + 900);
    ctx.lineTo(bx + 160, by + 900);
    ctx.closePath();
    ctx.fill();

    // Toes (claws)
    ctx.fillStyle = '#EEE';
    for (let fx of [bx + 40, bx + 65, bx + 90]) {
        ctx.beginPath();
        ctx.moveTo(fx, by + 900);
        ctx.lineTo(fx + 8, by + 900);
        ctx.lineTo(fx + 4, by + 895);
        ctx.closePath();
        ctx.fill();
    }
    for (let fx of [bx + 170, bx + 195, bx + 220]) {
        ctx.beginPath();
        ctx.moveTo(fx, by + 900);
        ctx.lineTo(fx + 8, by + 900);
        ctx.lineTo(fx + 4, by + 895);
        ctx.closePath();
        ctx.fill();
    }

    // === TAIL ===
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(bx + 250, by + 300);
    ctx.quadraticCurveTo(bx + 350, by + 200, bx + 370, by + 80);
    ctx.lineTo(bx + 355, by + 70);
    ctx.quadraticCurveTo(bx + 330, by + 200, bx + 230, by + 330);
    ctx.closePath();
    ctx.fill();

    // === BODY / TORSO ===
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(bx + 150, by + 400, 120, 200, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly lighter
    ctx.fillStyle = `rgb(${r + 30},${g + 30},${bl + 20})`;
    ctx.beginPath();
    ctx.ellipse(bx + 120, by + 420, 60, 140, 0, 0, Math.PI * 2);
    ctx.fill();

    // === ARMS (tiny) ===
    ctx.fillStyle = darkColor;
    // Left arm
    ctx.fillRect(bx + 50, by + 320, 15, 35);
    // Right arm
    ctx.fillRect(bx + 90, by + 310, 15, 35);
    // Tiny claws
    ctx.fillStyle = '#EEE';
    ctx.fillRect(bx + 50, by + 353, 4, 5);
    ctx.fillRect(bx + 58, by + 353, 4, 5);
    ctx.fillRect(bx + 90, by + 343, 4, 5);
    ctx.fillRect(bx + 98, by + 343, 4, 5);

    // === NECK ===
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(bx + 80, by + 250);
    ctx.quadraticCurveTo(bx + 50, by + 180, bx + 30, by + 120);
    ctx.lineTo(bx + 100, by + 100);
    ctx.quadraticCurveTo(bx + 120, by + 180, bx + 160, by + 250);
    ctx.closePath();
    ctx.fill();

    // === HEAD ===
    ctx.fillStyle = bodyColor;
    // Skull
    ctx.beginPath();
    ctx.ellipse(bx + 40, by + 100, 65, 45, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Upper jaw
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(bx - 25, by + 85);
    ctx.lineTo(bx - 30, by + 110);
    ctx.lineTo(bx + 50, by + 115);
    ctx.lineTo(bx + 50, by + 85);
    ctx.closePath();
    ctx.fill();

    // Lower jaw (animated)
    const jawOpen = Math.sin(gameTime * 4) * 5 + 5;
    ctx.fillStyle = darkColor;
    ctx.beginPath();
    ctx.moveTo(bx - 25, by + 115 + jawOpen);
    ctx.lineTo(bx - 28, by + 125 + jawOpen);
    ctx.lineTo(bx + 50, by + 125 + jawOpen);
    ctx.lineTo(bx + 50, by + 115);
    ctx.closePath();
    ctx.fill();

    // Teeth (upper)
    ctx.fillStyle = '#FFF';
    for (let i = 0; i < 6; i++) {
        const tx = bx - 20 + i * 12;
        ctx.beginPath();
        ctx.moveTo(tx, by + 110);
        ctx.lineTo(tx + 4, by + 120);
        ctx.lineTo(tx + 8, by + 110);
        ctx.closePath();
        ctx.fill();
    }
    // Teeth (lower)
    for (let i = 0; i < 5; i++) {
        const tx = bx - 15 + i * 13;
        ctx.beginPath();
        ctx.moveTo(tx, by + 115 + jawOpen);
        ctx.lineTo(tx + 4, by + 108 + jawOpen * 0.3);
        ctx.lineTo(tx + 8, by + 115 + jawOpen);
        ctx.closePath();
        ctx.fill();
    }

    // Eyes
    ctx.fillStyle = '#FF2200';
    ctx.shadowColor = '#FF0000';
    ctx.shadowBlur = boss.dying ? 20 : 8;
    ctx.beginPath();
    ctx.arc(bx + 20, by + 82, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 55, by + 80, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Pupils
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(bx + 18, by + 83, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 53, by + 81, 3, 0, Math.PI * 2);
    ctx.fill();

    // Scales texture
    ctx.fillStyle = darkColor;
    ctx.globalAlpha = 0.3;
    for (let i = 0; i < 15; i++) {
        const sx = bx + 80 + Math.sin(i * 1.7) * 80;
        const sy = by + 280 + i * 30;
        ctx.beginPath();
        ctx.arc(sx, sy, 5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Damage cracks
    if (hpRatio < 0.6) {
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        const crackCount = Math.floor((1 - hpRatio) * 8);
        for (let i = 0; i < crackCount; i++) {
            const cx2 = bx + 80 + Math.sin(i * 2.3) * 80;
            const cy2 = by + 300 + i * 50;
            ctx.beginPath();
            ctx.moveTo(cx2, cy2);
            ctx.lineTo(cx2 + 15, cy2 - 10);
            ctx.lineTo(cx2 + 25, cy2 + 5);
            ctx.stroke();
        }
    }

    ctx.restore();
    ctx.globalAlpha = 1;

    // Boss HP bar
    if (!b.dying) {
        ctx.fillStyle = '#333';
        ctx.fillRect(100, 15, 600, 20);
        ctx.fillStyle = '#FF2222';
        ctx.fillRect(100, 15, 600 * (b.hp / b.maxHp), 20);
        ctx.strokeStyle = '#FFF';
        ctx.lineWidth = 1;
        ctx.strokeRect(100, 15, 600, 20);
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('T-REX', W / 2, 30);
    }
}

// ============================================================
// BULLETS & PARTICLES
// ============================================================
function drawPlayerBullets() {
    for (const b of playerBullets) {
        ctx.save();
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function drawEnemyBullets() {
    for (const b of enemyBullets) {
        ctx.save();
        ctx.shadowColor = b.color;
        ctx.shadowBlur = b.isBoss ? 12 : 6;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        const r = b.isBoss ? 8 : 4;
        ctx.arc(b.x + b.width / 2, b.y + b.height / 2, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function drawParticles() {
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

// ============================================================
// UI
// ============================================================
function drawUI() {
    ctx.textAlign = 'left';

    // Helicopter hearts
    ctx.fillStyle = '#8CF';
    ctx.font = '12px sans-serif';
    ctx.fillText('HELICOPTER (수아)', 10, 22);
    for (let i = 0; i < helicopter.maxHp; i++) {
        drawHeart(14 + i * 25, 28, 18, i < helicopter.hp ? '#FF3333' : '#333');
    }

    // Tank hearts
    ctx.fillStyle = '#FC8';
    ctx.fillText('TANK (모건이)', 10, H - 42);
    for (let i = 0; i < tank.maxHp; i++) {
        drawHeart(14 + i * 25, H - 36, 18, i < tank.hp ? '#FF3333' : '#333');
    }

    // Score
    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCORE: ' + score, W / 2, (gameState === BOSS && boss && !boss.dying) ? 55 : 25);

    // Kill counter
    ctx.textAlign = 'right';
    if (gameState === BOSS) {
        ctx.fillStyle = Math.floor(gameTime * 4) % 2 === 0 ? '#FF0000' : '#FF6600';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText('BOSS!', W - 15, 25);
    } else {
        ctx.fillStyle = '#FFD700';
        ctx.font = '16px sans-serif';
        ctx.fillText('KILLS: ' + killCount + ' / 10', W - 15, 25);
    }
}

function drawHeart(x, y, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    const topY = y;
    ctx.moveTo(x, topY + size * 0.3);
    ctx.bezierCurveTo(x, topY, x - size / 2, topY, x - size / 2, topY + size * 0.3);
    ctx.bezierCurveTo(x - size / 2, topY + size * 0.6, x, topY + size * 0.8, x, topY + size);
    ctx.bezierCurveTo(x, topY + size * 0.8, x + size / 2, topY + size * 0.6, x + size / 2, topY + size * 0.3);
    ctx.bezierCurveTo(x + size / 2, topY, x, topY, x, topY + size * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

// ============================================================
// GAME OVER & WIN SCREENS
// ============================================================
function renderGameOver() {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#FF2222';
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', W / 2, H / 2 - 40);
    ctx.fillStyle = '#FFF';
    ctx.font = '24px sans-serif';
    ctx.fillText('SCORE: ' + score, W / 2, H / 2 + 20);
    if (Math.floor(gameTime * 2) % 2 === 0) {
        ctx.fillStyle = '#FFD700';
        ctx.font = '22px sans-serif';
        ctx.fillText('PRESS ENTER TO RETRY', W / 2, H / 2 + 80);
    }
    if (keys['Enter']) {
        initGame();
        gameState = PLAYING;
    }
}

function renderWin() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, W, H);

    // Confetti
    for (let i = 0; i < 30; i++) {
        ctx.fillStyle = ['#FF0','#F0F','#0FF','#0F0','#F00','#00F'][i % 6];
        const cx2 = (Math.sin(gameTime * 2 + i * 0.7) * 0.5 + 0.5) * W;
        const cy2 = ((gameTime * 80 + i * 40) % (H + 20)) - 10;
        ctx.fillRect(cx2, cy2, 6, 10);
    }

    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VICTORY!', W / 2, 280);

    // Character images
    ctx.save();
    ctx.beginPath();
    ctx.arc(300, 420, 55, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(suaImg, 250, 150, 750, 750, 245, 365, 110, 110);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(500, 420, 55, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(morganImg, 100, 60, 440, 440, 445, 365, 110, 110);
    ctx.restore();

    ctx.fillStyle = '#FFF';
    ctx.font = '26px sans-serif';
    ctx.fillText('SCORE: ' + score, W / 2, 520);

    if (Math.floor(gameTime * 2) % 2 === 0) {
        ctx.fillStyle = '#FFD700';
        ctx.font = '22px sans-serif';
        ctx.fillText('PRESS ENTER TO PLAY AGAIN', W / 2, 580);
    }
    if (keys['Enter']) {
        initGame();
        gameState = PLAYING;
    }
}

// ============================================================
// MAIN LOOP
// ============================================================
let lastTime = 0;
function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
