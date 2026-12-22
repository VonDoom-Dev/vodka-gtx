/* VODKA-GTX • progressive enhancement; no requests, storage, analytics or dependencies. */
(() => {
  'use strict';
  function main() {
    const doc = document;
    const root = doc.documentElement;
    if (root.dataset.gtxUi === 'ready') return;
    const one = (selector, scope = doc) => scope.querySelector(selector);
    const all = (selector, scope = doc) => Array.from(scope.querySelectorAll(selector));
    const narrow = matchMedia('(max-width: 760px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const listenQuery = (query, fn) => query.addEventListener ? query.addEventListener('change', fn) : query.addListener(fn);
    const focus = el => { try { el.focus({ preventScroll: true }); } catch { el.focus(); } };
    let serial = 0;
    const ensureId = (el, prefix) => {
      if (!el.id) {
        let id;
        do { id = 'gtx-' + prefix + '-' + (++serial); } while (doc.getElementById(id));
        el.id = id;
      }
      return el.id;
    };
    const byHash = hash => {
      try { return doc.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; }
    };

    // Disclosure navigation, not a modal: normal Tab order and no focus trap.
    const toggle = one('[data-menu-toggle]');
    const menu = one('[data-menu]');
    if (toggle && menu) {
      toggle.setAttribute('aria-controls', ensureId(menu, 'nav'));
      let open = false;
      function revealMenu(value, returnFocus = false) {
        open = narrow.matches && value;
        root.dataset.menuOpen = String(open);
        toggle.setAttribute('aria-expanded', String(open));
        menu.hidden = narrow.matches && !open;
        if (returnFocus && narrow.matches) focus(toggle);
      }
      toggle.addEventListener('click', () => revealMenu(!open));
      doc.addEventListener('keydown', e => {
        if (open && e.key === 'Escape') { e.preventDefault(); revealMenu(false, true); }
      });
      doc.addEventListener('click', e => {
        if (!open || !(e.target instanceof Element)) return;
        const link = e.target.closest('a[href]');
        if (link && menu.contains(link)) {
          // Don't leave keyboard focus inside a collapsed menu.
          const h = link.getAttribute('href');
          if (h && h.startsWith('#')) {
            const dest = byHash(h);
            if (dest && !menu.contains(dest)) {
              if (!dest.hasAttribute('tabindex')) dest.tabIndex = -1;
              focus(dest);
            }
          }
          revealMenu(false);
        } else if (!menu.contains(e.target) && !toggle.contains(e.target)) revealMenu(false);
      });
      listenQuery(narrow, () => revealMenu(false, narrow.matches && menu.contains(doc.activeElement)));
      revealMenu(false);
    }

    // Upgrade only a complete set. Otherwise leave every panel visible.
    const tabs = all('[data-preview]');
    const panels = all('[data-preview-panel]');
    const tablist = tabs[0]?.closest('[data-preview-tabs], [role="tablist"]') || tabs[0]?.parentElement;
    const panelFor = t => panels.find(p => p.dataset.previewPanel === t.dataset.preview);
    if (tabs.length >= 2 && panels.length === tabs.length && tablist &&
        new Set(panels.map(p => p.dataset.previewPanel)).size === tabs.length &&
        new Set(tabs.map(t => t.dataset.preview)).size === tabs.length &&
        tabs.every(t => tablist.contains(t) && panelFor(t))) {
      tablist.setAttribute('role', 'tablist');
      const syncOrientation = () => tablist.setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
      listenQuery(narrow, syncOrientation); syncOrientation();
      if (!tablist.hasAttribute('aria-label') && !tablist.hasAttribute('aria-labelledby'))
        tablist.setAttribute('aria-label', 'Interface preview');
      const choose = (selected, keyboard = false) => {
        for (const t of tabs) {
          const active = selected === t;
          t.classList.toggle('is-active', active);
          t.tabIndex = active ? 0 : -1;
          t.setAttribute('aria-selected', String(active));
          const p = panelFor(t);
          p.classList.toggle('is-active', active);
          p.hidden = !active;
        }
        if (keyboard) focus(selected);
      };
      for (const [i,t] of tabs.entries()) {
        const panel = panelFor(t);
        t.setAttribute('role', 'tab');
        t.setAttribute('aria-controls', ensureId(panel, 'panel'));
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', ensureId(t, 'tab'));
        if (!panel.hasAttribute('tabindex')) panel.tabIndex = 0;
        t.addEventListener('click', e => { e.preventDefault(); choose(t); });
        t.addEventListener('keydown', e => {
          if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
          const vertical = tablist.getAttribute('aria-orientation') === 'vertical';
          const rtl = !vertical && getComputedStyle(tablist).direction === 'rtl';
          const next = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
          const prev = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
          const n = e.key === next ? i + 1 : e.key === prev ? i - 1
            : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
          if (n === null) return;
          e.preventDefault(); choose(tabs[(n + tabs.length) % tabs.length], true);
        });
      }
      const hashTab = () => {
        const target = byHash(location.hash);
        return target && tabs.find(t => t === target || panelFor(t).contains(target));
      };
      choose(hashTab() || tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);
      window.addEventListener('hashchange', () => { const t = hashTab(); if (t) choose(t); });
    }

    // Content is visible without JS/IO. Never fade already-visible text on startup
    // or strand keyboard/anchor targets behind a reveal animation.
    const reveals = all('[data-reveal]');
    let observer;
    function observeReveals() {
      observer?.disconnect();
      if (reduced.matches || !('IntersectionObserver' in window)) {
        reveals.forEach(el => { el.dataset.revealed = 'true'; }); return;
      }
      observer = new IntersectionObserver(entries => {
        for (const e of entries) if (e.isIntersecting) {
          e.target.dataset.revealed = 'true'; observer.unobserve(e.target);
        }
      }, { rootMargin: '0px 0px 48px 0px', threshold: 0 });
      for (const el of reveals) {
        if (el.dataset.revealed === 'true' || el.getBoundingClientRect().top <= innerHeight)
          el.dataset.revealed = 'true';
        else { el.dataset.revealed = 'pending'; observer.observe(el); }
      }
    }
    const showTarget = el => {
      while (el && el !== doc) { if (el.hasAttribute?.('data-reveal')) {
        el.dataset.revealed = 'true'; observer?.unobserve(el);
      } el = el.parentElement; }
    };
    doc.addEventListener('focusin', e => showTarget(e.target));
    window.addEventListener('hashchange', () => showTarget(byHash(location.hash)));
    observeReveals(); showTarget(byHash(location.hash)); listenQuery(reduced, observeReveals);

    // One animation-frame update per scroll: only actual nav sections and the meter.
    const meter = one('[data-scroll-progress]');
    const nav = all('[data-menu] a[href^="#"], header nav a[href^="#"]')
      .map(a => [a, byHash(a.getAttribute('href'))]).filter(([,target]) => target);
    let queued = 0;
    function updateScroll() {
      queued = 0;
      const total = Math.max(0, root.scrollHeight - innerHeight);
      const ratio = total ? Math.max(0, Math.min(1, scrollY / total)) : 0;
      if (meter) meter.style.transform = 'scaleX(' + ratio + ')';
      if (!nav.length) return;
      const y = Math.min(180, innerHeight * 0.32);
      let active = null, edge = -Infinity, last = null, furthest = -Infinity;
      for (const [,section] of nav) {
        const top = section.getBoundingClientRect().top;
        if (top < y && top >= edge) { active = section; edge = top; }
        if (top > furthest) { last = section; furthest = top; }
      }
      if (total && scrollY >= total - 2) active = last;
      for (const [a,section] of nav) {
        if (section === active) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    }
    const scheduleScroll = () => { if (!queued) queued = requestAnimationFrame(updateScroll); };
    if (meter || nav.length) {
      window.addEventListener('scroll', scheduleScroll, { passive: true });
      window.addEventListener('resize', scheduleScroll, { passive: true });
      window.addEventListener('load', scheduleScroll, { once: true });
      updateScroll();
    }

    // Move only decorative artwork and only on a fine pointer. No global
    // pointer listener, per-frame timer, touch handling or permission prompts.
    const art = one('[data-parallax]');
    if (art) {
      const area = art.parentElement;
      let frame = 0, x = 0, y = 0;
      const reset = () => {
        cancelAnimationFrame(frame); frame = 0;
        art.style.setProperty('--parallax-x', '0px');
        art.style.setProperty('--parallax-y', '0px');
      };
      const move = e => {
        if (e.pointerType === 'touch') return;
        x = e.clientX; y = e.clientY;
        if (!frame) frame = requestAnimationFrame(() => {
          frame = 0;
          const rect = area.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const axis = (p, start, length) => Math.max(-1, Math.min(1, (p-start)/length*2-1));
          art.style.setProperty('--parallax-x', (4*axis(x,rect.left,rect.width)).toFixed(2) + 'px');
          art.style.setProperty('--parallax-y', (3*axis(y,rect.top,rect.height)).toFixed(2) + 'px');
        });
      };
      const syncMotion = () => {
        area.removeEventListener('pointermove', move); area.removeEventListener('pointerleave', reset); reset();
        if (fine.matches && !narrow.matches && !reduced.matches) {
          area.addEventListener('pointermove', move, { passive: true });
          area.addEventListener('pointerleave', reset);
        }
      };
      listenQuery(fine,syncMotion); listenQuery(narrow,syncMotion); listenQuery(reduced,syncMotion); syncMotion();
    }
    root.classList.add('js'); root.dataset.gtxUi = 'ready';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main, { once: true });
  else main();
})();
