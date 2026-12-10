/** Popup-terugkeer voor MSAL v5: geef de respons door aan het hoofdvenster en sluit. */
import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge';

broadcastResponseToMainFrame().catch(() => {
  const el = document.getElementById('msg');
  if (el) el.textContent = 'Inloggen is niet gelukt. Je kunt dit venster sluiten en het opnieuw proberen.';
});
