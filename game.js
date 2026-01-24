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
let energy = 200; // 初始能量
let stage = 1;    // 當前關卡 (Level)
let waveInStage = 1; // 當前關卡的第幾波 (1-5)
let isWaveRunning = true; // 是否正在生怪
let activePests = []; // 目前已解鎖的害蟲列表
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
    updatePestPool(); // 初始化怪獸池
    
    inputEl.addEventListener('input', handleInput);
    nextBtn.addEventListener('click', startNextStage);
    
    // TAB 偷看
    document.addEventListener('keydown', (e) => {
        if(e.key === "Tab") { e.preventDefault(); document.body.classList.add('peeking'); }
        if(e.key === "Escape") exitBuildMode();
    });
    document.addEventListener('keyup', (e) => {
        if(e.key === "Tab") document.body.classList.remove('peeking');
    });

    // 點擊空白處退出建造
    document.addEventListener('click', (e) => {
        if(!e.target.closest('.grid-cell') && !e.target.closest('.console-area')) {
            exitBuildMode();
        }
    });

    inputEl.focus();
    gameLoop();
}

// 更新當前關卡出現的害蟲 (前5隻 + 每關2隻)
function updatePestPool() {
    // Stage 1: index 0~4 (5隻)
    // Stage 2: index 0~6 (7隻)
    const count = 5 + (stage - 1) * 2;
    activePests = PEST_DB.slice(0, count);
}

// 進入下一關
function startNextStage() {
    stage++;
    waveInStage = 1;
    isWaveRunning = true;
    
    updatePestPool();
    
    // UI 更新
    stageEl.textContent = stage;
    waveEl.textContent = `${waveInStage}/5`;
    overlay.style.display = 'none';
    inputEl.focus();
    feedbackEl.textContent = `⚠️ STAGE ${stage} 開始！新物種加入！`;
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
                cell.addEventListener('click', (e) => enterBuildMode(r, c, cell, e));
            }
            gridLayer.appendChild(cell);
        }
    }
}

function isPath(r, c) {
    return PATH_COORDS.some(p => p.r === r && p.c === c);
}

// --- 建造系統 (修改為全名建造) ---

function enterBuildMode(r, c, cellEl, e) {
    e.stopPropagation();
    if(cellEl.classList.contains('tower-placed') || cellEl.classList.contains('path')) return;

    if(buildingCell) buildingCell.el.style.borderColor = "rgba(255,255,255,0.05)";
    buildingCell = { r, c, el: cellEl };
    
    cellEl.style.borderColor = "#f1c40f";
    document.body.classList.add('building-mode');
    
    inputEl.placeholder = "輸入完整學名 (如 Spodoptera frugiperda) 造塔";
    inputEl.value = "";
    inputEl.focus();
    feedbackEl.textContent = `鎖定座標 (${r},${c})，輸入「完整學名」建造專屬防禦塔 (消耗50能量)`;
    feedbackEl.style.color = "#f1c40f";
}

function exitBuildMode() {
    if(buildingCell) buildingCell.el.style.borderColor = "rgba(255,255,255,0.05)";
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

    // 塔的攻擊力隨關卡稍微提升，以免後期打不動
    let baseDmg = 2; // 基礎傷害
    if (data.type === 'tank') baseDmg = 5;
    if (data.type === 'fly') baseDmg = 1;
    
    const tower = {
        r: buildingCell.r,
        c: buildingCell.c,
        targetSpecies: data.species, // **關鍵：鎖定單一物種**
        name: data.name,
        range: 3.5,
        speed: 30, // 射速 (幀數)
        dmg: baseDmg + (stage * 0.5), 
        cooldown: 0,
        el: document.createElement('div')
    };

    tower.el.className = 'tower';
    tower.el.innerHTML = `
        <div style="font-size:1.5rem">🔫</div>
        <div class="tower-target-name">專殺:${data.name}</div>
    `;
    
    buildingCell.el.appendChild(tower.el);
    buildingCell.el.classList.add('tower-placed');
    towers.push(tower);
    
    feedbackEl.textContent = `[${data.name}] 專屬防禦塔佈署完成！`;
    exitBuildMode();
}

// --- 敵人邏輯 (數值大改) ---
class Enemy {
    constructor(data) {
        this.data = data;
        this.pathIndex = 0;
        this.progress = 0;
        
        // **速度調整**：固定為原本的 30%
        this.speed = data.speed * 0.3; 
        
        // **血量公式**：5 + (等級-1)*2
        this.maxHp = 5 + (stage - 1) * 2;
        this.hp = this.maxHp;

        this.isShielded = true;
        this.isDead = false;
        
        this.el = document.createElement('div');
        this.el.className = 'enemy shielded';
        
        // 血條結構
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
        // 內容重置時要保留血條，所以先暫存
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
        const cellW = 100 / GRID_COLS;
        const cellH = 100 / GRID_ROWS;
        
        const percentR = current.r + (next.r - current.r) * (this.progress/100);
        const percentC = current.c + (next.c - current.c) * (this.progress/100);
        
        this.el.style.top = `${percentR * cellH + (cellH/2)}%`;
        this.el.style.left = `${percentC * cellW + (cellW/2)}%`;
        
        this.x = percentC;
        this.y = percentR;
    }

    takeDamage(dmg) {
        if (this.isDead) return;
        
        this.hp -= dmg;
        // 更新血條 UI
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

// --- 塔防攻擊邏輯 (專屬鎖定) ---
function updateTowers() {
    towers.forEach(tower => {
        if (tower.cooldown > 0) {
            tower.cooldown--;
            return;
        }

        // 尋找目標
        let target = null;
        let minDist = Infinity;

        const tx = tower.c;
        const ty = tower.r;

        for (let enemy of enemies) {
            // **關鍵修改**：只攻擊指定物種 (種名符合)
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

    const fieldRect = battlefield.getBoundingClientRect();
    const cellW = fieldRect.width / GRID_COLS;
    const cellH = fieldRect.height / GRID_ROWS;

    const startX = (tower.c + 0.5) * cellW;
    const startY = (tower.r + 0.5) * cellH;
    
    let t = 0;
    const duration = 15; 
    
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
            target.takeDamage(tower.dmg);
        } else {
            requestAnimationFrame(move);
        }
    }
    requestAnimationFrame(move);
}

// --- 輸入處理 ---
function handleInput() {
    const rawVal = inputEl.value.trim(); // 區分大小寫可能對建造比較友善，這裡先轉小寫
    const val = rawVal.toLowerCase();

    // 1. 建造模式 (需要輸入 屬名 + 空白 + 種名)
    if (buildingCell) {
        // 比對全名 (Genus + " " + Species)
        // 使用 activePests (只允許蓋已解鎖的蟲的塔) 還是全部? 建議全部
        const foundData = PEST_DB.find(p => {
            const fullName = `${p.genus} ${p.species}`.toLowerCase();
            return fullName === val;
        });

        if (foundData) {
            buildTower(foundData);
            inputEl.value = "";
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
        feedbackEl.textContent = `屬名 ${genusHit.data.genus} 擊破！`;
        feedbackEl.style.color = "cyan";
        inputEl.value = "";
        hit = true;
    }

    // 擊殺 (種名)
    if (!hit) {
        const exposedEnemies = enemies.filter(e => !e.isShielded);
        const speciesHit = exposedEnemies.find(e => e.data.species.toLowerCase() === val);
        if (speciesHit) {
            // 玩家手動輸入種名，造成大量傷害 (例如 100)
            // 這樣高血量的王可能需要打兩次，或者直接秒殺，看你設定
            speciesHit.takeDamage(100); 
            feedbackEl.textContent = `命中 ${speciesHit.data.species}！`;
            feedbackEl.style.color = "red";
            inputEl.value = "";
        }
    }
}

// --- 遊戲迴圈 ---
function gameLoop() {
    frame++;

    // 生怪邏輯
    // 只有在 Wave 進行中且 該波還沒生完時才生
    // 假設每波生 5 + (wave*1) 隻怪
    if (isWaveRunning) {
        // 頻率：每 120 幀生一隻 (約2秒)
        if (frame % 120 === 0) {
            // 隨機從 activePests 挑一隻
            const data = activePests[Math.floor(Math.random() * activePests.length)];
            enemies.push(new Enemy(data));
        }

        // 每 1500 幀 (約25秒) 推進一波
        if (frame % 1500 === 0) {
            waveInStage++;
            waveEl.textContent = `${waveInStage}/5`;
            
            if (waveInStage > 5) {
                // 該關卡結束
                isWaveRunning = false;
                showNextStageButton();
            } else {
                feedbackEl.textContent = `WAVE ${waveInStage} 進攻中...`;
            }
        }
    }

    enemies.forEach(e => e.update());
    enemies = enemies.filter(e => !e.isDead);
    
    updateTowers();

    gameLoopId = requestAnimationFrame(gameLoop);
}

function showNextStageButton() {
    // 顯示過關選單
    document.getElementById('overlay-title').textContent = `STAGE ${stage} COMPLETE`;
    document.getElementById('overlay-desc').textContent = `休息一下。下一關將解鎖更多害蟲，敵人血量 +2。`;
    overlay.style.display = 'flex';
    nextBtn.textContent = `進入 STAGE ${stage + 1}`;
}

// 啟動
initGame();
