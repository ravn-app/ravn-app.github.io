// RAVN : la démo. Une fenêtre de l'app faite de captures, où les onglets et les boutons principaux se cliquent.
// Les positions viennent de demo-vues.js ; les styles sont posés par le DOM (aucun style écrit dans le HTML).
(() => {
  const D = RAVN_DEMO, W = 1600, BAR = 84;
  const app = document.getElementById('app');
  const vp = document.getElementById('vp');
  const page = document.getElementById('page');
  const shot = document.getElementById('shot');
  const bar = document.getElementById('bar');
  const spots = document.getElementById('spots');
  const navSpots = document.getElementById('navspots');
  const title = document.getElementById('vue');
  const chips = document.getElementById('chips');
  const note = document.getElementById('note');
  if (!app || !D) return;
  app.hidden = false;
  const src = n => 'img/demo/' + n + '.webp';
  const loaded = new Set();
  const pre = n => { if (n && !loaded.has(n)) { loaded.add(n); const i = new Image(); i.src = src(n); } };
  let cur = '', back = 'accueil', timer = 0;

  const place = (el, s, h) => {
    el.style.left = (s[0] / W * 100) + '%';
    el.style.width = ((s[2] - s[0]) / W * 100) + '%';
    el.style.top = (s[1] / h * 100) + '%';
    el.style.height = ((s[3] - s[1]) / h * 100) + '%';
  };
  const button = (s, h) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'spot';
    b.setAttribute('aria-label', s[5]);
    b.title = s[5];
    place(b, s, h);
    b.addEventListener('pointerenter', () => pre(s[4]));
    b.addEventListener('focus', () => pre(s[4]));
    b.addEventListener('click', e => { e.stopPropagation(); s[4] ? go(s[4]) : say('Cette page se remplit en ligne, avec le clan du joueur : elle n\'est pas dans la démo.'); });
    return b;
  };
  const say = t => {
    note.textContent = t;
    note.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => note.classList.remove('on'), 2600);
  };

  // la barre du haut est la même partout : ses zones sont posées une fois
  for (const s of D.nav) navSpots.append(button(s, BAR));

  function go(n, keep) {
    const v = D.vues[n];
    if (!v) return;
    if (n === 'recherche') back = cur || 'accueil';
    cur = n;
    shot.src = src(n);
    shot.width = W;
    shot.height = v.h;
    shot.alt = 'RAVN, ' + v.t + ', avec les données d\'exemple de Nyxen';
    page.style.aspectRatio = W + ' / ' + v.h;
    bar.style.backgroundImage = 'url("' + src(n) + '")';
    spots.replaceChildren(...v.s.map(s => button(n === 'recherche' ? [s[0], s[1], s[2], s[3], back, s[5]] : s, v.h)));
    title.textContent = v.t;
    const base = { partie: 'parties', adversaire: 'adversaires' }[n] || n.split('-')[0];
    for (const c of chips.querySelectorAll('button')) c.setAttribute('aria-pressed', String(c.dataset.v === base));
    if (!keep) vp.scrollTo({ top: 0 });
    if (location.hash !== '#' + n) history.replaceState(null, '', '#' + n);
  }

  // un clic hors des zones : elles s'allument un instant, pour montrer ce qui se clique
  page.addEventListener('click', () => {
    app.classList.remove('hint');
    void app.offsetWidth;
    app.classList.add('hint');
    say('Dans la démo, les onglets et les boutons qui s\'allument se cliquent. Tout le reste marche dans l\'app.');
  });
  bar.addEventListener('click', () => { app.classList.remove('hint'); void app.offsetWidth; app.classList.add('hint'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur === 'recherche') go(back); });

  // accès direct, aussi pratique au téléphone
  const list = [['accueil', 'Accueil'], ['parties', 'Parties'], ['legendes', 'Légendes'], ['classe', 'Classé'], ['adversaires', 'Adversaires'], ['joueurs', 'Joueurs'], ['comparer', 'Comparer'], ['live', 'Live TikTok'], ['coffre', 'Coffre'], ['reglages', 'Réglages'], ['questions', 'Questions'], ['recherche', 'Recherche']];
  chips.replaceChildren(...list.map(([v, t]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.v = v;
    b.textContent = t;
    b.addEventListener('click', () => go(v));
    b.addEventListener('pointerenter', () => pre(v));
    return b;
  }));

  window.addEventListener('hashchange', () => { const h = decodeURIComponent(location.hash.slice(1)); if (D.vues[h] && h !== cur) go(h); });
  const first = decodeURIComponent(location.hash.slice(1));
  go(D.vues[first] ? first : 'accueil');
  // les pages voisines se chargent pendant qu'on regarde la première
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1200));
  idle(() => D.nav.forEach(s => pre(s[4])));
})();
