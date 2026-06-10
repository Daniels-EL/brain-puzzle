/* PWA install + offline support */

const Install = (() => {
  let deferredPrompt = null;
  const banner = () => document.getElementById('install-banner');
  const btn = () => document.getElementById('install-btn');
  const dismiss = () => document.getElementById('install-dismiss');

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
  }

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function showBanner() {
    const el = banner();
    if (!el || isStandalone()) return;
    if (localStorage.getItem('install-dismissed')) return;

    if (isIOS()) {
      el.querySelector('.install-text').textContent =
        'Tap Share → Add to Home Screen to play offline';
      el.classList.add('show');
    } else if (deferredPrompt) {
      el.querySelector('.install-text').textContent =
        'Install Brain Puzzle for offline play on the go';
      el.classList.add('show');
    }
  }

  async function install() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      banner()?.classList.remove('show');
      return;
    }
    if (isIOS()) showBanner();
  }

  function init() {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      showBanner();
    });

    window.addEventListener('appinstalled', () => {
      banner()?.classList.remove('show');
      deferredPrompt = null;
    });

    btn()?.addEventListener('click', install);
    dismiss()?.addEventListener('click', () => {
      localStorage.setItem('install-dismissed', '1');
      banner()?.classList.remove('show');
    });

    if (isIOS() && !isStandalone()) {
      setTimeout(showBanner, 2000);
    }
  }

  return { init, isStandalone };
})();

document.addEventListener('DOMContentLoaded', () => Install.init());
