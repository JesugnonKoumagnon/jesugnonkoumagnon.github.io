/* Shared behaviour: menu, scroll progress, tabs, filters, section highlight,
   counters, the Africa map and the page-by-page report reader. */
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const replay = el => { if (calm || !el) return; el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); };

  // Navigation: turns light once the page scrolls; progress bar; mobile menu
  const nav = $('.nav');
  const bar = $('.progress');
  const onScroll = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    if (nav) nav.classList.toggle('stuck', h.scrollTop > 24);
    if (bar) bar.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
  const menu = $('.menu');
  if (menu && nav) {
    const close = () => { nav.classList.remove('open'); document.body.classList.remove('menu-open'); menu.setAttribute('aria-expanded', 'false'); };
    menu.addEventListener('click', () => { const o = nav.classList.toggle('open'); document.body.classList.toggle('menu-open', o); menu.setAttribute('aria-expanded', String(o)); });
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    $$('.links a', nav).forEach(a => a.addEventListener('click', close));
  }

  // Tabs
  $$('[role=tablist]').forEach(list => {
    const tabs = $$('[role=tab]', list);
    const pick = (tab, focus) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) { p.hidden = !on; if (on) replay(p); }
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t));
      t.addEventListener('keydown', e => {
        const v = list.getAttribute('aria-orientation') === 'vertical';
        const next = v ? 'ArrowDown' : 'ArrowRight', prev = v ? 'ArrowUp' : 'ArrowLeft';
        if (e.key === next) { e.preventDefault(); pick(tabs[(i + 1) % tabs.length], true); }
        if (e.key === prev) { e.preventDefault(); pick(tabs[(i - 1 + tabs.length) % tabs.length], true); }
      });
    });
  });

  // Research filters and search
  const entries = $$('.entry[data-cat]');
  if (entries.length) {
    const chips = $$('.chip[data-f]');
    const q = $('#q');
    const empty = $('.empty');
    let f = 'all';
    chips.forEach(c => {
      const n = c.dataset.f === 'all' ? entries.length : entries.filter(e => e.dataset.cat.split(' ').includes(c.dataset.f)).length;
      const s = document.createElement('span'); s.className = 'n'; s.textContent = n; c.append(s);
    });
    const apply = () => {
      const term = (q && q.value || '').trim().toLowerCase();
      let shown = 0;
      entries.forEach(e => {
        const ok = (f === 'all' || e.dataset.cat.split(' ').includes(f)) && (!term || e.textContent.toLowerCase().includes(term));
        e.classList.toggle('hide', !ok);
        if (ok) { shown++; replay(e); }
      });
      chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.f === f)));
      if (empty) empty.style.display = shown ? 'none' : 'block';
    };
    chips.forEach(c => c.addEventListener('click', () => { f = c.dataset.f; apply(); }));
    if (q) q.addEventListener('input', apply);
  }

  // Highlight the section in view
  $$('[data-spy]').forEach(box => {
    const links = $$('a[href^="#"]', box);
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver(items => {
      items.forEach(it => {
        if (!it.isIntersecting) return;
        links.forEach(a => a.classList.remove('on'));
        const a = map.get(it.target.id);
        if (a) a.classList.add('on');
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    map.forEach((a, id) => { const t = document.getElementById(id); if (t) spy.observe(t); });
  });

  // Counters: final values are in the HTML and count up once when seen
  if (!calm) {
    const counter = new IntersectionObserver(items => {
      items.forEach(it => {
        if (!it.isIntersecting) return;
        counter.unobserve(it.target);
        const el = it.target, end = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0);
        const fmt = v => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
        const t0 = performance.now(), dur = 1200;
        const step = t => {
          const p = Math.min((t - t0) / dur, 1);
          el.textContent = fmt(end * (1 - (1 - p) ** 3));
          if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(end);
        };
        requestAnimationFrame(step);
      });
    }, { threshold: .6 });
    $$('[data-count]').forEach(el => counter.observe(el));
  }

  // Africa map
  const mapBox = $('#map');
  const A = window.AFRICA;
  if (mapBox && A) {
    const panel = $('#cpanel');
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${A.w} ${A.h}`);
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', 'Map of Africa showing where I have worked, researched and what my policy briefs cover');
    const paths = {};
    Object.entries(A.c).forEach(([code, c]) => {
      const p = document.createElementNS(svgNS, 'path');
      p.setAttribute('d', c.d);
      p.setAttribute('class', 'k' + c.k);
      const tt = document.createElementNS(svgNS, 'title'); tt.textContent = c.n; p.append(tt);
      if (c.k) {
        p.setAttribute('tabindex', '0');
        p.setAttribute('role', 'button');
        p.setAttribute('aria-label', c.n);
        p.addEventListener('click', () => show(code));
        p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(code); } });
      }
      paths[code] = p;
      svg.append(p);
    });
    const pin = document.createElementNS(svgNS, 'circle');
    pin.setAttribute('class', 'pin'); pin.setAttribute('r', '6');
    svg.append(pin);
    mapBox.prepend(svg);
    const show = code => {
      const c = A.c[code];
      Object.values(paths).forEach(p => p.classList.remove('sel'));
      paths[code].classList.add('sel');
      svg.append(paths[code]); svg.append(pin);
      pin.setAttribute('cx', c.x); pin.setAttribute('cy', c.y);
      const h = document.createElement('h3'); h.textContent = c.n;
      const k = document.createElement('p'); k.className = 'kind'; k.textContent = c.t;
      const ul = document.createElement('ul');
      ul.innerHTML = c.i.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('');
      panel.replaceChildren(h, k, ul);
      replay(panel);
    };
    $$('[data-country]').forEach(b => b.addEventListener('click', () => {
      $$('[data-country]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      show(b.dataset.country);
    }));
    show('SDN');
  }

  // Report readers
  $$('.viewer[data-dir]').forEach(v => {
    const dir = v.dataset.dir, n = +v.dataset.pages, name = v.dataset.name;
    const img = $('.page img', v), count = $('.count', v);
    const prev = $('.prev', v), next = $('.next', v), thumbs = $('.thumbs', v);
    const src = i => `${dir}/p${String(i).padStart(2, '0')}.jpg`;
    thumbs.innerHTML = Array.from({ length: n }, (_, i) =>
      `<button type="button" aria-label="Page ${i + 1}"><img src="${src(i + 1)}" alt="" loading="lazy" width="64" height="83"></button>`).join('');
    const tb = $$('button', thumbs);
    let cur = 1;
    const go = i => {
      cur = Math.max(1, Math.min(n, i));
      img.classList.add('fade');
      const pre = new Image();
      pre.onload = () => { img.src = pre.src; img.alt = `${name}, page ${cur} of ${n}`; img.classList.remove('fade'); };
      pre.src = src(cur);
      count.textContent = `Page ${cur} of ${n}`;
      prev.disabled = cur === 1; next.disabled = cur === n;
      tb.forEach((b, j) => b.setAttribute('aria-current', String(j + 1 === cur)));
      const t = tb[cur - 1];
      if (t) thumbs.scrollTo({ left: t.offsetLeft - thumbs.clientWidth / 2 + t.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' });
    };
    prev.addEventListener('click', () => go(cur - 1));
    next.addEventListener('click', () => go(cur + 1));
    tb.forEach((b, j) => b.addEventListener('click', () => go(j + 1)));
    v.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    });
    $$(`[data-goto="${v.id}"]`).forEach(a => a.addEventListener('click', e => {
      e.preventDefault(); go(+a.dataset.page); v.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
    }));
    go(1);
  });

  // Print button on the CV page
  const pr = $('#print');
  if (pr) pr.addEventListener('click', () => { try { window.print(); } catch (e) {} });
}
