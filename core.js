/* OFPPT Hub v2.3 — offline-first teaching hub. App UI in English; documents for the DP in French.
   Data lives in Google Drive (hub.json) behind the owner's Apps Script. */
'use strict';
const APP_VERSION = '3.5.1';
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const DEVICE = NATIVE ? 'phone' : (/Android|iPhone/i.test(navigator.userAgent) ? 'phone-web' : 'laptop');
const LS = { data: 'hub.data', pending: 'hub.pending', api: 'hub.api', key: 'hub.key', lastSync: 'hub.lastSync', docs: 'hub.docs', seenVersion: 'hub.seenVersion', todoDone: 'hub.todoDone', live: 'hub.live', outq: 'hub.outq' };
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn(e); if (!window.__lsWarned) { window.__lsWarned = 1; setTimeout(() => typeof toast === 'function' && toast('The storage of this browser is full: sync now while online, and ask Claude to archive old groups.'), 500); } } },
  del(k) { try { localStorage.removeItem(k); } catch { } }
};
const ic = n => `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
let DATA = null;

/* ---------- dates ---------- */
const parseD = s => { if (!s) return null; const d = new Date(s + (s.length === 10 ? 'T12:00:00' : '')); return isNaN(d) ? null : d; };
const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = parseD(s); if (!d) return ''; d.setDate(d.getDate() + n); return iso(d); };
const daysTo = s => { const d = parseD(s); if (!d) return null; return Math.round((d - parseD(today())) / 864e5); };
const fmtFr = s => { const d = typeof s === 'string' ? parseD(s) : s; return d ? d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'; };
const fmt = s => { const d = parseD(s); return d ? d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '—'; };
const fmtLong = d => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const rel = s => { const n = daysTo(s); if (n === null) return ''; if (n === 0) return 'today'; if (n === 1) return 'tomorrow'; if (n === -1) return 'yesterday'; return n > 0 ? `in ${n} days` : `${-n} days ago`; };

/* ---------- domain ---------- */
const groupById = id => DATA.groups.find(g => g.id === id);
const liveGroups = () => DATA.groups.filter(g => !g.archived);
const student = (g, id) => (g.students || []).find(s => s.id === id);
const roster = g => (g.students || []).filter(s => !s.demo).sort((a, b) => (a.nom || a.name || '').localeCompare(b.nom || b.name || '', 'fr') || (a.prenom || '').localeCompare(b.prenom || '', 'fr'));
const doneHours = g => g.sessions.reduce((a, s) => a + (s.doneDate ? (s.doneHours ?? s.hours) : 0), 0);
const pct = g => g.hours ? Math.min(100, Math.round(doneHours(g) / g.hours * 100)) : 0;
const assessFor = (g, n) => g.assessments.filter(a => a.afterSession === n && a.type !== 'Diagnostic');
const sessStatus = s => s.doneDate ? ['done', 'Done'] : (s.plannedDate && daysTo(s.plannedDate) < 0 ? ['late', 'To confirm'] : (s.plannedDate && daysTo(s.plannedDate) === 0 ? ['warn', 'Today'] : ['', s.plannedDate ? 'Planned' : 'Not planned']));
const ccAvg = (g, t) => { const v = Object.values(g.marks || {}).map(m => m[t]).filter(x => x !== undefined && x !== null && x !== ''); return v.length ? v.reduce((a, b) => a + +b, 0) / v.length : null; };
const absCount = (g, id) => g.sessions.reduce((a, s) => a + (s.absents || []).filter(x => x === id).length, 0);
const initials = s => esc(((s.nom || s.name || '?')[0] || '') + ((s.prenom || ' ')[0] || ''));
const inSession = (st, s) => !st.joined || !(s.doneDate || s.plannedDate) || (s.doneDate || s.plannedDate) >= st.joined;
function attendanceRate(g) {
  const held = g.sessions.filter(s => s.doneDate), R = roster(g);
  if (!held.length || !R.length) return null;
  const abs = held.reduce((a, s) => a + (s.absents || []).length, 0), seats = held.reduce((a, s) => a + R.filter(st => inSession(st, s)).length, 0);
  return seats ? Math.round(100 - abs / seats * 100) : null;
}
function nextSession() {
  const list = [];
  for (const g of liveGroups()) for (const s of g.sessions) if (!s.doneDate && s.plannedDate && daysTo(s.plannedDate) >= 0) list.push({ g, s });
  list.sort((a, b) => (a.s.plannedDate + (a.s.plannedTime || '')).localeCompare(b.s.plannedDate + (b.s.plannedTime || '')));
  return list;
}
function deadlines() {
  const out = [];
  for (const g of liveGroups()) for (const a of g.assessments) {
    if (a.type === 'EFM') {
      if (a.plannedDate && !a.proposalSent) out.push({ g, key: `efmprop-${g.id}`, text: 'Send the EFM proposal to the DP', due: addDays(a.plannedDate, -20), kind: 'deadline' });
      if (a.doneDate && !a.gradesReturned) out.push({ g, key: `efmgrades-${g.id}`, text: 'Return EFM copies and marks to the DP', due: addDays(a.doneDate, 10), kind: 'deadline' });
      if (a.doneDate && !a.resultsPosted) out.push({ g, key: `efmres-${g.id}`, text: 'Post the EFM results', due: addDays(a.doneDate, 15), kind: 'deadline' });
    } else if (a.type.startsWith('CC') && !a.doneDate && a.plannedDate) {
      out.push({ g, key: `${a.type}-${g.id}`, text: `${a.type}${a.format ? ' (' + a.format.toLowerCase() + ')' : ''} · covers ${a.covers}`, due: a.plannedDate, kind: 'exam' });
    }
  }
  return out;
}
function todos() {
  const out = [], t = today();
  for (const g of liveGroups()) for (const s of g.sessions) {
    if (!s.doneDate && s.plannedDate && s.plannedDate < t) out.push({ key: `confirm-${g.id}-${s.n}`, g, text: `Confirm S${s.n} was taught and who was absent`, due: s.plannedDate, link: `#/group/${g.id}/s/${s.n}` });
    const d = daysTo(s.plannedDate);
    if (!s.doneDate && d !== null && d >= 0 && d <= 1) {
      out.push({ key: `lesson-${g.id}-${s.n}`, g, text: `S${s.n} lesson ready · ${s.title}`, due: s.plannedDate, link: `#/group/${g.id}/s/${s.n}` });
      out.push({ key: `copies-${g.id}-${s.n}`, g, text: `Print ${roster(g).length || g.effectif} copies of the S${s.n} handout`, due: s.plannedDate });
      out.push({ key: `att-${g.id}-${s.n}`, g, text: `Take attendance in S${s.n}`, due: s.plannedDate, link: `#/class/${g.id}/${s.n}` });
    }
  }
  for (const x of deadlines()) { const d = daysTo(x.due); if (d !== null && d <= 14) out.push({ key: x.key, g: x.g, text: x.text, due: x.due, deadline: true }); }
  for (const x of (DATA.todos || [])) out.push({ key: 'c-' + x.id, id: x.id, g: x.group ? groupById(x.group) : null, text: x.text, due: x.due || '', time: x.time || '', claude: !x.manual, manual: !!x.manual, done: !!x.done, gkey: 'todo-' + x.id });
  return out.sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
}
const doneMap = () => ls.get(LS.todoDone, {});
const isDone = x => x.id ? !!x.done : doneMap()[x.key] === true;
const inGcal = key => !!(DATA.gcal || {})[key];
/* private images (photo, signature) live in Drive › OFPPT Hub › assets; cached offline in IndexedDB */
const ASSET = {};
async function loadAssets() {
  const t = DATA.trainer || {};
  for (const [k, id] of [['photo', t.photoFileId], ['signature', t.signatureFileId]]) {
    if (!id || ASSET[k + 'Id'] === id) continue;
    try { let f = await idb.get(id); if (!f && navigator.onLine && ls.get(LS.api)) { await fetchFile(id); f = await idb.get(id); }
      if (f) { ASSET[k] = URL.createObjectURL(fileBlob(f)); ASSET[k + 'Id'] = id; render(); } } catch (e) { console.warn(e); }
  }
}

/* ---------- operations ---------- */
function queue(op) {
  op.at = new Date().toISOString();
  const p = ls.get(LS.pending, []); p.push(op); ls.set(LS.pending, p);
  HubOps.apply(DATA, op); ls.set(LS.data, DATA);
  render(); sync();
}

/* ---------- sync with Drive (owner's Apps Script) ---------- */
let syncing = false, syncErr = '';
function setSync(state, text) { const d = $('#syncDot'); if (d) d.className = 'dot ' + state; const t = $('#syncText'); if (t) t.textContent = text; }
function syncLabel() {
  const api = ls.get(LS.api), p = ls.get(LS.pending, []).length, last = ls.get(LS.lastSync);
  if (!api) return setSync('off', 'Not connected');
  if (!navigator.onLine) return setSync('off', p ? `Offline · ${p} waiting` : 'Offline');
  setSync('ok', last ? 'Synced ' + new Date(last).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : 'Online');
}
async function sync(manual = false) {
  const api = ls.get(LS.api), key = ls.get(LS.key);
  if (!api || !key || syncing) { syncLabel(); return; }
  if (!navigator.onLine) { syncLabel(); if (manual) toast('Offline: changes will be sent later'); return; }
  syncing = true; setSync('busy', 'Syncing…');
  try {
    const pending = ls.get(LS.pending, []);
    const res = pending.length
      ? await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, ops: pending, device: DEVICE }) })
      : await fetch(`${api}?action=data&key=${encodeURIComponent(key)}&t=${Date.now()}`);
    const j = await res.json(); if (j.error) throw new Error(j.error);
    const data = j.data || j; if (!data.groups) throw new Error('Unexpected answer');
    if (pending.length) ls.set(LS.pending, ls.get(LS.pending, []).slice(pending.length));
    DATA = data; ls.get(LS.pending, []).forEach(op => HubOps.apply(DATA, op));
    ls.set(LS.data, DATA); ls.set(LS.lastSync, Date.now());
    syncErr = ''; syncing = false; render(); loadAssets(); scheduleNotifications(); flushInbox(); refreshDocs(); if (manual) toast('Synced with Drive');
  } catch (e) { console.warn(e); syncing = false; syncErr = e.message || 'network'; setSync('off', 'Sync error'); if (!ls.get(LS.data)) render(); if (manual) toast('Could not sync: ' + e.message); return; }
  syncLabel();
}

/* ---------- offline files (IndexedDB) ---------- */
const idb = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((ok, ko) => { const r = indexedDB.open('ofppt-hub', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((ok, ko) => { const t = db.transaction('files', mode); const q = fn(t.objectStore('files')); t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), put: (k, v) => tx('readwrite', s => s.put(v, k)), keys: () => tx('readonly', s => s.getAllKeys()) };
})();
let offlineKeys = new Set();
async function refreshOfflineKeys() { try { offlineKeys = new Set(await idb.keys()); } catch { } }
let docsBusy = false;
async function refreshDocs() {
  const api = ls.get(LS.api), key = ls.get(LS.key);
  if (docsBusy || !api || !navigator.onLine) return; docsBusy = true;
  try { const j = await (await fetch(`${api}?action=docs&key=${encodeURIComponent(key)}`)).json(); if (!j.error) { ls.set(LS.docs, j); await autoCacheDocs(j); } } catch (e) { console.warn(e); }
  docsBusy = false; if (location.hash.startsWith('#/docs')) render();
}
async function autoCacheDocs(j) {
  for (const f of [...(j.documents || []), ...(j.lessons || [])]) {
    try { const have = await idb.get(f.id); if (!have || (have.modified || '') < f.modified) await fetchFile(f.id, f.modified); } catch (e) { console.warn(e); }
  }
  await refreshOfflineKeys();
}
async function fetchFile(id, modified) {
  const api = ls.get(LS.api), key = ls.get(LS.key);
  const j = await (await fetch(`${api}?action=file&id=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`)).json();
  if (j.error) throw new Error(j.error);
  await idb.put(id, { name: j.name, mime: j.mime, html: j.content, base64: j.base64, modified: modified || new Date().toISOString(), at: Date.now() }); offlineKeys.add(id);
}
function fileBlob(f) {
  if (f.base64) { const bin = atob(f.base64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: f.mime }); }
  return new Blob([f.html || ''], { type: f.mime && f.mime !== 'application/json' ? f.mime : 'text/html' });
}
const toB64 = f => f.base64 || btoa(unescape(encodeURIComponent(f.html || '')));
async function openDoc(id) {
  let f = await idb.get(id);
  if (!f) { if (!navigator.onLine) return toast('Not available offline yet'); toast('Downloading…'); await fetchFile(id); f = await idb.get(id); }
  if (/html/.test(f.mime || 'text/html') && !f.base64) { const html = (f.html || '').replace(/<html([^>]*?)>/i, (m, a) => `<html${a.replace(/\sdata-theme="[^"]*"/, '')} data-theme="${isDark() ? 'dark' : 'light'}">`); return showViewer(f.name.replace(/\.html?$/i, ''), URL.createObjectURL(new Blob([html], { type: 'text/html' }))); }
  if (NATIVE && window.HubNative) return window.HubNative.openFile(f.name, f.mime, toB64(f));
  const a = document.createElement('a'); a.href = URL.createObjectURL(fileBlob(f)); a.target = '_blank'; a.rel = 'noopener';
  if (!/pdf|image/.test(f.mime)) a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
}
async function shareDoc(id) {
  const f = await idb.get(id); if (!f) return toast('Download the document first');
  if (NATIVE && window.HubNative) return window.HubNative.shareFile(f.name, f.mime, toB64(f));
  const file = new File([fileBlob(f)], f.name, { type: f.mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: f.name });
  toast('Sharing is not available here: open the file and send it from there');
}
/* lesson zoom: touchpad pinch (= ctrl + wheel), Ctrl +/−/0, or the − 100% + buttons */
let vZoom = ls.get('hub.lzoom', 1);
function setZoom(z) {
  vZoom = Math.min(3, Math.max(0.5, Math.round(z * 100) / 100)); ls.set('hub.lzoom', vZoom);
  $('#vzPct').textContent = Math.round(vZoom * 100) + '%';
  try { const d = $('#viewerFrame').contentDocument; if (d && d.documentElement) d.documentElement.style.zoom = vZoom; } catch { }
}
function zoomWheel(e) { if (!e.ctrlKey) return; e.preventDefault(); setZoom(vZoom * Math.exp(-e.deltaY * 0.01)); }
function zoomKeys(e) {
  if (e.key === 'Escape') { closeViewer(); return; }
  if (!(e.ctrlKey || e.metaKey)) { if (e.key === '+') setZoom(vZoom + 0.1); else if (e.key === '-') setZoom(vZoom - 0.1); return; }
  if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(vZoom + 0.1); }
  else if (e.key === '-') { e.preventDefault(); setZoom(vZoom - 0.1); }
  else if (e.key === '0') { e.preventDefault(); setZoom(1); }
}
$('#viewerFrame').addEventListener('load', () => {
  try { const w = $('#viewerFrame').contentWindow; if (!w || w.location.href === 'about:blank') return;
    w.addEventListener('wheel', zoomWheel, { passive: false }); w.addEventListener('keydown', zoomKeys); setZoom(vZoom); themeFrame(); deckNav(); } catch { }
});
$('#viewer').addEventListener('wheel', zoomWheel, { passive: false });
document.addEventListener('keydown', e => { if ($('#viewer').hidden) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') { if (deckGo(1)) e.preventDefault(); return; } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { if (deckGo(-1)) e.preventDefault(); return; } if (e.key !== 'Escape') zoomKeys(e); });
$('#vPrev').onclick = () => deckGo(-1); $('#vNext').onclick = () => deckGo(1);
$('#vzIn').onclick = () => setZoom(vZoom + 0.1); $('#vzOut').onclick = () => setZoom(vZoom - 0.1); $('#vzPct').onclick = () => setZoom(1);
/* lessons and course maps follow the app's day/night mode (they style :root[data-theme]) */
function themeFrame() { const vb = $('#viewerTheme'); if (vb) vb.innerHTML = ic(isDark() ? 'sun' : 'moon'); try { const d = $('#viewerFrame').contentDocument; if (d && d.documentElement) d.documentElement.dataset.theme = isDark() ? 'dark' : 'light'; } catch { } }
/* lesson decks: Prev / slide counter / Next live in the viewer's top bar (the deck's own footer is hidden) */
function deckDoc() { try { const d = $('#viewerFrame').contentDocument; return d && d.getElementById('nextBtn') && d.getElementById('prevBtn') ? d : null; } catch { return null; } }
function deckCount() { const d = deckDoc(); if (!d) return; const n = d.getElementById('slideNum'), t = d.getElementById('slideTotal'), p = d.getElementById('slidePart');
  $('#vCount').textContent = n && t ? `${p ? p.textContent + ' · ' : ''}${n.textContent} / ${t.textContent}` : ''; }
function deckNav() {
  const d = deckDoc(); $('#vNav').hidden = !d; if (!d) return;
  const f = d.querySelector('.deck-footer'); if (f) f.style.display = 'none';
  const st = d.createElement('style'); st.textContent = '.deck-footer{display:none!important}'; d.head.appendChild(st);
  const n = d.getElementById('slideNum'); if (n) new MutationObserver(deckCount).observe(n.parentNode, { childList: true, subtree: true, characterData: true });
  deckCount();
}
function deckGo(dir) { const d = deckDoc(); if (!d) return false; d.getElementById(dir > 0 ? 'nextBtn' : 'prevBtn').click(); setTimeout(deckCount, 50); return true; }
function showViewer(title, src) { $('#vNav').hidden = true; $('#viewerTitle').textContent = title; $('#vzPct').textContent = Math.round(vZoom * 100) + '%'; $('#viewerFrame').src = src; $('#viewer').hidden = false; document.body.style.overflow = 'hidden'; }
function closeViewer() { if ($('#viewer').hidden) return false; const fr = $('#viewerFrame'); if (fr.src.startsWith('blob:')) URL.revokeObjectURL(fr.src); fr.src = 'about:blank'; $('#viewer').hidden = true; $('#viewer').classList.remove('full'); $('#viewerFull').innerHTML = ic('maximize'); document.body.style.overflow = ''; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); return true; }
$('#viewerClose').onclick = closeViewer; $('#viewerTheme').onclick = () => { toggleTheme(); if (typeof render === 'function') render(); };
/* full display = the lesson fills the whole window (no browser Fullscreen API: it blocks touchpad pinch-zoom).
   On the laptop, F11 makes the window itself full screen and pinch keeps working. */
$('#viewerFull').onclick = () => { const v = $('#viewer'), on = v.classList.toggle('full'); $('#viewerFull').innerHTML = ic(on ? 'minimize' : 'maximize'); if (on && !NATIVE && !ls.get('hub.f11tip')) { ls.set('hub.f11tip', 1); toast('Tip: press F11 to hide the window bar too'); } };
$('#viewer').addEventListener('click', e => { if (e.target.id === 'viewer') closeViewer(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); });
window.hubBack = () => (typeof closeTopic === 'function' && closeTopic()) || closeViewer();
/* lessons open inside the app (offline copy from Drive › lessons) */
async function openLesson(g, s) {
  window.VIEWCTX = { g: g.id, n: s.n };
  if (s.lessonFileId) return openDoc(s.lessonFileId);
  if (s.lessonUrl) { window.open(s.lessonUrl, '_blank', 'noopener'); return toast('This lesson is only online for now: Claude will add it to the app'); }
  toast('No lesson yet');
}

/* ---------- day / night ---------- */
const THEMES = [['auto', 'Auto', 'settings'], ['light', 'Day', 'sun'], ['dark', 'Night', 'moon']];
function themeNow() { return ls.get('hub.theme', 'auto'); }
function isDark() { const t = themeNow(); return t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); }
function applyTheme(t) {
  ls.set('hub.theme', t); if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = isDark() ? '#0C1522' : '#EEF4F7';
  const b = $('#themeBtn'); if (b) b.innerHTML = `${ic(isDark() ? 'sun' : 'moon')}<span>${isDark() ? 'Day mode' : 'Night mode'}</span>`;
  if (window.HubNative && window.HubNative.statusBar) window.HubNative.statusBar(isDark());
  if (typeof themeFrame === 'function') themeFrame();
}
function toggleTheme() { applyTheme(isDark() ? 'light' : 'dark'); }
$('#themeBtn').onclick = toggleTheme;
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(themeNow()));

/* ---------- inbox (app → Claude), queued offline ---------- */
function b64(file) { return new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(file); }); }
async function shrinkImage(file) {
  if (!/^image\//.test(file.type)) return file;
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
  const sc = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise(ok => c.toBlob(b => ok(new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.85));
}
async function queueInbox(item) {
  const q = ls.get(LS.outq, []); q.push(Object.assign({ at: new Date().toISOString() }, item));
  try { localStorage.setItem(LS.outq, JSON.stringify(q)); } catch { throw new Error('Storage full: connect to send what is waiting'); }
  flushInbox();
}
let flushing = false;
async function flushInbox() {
  const api = ls.get(LS.api), key = ls.get(LS.key);
  if (flushing || !api || !navigator.onLine) return; flushing = true;
  try {
    if (!ls.get('hub.scriptV2')) { const pj = await (await fetch(`${api}?action=ping&key=${encodeURIComponent(key)}`)).json(); if (!(pj.version >= 2)) throw new Error('sync script v1'); ls.set('hub.scriptV2', true); }
    let q = ls.get(LS.outq, []);
    while (q.length) {
      const j = await (await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, action: 'inbox', item: q[0], device: DEVICE }) })).json();
      if (!j.ok) throw new Error(j.error || 'send'); q = ls.get(LS.outq, []).slice(1); ls.set(LS.outq, q);
    }
  } catch (e) { console.warn(e); }
  flushing = false; if (location.hash.startsWith('#/claude')) render();
}

/* ---------- reminders (native notifications) ---------- */
function reminderList() {
  const out = []; let id = 1000;
  const at = (date, time) => { const d = parseD(date); if (!d) return null; const [h, m] = (time || '07:30').split(':').map(Number); d.setHours(h, m || 0, 0, 0); return d; };
  for (const g of liveGroups()) for (const s of g.sessions) if (!s.doneDate && s.plannedDate) {
    const d = at(s.plannedDate, s.plannedTime); if (!d) continue; if (s.plannedTime) d.setMinutes(d.getMinutes() - 30);
    if (d > new Date()) out.push({ id: id++, title: `${g.code} · Session ${s.n}${s.plannedTime ? ' at ' + s.plannedTime : ' today'}${s.room ? ' · room ' + s.room : ''}`, body: s.title + (s.lessonFileId ? ' · lesson ready ✓' : ' · no lesson yet'), at: d });
  }
  for (const g of liveGroups()) for (const s of g.sessions) if (!s.doneDate && s.plannedDate) {
    const st = String(s.plannedTime || g.time || '13:30').match(/(\d{1,2}):(\d{2})/), d = at(s.plannedDate, st ? `${st[1]}:${st[2]}` : '13:30'); if (!d) continue;
    d.setMinutes(d.getMinutes() + Math.round((s.hours || 5) * 60) + 60); if (d > new Date()) out.push({ id: id++, title: `${g.code} · S${s.n}: report not done yet`, body: 'Tap to mark the session done (absents, late) or speak your report.', at: d });
  }
  for (const x of deadlines()) { const d = at(x.due, '09:00'); if (d) { d.setDate(d.getDate() - 1); if (d > new Date()) out.push({ id: id++, title: `${x.g.code} · due tomorrow`, body: x.text, at: d }); } }
  if (typeof fridayReminders === 'function') try { out.push(...fridayReminders(id)); } catch (e) { }
  return out.slice(0, 64);
}
async function scheduleNotifications() { if (NATIVE && window.HubNative) { try { await window.HubNative.schedule(reminderList()); } catch (e) { console.warn(e); } } }

