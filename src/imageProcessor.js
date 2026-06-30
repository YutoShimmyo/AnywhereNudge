import { getConfig } from './config.js';

export async function processFieldImage(imageUrl, canvasWidth, canvasHeight) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      const config = getConfig();
      
      const canvas = document.createElement('canvas');
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      
      // Draw image to fit canvas
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      
      const imageData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
      const data = imageData.data;
      
      const walkableGrid = new Array(canvasHeight).fill(null).map(() => new Array(canvasWidth).fill(false));
      const spawnPoints = [];
      const threshold = config.field.wallColorThreshold;
      
      // Step 1: Detect walkable areas and create grid
      for (let y = 0; y < canvasHeight; y++) {
        for (let x = 0; x < canvasWidth; x++) {
          const index = (y * canvasWidth + x) * 4;
          const r = data[index];
          const g = data[index + 1];
          const b = data[index + 2];
          
          // Simple grayscale threshold
          const brightness = (r + g + b) / 3;
          if (brightness > threshold) {
            walkableGrid[y][x] = true; // Walkable
            
            // Tint walkable area to light skin color (#f5deb3 or similar)
            data[index] = 245;     // R
            data[index + 1] = 222; // G
            data[index + 2] = 179; // B
          } else {
            // Make walls darker/clearer
            data[index] = 40;
            data[index + 1] = 40;
            data[index + 2] = 40;
          }
        }
      }
      
      ctx.putImageData(imageData, 0, 0);
      
      // Step 2: Find spawn points (edges of walkable areas)
      const edgeThickness = config.field.spawnEdgeThickness;
      for (let y = edgeThickness; y < canvasHeight - edgeThickness; y += 10) { // step by 10 for performance/spread
        for (let x = edgeThickness; x < canvasWidth - edgeThickness; x += 10) {
          if (walkableGrid[y][x]) {
            // Check if it's near a wall
            let nearWall = false;
            for (let dy = -edgeThickness; dy <= edgeThickness; dy++) {
              for (let dx = -edgeThickness; dx <= edgeThickness; dx++) {
                if (!walkableGrid[y + dy][x + dx]) {
                  nearWall = true;
                  break;
                }
              }
              if (nearWall) break;
            }
            if (nearWall) {
              // Ensure it's not TOO deep in a corner (needs a minimum 3x3 walkable area centered around it)
              let deepWalkable = true;
              for (let cy = -2; cy <= 2; cy++) {
                for (let cx = -2; cx <= 2; cx++) {
                  if (!walkableGrid[y + cy] || !walkableGrid[y + cy][x + cx]) {
                    deepWalkable = false;
                  }
                }
              }
              if (deepWalkable) {
                spawnPoints.push({ x, y });
              }
            }
          }
        }
      }
      
      resolve({
        processedCanvas: canvas,
        walkableGrid,
        spawnPoints
      });
    };
    if (!imageUrl) {
      // Fallback: simple open arena if no map provided
      return resolve(generateFallbackMap(canvasWidth, canvasHeight));
    }

    img.onerror = () => {
      console.warn("Failed to load map image, using fallback.");
      resolve(generateFallbackMap(canvasWidth, canvasHeight));
    };
    img.src = imageUrl;
  });
}

function generateFallbackMap(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  
  // Fill wall
  ctx.fillStyle = '#282828';
  ctx.fillRect(0, 0, width, height);
  
  // Fill walkable area (leaving a border)
  ctx.fillStyle = '#f5deb3';
  const margin = 50;
  ctx.fillRect(margin, margin, width - margin * 2, height - margin * 2);

  const walkableGrid = new Array(height).fill(null).map(() => new Array(width).fill(false));
  const spawnPoints = [];
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (y >= margin && y < height - margin && x >= margin && x < width - margin) {
        walkableGrid[y][x] = true;
      }
    }
  }

  // Create spawn points at the edges of the walkable area
  for (let y = margin; y < height - margin; y += 20) {
    spawnPoints.push({ x: margin + 5, y });
    spawnPoints.push({ x: width - margin - 5, y });
  }
  for (let x = margin; x < width - margin; x += 20) {
    spawnPoints.push({ x, y: margin + 5 });
    spawnPoints.push({ x, y: height - margin - 5 });
  }

  return {
    processedCanvas: canvas,
    walkableGrid,
    spawnPoints
  };
}
