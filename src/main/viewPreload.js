const { contextBridge, ipcRenderer } = require('electron');

// Log de débogage
console.log('[viewPreload.js] Chargement des APIs pour les vues');

// --- AJOUT : OPTIMISATION DU THREAD JS (SANS MODIFIER TON CODE) ---
// Utilisation d'un Blob Worker pour forcer le thread à rester actif à 1000ms
try {
    const blob = new Blob([`setInterval(() => self.postMessage('tick'), 1000)`], { type: 'text/javascript' });
    const worker = new Worker(URL.createObjectURL(blob));
    worker.onmessage = () => { /* Maintient le thread renderer éveillé */ };
} catch (e) { console.error('[AlwaysActive] Worker Error:', e); }
// -----------------------------------------------------------------

// Exposer les API protégées pour les BrowserViews
contextBridge.exposeInMainWorld('electronAPI', {
  notifyScroll: (scrollPos) => ipcRenderer.send('sync-scroll', scrollPos),
  updateMovementState: (state) => ipcRenderer.send('update-movement-state', state),
  onMovementStateUpdate: (callback) => {
    ipcRenderer.on('movement-state-update', (event, state) => callback(state));
    return () => {
      ipcRenderer.removeListener('movement-state-update', callback);
    };
  },
  notifyViewState: (stateData) => ipcRenderer.send('view-state-updated', stateData),
  toggleAudio: (enabled) => ipcRenderer.send('toggle-audio', enabled),
  sendKeyboardEvent: (keyEvent) => ipcRenderer.send('keyboard-event', keyEvent),
  onSyncStateChange: (callback) => ipcRenderer.on('sync-state-change', (event, data) => callback(data)),
  onScrollPositionReceived: (callback) => ipcRenderer.on('scroll-to-position', (event, position) => callback(position))
});

// --- OPTIMISATION ANTI-THROTTLING & ALWAYS ACTIVE ---
(function() {
    try {
        // 1. Force document.hasFocus à retourner true
        Object.defineProperty(document, 'hasFocus', {
            value: () => true,
            writable: false,
            configurable: false
        });

        // 2. Force l'état de visibilité (contourne le gel JS)
        const forceVisible = () => {
            Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
            Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
        };
        forceVisible();

        // 3. Neutralise RequestAnimationFrame
        const originalRAF = window.requestAnimationFrame;
        window.requestAnimationFrame = function(callback) {
            return originalRAF(callback);
        };

        // 4. Protection contre le "Blur"
        window.addEventListener('blur', (e) => {
            e.stopImmediatePropagation();
            const focusEvent = new FocusEvent('focus', { bubbles: true, cancelable: false });
            window.dispatchEvent(focusEvent);
        }, true);

        // 5. Simulation de mouvement de souris périodique
        setInterval(() => {
            const ev = new MouseEvent('mousemove', {
                view: window,
                bubbles: true,
                cancelable: true,
                clientX: Math.random() * 100,
                clientY: Math.random() * 100
            });
            document.dispatchEvent(ev);
        }, 30000); 

        console.log('[AlwaysActive] Système anti-bridage injecté');
    } catch (e) {
        console.error('[AlwaysActive] Erreur injection précoce:', e);
    }
})();

window.addEventListener('DOMContentLoaded', () => {
  console.log('DOM chargé, préparation des fonctions de simulation clavier');
  
  const findInputTargets = () => {
    const canvas = document.querySelector('canvas');
    if (canvas) return canvas;
    if (document.activeElement && document.activeElement !== document.body) return document.activeElement;
    const interactive = document.querySelector('button, input, textarea, [tabindex]');
    if (interactive) return interactive;
    return document.body;
  };
  
  const injectDirectEvent = (type, key) => {
    try {
      const target = findInputTargets();
      const keyInfo = getKeyInfo(key);
      const event = new KeyboardEvent(type, {
        key: key,
        code: keyInfo.code,
        keyCode: keyInfo.keyCode,
        which: keyInfo.keyCode,
        bubbles: true,
        cancelable: true,
        view: window,
        composed: true
      });
      
      target.dispatchEvent(event);
      document.dispatchEvent(event);
      window.dispatchEvent(event);
      return true;
    } catch (e) {
      return false;
    }
  };
  
  window._gameKeyHandlers = {
    pressedKeys: new Set(),
    simulateKeyDown: function(key) {
      if (!this.pressedKeys.has(key)) {
        this.pressedKeys.add(key);
        return injectDirectEvent('keydown', key);
      }
      return true;
    },
    simulateKeyUp: function(key) {
      if (this.pressedKeys.has(key)) {
        this.pressedKeys.delete(key);
        return injectDirectEvent('keyup', key);
      }
      return true;
    },
    clearAllKeys: function() {
      const keys = Array.from(this.pressedKeys);
      keys.forEach(key => this.simulateKeyUp(key));
    }
  };
});

// Exposer les fonctions pour simuler l'appui et le relâchement de touches
contextBridge.exposeInMainWorld('pressKey', (key) => {
  if (window._gameKeyHandlers) return window._gameKeyHandlers.simulateKeyDown(key);
  return false;
});

contextBridge.exposeInMainWorld('releaseKey', (key) => {
  if (window._gameKeyHandlers) return window._gameKeyHandlers.simulateKeyUp(key);
  return false;
});

function getKeyInfo(key) {
  const keyMap = {
    'a': { code: 'KeyA', keyCode: 65 }, 'b': { code: 'KeyB', keyCode: 66 },
    'c': { code: 'KeyC', keyCode: 67 }, 'd': { code: 'KeyD', keyCode: 68 },
    'e': { code: 'KeyE', keyCode: 69 }, 'f': { code: 'KeyF', keyCode: 70 },
    'g': { code: 'KeyG', keyCode: 71 }, 'h': { code: 'KeyH', keyCode: 72 },
    'i': { code: 'KeyI', keyCode: 73 }, 'j': { code: 'KeyJ', keyCode: 74 },
    'k': { code: 'KeyK', keyCode: 75 }, 'l': { code: 'KeyL', keyCode: 76 },
    'm': { code: 'KeyM', keyCode: 77 }, 'n': { code: 'KeyN', keyCode: 78 },
    'o': { code: 'KeyO', keyCode: 79 }, 'p': { code: 'KeyP', keyCode: 80 },
    'q': { code: 'KeyQ', keyCode: 81 }, 'r': { code: 'KeyR', keyCode: 82 },
    's': { code: 'KeyS', keyCode: 83 }, 't': { code: 'KeyT', keyCode: 84 },
    'u': { code: 'KeyU', keyCode: 85 }, 'v': { code: 'KeyV', keyCode: 86 },
    'w': { code: 'KeyW', keyCode: 87 }, 'x': { code: 'KeyX', keyCode: 88 },
    'y': { code: 'KeyY', keyCode: 89 }, 'z': { code: 'KeyZ', keyCode: 90 },
    '0': { code: 'Digit0', keyCode: 48 }, '1': { code: 'Digit1', keyCode: 49 },
    '2': { code: 'Digit2', keyCode: 50 }, '3': { code: 'Digit3', keyCode: 51 },
    '4': { code: 'Digit4', keyCode: 52 }, '5': { code: 'Digit5', keyCode: 53 },
    '6': { code: 'Digit6', keyCode: 54 }, '7': { code: 'Digit7', keyCode: 55 },
    '8': { code: 'Digit8', keyCode: 56 }, '9': { code: 'Digit9', keyCode: 57 },
    ' ': { code: 'Space', keyCode: 32 }, 'Escape': { code: 'Escape', keyCode: 27 },
    'Enter': { code: 'Enter', keyCode: 13 }, 'Tab': { code: 'Tab', keyCode: 9 },
    'F11': { code: 'F11', keyCode: 122 }, 'Shift': { code: 'ShiftLeft', keyCode: 16 },
    'Control': { code: 'ControlLeft', keyCode: 17 }, 'Alt': { code: 'AltLeft', keyCode: 18 }
  };
  return keyMap[key] || { code: key, keyCode: key.charCodeAt(0) };
}

ipcRenderer.on('bitrate-settings-updated', (event, settings) => {
  try {
    if (settings.region) localStorage.setItem('region', settings.region);
    if (settings.bypassRestriction) localStorage.setItem('bypassRestriction', settings.bypassRestriction);
    if (settings.hostBitrate) localStorage.setItem('hostBitrate', settings.hostBitrate.toString());
    if (settings.playerBitrate) localStorage.setItem('playerBitrate', settings.playerBitrate.toString());
  } catch (error) {
    console.error('Erreur injection paramètres:', error);
  }
});