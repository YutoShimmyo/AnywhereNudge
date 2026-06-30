import YAML from 'yaml';

let configData = null;

export async function loadConfig() {
  try {
    const response = await fetch('/config.yaml');
    const text = await response.text();
    configData = YAML.parse(text);
    return configData;
  } catch (error) {
    console.error('Failed to load config.yaml:', error);
    // Fallback default config
    configData = {
      field: { wallColorThreshold: 128, spawnEdgeThickness: 5 },
      people: { radius: 8, baseSpeed: 1.0, maxSpeed: 2.5, spawnRateInitial: 2000, spawnRateMin: 200, spawnRateDecay: 0.95 },
      congestion: { gridSize: 40, maxSafeDensity: 5, gameOverThreshold: 0.8, gameOverDuration: 5000 },
      nudge: {
        maxGauge: 100, gaugeRecoveryRate: 5,
        abilities: {
          Y: { cost: 30, duration: 10000, speed: 3.0, radius: 60, effect: 'optimize' },
          S: { cost: 40, duration: 8000, radius: 150, effect: 'attract' },
          W: { cost: 30, duration: 5000, radius: 200, effect: 'wind' },
          T: { cost: 50, duration: 6000, radius: 50, effect: 'teleport' },
          I: { cost: 80, duration: 3000, radius: 100, effect: 'destroy' }
        }
      }
    };
    return configData;
  }
}

export function getConfig() {
  if (!configData) {
    throw new Error('Config not loaded yet');
  }
  return configData;
}
