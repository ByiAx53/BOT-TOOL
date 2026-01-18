const { contextBridge, ipcRenderer } = require('electron');

/**
 * OPTIMISATION ARRIÈRE-PLAN
 * On demande à Electron d'empêcher la suspension du système tant que cette vue est active.
 * Note : Dans un preload, on communique généralement avec le Main Process pour cela.
 */
ipcRenderer.send('enable-background-mode');

/* ---------------------------------------------------------
   FONCTION POUR INJECTER LES PARAMÈTRES BETTERXCLOUD
   --------------------------------------------------------- */
function injectBetterXcloudSettings() {
  try {
    console.log("Injection des paramètres BetterXcloud");
    
    // Tes paramètres de qualité et de performance
    const settings = {
      "ui.imageQuality": 10,
      "ui.gameCard.waitTime.show": true,
      "ui.layout": "default",
      "game.fortnite.forceConsole": false,
      "block.tracking": true,
      "xhome.enabled": false,
      "block.features": [],
      "ui.hideSections": [],
      "audio.volume.booster.enabled": false,
      "ui.feedbackDialog.disabled": true,
      "stream.video.combineAudio": false,
      "nativeMkb.mode": "default",
      "loadingScreen.gameArt.show": false,
      "nativeMkb.forcedGames": [],
      "stream.video.codecProfile": "low",
      "ui.splashVideo.skip": true,
      "ui.reduceAnimations": true,
      "ui.systemMenu.hideHandle": true,
      "ui.streamMenu.simplify": false,
      "ui.hideScrollbar": false,
      "version.current": "6.4.6",
      "version.lastCheck": 1742417945,
      "mkb.enabled": false,
      "ui.controllerStatus.show": true,
      "version.latest": "6.4.6",
      "bx.locale": "fr-FR", // Changé en français pour toi
      "ui.controllerFriendly": false,
      "stream.locale": "default",
      "server.ipv6.prefer": false,
      "screenshot.applyFilters": false,
      "audio.mic.onPlaying": false,
      "mkb.cursor.hideIdle": false,
      "gameBar.position": "off",
      "loadingScreen.waitTime.show": true,
      "loadingScreen.rocket": "hide",
      "userAgent.profile": "default",
      "ui.theme": "default"
    };

    const streamSettings = {
      "controller.pollingRate": 4,
      "deviceVibration.mode": "off",
      "mkb.p1.preset.mappingId": -1,
      "keyboardShortcuts.preset.inGameId": -1,
      "audio.volume": 100,
      "video.player.type": "default",
      "video.maxFps": 60, // Augmenté pour la fluidité
      "video.player.powerPreference": "high-performance", // Forcer la performance
      "video.processing": "usm",
      "video.ratio": "16:9",
      "video.position": "center",
      "video.processing.sharpness": 0,
      "video.saturation": 100,
      "video.contrast": 100,
      "video.brightness": 100,
      "localCoOp.enabled": false,
      "deviceVibration.intensity": 50,
      "stats.showWhenPlaying": false,
      "stats.quickGlance.enabled": true,
      "stats.items": ["ping", "fps", "btr"],
      "stats.position": "top-right",
      "stats.textSize": "0.9rem",
      "stats.opacity.all": 60,
      "stats.opacity.background": 60,
      "stats.colors": false,
      "mkb.p1.slot": 1
    };

    localStorage.setItem("BetterXcloud", JSON.stringify(settings));
    localStorage.setItem("BetterXcloud.Stream", JSON.stringify(streamSettings));
    console.log("Paramètres injectés avec succès.");
  } catch (error) {
    console.error("Erreur injection localStorage:", error);
  }
}

/* ---------------------------------------------------------
   INJECTION DU SCRIPT ET LOGIQUE DE MAINTIEN ACTIF
   --------------------------------------------------------- */
window.addEventListener('DOMContentLoaded', () => {
    // Empêcher la mise en veille de Chromium pour cette fenêtre
    // Nécessite "backgroundThrottling: false" dans le mainViewWindow.js
    
    const url = window.location.href;
    if (url.includes('xbox.com') || url.includes('play')) {
        const scriptElem = document.createElement('script');
        scriptElem.id = 'better-x-cloud-script';
        
        // On utilise la version minifiée distante pour être toujours à jour
        scriptElem.src = "https://cdn.jsdelivr.net/gh/redphx/better-x-cloud@latest/dist/better-x-cloud.min.js";
        
        scriptElem.onload = () => {
            injectBetterXcloudSettings();
        };
        
        document.head.appendChild(scriptElem);
    }
});