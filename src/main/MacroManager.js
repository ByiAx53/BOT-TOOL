/**
 * MacroManager - Système de contrôle centralisé
 * Gère les mouvements aléatoires, le tir et les macros utilitaires.
 */
class MacroManager {
  constructor(mainWindow) {
    this.mainWindow = mainWindow;
    this.randomMovementActive = false;
    
    // Paramètres réglables (Comportement du Bot)
    this.settings = {
        move_intensity: 5.0,
        strafe_chance: 0.35,   // Chance de bouger latéralement (Q/D)
        jump_chance: 0.15,     // Chance de sauter (Espace)
        shoot_chance: 0.20,    // Chance de tirer pendant un mouvement
        min_move: 800,         // Durée mini appui (ms)
        max_move: 2200         // Durée maxi appui (ms)
    };

    this.centralMovementController = {
      isRunning: false,
      timeoutIds: []
    };
  }

  /**
   * Envoie le statut à l'interface avec la couleur BLEUE
   */
  updateUI() {
    if (this.mainWindow && this.mainWindow.window && this.mainWindow.window.webContents) {
      this.mainWindow.window.webContents.send('macro-status-change', { 
        active: this.randomMovementActive,
        color: '#007bff' 
      });
    }
  }

  /**
   * Point d'entrée principal pour les macros
   * ADAPTATION : Gère maintenant les objets ou les chaînes envoyées par mainViewWindow.js
   */
  executeMacro(data) {
    if (!this.mainWindow) return;

    // Déterminer l'ID de la macro qu'il s'agisse d'une chaîne ou d'un objet
    let macroId = (typeof data === 'object' && data !== null) ? data.macroId : data;
    
    // Sécurité : si undefined ou vide, on force le mode mouvement
    if (!macroId || macroId === 'undefined') macroId = 'macro4';

    console.log(`[MacroManager] Exécution demandée : ${macroId}`);

    switch (macroId) {
      case 'macro4': 
        this.toggleRandomMovements();
        break;
      case 'stop_all':
        this.stopRandomMovements();
        break;
      default:
        console.log('Macro non reconnue ou non implémentée:', macroId);
    }
  }

  /**
   * Active/Désactive la boucle de mouvement
   */
  toggleRandomMovements() {
    this.randomMovementActive = !this.randomMovementActive;
    
    this.updateUI();
    
    if (this.randomMovementActive) {
      console.log('--- DÉMARRAGE DU BOT ---');
      this.centralMovementController.isRunning = true;
      this.executeRandomMovementLoop();
    } else {
      this.stopRandomMovements();
    }
  }

  /**
   * Boucle logique principale
   */
  async executeRandomMovementLoop() {
    if (!this.randomMovementActive || !this.centralMovementController.isRunning) return;

    // Récupération des vues via le mainWindow (ton mainViewWindow.js possède 'this.views')
    let views = this.mainWindow.views || [];

    if (!views || views.length === 0) {
        const retryId = setTimeout(() => this.executeRandomMovementLoop(), 2000);
        this.centralMovementController.timeoutIds.push(retryId);
        return;
    }

    let keys = [];
    const moveRoll = Math.random();
    if (moveRoll < 0.65) keys.push('z'); 
    else if (moveRoll < 0.85) keys.push('s'); 
    
    if (Math.random() < this.settings.strafe_chance) {
        keys.push(Math.random() > 0.5 ? 'q' : 'd'); 
    }
    if (Math.random() < this.settings.jump_chance) keys.push(' '); 

    const shouldShoot = Math.random() < this.settings.shoot_chance;
    const duration = Math.floor(
        Math.random() * (this.settings.max_move - this.settings.min_move) + this.settings.min_move
    );

    this.dispatchToViews(views, keys, duration, shouldShoot);

    const pause = 200 + Math.random() * 600;
    const timeoutId = setTimeout(() => this.executeRandomMovementLoop(), duration + pause);
    this.centralMovementController.timeoutIds.push(timeoutId);
  }

  dispatchToViews(views, keys, duration, shouldShoot) {
    const keysJson = JSON.stringify(keys);
    
    views.forEach(view => {
      // On vérifie si c'est une BrowserView ou une webContent directement
      const wc = view.webContents || view; 
      
      if (wc && !wc.isDestroyed()) {
        wc.executeJavaScript(`
          (function() {
            const keys = ${keysJson};
            const shoot = ${shouldShoot};
            
            const eventTrigger = (type, k, isMouse = false) => {
                const target = document.activeElement || document.body;
                if(!isMouse) {
                    const e = new KeyboardEvent(type, {
                        key: k,
                        code: k === ' ' ? 'Space' : 'Key' + k.toUpperCase(),
                        keyCode: k === ' ' ? 32 : k.toUpperCase().charCodeAt(0),
                        bubbles: true,
                        cancelable: true
                    });
                    document.dispatchEvent(e);
                    target.dispatchEvent(e);
                } else {
                    const m = new MouseEvent(type, { 
                      bubbles: true, 
                      cancelable: true,
                      button: k,
                      clientX: window.innerWidth / 2,
                      clientY: window.innerHeight / 2
                    });
                    target.dispatchEvent(m);
                }
            };

            keys.forEach(k => eventTrigger('keydown', k));
            if(shoot) eventTrigger('mousedown', 0, true);

            setTimeout(() => {
                keys.forEach(k => eventTrigger('keyup', k));
                if(shoot) eventTrigger('mouseup', 0, true);
            }, ${duration});
          })();
        `).catch(() => {});
      }
    });
  }

  stopRandomMovements() {
    this.randomMovementActive = false;
    this.centralMovementController.isRunning = false;
    this.centralMovementController.timeoutIds.forEach(clearTimeout);
    this.centralMovementController.timeoutIds = [];
    this.updateUI();
    console.log('--- BOT ARRÊTÉ ---');
  }

  stopAll() {
    this.stopRandomMovements();
  }
}

module.exports = MacroManager;