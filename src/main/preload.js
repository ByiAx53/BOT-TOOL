const { contextBridge, ipcRenderer } = require('electron');

// --- BLOC D'OPTIMISATION ARRIÈRE-PLAN (CONSERVÉ TEL QUEL) ---
try {
    Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
    Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });

    setInterval(() => {
        ipcRenderer.send('enable-background-mode'); 
    }, 30000); 

    console.log('[PRELOAD] Optimisations Always-Active injectées');
} catch (e) {
    console.error('[PRELOAD] Erreur optimisation:', e);
}
// -----------------------------------------------------------------

contextBridge.exposeInMainWorld('electronAPI', {
  // --- SYSTÈME DE LICENCE ---
  validateLicense: (key) => ipcRenderer.invoke('validate-license', key),
  getLicenseStatus: () => ipcRenderer.invoke('get-license-status'),
  getSavedLicense: () => ipcRenderer.invoke('get-saved-license'),
  getHardwareId: () => ipcRenderer.invoke('get-hardware-id'),
  clearLicense: () => ipcRenderer.invoke('clear-license'),
  
  onLicenseChecking: (callback) => ipcRenderer.on('license-checking', callback),
  onLicenseResult: (callback) => ipcRenderer.on('license-result', (event, data) => callback(data)),
  onLicenseError: (callback) => ipcRenderer.on('license-error', (event, data) => callback(data)),
  
  licenseValidated: () => ipcRenderer.send('license-validated'),
  quitApp: () => ipcRenderer.send('quit-app'),

  // --- API DE SESSION & NAVIGATION ---
  startSession: (config) => ipcRenderer.send('start-session', config),
  onUpdateViewCount: (callback) => ipcRenderer.on('update-view-count', callback),
  notifyScroll: (scrollPos) => ipcRenderer.send('sync-scroll', scrollPos),
  
  // --- MACROS & BOT ---
  executeMacro: (macroId) => ipcRenderer.send('execute-macro', macroId),
  toggleMacro: (data) => ipcRenderer.send('toggle-macro', data),
  
  /**
   * onMacroStatusChange
   * Reçoit l'état (active true/false) et la couleur (Bleu) du MacroManager
   */
  onMacroStatusChange: (callback) => ipcRenderer.on('macro-status-change', (event, data) => callback(data)),
  onBotStatus: (callback) => ipcRenderer.on('notify-bot-status', (event, data) => callback(data)),
  
  // --- SCROLL & CONTENANT ---
  sendScrollPosition: (position) => ipcRenderer.send('sync-scroll', position),
  sendWheelScroll: (delta) => ipcRenderer.send('wheel-scrolled', delta),
  sendKeyboardScroll: (data) => ipcRenderer.send('keyboard-scroll', data),
  onSetContainerSize: (callback) => ipcRenderer.on('set-container-size', (event, data) => callback(data)),
  
  // --- PANNEAUX & RÉGLAGES ---
  
  /**
   * openMovePanel
   * Lié au bouton "Mouvements". Envoie 'macro4' au processus principal.
   */
  openMovePanel: () => ipcRenderer.send('execute-macro', 'macro4'),
  
  openSyncPanel: () => ipcRenderer.send('open-sync-panel'),
  openSettings: () => ipcRenderer.send('open-settings'),

  sendBitrateSettings: (settings) => ipcRenderer.send('update-bitrate-settings', settings),
  reloadAllViews: () => ipcRenderer.send('reload-all-views'),
  
  getCurrentSettings: (callback) => {
    ipcRenderer.once('current-settings', (event, settings) => callback(settings));
    ipcRenderer.send('get-current-settings');
  },
  closeWindow: () => ipcRenderer.send('close-current-window')
});