/**
 * OFPPT Hub — Drive sync script v8 (Zakaria GHACHI).
 * - v12: listening audio made automatically with Gemini text-to-speech (free API key kept in Script Properties), public speaking marks
 * - v11: arrival date (students[].joined), removed trainees, sign-in prefers current group, lessons hidden during an open online test, leave time, otreset, version B fix
 * - v10: online tests (CC/EFM): code, timer, autosave, server scoring, instant feedback, live monitor, close + marks
 * - v9: speaking homework (recording → inbox kind hwaudio), catch-up and mock-test results, my mistakes, DP read-only page (action dp), class WhatsApp link + teacher's WhatsApp username
 * - v8: archived groups (end of module): trainee page read only until archiveUntil, then closed
 * - v7: trainees add their own WhatsApp number on their page
 * - v6: live quiz on the trainees' phones, questions to the teacher, session feedback, flashcard progress, homework photos,
 *       lesson edits saved from the app, backups list + restore, profile photo, read-only course links for colleagues
 * - v5: trainee sign-in with full name + date of birth, homework quizzes scored here
 * - v4: trainee page — a trainee with a personal code sees only their own data (no private key needed for that one request)
 * - v3: picks up the lesson pictures made by Gemini (links or images in the doc "OFPPT – Picture requests") and saves them in My uploads
 * - serves hub.json to the apps and applies their changes (ops)
 * - applies Claude's updates dropped in "outbox (Claude → app)" automatically
 * - stores what the apps send to Claude in "inbox (app → Claude)"
 * - lists and serves the PDFs/files in "documents" and "lessons" for offline use
 * - keeps a daily backup of hub.json (14 days)
 * Only requests carrying the private key are answered. No Google sign-in needed in the apps.
 */
const KEY = '__KEY__';
const IDS = {
  hub: '18lydlrYIKdZS08izvCaXAE47dL-wU1jl', data: '1G6O-lmtPqeIt5fIPvxyrkvFQmflcqDFo',
  outbox: '1801IA2k7tWSoqqqPm3Z6bVo6Dbrt4NrQ', inbox: '1YTkvtPBEGJSVnEtKnRpLS3B6c6Xll8tU',
  documents: '1k3mM5wKdNnMLzBUKdncY-drLiaDNzC76', lessons: '1isXTpuhnbhwDRdRVfSGBzKD3_R4w7jsY',
  backups: '1860Y1Fzm_tBGRY_aD_440uOSP2uwnO0V', uploads: '13cGRuR7CbKAoPzZJlTuNCPn8fY4xFvkS',
  picDoc: '1YDKTjY6K3OTdaEWyHY5mknXOiyqg9L3X0a7tB7mVTNU', assets: '1OMnaiiyo1XGR351TFxOIQkg7GYWI6jD8'
};
const SCRIPT_VERSION = 12;

__OPS__

function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function dataFile_() { return DriveApp.getFileById(IDS.data); }
function read_() { return JSON.parse(dataFile_().getBlob().getDataAsString('UTF-8')); }
function write_(data) {
  data.updated = new Date().toISOString();
  dataFile_().setContent(JSON.stringify(data, null, 1));
  backup_(data);
}
function backup_(data) {
  const day = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyy-MM-dd');
  const folder = DriveApp.getFolderById(IDS.backups), name = 'hub-' + day + '.json';
  const same = folder.getFilesByName(name);
  if (same.hasNext()) same.next().setContent(JSON.stringify(data)); else folder.createFile(name, JSON.stringify(data), 'application/json');
  const all = []; const it = folder.getFiles(); while (it.hasNext()) all.push(it.next());
  all.sort((a, b) => b.getName().localeCompare(a.getName())).slice(14).forEach(f => f.setTrashed(true));
}
function log_(data, from, ops) {
  data.log = (data.log || []).concat(ops.map(op => ({ at: op.at || new Date().toISOString(), from: from, op: op.type, group: op.group, n: op.n, note: op.note }))).slice(-400);
}
function withLock_(fn) { const l = LockService.getScriptLock(); l.waitLock(25000); try { return fn(); } finally { l.releaseLock(); } }

/* Claude → app: every JSON file in the outbox is {ops:[...], note:"..."}; applied in name order, then trashed. */
function applyOutbox_() {
  try { ttsPending_(); } catch (e) { console.warn('tts ' + e); }
  try { const c = CacheService.getScriptCache(); if (!c.get('pics')) { c.put('pics', '1', 600); picturesFromDoc_(); } } catch (e) { console.warn(e); }
  const folder = DriveApp.getFolderById(IDS.outbox), files = []; const it = folder.getFiles();
  while (it.hasNext()) files.push(it.next());
  if (!files.length) { try { if (otPending_()) withLock_(() => { const d = read_(); if (otFlush_(d)) write_(d); }); } catch (e) { } return 0; }
  files.sort((a, b) => a.getName().localeCompare(b.getName()));
  return withLock_(() => {
    const data = read_(); let n = 0;
    files.forEach(f => {
      try {
        const msg = JSON.parse(f.getBlob().getDataAsString('UTF-8'));
        const ops = msg.ops || []; ops.forEach(op => HubOps.apply(data, op));
        log_(data, 'claude', ops.length ? ops.map(o => Object.assign({ note: msg.note }, o)) : []);
        f.setTrashed(true); n++;
      } catch (e) { f.setName('ERREUR-' + f.getName()); }
    });
    if (otFlush_(data)) n++;
    if (n) write_(data);
    return n;
  });
}

function inHub_(file) {
  let level = [file.getParents()];
  for (let d = 0; d < 4; d++) {
    const next = [];
    for (const it of level) while (it.hasNext()) { const f = it.next(); if (f.getId() === IDS.hub) return true; next.push(f.getParents()); }
    level = next;
  }
  return false;
}
function list_(folderId) {
  const out = [], it = DriveApp.getFolderById(folderId).getFiles();
  while (it.hasNext()) { const f = it.next(); out.push({ id: f.getId(), name: f.getName(), mime: f.getMimeType(), size: f.getSize(), modified: f.getLastUpdated().toISOString() }); }
  return out.sort((a, b) => b.modified.localeCompare(a.modified));
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.action === 'trainee') return out_(trainee_(p));
  if (p.action === 'livepoll') return out_(livePoll_(p));
  if (p.action === 'share') return out_(share_(p));
  if (p.action === 'dp') return out_(dp_(p));
  if (p.action === 'otresult') return out_(otResult_(p));
  if (p.action === 'sharefile') return out_(shareFile_(p));
  if (p.key !== KEY) return out_({ error: 'unauthorized' });
  ensureTrigger_();
  const action = p.action || 'data';
  if (action === 'data') { applyOutbox_(); return out_(read_()); }
  if (action === 'docs') return out_({ documents: list_(IDS.documents), lessons: list_(IDS.lessons) });
  if (action === 'file') {
    const f = DriveApp.getFileById(p.id);
    if (!inHub_(f)) return out_({ error: 'forbidden' });
    const mime = f.getMimeType(), text = /^text\/|json|javascript|xml/.test(mime);
    return out_({ name: f.getName(), mime: mime, content: text ? f.getBlob().getDataAsString('UTF-8') : null, base64: text ? null : Utilities.base64Encode(f.getBlob().getBytes()) });
  }
  if (action === 'ping') return out_({ ok: true, version: SCRIPT_VERSION });
  if (action === 'backups') return out_({ backups: list_(IDS.backups) });
  if (action === 'liveres') return out_(liveRes_(p));
  if (action === 'otmonitor') return out_(otMonitor_(p));
  if (action === 'geministatus') return out_({ ok: true, key: !!PropertiesService.getScriptProperties().getProperty('GEMINI_KEY'), model: PropertiesService.getScriptProperties().getProperty('TTS_MODEL') || TTS_MODELS_[0], today: JSON.parse(PropertiesService.getScriptProperties().getProperty('TTS_COUNT') || '{}') });
  return out_({ error: 'unknown action' });
}

function doPost(e) {
  const body = JSON.parse(e.postData.contents || '{}');
  if (body.action === 'hwsubmit') return out_(hwSubmit_(body));
  if (['otstart', 'otsave', 'otsubmit'].indexOf(body.action) >= 0) return out_(otTrainee_(body));
  if (['livejoin', 'liveans', 'ask', 'fb', 'progress', 'tel', 'catchup', 'mock'].indexOf(body.action) >= 0) return out_(traineePost_(body));
  if (body.key !== KEY) return out_({ error: 'unauthorized' });
  if (body.action === 'live') return out_(liveSet_(body));
  if (body.action === 'setgemini') { if (body.gkey) PropertiesService.getScriptProperties().setProperty('GEMINI_KEY', String(body.gkey).trim()); else PropertiesService.getScriptProperties().deleteProperty('GEMINI_KEY'); return out_({ ok: true }); }
  if (body.action === 'tts') return out_(withLock_(() => ttsMake_(body.gid, +body.n, true)));
  if (['otclose', 'otextra', 'otreopen', 'otreset'].indexOf(body.action) >= 0) return out_(otTeacher_(body));
  if (body.action === 'savelesson') return out_(saveLesson_(body));
  if (body.action === 'restore') return out_(restore_(body));
  if (body.action === 'asset') return out_(asset_(body));
  if (body.action === 'inbox') {
    const it = body.item || {}, stamp = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyyMMdd-HHmmss');
    const folder = DriveApp.getFolderById(IDS.inbox);
    const meta = { at: new Date().toISOString(), kind: it.kind, text: it.text || '', group: it.group || '', session: it.session || '', name: it.name || '', device: body.device || '' };
    let fileName = '';
    if (it.base64) { const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(it.base64), it.mime || 'application/octet-stream', stamp + '-' + (it.name || 'fichier'))); fileName = f.getName(); }
    meta.file = fileName;
    folder.createFile(stamp + '-message.json', JSON.stringify(meta, null, 1), 'application/json');
    return out_({ ok: true });
  }
  applyOutbox_();
  return withLock_(() => {
    const data = read_(), ops = body.ops || [];
    ops.forEach(op => HubOps.apply(data, op));
    log_(data, body.device || 'app', ops);
    write_(data);
    return out_({ ok: true, data: data });
  });
}

/* applies Claude's outbox every 15 min even when no device is open */
function ensureTrigger_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('trigger') === '1') return;
  try { ScriptApp.newTrigger('applyOutbox_').timeBased().everyMinutes(15).create(); props.setProperty('trigger', '1'); } catch (e) { }
}
function test() { Logger.log('Groupes : ' + read_().groups.length + ' · outbox appliqués : ' + applyOutbox_()); }

/* v3 — pictures from Gemini.
   In the Google Doc "OFPPT – Picture requests" each request has "File name: …" and "Status: …".
   Under a request Gemini writes a link to the picture ("Link: https://…") or pastes the picture itself.
   This saves it in My uploads as "<File name>.png/.jpg" and sets the status to SAVED. Claude does the rest. */
function picturesFromDoc_() {
  const body = DocumentApp.openById(IDS.picDoc).getBody(), folder = DriveApp.getFolderById(IDS.uploads), E = DocumentApp.ElementType;
  const blocks = []; let cur = null;
  const scan = el => { // collect text, links and inline images of one element
    let text = ''; const imgs = [], links = [];
    try { if (el.editAsText) { const tx = el.editAsText(); text = tx.getText(); for (let i = 0; i < text.length; i++) { const u = tx.getLinkUrl(i); if (u && links.indexOf(u) < 0) links.push(u); } } } catch (e) { }
    try { if (el.getNumChildren) for (let j = 0; j < el.getNumChildren(); j++) { const c = el.getChild(j); if (c.getType() === E.INLINE_IMAGE) imgs.push(c.asInlineImage().getBlob()); } } catch (e) { }
    if (el.getType() === E.INLINE_IMAGE) imgs.push(el.asInlineImage().getBlob());
    (text.match(/https?:\/\/[^\s)>\]]+/g) || []).forEach(u => { if (links.indexOf(u) < 0) links.push(u); });
    return { text: text, imgs: imgs, links: links };
  };
  for (let i = 0; i < body.getNumChildren(); i++) {
    const el = body.getChild(i), s = scan(el), t = s.text.trim();
    if (/^REQUEST\b/i.test(t)) { cur = { name: '', status: '', statusEl: null, imgs: [], links: [] }; blocks.push(cur); }
    if (!cur) continue;
    let m;
    if ((m = t.match(/^File name:\s*(.+)$/i))) cur.name = m[1].trim();
    if ((m = t.match(/^Status:\s*([A-Za-z]+)/i))) { cur.status = m[1].toUpperCase(); cur.statusEl = el; }
    if (!/^(Prompt|For):/i.test(t)) { cur.imgs = cur.imgs.concat(s.imgs); cur.links = cur.links.concat(s.links); }
  }
  let saved = 0;
  for (const b of blocks) {
    if (!b.name || b.status === 'SAVED' || b.status === 'PENDING' && !b.imgs.length && !b.links.length) continue;
    let blob = b.imgs[0] || null;
    for (let k = 0; !blob && k < b.links.length; k++) blob = fetchImage_(b.links[k]);
    if (!blob) continue;
    const ext = /png/i.test(blob.getContentType()) ? 'png' : /webp/i.test(blob.getContentType()) ? 'webp' : 'jpg', name = b.name + '.' + ext;
    if (!folder.getFilesByName(name).hasNext()) { folder.createFile(blob.setName(name)); saved++; }
    if (b.statusEl) b.statusEl.editAsText().replaceText('Status:\\s*[A-Za-z]+', 'Status: SAVED');
  }
  return saved;
}
function fetchImage_(url) {
  try {
    const d = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=download&)?id=)([\w-]+)/);
    if (d) { const b = DriveApp.getFileById(d[1]).getBlob(); return /^image\//.test(b.getContentType()) ? b : null; }
    let r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200) r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
    const ct = String(r.getHeaders()['Content-Type'] || r.getHeaders()['content-type'] || '');
    return r.getResponseCode() === 200 && /^image\//.test(ct) ? r.getBlob() : null;
  } catch (e) { return null; }
}
function testPictures() { Logger.log('Pictures saved in My uploads: ' + picturesFromDoc_()); }

/* ---------- v4 · trainee page: one trainee, own data only ---------- */
/* ---------- trainee page (no key): sign in with full name + date of birth (= first 8 digits of the CEF), or the old personal code ---------- */
function norm_(x) { return String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]+/g, ' ').trim().split(/\s+/).filter(String).sort().join(' '); }
// every word typed must be part of the official name (order, accents, hyphens and a missing middle name do not matter); at least 2 words
function nameOk_(typed, official) { const w = typed.split(' ').filter(x => x.length > 1), full = norm_(official).replace(/ /g, ''); return w.length >= 2 && w.every(x => full.indexOf(x) >= 0); }
function dobOf_(s) { const m = String(s.cef || s.id || '').match(/^(\d{8})/); return m ? m[1] : ''; }
function identify_(data, p) {
  const cache = CacheService.getScriptCache(), name = norm_(p.name), dob = String(p.dob || '').replace(/\D/g, ''), code = String(p.code || '').trim().toUpperCase();
  const who = name ? 'n-' + Utilities.base64EncodeWebSafe(name).slice(0, 60) : 'c-' + code, tries = +(cache.get(who) || 0);
  if (tries >= 8) return { error: 'wait' };
  const now = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyy-MM-dd');
  let old = null;
  for (const g of data.groups || []) for (const s of g.students || []) {
    if (g.archived && g.archiveUntil && now > g.archiveUntil) continue;
    const ok = name && dob.length === 8 ? (dobOf_(s) === dob && nameOk_(name, s.name || ((s.nom || '') + ' ' + (s.prenom || ''))))
      : (/^[A-Z0-9]{6,10}$/.test(code) && s.code && String(s.code).toUpperCase() === code);
    if (ok && !g.archived) { cache.remove(who); return { g: g, s: s }; }
    if (ok && !old) old = { g: g, s: s };
  }
  if (old) { cache.remove(who); return old; }
  cache.put(who, String(tries + 1), 600);
  return { error: 'notfound' };
}
function hwPublic_(hw, sub) {
  // the questions without the answers; after submission, the answers come back with the correction
  return { due: hw.due || '', open: hw.open !== false, title: hw.title || '', items: (hw.items || []).map(it => {
    const o = { t: it.t, k: it.k, q: it.q || '', o: it.o || null, text: it.t === 'listen' ? it.text : undefined, prompt: it.prompt, min: it.min, pts: it.pts, sec: it.sec,
      qs: it.qs ? it.qs.map(x => ({ q: x.q, o: x.o })) : undefined };
    if (sub) { o.c = it.c; o.a = it.a; o.why = it.why || ''; if (it.qs) o.qs = it.qs.map(x => ({ q: x.q, o: x.o, c: x.c })); }
    return o; }) };
}
function hwScore_(hw, ans) {
  let score = 0, max = 0; const marks = [];
  (hw.items || []).forEach((it, i) => {
    const a = ans[i];
    if (it.t === 'mcq') { max++; const ok = +a === it.c; if (ok) score++; marks.push(ok ? 1 : 0); }
    else if (it.t === 'type') { max++; const v = norm_(a), ok = (it.a || []).some(x => norm_(x) === v && v); if (ok) score++; marks.push(ok ? 1 : 0); }
    else if (it.t === 'listen') { const r = (it.qs || []).map((x, j) => (a || [])[j] !== undefined && +(a || [])[j] === x.c ? 1 : 0); max += r.length; score += r.reduce((x, y) => x + y, 0); marks.push(r); }
    else marks.push(null); // writing and speaking: marked by the teacher
  });
  return { score: score, max: max, marks: marks };
}
function trainee_(p) {
  const data = read_(), id = identify_(data, p); if (id.error) return { error: id.error === 'wait' ? 'wait' : 'code' };
  const g = id.g, s = id.s, m = (g.marks || {})[s.id] || {}, held = (g.sessions || []).filter(x => x.doneDate), subs = g.hwSubs || {};
  const lock = (g.assessments || []).some(a => a.online && a.online.open && a.online.mode !== 'paper' && !((otGet_(g.id, a.type, s.id) || {}).done));
  const sessions = (g.sessions || []).map(x => { const sub = (subs[x.n] || {})[s.id] || null, before = !!(s.joined && x.doneDate && x.doneDate < s.joined), showHw = !lock && (x.hw && (x.doneDate || x.hw.open === true) && x.hw.open !== false && !before || (x.hw && sub));
    if (lock) return { n: x.n, title: x.title, objective: '', date: x.doneDate || x.plannedDate || '', done: !!x.doneDate, absent: false, late: false, locked: true, recap: null, summary: null, practice: [], hw: null, hwSub: null };
    return { n: x.n, title: x.title, objective: x.objective || '', date: x.doneDate || x.plannedDate || '', done: !!x.doneDate, before: before,
      online: x.mode === 'teams', teams: x.mode === 'teams' && !x.doneDate ? (x.teamsLink || g.teamsLink || '') : '',
      absent: !before && (x.absents || []).indexOf(s.id) >= 0, late: (x.lates || []).indexOf(s.id) >= 0,
      recap: x.doneDate || x.recapOpen ? (x.recap || null) : null, summary: x.doneDate || x.recapOpen ? (x.summary || null) : null,
      listening: (x.doneDate || x.recapOpen) && x.listening && x.listening.audioFileId ? { title: x.listening.title || '', audio: x.listening.audioFileId, secs: x.listening.secs || 0, lines: x.listening.lines || [], tasks: x.listening.tasks || null } : null,
      practice: x.doneDate ? (x.bank || []).filter(b => b.k !== 'reading').map(b => ({ q: b.q, o: b.o, c: b.c, k: b.k, why: b.why || '' })) : [],
      hw: showHw ? hwPublic_(x.hw, sub) : null, hwSub: sub ? { at: sub.at, score: sub.score, max: sub.max, marks: sub.marks, ans: sub.ans, late: !!sub.late, wMark: sub.wMark == null || sub.wPending ? null : sub.wMark, wMax: sub.wMax || null, wNote: sub.wPending ? '' : (sub.wNote || '') } : null };
  });
  const tests = (g.assessments || []).filter(a => a.type !== 'Diagnostic').map(a => {
    const k = { CC1: 'cc1', CC2: 'cc2', EFM: 'efm' }[a.type], tn = m[k + 'Topic'], topic = tn ? (a.topics || []).filter(t => t.n === tn)[0] : null;
    return { type: a.type, date: a.doneDate || a.plannedDate || '', covers: a.covers || '', format: a.format || 'Written', talkMin: a.talkMin || null,
      topic: topic ? { n: topic.n, t: topic.t, q: topic.q } : null, absent: !!m[k + 'Abs'],
      mark: a.published ? (m[k] == null ? null : m[k]) : null, max: a.type === 'EFM' ? 40 : 20, writing: a.format === 'Oral' ? 0 : (a.paper && a.paper.plan ? +a.paper.plan.writing || 0 : (a.type === 'EFM' ? 10 : 0)), online: !!(a.online && a.online.mode && a.online.mode !== 'paper'), speakGrid: !!a.speakGrid, after: a.afterSession || null, sessionsN: (g.sessions || []).length, feedback: a.published ? (m[k + 'Feedback'] || '') : '', rubric: a.published ? (m[k + 'Rubric'] || null) : null, published: !!a.published };
  });
  const pts_ = sid => { let p = ((g.participation || {})[sid] || 0) * 5 + ((g.badges || {})[sid] || []).length * 10;
      (g.sessions || []).forEach(x => { const z = ((g.hwSubs || {})[x.n] || {})[sid]; if (z) p += 10 + Math.round(10 * (z.max ? z.score / z.max : 0)) + (z.late ? 0 : 5); });
      const pr = (g.progress || {})[sid]; if (pr) p += Math.min(50, pr.known || 0); return p; };
  let streak = 0; (g.sessions || []).filter(x => x.hw && x.hw.due && x.hw.due < Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyy-MM-dd')).forEach(x => { const z = ((g.hwSubs || {})[x.n] || {})[s.id]; streak = z && !z.late ? streak + 1 : 0; });
  const board = g.leaderboard === false ? null : (g.students || []).map(t => ({ n: t.prenom || t.name, p: pts_(t.id), me: t.id === s.id })).sort((a, b) => b.p - a.p).slice(0, 5);
  const qs = (g.questions || []), mine = qs.filter(q => q.sid === s.id).map(q => ({ at: q.at, text: q.text, answer: q.answer || '' })), faq = qs.filter(q => q.answer && q.faq).map(q => ({ text: q.text, answer: q.answer }));
  const fbDone = Object.keys(g.fbBy || {}).filter(n => (g.fbBy[n] || []).indexOf(s.id) >= 0).map(Number);
  const mistakes = []; (g.sessions || []).forEach(x => { const z = ((g.hwSubs || {})[x.n] || {})[s.id]; if (!z || !x.hw) return; (x.hw.items || []).forEach((it, i) => { const mk = (z.marks || [])[i];
    if (it.t === 'mcq' && mk === 0) mistakes.push({ q: it.q, o: it.o, c: it.c, why: it.why || '', k: it.k, s: x.n, mine: z.ans[i] });
    else if (it.t === 'type' && mk === 0) mistakes.push({ q: it.q, a: (it.a || [])[0] || '', k: it.k, s: x.n, mine: z.ans[i] });
    else if (it.t === 'listen' && Array.isArray(mk)) mk.forEach((v, j) => { if (v === 0) mistakes.push({ q: it.qs[j].q, o: it.qs[j].o, c: it.qs[j].c, k: 'listening', s: x.n, text: it.text }); }); }); });
  const catchup = Object.keys(g.catchup || {}).filter(n => (g.catchup[n] || {})[s.id]).map(Number), mocks = {};
  Object.keys(g.mocks || {}).forEach(t => { const v = (g.mocks[t] || {})[s.id]; if (v) mocks[t] = v; });
  const online = (g.assessments || []).filter(a => a.online && a.online.pack && a.online.mode !== 'paper' && (a.online.open || otGet_(g.id, a.type, s.id))).map(a => { const at = otGet_(g.id, a.type, s.id); return { type: a.type, minutes: a.online.minutes, open: !!a.online.open, started: !!at, done: !!(at && at.done), writing: !!a.online.pack.writing, n: a.online.pack.n }; });
  const speak = (g.sessions || []).map(x => ({ n: x.n, r: ((g.speak || {})[x.n] || {})[s.id] })).filter(z => z.r);
  return { ok: true, testLock: lock, online: online, speak: speak, mistakes: mistakes.slice(-60), catchup: catchup, mocks: mocks, teacherWa: (data.trainer || {}).wa || '', points: pts_(s.id), streak: streak, board: board, questions: mine, faq: faq, fbDone: fbDone, progress: (g.progress || {})[s.id] || null,
    archived: g.archived ? { at: g.archived, until: g.archiveUntil || '' } : null,
    trainee: { name: s.name, prenom: s.prenom || '', id: s.id, tel: s.tel || '' }, group: { id: g.id, code: g.code, filiere: g.filiere, module: g.module, room: g.room || '', time: g.time || '', color: g.color || '#1F7A80', etab: etabName_(data, g), waLink: g.waLink || '' },
    teacher: (data.trainer || {}).nom || '', sessions: sessions, tests: tests, absences: held.filter(x => (x.absents || []).indexOf(s.id) >= 0).length, held: held.filter(x => !s.joined || x.doneDate >= s.joined).length, joined: s.joined || null,
    badges: ((g.badges || {})[s.id] || []).map(b => b.b), participation: (g.participation || {})[s.id] || 0, updated: data.updated || '' };
}
function hwSubmit_(body) {
  return withLock_(() => {
    const data = read_(), id = identify_(data, body); if (id.error) return { error: id.error === 'wait' ? 'wait' : 'code' };
    const g = id.g, s = id.s, x = (g.sessions || []).filter(z => z.n === +body.n)[0];
    if (!x || !x.hw || x.hw.open === false || g.archived || !(x.doneDate || x.hw.open === true)) return { error: 'closed' };
    g.hwSubs = g.hwSubs || {}; const list = g.hwSubs[x.n] = g.hwSubs[x.n] || {};
    if (list[s.id]) return { error: 'done' };
    const ans = Array.isArray(body.ans) ? body.ans.slice(0, 60).map(a => typeof a === 'string' ? a.slice(0, 4000) : a) : [];
    ans.forEach((a, i) => { if (a && typeof a === 'object' && a.audio) {
      const stamp = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyyMMdd-HHmmss'), folder = DriveApp.getFolderById(IDS.inbox), mime = String(a.mime || 'audio/webm').split(';')[0], ext = mime.indexOf('mp4') >= 0 ? 'm4a' : mime.indexOf('ogg') >= 0 ? 'ogg' : 'webm';
      const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(a.audio), mime, stamp + '-' + g.code + '-S' + x.n + '-' + s.name + '.' + ext)), tr = String(a.transcript || '').slice(0, 3000);
      folder.createFile(stamp + '-message.json', JSON.stringify({ at: new Date().toISOString(), kind: 'hwaudio', text: g.code + ' S' + x.n + ' homework: speaking recording by ' + s.name + ' (' + s.id + '), item ' + (i + 1) + ' (' + (+a.sec || 0) + ' s). Phone transcript: "' + tr + '". Mark it (/' + ((x.hw.items[i] || {}).pts || 5) + ') and set hwSubs wMark + wNote with wPending true.', group: g.id, session: x.n, name: f.getName(), file: f.getName() }, null, 1), 'application/json');
      ans[i] = { audioId: f.getId(), transcript: tr, sec: +a.sec || 0 }; return; }
      if (a && typeof a === 'object' && a.photo) {
      const stamp = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyyMMdd-HHmmss'), folder = DriveApp.getFolderById(IDS.inbox);
      const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(a.photo), 'image/jpeg', stamp + '-' + g.code + '-S' + x.n + '-' + s.name + '.jpg'));
      folder.createFile(stamp + '-message.json', JSON.stringify({ at: new Date().toISOString(), kind: 'hwphoto', text: g.code + ' S' + x.n + ' homework: writing sent as a photo by ' + s.name + ' (' + s.id + '), item ' + (i + 1) + '. Mark it (/' + ((x.hw.items[i] || {}).pts || 5) + ') and set hwSubs wMark + wNote with wPending true.', group: g.id, session: x.n, name: f.getName(), file: f.getName() }, null, 1), 'application/json');
      ans[i] = { photoId: f.getId() }; } });
    const r = hwScore_(x.hw, ans), today = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyy-MM-dd');
    const wMax = (x.hw.items || []).filter(it => it.t === 'write' || it.t === 'speak').reduce((t, it) => t + (+it.pts || 0), 0);
    list[s.id] = { at: new Date().toISOString(), ans: ans, score: r.score, max: r.max, marks: r.marks, late: !!(x.hw.due && today > x.hw.due), wMax: wMax || null };
    log_(data, 'trainee', [{ type: 'hwsubmit', group: g.id, n: x.n, note: s.name }]);
    write_(data);
    return { ok: true, score: r.score, max: r.max, marks: r.marks, hw: hwPublic_(x.hw, true) };
  });
}
function etabName_(data, g) { const e = (data.etabs || []).filter(x => x.id === g.etab)[0]; return e ? e.name : 'ISTA Aït Melloul'; }

/* ---------- v6 ---------- */
const CACHE_ = () => CacheService.getScriptCache();
function token_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 20); }
function tokOf_(t) { const v = t && CACHE_().get('tok:' + t); return v ? JSON.parse(v) : null; }
/* live quiz: the teacher's app sets the state; phones poll it (cache only, hub.json is not touched) */
function liveSet_(b) {
  const c = CACHE_(), g = String(b.g || '');
  if (b.roster) c.put('roster:' + g, JSON.stringify(b.roster), 21600);
  if (b.state) c.put('live:' + g, JSON.stringify(b.state), 21600); else c.remove('live:' + g);
  if (b.state && b.correct != null) c.put('livec:' + g + ':' + b.state.id + ':' + b.state.i, String(b.correct), 21600);
  if (b.state && b.scores) { const m = {}; Object.keys(b.scores).forEach(sid => { m['ls:' + g + ':' + b.state.id + ':' + sid] = String(b.scores[sid]); }); c.putAll(m, 21600); }
  return { ok: true };
}
function livePoll_(p) {
  const c = CACHE_(), tk = tokOf_(p.tok), g = tk ? tk.g : String(p.g || ''), st = c.get('live:' + g); if (!st) return { live: false, joined: !!tk };
  const s = JSON.parse(st), out = { live: true, joined: !!tk, state: s };
  if (tk && s.id) { const a = c.get('la:' + g + ':' + s.id + ':' + s.i + ':' + tk.sid); out.mine = a == null ? null : +a;
    if (!s.open) { const cc = c.get('livec:' + g + ':' + s.id + ':' + s.i); out.correct = cc == null ? null : +cc; }
    const sc = c.get('ls:' + g + ':' + s.id + ':' + tk.sid); out.score = sc ? +sc : 0; }
  return out;
}
function liveRes_(p) {
  const c = CACHE_(), g = String(p.g), roster = JSON.parse(c.get('roster:' + g) || '[]'), pre = ':' + g + ':' + p.id + ':' + p.i + ':';
  const keys = roster.map(sid => 'la' + pre + sid).concat(roster.map(sid => 'lp' + pre + sid)), got = c.getAll(keys), ans = {}, pts = {};
  roster.forEach(sid => { const v = got['la' + pre + sid]; if (v != null) { ans[sid] = +v; pts[sid] = +(got['lp' + pre + sid] || 500); } });
  return { ok: true, ans: ans, pts: pts };
}
function traineePost_(b) {
  const c = CACHE_();
  if (b.action === 'liveans') {
    const tk = tokOf_(b.tok); if (!tk) return { error: 'join' }; const st = c.get('live:' + tk.g); if (!st) return { error: 'closed' };
    const s = JSON.parse(st); if (!s.open || s.id !== b.id || s.i !== +b.i) return { error: 'closed' };
    const k = 'la:' + tk.g + ':' + s.id + ':' + s.i + ':' + tk.sid; if (c.get(k) != null) return { ok: true, again: true };
    c.put(k, String(+b.a), 21600);
    // speed points: 1000 max, down to 500 for the slowest
    const el = Math.max(0, Date.now() - (s.t || Date.now())), lim = (s.sec || 20) * 1000, pts = Math.round(1000 - 500 * Math.min(1, el / lim));
    c.put('lp:' + tk.g + ':' + s.id + ':' + s.i + ':' + tk.sid, String(pts), 21600);
    return { ok: true };
  }
  return withLock_(() => {
    const data = read_(), id = identify_(data, b); if (id.error) return { error: id.error === 'wait' ? 'wait' : 'code' };
    const g = id.g, s = id.s;
    if (b.action === 'livejoin') { const t = token_(); c.put('tok:' + t, JSON.stringify({ g: g.id, sid: s.id, name: s.prenom || s.name }), 21600); return { ok: true, tok: t, g: g.id }; }
    if (b.action === 'ask') { const txt = String(b.text || '').trim().slice(0, 800); if (txt.length < 3) return { error: 'empty' };
      g.questions = g.questions || []; if (g.questions.filter(q => q.sid === s.id && !q.answer).length >= 5) return { error: 'many' };
      g.questions.push({ id: 'q' + Date.now().toString(36), sid: s.id, at: new Date().toISOString(), text: txt, n: +b.n || null }); write_(data); return { ok: true }; }
    if (b.action === 'fb') { const n = +b.n, by = (g.fbBy = g.fbBy || {}), done = by[n] = by[n] || []; if (done.indexOf(s.id) >= 0) return { ok: true, again: true };
      done.push(s.id); const f = (g.fb = g.fb || {}), x = f[n] = f[n] || { c: {}, hard: {}, comments: [] }; const cl = Math.max(1, Math.min(5, +b.clarity || 3)); x.c[cl] = (x.c[cl] || 0) + 1;
      if (b.hard) x.hard[String(b.hard).slice(0, 20)] = (x.hard[String(b.hard).slice(0, 20)] || 0) + 1; if (b.comment) x.comments.push(String(b.comment).slice(0, 300)); write_(data); return { ok: true }; }
    if (b.action === 'tel') { let d = String(b.tel || '').replace(/\D/g, ''); if (d.indexOf('00212') === 0) d = d.slice(5); if (d.indexOf('212') === 0) d = d.slice(3); if (d.length === 9) d = '0' + d;
      if (!/^0[5-7]\d{8}$/.test(d)) return { error: 'tel' }; s.tel = d; s.telAt = new Date().toISOString(); log_(data, 'trainee', [{ type: 'tel', group: g.id, note: s.name }]); write_(data); return { ok: true, tel: d }; }
    if (b.action === 'catchup') { const n = +b.n, x = (g.sessions || []).filter(z => z.n === n)[0]; if (!x || !x.doneDate) return { error: 'session' };
      const c = (g.catchup = g.catchup || {}), m = c[n] = c[n] || {}; m[s.id] = { at: new Date().toISOString(), score: +b.score || 0, max: +b.max || 0 }; write_(data); return { ok: true }; }
    if (b.action === 'mock') { const t = String(b.type || 'Revision').slice(0, 12), mk = (g.mocks = g.mocks || {}), m = mk[t] = mk[t] || {}, old = m[s.id] || { tries: 0, best: 0 };
      m[s.id] = { at: new Date().toISOString(), score: +b.score || 0, max: +b.max || 0, best: Math.max(old.best || 0, +b.score || 0), tries: (old.tries || 0) + 1 }; write_(data); return { ok: true }; }
    if (b.action === 'progress') { g.progress = g.progress || {}; g.progress[s.id] = { known: +b.known || 0, total: +b.total || 0, streak: +b.streak || 0, at: new Date().toISOString() }; write_(data); return { ok: true }; }
    return { error: 'unknown' };
  });
}
/* lesson edited in the app's viewer: new file in lessons, old one trashed */
function saveLesson_(b) {
  const f = DriveApp.getFolderById(IDS.lessons).createFile(Utilities.newBlob(b.content, 'text/html', b.name || 'lesson.html'));
  if (b.old) try { const o = DriveApp.getFileById(b.old); if (inHub_(o)) o.setTrashed(true); } catch (e) { }
  return { ok: true, id: f.getId() };
}
function restore_(b) {
  return withLock_(() => { const f = DriveApp.getFileById(b.id); if (!inHub_(f)) return { error: 'forbidden' };
    const cur = read_(); DriveApp.getFolderById(IDS.backups).createFile('before-restore-' + Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyyMMdd-HHmmss') + '.json', JSON.stringify(cur), 'application/json');
    const data = JSON.parse(f.getBlob().getDataAsString('UTF-8')); data.updated = new Date().toISOString(); dataFile_().setContent(JSON.stringify(data, null, 1)); return { ok: true, data: data }; });
}
function asset_(b) {
  const f = DriveApp.getFolderById(IDS.assets).createFile(Utilities.newBlob(Utilities.base64Decode(b.base64), b.mime || 'image/jpeg', b.name || 'photo.jpg'));
  return withLock_(() => { const data = read_(); const old = (data.trainer || {})[b.field]; data.trainer = data.trainer || {}; data.trainer[b.field] = f.getId(); write_(data);
    if (old) try { DriveApp.getFileById(old).setTrashed(true); } catch (e) { } return { ok: true, id: f.getId() }; });
}
/* read-only course link for a colleague: lessons and course map of one group, no trainee data */
function shareOf_(p) { const data = read_(), sh = (data.shares || []).filter(x => x.token === String(p.t || '') && x.on !== false)[0]; if (!sh) return null; const g = (data.groups || []).filter(x => x.id === sh.gid)[0]; return g ? { data: data, g: g } : null; }
function share_(p) {
  const x = shareOf_(p); if (!x) return { error: 'link' }; const g = x.g;
  return { ok: true, teacher: (x.data.trainer || {}).nom || '', group: { code: g.code, filiere: g.filiere, module: g.module, niveau: g.niveau, color: g.color },
    courseMap: g.courseMap && g.courseMap.fileId ? g.courseMap.fileId : null,
    sessions: (g.sessions || []).map(s => ({ n: s.n, title: s.title, objective: s.objective || '', lesson: s.lessonFileId || null, summary: s.summary || null, recap: s.recap || null })) };
}
function shareFile_(p) {
  const x = shareOf_(p); if (!x) return { error: 'link' }; const g = x.g, ok = (g.sessions || []).some(s => s.lessonFileId === p.id) || (g.courseMap && g.courseMap.fileId === p.id);
  if (!ok) return { error: 'forbidden' }; const f = DriveApp.getFileById(p.id); return { name: f.getName(), content: f.getBlob().getDataAsString('UTF-8') };
}

/* ---------- v9: read-only page for the Directeur Pédagogique (French, token link) ---------- */
function dp_(p) {
  const data = read_(), sh = (data.dpShares || []).filter(x => x.token === String(p.t || '') && x.on !== false)[0]; if (!sh) return { error: 'link' };
  const now = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyy-MM-dd'), K = { CC1: 'cc1', CC2: 'cc2', EFM: 'efm' };
  const groups = (data.groups || []).filter(g => !g.archived || (g.archiveUntil && now <= g.archiveUntil)).map(g => {
    const held = (g.sessions || []).filter(x => x.doneDate), studs = (g.students || []).filter(x => !x.demo);
    const absTot = held.reduce((t, x) => t + (x.absents || []).length, 0), seats = held.reduce((t, x) => t + studs.filter(st => !st.joined || x.doneDate >= st.joined).length, 0);
    return { code: g.code, filiere: g.filiere || '', niveau: g.niveau || '', module: g.module || '', etab: etabName_(data, g), color: g.color || '#1F7A80', archived: g.archived || null,
      horaire: [g.day, g.time, g.room ? 'salle ' + g.room : ''].filter(String).join(' · '), heuresPrevues: g.hours || 0, heuresRealisees: held.reduce((t, x) => t + (+x.doneHours || +x.hours || 0), 0),
      assiduite: seats ? Math.round((seats - absTot) / seats * 100) : null,
      seances: (g.sessions || []).map(x => ({ n: x.n, titre: x.title || '', objectif: x.objectifFr || '', prevue: x.plannedDate || '', realisee: x.doneDate || '', heures: x.doneHours || x.hours || '', distance: x.mode === 'teams', absents: (x.absents || []).length })),
      evaluations: (g.assessments || []).filter(a => a.type !== 'Diagnostic').map(a => { const k = K[a.type], v = studs.map(t => ((g.marks || {})[t.id] || {})[k]).filter(x => x != null);
        return { type: a.type, format: a.format || 'Written', prevue: a.plannedDate || '', realisee: a.doneDate || '', notes: v.length, moyenne: v.length ? Math.round(v.reduce((x, y) => x + y, 0) / v.length * 100) / 100 : null, sur: a.type === 'EFM' ? 40 : 20 }; }),
      stagiaires: studs.map(t => { const m = (g.marks || {})[t.id] || {}; return { nom: t.name, cef: t.cef || '', absences: held.filter(x => (x.absents || []).indexOf(t.id) >= 0).length, cc1: m.cc1 == null ? null : m.cc1, cc2: m.cc2 == null ? null : m.cc2, efm: m.efm == null ? null : m.efm }; }) };
  });
  const tr = data.trainer || {};
  return { ok: true, formateur: tr.nom || '', matricule: tr.matricule || '', groups: groups, updated: data.updated || '' };
}

/* ---------- v10: online tests ----------
   assessments[].online = {mode, minutes, reveal: now|close|never, open, code, openedAt, closedAt, pack:{n, pts, reading, writing:{task, pts, min}, A:{items, key}, B:{…}}}
   Attempts live in ScriptProperties ("ot|gid|type|sid") while the test runs; finished ones are copied into marks (otFlush_). */
const OTP_ = () => PropertiesService.getScriptProperties();
function otKey_(gid, type, sid) { return 'ot|' + gid + '|' + type + '|' + sid; }
function otGet_(gid, type, sid) { const v = OTP_().getProperty(otKey_(gid, type, sid)); return v ? JSON.parse(v) : null; }
function otPut_(gid, type, sid, at) { OTP_().setProperty(otKey_(gid, type, sid), JSON.stringify(at)); }
function otPending_() { const all = OTP_().getProperties(); return Object.keys(all).some(k => k.indexOf('ot|') === 0 && JSON.parse(all[k]).done && !JSON.parse(all[k]).flushed); }
function otEnds_(at, a) { return at.start + ((+a.online.minutes || 60) + (at.extra || 0)) * 60000; }
function otPublic_(pack, ver) { return pack[ver].items.map(q => ({ no: q.no, k: q.k, q: q.q, o: q.o, fixed: !!q.fixed })); }
function otScore_(pack, at) {
  const P = pack[at.ver], sk = {}; let ok = 0, n = 0;
  P.items.forEach(q => { const c = P.key[q.no - 1]; if (c == null || c < 0) return; n++; const r = sk[q.k] = sk[q.k] || [0, 0]; r[1]++; if (+at.ans[q.no - 1] === c) { ok++; r[0]++; } });
  return { mcq: Math.round(ok * (pack.pts || 0.5) * 100) / 100, max: Math.round(n * (pack.pts || 0.5) * 100) / 100, right: ok, n: n, skills: sk };
}
function otFinish_(a, at) { if (at.done) return at; at.done = Date.now(); at.res = otScore_(a.online.pack, at); return at; }
function otTrainee_(b) {
  if (b.action === 'otstart') {
    const data = read_(), who = identify_(data, b); if (who.error) return who;
    const g = who.g, s = who.s, a = (g.assessments || []).filter(x => x.type === b.type)[0];
    if (!a || !a.online || !a.online.pack) return { error: 'notest' };
    let at = otGet_(g.id, a.type, s.id);
    if (!at) { if (!a.online.open) return { error: 'closed' }; if (String(b.code || '').trim() !== String(a.online.code)) return { error: 'code' };
      at = { ver: Math.random() < 0.5 ? 'A' : 'B', start: Date.now(), ans: [], text: '', leaves: 0, extra: 0 }; otPut_(g.id, a.type, s.id, at); }
    const tok = Utilities.getUuid().replace(/-/g, '').slice(0, 20); CACHE_().put('ott:' + tok, JSON.stringify({ g: g.id, t: a.type, sid: s.id }), 21600);
    CACHE_().put('otpk:' + g.id + ':' + a.type, JSON.stringify({ minutes: a.online.minutes, pack: a.online.pack, open: a.online.open }), 21600);
    if (at.done || !a.online.open && !at.done) { if (!at.done) { otFinish_(a, at); otPut_(g.id, a.type, s.id, at); } return { ok: true, tok: tok, done: true }; }
    const P = a.online.pack;
    return { ok: true, tok: tok, ver: at.ver, items: otPublic_(P, at.ver), reading: P.reading || null, writing: P.writing || null, pts: P.pts, ends: otEnds_(at, a), now: Date.now(), ans: at.ans, text: at.text || '', leaves: at.leaves || 0, away: at.away || 0 };
  }
  const tk = JSON.parse(CACHE_().get('ott:' + String(b.tok || '')) || 'null'); if (!tk) return { error: 'session' };
  let ac = JSON.parse(CACHE_().get('otpk:' + tk.g + ':' + tk.t) || 'null');
  if (!ac) { const d = read_(), g = d.groups.filter(x => x.id === tk.g)[0], a = g && g.assessments.filter(x => x.type === tk.t)[0]; if (!a) return { error: 'notest' }; ac = { minutes: a.online.minutes, pack: a.online.pack, open: a.online.open }; }
  const a = { online: { minutes: ac.minutes, pack: ac.pack } }, at = otGet_(tk.g, tk.t, tk.sid); if (!at) return { error: 'session' };
  if (at.done) return { ok: true, done: true };
  if (Array.isArray(b.ans)) at.ans = b.ans.slice(0, 200).map(x => x == null || x === '' ? null : +x);
  if (b.text != null) at.text = String(b.text).slice(0, 6000);
  if (b.leaves != null) at.leaves = Math.max(at.leaves || 0, +b.leaves || 0);
  if (b.away != null) at.away = Math.max(at.away || 0, +b.away || 0);
  at.seen = Date.now();
  const late = Date.now() > otEnds_(at, a) + 60000;
  if (b.action === 'otsubmit' || late) { otFinish_(a, at); at.secs = Math.round((at.done - at.start) / 1000); otPut_(tk.g, tk.t, tk.sid, at); return { ok: true, done: true, late: late }; }
  otPut_(tk.g, tk.t, tk.sid, at); return { ok: true, ends: otEnds_(at, a), now: Date.now() };
}
/* result for the trainee: score now; corrections only when the teacher allows (now, or after closing) */
function otResult_(p) {
  const data = read_(), who = identify_(data, p); if (who.error) return who;
  const g = who.g, s = who.s, a = (g.assessments || []).filter(x => x.type === p.type)[0]; if (!a || !a.online) return { error: 'notest' };
  const at = otGet_(g.id, a.type, s.id), m = (g.marks || {})[s.id] || {}, k = { CC1: 'cc1', CC2: 'cc2', EFM: 'efm', CC3: 'cc3' }[a.type] || a.type.toLowerCase();
  const on = m[k + 'Online'], res = at && at.res ? at.res : on ? on.res : null; if (!res) return { error: 'notdone' };
  const P = a.online.pack, ver = at ? at.ver : on.ver, ans = at ? at.ans : on.ansArr || [];
  const show = a.online.reveal === 'now' || (a.online.reveal !== 'never' && !a.online.open);
  const out = { ok: true, type: a.type, res: res, writing: P.writing ? { pts: P.writing.pts, pending: m[k + 'Writing'] == null, mark: m[k + 'Writing'], prop: m[k + 'Writing'] != null ? m[k + 'WritingProp'] || null : null } : null, reveal: show, waiting: !show && a.online.reveal !== 'never' };
  if (show) out.fix = P[ver].items.filter(q => P[ver].key[q.no - 1] >= 0 && +ans[q.no - 1] !== P[ver].key[q.no - 1]).map(q => ({ no: q.no, k: q.k, q: q.q, o: q.o, c: P[ver].key[q.no - 1], mine: ans[q.no - 1] == null ? null : +ans[q.no - 1], why: q.why || '' }));
  return out;
}
/* copy finished attempts into the marks (one hub write) */
function otFlush_(data) {
  const props = OTP_(), all = props.getProperties(); let n = 0;
  Object.keys(all).filter(x => x.indexOf('ot|') === 0).forEach(key => {
    const at = JSON.parse(all[key]); if (!at.done || at.flushed) return;
    const [, gid, type, sid] = key.split('|'), g = (data.groups || []).filter(x => x.id === gid)[0], a = g && (g.assessments || []).filter(x => x.type === type)[0]; if (!a) return;
    const k = { CC1: 'cc1', CC2: 'cc2', EFM: 'efm', CC3: 'cc3' }[type] || type.toLowerCase(), M = (g.marks = g.marks || {}), m = (M[sid] = M[sid] || {}), w = a.online.pack.writing;
    const str = (at.ans || []).map(x => x == null ? '-' : 'ABC'[x]).join('');
    m[k + 'Mcq'] = at.res.mcq; m[k + 'Scan'] = { ans: str, ver: at.ver === 'B' ? 1 : 0, at: new Date(at.done).toISOString(), online: true, doubts: [] };
    m[k + 'Online'] = { ver: at.ver, ansArr: at.ans, res: at.res, leaves: at.leaves || 0, away: at.away || 0, secs: at.secs || 0, start: new Date(at.start).toISOString(), at: new Date(at.done).toISOString() };
    if (w) { m[k + 'WritingText'] = at.text || ''; if (m[k + 'Writing'] == null) m[k + 'WPending'] = true; }
    m[k] = Math.round((at.res.mcq + (w ? (+m[k + 'Writing'] || 0) : 0)) * 100) / 100; delete m[k + 'Abs'];
    at.flushed = true; props.setProperty(key, JSON.stringify(at)); n++;
  });
  return n;
}
function otMonitor_(p) {
  const all = OTP_().getProperties(), pre = 'ot|' + p.gid + '|' + p.type + '|', rows = {};
  let flush = false;
  Object.keys(all).filter(x => x.indexOf(pre) === 0).forEach(key => { const at = JSON.parse(all[key]); if (at.done && !at.flushed) flush = true;
    rows[key.slice(pre.length)] = { ver: at.ver, answered: (at.ans || []).filter(x => x != null).length, words: String(at.text || '').trim() ? String(at.text).trim().split(/\s+/).length : 0, leaves: at.leaves || 0, away: at.away || 0, start: at.start, seen: at.seen || at.start, extra: at.extra || 0, done: at.done || null, mcq: at.res ? at.res.mcq : null, max: at.res ? at.res.max : null }; });
  if (flush) withLock_(() => { const d = read_(); if (otFlush_(d)) write_(d); });
  return { ok: true, now: Date.now(), rows: rows };
}
function otTeacher_(b) {
  return withLock_(() => {
    const data = read_(), g = data.groups.filter(x => x.id === b.gid)[0], a = g && g.assessments.filter(x => x.type === b.type)[0]; if (!a || !a.online) return { error: 'notest' };
    if (b.action === 'otextra') { const at = otGet_(g.id, a.type, b.sid); if (!at || at.done) return { error: 'notstarted' }; at.extra = (at.extra || 0) + (+b.min || 5); otPut_(g.id, a.type, b.sid, at); return { ok: true }; }
    if (b.action === 'otreset') { OTP_().deleteProperty(otKey_(g.id, a.type, b.sid)); return { ok: true }; }
    if (b.action === 'otreopen') { const at = otGet_(g.id, a.type, b.sid); if (!at) return { error: 'notstarted' }; delete at.done; delete at.res; delete at.flushed; at.extra = (at.extra || 0) + 5; otPut_(g.id, a.type, b.sid, at); return { ok: true }; }
    const props = OTP_(), all = props.getProperties(), pre = 'ot|' + g.id + '|' + a.type + '|';
    Object.keys(all).filter(x => x.indexOf(pre) === 0).forEach(key => { const at = JSON.parse(all[key]); if (!at.done) { otFinish_(a, at); at.secs = Math.round((at.done - at.start) / 1000); props.setProperty(key, JSON.stringify(at)); } });
    otFlush_(data); a.online.open = false; a.online.closedAt = new Date().toISOString(); if (!a.doneDate) a.doneDate = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyy-MM-dd');
    log_(data, 'app', [{ type: 'otclose', group: g.id, assessment: a.type }]); write_(data); CACHE_().remove('otpk:' + g.id + ':' + a.type);
    return { ok: true, data: data };
  });
}

/* ---------- v12: listening audio with Gemini text-to-speech ----------
   sessions[].listening = {title, speakers:[{name, voice, style}] (max 2), lines:[[name, text]], direction, audioFileId, audioAt, audioError}
   The free key (Settings › Listening voices) is kept in Script Properties GEMINI_KEY. Free tier ≈ 10 requests a day, so at most 4 per day here. */
const TTS_MODELS_ = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts'];
function ttsCount_(add) { const P = PropertiesService.getScriptProperties(), d = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd'); let c = JSON.parse(P.getProperty('TTS_COUNT') || '{}'); if (c.d !== d) c = { d: d, n: 0 }; if (add) { c.n++; P.setProperty('TTS_COUNT', JSON.stringify(c)); } return c.n; }
function ttsPending_() {
  if (!PropertiesService.getScriptProperties().getProperty('GEMINI_KEY') || ttsCount_() >= 4) return;
  const data = read_(); let job = null;
  (data.groups || []).filter(g => !g.archived).forEach(g => (g.sessions || []).forEach(x => { const L = x.listening; if (!job && L && (L.lines || []).length && !L.audioFileId && !(L.audioError && L.tries >= 3)) job = [g.id, x.n]; }));
  if (job) withLock_(() => ttsMake_(job[0], job[1], false));
}
function wav_(pcm, rate) {
  const n = pcm.length, h = [], s4 = v => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255], s2 = v => [v & 255, (v >> 8) & 255], str = t => t.split('').map(c => c.charCodeAt(0));
  [].push.apply(h, str('RIFF')); [].push.apply(h, s4(36 + n)); [].push.apply(h, str('WAVEfmt ')); [].push.apply(h, s4(16)); [].push.apply(h, s2(1)); [].push.apply(h, s2(1));
  [].push.apply(h, s4(rate)); [].push.apply(h, s4(rate * 2)); [].push.apply(h, s2(2)); [].push.apply(h, s2(16)); [].push.apply(h, str('data')); [].push.apply(h, s4(n));
  return h.map(b => b > 127 ? b - 256 : b).concat(pcm);
}
function ttsMake_(gid, n, manual) {
  const P = PropertiesService.getScriptProperties(), key = P.getProperty('GEMINI_KEY'); if (!key) return { error: 'nokey' };
  const data = read_(), g = (data.groups || []).filter(x => x.id === gid)[0], x = g && (g.sessions || []).filter(y => y.n === n)[0], L = x && x.listening;
  if (!L || !(L.lines || []).length) return { error: 'noscript' };
  const sp = (L.speakers || []).slice(0, 2), names = sp.map(z => z.name);
  const text = (L.direction ? L.direction + '\n' : 'Read this workplace conversation aloud, naturally, at a clear pace for English learners.\n') + sp.map(z => z.style ? z.name + ': ' + z.style : '').filter(String).join('\n') + '\n\n' + L.lines.map(l => (names.length > 1 ? l[0] + ': ' : '') + l[1]).join('\n');
  const speech = names.length > 1 ? { multiSpeakerVoiceConfig: { speakerVoiceConfigs: sp.map((z, i) => ({ speaker: z.name, voiceConfig: { prebuiltVoiceConfig: { voiceName: z.voice || ['Kore', 'Puck'][i] } } })) } }
    : { voiceConfig: { prebuiltVoiceConfig: { voiceName: (sp[0] && sp[0].voice) || 'Kore' } } };
  const models = [P.getProperty('TTS_MODEL')].concat(TTS_MODELS_).filter((m, i, a) => m && a.indexOf(m) === i);
  let res = null, err = '';
  for (const m of models) {
    ttsCount_(true);
    const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ contents: [{ parts: [{ text: text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: speech } }) });
    const code = r.getResponseCode(), j = JSON.parse(r.getContentText() || '{}');
    if (code === 200) { const part = (((j.candidates || [])[0] || {}).content || {}).parts; const d = part && part.filter(p => p.inlineData)[0]; if (d) { res = { m: m, b64: d.inlineData.data, mime: d.inlineData.mimeType || '' }; break; } err = 'no audio'; }
    else { err = code + ' ' + ((j.error || {}).message || '').slice(0, 160); if (code === 429) break; }
  }
  if (!res) { L.audioError = err; L.tries = (L.tries || 0) + 1; write_(data); return { error: 'tts', detail: err }; }
  P.setProperty('TTS_MODEL', res.m);
  const rate = +((res.mime.match(/rate=(\d+)/) || [])[1] || 24000), bytes = Utilities.base64Decode(res.b64);
  const f = DriveApp.getFolderById(IDS.lessons).createFile(Utilities.newBlob(wav_(bytes, rate), 'audio/wav', g.code + ' S' + n + ' - listening - ' + (L.title || 'audio') + '.wav'));
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { }
  if (L.audioFileId) try { DriveApp.getFileById(L.audioFileId).setTrashed(true); } catch (e) { }
  L.audioFileId = f.getId(); L.audioAt = new Date().toISOString(); L.secs = Math.round(bytes.length / (rate * 2)); delete L.audioError; delete L.tries;
  log_(data, manual ? 'app' : 'auto', [{ type: 'tts', group: g.id, n: n }]); write_(data);
  return { ok: true, fileId: f.getId(), secs: L.secs, data: manual ? data : undefined };
}
