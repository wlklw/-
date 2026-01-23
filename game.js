// game.js

// --- 遊戲參數 ---
const GRID_ROWS = 5;
const GRID_COLS = 10;
const PATH_COORDS = [
    {r:1, c:0}, {r:1, c:1}, {r:1, c:2}, {r:1, c:3}, 
    {r:2, c:3}, {r:2, c:4}, {r:2, c:5}, {r:2, c:6},
    {r:3, c:6}, {r:3, c:7}, {r:3, c:8}, {r:3, c:9} 
]; 

// --- 遊戲狀態 ---
let enemies = [];
let towers = [];
let projectiles = [];
let frame = 0;
let score = 0;
let hp = 10;
let energy = 150; // 初始能量給多一點方便造塔
let wave = 1;
let gameLoopId;

// 建造模式狀態
let buildingCell = null; // 當前選中的格子 {r, c, el}

// --- DOM ---
const gridLayer = document.getElementById('grid-layer');
const enemyLayer = document.getElementById('enemy-layer');
const battlefield = document.getElementById('battlefield');
const inputEl = document.getElementById('sniper-input');
const feedbackEl = document.getElementById('feedback');
const hpEl = document.getElementById('player-hp');
const scoreEl = document.getElementById('score');
const energyEl = document.getElementById('energy');
const waveEl = document.getElementById('wave-num');

// --- 初始化 ---
function initGame() {
    createGrid();
    // 移除舊的卡牌生成邏輯，現在不需要卡牌列了
    document.getElementById('card-bar').innerHTML = `<div style="color:#aaa; font-size:0.8rem; padding:10px;">點擊網格 -> 輸入屬名(Genus) -> 消耗50能量造塔</div>`;

    inputEl.addEventListener('input', handleInput);
    
    // TAB 偷看
    document.addEventListener('keydown', (e) => {
        if(e.key === "Tab") { e.preventDefault(); document.body.classList.add('peeking'); }
        // 快捷鍵模擬 (測試用)
        if(e.key === "F1") { e.preventDefault(); inputEl.value = "Spodoptera"; handleInput(); }
        if(e.key === "F2") { e.preventDefault(); inputEl.value = "Anastatus"; handleInput(); }
    });
    document.addEventListener('keyup', (e) => {
        if(e.key === "Tab") document.body.classList.remove('peeking');
        if(e.key === "Escape") exitBuildMode(); // 按 ESC 退出建造模式
    });

    // 點擊空白處退出建造模式
    document.addEventListener('click', (e) => {
        if(!e.target.closest('.grid-cell') && !e.target.closest('.console-area')) {
            exitBuildMode();
        }
    });

    inputEl.focus();
    gameLoop();
}

// 建立網格
function createGrid() {
    gridLayer.style.display = 'grid';
    gridLayer.style.gridTemplateColumns = `repeat(${GRID_COLS}, 1fr)`;
    gridLayer.style.gridTemplateRows = `repeat(${GRID_ROWS}, 1fr)`;

    for(let r=0; r<GRID_ROWS; r++) {
        for(let c=0; c<GRID_COLS; c++) {
            const cell = document.createElement('div');
            cell.classList.add('grid-cell');
            
            if(isPath(r, c)) {
                cell.classList.add('path');
                cell.innerHTML = '·';
            } else {
                // 點擊格子進入建造模式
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
    
    // 如果這裡已經有塔，或者是路徑，就忽略
    if(cellEl.classList.contains('tower-placed') || cellEl.classList.contains('path')) return;

    // 清除之前的選取
    if(buildingCell) buildingCell.el.style.borderColor = "rgba(255,255,255,0.05)";

    buildingCell = { r, c, el: cellEl };
    
    // 視覺回饋
    cellEl.style.borderColor = "#f1c40f"; // 黃色高亮
    document.body.classList.add('building-mode');
    inputEl.placeholder = "建造模式：輸入屬名 (例如 Anastatus)";
    inputEl.value = "";
    inputEl.focus();
    feedbackEl.textContent = `已鎖定座標 (${r},${c})，請輸入學名造塔 (消耗50能量)`;
    feedbackEl.style.color = "#f1c40f";
}

function exitBuildMode() {
    if(buildingCell) {
        buildingCell.el.style.borderColor = "rgba(255,255,255,0.05)";
    }
    buildingCell = null;
    document.body.classList.remove('building-mode');
    inputEl.placeholder = "狙擊模式：等待目標...";
    inputEl.value = "";
    feedbackEl.textContent = "系統就緒 (狙擊模式)";
    feedbackEl.style.color = "#2ed573";
}

function buildTower(data) {
    if(energy < 50) {
        feedbackEl.textContent = "能量不足 (需要 50)！先擊殺敵人獲取能量。";
        return;
    }

    energy -= 50;
    energyEl.textContent = energy;

    // 根據 type 決定塔的素質
    let stats = getTowerStats(data.type);
    
    const tower = {
        r: buildingCell.r,
        c: buildingCell.c,
        name: data.genus, // 塔的名字
        icon: getIconByType(data.type),
        stats: stats,
        cooldown: 0,
        el: document.createElement('div')
    };

    tower.el.className = 'tower';
    tower.el.innerHTML = `
        ${tower.icon}
        <div class="tower-tooltip">
            ${data.name}<br>
            攻:${stats.dmg} 速:${stats.speed}
        </div>
    `;
    
    buildingCell.el.appendChild(tower.el);
    buildingCell.el.classList.add('tower-placed');
    
    towers.push(tower);
    
    feedbackEl.textContent = `${data.name} 防禦塔佈署完成！`;
    exitBuildMode();
}

// 塔的數值平衡 (由你決定)
function getTowerStats(type) {
    // speed: 攻擊冷卻幀數 (越小越快)
    // range: 格子距離
    // dmg: 傷害
    switch(type) {
        case 'fly': return { speed: 30, range: 4, dmg: 10, type: 'rapid' };     // 機槍
        case 'tank': return { speed: 90, range: 2, dmg: 40, type: 'cannon' };   // 加農砲
        case 'small': return { speed: 15, range: 1.5, dmg: 5, type: 'flame' };  // 噴火
        case 'friendly': return { speed: 60, range: 3, dmg: 5, type: 'slow' };  // 緩速塔
        default: return { speed: 60, range: 3, dmg: 20, type: 'normal' };
    }
}

function getIconByType(type) {
    if(type === 'friendly') return '🧚';
    if(type === 'tank') return '🛡️';
    if(type === 'fly') return '🔫';
    return '⚔️';
}

// --- 敵人邏輯 ---
class Enemy {
    constructor(data) {
        this.data = data;
        this.pathIndex = 0;
        this.progress = 0;
        
        // **動態難度**：基礎速度很慢，隨 wave 增加
        // 初始速度係數 0.3 (非常慢)，每波 +0.05
        let waveFactor = 0.3 + (wave * 0.05); 
        this.speed = data.speed * waveFactor; 
        
        this.hp = 100 + (wave * 10); // 血量隨波數增加
        this.maxHp = this.hp;

        this.isShielded = true;
        this.isDead = false;
        this.slowTimer = 0; // 緩速狀態計時
        
        this.el = document.createElement('div');
        this.el.className = 'enemy shielded';
        this.renderLabel();
        
        // 血條
        this.hpBar = document.createElement('div');
        this.hpBar.style.cssText = "width:100%; height:4px; background:red; margin-top:2px; display:none";
        this.el.appendChild(this.hpBar);

        enemyLayer.appendChild(this.el);
        this.updatePosition();
    }

    renderLabel() {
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
            
            // 重新加回血條 (因為 innerHTML 重置了)
            this.el.appendChild(this.hpBar);
            this.hpBar.style.display = 'block';
        }
    }

    update() {
        // 緩速邏輯
        let currentSpeed = this.speed;
        if (this.slowTimer > 0) {
            currentSpeed *= 0.5;
            this.slowTimer--;
            this.el.style.filter = "grayscale(100%) brightness(150%)"; // 緩速變白
        } else {
            this.el.style.filter = "none";
        }

        this.progress += currentSpeed;
        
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
        const cellW = 100 / GRID_COLS;
        const cellH = 100 / GRID_ROWS;
        
        // 取得絕對座標 (用於子彈追蹤)
        const percentR = current.r + (next.r - current.r) * (this.progress/100);
        const percentC = current.c + (next.c - current.c) * (this.progress/100);
        
        this.el.style.top = `${percentR * cellH + (cellH/2)}%`;
        this.el.style.left = `${percentC * cellW + (cellW/2)}%`;
        
        // 儲存實際座標供塔追蹤 (0~100 的浮點數)
        this.x = percentC;
        this.y = percentR;
    }

    takeDamage(dmg, type) {
        if (this.isDead) return;
        
        // 護盾狀態下，塔的傷害大幅降低 (強制玩家拼字破盾)
        if (this.isShielded) dmg *= 0.1; 

        this.hp -= dmg;
        this.hpBar.style.width = `${(this.hp / this.maxHp) * 100}%`;
        
        // 特殊效果
        if(type === 'slow') this.slowTimer = 60; // 緩速 1 秒

        if (this.hp <= 0) this.die();
    }

    breakShield() {
        this.isShielded = false;
        this.renderLabel();
        // 破盾獎勵
        energy += 10;
        energyEl.textContent = energy;
    }

    die() {
        this.isDead = true;
        this.el.remove();
        score += 100;
        energy += 30;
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

        // 尋找最近敵人
        let target = null;
        let minDist = Infinity;

        // 塔的座標
        const tx = tower.c;
        const ty = tower.r;

        for (let enemy of enemies) {
            // 計算距離 (歐幾里得距離)
            const dx = enemy.x - tx;
            const dy = enemy.y - ty;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (dist <= tower.stats.range && dist < minDist) {
                minDist = dist;
                target = enemy;
            }
        }

        if (target) {
            shootProjectile(tower, target);
            tower.cooldown = tower.stats.speed;
        }
    });
}

function shootProjectile(tower, target) {
    const p = document.createElement('div');
    p.className = 'projectile';
    battlefield.appendChild(p);

    // 取得像素座標
    const fieldRect = battlefield.getBoundingClientRect();
    const cellW = fieldRect.width / GRID_COLS;
    const cellH = fieldRect.height / GRID_ROWS;

    const startX = (tower.c + 0.5) * cellW;
    const startY = (tower.r + 0.5) * cellH;
    
    // 子彈動畫
    let t = 0;
    const duration = 20; // 飛行時間 (幀)
    
    function move() {
        if (!target || target.isDead) {
            p.remove();
            return;
        }

        t++;
        const endX = (target.x + 0.5) * cellW;
        const endY = (target.y + 0.5) * cellH;

        const currX = startX + (endX - startX) * (t / duration);
        const currY = startY + (endY - startY) * (t / duration);

        p.style.left = `${currX}px`;
        p.style.top = `${currY}px`;

        if (t >= duration) {
            p.remove();
            target.takeDamage(tower.stats.dmg, tower.stats.type);
        } else {
            requestAnimationFrame(move);
        }
    }
    requestAnimationFrame(move);
}

// --- 輸入處理 (整合狙擊與建造) ---
function handleInput() {
    const val = inputEl.value.trim().toLowerCase();

    // 1. 建造模式
    if (buildingCell) {
        // 在資料庫尋找是否有這個屬名
        const foundData = PEST_DB.find(p => p.genus.toLowerCase() === val);
        if (foundData) {
            buildTower(foundData);
        }
        return;
    }

    // 2. 狙擊模式
    let hit = false;
    
    // 破盾 (屬名)
    const shieldedEnemies = enemies.filter(e => e.isShielded);
    const genusHit = shieldedEnemies.find(e => e.data.genus.toLowerCase() === val);
    
    if (genusHit) {
        enemies.forEach(e => {
            if(e.isShielded && e.data.genus.toLowerCase() === val) {
                e.breakShield();
            }
        });
        feedbackEl.textContent = `屬名 ${val} 擊破！`;
        feedbackEl.style.color = "cyan";
        inputEl.value = "";
        hit = true;
    }

    // 擊殺 (種名)
    if (!hit) {
        const exposedEnemies = enemies.filter(e => !e.isShielded);
        const speciesHit = exposedEnemies.find(e => e.data.species.toLowerCase() === val);
        if (speciesHit) {
            speciesHit.takeDamage(9999); // 狙擊直接秒殺
            feedbackEl.textContent = `目標 ${val} 狙殺成功！`;
            feedbackEl.style.color = "red";
            inputEl.value = "";
        }
    }
}

// --- 遊戲迴圈 ---
function gameLoop() {
    frame++;

    // 生成敵人 (隨波數加快生成頻率)
    // Wave 1: 200幀一隻, Wave 5: 100幀一隻
    const spawnRate = Math.max(50, 200 - (wave * 20));
    
    if(frame % spawnRate === 0) {
        const data = PEST_DB[Math.floor(Math.random() * PEST_DB.length)];
        enemies.push(new Enemy(data));
    }

    // 波數進展 (每 1000 幀一波)
    if(frame % 1000 === 0) {
        wave++;
        waveEl.textContent = wave;
        feedbackEl.textContent = `⚠️ WAVE ${wave} STARTED! 敵人加速!`;
    }

    enemies.forEach(e => e.update());
    enemies = enemies.filter(e => !e.isDead);
    
    updateTowers(); // 塔攻擊

    gameLoopId = requestAnimationFrame(gameLoop);
}

// 啟動
initGame();
