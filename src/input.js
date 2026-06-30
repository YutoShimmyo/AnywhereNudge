export const keys = {
  Y: false,
  S: false,
  W: false,
  T: false,
  I: false,
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false,
};

// To trigger abilities only once per key press
export const keyTriggers = {
  Y: false,
  S: false,
  W: false,
  T: false,
  I: false,
};

export function setupInput() {
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const key = e.key;
    if (keys.hasOwnProperty(key) || key.toUpperCase() in keys) {
      const k = key.length === 1 ? key.toUpperCase() : key;
      if (!keys[k]) {
        if (k in keyTriggers) keyTriggers[k] = true;
      }
      keys[k] = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const key = e.key;
    if (keys.hasOwnProperty(key) || key.toUpperCase() in keys) {
      const k = key.length === 1 ? key.toUpperCase() : key;
      keys[k] = false;
    }
  });
}

export function consumeTrigger(key) {
  if (keyTriggers[key]) {
    keyTriggers[key] = false;
    return true;
  }
  return false;
}
