const { BrowserWindow, ipcMain, app } = require("electron");
const path = require("path");
const axios = require("axios");
const Store = require("electron-store");
const https = require("https");

class LicenseManager {
  constructor(options = {}) {
    this.mainWindow = null;
    this.options = {
      licenseServerUrl: "http://90.58.221.244/auth/activate.php", // URL de ton serveur XAMPP
      encryptionKey: "MA_CLE_SECURE_123",
      ...options,
    };

    // Initialisation sécurisée du Store
    try {
      this.store = new Store({
        name: 'license-data',
        encryptionKey: this.options.encryptionKey
      });
      this.store.get("test"); 
    } catch (e) {
      console.error("[LICENSE] Store corrompu détecté. Réinitialisation forcée...");
      this.store = new Store({ name: 'license-data' });
      this.store.clear(); 
    }

    this.initIPCListeners();
  }

  /**
   * LOGIQUE D'ACTIVATION
   */
  async activateLicense(licenseKey, hardwareId) {
    console.log(`[LICENSE] Tentative d'activation : ${licenseKey}`);
    try {
      const result = await this._apiCall(this.options.licenseServerUrl, {
        licenseKey: licenseKey,
        hardwareId: hardwareId
      });

      if (result && (result.valid || result.success)) {
        const licenseStatus = { 
            valid: true, 
            licenseKey, 
            hardwareId,
            expiry_date: result.expiry_date 
        };
        
        this.store.set("licenseKey", licenseKey);
        this.store.set("licenseStatus", licenseStatus);
        return licenseStatus;
      } else {
        return { valid: false, message: result.message || "Clé invalide" };
      }
    } catch (error) {
      console.error("[LICENSE ERROR]:", error);
      return { valid: false, message: "Serveur injoignable" };
    }
  }

  /**
   * Validation
   */
  async validateLicense(licenseKey, hardwareId) {
    return await this.activateLicense(licenseKey, hardwareId);
  }

  /**
   * VÉRIFICATION AU DÉMARRAGE (Locale + Serveur)
   */
  async checkBackground() {
    const status = this.store.get("licenseStatus");
    if (!status || !status.valid) return false;

    // 1. Vérification locale (Rapide)
    const now = new Date();
    if (status.expiry_date && now > new Date(status.expiry_date)) {
        console.log("[LICENSE] Expiration locale détectée.");
        this.store.clear();
        return false;
    }

    // 2. Vérification serveur (Pour voir si la clé a été bannie ou modifiée)
    try {
        const check = await this.validateLicense(status.licenseKey, status.hardwareId);
        if (!check.valid) {
            console.log("[LICENSE] Rejetée par le serveur.");
            this.store.clear();
            return false;
        }
        return true; 
    } catch (e) {
        // Si pas d'internet ou serveur crash, on fait confiance à la date locale
        console.log("[LICENSE] Serveur injoignable, maintien de la validité locale.");
        return true; 
    }
  }

  /**
   * Ouvre la fenêtre de licence
   */
  async showLicenseWindow() {
    if (this.mainWindow) return;

    this.mainWindow = new BrowserWindow({
      width: 500,
      height: 650,
      resizable: false,
      frame: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, "licensePreload.js"),
      },
    });

    await this.mainWindow.loadFile(path.join(__dirname, "licenseView.html"));
    this.mainWindow.show();

    return new Promise((resolve) => {
      ipcMain.once("license-validated", () => {
        if (this.mainWindow) {
          this.mainWindow.close();
          this.mainWindow = null;
        }
        resolve({ valid: true });
      });

      this.mainWindow.on("closed", () => {
        this.mainWindow = null;
        resolve(null);
      });
    });
  }

  /**
   * Initialise les IPC
   */
  initIPCListeners() {
    // Nettoyage des handlers existants
    const channels = ["validate-license", "get-license-status", "get-saved-license", "get-hardware-id"];
    channels.forEach(ch => ipcMain.removeHandler(ch));

    ipcMain.handle("validate-license", async (event, licenseKey) => {
      const hardwareId = await this.getOrCreateHardwareId();
      return await this.validateLicense(licenseKey, hardwareId);
    });

    ipcMain.handle("get-saved-license", () => this.store.get("licenseKey"));
    ipcMain.handle("get-hardware-id", () => this.getOrCreateHardwareId());
    ipcMain.handle("get-license-status", () => this.store.get("licenseStatus"));
  }

  async getOrCreateHardwareId() {
    let hwid = this.store.get("hardwareId");
    if (!hwid) {
      hwid = "HWID-" + Math.random().toString(36).substring(2, 15).toUpperCase();
      this.store.set("hardwareId", hwid);
    }
    return hwid;
  }

  async _apiCall(url, data) {
    try {
      const response = await axios.post(url, data, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 8000,
        httpsAgent: new https.Agent({ rejectUnauthorized: false })
      });
      return response.data;
    } catch (e) {
      console.error("[AXIOS ERROR]:", e.message);
      throw e;
    }
  }
}

module.exports = LicenseManager;