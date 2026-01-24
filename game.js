// game.js

// --- 遊戲參數 (地圖擴大) ---
const GRID_ROWS = 9;  // 變大
const GRID_COLS = 15; // 變大
const CELL_SIZE = 60; // 配合 CSS 固定大小

// 重新設計的長路徑 (S型)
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
let projectiles = [];
let frame = 0;
let score = 0;
let hp = 10;
let energy = 200; 
let stage = 1;
let waveInStage = 1; 
let isWaveRunning = true;
let activePests = [];
let gameLoopId;

// 建造模式狀態
let buildingCell = null; 

// --- DOM ---
const gridLayer = document.getElementById('grid-layer');
const enemyLayer = document.getElementById('enemy-layer');
const battlefield = document.getElementById('battlefield');
const inputEl = document.getElementById('sniper-input');
const feedbackEl = document.getElementById('feedback');
const hpEl = document.getElementById('player-hp');
const scoreEl = document.getElementById('score');
const energyEl = document.getElementById('energy');
const stageEl = document.getElementById('stage-num');
const waveEl = document.getElementById('wave-num');
const overlay = document.getElementById('game-overlay');
const nextBtn = document.getElementById('next-stage-btn');

// --- 初始化 ---
function initGame() {
    createGrid();
    updatePestPool();
    
    inputEl.addEventListener('input', handleInput);
    nextBtn.addEventListener('click', startNextStage);
    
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

    inputEl.focus();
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
    feedbackEl.textContent = `⚠️ STAGE ${stage} 開始！新物種加入！`;
}

// 建立網格 (動態計算大小)
function createGrid() {
    gridLayer.style.display = 'grid';
    gridLayer.style.gridTemplateColumns = `repeat(${GRID_COLS}, ${CELL_SIZE}px)`;
    gridLayer.style.gridTemplateRows = `repeat(${GRID_ROWS}, ${CELL_SIZE}px)`;
    
    // 設定 gridLayer 的總寬高，讓它在 battlefield 中居中
    gridLayer.style.width = `${GRID_COLS * CELL_SIZE}px`;
    gridLayer.style.height = `${GRID_ROWS * CELL_SIZE}px`;

    for(let r=0; r<GRID_ROWS; r++) {
        for(let c=0; c<GRID_COLS; c++) {
            const cell = document.createElement('div');
            cell.classList.add('grid-cell');
            
            if(isPath(r, c)) {
                cell.classList.add('path');
                cell.innerHTML = '·';
            } else {
                cell.addEventListener('click', (e) => enterBuildMode(r, c, cell, e));
            }
            gridLayer.appendChild(cell);
        }
    }
}

function isPath(r, c) {
    return PATH_COORDS.some(p => p.r === r && p.c === c);
}

// --- 建造系統 ---

function enterBuildMode(r, c, cellEl, e) {
    e.stopPropagation();
    if(cellEl.classList.contains('tower-placed') || cellEl.classList.contains('path')) return;

    if(buildingCell) buildingCell.el.classList.remove('build-target');
    buildingCell = { r, c, el: cellEl };
    
    cellEl.classList.add('build-target');
    document.body.classList.add('building-mode');
    
    inputEl.placeholder = "輸入完整學名 (如 Spodoptera frugiperda) 造塔";
    inputEl.value = "";
    inputEl.focus();
    feedbackEl.textContent = `鎖定座標 (${r},${c})，輸入「完整學名」建造專屬防禦塔 (消耗50能量)`;
    feedbackEl.style.color = "#f1c40f";
}

function exitBuildMode() {
    if(buildingCell) buildingCell.el.classList.remove('build-target');
    buildingCell = null;
    document.body.classList.remove('building-mode');
    inputEl.placeholder = "輸入 [屬名] 破盾 或 [種名] 擊殺...";
    inputEl.value = "";
    feedbackEl.textContent = "系統就緒";
    feedbackEl.style.color = "#2ed573";
}

function buildTower(data) {
    if(energy < 50) {
        feedbackEl.textContent = "能量不足 (需要 50)！";
        return;
    }

    energy -= 50;
    energyEl.textContent = energy;

    let baseDmg = 2;
    if (data.type === 'tank') baseDmg = 5;
    if (data.type === 'fly') baseDmg = 1;
    
    // --- 塔的美術邏輯 ---
    let towerIcon = '🔫';
    let towerClass = 'normal-tower';
    switch(data.type) {
        case 'fly': towerIcon = '🦟⚡'; towerClass = 'aa-tower'; break; // 對空電網
        case 'tank': towerIcon = '💣'; towerClass = 'heavy-tower'; break; // 重砲
        case 'ground': towerIcon = '🪤'; towerClass = 'trap-tower'; break; // 陷阱
        case 'small': towerIcon = '💨'; towerClass = 'spray-tower'; break; // 噴霧
        case 'friendly': towerIcon = '🔮'; towerClass = 'magic-tower'; break; // 特殊
    }

    const tower = {
        r: buildingCell.r,
        c: buildingCell.c,
        targetSpecies: data.species,
        name: data.name,
        range: 3.5, // 格子距離
        speed: 30, 
        dmg: baseDmg + (stage * 0.5), 
        cooldown: 0,
        el: document.createElement('div')
    };

    tower.el.className = `tower ${towerClass}`;
    tower.el.innerHTML = `
        <div class="tower-icon">${towerIcon}</div>
        <div class="tower-base"></div>
        <div class="tower-target-name">TARGET: ${data.species}</div>
    `;
    
    // 設定 CSS 變數給 hover 範圍圓圈使用 (像素值)
    tower.el.style.setProperty('--range-px', `${tower.range * CELL_SIZE * 2}px`);
    
    buildingCell.el.appendChild(tower.el);
    buildingCell.el.classList.add('tower-placed');
    towers.push(tower);
    
    feedbackEl.textContent = `[${data.name}] 專屬防禦塔佈署完成！`;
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
        this.isShielded = true;
        this.isDead = false;
        
        this.el = document.createElement('div');
        this.el.className = 'enemy shielded';
        
        this.hpBarContainer = document.createElement('div');
        this.hpBarContainer.className = 'hp-bar-container';
        this.hpBarFill = document.createElement('div');
        this.hpBarFill.className = 'hp-bar-fill';
        this.hpText = document.createElement('div');
        this.hpText.className = 'hp-text';
        this.updateHpText();
        
        this.hpBarContainer.appendChild(this.hpBarFill);
        this.hpBarContainer.appendChild(this.hpText);
        
        this.renderLabel();
        this.el.appendChild(this.hpBarContainer);

        enemyLayer.appendChild(this.el);
        this.updatePosition();
    }

    updateHpText() {
        this.hpText.textContent = `${Math.ceil(this.hp)}/${this.maxHp}`;
    }

    renderLabel() {
        const hpBar = this.hpBarContainer;
        if (this.isShielded) {
            this.el.innerHTML = `
                <div class="enemy-label">
                    <div style="font-size:1.1rem; color:#fff; font-weight:bold; padding:5px;">${this.data.屬名}</div>
                    <div class="hidden-text" style="font-size:1.2rem; color:var(--shield-blue);">${this.data.genus}</div>
                </div>
                <div style="font-size:2rem">🛡️</div>
            `;
        } else {
            this.el.innerHTML = `
                <div class="enemy-label">
                    <div style="font-size:0.8rem; color:#aaa">${this.data.hint}</div>
                    <div class="hidden-text" style="font-size:1.2rem; color:var(--core-red)">${this.data.species}</div>
                </div>
                <div style="font-size:2rem">💀</div>
            `;
            this.el.classList.remove('shielded');
            this.el.classList.add('exposed');
        }
        this.el.appendChild(hpBar);
    }

    update() {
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
        
        // 使用固定 CELL_SIZE 計算像素位置
        const startX = current.c * CELL_SIZE + CELL_SIZE/2;
        const startY = current.r * CELL_SIZE + CELL_SIZE/2;
        const endX = next.c * CELL_SIZE + CELL_SIZE/2;
        const endY = next.r * CELL_SIZE + CELL_SIZE/2;
        
        const currX = startX + (endX - startX) * (this.progress/100);
        const currY = startY + (endY - startY) * (this.progress/100);
        
        this.el.style.left = `${currX}px`;
        this.el.style.top = `${currY}px`;
        
        // 儲存網格座標供塔追蹤 (浮點數)
        this.x = currX / CELL_SIZE - 0.5;
        this.y = currY / CELL_SIZE - 0.5;
    }

    takeDamage(dmg) {
        if (this.isDead) return;
        this.hp -= dmg;
        const pct = Math.max(0, (this.hp / this.maxHp) * 100);
        this.hpBarFill.style.width = `${pct}%`;
        this.updateHpText();
        if (this.hp <= 0) this.die();
    }

    breakShield() {
        this.isShielded = false;
        this.renderLabel();
        energy += 10;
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
        if(hp <= 0) alert("GAME OVER!");
    }
}

// --- 塔防攻擊邏輯 ---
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
    battlefield.appendChild(p);

    const startX = (tower.c + 0.5) * CELL_SIZE;
    const startY = (tower.r + 0.5) * CELL_SIZE;
    
    let t = 0;
    const duration = 15; 
    
    function move() {
        if (!target || target.isDead) {
            p.remove();
            return;
        }
        t++;
        const endX = (target.x + 0.5) * CELL_SIZE;
        const endY = (target.y + 0.5) * CELL_SIZE;
        const currX = startX + (endX - startX) * (t / duration);
        const currY = startY + (endY - startY) * (t / duration);
        p.style.left = `${currX}px`;
        p.style.top = `${currY}px`;

        if (t >= duration) {
            p.remove();
            target.takeDamage(tower.dmg);
        } else {
            requestAnimationFrame(move);
        }
    }
    requestAnimationFrame(
