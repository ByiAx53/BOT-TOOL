const { contextBridge, ipcRenderer } = require('electron');

/**
 * Crée un wrapper pour les écouteurs d'événements
 * @param {string} eventName - Nom de l'événement
 * @returns {Function} - Fonction d'écoute d'événement
 */
function createEventListener(eventName) {
  return (callback) => {
    const eventHandler = (_, data) => callback(data);
    ipcRenderer.on(eventName, eventHandler);
    
    // Retourne une fonction pour supprimer l'écouteur
    return () => ipcRenderer.removeListener(eventName, eventHandler);
  };
}

// Définition de l'API combinée
const licenseAPI = {
  // --- VALIDATION ET STATUT DE LICENCE ---
  validateLicense: (licenseKey) => ipcRenderer.invoke('validate-license', licenseKey),
  getLicenseStatus: () => ipcRenderer.invoke('get-license-status'),
  getSavedLicense: () => ipcRenderer.invoke('get-saved-license'),
  getHardwareId: () => ipcRenderer.invoke('get-hardware-id'),
  getActivationDate: () => ipcRenderer.invoke('get-activation-date'),
  clearLicense: () => ipcRenderer.invoke('clear-license'),
  signalLicenseValidated: () => ipcRenderer.send('license-validated'),

  // --- GESTION DES MODES DE JEU ---
  isGameModeAvailable: (mode) => ipcRenderer.invoke('is-game-mode-available', mode),
  getAvailableGameModes: () => ipcRenderer.invoke('get-available-game-modes'),

  // --- GESTION DES MISES À JOUR ---
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  downloadUpdate: (updateInfo) => ipcRenderer.invoke('download-update', updateInfo),
  getVersionHistory: (limit = 5) => ipcRenderer.invoke('get-version-history', limit),

  // --- GESTION DES LANGUES ---
  changeLanguage: (language) => ipcRenderer.invoke('change-language', language),

  // --- ACTIONS SYSTÈME ET DIVERSES ---
  quitApp: () => ipcRenderer.send('quit-app'),
  openExternalLink: (url) => ipcRenderer.invoke('open-external-link', url),

  // --- ÉCOUTEURS D'ÉVÉNEMENTS (LICENCE) ---
  onLicenseResult: createEventListener('license-result'),
  onLicenseChecking: createEventListener('license-checking'),
  onLicenseError: createEventListener('license-error'),

  // --- ÉCOUTEURS D'ÉVÉNEMENTS (MISES À JOUR) ---
  onUpdateCheckResult: createEventListener('update-check-result'),
  onUpdateCheckError: createEventListener('update-check-error')
};

// Exposer l'API au processus Renderer (fenêtre de l'application)
contextBridge.exposeInMainWorld('licenseAPI', licenseAPI);