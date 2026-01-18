document.addEventListener('DOMContentLoaded', async () => {
    const licenseKeyInput = document.getElementById('licenseKey');
    const validateBtn = document.getElementById('validateBtn');
    const checkingResult = document.getElementById('checking-result');
    const inputForm = document.getElementById('license-input-form');
    const validResult = document.getElementById('valid-result');
    const invalidResult = document.getElementById('invalid-result');
    const invalidMessage = document.getElementById('invalid-message');

    // Afficher l'ID Hardware au chargement
    const hwid = await window.licenseAPI.getHardwareId();
    document.getElementById('hwid-value').textContent = hwid || "Non généré";

    validateBtn.addEventListener('click', async () => {
        const key = licenseKeyInput.value.trim();
        if (!key) return;

        console.log("Clic détecté, envoi...");
        
        // État visuel : Chargement
        inputForm.style.display = 'none';
        checkingResult.style.display = 'block';
        invalidResult.style.display = 'none';

        try {
            // Appel vers le Main Process
            const response = await window.licenseAPI.validateLicense(key);
            console.log("Réponse reçue:", response);

            checkingResult.style.display = 'none';

            if (response && response.valid) {
                validResult.style.display = 'block';
                // On laisse 1.5s pour voir le succès
                setTimeout(() => {
                    window.licenseAPI.signalLicenseValidated();
                }, 1500);
            } else {
                invalidResult.style.display = 'block';
                invalidMessage.textContent = response ? response.message : "Clé invalide";
            }
        } catch (e) {
            checkingResult.style.display = 'none';
            invalidResult.style.display = 'block';
            invalidMessage.textContent = "Erreur fatale de communication.";
        }
    });

    document.getElementById('retryBtn').onclick = () => {
        invalidResult.style.display = 'none';
        inputForm.style.display = 'block';
    };
});