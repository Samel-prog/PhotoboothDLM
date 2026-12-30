'use strict';
// Photobooth - serveur local. Aucune dependance : Node.js 18+ suffit.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFile } = require('child_process');

const PORT = Number(process.env.PORT) || 8080;
const DATA = process.env.PHOTOBOOTH_DATA || path.join(__dirname, 'data');
const PHOTOS = path.join(DATA, 'photos');
const ARCHIVES = path.join(DATA, 'archives');
const FRAMES = path.join(DATA, 'cadres');
const STATE_FILE = path.join(DATA, 'etat.json');
const PUBLIC = path.join(__dirname, 'public');
const MAX_UPLOAD = 8 * 1024 * 1024;
const MAX_WAITING = 80;
const SIM_MS = Number(process.env.SIM_MS) || 13000; // duree d'un tirage simule
// Papiers acceptes par la HiTi P525L : pixels a 300 dpi, secondes estimees par tirage.
const FORMATS = { '10x15': { w: 1200, h: 1800, s: 15 }, '13x18': { w: 1500, h: 2100, s: 25 }, '15x20': { w: 1800, h: 2400, s: 30 } };

fs.mkdirSync(PHOTOS, { recursive: true });
fs.mkdirSync(FRAMES, { recursive: true });
fs.mkdirSync(ARCHIVES, { recursive: true });

const DARES = [
  'La tête du pire cadeau reçu', 'Avec quelqu’un que tu connais peu', 'Imitez un renne à plusieurs', 'Le plus gros câlin de la soirée',
  'Refais ta tête de photo de classe', 'Un sapin humain', 'Tous plus sérieux qu’au passeport', 'Le selfie le plus serré possible',
  'Mime ton film de Noël préféré', 'Celui qui rit a perdu', 'Échangez un accessoire', 'La famille parfaite de magazine',
  'En pleine bataille de boules de neige', 'La tête du Père Noël le 26 décembre', 'Pose de super-héros en équipe', 'Tout le monde regarde ailleurs',
  'Avec celui qui a le plus beau pull', 'Comme si vous étiez gelés', 'Le groupe de musique du siècle', 'Avec celui qui a cuisiné',
];
// Un dessin en tete de ligne aide ceux qui ne savent pas lire. Rien a escalader, avaler ou courir.
const KIDS = {
  p: ['👋 Fais coucou !', '👃 Montre ton nez', '🐱 Fais le chat : miaou !', '🙈 Coucou, caché !', '👏 Tape dans tes mains', '😘 Envoie un bisou', '🐮 Comment fait la vache ?', '🤗 Un gros câlin',
    '😛 Tire la langue', '👂 Où sont tes oreilles ?', '🐶 Fais le chien : ouaf !', '🙌 Lève les bras très haut', '😁 Montre tes dents', '🧸 Avec ton doudou'],
  m: ['🦁 Rugis comme un lion', '🤖 Fais le robot', '😱 Ta plus grande grimace', '🦸 Pose de super-héros', '🐸 Fais la grenouille', '🗿 Ne bouge plus, tu es une statue !', '👑 Tu es le roi ou la reine', '🐘 Fais l’éléphant avec sa trompe',
    '😴 Fais semblant de dormir', '🎅 Fais le Père Noël : ho ho ho !', '🦋 Vole comme un papillon', '🐧 Marche comme un pingouin', '🧙 Lance un sort magique', '❄️ Tu es un bonhomme de neige'],
  g: ['🕵️ Agent secret en mission', '🎸 Rock star sur scène', '🧟 Le zombie le plus drôle', '🥷 Ta meilleure pose de ninja', '🤪 Fais rire un adulte', '🏆 Tu viens de gagner la coupe', '👨‍🚀 Tu marches sur la Lune', '🎁 Tu as reçu… des chaussettes',
    '🪞 Fais le miroir avec quelqu’un', '😎 Le plus cool de la fête', '🦖 Un dinosaure à table', '🎬 L’affiche de ton film', '👯 Échange de rôle avec un adulte', '😇 Un ange… ou presque'],
};
const cleanDares = (v) => (Array.isArray(v) ? v : []).map((d) => String(d == null ? '' : d).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60)).filter(Boolean).slice(0, 80);
const rand = (n) => crypto.randomBytes(n).toString('hex');
const defaults = () => ({
  pin: String(crypto.randomInt(100000, 1000000)),
  code: rand(4),
  kiosk: rand(8), // acces de la borne tablette
  paused: false,
  lastError: '',
  settings: {
    title: 'Notre fête',
    subtitle: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
    quota: 3, paper: 500, simulation: true, printer: '', format: '10x15', collage: false, daresOn: true, dares: DARES, kidsOn: true, kids: KIDS, wordOn: true, holdCards: true, friends: [], copyDir: '',
  },
  frames: [
    { id: 'blanc', label: 'Blanc', on: true, bg: '#ffffff', fg: '#000000', deco: '#7b5cff', m: 70, font: 'moderne', pattern: 'uni', text: true, images: {} },
    { id: 'plein', label: 'Plein cadre', on: true, bg: '#000000', fg: '#ffffff', deco: '#7b5cff', m: 0, font: 'moderne', pattern: 'uni', text: true, images: {} },
    { id: 'noir', label: 'Noir', on: true, bg: '#000000', fg: '#ffffff', deco: '#7b5cff', m: 70, font: 'moderne', pattern: 'uni', text: true, images: {} },
    { id: 'iris', label: 'Irisé', on: true, bg: '#ffffff', fg: '#15102b', deco: '#7b5cff', m: 80, font: 'moderne', pattern: 'iris', text: true, images: {} },
  ],
  guests: {}, // id -> { name, bonus }
  book: [], // { id, guest, kind, name, text, photo, at }
  circle: [], // ronde du tirage au sort : chacun ecrit au suivant
  draws: {}, // prenom -> { to, guest }
  photos: [], // { id, guest, name, layout, wall, status, at, error }
});

let state;
if (fs.existsSync(STATE_FILE)) {
  // Un fichier illisible doit arreter le demarrage, pas effacer la fete.
  const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  const d = defaults();
  state = { ...d, ...saved, settings: { ...d.settings, ...saved.settings } };
  // Anciens cadres d'origine jamais retouches : remplaces par les nouveaux.
  const old = { classique: '#ffffff', plein: '#2a0e2c', soleil: '#ffd35c', confettis: '#ff6f4e' };
  if (state.frames.length === 4 && state.frames.every((f) => old[f.id] === f.bg)) state.frames = d.frames;
  if (!Object.hasOwn(FORMATS, state.settings.format)) state.settings.format = '10x15';
} else state = defaults();

function save() {
  const tmp = STATE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 1));
  fs.renameSync(tmp, STATE_FILE);
}
// Coupure pendant un tirage : on ne sait pas si le papier est sorti, l'hote decide.
for (const p of state.photos) {
  if (p.status === 'printing') { p.status = 'error'; p.error = 'Arrêt pendant le tirage : vérifie si la photo est sortie.'; }
}
save();

// ---------- Impression ----------
const photoFile = (id) => path.join(PHOTOS, id + '.jpg');
const powershell = (args, timeout) => new Promise((resolve, reject) => {
  execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', ...args],
    { timeout, windowsHide: true }, (err, out, stderr) => {
      if (err) reject(new Error((stderr || err.message).trim().split('\n')[0].slice(0, 250)));
      else resolve(out);
    });
});

async function printPhoto(p) {
  const s = state.settings;
  if (s.simulation) return new Promise((r) => setTimeout(r, SIM_MS));
  const printer = s.printer, f = FORMATS[s.format];
  if (!printer) throw new Error('Aucune imprimante choisie dans les réglages.');
  await powershell(['-File', path.join(__dirname, 'print.ps1'), '-File', photoFile(p.id), '-Printer', printer, '-JobName', 'photobooth-' + p.id, '-PaperW', String(f.w / 3), '-PaperH', String(f.h / 3)], 240000);
}

let busy = false;
async function pump() {
  if (busy || state.paused) return;
  const p = state.photos.find((x) => x.status === 'queued');
  if (!p) return;
  if (!state.settings.simulation && state.settings.paper <= 0) {
    state.paused = true; state.lastError = 'Plus de papier au compteur. Change le rouleau, corrige le compteur, puis reprends.';
    return save();
  }
  busy = true;
  const real = !state.settings.simulation;
  p.status = 'printing'; save();
  try {
    await printPhoto(p);
    p.status = 'printed'; p.simulated = !real; delete p.error;
    if (real) state.settings.paper = Math.max(0, state.settings.paper - 1);
  } catch (e) {
    p.status = 'error'; p.error = e.message;
    state.paused = true; state.lastError = 'Un tirage a échoué : ' + e.message;
    console.error('[impression]', e.message);
  }
  busy = false; save();
  setImmediate(pump);
}

function backup(id) {
  const dir = state.settings.copyDir;
  if (!dir) return;
  const target = path.join(dir, 'photobooth-' + state.code);
  fs.promises.mkdir(target, { recursive: true })
    .then(() => fs.promises.copyFile(photoFile(id), path.join(target, id + '.jpg')))
    .catch((e) => console.error('[copie NAS]', e.message));
}

// ---------- HTTP ----------
const sessions = new Set();
const failures = new Map();
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((c) => c.length === 2));
const isAdmin = (req) => sessions.has(cookies(req).admin);
const fail = (status, message) => Object.assign(new Error(message), { status });

function json(res, body, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0; let over = false;
    req.on('data', (c) => {
      size += c.length;
      if (size > max) { if (!over) { over = true; reject(fail(413, 'Photo trop lourde.')); } return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  try { const v = JSON.parse((await readBody(req, 60000)).toString('utf8') || '{}'); if (v && typeof v === 'object') return v; } catch (e) { if (e.status) throw e; }
  throw fail(400, 'Requête illisible.');
}
function jpegSize(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
const text = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);

const KIOSK_ID = 'borne';
const FRAME_FILE = /^[0-9a-f]{32}\.(png|jpg)$/;
function cleanFrames(list) {
  if (!Array.isArray(list) || !list.length || list.length > 40) throw fail(400, 'Il faut entre 1 et 40 cadres.');
  const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d), one = (v, set) => (set.includes(v) ? v : set[0]), ids = new Set();
  const frames = list.map((f) => {
    if (!f || !/^[a-z0-9]{1,32}$/.test(f.id) || ids.has(f.id)) throw fail(400, 'Cadre illisible.');
    ids.add(f.id);
    const images = {}, m = Math.round(Number(f.m)) || 0;
    for (const k of ['debout', 'couche', 'collage']) {
      const i = (f.images || {})[k];
      if (!i) continue;
      if (!FRAME_FILE.test(i.id) || !fs.existsSync(path.join(FRAMES, i.id))) throw fail(400, 'Une image de cadre a disparu, envoie-la à nouveau.');
      images[k] = { id: i.id, over: !!i.over };
    }
    return {
      id: f.id, label: text(f.label, 18) || 'Sans nom', on: !!f.on, bg: color(f.bg, '#ffffff'), fg: color(f.fg, '#2a0e2c'), deco: color(f.deco, '#ff6f4e'),
      m: m < 40 ? 0 : Math.min(m, 180), font: one(f.font, ['moderne', 'elegante', 'manuscrite', 'retro', 'festive', 'neon', 'pixel']),
      pattern: one(f.pattern, ['uni', 'confettis', 'pois', 'rayures', 'coeurs', 'iris', 'flocons', 'guirlande', 'pull', 'sucre', 'boules', 'paillettes', 'etoiles', 'sapins', 'aurore', 'memphis', 'pixels', 'vhs', 'animaux', 'arcenciel', 'espace']), text: !!f.text, images,
    };
  });
  if (!frames.some((f) => f.on)) throw fail(400, 'Garde au moins un cadre proposé aux invités.');
  return frames;
}
// Images qui ne servent plus : effacees apres un jour, pour ne pas gener un atelier ouvert.
function sweepFrameImages() {
  const used = new Set(state.frames.flatMap((f) => Object.values(f.images).map((i) => i.id)));
  for (const n of fs.readdirSync(FRAMES)) {
    const p = path.join(FRAMES, n);
    if (FRAME_FILE.test(n) && !used.has(n) && Date.now() - fs.statSync(p).mtimeMs > 86400000) fs.rmSync(p, { force: true });
  }
}
const quotaFor = (g) => g === KIOSK_ID ? 1e6 : state.settings.quota + ((state.guests[g] || {}).bonus || 0);
const usedBy = (g) => state.photos.filter((p) => p.guest === g && !p.card).length; // les cartes sont offertes
const MAX_CARDS = 3;
const bookYear = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() >= 9 ? 1 : 0); };
// Une ronde melangee : tout le monde ecrit une carte et tout le monde en recoit une.
function drawFriend(name) {
  const names = state.settings.friends;
  state.circle = state.circle.filter((n) => names.includes(n));
  for (const n of names) if (!state.circle.includes(n)) {
    const free = state.circle.map((x, i) => i).filter((i) => !state.draws[state.circle[i]]);
    const at = free.length ? free[crypto.randomInt(free.length)] : state.circle.length - 1;
    state.circle.splice(at + 1, 0, n);
  }
  return state.circle[(state.circle.indexOf(name) + 1) % state.circle.length];
}

function guestView(gid) {
  const waiting = state.photos.filter((p) => p.status === 'printing' || p.status === 'queued')
    .sort((a, b) => (a.status === 'printing' ? 0 : 1) - (b.status === 'printing' ? 0 : 1));
  return {
    title: state.settings.title, subtitle: state.settings.subtitle, paused: state.paused,
    frames: state.frames.filter((f) => f.on), format: state.settings.format, collage: state.settings.collage,
    word: state.settings.wordOn, holdCards: state.settings.holdCards, friends: state.settings.wordOn ? state.settings.friends : [], year: bookYear(),
    drawn: (Object.values(state.draws).find((d) => d.guest === gid) || {}).to || '',
    kids: state.settings.kidsOn ? state.settings.kids : null,
    dares: state.settings.daresOn ? state.settings.dares : [],
    address: addresses()[0] || '', quota: quotaFor(gid), left: Math.max(0, quotaFor(gid) - usedBy(gid)),
    name: (state.guests[gid] || {}).name || '',
    photos: state.photos.filter((p) => p.guest === gid).map((p) => {
      const pos = waiting.indexOf(p);
      return { id: p.id, status: p.status, position: pos + 1, wait: pos < 0 ? 0 : (pos + 1) * FORMATS[state.settings.format].s };
    }).reverse().slice(0, 20),
  };
}
function addresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal) out.push(`http://${a.address}:${PORT}`);
  return out;
}
function adminView() {
  return {
    settings: state.settings, frames: state.frames, code: state.code, kiosk: state.kiosk, paused: state.paused, lastError: state.lastError, addresses: addresses(),
    photos: [...state.photos].reverse().map((p) => ({ ...p, isKiosk: p.guest === KIOSK_ID, guestUsed: usedBy(p.guest), guestQuota: quotaFor(p.guest) })),
    book: state.book.length, draws: Object.keys(state.draws).length,
    guests: Object.keys(state.guests).filter((g) => g !== KIOSK_ID).length,
  };
}

async function guestApi(req, res, url) {
  let gid = cookies(req).invite;
  if (req.headers['x-borne']) {
    // Le mini-PC lui-meme est toujours une borne valable ; une tablette doit avoir son lien.
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (!local && req.headers['x-borne'] !== state.kiosk) throw fail(403, 'Ouvre la borne avec le lien donné sur la page de l’hôte.');
    gid = KIOSK_ID;
    if (!state.guests[gid]) { state.guests[gid] = { name: '', bonus: 0 }; save(); }
  } else if (req.headers['x-fete'] !== state.code) throw fail(403, 'Scanne le QR code de la fête pour entrer.');
  else if (!gid || gid === KIOSK_ID || !Object.hasOwn(state.guests, gid)) {
    gid = rand(16);
    state.guests[gid] = { name: '', bonus: 0 };
    save();
    res.setHeader('Set-Cookie', `invite=${gid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);
  }
  if (req.method === 'GET' && url.pathname === '/api/me') return json(res, guestView(gid));

  if (req.method === 'POST' && url.pathname === '/api/photos') {
    const id = url.searchParams.get('id') || '';
    if (!/^[0-9a-f]{32}$/.test(id)) throw fail(400, 'Requête illisible.');
    const body = await readBody(req, MAX_UPLOAD);
    // Meme envoi rejoue apres une coupure Wi-Fi : on ne tire pas deux fois.
    const existing = state.photos.find((p) => p.id === id);
    if (existing) { if (existing.guest !== gid) throw fail(409, 'Réessaie.'); return json(res, guestView(gid)); }
    const size = jpegSize(body);
    if (!size) throw fail(400, 'Cette image n’a pas pu être lue.');
    const F = FORMATS[state.settings.format];
    if (!(size.w === F.w && size.h === F.h) && !(size.w === F.h && size.h === F.w)) throw fail(409, 'L’hôte vient de changer le format du papier. Réessaie dans un instant.');
    const card = url.searchParams.get('card') === '1' && state.settings.wordOn;
    if (card && state.photos.filter((p) => p.guest === gid && p.card).length >= MAX_CARDS) throw fail(429, `Tu as déjà fait ${MAX_CARDS} cartes, c’est le maximum.`);
    if (!card && usedBy(gid) >= quotaFor(gid)) throw fail(429, 'Tu as utilisé tous tes tirages. L’hôte peut t’en rajouter.');
    if (state.photos.filter((p) => p.status === 'queued').length >= MAX_WAITING) throw fail(429, 'La file est pleine, réessaie dans quelques minutes.');
    fs.writeFileSync(photoFile(id), body);
    const name = text(url.searchParams.get('name'), 24);
    if (gid !== KIOSK_ID) state.guests[gid].name = name;
    state.photos.push({
      id, guest: gid, name, layout: url.searchParams.get('layout') === 'collage' ? 'collage' : 'single',
      wall: !card && url.searchParams.get('wall') === '1', card, status: card && state.settings.holdCards ? 'held' : 'queued', at: new Date().toISOString(),
    });
    save(); backup(id); pump();
    return json(res, guestView(gid));
  }
  if (req.method === 'POST' && url.pathname === '/api/draw') {
    if (!state.settings.wordOn || state.settings.friends.length < 3) throw fail(409, 'Le tirage au sort n’est pas ouvert.');
    const name = text((await readJson(req)).me, 24);
    if (!state.settings.friends.includes(name)) throw fail(400, 'Choisis ton prénom dans la liste.');
    if (Object.values(state.draws).some((d) => d.guest === gid)) return json(res, guestView(gid));
    if (Object.hasOwn(state.draws, name)) throw fail(409, `${name} a déjà tiré au sort sur un autre téléphone. Si c’est toi, demande à l’hôte.`);
    state.draws[name] = { to: drawFriend(name), guest: gid }; save();
    return json(res, guestView(gid));
  }
  if (req.method === 'POST' && url.pathname === '/api/book') {
    if (!state.settings.wordOn) throw fail(409, 'Le livre d’or est fermé.');
    const b = await readJson(req);
    if (!/^[0-9a-f]{32}$/.test(b.id)) throw fail(400, 'Requête illisible.');
    if (state.book.some((x) => x.id === b.id)) return json(res, { ok: true }); // renvoi apres une coupure
    if (state.book.filter((x) => x.guest === gid).length >= 10) throw fail(429, 'Tu as déjà laissé 10 messages, c’est le maximum.');
    const kind = b.kind === 'resolution' ? 'resolution' : 'mot', name = text(b.name, 24), body = text(String(b.text || '').replace(/\s+/g, ' '), kind === 'mot' ? 400 : 80);
    if (!name || !body) throw fail(400, 'Il manque ton prénom ou ton message.');
    const photo = state.photos.some((p) => p.id === b.photo && p.guest === gid && !p.card) ? b.photo : '';
    state.book.push({ id: b.id, guest: gid, kind, name, text: body, photo, at: new Date().toISOString() }); save();
    return json(res, { ok: true });
  }
  throw fail(404, 'Introuvable.');
}

async function adminApi(req, res, url) {
  const ip = req.socket.remoteAddress;
  if (req.method === 'POST' && url.pathname === '/api/admin/login') {
    const f = failures.get(ip) || { n: 0, until: 0 };
    if (Date.now() < f.until) throw fail(429, 'Trop d’essais. Attends une minute.');
    const { pin } = await readJson(req);
    if (String(pin) !== state.pin) {
      f.n += 1; if (f.n >= 5) { f.n = 0; f.until = Date.now() + 60000; }
      failures.set(ip, f);
      throw fail(401, 'Code incorrect. Il est affiché dans la fenêtre du serveur.');
    }
    failures.delete(ip);
    const sid = rand(24); sessions.add(sid);
    res.setHeader('Set-Cookie', `admin=${sid}; Path=/; HttpOnly; SameSite=Strict`);
    return json(res, { ok: true });
  }
  if (!isAdmin(req)) throw fail(401, 'Connecte-toi.');
  if (req.method === 'GET' && url.pathname === '/api/admin/state') return json(res, adminView());
  if (req.method === 'GET' && url.pathname === '/api/admin/book') return json(res, { title: state.settings.title, subtitle: state.settings.subtitle, year: bookYear(), book: state.book.map(({ guest, ...x }) => x) });
  if (req.method === 'GET' && url.pathname === '/api/admin/printers') {
    if (process.platform !== 'win32') return json(res, []);
    const out = await powershell(['-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Printer | ForEach-Object { $_.Name }'], 20000);
    return json(res, out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
  }
  if (req.method !== 'POST') throw fail(404, 'Introuvable.');
  if (url.pathname === '/api/admin/frame-image') {
    const body = await readBody(req, MAX_UPLOAD);
    const ext = body.length > 24 && body.readUInt32BE(0) === 0x89504e47 ? 'png' : jpegSize(body) ? 'jpg' : null;
    if (!ext) throw fail(400, 'Image illisible. Utilise un PNG ou un JPEG.');
    const name = `${rand(16)}.${ext}`;
    fs.writeFileSync(path.join(FRAMES, name), body);
    return json(res, { id: name });
  }
  const b = await readJson(req);
  const find = () => { const p = state.photos.find((x) => x.id === b.id); if (!p) throw fail(404, 'Photo introuvable.'); return p; };

  switch (url.pathname) {
    case '/api/admin/settings': {
      const int = (v, min, max, old) => (Number.isInteger(Number(v)) && v !== '' && Number(v) >= min && Number(v) <= max ? Number(v) : old);
      const s = state.settings;
      state.settings = {
        title: text(b.title, 32) || s.title, subtitle: text(b.subtitle, 40),
        quota: int(b.quota, 1, 50, s.quota), paper: int(b.paper, 0, 5000, s.paper),
        simulation: b.simulation !== false, printer: text(b.printer, 200),
        format: Object.hasOwn(FORMATS, b.format) ? b.format : s.format, collage: !!b.collage,
        wordOn: !!b.wordOn, holdCards: !!b.holdCards, friends: Array.isArray(b.friends) ? [...new Set(b.friends.map((n) => text(n, 24)).filter(Boolean))].slice(0, 80) : s.friends,
        kidsOn: !!b.kidsOn, kids: b.kids && typeof b.kids === 'object' ? { p: cleanDares(b.kids.p), m: cleanDares(b.kids.m), g: cleanDares(b.kids.g) } : s.kids,
        daresOn: !!b.daresOn, dares: Array.isArray(b.dares) ? cleanDares(b.dares) : s.dares, copyDir: text(b.copyDir, 300),
      };
      break;
    }
    case '/api/admin/frames':
      state.frames = cleanFrames(b.frames);
      state.settings.title = text(b.title, 32) || state.settings.title;
      state.settings.subtitle = text(b.subtitle, 40);
      sweepFrameImages(); break;
    case '/api/admin/pause': state.paused = !!b.paused; if (!state.paused) state.lastError = ''; break;
    case '/api/admin/retry': {
      const p = find();
      if (!['error', 'printed', 'held'].includes(p.status)) throw fail(409, 'Cette photo est déjà dans la file.');
      p.status = 'queued'; delete p.error; break;
    }
    case '/api/admin/cards': for (const p of state.photos) if (p.status === 'held') p.status = 'queued'; break;
    case '/api/admin/redraw': state.draws = {}; state.circle = []; break;
    case '/api/admin/book-delete': state.book = state.book.filter((x) => x.id !== b.id); break;
    case '/api/admin/bonus': { const g = state.guests[find().guest]; if (g) g.bonus = (g.bonus || 0) + 1; break; }
    case '/api/admin/wall': { const p = find(); p.wall = false; break; }
    case '/api/admin/delete': {
      const p = find();
      if (p.status === 'printing') throw fail(409, 'Tirage en cours, attends qu’il se termine.');
      state.photos = state.photos.filter((x) => x !== p);
      for (const x of state.book) if (x.photo === p.id) x.photo = '';
      fs.rmSync(photoFile(p.id), { force: true }); break;
    }
    case '/api/admin/reset': {
      if (busy) throw fail(409, 'Un tirage est en cours, attends qu’il se termine.');
      if (state.photos.length || state.book.length) {
        const old = path.join(ARCHIVES, new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19));
        fs.renameSync(PHOTOS, old);
        fs.writeFileSync(path.join(old, 'livre-dor.json'), JSON.stringify(state.book.map(({ guest, ...x }) => x), null, 1));
        fs.mkdirSync(PHOTOS, { recursive: true });
      }
      state.photos = []; state.book = []; state.draws = {}; state.circle = []; state.guests = {}; state.code = rand(4); state.paused = false; state.lastError = ''; break;
    }
    default: throw fail(404, 'Introuvable.');
  }
  save(); pump();
  return json(res, adminView());
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const PAGES = { '/': 'index.html', '/borne': 'index.html', '/admin': 'admin.html', '/cadres': 'cadres.html', '/livre': 'livre.html', '/mur': 'mur.html', '/affiche': 'affiche.html' };
const ASSETS = new Set(fs.readdirSync(PUBLIC));

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  try {
    const url = new URL(req.url, 'http://local');
    if (url.pathname.startsWith('/api/admin/')) return await adminApi(req, res, url);
    if (url.pathname === '/api/wall') {
      if (req.headers['x-fete'] !== state.code) throw fail(403, 'Ouvre le mur depuis la page de l’hôte.');
      return json(res, { address: addresses()[0] || '', title: state.settings.title, subtitle: state.settings.subtitle, photos: state.photos.filter((p) => p.wall).slice(-40).reverse().map((p) => ({ id: p.id, name: p.name })) });
    }
    if (url.pathname.startsWith('/api/')) return await guestApi(req, res, url);
    const m = /^\/photos\/([0-9a-f]{32})\.jpg$/.exec(url.pathname);
    const f = /^\/cadres\/([0-9a-f]{32}\.(?:png|jpg))$/.exec(url.pathname);
    const name = PAGES[url.pathname] || url.pathname.slice(1);
    const file = m ? photoFile(m[1]) : f ? path.join(FRAMES, f[1]) : ASSETS.has(name) ? path.join(PUBLIC, name) : null;
    if (!file || !fs.existsSync(file)) throw fail(404, 'Introuvable.');
    res.writeHead(200, { 'Content-Type': m || (f && f[1].endsWith('jpg')) ? 'image/jpeg' : f ? 'image/png' : TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': m || f ? 'private, max-age=3600' : 'no-cache' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    if (!e.status) console.error(e);
    if (!res.headersSent) json(res, { error: e.status ? e.message : 'Erreur du serveur. ' + e.message }, e.status || 500);
    else res.end();
  }
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Le port ${PORT} est deja pris : Photobooth tourne sans doute deja.` : e.message);
  process.exit(1);
});
server.listen(PORT, () => {
  console.log('\n  PHOTOBOOTH EST PRET\n');
  console.log(`  Page hote : http://localhost:${PORT}/admin`);
  console.log(`  Borne     : http://localhost:${PORT}/borne`);
  console.log(`  Code hote : ${state.pin}`);
  for (const a of addresses()) console.log(`  Invites   : ${a}/?e=${state.code}`);
  console.log('\n  Laisse cette fenetre ouverte pendant la fete.\n');
  pump();
});
