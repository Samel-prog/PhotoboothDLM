'use strict';
// Dessin d'un tirage : partage par l'appli des invites et l'atelier des cadres.
const Cadre = (() => {
  const FONTS = { moderne: ['Moderne', 'Geist', 700, 0.96], elegante: ['Élégante', 'Elegante', 700, 0.92], manuscrite: ['Manuscrite', 'Manuscrite', 400, 1.3], retro: ['Rétro', 'Retro', 400, 0.88] };
  const PATTERNS = { uni: 'Uni', confettis: 'Confettis', pois: 'Pois', rayures: 'Rayures', coeurs: 'Cœurs', iris: 'Irisé' };
  const LOOKS = { naturel: 'Naturel', nb: 'Noir et blanc', chaud: 'Chaleureux', doux: 'Doux' };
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
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], y = 0.3 * r + 0.59 * g + 0.11 * b;
      if (l === 'nb') d[i] = d[i + 1] = d[i + 2] = (y - 128) * 1.12 + 130;
      else if (l === 'chaud') { d[i] = r * 1.05 + 8; d[i + 1] = g * 1.01 + 3; d[i + 2] = b * 0.88 + 4; }
      else { d[i] = (r * 0.8 + y * 0.2) * 0.86 + 34; d[i + 1] = (g * 0.8 + y * 0.2) * 0.86 + 30; d[i + 2] = (b * 0.8 + y * 0.2) * 0.86 + 34; }
    }
    x.putImageData(im, 0, 0); return c;
  }
  const scaled = (src, w, h, max) => {
    const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
  };
  const makeShot = (src, w, h) => { const img = scaled(src, w, h, 2400); return { img, small: scaled(img, img.width, img.height, 260), looks: {}, zoom: 1, x: 0, y: 0 }; };
  function photo(c, s, [x, y, w, h], l, thumb) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    if (!s) { c.fillStyle = '#ecd5cf'; c.fillRect(x, y, w, h); }
    else {
      const key = l + (thumb ? '-s' : ''), img = s.looks[key] || (s.looks[key] = applyLook(thumb ? s.small : s.img, l));
      const k = Math.max(w / img.width, h / img.height) * s.zoom, dw = img.width * k, dh = img.height * k;
      s.x = Math.min(0.5, Math.max(-0.5, s.x)); s.y = Math.min(0.5, Math.max(-0.5, s.y));
      c.drawImage(img, x + (w - dw) / 2 + s.x * (dw - w), y + (h - dh) / 2 + s.y * (dh - h), dw, dh);
    }
    c.restore();
  }
  function pattern(c, f, w, h) {
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (f.pattern === 'iris') { const g = c.createLinearGradient(0, 0, w, h); ['#cdbcff', '#a8e6ff', '#d3ffe9', '#ffe9bd', '#ffc6e2', '#cdbcff'].forEach((x, i) => g.addColorStop(i / 5, x)); c.fillStyle = g; c.fillRect(0, 0, w, h); return; }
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
  function words(c, f, t, x, y, max, px, main) {
    const [, family, weight, k] = FONTS[f.font] || FONTS.moderne; px *= main ? k : 1;
    do { c.font = main ? `${weight} ${px}px ${family}, serif` : `500 ${px}px Geist, sans-serif`; px -= 2; } while (c.measureText(t).width > max && px > 16);
    c.fillText(t, x, y);
  }
  // Une image faite pour un autre papier est recadree, jamais deformee.
  function cover(c, img, w, h) { const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), a = img.naturalWidth * k, b = img.naturalHeight * k; c.drawImage(img, (w - a) / 2, (h - b) / 2, a, b); }
  function side(c, f, fmt, o, thumb) {
    const [w, h] = SIZES[fmt], r = slots(f, fmt), im = (f.images || {})[fmt], pic = im && images.get(im.id), bare = !f.m && fmt !== 'collage';
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    c.fillStyle = f.bg; c.fillRect(0, 0, w, h);
    if (pic && !im.over) cover(c, pic, w, h); else pattern(c, f, w, h);
    r.forEach((q, i) => photo(c, o.shots[i], q, o.look, thumb));
    if (f.text) {
      if (bare && !(pic && im.over)) { const g = c.createLinearGradient(0, h - 430, 0, h); g.addColorStop(0, f.bg + '00'); g.addColorStop(1, f.bg + 'dd'); c.fillStyle = g; c.fillRect(0, h - 430, w, 430); }
      if (!bare && !pic && !['uni', 'iris'].includes(f.pattern)) { c.fillStyle = f.bg; { const a = fmt === 'couche' ? 240 : 330, m = Math.max(f.m, 40); c.fillRect(m, h - a + 12, w - 2 * m, a - (fmt === 'couche' ? 54 : 80)); } }
    }
    if (pic && im.over) cover(c, pic, w, h);
    if (f.text) {
      c.fillStyle = f.fg; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      { const wide = fmt === 'couche'; words(c, f, o.title, w / 2, h - (wide ? 125 : 190), w - 260, wide ? 92 : 104, true); words(c, f, o.subtitle, w / 2, h - (wide ? 62 : 112), w - 260, 46); }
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
  return { FONTS, PATTERNS, LOOKS, SIZES, PAPERS, setPaper, get k() { return k300; }, prepare, format, fits, ready, slots, makeShot, render };
})();
