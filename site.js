// RAVN : remplit les boutons de téléchargement, les chiffres et la page des nouveautés à partir des fichiers publiés à côté,
// et anime la page. Ce qui vient de ces fichiers est posé en texte (textContent), jamais en HTML.
(() => {
  const doc = document.documentElement;
  doc.classList.add('js');
  const all = s => document.querySelectorAll(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const mo = n => (n / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + '\u00a0Mo';
  const jour = s => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/ /g, '\u00a0') : '';
  };
  const put = (sel, t) => { for (const e of all(sel)) e.textContent = t; };
  const json = f => fetch(f, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject(r.status)));
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  // version publiée : lien direct, taille, date, empreinte
  json('latest.json').then(j => {
    if (typeof j.version !== 'string') return;
    // l'exe ne se télécharge que depuis GitHub, en https
    if (/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/download\//.test(j.url)) for (const a of all('a[data-dl]')) a.href = j.url;
    put('[data-version]', j.version);
    put('[data-size]', mo(+j.size || 0));
    put('[data-date]', jour(j.date));
    put('[data-sha]', String(j.sha256 || ''));
    for (const e of all('[data-si-version]')) e.hidden = false;
  }).catch(() => {});

  // historique : nombre de versions, les dernières, et la frise des nouveautés
  const list = document.getElementById('versions');
  if (list || document.querySelector('[data-nb-versions],[data-dernieres]')) json('versions.json').then(vs => {
    if (!Array.isArray(vs) || !vs.length) return;
    put('[data-nb-versions]', String(vs.length));
    for (const ul of all('[data-dernieres]')) ul.replaceChildren(...vs.slice(0, 3).map(v => {
      const li = el('li');
      li.append(el('b', '', String(v.version)), el('span', '', jour(v.date)));
      return li;
    }));
    if (list) list.replaceChildren(...vs.map((v, i) => {
      const art = el('article', 'rel');
      const head = el('header');
      head.append(el('h2', '', 'RAVN ' + v.version));
      if (i === 0) head.append(el('span', 'tag', 'Dernière version'));
      head.append(el('span', 'dim', jour(v.date)));
      const ul = el('ul');
      for (const n of v.notes || []) ul.append(el('li', '', n));
      art.append(head, ul);
      return art;
    }));
  }).catch(() => {});

  for (const b of all('[data-copy]')) b.addEventListener('click', () => {
    const src = document.querySelector(b.dataset.copy);
    if (!src || !navigator.clipboard) return;
    navigator.clipboard.writeText(src.textContent.trim()).then(() => {
      const was = b.textContent;
      b.textContent = 'Copié';
      setTimeout(() => { b.textContent = was; }, 1600);
    });
  });

  // menu des petits écrans : se ferme en cliquant ailleurs, avec Échap ou en suivant un lien
  const menu = document.querySelector('.menu');
  if (menu) {
    document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
    for (const a of menu.querySelectorAll('a')) a.addEventListener('click', () => { menu.open = false; });
  }

  // apparitions : une seule fois, quand le bloc arrive à l'écran
  const rv = all('.rv');
  if ('IntersectionObserver' in window && !calm.matches) {
    const io = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    for (const e of rv) io.observe(e);
  } else for (const e of rv) e.classList.add('vu');

  // la fenêtre de l'app : un onglet par page, les images arrivent à la demande
  const tabs = document.getElementById('tabs'), vues = document.getElementById('vues');
  if (tabs && vues) {
    const btns = [...tabs.querySelectorAll('button')], imgs = [...vues.querySelectorAll('img')];
    const load = i => { const im = imgs[i]; if (im && im.dataset.src && !im.getAttribute('src')) im.src = im.dataset.src; };
    const show = i => {
      load(i);
      btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      imgs.forEach((im, k) => { im.classList.toggle('on', k === i); if (k === i) im.removeAttribute('aria-hidden'); else im.setAttribute('aria-hidden', 'true'); });
    };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => show(i));
      b.addEventListener('pointerenter', () => load(i));
    });
    tabs.addEventListener('keydown', e => {
      const i = btns.indexOf(document.activeElement);
      if (i < 0 || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      const n = (i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length;
      btns[n].focus();
      show(n);
      e.preventDefault();
    });
    tabs.hidden = false;
    show(0);
    // le reste se charge quand le navigateur n'a plus rien à faire
    const idle = window.requestIdleCallback || (f => setTimeout(f, 1500));
    addEventListener('load', () => idle(() => imgs.forEach((_, i) => load(i))));
  }

  // inclinaison à la souris des blocs en relief
  if (mouse.matches && !calm.matches) for (const box of all('[data-tilt]')) {
    const rx = +box.dataset.rx || 0, ry = +box.dataset.ry || 0;
    const inner = box.querySelector('.layers-in') || box;
    box.addEventListener('pointermove', e => {
      const r = box.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      inner.style.setProperty('--rx', (rx - y * 8).toFixed(2) + 'deg');
      inner.style.setProperty('--ry', (ry + x * 10).toFixed(2) + 'deg');
    });
    box.addEventListener('pointerleave', () => { inner.style.removeProperty('--rx'); inner.style.removeProperty('--ry'); });
  }

  // lueur qui suit la souris dans la mosaïque
  if (mouse.matches) for (const t of all('.tile')) t.addEventListener('pointermove', e => {
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    t.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });

  // l'overlay marque un point, une fois, quand on le voit
  const ov = document.getElementById('ov');
  if (ov) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => {
        if (es[0].isIntersecting) { ov.classList.add('go'); io.disconnect(); }
      }, { threshold: 0.6 });
      io.observe(ov);
    } else ov.classList.add('go');
  }
})();
