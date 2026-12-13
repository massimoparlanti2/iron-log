if ('serviceWorker' in navigator) {
  // Quando arriva una nuova versione dell'app, la pagina si ricarica da sola una volta
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  });
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js');
      registration.update();
      // controlla gli aggiornamenti anche quando riapri l'app dal multitasking
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update();
      });
    } catch (_) {}
  });
}
