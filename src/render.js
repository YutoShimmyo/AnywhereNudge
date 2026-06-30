import { getConfig } from './config.js';

const mcpModules = import.meta.glob('../mcp/*.{png,jpg,jpeg,webp}', { eager: true, query: '?url', import: 'default' });
const mcpUrls = Object.values(mcpModules);
export const mcpImages = [];

let teacherImages = {
  Y: new Image(),
  S: new Image(),
  W: new Image(),
  T: new Image(),
};
let imagesLoaded = false;

export function loadAssets() {
  return new Promise((resolve) => {
    let loaded = 0;
    const totalTeachers = 4;
    const totalMcps = mcpUrls.length;
    const total = totalTeachers + totalMcps;
    
    if (total === 0) {
      imagesLoaded = true;
      resolve();
      return;
    }

    const checkLoad = () => {
      loaded++;
      if (loaded === total) {
        imagesLoaded = true;
        resolve();
      }
    };
    
    mcpUrls.forEach((url) => {
      const img = new Image();
      img.src = url;
      img.onload = checkLoad;
      img.onerror = checkLoad;
      mcpImages.push(img);
    });
    
    teacherImages.Y.src = '../teacher/Y.png';
    teacherImages.Y.onload = checkLoad;
    teacherImages.Y.onerror = checkLoad;

    teacherImages.S.src = '../teacher/S.png';
    teacherImages.S.onload = checkLoad;
    teacherImages.S.onerror = checkLoad;

    teacherImages.W.src = '../teacher/W.png';
    teacherImages.W.onload = checkLoad;
    teacherImages.W.onerror = checkLoad;

    teacherImages.T.src = '../teacher/T.png';
    teacherImages.T.onload = checkLoad;
    teacherImages.T.onerror = checkLoad;
  });
}

export function render(ctx, gameState, processedCanvas) {
  const config = getConfig();
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  
  // 1. Draw Field
  if (processedCanvas) {
    ctx.drawImage(processedCanvas, 0, 0);
  } else {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Draw People
  const radius = config.people.radius;
  for (const p of gameState.people) {
    let drawnImage = false;
    if (imagesLoaded && mcpImages.length > 0) {
      // Use mcpIndex safely
      const img = mcpImages[p.mcpIndex % mcpImages.length];
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, p.x - radius, p.y - radius, radius * 2, radius * 2);
        drawnImage = true;
      }
    }
    
    if (!drawnImage) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    // Type indicator
    if (p.type === 'rusher') {
      ctx.fillStyle = 'red';
      ctx.beginPath(); ctx.arc(p.x, p.y - radius - 2, 2, 0, Math.PI*2); ctx.fill();
    } else if (p.type === 'shopper') {
      ctx.fillStyle = 'blue';
      ctx.beginPath(); ctx.arc(p.x, p.y - radius - 2, 2, 0, Math.PI*2); ctx.fill();
    } else if (p.type === 'wanderer') {
      ctx.fillStyle = 'green';
      ctx.beginPath(); ctx.arc(p.x, p.y - radius - 2, 2, 0, Math.PI*2); ctx.fill();
    }
  }

  // 3. Draw Active Nudges
  if (gameState.activeNudges.Y) {
    const yNudge = gameState.activeNudges.Y;
    if (teacherImages.Y.complete && teacherImages.Y.naturalWidth > 0) {
      ctx.drawImage(teacherImages.Y, yNudge.x - 20, yNudge.y - 20, 40, 40);
    } else {
      ctx.fillStyle = 'yellow';
      ctx.fillRect(yNudge.x - 10, yNudge.y - 10, 20, 20);
    }
    // Draw effect radius
    ctx.beginPath();
    ctx.arc(yNudge.x, yNudge.y, config.nudge.abilities.Y.radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 0, 0.3)';
    ctx.stroke();
  }

  if (gameState.activeNudges.S) {
    const sNudge = gameState.activeNudges.S;
    if (teacherImages.S.complete && teacherImages.S.naturalWidth > 0) {
      ctx.drawImage(teacherImages.S, sNudge.x - 20, sNudge.y - 20, 40, 40);
    } else {
      ctx.fillStyle = 'magenta';
      ctx.font = '20px sans-serif';
      ctx.fillText('SALE', sNudge.x - 20, sNudge.y + 5);
    }
    ctx.beginPath();
    ctx.arc(sNudge.x, sNudge.y, config.nudge.abilities.S.radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 0, 255, 0.3)';
    ctx.stroke();
  }
  
  if (gameState.activeNudges.W) {
    const wNudge = gameState.activeNudges.W;
    if (teacherImages.W.complete && teacherImages.W.naturalWidth > 0) {
      ctx.drawImage(teacherImages.W, wNudge.x - 20, wNudge.y - 20, 40, 40);
    } else {
      ctx.fillStyle = 'cyan';
      ctx.beginPath();
      ctx.moveTo(wNudge.x, wNudge.y - 15);
      ctx.lineTo(wNudge.x + 15, wNudge.y + 10);
      ctx.lineTo(wNudge.x - 15, wNudge.y + 10);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(wNudge.x, wNudge.y, config.nudge.abilities.W.radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.3)';
    ctx.stroke();
  }

  if (gameState.activeNudges.T) {
    const tNudge = gameState.activeNudges.T;
    if (teacherImages.T.complete && teacherImages.T.naturalWidth > 0) {
      ctx.drawImage(teacherImages.T, tNudge.x - 20, tNudge.y - 20, 40, 40);
    } else {
      ctx.fillStyle = 'green';
      ctx.fillRect(tNudge.x - 15, tNudge.y - 20, 30, 40);
      ctx.fillStyle = 'black';
      ctx.fillRect(tNudge.x - 5, tNudge.y - 10, 10, 20);
    }
    ctx.beginPath();
    ctx.arc(tNudge.x, tNudge.y, config.nudge.abilities.T.radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(100, 255, 100, 0.3)';
    ctx.stroke();
  }

  if (gameState.activeNudges.I) {
    const iNudge = gameState.activeNudges.I;
    ctx.beginPath();
    ctx.arc(iNudge.x, iNudge.y, config.nudge.abilities.I.radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
    
    // Crosshair
    ctx.beginPath();
    ctx.moveTo(iNudge.x - 10, iNudge.y);
    ctx.lineTo(iNudge.x + 10, iNudge.y);
    ctx.moveTo(iNudge.x, iNudge.y - 10);
    ctx.lineTo(iNudge.x, iNudge.y + 10);
    ctx.strokeStyle = 'red';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Time left indicator
    ctx.fillStyle = 'red';
    ctx.font = '16px monospace';
    ctx.fillText((iNudge.timeLeft / 1000).toFixed(1) + 's', iNudge.x + 15, iNudge.y - 15);
  }

  // Draw Explosions
  for (const ex of gameState.explosions) {
    const progress = 1 - (ex.time / ex.maxTime); // 0.0 to 1.0
    const currentRadius = ex.radius * progress;
    
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, currentRadius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, ${Math.floor(255 * (1 - progress))}, 0, ${1 - progress})`;
    ctx.fill();
    
    // Shockwave ring
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.radius * Math.min(1, progress * 1.5), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 100, 0, ${1 - progress})`;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

export function updateUI(gameState) {
  const timeDisplay = document.getElementById('time-display');
  timeDisplay.innerText = (gameState.survivalTime / 1000).toFixed(1);

  // Update Congestion Orb
  const orb = document.getElementById('congestion-orb');
  const ratio = gameState.globalCongestion; // 0.0 to 1.0
  // Transition from Blue (rgb(77, 184, 255)) to Red (rgb(240, 62, 62))
  const r = Math.floor(77 + (240 - 77) * ratio);
  const g = Math.floor(184 + (62 - 184) * ratio);
  const b = Math.floor(255 + (62 - 255) * ratio);
  
  orb.style.background = `radial-gradient(circle at 30% 30%, rgb(${r},${g},${b}), rgb(${r-30},${g-30},${b-30}))`;
  orb.style.boxShadow = `0 0 15px rgb(${r},${g},${b}), inset 0 0 10px rgba(0,0,0,0.5)`;

  // Update Nudge Gauge
  const gaugeFill = document.getElementById('nudge-gauge-fill');
  const gaugeValue = document.getElementById('nudge-value');
  const config = getConfig();
  
  const pct = (gameState.nudgeGauge / config.nudge.maxGauge) * 100;
  gaugeFill.style.width = `${pct}%`;
  gaugeValue.innerText = `${Math.floor(gameState.nudgeGauge)}/${config.nudge.maxGauge}`;
}
