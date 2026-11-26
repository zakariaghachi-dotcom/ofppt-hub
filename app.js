/* OFPPT Hub v2.1 — offline-first teaching hub. App UI in English; documents for the DP in French.
   Data lives in Google Drive (hub.json) behind the owner's Apps Script. */
'use strict';
const APP_VERSION = '2.1.0';
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const DEVICE = NATIVE ? 'phone' : (/Android|iPhone/i.test(navigator.userAgent) ? 'phone-web' : 'laptop');
const LS = { data: 'hub.data', pending: 'hub.pending', api: 'hub.api', key: 'hub.key', lastSync: 'hub.lastSync', docs: 'hub.docs', seenVersion: 'hub.seenVersion', todoDone: 'hub.todoDone', live: 'hub.live', outq: 'hub.outq' };
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn(e); } },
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
const student = (g, id) => (g.students || []).find(s => s.id === id);
const doneHours = g => g.sessions.reduce((a, s) => a + (s.doneDate ? (s.doneHours ?? s.hours) : 0), 0);
const pct = g => g.hours ? Math.min(100, Math.round(doneHours(g) / g.hours * 100)) : 0;
const assessFor = (g, n) => g.assessments.filter(a => a.afterSession === n && a.type !== 'Diagnostic');
const sessStatus = s => s.doneDate ? ['done', 'Done'] : (s.plannedDate && daysTo(s.plannedDate) < 0 ? ['late', 'To confirm'] : (s.plannedDate && daysTo(s.plannedDate) === 0 ? ['warn', 'Today'] : ['', s.plannedDate ? 'Planned' : 'Not planned']));
const ccAvg = (g, t) => { const v = Object.values(g.marks || {}).map(m => m[t]).filter(x => x !== undefined && x !== null && x !== ''); return v.length ? v.reduce((a, b) => a + +b, 0) / v.length : null; };
const absCount = (g, id) => g.sessions.reduce((a, s) => a + (s.absents || []).filter(x => x === id).length, 0);
const initials = s => esc(((s.nom || s.name || '?')[0] || '') + ((s.prenom || ' ')[0] || ''));
function attendanceRate(g) {
  const held = g.sessions.filter(s => s.doneDate), n = (g.students || []).length;
  if (!held.length || !n) return null;
  const abs = held.reduce((a, s) => a + (s.absents || []).length, 0);
  return Math.round(100 - abs / (held.length * n) * 100);
}
function nextSession() {
  const list = [];
  for (const g of DATA.groups) for (const s of g.sessions) if (!s.doneDate && s.plannedDate && daysTo(s.plannedDate) >= 0) list.push({ g, s });
  list.sort((a, b) => (a.s.plannedDate + (a.s.plannedTime || '')).localeCompare(b.s.plannedDate + (b.s.plannedTime || '')));
  return list;
}
function deadlines() {
  const out = [];
  for (const g of DATA.groups) for (const a of g.assessments) {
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
  for (const g of DATA.groups) for (const s of g.sessions) {
    if (!s.doneDate && s.plannedDate && s.plannedDate < t) out.push({ key: `confirm-${g.id}-${s.n}`, g, text: `Confirm S${s.n} was taught and who was absent`, due: s.plannedDate, link: `#/group/${g.id}/s/${s.n}` });
    const d = daysTo(s.plannedDate);
    if (!s.doneDate && d !== null && d >= 0 && d <= 1) {
      out.push({ key: `lesson-${g.id}-${s.n}`, g, text: `S${s.n} lesson ready · ${s.title}`, due: s.plannedDate, link: `#/group/${g.id}/s/${s.n}` });
      out.push({ key: `copies-${g.id}-${s.n}`, g, text: `Print ${(g.students || []).length || g.effectif} copies of the S${s.n} handout`, due: s.plannedDate });
      out.push({ key: `att-${g.id}-${s.n}`, g, text: `Take attendance in S${s.n}`, due: s.plannedDate, link: `#/class/${g.id}/${s.n}` });
    }
  }
  for (const x of deadlines()) { const d = daysTo(x.due); if (d !== null && d <= 14) out.push({ key: x.key, g: x.g, text: x.text, due: x.due, deadline: true }); }
  for (const x of (DATA.todos || [])) out.push({ key: 'c-' + x.id, g: x.group ? groupById(x.group) : null, text: x.text, due: x.due || '', claude: true });
  return out.sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
}
const doneMap = () => ls.get(LS.todoDone, {});

/* ---------- operations ---------- */
function queue(op) {
  op.at = new Date().toISOString();
  const p = ls.get(LS.pending, []); p.push(op); ls.set(LS.pending, p);
  HubOps.apply(DATA, op); ls.set(LS.data, DATA);
  render(); sync();
}

/* ---------- sync with Drive (owner's Apps Script) ---------- */
let syncing = false;
function setSync(state, text) { const d = $('#syncDot'); if (d) d.className = 'dot ' + state; const t = $('#syncText'); if (t) t.textContent = text; }
function syncLabel() {
  const api = ls.get(LS.api), p = ls.get(LS.pending, []).length, last = ls.get(LS.lastSync);
  if (!api) return setSync('off', 'Demo');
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
    syncing = false; render(); scheduleNotifications(); flushInbox(); refreshDocs(); if (manual) toast('Synced with Drive');
  } catch (e) { console.warn(e); syncing = false; setSync('off', 'Sync error'); if (manual) toast('Could not sync: ' + e.message); return; }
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
  if (/html/.test(f.mime || 'text/html') && !f.base64) { $('#viewerTitle').textContent = f.name; $('#viewerFrame').src = URL.createObjectURL(fileBlob(f)); $('#viewer').hidden = false; return; }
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
$('#viewerClose').onclick = () => { $('#viewer').hidden = true; $('#viewerFrame').src = 'about:blank'; };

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
  for (const g of DATA.groups) for (const s of g.sessions) if (!s.doneDate && s.plannedDate) {
    const d = at(s.plannedDate, s.plannedTime); if (!d) continue; if (s.plannedTime) d.setMinutes(d.getMinutes() - 30);
    if (d > new Date()) out.push({ id: id++, title: `${g.code} · Session ${s.n}${s.plannedTime ? ' at ' + s.plannedTime : ' today'}${s.room ? ' · room ' + s.room : ''}`, body: s.title, at: d });
  }
  for (const x of deadlines()) { const d = at(x.due, '09:00'); if (d) { d.setDate(d.getDate() - 1); if (d > new Date()) out.push({ id: id++, title: `${x.g.code} · due tomorrow`, body: x.text, at: d }); } }
  return out.slice(0, 60);
}
async function scheduleNotifications() { if (NATIVE && window.HubNative) { try { await window.HubNative.schedule(reminderList()); } catch (e) { console.warn(e); } } }

/* ---------- UI helpers ---------- */
const tag = g => g ? `<span class="tag" style="--c:${esc(g.color || '#1F4A85')}">${esc(g.code)}</span>` : '';
const ring = (p, label) => `<div class="ring" style="--p:${p}"><span>${label ?? p + '%'}</span></div>`;
const back = (href, label) => `<a class="back" href="${href}">${ic('chevron-left')}${esc(label)}</a>`;
const head = (sub, title, right = '') => `<div class="phead"><div><div class="sub">${sub}</div><h1>${title}</h1></div>${right}</div>`;

/* ---------- views ---------- */
function vHome() {
  const nx = nextSession(), first = nx[0], td = todos(), dm = doneMap();
  const open = td.filter(x => !dm[x.key]).length, toConfirm = td.filter(x => x.key.startsWith('confirm-') && !dm[x.key]).length;
  const dl = deadlines().filter(x => { const d = daysTo(x.due); return d !== null && d <= 14 && d >= -30; }).length;
  const firstName = (DATA.trainer.nom || '').split(' ').slice(-1)[0];
  return `${ls.get(LS.seenVersion) !== APP_VERSION ? `<div class="card new"><b>New in ${APP_VERSION}</b><ul><li>English app, new design</li><li>To-do list and in-class tools: timer, picker, pairs, attendance</li><li>Trainee files and group stats</li><li>Session plans built from your timetable</li></ul><button data-act="seen">Got it</button></div>` : ''}
  ${!ls.get(LS.api) ? `<div class="card hint">Demo mode. To connect your Drive data: <a href="#/settings">Settings → setup link</a>.</div>` : ''}
  <div class="phead"><div><div class="sub">${esc(fmtLong(new Date()))}</div><h1>Hello, ${esc(firstName)}</h1></div><a class="avatar" href="#/settings" aria-label="Settings">${esc((DATA.trainer.nom || 'Z G').split(' ').map(w => w[0]).slice(0, 2).join(''))}</a></div>
  ${first ? `<a class="hero" href="#/group/${first.g.id}/s/${first.s.n}">
     <div class="sub">Next session · ${esc(rel(first.s.plannedDate))}${first.s.plannedTime ? ' · ' + esc(first.s.plannedTime) : ''}${first.s.room ? ' · room ' + esc(first.s.room) : ''}</div>
     <div class="big">${esc(first.g.code)} · S${first.s.n}</div><div class="sub">${esc(first.s.title)}</div></a>`
    : `<div class="hero"><div class="big">No session planned</div><div class="sub">Send me your timetable and I'll plan everything.</div></div>`}
  <div class="tiles">
    <a class="tile" href="#/todo">${ic('list-check')}<b>To do</b><span>${open} open</span>${open ? `<em>${open}</em>` : ''}</a>
    <a class="tile" href="#/class">${ic('school')}<b>Class</b><span>${first ? esc(fmt(first.s.plannedDate)) : '—'}</span></a>
    <a class="tile" href="#/groups">${ic('users')}<b>Groups</b><span>${DATA.groups.length} active</span>${toConfirm ? `<em>${toConfirm}</em>` : ''}</a>
    <a class="tile" href="#/exams">${ic('clipboard-check')}<b>Exams</b><span>${dl} coming up</span>${dl ? `<em>${dl}</em>` : ''}</a>
    <a class="tile" href="#/docs">${ic('folder')}<b>Documents</b><span>for the DP</span></a>
    <a class="tile" href="#/classeur">${ic('book')}<b>Classeur</b><span>always up to date</span></a>
  </div>
  <h2>Next 7 days</h2>
  <div class="list">${nx.filter(x => daysTo(x.s.plannedDate) <= 7).map(({ g, s }) => { const p = parseD(s.plannedDate); return `<a class="row" href="#/group/${g.id}/s/${s.n}"><span class="day"><b>${p.getDate()}</b>${esc(p.toLocaleDateString('en-GB', { weekday: 'short' }))}</span><span class="t"><b>${esc(g.code)} · S${s.n}</b><span class="muted">${esc(s.plannedTime || '')} · ${esc(s.title)}</span></span>${assessFor(g, s.n).map(a => `<span class="pill warn">${a.type}</span>`).join('')}</a>`; }).join('') || '<p class="muted">Nothing planned in the next 7 days.</p>'}</div>`;
}

function vTodo() {
  const td = todos(), dm = doneMap(), t = today();
  const sections = [['Overdue', x => x.due && x.due < t], ['Today', x => x.due === t], ['Tomorrow', x => x.due === addDays(t, 1)], ['Later', x => !x.due || x.due > addDays(t, 1)]];
  const html = sections.map(([label, f]) => { const items = td.filter(f); if (!items.length) return ''; return `<h2>${label}</h2><div class="card tasks">${items.map(x => `
    <div class="task ${dm[x.key] ? 'done' : ''}"><button class="ck" data-act="tick" data-k="${esc(x.key)}" aria-label="Mark done"></button>
    <div class="t">${x.link ? `<a href="${x.link}">${esc(x.text)}</a>` : esc(x.text)}<div class="tags">${tag(x.g)}${x.deadline ? `<span class="pill late">due ${esc(rel(x.due))}</span>` : (x.due && (label === 'Later' || label === 'Overdue') ? `<span class="pill">${esc(fmt(x.due))}</span>` : '')}</div></div></div>`).join('')}</div>`; }).join('');
  return `${head('Written for you by Claude', 'To do')}${html || '<p class="muted">Nothing to do. Enjoy!</p>'}`;
}

function vGroups() {
  return `${head('2026/2027', 'Groups')}
  <div class="list">${DATA.groups.map(g => { const ar = attendanceRate(g); return `<a class="card gcard" href="#/group/${g.id}" style="--c:${esc(g.color)}">
    <div class="gtop"><div><b>${esc(g.code)}</b><div class="muted">${esc(g.filiere)}</div><div class="muted">${esc(g.timetable || '')}</div></div>${ring(pct(g))}</div>
    <div class="stats3"><div><span>Hours</span><b>${doneHours(g)}/${g.hours}</b></div><div><span>Trainees</span><b>${(g.students || []).length || g.effectif || '—'}</b></div><div><span>Attendance</span><b>${ar !== null ? ar + '%' : '—'}</b></div></div></a>`; }).join('')}</div>`;
}

function vGroup(g) {
  const studs = g.students || [], m = g.marks || {}, ar = attendanceRate(g), cc1 = ccAvg(g, 'cc1');
  const maxA = Math.max(1, ...g.sessions.filter(s => s.doneDate).map(s => (s.absents || []).length));
  return `${back('#/groups', 'Groups')}
  ${head(esc(g.filiere) + ' · ' + esc(g.niveau) + ' ' + esc(g.annee), esc(g.code), `<span class="tag" style="--c:${esc(g.color)}">${esc(g.moduleCode || g.module)}</span>`)}
  <div class="card statcard"><div><div class="muted">Hours taught</div><div class="num">${doneHours(g)}<small>/${g.hours}</small></div><div class="muted">${esc(g.timetable || '')}</div></div>${ring(pct(g))}</div>
  <div class="grid2"><div class="card"><div class="muted">CC1 average</div><div class="num sm">${cc1 !== null ? cc1.toFixed(1) : '—'}</div></div><div class="card"><div class="muted">Attendance</div><div class="num sm">${ar !== null ? ar + '%' : '—'}</div></div></div>
  <div class="card"><div class="muted">Absences per session</div><div class="bars">${g.sessions.map(s => `<i class="${s.doneDate ? '' : 'empty'}" style="height:${s.doneDate ? Math.max(6, (s.absents || []).length / maxA * 100) : 6}%" title="S${s.n}"></i>`).join('')}</div><div class="barlbl">${g.sessions.map(s => `<span>S${s.n}</span>`).join('')}</div></div>
  <h2>Sessions</h2>
  <div class="list">${g.sessions.map(s => { const [c, l] = sessStatus(s); return `<a class="row" href="#/group/${g.id}/s/${s.n}"><span class="n">S${s.n}</span><span class="t"><b>${esc(s.title)}</b><span class="muted">${s.doneDate ? 'Done ' + fmt(s.doneDate) : fmt(s.plannedDate)}${assessFor(g, s.n).length ? ' · ' + assessFor(g, s.n).map(a => a.type).join(' + ') : ''}</span></span><span class="pill ${c}">${l}</span></a>`; }).join('')}</div>
  <h2>Assessments</h2>
  <div class="list">${g.assessments.map(a => `<div class="row"><span class="n">${ic(a.type === 'EFM' ? 'certificate' : a.type === 'Diagnostic' ? 'zoom-check' : 'clipboard-check')}</span><span class="t"><b>${esc(a.type)}${a.format ? ' · ' + esc(a.format) : ''}</b><span class="muted">${esc(a.covers || '')} · ${a.doneDate ? 'done ' + fmt(a.doneDate) : fmt(a.plannedDate)}${a.type === 'EFM' && a.plannedDate ? ' · proposal due ' + fmt(addDays(a.plannedDate, -20)) : ''}</span></span><span class="pill ${a.doneDate ? 'done' : ''}">${a.doneDate ? 'Done' : 'Coming'}</span></div>`).join('')}</div>
  <h2>Trainees <span class="muted">(${studs.length})</span></h2>
  <div class="card tight">${studs.length ? studs.map(s => { const k = m[s.id] || {}, a = absCount(g, s.id); return `<a class="st" href="#/group/${g.id}/t/${encodeURIComponent(s.id)}"><span class="av">${initials(s)}</span><span class="t">${esc(s.name)}</span>${a ? `<span class="pill late">${a} abs</span>` : ''}${k.cc1 !== undefined ? `<span class="pill">${esc(k.cc1)}</span>` : ''}${ic('chevron-right')}</a>`; }).join('') : '<p class="muted">Send me the list and I\'ll add the trainees.</p>'}</div>`;
}

function vTrainee(g, s) {
  const k = (g.marks || {})[s.id] || {}, a = absCount(g, s.id), p = (g.participation || {})[s.id] || 0;
  const held = g.sessions.filter(x => x.doneDate), ccs = [k.cc1, k.cc2].filter(v => v !== undefined && v !== null && v !== '');
  return `${back('#/group/' + g.id, g.code)}
  ${head('Trainee · ' + esc(g.code), esc(s.name))}
  <div class="grid3"><div class="card"><div class="muted">Level</div><div class="num sm">${esc(k.level || '—')}</div></div><div class="card"><div class="muted">Absences</div><div class="num sm">${a}</div></div><div class="card"><div class="muted">Participation</div><div class="num sm">${p > 0 ? '+' : ''}${p}</div></div></div>
  <div class="card"><h3>Marks</h3>
    <div class="kvrow"><span>Diagnostic</span><b>${esc(k.diag ?? '—')}</b></div><div class="kvrow"><span>CC1</span><b>${esc(k.cc1 ?? '—')}</b></div><div class="kvrow"><span>CC2</span><b>${esc(k.cc2 ?? '—')}</b></div>
    <div class="kvrow"><span>CC average</span><b>${ccs.length ? (ccs.reduce((x, y) => x + +y, 0) / ccs.length).toFixed(2) : '—'}</b></div><div class="kvrow"><span>EFM /40</span><b>${esc(k.efm ?? '—')}</b></div></div>
  <div class="card"><h3>Attendance</h3><div class="dots">${g.sessions.map(x => `<span class="${!x.doneDate ? 'na' : (x.absents || []).includes(s.id) ? 'abs' : 'pre'}">S${x.n}</span>`).join('')}</div><div class="muted">${held.length ? `${held.length - a}/${held.length} sessions attended` : 'No session held yet'}</div></div>
  <div class="card"><h3>Participation</h3><div class="actions"><button data-act="part" data-g="${esc(g.id)}" data-s="${esc(s.id)}" data-v="-1">${ic('minus')} 1</button><button class="primary" data-act="part" data-g="${esc(g.id)}" data-s="${esc(s.id)}" data-v="1">${ic('plus')} 1</button></div></div>
  <div class="card"><h3>IDs</h3><div class="kvrow"><span>CEF (ZipGrade external ID)</span><b>${esc(s.cef || 'to add')}</b></div><div class="kvrow"><span>ZipGrade ID</span><b>${esc(s.zipgradeId || '—')}</b></div></div>`;
}

function prepTable(s) {
  const p = s.prep; if (!p) return '<p class="muted">Fiche de préparation à venir.</p>';
  const total = p.phases.reduce((a, ph) => a + ph.steps.reduce((b, st) => b + (st.minutes || 0), 0), 0);
  return `<div class="tbl"><table><tr><th style="width:20%">Phase</th><th>Contenu (mots clés, idées clés)</th><th style="width:26%">Stratégies et supports</th><th style="width:9%">Durée</th></tr>
  ${p.phases.map(ph => ph.steps.map((st, i) => `<tr>${i === 0 ? `<td rowspan="${ph.steps.length}"><b>${esc(ph.phase)}</b></td>` : ''}<td><b>${esc(st.label)}</b> · ${esc(st.content)}</td><td>${esc(st.strategy)}</td><td>${st.minutes} min</td></tr>`).join('')).join('')}
  <tr><td colspan="3" style="text-align:right"><b>Total</b></td><td><b>${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}</b></td></tr></table></div>`;
}

function vSession(g, s) {
  const [c, l] = sessStatus(s), as = assessFor(g, s.n), studs = g.students || [];
  const off = s.lessonFileId && offlineKeys.has(s.lessonFileId);
  return `${back('#/group/' + g.id, g.code)}
  ${head(`${esc(g.code)} · ${s.doneDate ? 'done ' + fmt(s.doneDate) : fmt(s.plannedDate)}${s.plannedTime ? ' · ' + esc(s.plannedTime) : ''}${s.room ? ' · room ' + esc(s.room) : ''}`, `S${s.n} · ${esc(s.title)}`)}
  <p><span class="pill ${c}">${l}</span> ${as.map(a => `<span class="pill warn">${a.type}</span>`).join(' ')}</p>
  <div class="card"><h3>Objective</h3>${esc(s.objective)}</div>
  <div class="actions">
    ${s.lessonFileId ? `<button class="primary" data-act="opendoc" data-id="${esc(s.lessonFileId)}">${ic('presentation')} Open lesson${off ? ' (offline ✓)' : ''}</button>` : ''}
    ${s.lessonUrl ? `<a class="btn ${s.lessonFileId ? '' : 'primary'}" href="${esc(s.lessonUrl)}" target="_blank" rel="noopener">${ic('world')} Lesson online</a>` : '<span class="muted">Lesson not built yet: ask Claude when you are ready.</span>'}
    ${!s.doneDate ? `<a class="btn" href="#/class/${g.id}/${s.n}">${ic('player-play')} Start class</a>` : ''}
  </div>
  <h2>Report</h2>
  ${s.doneDate ? `<div class="card">Taught on <b>${fmt(s.doneDate)}</b> · ${s.doneHours ?? s.hours} h · ${(s.absents || []).length} absent${(s.absents || []).length ? ': ' + s.absents.map(id => esc(student(g, id)?.name || id)).join(', ') : ''}${s.contentDone ? `<p class="muted">${esc(s.contentDone)}</p>` : ''}<div class="actions"><button data-act="undo">Undo</button></div></div>`
    : `<div class="card"><form id="doneForm">
      <div class="grid2"><div><label>Date</label><input type="date" name="date" value="${s.plannedDate && s.plannedDate <= today() ? s.plannedDate : today()}"></div><div><label>Hours</label><input type="number" step="0.5" name="hours" value="${s.hours}"></div></div>
      ${studs.length ? `<label>Absent trainees</label><div class="checks">${studs.map(st => `<label><input type="checkbox" name="abs" value="${esc(st.id)}" ${(s.absents || []).includes(st.id) ? 'checked' : ''}>${esc(st.name)}</label>`).join('')}</div>` : ''}
      <label>What was done (optional)</label><input name="content" placeholder="As planned">
      <div class="actions"><button class="primary" type="submit">${ic('check')} Mark as taught</button></div></form>
      <p class="muted">Or just send Claude one line, it takes care of it.</p></div>`}
  <h2>Fiche de préparation <span class="muted">(French · for the DP)</span></h2>
  <div class="card"><b>Objectif opérationnel :</b> ${esc(s.objectifFr || s.objective)}</div>
  ${prepTable(s)}`;
}

/* ---------- live class ---------- */
let liveTick = null;
const liveState = () => ls.get(LS.live, null);
const STEP_EN = { 'Mise en train': 'Warm-up', 'Objectifs et plan': 'Objectives and plan', 'Vocabulaire': 'Vocabulary', 'Compréhension écrite': 'Reading', 'Lecture': 'Reading', 'Grammaire': 'Grammar', 'Fonctions langagières': 'Functions', 'Expression orale': 'Speaking role-play', 'Production': 'Writing / production', 'Jeu': 'Game', 'Quiz de sortie': 'Exit quiz', 'Prochaine séance': 'Next session and homework', 'Warm-up': 'Warm-up' };
function steps(s) { return (s.prep?.phases || []).flatMap(ph => ph.steps.map(st => ({ label: STEP_EN[st.label] || st.label, minutes: st.minutes || 0 }))); }
function vClassPick() {
  const list = [];
  for (const g of DATA.groups) for (const s of g.sessions) if (!s.doneDate) list.push({ g, s });
  list.sort((a, b) => (a.s.plannedDate || '9').localeCompare(b.s.plannedDate || '9'));
  const first = nextSession()[0];
  return `${head('Pick a session', 'Class')}
  ${first ? `<a class="hero" href="#/class/${first.g.id}/${first.s.n}"><div class="sub">Next · ${esc(fmt(first.s.plannedDate))} · ${esc(first.s.plannedTime || '')}</div><div class="big">${esc(first.g.code)} · S${first.s.n}</div><div class="sub">${esc(first.s.title)} · tap to start</div></a>` : ''}
  <div class="list">${list.slice(0, 14).map(({ g, s }) => `<a class="row" href="#/class/${g.id}/${s.n}"><span class="n">S${s.n}</span><span class="t"><b>${esc(g.code)} · ${esc(s.title)}</b><span class="muted">${esc(fmt(s.plannedDate))}</span></span>${ic('player-play')}</a>`).join('')}</div>`;
}
function vClass(g, s) {
  let L = liveState();
  if (!L || L.g !== g.id || L.n !== s.n) { L = { g: g.id, n: s.n, i: 0, start: null, elapsed: 0, absents: s.absents || [], picked: null, pairs: null }; ls.set(LS.live, L); }
  const st = steps(s), cur = st[L.i] || { label: 'Session', minutes: 0 }, studs = g.students || [];
  const picked = L.picked && student(g, L.picked);
  return `${back('#/group/' + g.id + '/s/' + s.n, 'S' + s.n)}
  ${head(`${esc(g.code)} · S${s.n} · live`, 'In class', `<span class="pill">${L.i + 1}/${st.length}</span>`)}
  <div class="card center"><div class="muted">${esc(cur.label)}</div><div class="num xl" id="timer">--:--</div><div class="muted">${st[L.i + 1] ? 'Next: ' + esc(st[L.i + 1].label) + ' · ' + st[L.i + 1].minutes + ' min' : 'Last step'}</div>
    <div class="bar"><i id="tbar" style="width:0%"></i></div>
    <div class="actions center"><button data-act="lprev" aria-label="Previous step">${ic('player-skip-back')}</button><button class="go" data-act="lgo">${L.start ? 'Pause' : 'Start'}</button><button data-act="lnext" aria-label="Next step">${ic('player-skip-forward')}</button></div>
    <div class="muted small">Step ${L.i + 1} of ${st.length} · ${cur.minutes} min planned</div></div>
  <div class="card pick"><div class="av lg">${picked ? initials(picked) : ic('dice')}</div><div class="t"><div class="muted">Picked trainee</div><b>${picked ? esc(picked.name) : 'Tap to pick'}</b></div>
    <button data-act="lpick" aria-label="Pick a trainee">${ic('refresh')}</button>${picked ? `<button class="primary" data-act="part" data-g="${esc(g.id)}" data-s="${esc(picked.id)}" data-v="1">+1</button>` : ''}</div>
  <div class="grid2"><button class="tilebtn" data-act="lpairs">${ic('users-group')}Make pairs</button>${s.lessonFileId ? `<button class="tilebtn" data-act="opendoc" data-id="${esc(s.lessonFileId)}">${ic('presentation')}Open lesson</button>` : `<a class="tilebtn" href="${esc(s.lessonUrl || '#')}" target="_blank" rel="noopener">${ic('presentation')}Open lesson</a>`}</div>
  ${L.pairs ? `<div class="card"><h3>Pairs</h3><div class="pairs">${L.pairs.map(p => `<span>${p.map(id => esc(student(g, id)?.prenom || id)).join(' + ')}</span>`).join('')}</div></div>` : ''}
  <h2>Attendance <span class="muted">${L.absents.length} absent · tap to mark</span></h2>
  <div class="card tight">${studs.map(x => `<button class="st att ${L.absents.includes(x.id) ? 'abs' : ''}" data-act="latt" data-id="${esc(x.id)}"><span class="av">${initials(x)}</span><span class="t">${esc(x.name)}</span><span class="pill ${L.absents.includes(x.id) ? 'late' : 'done'}">${L.absents.includes(x.id) ? 'Absent' : 'Present'}</span></button>`).join('') || '<p class="muted">No trainee list yet.</p>'}</div>
  <div class="actions"><button class="primary wide" data-act="lend">${ic('check')} End session · save ${L.absents.length} absent</button></div>
  <p class="muted small">${studs.length - L.absents.length} present out of ${studs.length}.</p>`;
}
function liveTimer() {
  clearInterval(liveTick);
  const m = location.hash.match(/^#\/class\/([^/]+)\/(\d+)/); if (!m) return;
  const g = groupById(m[1]), s = g && g.sessions.find(x => x.n === +m[2]); if (!s) return;
  const upd = () => {
    const L = liveState(); if (!L) return; const cur = steps(s)[L.i]; if (!cur) return;
    const el = (L.elapsed || 0) + (L.start ? (Date.now() - L.start) / 1000 : 0), left = cur.minutes * 60 - el, a = Math.abs(Math.round(left));
    const t = $('#timer'), b = $('#tbar');
    if (t) { t.textContent = `${left < 0 ? '+' : ''}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`; t.classList.toggle('over', left < 0); }
    if (b) b.style.width = Math.min(100, el / (cur.minutes * 60 || 1) * 100) + '%';
  };
  upd(); liveTick = setInterval(upd, 1000);
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function vExams() {
  const items = [];
  for (const g of DATA.groups) for (const a of g.assessments) if (a.type !== 'Diagnostic') items.push({ g, a });
  items.sort((x, y) => (x.a.doneDate || x.a.plannedDate || '9').localeCompare(y.a.doneDate || y.a.plannedDate || '9'));
  return `${back('#/', 'Home')}${head('CC and EFM', 'Exams')}
  <div class="list">${items.map(({ g, a }) => { const p = parseD(a.plannedDate); return `<a class="row" href="#/group/${g.id}"><span class="day"><b>${p ? p.getDate() : '—'}</b>${p ? esc(p.toLocaleDateString('en-GB', { month: 'short' })) : ''}</span><span class="t"><b>${esc(g.code)} · ${esc(a.type)}${a.format ? ' (' + esc(a.format.toLowerCase()) + ')' : ''}</b><span class="muted">${esc(a.covers || '')}${a.type === 'EFM' && a.plannedDate ? ' · proposal due ' + fmt(addDays(a.plannedDate, -20)) : ''}</span></span><span class="pill ${a.doneDate ? 'done' : (daysTo(a.plannedDate) !== null && daysTo(a.plannedDate) <= 7 ? 'warn' : '')}">${a.doneDate ? 'Done' : esc(rel(a.plannedDate))}</span></a>`; }).join('')}</div>
  <p class="muted small">Papers, keys and ZipGrade sheets are prepared by Claude and appear in Documents.</p>`;
}

function vDocs() {
  const j = ls.get(LS.docs, { documents: [], lessons: [] });
  const kind = m => /pdf/.test(m) ? 'PDF' : /sheet|excel|csv/.test(m) ? 'XLS' : /word|document/.test(m) ? 'DOC' : /html/.test(m) ? 'WEB' : 'FILE';
  const row = (f, fr) => `<div class="row doc ${fr ? 'fr' : ''}"><span class="pill">${kind(f.mime)}</span><span class="t"><b>${esc(f.name)}</b><span class="muted">${new Date(f.modified).toLocaleDateString('en-GB')} · ${offlineKeys.has(f.id) ? 'offline ✓' : 'online'}</span></span>
    <button data-act="opendoc" data-id="${esc(f.id)}" aria-label="Open">${ic('eye')}</button><button data-act="sharedoc" data-id="${esc(f.id)}" aria-label="Send">${ic('send')}</button></div>`;
  return `${head('Ready to print or send', 'Documents')}
  <h2>For the DP <span class="muted">(French)</span></h2><div class="list">${(j.documents || []).map(f => row(f, true)).join('') || '<p class="muted">Claude puts the classeur, fiches, relevés and PV here.</p>'}</div>
  <h2>Lessons</h2><div class="list">${(j.lessons || []).map(f => row(f, false)).join('') || '<p class="muted">Offline lessons will appear here.</p>'}</div>`;
}

function vClaude() {
  const q = ls.get(LS.outq, []);
  return `${head('Claude updates the hub for you', 'Send to Claude')}
  <div class="card"><form id="claudeForm">
    <label>Message</label><textarea name="text" rows="4" placeholder="AA101 S3 done, absent: Abdi, Taouil"></textarea>
    <div class="grid2"><div><label>Group (optional)</label><select name="group"><option value="">—</option>${DATA.groups.map(g => `<option value="${esc(g.id)}">${esc(g.code)}</option>`).join('')}</select></div>
    <div><label>Attachment</label><input type="file" name="file" accept="image/*,.pdf,.csv,.xlsx,.xls,.docx,.txt"></div></div>
    <div class="actions"><button class="primary" type="submit">${ic('send')} Send</button><label class="btn">${ic('camera')} Photo<input type="file" name="photo" accept="image/*" capture="environment" hidden></label></div>
  </form></div>
  <p class="muted">Send anything: a session report, an attendance sheet photo, a new timetable, a ZipGrade export, a class list. It works offline and leaves as soon as you're connected.</p>
  ${q.length ? `<h2>Waiting to send (${q.length})</h2><div class="list">${q.map(x => `<div class="row"><span class="t"><b>${esc(x.text || x.name || x.kind)}</b><span class="muted">${new Date(x.at).toLocaleString('en-GB')}</span></span><span class="pill warn">Waiting</span></div>`).join('')}</div>` : ''}`;
}

function vSettings() {
  const api = ls.get(LS.api) || '', p = ls.get(LS.pending, []), last = ls.get(LS.lastSync);
  return `${back('#/', 'Home')}${head('OFPPT Hub ' + APP_VERSION + ' · ' + (NATIVE ? 'Android' : 'web'), 'Settings')}
  <div class="card"><h3>Drive sync</h3>
    <p class="muted">${api ? 'Connected to your Drive script.' : 'Demo mode: sample data.'}</p>
    <label>Setup link (from the Drive document “lien de configuration”)</label><input id="linkIn" placeholder="https://zakariaghachi-dotcom.github.io/ofppt-hub/#/setup?api=…">
    <div class="actions"><button class="primary" data-act="link">Connect with this link</button><button data-act="sync">${ic('refresh')} Sync now</button></div>
    <p class="muted small">Last sync: ${last ? new Date(last).toLocaleString('en-GB') : '—'} · waiting changes: ${p.length}</p></div>
  <div class="card"><h3>Offline files</h3><p class="muted">${offlineKeys.size} file(s) on this device, updated at every sync.</p><div class="actions"><button data-act="dlall">${ic('download')} Update now</button></div></div>
  ${NATIVE ? '' : `<div class="card"><h3>Install</h3><p class="small"><b>Android phone:</b> <a href="download/OFPPT-Hub.apk">download the Android app (APK)</a>, then open the file to install it.</p><p class="small"><b>Laptop (Chrome or Edge):</b> “Install” icon in the address bar.</p></div>`}
  <div class="card"><h3>Calendar</h3><p class="muted small">${esc(DATA.calendarNote || '')}</p>${(DATA.holidays || []).map(h => `<div class="kvrow"><span>${esc(fmt(h.date))}</span><b>${esc(h.label)}</b></div>`).join('')}</div>`;
}

/* ---------- classeur (French, for the DP) ---------- */
function vClasseur() {
  const t = DATA.trainer, G = DATA.groups, cell = v => esc(v || '');
  const months = ['Sept.', 'Oct.', 'Nov.', 'Déc.', 'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin'];
  const y0 = parseInt(DATA.year, 10) || new Date().getFullYear();
  const monthEnd = i => iso(new Date(i < 4 ? y0 : y0 + 1, (i < 4 ? 9 + i : i - 4 + 1), 0));
  const cumul = (g, end) => g.sessions.reduce((a, s) => a + (s.doneDate && s.doneDate <= end ? (s.doneHours ?? s.hours) : 0), 0);
  const signer = `<div class="sign">Émargement du Directeur Pédagogique : ______________________</div>`;
  const obj = s => cell(s.objectifFr || s.objective);
  const jour = { Monday: 'Lundi', Tuesday: 'Mardi', Wednesday: 'Mercredi', Thursday: 'Jeudi', Friday: 'Vendredi', Saturday: 'Samedi' };
  return `<div class="noprint">${back('#/', 'Home')}${head('French document for the DP · always up to date', 'Classeur')}<div class="actions">${NATIVE ? `<a class="btn primary" href="#/docs">${ic('file')} Classeur PDF (Documents)</a>` : `<button class="primary" onclick="window.print()">${ic('printer')} Print / save as PDF</button>`}</div></div>
  <div class="doc">
  <section class="page cover">
    <div class="small">ROYAUME DU MAROC · Office de la Formation Professionnelle et de la Promotion du Travail</div>
    <div class="title">CLASSEUR PÉDAGOGIQUE DU FORMATEUR</div><div>Année de formation ${esc(DATA.year)}</div>
    <div class="kv"><div><span>Direction Régionale</span>${cell(t.directionRegionale) || '—'}</div><div><span>Établissement</span>${cell(t.etablissement) || '—'}</div>
      <div><span>Formateur</span>${cell(t.nom)}</div><div><span>Matricule</span>${cell(t.matricule) || '—'}</div>
      <div><span>Secteur / Spécialité</span>${cell(t.secteur)}</div><div><span>Filières encadrées</span>${esc([...new Set(G.map(g => g.filiereCode))].join(', '))}</div></div>
  </section>
  <section class="page"><div class="part">Partie I</div><h2>Identification du formateur et de ses compétences</h2>
    <h3>1. Fiche d'identification</h3>
    <div class="tbl"><table>
      <tr><td><b>Nom et prénom</b></td><td>${cell(t.nom)}</td><td><b>Matricule</b></td><td>${cell(t.matricule)}</td></tr>
      <tr><td><b>Date de recrutement</b></td><td>${fmtFr(t.dateRecrutement)}</td><td><b>Grade / Échelon</b></td><td>${cell(t.grade)}</td></tr>
      <tr><td><b>Diplôme</b></td><td>${cell(t.diplome)}</td><td><b>Date d'obtention</b></td><td>${fmtFr(t.dateDiplome)}</td></tr>
      <tr><td><b>Spécialité d'origine</b></td><td>${cell(t.specialiteOrigine)}</td><td><b>Spécialité d'affectation</b></td><td>${cell(t.specialiteAffectation)}</td></tr>
      <tr><td><b>Date d'affectation</b></td><td>${fmtFr(t.dateAffectation)}</td><td><b>Bilan de compétences</b></td><td>${cell(t.bilan)}</td></tr></table></div>
    <h3>2. Résultats du bilan de compétences</h3>
    <div class="tbl"><table><tr><th>Modules</th><th>Niveau (Maîtrise / Initié / Débutant / Non évalué)</th></tr>${(DATA.competences.length ? DATA.competences : [{}]).map(c => `<tr><td>${cell(c.module)}</td><td>${cell(c.niveau)}</td></tr>`).join('')}</table></div>
    <h3>3. Perfectionnement des deux dernières années</h3>
    <div class="tbl"><table><tr><th>Date</th><th>Lieu</th><th>Thème</th><th>Modules concernés</th><th>Filières</th></tr>${(DATA.perfectionnement.length ? DATA.perfectionnement : [{}]).map(p => `<tr><td>${fmtFr(p.date)}</td><td>${cell(p.lieu)}</td><td>${cell(p.theme)}</td><td>${cell(p.modules)}</td><td>${cell(p.filieres)}</td></tr>`).join('')}</table></div>
    <h3>4. Formation pendant l'année en cours</h3>
    <div class="tbl"><table><tr><th>Thème</th><th>Lieu</th><th>Du</th><th>Au</th><th>Durée (j)</th><th>Récupérations prévues</th></tr>${(DATA.formationsAnnee.length ? DATA.formationsAnnee : [{}]).map(p => `<tr><td>${cell(p.theme)}</td><td>${cell(p.lieu)}</td><td>${fmtFr(p.du)}</td><td>${fmtFr(p.au)}</td><td>${cell(p.jours)}</td><td>${cell(p.recup)}</td></tr>`).join('')}</table></div>
    <h3>5. Autres activités</h3>
    <div class="tbl"><table><tr><th>Activité</th><th>Lieu</th><th>Date et horaire</th><th>Durée</th><th>Observations</th></tr>${(DATA.activites.length ? DATA.activites : [{}]).map(p => `<tr><td>${cell(p.activite)}</td><td>${cell(p.lieu)}</td><td>${cell(p.date)}</td><td>${cell(p.duree)}</td><td>${cell(p.obs)}</td></tr>`).join('')}</table></div>
  </section>
  <section class="page"><div class="part">Partie II</div><h2>Planification de la formation</h2>
    <h3>1. Modules pris en charge</h3>
    <div class="tbl"><table><tr><th>N°</th><th>Module</th><th>Filière</th><th>Groupe</th><th>Masse horaire</th><th>Début</th><th>Fin</th></tr>
      ${G.map((g, i) => `<tr><td>${i + 1}</td><td>${cell(g.module)}${g.moduleCode ? ' (' + cell(g.moduleCode) + ')' : ''}</td><td>${cell(g.filiere)}</td><td>${cell(g.code)}</td><td>${g.hours} h</td><td>${fmtFr(g.startDate)}</td><td>${fmtFr(g.endDate)}</td></tr>`).join('')}
      <tr><td colspan="4" style="text-align:right"><b>Total annuel</b></td><td><b>${G.reduce((a, g) => a + g.hours, 0)} h</b></td><td colspan="2"></td></tr></table></div>${signer}
    <h3>2. Sources documentaires</h3>
    <div class="tbl"><table><tr><th>Module / Groupe</th><th>DRIF</th><th>Livres URD</th><th>Sites Internet</th><th>Documents personnels</th></tr>${G.map(g => `<tr><td>${cell(g.module)} · ${cell(g.code)}</td><td>${cell(g.sources?.drif)}</td><td>${cell(g.sources?.urd)}</td><td>${cell(g.sources?.internet)}</td><td>${cell(g.sources?.personnels)}</td></tr>`).join('')}</table></div>
    <h3>3. Emploi du temps</h3>
    <div class="tbl"><table><tr><th>Groupe</th><th>Jour</th><th>Horaire</th><th>Salle</th></tr>${G.map(g => `<tr><td>${cell(g.code)}</td><td>${jour[g.day] || ''}</td><td>${cell(g.time)}</td><td>${cell(g.room)}</td></tr>`).join('')}</table></div>
    <p class="small muted">Emplois du temps émargés par le Directeur pédagogique et chronogrammes des filières : joints en annexe papier.</p>
  </section>
  <section class="page"><div class="part">Partie III</div><h2>Réalisation et suivi de la formation</h2>
    ${G.map((g, i) => { let cum = 0; return `
    <h3>Fiche Module N° ${i + 1} · ${cell(g.code)}</h3>
    <div class="kv"><div><span>Filière</span>${cell(g.filiere)}</div><div><span>Module</span>${cell(g.module)}</div><div><span>Masse horaire</span>${g.hours} h · ${g.sessions.length} séances</div><div><span>Année / Effectif</span>${cell(g.annee)} · ${(g.students || []).length || g.effectif || '—'}</div></div>
    <p class="small"><b>Objectif du module :</b> ${cell(g.objectif)}</p>
    <div class="tbl"><table><tr><th>N°</th><th>Date prévue</th><th>Objectif opérationnel de la séance</th><th>Durée</th><th>Date réalisée</th><th>Contenu réalisé</th><th>Réal.</th><th>Cumul</th><th>Absents</th></tr>
      ${g.sessions.map(s => { const h = s.doneDate ? (s.doneHours ?? s.hours) : 0; cum += h; return `<tr><td>${s.n}</td><td>${fmtFr(s.plannedDate)}</td><td>${obj(s)}${assessFor(g, s.n).length ? ' <b>[' + assessFor(g, s.n).map(a => a.type).join(' + ') + ']</b>' : ''}</td><td>${s.hours} h</td><td>${s.doneDate ? fmtFr(s.doneDate) : ''}</td><td>${s.doneDate ? cell(s.contentDone || 'Conforme au prévu') : ''}</td><td>${s.doneDate ? h + ' h' : ''}</td><td>${s.doneDate ? cum + ' h' : ''}</td><td>${s.doneDate ? (s.absents || []).length : ''}</td></tr>`; }).join('')}
    </table></div>${signer}`; }).join('')}
    <h3>Synthèse mensuelle de l'avancement (heures cumulées)</h3>
    <div class="tbl"><table><tr><th>Groupe</th><th>Masse</th>${months.map(m => `<th>${m}</th>`).join('')}</tr>${G.map(g => `<tr><td>${cell(g.code)}</td><td>${g.hours}</td>${months.map((_, i) => `<td>${cumul(g, monthEnd(i)) || ''}</td>`).join('')}</tr>`).join('')}</table></div>
    <div class="sign">Visa du Directeur Pédagogique : ______________________</div>
  </section>
  <section class="page"><div class="part">Partie IV</div><h2>Planification et suivi des évaluations</h2>
    <h3>1. Contrôles continus</h3>
    <div class="tbl"><table><tr><th>Groupe</th><th>CC1 prévu</th><th>CC1 effectif</th><th>CC2 prévu</th><th>CC2 effectif</th></tr>${G.map(g => { const a = t => g.assessments.find(x => x.type === t) || {}; return `<tr><td>${cell(g.code)}</td><td>${fmtFr(a('CC1').plannedDate)}${a('CC1').format === 'Oral' ? ' (oral)' : ''}</td><td>${fmtFr(a('CC1').doneDate)}</td><td>${fmtFr(a('CC2').plannedDate)}</td><td>${fmtFr(a('CC2').doneDate)}</td></tr>`; }).join('')}</table></div>
    <h3>2. Examens de fin de module</h3>
    <div class="tbl"><table><tr><th>Groupe</th><th>Remise proposition (J-20)</th><th>EFM prévu</th><th>EFM effectif</th><th>Restitution notes (J+10)</th><th>Émargement DP</th></tr>${G.map(g => { const e = g.assessments.find(x => x.type === 'EFM') || {}; return `<tr><td>${cell(g.code)}</td><td>${e.proposalSent ? fmtFr(e.proposalSent) : (e.plannedDate ? 'avant le ' + fmtFr(addDays(e.plannedDate, -20)) : '')}</td><td>${fmtFr(e.plannedDate)}</td><td>${fmtFr(e.doneDate)}</td><td>${e.gradesReturned ? fmtFr(e.gradesReturned) : (e.doneDate ? 'avant le ' + fmtFr(addDays(e.doneDate, 10)) : '')}</td><td></td></tr>`; }).join('')}</table></div>
    <h3>3. Relevés de notes</h3>
    ${G.map(g => { const m = g.marks || {}, st = g.students || []; return `<p class="small"><b>${cell(g.code)}</b> · ${cell(g.module)} · ${g.hours} h</p>
      <div class="tbl"><table><tr><th>N°</th><th>CEF</th><th>Nom et prénom</th><th>CC1</th><th>CC2</th><th>Moy. CC</th><th>EFM /40</th></tr>
      ${st.length ? st.map((s, i) => { const k = m[s.id] || {}; const cc = [k.cc1, k.cc2].filter(v => v !== undefined && v !== null && v !== ''); return `<tr><td>${i + 1}</td><td>${cell(s.cef)}</td><td>${cell(s.name)}</td><td>${k.cc1 ?? ''}</td><td>${k.cc2 ?? ''}</td><td>${cc.length ? (cc.reduce((a, b) => a + +b, 0) / cc.length).toFixed(2) : ''}</td><td>${k.efm ?? ''}</td></tr>`; }).join('') : '<tr><td colspan="7">Liste des stagiaires à importer</td></tr>'}</table></div>`; }).join('')}
  </section>
  <section class="page"><div class="part">Annexe</div><h2>Fiches de préparation de séance</h2>
    ${G.map(g => g.sessions.map(s => `<div class="fiche"><h3>${cell(g.code)} · Séance ${s.n}</h3>
      <div class="kv"><div><span>Filière / Groupe</span>${cell(g.filiereCode)} · ${cell(g.code)}</div><div><span>Module</span>${cell(g.module)}</div><div><span>Date</span>${fmtFr(s.doneDate || s.plannedDate)}</div><div><span>Durée</span>${s.hours} h</div><div><span>Espace</span>${cell(s.prep?.espace)}</div><div><span>Équipements</span>${cell(s.prep?.supports)}</div></div>
      <p class="small"><b>Objectif opérationnel :</b> ${obj(s)}</p>${prepTable(s)}</div>`).join('')).join('')}
  </section></div>`;
}

/* ---------- router ---------- */
const NAV = [['home', '#/', 'home', 'Home'], ['todo', '#/todo', 'list-check', 'To do'], ['class', '#/class', 'school', 'Class'], ['claude', '#/claude', 'message', 'Claude'], ['docs', '#/docs', 'folder', 'Docs']];
const navHtml = cur => NAV.map(([k, h, i, l]) => `<a href="${h}" class="${cur === k ? 'on' : ''}">${ic(i)}<span>${l}</span></a>`).join('');
function render() {
  const h = location.hash || '#/', app = $('#app'); let m, cur = 'home', html;
  clearInterval(liveTick);
  if ((m = h.match(/^#\/group\/([^/]+)\/s\/(\d+)/))) { const g = groupById(m[1]), s = g?.sessions.find(x => x.n === +m[2]); html = s ? vSession(g, s) : vHome(); }
  else if ((m = h.match(/^#\/group\/([^/]+)\/t\/(.+)$/))) { const g = groupById(m[1]), s = g && student(g, decodeURIComponent(m[2])); html = s ? vTrainee(g, s) : vHome(); }
  else if ((m = h.match(/^#\/group\/([^/]+)/))) { const g = groupById(m[1]); html = g ? vGroup(g) : vHome(); }
  else if ((m = h.match(/^#\/class\/([^/]+)\/(\d+)/))) { const g = groupById(m[1]), s = g?.sessions.find(x => x.n === +m[2]); html = s ? vClass(g, s) : vClassPick(); cur = 'class'; }
  else if (h.startsWith('#/classeur')) html = vClasseur();
  else if (h.startsWith('#/class')) { html = vClassPick(); cur = 'class'; }
  else if (h.startsWith('#/todo')) { html = vTodo(); cur = 'todo'; }
  else if (h.startsWith('#/groups')) html = vGroups();
  else if (h.startsWith('#/exams')) html = vExams();
  else if (h.startsWith('#/docs')) { html = vDocs(); cur = 'docs'; }
  else if (h.startsWith('#/claude')) { html = vClaude(); cur = 'claude'; }
  else if (h.startsWith('#/classeur')) html = vClasseur();
  else if (h.startsWith('#/settings')) html = vSettings();
  else html = vHome();
  app.innerHTML = html; $('#nav').innerHTML = navHtml(cur);
  $('#fab').hidden = /^#\/(claude|class\/|classeur)/.test(h);
  if (h.startsWith('#/class/')) liveTimer();
  syncLabel();
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, m = location.hash.match(/^#\/group\/([^/]+)\/s\/(\d+)/), lm = location.hash.match(/^#\/class\/([^/]+)\/(\d+)/);
  try {
    if (act === 'link') { const v = $('#linkIn').value.trim(), q = new URLSearchParams(v.split('#/setup?')[1] || ''); if (!q.get('api') || !q.get('key')) return toast('Link not recognised'); ls.set(LS.api, q.get('api')); ls.set(LS.key, q.get('key')); ls.del(LS.data); toast('Connected'); await sync(true); location.hash = '#/'; return; }
    if (act === 'sync') return sync(true);
    if (act === 'dlall') { toast('Updating offline files…'); docsBusy = false; await refreshDocs(); return toast('Offline files up to date'); }
    if (act === 'opendoc') { e.preventDefault(); return await openDoc(b.dataset.id); }
    if (act === 'sharedoc') return await shareDoc(b.dataset.id);
    if (act === 'seen') { ls.set(LS.seenVersion, APP_VERSION); return render(); }
    if (act === 'tick') { const dm = doneMap(); dm[b.dataset.k] = !dm[b.dataset.k]; ls.set(LS.todoDone, dm); return render(); }
    if (act === 'undo' && m) return queue({ type: 'sessionUndo', group: m[1], n: +m[2] });
    if (act === 'part') { const g = groupById(b.dataset.g), cur = (g.participation || {})[b.dataset.s] || 0; queue({ type: 'set', path: ['groups', { id: g.id }, 'participation', b.dataset.s], value: cur + +b.dataset.v }); return toast((+b.dataset.v > 0 ? '+1 for ' : '−1 for ') + (student(g, b.dataset.s)?.prenom || '')); }
    if (lm) {
      const g = groupById(lm[1]), s = g.sessions.find(x => x.n === +lm[2]), L = liveState(), st = steps(s);
      if (act === 'lgo') { if (L.start) { L.elapsed += (Date.now() - L.start) / 1000; L.start = null; } else L.start = Date.now(); }
      else if (act === 'lnext' || act === 'lprev') { L.i = Math.max(0, Math.min(st.length - 1, L.i + (act === 'lnext' ? 1 : -1))); L.elapsed = 0; L.start = L.start ? Date.now() : null; }
      else if (act === 'lpick') { const pool = (g.students || []).filter(x => !L.absents.includes(x.id) && x.id !== L.picked); if (pool.length) L.picked = pool[Math.floor(Math.random() * pool.length)].id; }
      else if (act === 'lpairs') { const ids = shuffle((g.students || []).filter(x => !L.absents.includes(x.id)).map(x => x.id)), pairs = []; for (let i = 0; i < ids.length; i += 2) pairs.push(ids.slice(i, i + 2)); if (pairs.length > 1 && pairs.at(-1).length === 1) pairs.at(-2).push(pairs.pop()[0]); L.pairs = pairs; }
      else if (act === 'latt') { const id = b.dataset.id; L.absents = L.absents.includes(id) ? L.absents.filter(x => x !== id) : [...L.absents, id]; }
      else if (act === 'lend') { queue({ type: 'sessionDone', group: g.id, n: s.n, date: today(), hours: s.hours, absents: L.absents }); ls.del(LS.live); toast(`S${s.n} saved · ${L.absents.length} absent`); location.hash = `#/group/${g.id}/s/${s.n}`; return; }
      ls.set(LS.live, L); render();
    }
  } catch (err) { toast(err.message); }
});
document.addEventListener('change', e => { if (e.target.name === 'photo' && e.target.files[0]) e.target.closest('form').requestSubmit(); });
document.addEventListener('submit', async e => {
  if (e.target.id === 'claudeForm') {
    e.preventDefault(); const f = new FormData(e.target);
    const file = (f.get('photo') && f.get('photo').size ? f.get('photo') : null) || (f.get('file') && f.get('file').size ? f.get('file') : null);
    const text = (f.get('text') || '').trim();
    if (!text && !file) return toast('Write a message or attach a file');
    try {
      const item = { kind: file ? (/^image/.test(file.type) ? 'photo' : 'file') : 'note', text, group: f.get('group') || '' };
      if (file) { const sm = await shrinkImage(file); if (sm.size > 8e6) return toast('File too large (8 MB max)'); item.name = sm.name; item.mime = sm.type || 'application/octet-stream'; item.base64 = await b64(sm); }
      await queueInbox(item); toast(navigator.onLine ? 'Sent to Claude' : 'Saved: will be sent when online'); render();
    } catch (err) { toast(err.message); }
    return;
  }
  if (e.target.id !== 'doneForm') return; e.preventDefault();
  const m = location.hash.match(/^#\/group\/([^/]+)\/s\/(\d+)/), f = new FormData(e.target);
  queue({ type: 'sessionDone', group: m[1], n: +m[2], date: f.get('date'), hours: +f.get('hours'), absents: f.getAll('abs'), content: f.get('content') || '' });
  toast('Session saved');
});
let toastT; function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 3000); }
$('#syncBtn').onclick = () => sync(true);
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
window.hubResume = () => { sync(); flushInbox(); };
window.addEventListener('online', () => { sync(); flushInbox(); });
window.addEventListener('offline', syncLabel);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });

/* ---------- boot ---------- */
(async function boot() {
  const sm = location.hash.match(/^#\/setup\?(.*)$/);
  if (sm) { const q = new URLSearchParams(sm[1]); if (q.get('api')) ls.set(LS.api, q.get('api')); if (q.get('key')) ls.set(LS.key, q.get('key')); ls.del(LS.data); history.replaceState(null, '', location.pathname + '#/'); }
  DATA = ls.get(LS.data);
  if (!DATA) { try { DATA = await (await fetch('demo-data.json')).json(); } catch { DATA = { year: '', trainer: {}, groups: [], competences: [], perfectionnement: [], formationsAnnee: [], activites: [] }; } }
  await refreshOfflineKeys();
  render(); sync(); scheduleNotifications();
  if (!NATIVE && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
})();
