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

let word = null; // { kind, name, to, text } : carte ou resolution en cours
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
function show(id) { for (const s of SCREENS) $(s).hidden = s !== id; $('veil').hidden = $('wordVeil').hidden = true; scrollTo(0, 0); if (id !== 'cam') stopCamera();
  // Le bouton retour du telephone ramene a l'accueil au lieu de quitter l'appli.
  if (!KIOSK && ['cam', 'edit', 'done'].includes(id) && !(history.state && history.state.photobooth)) history.pushState({ photobooth: 1 }, '');
}
const visible = () => SCREENS.find((s) => !$(s).hidden);

// ---------- Tirage : 10x15 cm a 300 dpi, debout ou couche selon la photo (voir cadre.js) ----------
const cv = $('cv'), LOOKS = Cadre.LOOKS, makeShot = Cadre.makeShot;
const PLAIN = { id: 'simple', label: 'Classique', bg: '#ffffff', fg: '#2a0e2c', deco: '#ffffff', m: 70, font: 'moderne', pattern: 'uni', text: true, images: {} };
const format = () => Cadre.format(layout, shots[0]);
const landscape = () => format() === 'couche';
const size = () => Cadre.SIZES[format()];
const POSES = 4;
const choices = () => { const l = [...(kid ? Cadre.KIDS : []), ...me.frames].filter((f) => Cadre.fits(f, format())); return l.length ? l : [PLAIN]; };
const chosen = () => { const f = choices().find((x) => x.id === frame) || choices()[0]; return word ? { ...f, text: true } : f; };
const slots = () => Cadre.slots(chosen(), format());
const render = (canvas, { f = chosen(), l = look, scale = 1, outline = false } = {}) => Cadre.render(canvas, f, format(), { shots, look: l, title: me.title, subtitle: dare || me.subtitle, scale, active: outline ? active : -1,
  note: word && { head: word.kind === 'card' ? `Pour ${word.to}, de ${word.name}` : `${word.name} en ${me.year}`, body: word.text } });
function ambient(c, src) { const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(src, 0, 0, c.width, c.height); }
const draw = () => render(cv, { outline: layout === 'collage' && tab === 'recadrer' });
let framesKey = '';
async function syncFrames() { // l'hote peut changer les cadres pendant la fete
  const key = JSON.stringify([me.frames, me.title, me.subtitle, me.format, me.collage]);
  if (key === framesKey) return;
  framesKey = key; Cadre.setPaper(me.format); all('[data-layout=single]').forEach((b) => { b.parentElement.hidden = !me.collage; }); await Cadre.prepare([...me.frames, ...(me.kids ? Cadre.KIDS : [])]);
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
  shooting = true; hush(); const run = camRun, n = layout === 'collage' ? POSES : 1, only = shots.length ? active : -1;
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
all('[data-shoot]').forEach((b) => { b.onclick = () => { word = null; fresh(); shoot(); }; });
$('pick').onclick = () => { word = null; fresh(); $('fLib').click(); };
// ---------- Defis ----------
// kid : '' pour les grands, sinon la tranche d'age (p = 1-3, m = 4-6, g = 7-9). Le dessin aide ceux qui ne lisent pas.
let dare = '', kid = '', age = 'm', pack = [], packOf = '';
const talk = 'speechSynthesis' in window;
function hush() { if (talk) speechSynthesis.cancel(); }
function setDare(line) {
  hush();
  const m = /^(\p{Extended_Pictographic}\S*)\s+(.+)$/u.exec(line), emo = m ? m[1] : ''; dare = m ? m[2] : line;
  all('.dare').forEach((p) => {
    p.replaceChildren(); p.classList.remove('new'); if (!dare) return;
    if (emo) { const e = document.createElement('span'); e.className = 'emo'; e.textContent = emo; e.setAttribute('aria-hidden', 'true'); p.append(e); }
    p.append(dare); void p.offsetWidth; p.classList.add('new');
  });
  dareButtons();
}
function dareButtons() {
  if (!me) return;
  all('[data-dare]').forEach((b) => { b.hidden = !me.dares.length; (b.querySelector('b') || b).textContent = kid ? 'Pour les grands' : dare ? 'Un autre défi' : 'Tirer un défi'; });
  all('[data-kid]').forEach((b) => { b.hidden = !me.kids; (b.querySelector('b') || b).textContent = kid ? 'Un autre défi' : b.dataset.kid || 'Défi enfant'; });
  document.body.classList.toggle('kid', !!kid); document.body.classList.toggle('has-dare', !!dare); $('dareHome').hidden = !dare; $('camBack').hidden = KIOSK && !dare; all('.ages').forEach((s) => { s.hidden = !kid; }); all('[data-age]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.age === kid));
  all('[data-listen]').forEach((b) => { b.hidden = !kid || !talk; });
  $('wallText').textContent = kid ? 'Un parent est d’accord pour montrer la photo sur l’écran de la fête' : 'Montrer aussi ma photo sur l’écran de la fête';
}
let lastLine = '';
function drawDare(who) { // on epuise la pioche avant de revoir un defi
  const list = (who ? (me.kids || {})[who] : me.dares) || []; kid = who;
  if (packOf !== who) { pack = []; packOf = who; }
  pack = pack.filter((d) => list.includes(d));
  if (!pack.length) pack = list.filter((d) => d !== lastLine || list.length === 1);
  lastLine = pack.splice(Math.floor(Math.random() * pack.length), 1)[0] || ''; setDare(lastLine);
  if (!KIOSK && !(history.state && history.state.photobooth)) history.pushState({ photobooth: 1 }, '');
}
$('dareHome').onclick = () => { kid = ''; setDare(''); };
all('[data-dare]').forEach((b) => { b.onclick = () => drawDare(''); });
all('[data-kid]').forEach((b) => { b.onclick = () => drawDare(age); });
all('[data-age]').forEach((b) => { b.onclick = () => { age = b.dataset.age; drawDare(age); }; });
all('[data-listen]').forEach((b) => { b.onclick = () => { hush(); const u = new SpeechSynthesisUtterance(dare); u.lang = 'fr-FR'; u.rate = 0.9; speechSynthesis.speak(u); }; });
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
  $('step').textContent = full ? (word ? (word.kind === 'card' ? 'Ta carte' : 'Ta résolution') : kid ? 'Bravo\u00a0!' : dare ? 'Défi relevé\u00a0!' : 'Ta photo est belle\u00a0!') : `${m} photo${m > 1 ? 's' : ''} sur ${POSES}`;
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
      render(t, { scale: 0.2, ...(isFrame ? { f: word ? { ...v, text: true } : v } : { l: k }) });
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
const leave = () => !sending && (visible() !== 'edit' || !shots.some(Boolean) || confirm('Revenir à l’accueil ? Cette photo ne sera pas gardée.'));
$('back').onclick = () => { if (leave()) home(); };
addEventListener('popstate', () => {
  if (KIOSK || !me || ['home', 'blocked'].includes(visible())) { $('wordVeil').hidden = true; if (dare) { kid = ''; setDare(''); } return; }
  if (!$('veil').hidden && !sending) { $('veil').hidden = true; history.pushState({ photobooth: 1 }, ''); } else if (leave()) home(); else history.pushState({ photobooth: 1 }, '');
});
$('redo').onclick = () => { if (!sending) home(); };

// ---------- Envoi ----------
function error(m) { $('err').textContent = m || ''; $('err').hidden = !m; }
$('print').onclick = () => { error(''); $('name').value = me.name; all('.ask').forEach((x) => { x.hidden = KIOSK || !!word; }); if (word && word.kind === 'resolution') $('wall').closest('label').hidden = false;
  $('bookAsk').hidden = !(word && word.kind === 'resolution'); $('inBook').checked = false; $('shT').textContent = word && word.kind === 'card' ? 'On envoie la carte ?' : 'On l’imprime ?'; $('veil').hidden = false; if (KIOSK) send(); else $('send').focus(); };
$('cancel').onclick = () => { if (!sending) $('veil').hidden = true; };
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$('veil').hidden) $('cancel').click(); $('wordVeil').hidden = true; });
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
    const id = retryId, q = new URLSearchParams({ id, layout, name: KIOSK ? '' : word ? word.name : $('name').value.trim(), wall: !KIOSK && $('wall').checked ? '1' : '0', card: word && word.kind === 'card' ? '1' : '0' });
    me = await api('/api/photos?' + q, { method: 'POST', body: b });
    if (word && word.kind === 'resolution' && $('inBook').checked) await postBook('resolution', word.name, word.text, id).catch(() => alert('Ta photo est bien partie, mais pas le livre d’or. Ajoute ta résolution depuis « Laisser un mot ».'));
    retryKey = ''; current = id; blob = b; shots = [];
    if (word) { texts[word.kind] = ''; if (word.kind === 'card') $('wTo').value = ''; }
    $('outImg').src = `/photos/${id}.jpg`; $('out').className = 'out';
    $('share').hidden = KIOSK; $('keep').hidden = !KIOSK || !me.address;
    if (KIOSK && me.address) { const z = qrcode(0, 'M'); z.addData(`${me.address}/photos/${id}.jpg`); z.make(); $('keepQr').innerHTML = z.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
    show('done'); status();
  } catch (e) { error(e.message); }
  finally { sending = false; $('send').disabled = false; $('send').textContent = $('err').hidden ? 'Oui, imprimer' : 'Réessayer'; }
}
$('send').onclick = send;

// ---------- Laisser un mot : carte, resolution, livre d'or ----------
const IDEAS = [
  'Répondre aux messages avant 2028', 'Arrêter de dire « on se fait ça bientôt »', 'Aller au sport au moins une fois', 'Ne plus acheter de plantes que je vais tuer', 'Apprendre à cuisiner autre chose que des pâtes',
  'Voir les copains plus souvent', 'Arriver à l’heure, ou au moins le même jour', 'Dormir avant minuit, sauf ce soir', 'Trier les 14 000 photos de mon téléphone', 'Dire oui à une aventure imprévue',
  'Appeler ma famille sans raison', 'Finir un livre commencé en 2024', 'Moins d’écran, plus d’apéros', 'Oser enfin ce projet', 'Garder ces résolutions jusqu’au 3 janvier',
];
const KINDS = {
  card: { max: 80, label: 'Ton mot', go: 'Prendre la photo', hint: () => 'Ton mot est imprimé sur ta photo. Cette carte ne compte pas dans tes tirages. ' + (me.holdCards ? 'L’hôte l’imprime au moment de la distribution, et peut la voir.' : 'Elle sort tout de suite, et l’hôte peut la voir.') },
  resolution: { max: 80, label: 'Ta résolution', go: 'Prendre la photo', hint: () => `Imprimée sur ta photo, pour que personne ne l’oublie en ${me.year}.` },
  mot: { max: 400, label: 'Ton message', go: 'Ajouter au livre d’or', hint: () => 'Personne ne le lit ce soir. L’hôte enverra le livre d’or à tous les invités après la fête.' },
};
const texts = { card: '', resolution: '', mot: '' }; let kind = 'card', bookId = null, bookKey = '';
const hexId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('');
function postBook(k, name, body, photo = '') { // meme message renvoye : meme identifiant, donc un seul ajout
  const key = [k, name, body, photo].join('|'); if (key !== bookKey) { bookKey = key; bookId = hexId(); }
  return api('/api/book', { method: 'POST', body: JSON.stringify({ id: bookId, kind: k, name, text: body, photo }) });
}
function wordError(m) { $('wErr').textContent = m || ''; $('wErr').hidden = !m; if (m) $('wErr').scrollIntoView({ block: 'center' }); }
function count() { $('wCount').textContent = `${$('wText').value.length} / ${KINDS[kind].max}`; }
function wordKind(k) {
  kind = k; const K = KINDS[k]; wordError('');
  all('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === k));
  $('wHint').textContent = K.hint(); $('wLabel').textContent = K.label; $('wText').maxLength = K.max; $('wText').value = texts[k]; $('wGo').textContent = K.go; count();
  $('wToBox').hidden = k !== 'card'; $('wWho').hidden = true; $('wIdea').hidden = k !== 'resolution'; $('wBook').hidden = k !== 'resolution'; $('wDraw').hidden = me.friends.length < 3;
  $('wGo').hidden = k === 'resolution' && !me.left;
}
$('word').onclick = () => { if (!$('wName').value) $('wName').value = me.name; $('wordVeil').hidden = false; wordKind(kind); };
$('wClose').onclick = () => { $('wordVeil').hidden = true; };
all('[data-kind]').forEach((b) => { b.onclick = () => wordKind(b.dataset.kind); });
for (const i of ['wName', 'wTo']) $(i).oninput = () => wordError('');
$('wText').oninput = () => { wordError(''); texts[kind] = $('wText').value; count(); };
let ideas = [];
$('wIdea').onclick = () => { if (!ideas.length) ideas = [...IDEAS]; $('wText').value = texts.resolution = ideas.splice(Math.floor(Math.random() * ideas.length), 1)[0]; count(); };
function drawnFor(to) { $('wTo').value = to; $('wWho').hidden = true; $('wDraw').textContent = `Tu as tiré ${to}`; }
async function drawAs(name) {
  wordError('');
  try { me = await api('/api/draw', { method: 'POST', body: JSON.stringify({ me: name }) }); $('wName').value = name; drawnFor(me.drawn); }
  catch (e) { wordError(e.message); }
}
$('wDraw').onclick = () => {
  if (me.drawn) return drawnFor(me.drawn);
  $('wWho').hidden = false;
  $('wWho').lastElementChild.replaceChildren(...me.friends.map((n) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => drawAs(n); return b; }));
};
function wordReady() {
  const name = $('wName').value.trim(), to = $('wTo').value.trim(), body = $('wText').value.replace(/\s+/g, ' ').trim();
  const lack = !name ? ['wName', 'Écris ton prénom.'] : kind === 'card' && !to ? ['wTo', 'Pour qui est cette carte ?'] : !body ? ['wText', 'Écris ton message.'] : null;
  if (lack) { wordError(lack[1]); $(lack[0]).focus(); return null; }
  wordError(''); return { kind, name, to, text: body };
}
async function toBook(w) {
  $('wGo').disabled = $('wBook').disabled = true;
  try { await postBook(w.kind, w.name, w.text); texts[w.kind] = ''; $('wText').value = ''; count(); $('wHint').textContent = 'C’est dans le livre d’or, merci ! Tu peux en écrire un autre ou fermer.'; $('wHint').scrollIntoView({ block: 'center' }); }
  catch (e) { wordError(e.message); } finally { $('wGo').disabled = $('wBook').disabled = false; }
}
$('wGo').onclick = () => {
  const w = wordReady(); if (!w) return;
  if (kind === 'mot') return toBook(w);
  word = w; kid = ''; setDare(''); setLayout('single'); fresh(); $('wordVeil').hidden = true; shoot();
};
$('wBook').onclick = () => { const w = wordReady(); if (w) toBook(w); };

// ---------- Suivi ----------
const minutes = (s) => (s < 60 ? `environ ${s} secondes` : `environ ${Math.round(s / 60)} min`);
function label(p) {
  if (p.status === 'printed') return ['Elle est prête\u00a0!', 'Va la chercher à l’imprimante.'];
  if (p.status === 'printing') return ['Ça imprime…', 'Encore quelques secondes.'];
  if (p.status === 'held') return ['Ta carte est au chaud', 'L’hôte l’imprimera au moment de la distribution.'];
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
$('again').onclick = $('doneHome').onclick = () => home();
// Une photo deja envoyee se rouvre dans l'appli, avec son suivi et le bouton pour la garder.
async function openPhoto(id) {
  try {
    const r = await fetch(`/photos/${id}.jpg`); if (!r.ok) throw new Error(); blob = await r.blob();
    current = id; $('outImg').src = `/photos/${id}.jpg`; $('out').className = 'out printed'; $('share').hidden = false; $('keep').hidden = true;
    await $('outImg').decode().catch(() => {}); ambient($('amb2'), $('outImg')); show('done'); status();
  } catch { alert('Cette photo ne s’ouvre pas. Vérifie que tu es sur le Wi-Fi de la fête.'); }
}
$('share').onclick = async () => {
  const file = new File([blob], 'photobooth.jpg', { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'photobooth.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
function homeText() {
  $('title').textContent = $('camTitle').textContent = me.title; $('camSub').textContent = me.subtitle; document.title = me.title;
  $('left').innerText = `Encore\n${me.left} tirage${me.left > 1 ? 's' : ''}`; $('left').hidden = KIOSK || !me.left; $('none').hidden = !!me.left;
  $('pick').hidden = KIOSK; $('mineBtn').hidden = KIOSK || !me.photos.length; $('mineBtn').textContent = `Mes photos (${me.photos.length})`;   all('#home button').forEach((b) => { b.disabled = !me.left && !['word', 'mineBtn', 'dareHome'].includes(b.id) && !b.closest('#mine'); }); $('word').hidden = KIOSK || !me.word;
  $('paused').hidden = !me.paused; if (dare && !(kid ? me.kids : me.dares.length)) { kid = ''; setDare(''); } dareButtons();
  const key = JSON.stringify([me.photos, me.paused]);
  if (KIOSK || $('mine').dataset.key === key) return;
  $('mine').dataset.key = key;
  $('mine').replaceChildren(...me.photos.map((p) => {
    const a = document.createElement('button'), i = new Image(); i.src = `/photos/${p.id}.jpg`; i.alt = 'Ouvrir cette photo'; a.onclick = () => openPhoto(p.id); a.append(i, label(p)[0]); return a;
  }));
}
$('mineBtn').onclick = () => { const open = $('mine').hidden; $('mine').hidden = !open; $('mineBtn').setAttribute('aria-expanded', open); if (open) $('mine').scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
function home() { current = null; blob = null; fresh(); word = null; kid = ''; setDare(''); setLayout('single'); homeText(); if (KIOSK && live) openCamera(); else show('home'); }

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
