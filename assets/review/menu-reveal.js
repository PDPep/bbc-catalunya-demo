(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'bbcc-menu-reveal-v2';
  const root = document.documentElement;
  let running;
  const route = url => url.pathname.replace(/\/index\.html$/, '/') + url.search + url.hash;
  const limit = (n, max) => Math.min(max, Math.max(0, n));
  const size = () => ({
    w: Math.max(1, root.clientWidth), h: Math.max(1, root.clientHeight)
  });

  function origin(link) {
    const box = link.getBoundingClientRect();
    const {w, h} = size();
    return {
      l: limit(box.left, w) / w, r: limit(box.right, w) / w,
      t: limit(box.top, h) / h, b: limit(box.bottom, h) / h
    };
  }

  function reveal(point) {
    running?.cancel();
    const main = document.querySelector('main');
    if (reduced.matches || !main?.animate) return;
    const rect = main.getBoundingClientRect();
    const {w, h} = size();
    if (!rect.width || !rect.height) return;
    const l = limit(point.l * w - rect.left, rect.width);
    const r = Math.max(l + 1, limit(point.r * w - rect.left, rect.width));
    const t = limit(point.t * h - rect.top, rect.height);
    const b = Math.max(t + 1, limit(point.b * h - rect.top, rect.height));
    const entry = [t, Math.max(0, rect.width - r), Math.max(0, rect.height - b), l];
    const exit = [Math.max(0, -rect.top), 0, Math.max(0, rect.bottom - h), 0];
    const clip = (values, radius) => 'inset(' + values.map(n => n.toFixed(2) + 'px').join(' ') + ' round ' + radius + 'px)';
    const cx = (l + r) / 2, cy = (t + b) / 2;
    const dx = (point.l + point.r) * w / 2 - rect.left - cx;
    const dy = (point.t + point.b) * h / 2 - rect.top - cy;
    const pivot = cx + 'px ' + cy + 'px';
    running = main.animate([
      {clipPath: clip(entry, 9), opacity: .60, transform: 'translate(' + dx + 'px,' + dy + 'px) perspective(1200px) rotateY(-9deg) scale(.97)', transformOrigin: pivot},
      {clipPath: clip(exit, 0), opacity: 1, transform: 'perspective(1200px) rotateY(0deg) scale(1)', transformOrigin: pivot}
    ], {duration: 380, easing: 'cubic-bezier(.22,.74,.27,1)'});
  }

  function hashTarget(hash) {
    try { return hash && document.getElementById(decodeURIComponent(hash.slice(1))); }
    catch { return null; }
  }

  function settle(hash, keyboard = false) {
    const target = hashTarget(hash);
    if (target) {
      target.scrollIntoView({block: 'start', behavior: 'instant'});
      if (keyboard) {
        const temporary = !target.hasAttribute('tabindex');
        if (temporary) target.setAttribute('tabindex', '-1');
        target.focus({preventScroll:true});
        if (temporary) target.addEventListener('blur', () => target.removeAttribute('tabindex'), {once:true});
      }
    } else if (!hash) window.scrollTo({top: 0, behavior:'instant'});
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('#main-nav a[href], #workshop-nav a[href]');
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download') ||
        event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || reduced.matches) return;
    const url = new URL(link.href);
    if (!/^https?:$/.test(url.protocol) || url.origin !== location.origin) return;
    const point = origin(link);
    const from = new URL(location.href);
    const keyboard = event.detail === 0;
    if (route(url).split('#')[0] === route(from).split('#')[0]) {
      if (url.hash && !hashTarget(url.hash)) return;
      event.preventDefault();
      running?.cancel();
      if (url.hash !== from.hash) history.pushState(null, '', url.href);
      settle(url.hash, keyboard);
      reveal(point);
    } else {
      try { sessionStorage.setItem(key, JSON.stringify({route:route(url), at:Date.now(), point, keyboard})); }
      catch { /* the link still works when storage is disabled */ }
    }
  }, true);

  function arrival() {
    let item;
    try {
      item = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
    } catch { return; }
    if (!item || item.route !== route(new URL(location.href)) ||
        Date.now() - item.at > 15000 || reduced.matches) return;
    settle(location.hash, item.keyboard);
    reveal(item.point);
  }
  document.addEventListener('DOMContentLoaded', arrival, {once:true});
  window.addEventListener('pageshow', arrival);
  // Don't clip the content while the user is actively scrolling or going back.
  window.addEventListener('wheel', () => running?.cancel(), {passive:true});
  window.addEventListener('touchmove', () => running?.cancel(), {passive:true});
  window.addEventListener('pagehide', () => running?.cancel());
  window.addEventListener('popstate', () => running?.cancel());
  reduced.addEventListener?.('change', () => { if (reduced.matches) running?.cancel(); });
})();
