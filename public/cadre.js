'use strict';
// Dessin d'un tirage : partage par l'appli des invites et l'atelier des cadres.
const Cadre = (() => {
  const FONTS = { moderne: ['Moderne', 'Geist', 700, 0.96], elegante: ['Élégante', 'Elegante', 700, 0.92], manuscrite: ['Manuscrite', 'Manuscrite', 400, 1.3], retro: ['Rétro', 'Retro', 400, 0.88], festive: ['Festive', 'Festive', 400, 1.12], neon: ['Néon', 'Neon', 400, 0.8], pixel: ['Pixel', 'Pixel', 400, 0.56] };
  const PATTERNS = { uni: 'Uni', confettis: 'Confettis', pois: 'Pois', rayures: 'Rayures', coeurs: 'Cœurs', iris: 'Irisé', flocons: 'Flocons', guirlande: 'Guirlande', pull: 'Pull moche', sucre: 'Sucre d’orge', boules: 'Boules', paillettes: 'Paillettes', etoiles: 'Étoiles', sapins: 'Sapins', aurore: 'Aurore', memphis: 'Années 90', pixels: 'Pixels', vhs: 'VHS', animaux: 'Animaux', arcenciel: 'Arc-en-ciel', espace: 'Espace' };
  // Motif tricote, 8 mailles de large. d = couleur du decor, t = couleur du texte.
  const KNIT = ['d...d...', '.d.d.d.d', '..d...d.', '', '....t...', '...ttt..', '..ttttt.', '...ttt..', '..ttttt.', '.ttttttt', '....t...', '', '..d...d.', '.d.d.d.d', 'd...d...', '', '.tt.tt..', 'ttttttt.', 'ttttttt.', '.ttttt..', '..ttt...', '...t....', ''];
  // Petits dessins 8 bits : d = decor, t = texte, r = rouge, j = jaune.
  const SPRITES = [
    ['...j...', '...d...', '..ddd..', '..drd..', '.ddddd.', '.djddd.', 'ddddrdd', '...t...'],
    ['.r...r.', '..r.r..', 'jjjrjjj', 'jjjrjjj', 'rrrrrrr', 'jjjrjjj', 'jjjrjjj'],
    ['...t...', '.t.t.t.', '..ttt..', 'ttt.ttt', '..ttt..', '.t.t.t.', '...t...'],
  ];
  const fr = (id, label, bg, fg, deco, m, font, pattern) => ({ id: 'noel' + id, label, bg, fg, deco, m, font, pattern, on: true, text: true, images: {} });
  const PULL = fr('pull', 'Pull moche', '#b01c2e', '#ffffff', '#ffd35c', 140, 'retro', 'pull');
  const PACKS = [
    { id: 'classique', label: 'Traditionnel', hint: 'Sapin, guirlande et neige', frames: [
      fr('sapin', 'Sapin', '#0f3d2e', '#f7e8c3', '#d9b45f', 100, 'manuscrite', 'flocons'), fr('guirlande', 'Guirlande', '#8f1424', '#ffffff', '#ffd35c', 120, 'manuscrite', 'guirlande'),
      PULL, fr('neige', 'Neige', '#e6f2fa', '#17324d', '#8fbbdb', 90, 'elegante', 'flocons')] },
    { id: 'kitsch', label: 'Kitsch', hint: 'Trop de tout, et on assume', frames: [
      fr('sucre', 'Sucre d’orge', '#ffffff', '#c4122f', '#e0142f', 130, 'festive', 'sucre'), fr('boules', 'Boules à gogo', '#ff5fa8', '#ffffff', '#e0142f', 140, 'festive', 'boules'),
      fr('paillettes', 'Paillettes', '#8a5a12', '#fff6d6', '#f4c542', 130, 'manuscrite', 'paillettes'), PULL] },
    { id: 'moderne', label: 'Moderne', hint: 'Sobre et graphique', frames: [
      fr('minuit', 'Minuit', '#0c1430', '#ffffff', '#d9c08a', 100, 'moderne', 'etoiles'), fr('foret', 'Forêt', '#f4f4f1', '#1d3b34', '#2f6b5a', 120, 'moderne', 'sapins'),
      fr('aurore', 'Aurore', '#071226', '#ffffff', '#49f2b8', 90, 'moderne', 'aurore'), fr('galerie', 'Galerie', '#ffffff', '#111111', '#c4122f', 160, 'elegante', 'uni')] },
    { id: 'annees90', label: 'Années 90', hint: 'Cassettes, pixels et couleurs qui piquent', frames: [
      fr('memphis', 'Générique TV', '#5b2bd1', '#ffffff', '#2ad4d4', 130, 'neon', 'memphis'), fr('pixel', 'Console', '#0d0d33', '#ffffff', '#2fbf5b', 140, 'pixel', 'pixels'),
      fr('vhs', 'Cassette VHS', '#17171c', '#f4f1e6', '#ff8a1f', 110, 'neon', 'vhs')] },
  ];
  // Cadres reserves au parcours enfant : toujours proposes en premier quand un defi enfant est tire.
  const KIDS = [
    { ...fr('', 'Animaux', '#bfe9d6', '#23483c', '#ff9b54', 140, 'festive', 'animaux'), id: 'kidanimaux' },
    { ...fr('', 'Arc-en-ciel', '#c9ebff', '#1f4a7a', '#ffd35c', 140, 'festive', 'arcenciel'), id: 'kidarc' },
    { ...fr('', 'Espace', '#1b1c5a', '#ffffff', '#ff7a59', 140, 'festive', 'espace'), id: 'kidespace' },
  ];
  const LOOKS = { naturel: 'Naturel', nb: 'Noir et blanc', chaud: 'Chaleureux', doux: 'Doux', instant: 'Instantané', argentique: 'Argentique', ancien: 'Ancien' };
  const GRAIN = { instant: 13, argentique: 30, ancien: 42 };
  let noise = null; // bruit fixe : le grain ne bouge pas quand on recadre
  // Papiers de la HiTi P525L a 300 dpi. On dessine toujours sur 1200 de large, puis on agrandit de k.
  const PAPERS = { '10x15': [1800, 1], '13x18': [1680, 1.25], '15x20': [1600, 1.5] };
  const SIZES = {}; let k300 = 1;
  function setPaper(p) { const [h, k] = PAPERS[p] || PAPERS['10x15']; k300 = k; SIZES.debout = SIZES.collage = [1200, h]; SIZES.couche = [h, 1200]; }
  setPaper('10x15');
  const images = new Map();

  // Charge images et polices : a attendre avant de dessiner pour de bon.
  function prepare(frames) {
    const jobs = [];
    for (const f of frames) {
      const [, family, weight] = FONTS[f.font] || FONTS.moderne;
      jobs.push(document.fonts.load(`${weight} 40px ${family}`, 'Aé'));
      for (const i of Object.values(f.images || {})) if (!images.has(i.id)) {
        const img = new Image(); img.src = '/cadres/' + i.id;
        jobs.push(img.decode().then(() => { images.set(i.id, img); }));
      }
    }
    return Promise.all(jobs.map((j) => j.catch(() => {})));
  }
  const format = (layout, shot) => (layout === 'collage' ? 'collage' : shot && shot.img.width > shot.img.height * 1.05 ? 'couche' : 'debout');
  // Un cadre avec images n'est propose que dans les formats ou il a une image.
  const fits = (f, fmt) => !Object.keys(f.images || {}).length || !!f.images[fmt];
  const ready = (f, fmt) => { const i = (f.images || {})[fmt]; return !i || images.has(i.id); };
  function slots(f, fmt) {
    const [w, h] = SIZES[fmt];
    if (fmt === 'collage') { const m = Math.max(f.m, 40), g = 24, a = (w - 2 * m - g) / 2, b = (h - m - (f.text ? 330 : m) - g) / 2; return [0, 1, 2, 3].map((i) => [m + (i % 2) * (a + g), m + (i > 1 ? b + g : 0), a, b]); }
    if (!f.m) return [[0, 0, w, h]];
    return [[f.m, f.m, w - 2 * f.m, h - f.m - (f.text ? (fmt === 'couche' ? 240 : 330) : f.m)]];
  }
  // ctx.filter n'existe pas sur tous les iPhone : on traite les pixels.
  function applyLook(src, l) {
    if (l === 'naturel') return src;
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    const grain = GRAIN[l] || 0, cell = Math.max(1, Math.round(Math.max(c.width, c.height) / 1000)), W = c.width;
    if (grain && !noise) { let s = 11; const q = () => (s = (s * 16807) % 2147483647) / 2147483647; noise = Float32Array.from({ length: 512 * 512 }, () => q() + q() - 1); }
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], y = 0.3 * r + 0.59 * g + 0.11 * b;
      if (l === 'nb') d[i] = d[i + 1] = d[i + 2] = (y - 128) * 1.12 + 130;
      else if (l === 'chaud') { d[i] = r * 1.05 + 8; d[i + 1] = g * 1.01 + 3; d[i + 2] = b * 0.88 + 4; }
      else if (grain) {
        const p = i >> 2, n = noise[((Math.floor(p / W / cell) & 511) << 9) | (Math.floor((p % W) / cell) & 511)] * grain * (0.55 + 0.45 * (1 - Math.abs(y - 128) / 128));
        if (l === 'instant') { d[i] = (r * 0.82 + y * 0.18) * 0.84 + 38 + n; d[i + 1] = (g * 0.82 + y * 0.18) * 0.85 + 30 + n; d[i + 2] = (b * 0.76 + y * 0.24) * 0.68 + 48 + n; }
        else if (l === 'argentique') { const k = (v) => { const t = v / 255; return (t * t * (3 - 2 * t) * 0.45 + t * 0.55) * 238 + 12; }; d[i] = k(r) * 1.03 + 3 + n; d[i + 1] = k(g) + n; d[i + 2] = k(b) * 0.92 + 5 + n; }
        else { const t = (y - 128) * 0.96 + 134; d[i] = t * 0.9 + 32 + n; d[i + 1] = t * 0.82 + 20 + n; d[i + 2] = t * 0.65 + 14 + n; }
      } else { d[i] = (r * 0.8 + y * 0.2) * 0.86 + 34; d[i + 1] = (g * 0.8 + y * 0.2) * 0.86 + 30; d[i + 2] = (b * 0.8 + y * 0.2) * 0.86 + 34; }
    }
    x.putImageData(im, 0, 0); return c;
  }
  const scaled = (src, w, h, max) => {
    const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
  };
  const makeShot = (src, w, h) => { const img = scaled(src, w, h, 2400); return { img, small: scaled(img, img.width, img.height, 260), looks: {}, zoom: 1, x: 0, y: 0 }; };
  // Bords assombris, fuite de lumiere, poussieres : poses sur le cadre, donc intacts apres recadrage.
  function aged(c, l, x, y, w, h) {
    const cx = x + w / 2, cy = y + h / 2, z = Math.hypot(w, h) / 2, dark = { instant: '44', argentique: '4d', ancien: '8c' }[l];
    let g = c.createRadialGradient(cx, cy, z * 0.5, cx, cy, z); g.addColorStop(0, '#1a0c0600'); g.addColorStop(1, '#1a0c06' + dark); c.fillStyle = g; c.fillRect(x, y, w, h);
    if (l === 'instant') { g = c.createRadialGradient(x + w, y, 0, x + w, y, z * 1.05); g.addColorStop(0, '#ffb26b66'); g.addColorStop(1, '#ffb26b00'); c.fillStyle = g; c.fillRect(x, y, w, h); }
    if (l === 'ancien') {
      let s = 23; const q = () => (s = (s * 16807) % 2147483647) / 2147483647; c.lineCap = 'round';
      for (let i = 0; i < 34; i++) { c.fillStyle = '#fff6e0' + (i % 3 ? '70' : 'b0'); c.beginPath(); c.arc(x + q() * w, y + q() * h, 0.8 + q() * 2.4, 0, 7); c.fill(); }
      for (let i = 0; i < 5; i++) { const a = x + q() * w, b = y + q() * h * 0.7; c.strokeStyle = '#fff6e04d'; c.lineWidth = 1 + q(); c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + q() * 14 - 7, b + 60, a + q() * 10 - 5, b + 60 + q() * h * 0.25); c.stroke(); }
    }
  }
  function photo(c, s, [x, y, w, h], l, thumb) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    if (!s) { c.fillStyle = '#ecd5cf'; c.fillRect(x, y, w, h); }
    else {
      const key = l + (thumb ? '-s' : ''), img = s.looks[key] || (s.looks[key] = applyLook(thumb ? s.small : s.img, l));
      const k = Math.max(w / img.width, h / img.height) * s.zoom, dw = img.width * k, dh = img.height * k;
      s.x = Math.min(0.5, Math.max(-0.5, s.x)); s.y = Math.min(0.5, Math.max(-0.5, s.y));
      c.drawImage(img, x + (w - dw) / 2 + s.x * (dw - w), y + (h - dh) / 2 + s.y * (dh - h), dw, dh);
      if (GRAIN[l]) aged(c, l, x, y, w, h);
    }
    c.restore();
  }
  function pattern(c, f, w, h, cap) { // cap : hauteur reservee au texte
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (f.pattern === 'iris') { const g = c.createLinearGradient(0, 0, w, h); ['#cdbcff', '#a8e6ff', '#d3ffe9', '#ffe9bd', '#ffc6e2', '#cdbcff'].forEach((x, i) => g.addColorStop(i / 5, x)); c.fillStyle = g; c.fillRect(0, 0, w, h); return; }
    if (f.pattern === 'flocons') {
      c.strokeStyle = f.deco; c.lineCap = 'round';
      for (let i = 0; i < w * h / 15000; i++) {
        const z = 12 + r() * 24, x = r() * w, y = r() * h, turn = r() * 2;
        if (cap && y > h - cap - z) continue;
        c.save(); c.translate(x, y); c.rotate(turn); c.lineWidth = z * 0.13; c.beginPath();
        for (let a = 0; a < 6; a++) { c.rotate(Math.PI / 3); c.moveTo(0, 0); c.lineTo(0, -z); c.moveTo(-z * 0.28, -z * 0.86); c.lineTo(0, -z * 0.58); c.lineTo(z * 0.28, -z * 0.86); }
        c.stroke(); c.restore();
      }
      return;
    }
    const any = (l) => l[Math.floor(r() * l.length)];
    const star = (x, y, z) => { c.beginPath(); for (let a = 0; a < 8; a++) { const q = a % 2 ? z * 0.22 : z, t = a * Math.PI / 4; c.lineTo(x + Math.sin(t) * q, y - Math.cos(t) * q); } c.fill(); };
    const dot = (x, y, z, k, zy = z) => { c.fillStyle = k; c.beginPath(); c.ellipse(x, y, z, zy, 0, 0, 7); c.fill(); };
    if (f.pattern === 'animaux') {
      const faces = [
        () => { for (const s of [-1, 1]) { dot(s * 27, -27, 14, '#8b5a3c'); dot(s * 27, -27, 7, '#e8b98f'); } dot(0, 0, 38, '#8b5a3c'); dot(0, 13, 17, '#e8b98f', 13); }, // ours
        () => { for (const s of [-1, 1]) { c.fillStyle = f.deco; c.beginPath(); c.moveTo(s * 35, -46); c.lineTo(s * 37, -8); c.lineTo(s * 8, -30); c.fill(); } dot(0, 0, 38, f.deco); dot(0, 13, 15, '#fff3e4', 11); }, // chat
        () => { for (const s of [-1, 1]) { dot(s * 15, -42, 10, '#ffffff', 27); dot(s * 15, -40, 5, '#ffb3c7', 18); } dot(0, 2, 36, '#ffffff'); for (const s of [-1, 1]) dot(s * 22, 14, 7, '#ffd0dc'); }, // lapin
        () => { for (const s of [-1, 1]) dot(s * 27, -27, 14, '#23232a'); dot(0, 0, 38, '#ffffff'); for (const s of [-1, 1]) dot(s * 15, -4, 11, '#23232a', 13); }, // panda
        () => { for (const s of [-1, 1]) dot(s * 20, -28, 15, '#4fb45f'); dot(0, 4, 38, '#4fb45f', 33); for (const s of [-1, 1]) dot(s * 20, -28, 9, '#ffffff'); }, // grenouille
      ];
      for (let y = 66, n = 0; y < h + 40; y += 122, n++) for (let x = 64, q = n; x < w + 40; x += 119, q++) {
        const k = (q * 2 + n) % 5; c.save(); c.translate(x, y); c.rotate(r() * 0.3 - 0.15); faces[k]();
        const ey = k === 4 ? -28 : -5, ex = k === 4 ? 20 : 14; for (const s of [-1, 1]) { dot(s * ex, ey, 4.5, k === 3 ? '#ffffff' : '#23232a'); }
        if (k !== 4) dot(0, 8, 5, k === 2 ? '#ff8fae' : '#23232a', 4);
        c.strokeStyle = '#23232a'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(0, k === 4 ? 4 : 11, k === 4 ? 16 : 7, 0.35, 2.8); c.stroke(); c.restore();
      }
      return;
    }
    if (f.pattern === 'arcenciel') {
      for (let y = 78, n = 0; y < h + 60; y += 150, n++) for (let x = n % 2 ? 150 : 72, q = n; x < w + 60; x += 158, q++) {
        c.save(); c.translate(x, y); c.rotate(r() * 0.24 - 0.12);
        if (q % 3 < 2) { ['#ff5d5d', '#ffa63d', '#ffe04a', '#53cf7d', '#4aa8ff', '#a06bff'].forEach((k, i) => { c.strokeStyle = k; c.lineWidth = 7.5; c.beginPath(); c.arc(0, 18, 56 - i * 7, Math.PI, 0); c.stroke(); }); for (const s of [-1, 1]) for (const [a, b, z] of [[0, 0, 13], [-12, 5, 10], [12, 5, 10]]) dot(s * 38 + a, 20 + b, z, '#ffffff'); }
        else { c.fillStyle = f.deco; c.beginPath(); for (let a = 0; a < 10; a++) { const z = a % 2 ? 17 : 38, t = a * Math.PI / 5; c.lineTo(Math.sin(t) * z, -Math.cos(t) * z); } c.closePath(); c.lineJoin = 'round'; c.fill(); dot(-7, -3, 3.4, '#23232a'); dot(7, -3, 3.4, '#23232a'); }
        c.restore();
      }
      return;
    }
    if (f.pattern === 'espace') {
      for (let i = 0; i < w * h / 4200; i++) dot(r() * w, r() * h, 1.5 + r() * 3, '#ffffffb0');
      for (let y = 72, n = 0; y < h + 40; y += 136, n++) for (let x = 68, q = n * 2; x < w + 40; x += 133, q++) {
        c.save(); c.translate(x, y); const k = q % 4;
        if (k === 0) { c.rotate(0.5); c.fillStyle = '#ffd35c'; c.beginPath(); c.moveTo(-9, 32); c.lineTo(0, 54); c.lineTo(9, 32); c.fill(); c.fillStyle = f.deco; c.beginPath(); c.moveTo(-15, 8); c.lineTo(-29, 34); c.lineTo(29, 34); c.lineTo(15, 8); c.fill(); dot(0, -4, 17, '#ffffff', 38); dot(0, -10, 8, '#58b6ff'); }
        else if (k === 1) { dot(0, 0, 30, '#ffb14a'); c.strokeStyle = '#ffe3a8'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 0, 50, 13, -0.35, -0.3, 3.45); c.stroke(); }
        else if (k === 2) { dot(0, 0, 32, '#6fd6c3'); dot(-10, -9, 8, '#4cb3a1'); dot(12, 6, 6, '#4cb3a1'); dot(-6, 15, 4, '#4cb3a1'); }
        else { c.fillStyle = '#ffd35c'; star(0, 0, 32); }
        c.restore();
      }
      return;
    }
    if (f.pattern === 'sucre') {
      c.fillStyle = f.deco; c.save(); c.rotate(-Math.PI / 4); const l = w + h;
      for (let x = -l; x < l; x += 120) { c.fillRect(x, -l, 58, 3 * l); c.fillRect(x + 82, -l, 10, 3 * l); }
      c.restore(); return;
    }
    if (f.pattern === 'boules') {
      for (let y = -20, n = 0; y < h + 60; y += 92, n++) for (let x = n % 2 ? 0 : -52; x < w + 60; x += 104) {
        const z = 34 + r() * 16, px = x + r() * 24, py = y + r() * 20, k = any([f.deco, '#ffd35c', '#27b99a', '#7a4be0', '#ffffff']);
        c.fillStyle = '#d9a520'; c.fillRect(px - 8, py - z - 11, 16, 15);
        const g = c.createRadialGradient(px - z * 0.35, py - z * 0.4, z * 0.08, px, py, z); g.addColorStop(0, '#ffffff'); g.addColorStop(0.28, k); g.addColorStop(1, k);
        c.fillStyle = g; c.beginPath(); c.arc(px, py, z, 0, 7); c.fill();
        c.fillStyle = '#00000026'; c.beginPath(); c.arc(px, py, z, 0.2, 2.2); c.fill();
      }
      return;
    }
    if (f.pattern === 'paillettes') {
      for (const k of ['#00000040', f.deco, '#fff3c4', f.deco, '#ffffff', '#b27a1a']) {
        c.fillStyle = k; c.beginPath(); for (let i = 0; i < w * h / 520; i++) { const x = r() * w, y = r() * h, z = 3 + r() * 6; c.moveTo(x + z, y); c.arc(x, y, z, 0, 7); } c.fill();
      }
      c.fillStyle = '#ffffff'; for (let i = 0; i < w * h / 26000; i++) star(r() * w, r() * h, 12 + r() * 20); return;
    }
    if (f.pattern === 'etoiles' || f.pattern === 'aurore') {
      if (f.pattern === 'aurore') for (const [x, y, z, k] of [[0.1, 0.05, 0.75, f.deco], [0.95, 0.3, 0.7, '#7b5cff'], [0, 0.75, 0.6, '#2aa7ff'], [0.9, 0.95, 0.55, f.deco]]) {
        const g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, z * w); g.addColorStop(0, k + 'c0'); g.addColorStop(1, k + '00'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      }
      for (let i = 0; i < w * h / 5200; i++) { const x = r() * w, y = r() * h, big = r() > 0.94; if (cap && y > h - cap - 24) continue; c.fillStyle = big ? (f.pattern === 'aurore' ? '#ffffff' : f.deco) : '#ffffff' + any(['50', '80', 'c0']); if (big) star(x, y, 14 + r() * 14); else { c.beginPath(); c.arc(x, y, 1.5 + r() * 2.2, 0, 7); c.fill(); } }
      return;
    }
    if (f.pattern === 'sapins') {
      for (let y = 26, n = 0; y < h; y += 104, n++) for (let x = n % 2 ? 0 : 40; x < w + 40; x += 80) {
        if (cap && y + 74 > h - cap) continue;
        const tri = (t, b, z) => { c.beginPath(); c.moveTo(x, y + t); c.lineTo(x + z, y + b); c.lineTo(x - z, y + b); c.closePath(); };
        const full = r() > 0.5; c.fillStyle = r() > 0.88 ? '#c4122f' : f.deco; c.strokeStyle = f.deco; c.lineWidth = 3; c.lineJoin = 'round';
        if (full) { tri(0, 60, 23); c.fill(); } else { tri(0, 60, 23); c.stroke(); } c.fillRect(x - 2, y + 60, 4, 14);
      }
      return;
    }
    if (f.pattern === 'memphis') {
      c.lineCap = c.lineJoin = 'round'; const pal = [f.deco, '#ffe14d', '#ff4fa0', '#ffffff', '#ff8a1f'];
      for (let y = 40, n = 0; y < h + 40; y += 88, n++) for (let x = n % 2 ? 30 : 84; x < w + 40; x += 108) {
        const k = any(pal); c.save(); c.translate(x + r() * 26 - 13, y + r() * 26 - 13); c.rotate(r() * 6.3); c.strokeStyle = c.fillStyle = k; c.lineWidth = 9; c.beginPath();
        const kind = Math.floor(r() * 6);
        if (kind === 0) { c.moveTo(0, -28); c.lineTo(26, 20); c.lineTo(-26, 20); c.closePath(); c.stroke(); }
        else if (kind === 1) { c.moveTo(-42, 0); for (let i = 0; i < 4; i++) c.quadraticCurveTo(-31.5 + i * 21, i % 2 ? 22 : -22, -21 + i * 21, 0); c.stroke(); }
        else if (kind === 2) { c.arc(0, 0, 20, 0, 7); c.fill(); }
        else if (kind === 3) { [-36, -18, 0, 18, 36].forEach((q, i) => c.lineTo(q, i % 2 ? 13 : -13)); c.stroke(); }
        else if (kind === 4) { for (let i = 0; i < 9; i++) { const u = (i % 3) * 17 - 17, v = Math.floor(i / 3) * 17 - 17; c.moveTo(u + 5, v); c.arc(u, v, 5, 0, 7); } c.fill(); }
        else { c.moveTo(-20, 0); c.lineTo(20, 0); c.moveTo(0, -20); c.lineTo(0, 20); c.stroke(); }
        c.restore();
      }
      return;
    }
    if (f.pattern === 'pixels') {
      const z = 13; c.fillStyle = '#ffffff70'; for (let i = 0; i < w * h / 9000; i++) c.fillRect(Math.floor(r() * w / z) * z, Math.floor(r() * h / z) * z, z / 2, z / 2);
      const col = { d: f.deco, t: f.fg, r: '#ff3b4e', j: '#ffd83d' };
      for (let y = 18, n = 0; y < h; y += 130, n++) for (let x = 18, q = n; x < w; x += 122.5, q++) SPRITES[q % 3].forEach((row, j) => [...row].forEach((k, i) => { if (col[k]) { c.fillStyle = col[k]; c.fillRect(Math.round(x) + i * z, y + j * z, z, z); } }));
      return;
    }
    if (f.pattern === 'vhs') {
      const pal = ['#ffcf3a', f.deco, '#f0433a', '#c2318b', '#3a7bd5'];
      // Bandes de jaquette : elles descendent a gauche, tournent, puis filent vers la droite.
      const q = f.m * 0.13, x0 = f.m * 0.16, by = h - 46; c.lineJoin = 'round';
      pal.forEach((k, i) => { const x = x0 + (i + 0.5) * q, y = by + (4.5 - i) * 8 - 2; c.strokeStyle = k; c.lineWidth = q; c.beginPath(); c.moveTo(x, -10); c.lineTo(x, h - 120); c.stroke(); c.fillStyle = k; c.beginPath(); c.moveTo(x - q / 2, h - 121); c.lineTo(x + q / 2, h - 121); c.quadraticCurveTo(x + q / 2, y - 4, f.m + 60, y - 4); c.lineTo(w, y - 4); c.lineTo(w, y + 4.5); c.lineTo(f.m + 60, y + 4.5); c.quadraticCurveTo(x - q / 2, y + 4.5, x - q / 2, h - 121); c.fill(); });
      c.fillStyle = '#ffffff0d'; for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 3); return;
    }
    if (f.pattern === 'guirlande') {
      const e = Math.max(f.m, 60) / 2, pts = [], line = (x0, y0, x1, y1) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 88); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
      const low = !cap || h > w; // couche : pas de guirlande en bas, elle passerait sur le texte
      if (low) { line(e, e, w - e, e); line(w - e, e, w - e, h - e); line(w - e, h - e, e, h - e); line(e, h - e, e, e); } else { line(e, h - e, e, e); line(e, e, w - e, e); line(w - e, e, w - e, h - e); }
      const p = pts.map(([x, y], i) => { const o = i % 2 ? 11 : -11, side = x === e || x === w - e; return side ? [x + o, y] : [x, y + o]; });
      c.strokeStyle = '#00000080'; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (low) c.closePath(); c.stroke();
      p.forEach(([x, y], i) => {
        const k = ['#ff5a4f', f.deco, '#45d18a', '#58b6ff'][i % 4], g = c.createRadialGradient(x, y, 0, x, y, 46); g.addColorStop(0, k + 'b0'); g.addColorStop(1, k + '00');
        c.fillStyle = g; c.fillRect(x - 46, y - 46, 92, 92); c.fillStyle = k; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); c.fillStyle = '#ffffffd0'; c.beginPath(); c.arc(x - 5, y - 5, 4.5, 0, 7); c.fill();
      });
      return;
    }
    if (f.pattern === 'pull') {
      const z = 20, stitch = (x, y) => { c.moveTo(x, y); c.lineTo(x + z / 2, y + z * 0.55); c.lineTo(x + z, y); c.lineTo(x + z, y + z * 0.6); c.lineTo(x + z / 2, y + z * 1.15); c.lineTo(x, y + z * 0.6); c.closePath(); };
      for (const [k, color] of [['d', f.deco], ['t', f.fg], ['.', '#00000022']]) {
        c.fillStyle = color; c.beginPath();
        for (let y = 0; y * z < h; y++) { const row = KNIT[y % KNIT.length] || '........'; for (let x = 0; x * z < w; x++) if (row[x % 8] === k && (k !== '.' || (x + y) % 2)) stitch(x * z, y * z); }
        c.fill();
      }
      return;
    }
    c.fillStyle = f.deco;
    if (f.pattern === 'confettis') for (let i = 0; i < w * h / 8300; i++) {
      c.save(); c.translate(r() * w, r() * h); c.rotate(r() * 6); c.fillStyle = [f.deco, '#ffffff', f.fg][i % 3]; c.fillRect(-14, -6, 28, 12); c.restore();
    } else if (f.pattern === 'pois') for (let y = 0, n = 0; y <= h; y += 50, n++) for (let x = n % 2 ? 50 : 0; x <= w; x += 100) { c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); }
    else if (f.pattern === 'rayures') for (let x = 0; x < w; x += 60) c.fillRect(x, 0, 30, h);
    else if (f.pattern === 'coeurs') for (let i = 0; i < w * h / 14000; i++) {
      const z = 10 + r() * 14; c.save(); c.translate(r() * w, r() * h); c.rotate(r() - 0.5); c.scale(z / 10, z / 10);
      c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-16, -2, -9, -14, 0, -6); c.bezierCurveTo(9, -14, 16, -2, 0, 9); c.fill(); c.restore();
    }
  }
  // Les decors sont dessines une fois puis reutilises : le recadrage reste fluide.
  const cache = { big: new Map(), small: new Map() };
  function backdrop(c, f, w, h, cap, scale) {
    if (f.pattern === 'uni') return;
    const store = scale < 0.5 ? cache.small : cache.big, key = [f.pattern, f.bg, f.fg, f.deco, f.m, w, h, cap, scale].join();
    let p = store.get(key);
    if (!p) {
      p = document.createElement('canvas'); p.width = Math.round(w * scale); p.height = Math.round(h * scale);
      const x = p.getContext('2d'); x.scale(scale, scale); pattern(x, f, w, h, cap);
      if (store.size >= (scale < 0.5 ? 60 : 2)) { const old = store.keys().next().value; store.get(old).width = 0; store.delete(old); }
      store.set(key, p);
    }
    c.drawImage(p, 0, 0, w, h);
  }
  function words(c, f, t, x, y, max, px, main) {
    const [, family, weight, k] = FONTS[f.font] || FONTS.moderne; px *= main ? k : 1;
    do { c.font = main ? `${weight} ${px}px ${family}, serif` : `500 ${px}px Geist, sans-serif`; px -= 2; } while (c.measureText(t).width > max && px > 16);
    c.fillText(t, x, y);
  }
  // Une image faite pour un autre papier est recadree, jamais deformee.
  function cover(c, img, w, h) { const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), a = img.naturalWidth * k, b = img.naturalHeight * k; c.drawImage(img, (w - a) / 2, (h - b) / 2, a, b); }
  function note(c, f, n, w, h, wide) {
    const max = Math.min(w - 200, w - 2 * f.m - 70), [y, size, y1, gap, px0] = wide ? [h - 165, 70, h - 110, 46, 42] : [h - 232, 84, h - 162, 56, 50];
    words(c, f, n.head, w / 2, y, max, size, true);
    let px = px0, lines;
    do {
      c.font = `500 ${px}px Geist, sans-serif`; lines = [''];
      for (const word of n.body.split(' ')) { const l = lines[lines.length - 1], t = l ? l + ' ' + word : word; if (l && c.measureText(t).width > max) lines.push(word); else lines[lines.length - 1] = t; }
      px -= 2;
    } while ((lines.length > 2 || lines.some((l) => c.measureText(l).width > max)) && px > 18);
    lines.forEach((l, i) => c.fillText(l, w / 2, y1 + i * gap + (lines.length === 1 ? gap / 3 : 0)));
  }
  function side(c, f, fmt, o, thumb) {
    const [w, h] = SIZES[fmt], r = slots(f, fmt), im = (f.images || {})[fmt], pic = im && images.get(im.id), bare = !f.m && fmt !== 'collage';
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    c.fillStyle = f.bg; c.fillRect(0, 0, w, h);
    if (pic && !im.over) cover(c, pic, w, h); else backdrop(c, f, w, h, f.text ? (fmt === 'couche' ? 240 : 330) : 0, o.scale || 1);
    r.forEach((q, i) => photo(c, o.shots[i], q, o.look, thumb));
    if (f.text) {
      if (bare && !(pic && im.over)) { const g = c.createLinearGradient(0, h - 430, 0, h); g.addColorStop(0, f.bg + '00'); g.addColorStop(1, f.bg + 'dd'); c.fillStyle = g; c.fillRect(0, h - 430, w, 430); }
      if (!bare && !pic && !['uni', 'iris', 'guirlande', 'flocons', 'etoiles', 'aurore', 'sapins'].includes(f.pattern)) { c.fillStyle = f.bg; { const a = fmt === 'couche' ? 240 : 330, m = Math.max(f.m, 40); c.fillRect(m, h - a, w - 2 * m, a + 12 - (fmt === 'couche' ? 54 : 80)); } }
    }
    if (pic && im.over) cover(c, pic, w, h);
    if (f.text) {
      c.fillStyle = f.fg; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      if (o.note) note(c, f, o.note, w, h, fmt === 'couche'); else { const wide = fmt === 'couche'; words(c, f, o.title, w / 2, h - (wide ? 125 : 190), Math.min(w - 260, w - 2 * f.m - 70), wide ? 92 : 104, true); words(c, f, o.subtitle, w / 2, h - (wide ? 62 : 112), Math.min(w - 260, w - 2 * f.m - 70), 46); }
    }
    c.restore();
  }
  // o : { shots, look, title, subtitle, scale, active }
  function render(canvas, f, fmt, o) {
    const [w, h] = SIZES[fmt], scale = o.scale || 1, c = canvas.getContext('2d');
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale); c.scale(scale, scale);
    side(c, f, fmt, o, scale < 0.5);
    if (o.active >= 0) { const [x, y, a, b] = slots(f, fmt)[o.active]; c.strokeStyle = '#35d0ff'; c.lineWidth = 12; c.strokeRect(x, y, a, b); }
  }
  return { FONTS, PATTERNS, PACKS, KIDS, LOOKS, SIZES, PAPERS, setPaper, get k() { return k300; }, prepare, format, fits, ready, slots, makeShot, render };
})();
