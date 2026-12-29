'use strict';
const $ = (id) => document.getElementById(id);
const all = (s) => [...document.querySelectorAll(s)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const KIOSK = location.pathname === '/borne';
const query = new URLSearchParams(location.search);
function remembered(key, value) {
  try { if (value) localStorage.setItem(key, value); else return localStorage.getItem(key); } catch { /* stockage bloque */ }
  return value;
}
const code = remembered('fete', query.get('e')) || '', kioskCode = KIOSK ? remembered('borne', query.get('b')) || 'local' : '';

let me = null, layout = 'single', frame = '', look = 'naturel', tab = 'cadre', active = 0, shots = [], sending = false, current = null, blob = null;

async function api(path, opts = {}) {
  let r;
  try { r = await fetch(path, { ...opts, headers: KIOSK ? { 'x-borne': kioskCode } : { 'x-fete': code } }); }
  catch { throw new Error(KIOSK ? 'La borne ne trouve plus le mini-PC. Réessaie dans un instant.' : 'Connexion perdue. Vérifie que tu es sur le Wi-Fi de la fête, puis réessaie.'); }
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(b.error || 'Erreur du serveur.'), { status: r.status });
  return b;
}
const SCREENS = ['home', 'cam', 'edit', 'done', 'blocked'];
function show(id) { for (const s of SCREENS) $(s).hidden = s !== id; $('veil').hidden = true; scrollTo(0, 0); if (id !== 'cam') stopCamera(); }
const visible = () => SCREENS.find((s) => !$(s).hidden);

// ---------- Tirage : 10x15 cm a 300 dpi, debout ou couche selon la photo (voir cadre.js) ----------
const cv = $('cv'), LOOKS = Cadre.LOOKS, makeShot = Cadre.makeShot;
const PLAIN = { id: 'simple', label: 'Classique', bg: '#ffffff', fg: '#2a0e2c', deco: '#ffffff', m: 70, font: 'moderne', pattern: 'uni', text: true, images: {} };
const format = () => Cadre.format(layout, shots[0]);
const landscape = () => format() === 'couche';
const size = () => Cadre.SIZES[format()];
const POSES = 4;
const choices = () => { const l = me.frames.filter((f) => Cadre.fits(f, format())); return l.length ? l : [PLAIN]; };
const chosen = () => choices().find((f) => f.id === frame) || choices()[0];
const slots = () => Cadre.slots(chosen(), format());
const render = (canvas, { f = chosen(), l = look, scale = 1, outline = false } = {}) => Cadre.render(canvas, f, format(), { shots, look: l, title: me.title, subtitle: dare || me.subtitle, scale, active: outline ? active : -1 });
function ambient(c, src) { const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(src, 0, 0, c.width, c.height); }
const draw = () => render(cv, { outline: layout === 'collage' && tab === 'recadrer' });
let framesKey = '';
async function syncFrames() { // l'hote peut changer les cadres pendant la fete
  const key = JSON.stringify([me.frames, me.title, me.subtitle, me.format, me.collage]);
  if (key === framesKey) return;
  framesKey = key; Cadre.setPaper(me.format); all('.seg').forEach((s) => { s.hidden = !me.collage; }); await Cadre.prepare(me.frames);
  if (visible() === 'edit' && !fingers.size) refresh();
}
function fit() {
  const s = $('stage'), [w, h] = size(), k = Math.min((s.clientWidth - 36) / w, (s.clientHeight - 36) / h);
  if (k > 0) { cv.style.width = w * k + 'px'; cv.style.height = h * k + 'px'; }
}
addEventListener('resize', fit);

// ---------- Appareil photo ----------
// En direct si le navigateur l'autorise (mini-PC, ou plus tard HTTPS), sinon appareil photo du telephone.
let stream = null, live = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), shooting = false, camRun = 0;
function stopCamera() { camRun++; if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; $('video').srcObject = null; } shooting = false; $('cam').classList.remove('shooting'); $('count').textContent = ''; $('poseNo').hidden = true; }
async function openCamera() {
  stopCamera(); const run = camRun;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (run !== camRun) { s.getTracks().forEach((t) => t.stop()); return; }
    show('cam'); stream = s; $('video').srcObject = s; await $('video').play();
  } catch (e) { if (run === camRun) { console.warn('camera', e); live = false; show('home'); if (!KIOSK) $('fCam').click(); } }
}
async function snap() {
  if (shooting || !stream) return;
  shooting = true; const run = camRun, n = layout === 'collage' ? POSES : 1, only = shots.length ? active : -1;
  $('cam').classList.add('shooting');
  for (let i = only < 0 ? 0 : only; i < (only < 0 ? n : only + 1); i++) {
    if (n > 1) { $('poseNo').hidden = false; $('poseNo').textContent = `Photo ${i + 1} sur ${n}`; }
    for (let k = 3; k; k--) { $('count').textContent = k; await wait(900); if (run !== camRun) return; }
    $('count').textContent = ''; const v = $('video');
    if (!v.videoWidth) { stopCamera(); return home(); }
    shots[i] = makeShot(v, v.videoWidth, v.videoHeight);
    $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); await wait(500);
    if (run !== camRun) return;
  }
  edit();
}
$('snap').onclick = snap;
$('camBack').onclick = () => { if (shots.length) edit(); else home(); };
function shoot() { if (live) openCamera(); else $('fCam').click(); }
all('[data-shoot]').forEach((b) => { b.onclick = () => { fresh(); shoot(); }; });
$('pick').onclick = () => { fresh(); $('fLib').click(); };
// ---------- Defis ----------
let dare = '', pack = [];
function setDare(t) {
  dare = t;
  all('.dare').forEach((p) => { p.textContent = t; p.classList.remove('new'); if (t) { void p.offsetWidth; p.classList.add('new'); } });
  all('[data-dare]').forEach((b) => { b.textContent = t ? 'Un autre défi' : 'Tirer un défi'; });
}
function drawDare() { // on epuise la pioche avant de revoir un defi
  pack = pack.filter((d) => me.dares.includes(d));
  if (!pack.length) pack = me.dares.filter((d) => d !== dare || me.dares.length === 1);
  setDare(pack.splice(Math.floor(Math.random() * pack.length), 1)[0] || '');
}
all('[data-dare]').forEach((b) => { b.onclick = drawDare; });
function setLayout(l) { layout = l; all('[data-layout]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.layout === l)); }
all('[data-layout]').forEach((b) => { b.onclick = () => setLayout(b.dataset.layout); });
if (KIOSK) addEventListener('keydown', (e) => { // un simple bouton USB envoie Espace ou Entree
  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && visible() === 'cam') { e.preventDefault(); snap(); }
});

async function load(input) {
  const file = input.files[0]; input.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    shots[active] = makeShot(img, img.naturalWidth, img.naturalHeight); edit();
  } catch { alert('Cette image ne s’ouvre pas. Essaie avec une autre photo.'); }
  finally { URL.revokeObjectURL(url); }
}
$('fCam').onchange = (e) => load(e.target);
$('fLib').onchange = (e) => load(e.target);

// ---------- Creation ----------
function fresh() { look = 'naturel'; frame = ''; tab = 'cadre'; shots = []; active = 0; sending = false; $('wall').checked = false; }
const missing = () => (layout === 'collage' ? [0, 1, 2, 3].findIndex((i) => !shots[i]) : shots[0] ? -1 : 0);
function edit() {
  if (missing() >= 0) active = missing();
  show('edit'); refresh(); fit();
}
function refresh() {
  const m = missing(), full = m < 0;
  $('step').textContent = full ? (dare ? 'Défi relevé\u00a0!' : 'Ta photo est belle\u00a0!') : `${m} photo${m > 1 ? 's' : ''} sur ${POSES}`;
  $('next').hidden = full; $('next').textContent = `Prendre la photo ${m + 1}`;
  $('redo').hidden = !KIOSK; $('back').hidden = KIOSK; $('print').hidden = !full; $('thumbs').classList.toggle('wide', landscape());
  document.querySelector('.panel').hidden = !full;
  const tabs = { cadre: 'Cadre', couleurs: 'Couleurs', recadrer: 'Recadrer' };
  $('tabs').replaceChildren(...Object.entries(tabs).map(([k, t]) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', k === tab); b.onclick = () => { tab = k; refresh(); }; return b; }));
  const crop = tab === 'recadrer'; $('crop').hidden = !crop; $('thumbs').hidden = crop;
  $('replace').hidden = KIOSK;
  if (crop) { $('zoom').value = shots[active] ? shots[active].zoom : 1; $('retake').textContent = layout === 'collage' ? `Refaire la photo ${active + 1}` : 'Reprendre'; }
  else {
    const isFrame = tab === 'cadre', items = isFrame ? choices().map((f) => [f.id, f]) : Object.entries(LOOKS);
    $('thumbs').replaceChildren(...items.map(([k, v]) => {
      const b = document.createElement('button'), t = document.createElement('canvas');
      render(t, { scale: 0.2, ...(isFrame ? { f: v } : { l: k }) });
      b.append(t, isFrame ? v.label : v); b.setAttribute('aria-pressed', k === (isFrame ? chosen().id : look));
      b.onclick = () => { const x = $('thumbs').scrollLeft; if (isFrame) frame = k; else look = k; refresh(); $('thumbs').scrollLeft = x; }; return b;
    }));
  }
  draw(); fit();
  const s = shots.find(Boolean); if (s) ambient($('amb'), s.small);
}
$('next').onclick = () => { active = missing(); shoot(); };
$('retake').onclick = shoot;
$('replace').onclick = () => $('fLib').click();
$('zoom').oninput = (e) => { if (shots[active]) { shots[active].zoom = Number(e.target.value); draw(); } };

// Glisser pour recadrer, pincer pour zoomer.
const fingers = new Map(); let pinch = 0;
const at = (e) => { const b = cv.getBoundingClientRect(), [w, h] = size(); return [(e.clientX - b.left) * w / b.width, (e.clientY - b.top) * h / b.height]; };
const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
cv.onpointerdown = (e) => {
  const p = at(e), x = p[0];
  if (!fingers.size) {
    const i = slots().findIndex(([a, b, w, h]) => x >= a && x <= a + w && p[1] >= b && p[1] <= b + h);
    if (i < 0 || !shots[i]) return;
    if (i !== active) { active = i; if (tab === 'recadrer') refresh(); }
  }
  cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, p); if (fingers.size === 2) pinch = spread() / shots[active].zoom;
};
cv.onpointermove = (e) => {
  const old = fingers.get(e.pointerId); if (!old) return;
  const p = at(e), s = shots[active]; fingers.set(e.pointerId, p);
  if (fingers.size === 2) { s.zoom = Math.min(3, Math.max(1, spread() / pinch)); $('zoom').value = s.zoom; }
  else if (fingers.size === 1) {
    const [, , w, h] = slots()[active], k = Math.max(w / s.img.width, h / s.img.height) * s.zoom, rx = s.img.width * k - w, ry = s.img.height * k - h;
    if (rx > 1) s.x += (p[0] - old[0]) / rx;
    if (ry > 1) s.y += (p[1] - old[1]) / ry;
  }
  draw();
};
cv.onpointerup = cv.onpointercancel = (e) => { fingers.delete(e.pointerId); };
$('back').onclick = () => { if (!sending) home(); };
$('redo').onclick = () => { if (!sending) home(); };

// ---------- Envoi ----------
function error(m) { $('err').textContent = m || ''; $('err').hidden = !m; }
$('print').onclick = () => { error(''); $('name').value = me.name; all('.ask').forEach((x) => { x.hidden = KIOSK; }); $('veil').hidden = false; if (KIOSK) send(); else $('send').focus(); };
$('cancel').onclick = () => { if (!sending) $('veil').hidden = true; };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('veil').hidden) $('cancel').click(); });
let retryId = null, retryKey = '';
async function send() {
  if (sending) return;
  sending = true; error(''); $('send').disabled = true; $('send').textContent = 'Envoi…';
  try {
    await Cadre.prepare([chosen()]);
    if (!Cadre.ready(chosen(), format())) throw new Error('Ce cadre n’a pas fini de charger. Réessaie, ou choisis-en un autre.');
    const c = document.createElement('canvas'); render(c, { scale: Cadre.k }); ambient($('amb2'), c);
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.93));
    if (!b) throw new Error('La photo n’a pas pu être préparée. Réessaie.');
    // Meme image renvoyee apres une coupure : meme identifiant, donc un seul tirage.
    const digest = new Uint8Array(await b.arrayBuffer()).reduce((h, v) => (h * 31 + v) | 0, 7) + ':' + b.size;
    if (digest !== retryKey) { retryKey = digest; retryId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join(''); }
    const id = retryId, q = new URLSearchParams({ id, layout, name: KIOSK ? '' : $('name').value.trim(), wall: !KIOSK && $('wall').checked ? '1' : '0' });
    me = await api('/api/photos?' + q, { method: 'POST', body: b });
    retryKey = ''; current = id; blob = b; shots = [];
    $('outImg').src = `/photos/${id}.jpg`; $('out').className = 'out';
    $('share').hidden = KIOSK; $('keep').hidden = !KIOSK || !me.address;
    if (KIOSK && me.address) { const z = qrcode(0, 'M'); z.addData(`${me.address}/photos/${id}.jpg`); z.make(); $('keepQr').innerHTML = z.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
    show('done'); status();
  } catch (e) { error(e.message); }
  finally { sending = false; $('send').disabled = false; $('send').textContent = $('err').hidden ? 'Oui, imprimer' : 'Réessayer'; }
}
$('send').onclick = send;

// ---------- Suivi ----------
const minutes = (s) => (s < 60 ? `environ ${s} secondes` : `environ ${Math.round(s / 60)} min`);
function label(p) {
  if (p.status === 'printed') return ['Elle est prête !', 'Va la chercher à l’imprimante.'];
  if (p.status === 'printing') return ['Ça imprime…', 'Encore quelques secondes.'];
  if (p.status === 'error') return ['Petit souci', 'Ta photo est gardée. L’hôte va relancer le tirage.'];
  if (me.paused) return ['En pause', 'Ta photo sortira à la reprise.'];
  return [p.position <= 1 ? 'C’est ton tour' : `${p.position - 1} avant toi`, `Ta photo sort dans ${minutes(p.wait)}.`];
}
function status() {
  const p = me.photos.find((x) => x.id === current);
  if (!p) return home();
  const [a, b] = label(p);
  if ($('stTitle').textContent !== a) $('stTitle').textContent = a;
  if ($('stText').textContent !== b) $('stText').textContent = b;
  $('out').className = 'out ' + p.status;
  $('again').textContent = KIOSK ? 'Au suivant !' : me.left ? `Une autre photo (reste ${me.left})` : 'Retour à l’accueil';
}
$('again').onclick = () => home();
$('share').onclick = async () => {
  const file = new File([blob], 'photobooth.jpg', { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'photobooth.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
function homeText() {
  $('title').textContent = $('camTitle').textContent = me.title; $('subtitle').textContent = $('camSub').textContent = me.subtitle; document.title = me.title;
  $('left').textContent = me.left ? `Encore ${me.left} tirage${me.left > 1 ? 's' : ''} pour toi` : 'Tous tes tirages sont utilisés. L’hôte peut t’en rajouter.';
  $('left').hidden = $('pick').hidden = $('mine').hidden = KIOSK; $('camBack').hidden = KIOSK;
  all('#home button').forEach((b) => { b.disabled = !me.left; });
  $('paused').hidden = !me.paused; all('[data-dare]').forEach((b) => { b.hidden = !me.dares.length; }); if (dare && !me.dares.length) setDare('');
  const key = JSON.stringify([me.photos, me.paused]);
  if (KIOSK || $('mine').dataset.key === key) return;
  $('mine').dataset.key = key;
  $('mine').replaceChildren(...me.photos.map((p) => {
    const a = document.createElement('a'), i = new Image(); i.src = a.href = `/photos/${p.id}.jpg`; i.alt = 'Enregistrer cette photo'; a.download = 'photobooth.jpg'; a.append(i, label(p)[0]); return a;
  }));
}
function home() { current = null; blob = null; fresh(); setDare(''); setLayout('single'); homeText(); if (KIOSK && live) openCamera(); else show('home'); }

// Borne : retour a l'accueil si plus personne ne touche l'ecran.
let touched = Date.now();
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touched = Date.now(); }, true);
if (KIOSK) setInterval(() => {
  const v = visible(), idle = Date.now() - touched;
  if (!sending && ((v === 'edit' && idle > 60000) || (v === 'done' && idle > 25000))) { touched = Date.now(); home(); }
}, 1000);

async function poll() {
  try {
    const first = !me; me = await api('/api/me'); await syncFrames();
    if (first || visible() === 'blocked') home(); else if (visible() === 'done') status(); else homeText();
  } catch (e) {
    if (!me || e.status === 403) { $('blockedText').textContent = e.message; show('blocked'); }
  }
  setTimeout(poll, 2500);
}
setLayout('single');
document.fonts.load('700 40px Geist').finally(poll);
