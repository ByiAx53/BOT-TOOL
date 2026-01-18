// 1. DÉFINITION DES MODULES
const { app, BrowserWindow, ipcMain, Menu, powerSaveBlocker } = require('electron'); 
const path = require('path');
const { spawn } = require('child_process');
const { autoUpdater } = require("electron-updater");

// --- MODIFICATION ICI : FORCE L'UTILISATION DU BON FICHIER ---
// On utilise './MacroManager.js' pour être certain de ne pas charger 'macro.js' par erreur
const MacroManager = require('./MacroManager.js'); 
let macroManager = null;
// ---------------------------------------

/**
 * CONFIGURATION AUTO-UPDATE
 */
autoUpdater.on('update-downloaded', () => {
    console.log('Mise à jour prête ! Elle s\'installera au redémarrage.');
});

/**
 * OPTIMISATION CHROME / CHROMIUM
 */
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-priority-management');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-features', 'OccludedWindowPaused,CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('ignore-gpu-blacklist');
app.commandLine.appendSwitch('disable-frame-rate-limit');

/**
 * OPTIMISATION BAS NIVEAU (Windows)
 */
if (process.platform === 'win32') {
    try {
        require('os').setPriority(process.pid, -10); 
    } catch(e) {}
}

const blockerId = powerSaveBlocker.start('prevent-app-suspension');

const scriptPath = app.isPackaged 
    ? path.join(process.resourcesPath, 'BOTBO7.exe') 
    : path.join(__dirname, 'BOTBO7.exe');

// 2. IMPORT DES MODULES LOCAUX
const SelectionWindow = require(path.join(__dirname, 'selectionWindow.js'));
const MainViewModule = require(path.join(__dirname, 'mainViewWindow.js'));
const createMainViewWindow = MainViewModule.createMainViewWindow;

// 3. IMPORT DU MANAGER DE LICENCE
const LicenseManagerPath = path.join(__dirname, '..', 'license', 'licenseManager.js');
const LicenseManager = require(LicenseManagerPath);

// 4. INITIALISATION DES VARIABLES GLOBALES
let selectionWindow = null;
let mainViewWindow = null;
let autoMoveWindow = null; 
let pythonProcess = null;
let licenseManager = new LicenseManager();

Menu.setApplicationMenu(null);

async function startApp() {
    console.log("[SYSTEM] Initialisation de la vérification de licence...");
    try {
        if (licenseManager.initIPCListeners) licenseManager.initIPCListeners();
        const isStillValid = await licenseManager.checkBackground();
        if (isStillValid) {
            launchMainLogic();
        } else {
            const result = await licenseManager.showLicenseWindow();
            if (result && result.valid) {
                launchMainLogic();
            } else {
                app.quit();
            }
        }
    } catch (error) {
        console.error("[CRITICAL] Erreur check sécurité:", error);
        app.quit();
    }
}

function launchMainLogic() {
    setupIPCHandlers();
    createSelectionWindow();
}

function createSelectionWindow() {
    selectionWindow = new SelectionWindow();
    if (selectionWindow.window) {
        selectionWindow.window.setMenuBarVisibility(false);
        const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');
        selectionWindow.window.setIcon(iconPath);
        if (selectionWindow.window.webContents) {
            selectionWindow.window.webContents.setBackgroundThrottling(false);
        }
    }
    selectionWindow.window.on('closed', () => { selectionWindow = null; });
}

function createAutoMoveWindow() {
    if (autoMoveWindow) { autoMoveWindow.focus(); return; }
    autoMoveWindow = new BrowserWindow({
        width: 600, height: 750,
        title: "Configuration Auto-Movement",
        backgroundColor: '#0f0f0f',
        icon: path.join(__dirname, '..', 'build', 'icon.ico'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
            backgroundThrottling: false 
        }
    });
    autoMoveWindow.loadFile(path.join(__dirname, 'automove.html'));
    autoMoveWindow.webContents.setBackgroundThrottling(false);
    autoMoveWindow.on('closed', () => { autoMoveWindow = null; });
}

function startPythonBot(numPads, config = null) {
    if (pythonProcess) stopPythonBot();
    const pads = (numPads !== undefined && numPads !== null) ? numPads.toString() : "1";
    let args = [pads];
    
    pythonProcess = spawn(scriptPath, args, {
        cwd: path.dirname(scriptPath),
        shell: false,
        detached: true,
        windowsHide: true,
        env: { ...process.env, __COMPAT_LAYER: 'HighPrivilege' }
    });

    pythonProcess.stdout.on('data', (data) => console.log(`[BOT]: ${data.toString()}`));
    pythonProcess.stderr.on('data', (data) => console.error(`[BOT-ERROR]: ${data.toString()}`));
    pythonProcess.on('close', (code) => { 
        pythonProcess = null; 
    });
    pythonProcess.unref(); 
}

function stopPythonBot() {
    if (pythonProcess) {
        if (process.platform === 'win32') {
            spawn("taskkill", ["/pid", pythonProcess.pid, "/f", "/t"]);
        } else {
            pythonProcess.kill();
        }
        pythonProcess = null;
    }
}

function setupIPCHandlers() {
    ipcMain.on('enable-background-mode', () => {
        if (!powerSaveBlocker.isStarted(blockerId)) {
            powerSaveBlocker.start('prevent-app-suspension');
        }
    });

    ipcMain.on('start-session', (event, config) => {
        global.currentSessionConfig = config; 
        mainViewWindow = createMainViewWindow(config); 
        
        if (mainViewWindow && mainViewWindow.webContents) {
            mainViewWindow.webContents.setBackgroundThrottling(false);
            mainViewWindow.setIcon(path.join(__dirname, '..', 'build', 'icon.ico'));
            
            // --- INITIALISATION DU MACRO MANAGER ---
            macroManager = new MacroManager(mainViewWindow);
            // ---------------------------------------
        }
        
        if (selectionWindow) selectionWindow.window.close();
    });

    // --- GESTION DES MACROS JS ---
    ipcMain.on('execute-macro', (event, macroId) => {
        if (macroManager) {
            // PROTECTION : On transforme les signaux vides ou 'undefined' en 'macro4'
            const targetMacro = (macroId && macroId !== 'undefined') ? macroId : 'macro4';
            
            // Appelle la méthode dans MacroManager.js
            macroManager.executeMacro(targetMacro);
        }
    });

    ipcMain.on('open-automove-panel', () => {
        createAutoMoveWindow();
    });

    ipcMain.on('toggle-macro', (event, data) => {
        if (data && data.enabled !== undefined) {
             if (data.enabled) {
                const numPads = (global.currentSessionConfig && global.currentSessionConfig.numBots) ? global.currentSessionConfig.numBots : 1;
                startPythonBot(numPads, data.config);
            } else {
                stopPythonBot();
            }
        }
    });

    ipcMain.on('reset-license', () => {
        licenseManager.store.clear();
        app.relaunch();
        app.exit();
    });
}

// Lancement
app.whenReady().then(() => {
    if (process.platform === 'win32') {
        app.setAppUserModelId("com.iax.services");
    }
    autoUpdater.checkForUpdatesAndNotify();
    startApp();
});

app.on('will-quit', () => {
    stopPythonBot();
    if (macroManager) macroManager.stopAll(); 
    if (powerSaveBlocker.isStarted(blockerId)) {
        powerSaveBlocker.stop(blockerId);
    }
});

app.on('window-all-closed', () => {
    stopPythonBot();
    if (process.platform !== 'darwin') app.quit();
});