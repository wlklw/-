// game.js

// --- 遊戲設定 ---
const GRID_ROWS = 5;
const GRID_COLS = 10;
const CELL_SIZE = 80; // 配合 CSS 調整
const PATH_COORDS = [
    {r:1, c:0}, {r:1, c:1}, {r:1, c:2}, {r:1, c:3}, 
    {r:2, c:3}, {r:2, c:4}, {r:2, c:5}, {r:2, c:6},
    {r:3, c:6}, {r:3, c:7}, {r:3, c:8}, {r:3, c:9} 
]; // 簡單路徑：左 -> 下 -> 右...

// --- 遊戲狀態 ---
let enemies = [];
let towers = [];
let frame = 0;
let score = 0;
let hp = 10;
let energy = 100;
let wave = 1;
let gameLoopId;
let selectedTowerType = null;

// --- DOM 元素 ---
const gridLayer = document.getElementById('grid-layer');
const enemyLayer = document.getElementById('enemy-layer');
const inputEl = document.getElementById('sniper-input');
const feedbackEl = document.getElementById('feedback');
const hpEl = document.getElementById('player-hp');
const scoreEl = document.getElementById('score');
const energyEl = document.getElementById('energy');

// --- 初始化 ---
function initGame() {
    createGrid();
    createTowerCards();
    inputEl.addEventListener('input', checkTyping);
    
    // TAB 偷看功能
    document.addEventListener('keydown', (e) => {
        if(e.key === "Tab") { e.preventDefault(); document.body.classList.add('peeking'); }
        // 快捷鍵模擬
        if(e.key === "F1") { e.preventDefault(); inputEl.value = "Spodoptera"; checkTyping(); }
        if(e.key === "F2") { e.preventDefault(); inputEl.value = "Bactrocera"; checkTyping(); }
    });
    document.addEventListener('keyup', (e) => {
        if(e.key === "Tab") document.body.classList.remove('peeking');
    });

    inputEl.focus();
    // 點擊任意處保持輸入框聚焦
    document.addEventListener('click', (e) => {
        if(!e.target.closest('.card')) inputEl.focus();
    });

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
            cell.dataset.r = r;
            cell.dataset.c = c;
            
            // 標記路徑
            if(isPath(r, c)) {
                cell.classList.add('path');
                cell.innerHTML = '·';
            } else {
                // 點擊蓋塔
                cell.addEventListener('click', () => placeTower(r, c, cell));
            }
            gridLayer.appendChild(cell);
        }
    }
}

function isPath(r, c) {
    return PATH_COORDS.some(p => p.r === r && p.c === c);
}

// 建立塔防卡牌
function createTowerCards() {
    const bar = document.getElementById('card-bar');
    // 目前只有一種塔：緩速塔 (平腹小蜂)
    const towerTypes = [
        { name: "平腹小蜂", cost: 50, color: "#f1c40f", desc: "緩速" }
    ];

    towerTypes.forEach(t => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `<div style="color:${t.color}">⚡${t.cost}</div><div>${t.name}</div>`;
        card.onclick = (e) => {
            e.stopPropagation(); // 防止觸發 focus
            selectTower(t, card);
        };
        bar.appendChild(card);
    });
}

function selectTower(type, cardEl) {
    if(energy >= type.cost) {
        selectedTowerType = type;
        document.querySelectorAll('.card').forEach(c => c.classList.remove('active'));
        cardEl.classList.add('active');
        feedbackEl.textContent = "請點擊網格放置塔防";
    } else {
        feedbackEl.textContent = "能量不足！";
    }
}

function placeTower(r, c, cell) {
    if(selectedTowerType && !cell.classList.contains('tower-placed')) {
        // 扣除能量
        energy -= selectedTowerType.cost;
        energyEl.textContent = energy;
        
        // 視覺更新
        cell.classList.add('tower-placed');
        cell.innerHTML = '🛡️'; // 塔的圖示
        
        // 加入邏輯
        towers.push({ r, c, type: selectedTowerType });
        
        // 重置選擇
        selectedTowerType = null;
        document.querySelectorAll('.card').forEach(c => c.classList.remove('active'));
        feedbackEl.textContent = "佈署完成";
        inputEl.focus();
    }
}

// --- 敵人邏輯 (Class) ---
class Enemy {
    constructor(data) {
        this.data = data;
        this.pathIndex = 0;
        this.progress = 0; // 0~100% between cells
        this.speed = data.speed * 0.5; // 基礎速度
        this.isShielded = true; // 有護盾 (需打屬名)
        this.isDead = false;
        
        // DOM
        this.el = document.createElement('div');
        this.el.className = 'enemy shielded';
        this.renderLabel();
        enemyLayer.appendChild(this.el);
        
        // 初始位置
        this.updatePosition();
    }

   renderLabel() {
        if (this.isShielded) {
            // 第一階段：只顯示「中文屬名」 (題目)
            // 玩家必須看著 "夜盜蛾屬" -> 輸入 "Spodoptera"
            this.el.innerHTML = `
                <div class="enemy-label">
                    <div style="font-size:1.1rem; color:#fff; font-weight:bold; padding:5px;">${this.data.屬名}</div>
                    <div class="hidden-text" style="font-size:1.2rem; color:var(--shield-blue);">${this.data.genus}</div>
                </div>
                <div style="font-size:2rem">🛡️</div>
            `;
        } else {
            // 第二階段：顯示「特徵提示」
            // 玩家必須看著 "2019入侵..." -> 猜出是秋行軍蟲 -> 輸入 "frugiperda"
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
    }

    update() {
        // 受到塔的影響 (簡單判斷：場上有塔就全體緩速 20% * 塔數量，上限 80%)
        let slowFactor = 1;
        if(towers.length > 0) slowFactor = Math.max(0.2, 1 - (towers.length * 0.1));
        
        this.progress += this.speed * slowFactor;
        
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
        // 簡單計算 CSS top/left %
        // 假設 grid 是滿版，我們用 % 來定位
        const cellW = 100 / GRID_COLS;
        const cellH = 100 / GRID_ROWS;
        
        // 目標格子
        const next = PATH_COORDS[this.pathIndex + 1] || current;
        
        // 插值計算
        const r = current.r + (next.r - current.r) * (this.progress/100);
        const c = current.c + (next.c - current.c) * (this.progress/100);
        
        this.el.style.top = `${r * cellH + (cellH/2)}%`;
        this.el.style.left = `${c * cellW + (cellW/2)}%`;
    }

    breakShield() {
        this.isShielded = false;
        this.renderLabel();
        // 特效
        const fx = document.createElement('div');
        fx.innerText = "SHIELD BROKEN!";
        fx.style.position = "absolute";
        fx.style.color = "cyan";
        fx.style.fontWeight = "bold";
        this.el.appendChild(fx);
        setTimeout(()=>fx.remove(), 500);
    }

    die() {
        this.isDead = true;
        this.el.style.transform = "scale(1.5)";
        this.el.style.opacity = "0";
        setTimeout(() => this.el.remove(), 200);
        
        // 獎勵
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
        document.body.style.backgroundColor = "#300";
        setTimeout(()=> document.body.style.backgroundColor = "var(--bg-color)", 100);
        
        if(hp <= 0) alert("GAME OVER! 你需要重修昆蟲學！");
    }
}

// --- 遊戲迴圈 ---
function gameLoop() {
    frame++;

    // 生成敵人 (每 150 frame 一隻，約 2.5秒)
    if(frame % 150 === 0) {
        const data = PEST_DB[Math.floor(Math.random() * PEST_DB.length)];
        enemies.push(new Enemy(data));
    }

    // 更新敵人狀態
    enemies.forEach(e => e.update());
    
    // 清除死亡敵人
    enemies = enemies.filter(e => !e.isDead);

    gameLoopId = requestAnimationFrame(gameLoop);
}

// --- 狙擊邏輯 (雙層鎖定) ---
function checkTyping() {
    const val = inputEl.value.trim().toLowerCase();
    let hit = false;

    // 1. 先檢查有沒有可以破盾的 (AOE判定：同屬名全部破盾)
    const shieldedEnemies = enemies.filter(e => e.isShielded);
    const genusHit = shieldedEnemies.find(e => e.data.genus.toLowerCase() === val);
    
    if (genusHit) {
        // 破除所有同屬名的盾
        enemies.forEach(e => {
            if(e.isShielded && e.data.genus.toLowerCase() === val) {
                e.breakShield();
            }
        });
        feedbackEl.textContent = `屬名 ${val} 護盾擊破！`;
        feedbackEl.style.color = "var(--shield-blue)";
        inputEl.value = "";
        hit = true;
    }

    // 2. 如果沒破盾，檢查有沒有可以殺的 (單體判定)
    if (!hit) {
        const exposedEnemies = enemies.filter(e => !e.isShielded);
        const speciesHit = exposedEnemies.find(e => e.data.species.toLowerCase() === val);
        
        if (speciesHit) {
            speciesHit.die();
            feedbackEl.textContent = `目標 ${val} 清除！`;
            feedbackEl.style.color = "var(--core-red)";
            inputEl.value = "";
        }
    }
}

// 啟動
initGame();
