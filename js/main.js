// Sepän paja – käynnistys
(() => {
  const S = window.S;

  function bootError(msg) {
    const el = document.createElement('div');
    el.id = 'boot-error';
    el.textContent = msg;
    document.body.appendChild(el);
  }

  function start() {
    if (!S || !S.init || !S.start) {
      bootError('Peliä ei voitu käynnistää: js/core.js puuttuu tai siinä on virhe.');
      return;
    }
    S.init();
    if (S.scenes && S.scenes.title) {
      S.setScene('title');
    } else {
      S.fatal('Aloitusnäkymä puuttuu: js/shop.js ei latautunut tai siinä on virhe.');
      console.error('[Tao & Tingi] S.scenes.title puuttuu.');
    }
    S.start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
