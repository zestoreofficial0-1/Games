// Game Constants
const GRID_SIZE = 10;
const CELL_SIZE = 40; // 400px / 10
const BLOCK_TYPES = {
    SINGLE: [[1]],
    TWO_BY_ONE: [[1, 1]],
    THREE_BY_ONE: [[1, 1, 1]],
    TWO_BY_TWO: [[1, 1], [1, 1]],
    L_SHAPE: [[1, 0], [1, 0], [1, 1]],
    T_SHAPE: [[0, 1, 0], [1, 1, 1]],
    THREE_BY_THREE: [[1, 1, 1], [1, 1, 1], [1, 1, 1]]
};

const BLOCK_COLORS = {
    1: '#FF6B6B',
    2: '#4ECDC4',
    3: '#45B7D1',
    4: '#96CEB4',
    5: '#FFEAA7',
    6: '#DDA0DD',
    7: '#98D8C8'
};

// Game State
let grid = Array(GRID_SIZE).fill().map(() => Array(GRID_SIZE).fill(0));
let currentBlocks = [];
let score = 0;
let bestScore = 0;
let soundEnabled = true;
let isPaused = false;
let isGameOver = false;
let dragData = null;
let comboCount = 0;
let lastPlacedPosition = null;

// DOM Elements
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const bestScoreElement = document.getElementById('bestScore');
const blocksGrid = document.getElementById('blocksGrid');
const gameOverModal = document.getElementById('gameOverModal');
const pauseModal = document.getElementById('pauseModal');
const finalScoreElement = document.getElementById('finalScore');
const modalBestScoreElement = document.getElementById('modalBestScore');

// Sound Elements
const placeSound = document.getElementById('placeSound');
const clearSound = document.getElementById('clearSound');
const gameOverSound = document.getElementById('gameOverSound');

// Initialize Game
function init() {
    loadBestScore();
    generateNewBlocks();
    drawGrid();
    setupEventListeners();
}

// Load Best Score from localStorage
function loadBestScore() {
    const saved = localStorage.getItem('blockPuzzleBestScore');
    if (saved) {
        bestScore = parseInt(saved);
        bestScoreElement.textContent = bestScore;
    }
}

// Save Best Score
function saveBestScore() {
    if (score > bestScore) {
        bestScore = score;
        bestScoreElement.textContent = bestScore;
        localStorage.setItem('blockPuzzleBestScore', bestScore);
    }
}

// Generate New Blocks
function generateNewBlocks() {
    currentBlocks = [];
    for (let i = 0; i < 3; i++) {
        currentBlocks.push(generateRandomBlock());
    }
    renderBlocks();
}

// Generate Random Block
function generateRandomBlock() {
    const blockTypesArray = Object.values(BLOCK_TYPES);
    const randomType = blockTypesArray[Math.floor(Math.random() * blockTypesArray.length)];
    return {
        shape: randomType.map(row => [...row]),
        width: randomType[0].length,
        height: randomType.length
    };
}

// Render Available Blocks
function renderBlocks() {
    blocksGrid.innerHTML = '';
    currentBlocks.forEach((block, index) => {
        const blockCard = document.createElement('div');
        blockCard.className = 'block-card';
        blockCard.setAttribute('data-block-index', index);
        
        const blockCanvas = document.createElement('canvas');
        const size = 100;
        blockCanvas.width = size;
        blockCanvas.height = size;
        blockCanvas.className = 'block-canvas';
        
        drawBlockOnCanvas(blockCanvas, block, size);
        
        blockCard.appendChild(blockCanvas);
        
        // Add drag events
        blockCard.addEventListener('dragstart', handleDragStart);
        blockCard.addEventListener('dragend', handleDragEnd);
        blockCard.setAttribute('draggable', 'true');
        
        blocksGrid.appendChild(blockCard);
    });
}

// Draw Block on Canvas
function drawBlockOnCanvas(canvas, block, size) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    
    const cellSize = size / Math.max(block.width, block.height);
    const offsetX = (size - (block.width * cellSize)) / 2;
    const offsetY = (size - (block.height * cellSize)) / 2;
    
    for (let i = 0; i < block.height; i++) {
        for (let j = 0; j < block.width; j++) {
            if (block.shape[i][j] === 1) {
                ctx.fillStyle = BLOCK_COLORS[Math.floor(Math.random() * 7) + 1];
                ctx.shadowBlur = 4;
                ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
                
                const x = offsetX + j * cellSize;
                const y = offsetY + i * cellSize;
                
                ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
                
                // Add rounded corners effect
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.fillRect(x + 2, y + 2, cellSize - 6, cellSize - 6);
            }
        }
    }
    ctx.shadowBlur = 0;
}

// Draw Main Game Grid
function drawGrid() {
    ctx.clearRect(0, 0, 400, 400);
    
    // Draw grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * CELL_SIZE, 0);
        ctx.lineTo(i * CELL_SIZE, 400);
        ctx.stroke();
        ctx.moveTo(0, i * CELL_SIZE);
        ctx.lineTo(400, i * CELL_SIZE);
        ctx.stroke();
    }
    
    // Draw blocks
    for (let i = 0; i < GRID_SIZE; i++) {
        for (let j = 0; j < GRID_SIZE; j++) {
            if (grid[i][j] !== 0) {
                ctx.fillStyle = BLOCK_COLORS[grid[i][j]];
                ctx.shadowBlur = 2;
                ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
                ctx.fillRect(j * CELL_SIZE + 1, i * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);
                
                // Add highlight effect
                ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
                ctx.fillRect(j * CELL_SIZE + 2, i * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
            }
        }
    }
    ctx.shadowBlur = 0;
    
    // Highlight valid placement if dragging
    if (dragData && !isPaused && !isGameOver) {
        highlightValidPlacements(dragData.block);
    }
}

// Highlight Valid Placements
function highlightValidPlacements(block) {
    for (let i = 0; i <= GRID_SIZE - block.height; i++) {
        for (let j = 0; j <= GRID_SIZE - block.width; j++) {
            if (canPlaceBlock(block, i, j)) {
                ctx.fillStyle = 'rgba(255, 255, 100, 0.3)';
                ctx.fillRect(j * CELL_SIZE, i * CELL_SIZE, block.width * CELL_SIZE, block.height * CELL_SIZE);
            }
        }
    }
}

// Check if Block Can Be Placed
function canPlaceBlock(block, row, col) {
    for (let i = 0; i < block.height; i++) {
        for (let j = 0; j < block.width; j++) {
            if (block.shape[i][j] === 1) {
                if (row + i >= GRID_SIZE || col + j >= GRID_SIZE || grid[row + i][col + j] !== 0) {
                    return false;
                }
            }
        }
    }
    return true;
}

// Place Block on Grid
function placeBlock(block, row, col, blockIndex) {
    // Save placement position for undo
    lastPlacedPosition = { block, row, col, blockIndex };
    
    // Place block
    for (let i = 0; i < block.height; i++) {
        for (let j = 0; j < block.width; j++) {
            if (block.shape[i][j] === 1) {
                grid[row + i][col + j] = Math.floor(Math.random() * 7) + 1;
            }
        }
    }
    
    // Play sound
    if (soundEnabled) {
        playSound(placeSound);
    }
    
    // Check and clear lines
    const linesCleared = checkAndClearLines();
    
    // Update score
    updateScore(linesCleared);
    
    // Remove placed block
    currentBlocks.splice(blockIndex, 1);
    
    // Generate new blocks if all used
    if (currentBlocks.length === 0) {
        generateNewBlocks();
    }
    
    // Redraw grid
    drawGrid();
    
    // Check game over
    if (isGameOverCheck()) {
        endGame();
    }
}

// Check and Clear Lines
function checkAndClearLines() {
    let rowsToClear = [];
    let colsToClear = [];
    
    // Check rows
    for (let i = 0; i < GRID_SIZE; i++) {
        let full = true;
        for (let j = 0; j < GRID_SIZE; j++) {
            if (grid[i][j] === 0) {
                full = false;
                break;
            }
        }
        if (full) rowsToClear.push(i);
    }
    
    // Check columns
    for (let j = 0; j < GRID_SIZE; j++) {
        let full = true;
        for (let i = 0; i < GRID_SIZE; i++) {
            if (grid[i][j] === 0) {
                full = false;
                break;
            }
        }
        if (full) colsToClear.push(j);
    }
    
    const linesCleared = rowsToClear.length + colsToClear.length;
    
    if (linesCleared > 0) {
        // Play clear sound
        if (soundEnabled) {
            playSound(clearSound);
        }
        
        // Animate clearing
        animateLineClear(rowsToClear, colsToClear);
        
        // Clear rows
        for (let row of rowsToClear) {
            for (let j = 0; j < GRID_SIZE; j++) {
                grid[row][j] = 0;
            }
        }
        
        // Clear columns
        for (let col of colsToClear) {
            for (let i = 0; i < GRID_SIZE; i++) {
                grid[i][col] = 0;
            }
        }
        
        // Update combo
        comboCount++;
    } else {
        comboCount = 0;
    }
    
    return linesCleared;
}

// Animate Line Clearing
function animateLineClear(rows, cols) {
    const flashCells = [];
    
    for (let row of rows) {
        for (let j = 0; j < GRID_SIZE; j++) {
            flashCells.push({ row, col: j });
        }
    }
    
    for (let col of cols) {
        for (let i = 0; i < GRID_SIZE; i++) {
            flashCells.push({ row: i, col });
        }
    }
    
    // Flash animation
    let flashes = 0;
    const flashInterval = setInterval(() => {
        if (flashes >= 3) {
            clearInterval(flashInterval);
            drawGrid();
            return;
        }
        
        // Toggle highlight
        for (let cell of flashCells) {
            const x = cell.col * CELL_SIZE;
            const y = cell.row * CELL_SIZE;
            ctx.fillStyle = flashes % 2 === 0 ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.2)';
            ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
        }
        
        flashes++;
    }, 100);
}

// Update Score
function updateScore(linesCleared) {
    if (linesCleared === 0) return;
    
    let points = 0;
    switch(linesCleared) {
        case 1: points = 10; break;
        case 2: points = 25; break;
        case 3: points = 45; break;
        case 4: points = 70; break;
        default: points = linesCleared * 10;
    }
    
    // Combo bonus
    if (comboCount > 0) {
        const comboBonus = points * (comboCount * 0.5);
        points += comboBonus;
        showComboEffect(comboCount);
    }
    
    score += points;
    scoreElement.textContent = score;
    saveBestScore();
    
    // Check for perfect clear
    if (isGridEmpty()) {
        const perfectBonus = 100;
        score += perfectBonus;
        scoreElement.textContent = score;
        showPerfectClearEffect();
    }
}

// Check if Grid is Empty
function isGridEmpty() {
    for (let i = 0; i < GRID_SIZE; i++) {
        for (let j = 0; j < GRID_SIZE; j++) {
            if (grid[i][j] !== 0) return false;
        }
    }
    return true;
}

// Show Combo Effect
function showComboEffect(combo) {
    const comboDiv = document.createElement('div');
    comboDiv.className = 'combo-effect';
    comboDiv.textContent = `${combo}x COMBO!`;
    document.body.appendChild(comboDiv);
    
    setTimeout(() => {
        comboDiv.remove();
    }, 500);
}

// Show Perfect Clear Effect
function showPerfectClearEffect() {
    const perfectDiv = document.createElement('div');
    perfectDiv.className = 'perfect-clear';
    perfectDiv.textContent = 'PERFECT CLEAR! +100';
    document.body.appendChild(perfectDiv);
    
    setTimeout(() => {
        perfectDiv.remove();
    }, 1000);
}

// Check Game Over
function isGameOverCheck() {
    for (let block of currentBlocks) {
        for (let i = 0; i <= GRID_SIZE - block.height; i++) {
            for (let j = 0; j <= GRID_SIZE - block.width; j++) {
                if (canPlaceBlock(block, i, j)) {
                    return false;
                }
            }
        }
    }
    return true;
}

// End Game
function endGame() {
    isGameOver = true;
    if (soundEnabled) {
        playSound(gameOverSound);
    }
    finalScoreElement.textContent = score;
    modalBestScoreElement.textContent = bestScore;
    gameOverModal.style.display = 'flex';
}

// Restart Game
function restartGame() {
    // Reset grid
    grid = Array(GRID_SIZE).fill().map(() => Array(GRID_SIZE).fill(0));
    score = 0;
    comboCount = 0;
    isGameOver = false;
    isPaused = false;
    
    scoreElement.textContent = score;
    generateNewBlocks();
    drawGrid();
    
    // Close modals
    gameOverModal.style.display = 'none';
    pauseModal.style.display = 'none';
}

// Play Sound
function playSound(audioElement) {
    audioElement.currentTime = 0;
    audioElement.play().catch(e => console.log('Audio play failed:', e));
}

// Drag and Drop Handlers
function handleDragStart(e) {
    if (isPaused || isGameOver) {
        e.preventDefault();
        return false;
    }
    
    const blockCard = e.target.closest('.block-card');
    if (!blockCard) return;
    
    const blockIndex = parseInt(blockCard.getAttribute('data-block-index'));
    const block = currentBlocks[blockIndex];
    
    dragData = {
        block: block,
        blockIndex: blockIndex,
        startX: e.clientX,
        startY: e.clientY
    };
    
    e.dataTransfer.setData('text/plain', blockIndex);
    e.dataTransfer.effectAllowed = 'copy';
    
    // Create drag image
    const dragCanvas = document.createElement('canvas');
    dragCanvas.width = 80;
    dragCanvas.height = 80;
    drawBlockOnCanvas(dragCanvas, block, 80);
    
    e.dataTransfer.setDragImage(dragCanvas, 40, 40);
    
    // Highlight valid placements
    drawGrid();
}

function handleDragEnd(e) {
    dragData = null;
    drawGrid();
}

// Handle Canvas Drop
function handleCanvasDrop(e) {
    e.preventDefault();
    
    if (isPaused || isGameOver || !dragData) return;
    
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;
    
    const col = Math.floor(mouseX / CELL_SIZE);
    const row = Math.floor(mouseY / CELL_SIZE);
    
    if (row >= 0 && row <= GRID_SIZE - dragData.block.height && 
        col >= 0 && col <= GRID_SIZE - dragData.block.width) {
        
        if (canPlaceBlock(dragData.block, row, col)) {
            placeBlock(dragData.block, row, col, dragData.blockIndex);
            renderBlocks();
            drawGrid();
        }
    }
    
    dragData = null;
}

function handleCanvasDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
}

// Setup Event Listeners
function setupEventListeners() {
    // Canvas drop events
    canvas.addEventListener('dragover', handleCanvasDragOver);
    canvas.addEventListener('drop', handleCanvasDrop);
    
    // Touch support for mobile
    canvas.addEventListener('touchstart', handleTouchStart);
    canvas.addEventListener('touchmove', handleTouchMove);
    canvas.addEventListener('touchend', handleTouchEnd);
    
    // Control buttons
    document.getElementById('pauseBtn').addEventListener('click', () => {
        if (!isGameOver) {
            isPaused = true;
            pauseModal.style.display = 'flex';
        }
    });
    
    document.getElementById('soundBtn').addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        document.getElementById('soundBtn').textContent = soundEnabled ? '🔊' : '🔇';
    });
    
    document.getElementById('restartBtn').addEventListener('click', () => {
        restartGame();
    });
    
    document.getElementById('resumeBtn').addEventListener('click', () => {
        isPaused = false;
        pauseModal.style.display = 'none';
    });
    
    document.getElementById('pauseRestartBtn').addEventListener('click', () => {
        restartGame();
        pauseModal.style.display = 'none';
    });
    
    document.getElementById('modalRestartBtn').addEventListener('click', () => {
        restartGame();
    });
    
    document.getElementById('modalCloseBtn').addEventListener('click', () => {
        gameOverModal.style.display = 'none';
    });
}

// Touch Support
let touchData = null;

function handleTouchStart(e) {
    if (isPaused || isGameOver) return;
    e.preventDefault();
    
    const touch = e.touches[0];
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    const blockCard = target.closest('.block-card');
    
    if (blockCard) {
        const blockIndex = parseInt(blockCard.getAttribute('data-block-index'));
        const block = currentBlocks[blockIndex];
        
        touchData = {
            block: block,
            blockIndex: blockIndex,
            startX: touch.clientX,
            startY: touch.clientY
        };
        
        drawGrid();
    }
}

function handleTouchMove(e) {
    if (!touchData || isPaused || isGameOver) return;
    e.preventDefault();
}

function handleTouchEnd(e) {
    if (!touchData || isPaused || isGameOver) {
        touchData = null;
        return;
    }
    
    const touch = e.changedTouches[0];
    const rect = canvas.getBoundingClientRect();
    
    if (touch.clientX >= rect.left && touch.clientX <= rect.right &&
        touch.clientY >= rect.top && touch.clientY <= rect.bottom) {
        
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        
        const canvasX = (touch.clientX - rect.left) * scaleX;
        const canvasY = (touch.clientY - rect.top) * scaleY;
        
        const col = Math.floor(canvasX / CELL_SIZE);
        const row = Math.floor(canvasY / CELL_SIZE);
        
        if (row >= 0 && row <= GRID_SIZE - touchData.block.height && 
            col >= 0 && col <= GRID_SIZE - touchData.block.width) {
            
            if (canPlaceBlock(touchData.block, row, col)) {
                placeBlock(touchData.block, row, col, touchData.blockIndex);
                renderBlocks();
                drawGrid();
            }
        }
    }
    
    touchData = null;
    drawGrid();
}

// Initialize the game
init();