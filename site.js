// RAVN : remplit les boutons de téléchargement, les chiffres et la page des nouveautés à partir des fichiers publiés à côté,
// et anime la page. Ce qui vient de ces fichiers est posé en texte (textContent), jamais en HTML.
// Les styles passent par le CSSOM (style.setProperty), jamais par un attribut : la politique de sécurité du site l'interdit.
(() => {
  const doc = document.documentElement;
  doc.classList.add('js');
  const all = s => document.querySelectorAll(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const io = (cb, opt) => ('IntersectionObserver' in window ? new IntersectionObserver(cb, opt) : null);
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
    for (const e of all('[data-nb-versions]')) { e.dataset.cible = String(vs.length); e.textContent = String(vs.length); }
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

  // barre du haut : une pastille de verre dès qu'on descend
  let tick = 0;
  const bar = () => { tick = 0; doc.classList.toggle('defile', scrollY > 24); };
  addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(bar); }, { passive: true });
  bar();

  // menu des petits écrans : se ferme en cliquant ailleurs, avec Échap ou en suivant un lien
  const menu = document.querySelector('.menu');
  if (menu) {
    document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
    for (const a of menu.querySelectorAll('a')) a.addEventListener('click', () => { menu.open = false; });
  }

  // la phrase de confiance, coupée en mots pour qu'ils s'allument un par un au défilement
  for (const p of all('[data-mots]')) {
    const cut = (node, metal) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const part of n.textContent.split(/(\s+)/)) {
            if (!part) continue;
            frag.append(/\s/.test(part) ? document.createTextNode(part) : el('span', metal ? 'm metal' : 'm', part));
          }
          n.replaceWith(frag);
        } else if (n.nodeType === 1) {
          const m = n.classList.contains('metal');
          if (m) n.classList.remove('metal');
          cut(n, metal || m);
        }
      }
    };
    cut(p, false);
  }

  // apparitions : une seule fois, quand le bloc arrive à l'écran
  const rv = all('.rv');
  const seen = io(es => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add('vu'); seen.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
  if (seen && !calm.matches) for (const e of rv) seen.observe(e);
  else for (const e of rv) e.classList.add('vu');

  // les chiffres comptent jusqu'à leur valeur, une fois
  const count = e => {
    const to = () => +(e.dataset.cible || e.dataset.depart) || 0;
    e.dataset.depart = e.textContent.trim();
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 1300);
      e.textContent = String(Math.round(to() * (1 - Math.pow(1 - k, 4))));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const nums = all('[data-compte]');
  const cio = io(es => { for (const e of es) if (e.isIntersecting) { cio.unobserve(e.target); count(e.target); } }, { threshold: 0.6 });
  if (cio && !calm.matches) for (const e of nums) cio.observe(e);

  // l'app page par page : la page lue au milieu de l'écran s'affiche dans la fenêtre
  const steps = [...all('#steps > li')], vues = document.getElementById('vues');
  if (steps.length && vues) {
    const imgs = [...vues.querySelectorAll('img')];
    const load = i => { const im = imgs[i]; if (im && im.dataset.src && !im.getAttribute('src')) im.src = im.dataset.src; };
    let cur = 0;
    const show = i => {
      if (i === cur) return;
      cur = i;
      load(i);
      steps.forEach((s, k) => s.classList.toggle('on', k === i));
      imgs.forEach((im, k) => { im.classList.toggle('on', k === i); if (k === i) im.removeAttribute('aria-hidden'); else im.setAttribute('aria-hidden', 'true'); });
    };
    imgs.forEach((im, k) => { if (k) im.setAttribute('aria-hidden', 'true'); });
    const sio = io(es => {
      for (const e of es) if (e.isIntersecting) show(+e.target.dataset.vue || 0);
    }, { rootMargin: '-52% 0px -46% 0px' });
    if (sio) for (const s of steps) sio.observe(s);
    // les images suivantes arrivent quand la fenêtre approche
    const near = io(es => { if (es[0].isIntersecting) { imgs.forEach((_, i) => load(i)); near.disconnect(); } }, { rootMargin: '600px 0px' });
    if (near) near.observe(vues); else imgs.forEach((_, i) => load(i));
  }

  if (mouse.matches && !calm.matches) {
    // les morceaux éclatés suivent la souris
    const ec = document.getElementById('eclate');
    if (ec) {
      const inner = ec.querySelector('.eclate-in');
      ec.addEventListener('pointermove', e => {
        const r = ec.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        inner.style.setProperty('--rx', (16 - y * 9).toFixed(2) + 'deg');
        inner.style.setProperty('--ry', (-10 + x * 14).toFixed(2) + 'deg');
      });
      ec.addEventListener('pointerleave', () => { inner.style.removeProperty('--rx'); inner.style.removeProperty('--ry'); });
    }
    // l'overlay penche vers la souris
    const ov = document.getElementById('ov');
    if (ov) {
      const box = ov.closest('.live') || ov;
      box.addEventListener('pointermove', e => {
        const r = box.getBoundingClientRect();
        ov.style.setProperty('--rx', (((e.clientY - r.top) / r.height - 0.5) * -8).toFixed(2) + 'deg');
        ov.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 10).toFixed(2) + 'deg');
      });
      box.addEventListener('pointerleave', () => { ov.style.removeProperty('--rx'); ov.style.removeProperty('--ry'); });
    }
    // les grands boutons attirent un peu la souris
    for (const b of all('[data-aimant]')) {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--tx', ((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1) + 'px');
        b.style.setProperty('--ty', ((e.clientY - r.top - r.height / 2) * 0.22).toFixed(1) + 'px');
      });
      b.addEventListener('pointerleave', () => { b.style.removeProperty('--tx'); b.style.removeProperty('--ty'); });
    }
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
    const oio = io(es => { if (es[0].isIntersecting) { ov.classList.add('go'); oio.disconnect(); } }, { threshold: 0.6 });
    if (oio) oio.observe(ov); else ov.classList.add('go');
  }
})();
