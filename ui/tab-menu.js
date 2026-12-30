'use strict';
let currentTabMenu = null, tabMenuTarget = null;

function hideTabMenu() {
  if (currentTabMenu) currentTabMenu.hidden = true;
  currentTabMenu = tabMenuTarget = null;
}

function bindTabMenu(session) {
  const rtt = session.c.kind === 'rtt';
  if (!rtt && session.c.kind !== 'ps') return;
  session.tab.setAttribute('aria-haspopup', 'menu');
  session.tab.tabIndex = 0;
  const menu = $(rtt ? 'rttTabMenu' : 'psTabMenu');

  function show(x, y) {
    hideTabMenu();
    tabMenuTarget = session;
    currentTabMenu = menu;
    const live = session.state === 'live';
    if (rtt) {
      $('rttMenuTitle').textContent = session.tab.title;
      $('rttReset').disabled = session.c.mode !== 'probe' || !live;
      $('rttReconnect').disabled = !live;
      $('rttMenuNote').textContent = session.c.mode === 'attach' ? tr('附加模式：请在外部 IDE 中复位目标。') :
        live ? tr('复位目标 CPU 后恢复运行，不会擦写 Flash。') : tr('请先建立探针连接。');
    } else {
      $('psMenuTitle').textContent = session.tab.title;
      $('psOpenDirectory').disabled = !live;
      $('psMenuNote').hidden = live;
    }
    menu.hidden = false;
    menu.style.left = Math.max(2, Math.min(x, innerWidth - menu.offsetWidth - 3)) + 'px';
    menu.style.top = Math.max(2, Math.min(y, innerHeight - menu.offsetHeight - 3)) + 'px';
    menu.querySelector('button:not(:disabled)')?.focus();
  }

  session.tab.oncontextmenu = event => {
    event.preventDefault();
    event.stopPropagation();
    show(event.clientX, event.clientY);
  };
  session.tab.addEventListener('keydown', event => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      const bounds = session.tab.getBoundingClientRect();
      show(bounds.left, bounds.bottom);
    }
  });
}

function takeLiveTabMenuTarget() {
  const session = tabMenuTarget;
  hideTabMenu();
  return session && sessions.get(session.id) === session && session.state === 'live' ? session : null;
}

function rttAction(reset, event) {
  const bounds = event?.currentTarget?.getBoundingClientRect();
  const session = takeLiveTabMenuTarget();
  if (!session || session.c.kind !== 'rtt' || (reset && session.c.mode !== 'probe')) return;
  Aizen.shatter(bounds || session.tab, event);
  post(reset ? 'resetRtt' : 'reconnectRtt', {id: session.id});
}

document.addEventListener('DOMContentLoaded', () => {
  $('rttReset').onclick = event => rttAction(true, event);
  $('rttReconnect').onclick = event => rttAction(false, event);
  $('psOpenDirectory').onclick = () => {
    const session = takeLiveTabMenuTarget();
    if (session?.c.kind === 'ps') post('browsePowerShellDirectory', {id: session.id});
  };
  document.addEventListener('pointerdown', event => {
    if (currentTabMenu && !currentTabMenu.contains(event.target)) hideTabMenu();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && tabMenuTarget) {
      const session = tabMenuTarget;
      hideTabMenu();
      session.tab.focus();
      event.preventDefault();
    }
  });
  window.addEventListener('blur', hideTabMenu);
  window.addEventListener('resize', hideTabMenu);
});
