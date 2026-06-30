import { loadConfig } from './config.js';
import { processFieldImage } from './imageProcessor.js';
import { setupInput } from './input.js';
import { initGame, updateGame, gameState } from './game.js';
import { loadAssets, render, updateUI } from './render.js';

let animationFrameId;
let processedCanvas = null;

const screens = {
  title: document.getElementById('title-screen'),
  game: document.getElementById('game-screen'),
  gameover: document.getElementById('gameover-screen')
};

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function showScreen(screenId) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[screenId].classList.add('active');
}

async function startApp() {
  await loadConfig();
  await loadAssets();
  
  // Setup Map Select dynamically using Vite's glob import
  const mapSelect = document.getElementById('map-select');
  const placeModules = import.meta.glob('../places/*.{png,jpg,jpeg,webp}', { eager: true, query: '?url', import: 'default' });
  const placeUrls = Object.values(placeModules);
  
  if (placeUrls.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.text = '⚠️ placesフォルダに画像がありません';
    mapSelect.appendChild(opt);
  } else {
    placeUrls.forEach((url, i) => {
      const opt = document.createElement('option');
      opt.value = url;
      // Extract filename from URL (e.g. /assets/foo-hash.png -> foo) or just use the key if we wanted.
      // We can iterate over entries to get original path for the name
      opt.text = `Map ${i + 1}`;
      mapSelect.appendChild(opt);
    });
  }

  setupInput();
  updateRankingUI();

  document.getElementById('start-button').addEventListener('click', startGame);
  document.getElementById('retry-button').addEventListener('click', () => {
    showScreen('title');
  });
}

async function startGame() {
  const playerName = document.getElementById('player-name').value || 'Player1';
  const mapUrl = document.getElementById('map-select').value;
  
  showScreen('game');

  // Resize canvas to window
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  // Process image
  const result = await processFieldImage(mapUrl, canvas.width, canvas.height);
  processedCanvas = result.processedCanvas;
  
  initGame(result.spawnPoints, result.walkableGrid, canvas.width, canvas.height);
  
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
  animationFrameId = requestAnimationFrame(gameLoop);
}

function gameLoop(currentTime) {
  if (gameState.isGameOver) {
    handleGameOver();
    return;
  }

  updateGame(currentTime);
  render(ctx, gameState, processedCanvas);
  updateUI(gameState);

  animationFrameId = requestAnimationFrame(gameLoop);
}

function handleGameOver() {
  const playerName = document.getElementById('player-name').value || 'Player1';
  const survivalTime = (gameState.survivalTime / 1000).toFixed(1);
  
  document.getElementById('final-time').innerText = survivalTime;
  saveRanking(playerName, parseFloat(survivalTime));
  updateRankingUI();
  
  showScreen('gameover');
}

function saveRanking(name, time) {
  let rankings = JSON.parse(localStorage.getItem('nudgeRankings') || '[]');
  rankings.push({ name, time });
  rankings.sort((a, b) => b.time - a.time); // Descending (longest time first)
  rankings = rankings.slice(0, 10); // Keep top 10
  localStorage.setItem('nudgeRankings', JSON.stringify(rankings));
}

function updateRankingUI() {
  const rankings = JSON.parse(localStorage.getItem('nudgeRankings') || '[]');
  const list = document.getElementById('ranking-list');
  list.innerHTML = '';
  
  rankings.forEach((r, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="rank-idx">${i + 1}位</span> <span class="rank-name">${r.name}</span> <span class="rank-time">${r.time.toFixed(1)}s</span>`;
    list.appendChild(li);
  });
}

// Start
startApp();
