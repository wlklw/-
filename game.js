// game.js - 自動縮放修復版

// --- 遊戲參數 ---
const GRID_ROWS = 9;
const GRID_COLS = 15;
const CELL_SIZE = 60; 

const PATH_COORDS = [
    {r:1, c:0}, {r:1, c:1}, {r:1, c:2},
    {r:2, c:2}, {r:3, c:2},
    {r:3, c:3}, {r:3, c:4}, {r:3, c:5}, {r:3, c:6},
    {r:4, c:6}, {r:5, c:6},
    {r:5, c:5}, {r:5, c:4}, {r:5, c:3},
    {r:6, c:3}, {r:7, c:3},
    {r:7, c:4}, {r:7, c:5}, {r:7, c:6}, {r:7, c:7}, {r:7, c:8},
    {r:6, c:8}, {r:5, c:8},
    {r:5, c:9}, {r:5, c:10}, {r:5, c:11},
    {r:4, c:11}, {r:3, c:11},
    {r:3, c:12}, {r:3, c:13}, {r:3, c:14} 
]; 

// --- 遊戲狀態 ---
let enemies = [];
let towers = [];
let frame = 0;
let score = 0;
let hp = 10;
let energy = 200; 
let stage = 1;
let waveInStage = 1; 
let isWaveRunning = true;
let isGameStarted = false;
let activePests = [];
let gameLoopId;
let buildingCell = null; 

// --- DOM ---
const gridLayer = document.getElementById('grid-layer');
const enemyLayer = document.getElementById('enemy-layer');
const battlefield = document.getElementById('battlefield');
const gameContainer = document.querySelector('.game-container'); // 抓取容器以計算縮放
const inputEl = document.getElementById('sniper-input');
const feedbackEl = document.getElementById('feedback');
const hpEl = document.getElementById('player-hp');
const scoreEl = document.getElementById('score');
const energyEl = document.getElementById('energy');
const stageEl = document.getElementById('stage-num');
const waveEl = document.getElementById('wave-num');
const overlay = document.getElementById('game-overlay');
const nextBtn = document.getElementById('next-stage-btn');
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-game-btn');

// --- 初始化 ---
function initGame() {
    createGrid();
    updatePestPool();
    resizeGame(); // 初始縮放
    
    // 監聽視窗變動，自動調整大小
    window.addEventListener('resize', resizeGame);
    
    inputEl.addEventListener('input', handleInput);
    nextBtn.addEventListener('click', startNextStage);
    startBtn.addEventListener('click', startGame);
    
    document.addEventListener('keydown', (e) => {
        if(e.key === "Tab") { e.preventDefault(); document.body.classList.add('peeking'); }
        if(e.key === "Escape") exitBuildMode();
    });
    document.addEventListener('keyup', (e) => {
        if(e.key === "Tab") document.body.classList.remove('peeking');
    });

    document.addEventListener('click', (e) => {
        if(!e.target.closest('.grid-cell') && !e.target.closest('.console-area')) {
            exitBuildMode();
        }
    });
}

// *** 關鍵新增：自動縮放函式 ***
function resizeGame() {
    // 取得容器目前的可用空間
    const containerWidth = gameContainer.clientWidth;
    const containerHeight = gameContainer.clientHeight;
    
    // 地圖的實際像素大小
    const mapWidth = GRID_COLS * CELL_SIZE;
    const mapHeight = GRID_ROWS * CELL_SIZE;
    
    // 預留一些邊距 (padding)
    const padding = 40;
    
    // 計算縮放比例 (取寬或高中較小的那個比例)
    const scaleX = (containerWidth - padding) / mapWidth;
    const scaleY = (containerHeight - padding) / mapHeight;
    const scale = Math.min(scaleX, scaleY, 1); // 1表示不放大，只縮小
    
    // 套用縮放
    battlefield.style.transform = `scale(${scale})`;
}

function startGame() {
    startScreen.style.display = 'none';
    isGameStarted = true;
    inputEl.focus();
    feedbackEl.textContent = "系統連線成功。";
    gameLoop();
}

function updatePestPool() {
    const count = 5 + (stage - 1) * 2;
    activePests = PEST_DB.slice(0, count);
}

function startNextStage() {
    stage++;
    waveInStage = 1;
    isWaveRunning = true;
    updatePestPool();
    stageEl.textContent = stage;
    waveEl.textContent = `${waveInStage}/5`;
    overlay.style.display = 'none';
    inputEl.focus();
    feedbackEl.textContent = `⚠️ STAGE ${stage} START!`;
    feedbackEl.style.color = "var(--terminal-green)";
}

function createGrid() {
    gridLayer.style.display = 'grid';
    gridLayer.style.gridTemplateColumns = `repeat(${GRID_COLS}, ${CELL_SIZE}px)`;
    gridLayer.style.gridTemplateRows = `repeat(${GRID_ROWS}, ${CELL_SIZE}px)`;
    gridLayer.style.width = `${GRID_COLS * CELL_SIZE}px`;
    gridLayer.style.height = `${GRID_ROWS * CELL_SIZE}px`;
    gridLayer.innerHTML = ''; 
    for(let r=0; r<GRID_ROWS; r++) {
        for(let c=0; c<GRID_COLS; c++) {
            const cell = document.createElement('div');
            cell.classList.add('grid-cell');
            if(isPath(r, c)) cell.classList.add('path');
            else cell.addEventListener('click', (e) => enterBuildMode(r, c, cell, e));
            gridLayer.appendChild(cell);
        }
    }
}

function isPath(r, c) { return PATH_COORDS.some(p => p.r === r && p.c === c); }

// --- 建造系統 ---
function enterBuildMode(r, c, cellEl, e) {
    e.stopPropagation();
    if (!isGameStarted) return;
    if(cellEl.classList.contains('tower-placed') || cellEl.classList.contains('path')) return;

    if(buildingCell) buildingCell.el.classList.remove('build-target');
    buildingCell = { r, c, el: cellEl };
    cellEl.classList.add('build-target');
    document.body.classList.add('building-mode');
    
    inputEl.placeholder = "輸入 [種小名] (如 frugiperda) 造塔";
    inputEl.value = "";
    inputEl.focus();
    feedbackEl.textContent = `鎖定 (${r},${c})，輸入「種名」建造專屬塔 (耗能50)`;
    feedbackEl.style.color = "var(--tower-yellow)";
}

function exitBuildMode() {
    if(buildingCell) buildingCell.el.classList.remove('build-target');
    buildingCell = null;
    document.body.classList.remove('building-mode');
    inputEl.placeholder = "輸入 [屬名] 凍結 或 [種名] 擊殺...";
    inputEl.value = "";
    feedbackEl.textContent = "系統就緒";
    feedbackEl.style.color = "var(--terminal-green)";
}

function buildTower(data) {
    if(energy < 50) {
        feedbackEl.textContent = "能量不足 (需50)!";
        return;
    }
    energy -= 50;
    energyEl.textContent = energy;

    let baseDmg = 2;
    if (data.type === 'tank') baseDmg = 5;
    if (data.type === 'fly') baseDmg = 1;
    
    let towerIcon = '🔫';
    let towerClass = 'tower'; 
    switch(data.type) {
        case 'fly': towerIcon = '📡'; towerClass += ' aa-tower'; break;
        case 'tank': towerIcon = '💣'; towerClass += ' heavy-tower'; break;
        case 'ground': towerIcon = '🪤'; towerClass += ' trap-tower'; break;
        case 'small': towerIcon = '🔥'; towerClass += ' spray-tower'; break;
        case 'friendly': towerIcon = '🔮'; towerClass += ' magic-tower'; break;
    }

    const tower = {
        r: buildingCell.r,
        c: buildingCell.c,
        targetSpecies: data.species,
        name: data.name,
        range: 3.5, 
        speed: 30, 
        dmg: baseDmg + (stage * 0.5), 
        cooldown: 0,
        el: document.createElement('div')
    };

    tower.el.className = towerClass;
    tower.el.innerHTML = `
        <div class="tower-icon">${towerIcon}</div>
        <div class="tower-target-name">${data.species}</div>
    `;
    const rangePx = tower.range * CELL_SIZE * 2;
    tower.el.style.setProperty('--range-px', `${rangePx}px`);
    
    buildingCell.el.appendChild(tower.el);
    buildingCell.el.classList.add('tower-placed');
    towers.push(tower);
    feedbackEl.textContent = `[${data.name}] 塔佈署完成！`;
    exitBuildMode();
}

// --- 敵人邏輯 ---
class Enemy {
    constructor(data) {
        this.data = data;
        this.pathIndex = 0;
        this.progress = 0;
        this.speed = data.speed * 0.3; 
        this.maxHp = 5 + (stage - 1) * 2;
        this.hp = this.maxHp;
        this.isDead = false;
        this.freezeTimer = 0;
        
        this.el = document.createElement('div');
        this.el.className = 'enemy';
        this.render();
        enemyLayer.appendChild(this.el);
        this.updatePosition();
    }

    render() {
        this.el.innerHTML = `
            <div class="enemy-label-box">
                <div class="cn-name">${this.data.name}</div>
                <div class="genus-tag hidden-text">${this.data.genus}</div>
                <div class="species-tag hidden-text">${this.data.species}</div>
            </div>
            <div class="hp-bar"><div class="hp-fill" style="width:100%"></div></div>
        `;
    }

    updateHpUI() {
        const fill = this.el.querySelector('.hp-fill');
        if(fill) {
            const pct = Math.max(0, (this.hp / this.maxHp) * 100);
            fill.style.width = `${pct}%`;
        }
    }

    update() {
        if (this.freezeTimer > 0) {
            this.freezeTimer--;
            this.el.classList.add('frozen');
            return;
        } else {
            this.el.classList.remove('frozen');
        }

        this.progress += this.speed;
        if(this.progress >= 100) {
            this.progress = 0;
            this.pathIndex++;
            if(this.pathIndex >= PATH_COORDS.length) {
                this.reachBase();
                return;
            }
        }
        this.updatePosition();
    }

    updatePosition() {
        const current = PATH_COORDS[this.pathIndex];
        const next = PATH_COORDS[this.pathIndex + 1] || current;
        
        const startX = current.c * CELL_SIZE + CELL_SIZE/2;
        const startY = current.r * CELL_SIZE + CELL_SIZE/2;
        const endX = next.c * CELL_SIZE + CELL_SIZE/2;
        const endY = next.r * CELL_SIZE + CELL_SIZE/2;
        
        const currX = startX + (endX - startX) * (this.progress/100);
        const currY = startY + (endY - startY) * (this.progress/100);
        
        this.el.style.left = `${currX}px`;
        this.el.style.top = `${currY}px`;
        
        this.x = currX / CELL_SIZE - 0.5;
        this.y = currY / CELL_SIZE - 0.5;
    }

    takeDamage(dmg) {
        if (this.isDead) return;
        this.hp -= dmg;
        this.updateHpUI();
        if (this.hp <= 0) this.die();
    }

    freeze(frames) {
        this.freezeTimer = frames;
        this.el.classList.add('frozen');
        energy += 5;
        energyEl.textContent = energy;
    }

    die() {
        this.isDead = true;
        this.el.remove();
        score += 100;
        energy += 20;
        scoreEl.textContent = score;
        energyEl.textContent = energy;
    }

    reachBase() {
        this.isDead = true;
        this.el.remove();
        hp--;
        hpEl.textContent = hp;
        document.body.style.backgroundColor = "#500";
        setTimeout(()=> document.body.style.backgroundColor = "var(--bg-color)", 100);
        if(hp <= 0) alert("GAME OVER! 請重新整理再來一次。");
    }
}

// --- 攻擊邏輯 ---
function updateTowers() {
    towers.forEach(tower => {
        if (tower.cooldown > 0) {
            tower.cooldown--;
            return;
        }
        let target = null;
        let minDist = Infinity;
        const tx = tower.c;
        const ty = tower.r;
        for (let enemy of enemies) {
            if (enemy.data.species !== tower.targetSpecies) continue;
            const dx = enemy.x - tx;
            const dy = enemy.y - ty;
            const dist = Math.sqrt(dx*dx + dy*dy);
            if (dist <= tower.range && dist < minDist) {
                minDist = dist;
                target = enemy;
            }
        }
        if (target) {
            shootProjectile(tower, target);
            tower.cooldown = tower.speed;
        }
    });
}

function shootProjectile(tower, target) {
    const p = document.createElement('div');
    p.className = 'projectile';
    if (tower.el.classList.contains('heavy-tower')) p.style.backgroundColor = 'red';
    else if (tower.el.classList.contains('aa-tower')) p.style.backgroundColor = 'yellow';
    else p.style.backgroundColor = 'white';
    battlefield.appendChild(p);
    const startX = (tower.c + 0.5) * CELL_SIZE;
    const startY = (tower.r + 0.5) * CELL_SIZE;
    let t = 0; const duration = 12; 
    function move() {
        if (!target || target.isDead) { p.remove(); return; }
        t++;
        const endX = (target.x + 0.5) * CELL_SIZE;
        const endY = (target.y + 0.5) * CELL_SIZE;
        const currX = startX + (endX - startX) * (t / duration);
        const currY = startY + (endY - startY) * (t / duration);
        p.style.left = `${currX}px`; p.style.top = `${currY}px`;
        if (t >= duration) { p.remove(); target.takeDamage(tower.dmg); } else { requestAnimationFrame(move); }
    }
    requestAnimationFrame(move);
}

// --- 輸入處理 ---
function handleInput() {
    if (!isGameStarted) return;
    const rawVal = inputEl.value.trim();
    const val = rawVal.toLowerCase();

    if (buildingCell) {
        // 建造模式：檢查種名 (species) 或 全名
        const foundData = PEST_DB.find(p => p.species.toLowerCase() === val || `${p.genus} ${p.species}`.toLowerCase() === val);
        if (foundData) {
            buildTower(foundData);
            inputEl.value = "";
        }
        return;
    }

    let actionTaken = false;
    // 屬名控場
    const genusMatches = enemies.filter(e => e.data.genus.toLowerCase() === val);
    if (genusMatches.length > 0) {
        genusMatches.forEach(e => e.freeze(180));
        feedbackEl.textContent = `廣域壓制：${genusMatches.length} 個目標凍結！`;
        feedbackEl.style.color = "var(--shield-blue)";
        actionTaken = true;
    }
    // 種名擊殺
    const speciesMatches = enemies.filter(e => e.data.species.toLowerCase() === val);
    if (speciesMatches.length > 0) {
        speciesMatches.forEach(e => e.takeDamage(999));
        feedbackEl.textContent = `目標 ${val} 已確認擊殺！`;
        feedbackEl.style.color = "var(--core-red)";
        actionTaken = true;
    }

    if (actionTaken) inputEl.value = "";
}

// --- Loop ---
function gameLoop() {
    if (!isGameStarted) return;
    frame++;
    if (isWaveRunning) {
        if (frame % 150 === 0) {
            const data = activePests[Math.floor(Math.random() * activePests.length)];
            enemies.push(new Enemy(data));
        }
        if (frame % 1500 === 0) {
            waveInStage++;
            waveEl.textContent = `${waveInStage}/5`;
            if (waveInStage > 5) {
                isWaveRunning = false;
                showNextStageButton();
            } else {
                feedbackEl.textContent = `WAVE ${waveInStage} INCOMING...`;
            }
        }
    }
    enemies.forEach(e => e.update());
    enemies = enemies.filter(e => !e.isDead);
    updateTowers();
    gameLoopId = requestAnimationFrame(gameLoop);
}

function showNextStageButton() {
    document.getElementById('overlay-title').textContent = `STAGE ${stage} COMPLETE`;
    document.getElementById('overlay-desc').textContent = `新物種解鎖！敵人血量增加！`;
    overlay.style.display = 'flex';
    nextBtn.textContent = `進入 STAGE ${stage + 1}`;
}

initGame();
