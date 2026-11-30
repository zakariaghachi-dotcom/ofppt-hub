/**
 * OFPPT Hub — Drive sync script v4 (Zakaria GHACHI).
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
  picDoc: '1YDKTjY6K3OTdaEWyHY5mknXOiyqg9L3X0a7tB7mVTNU'
};
const SCRIPT_VERSION = 4;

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
  try { const c = CacheService.getScriptCache(); if (!c.get('pics')) { c.put('pics', '1', 600); picturesFromDoc_(); } } catch (e) { console.warn(e); }
  const folder = DriveApp.getFolderById(IDS.outbox), files = []; const it = folder.getFiles();
  while (it.hasNext()) files.push(it.next());
  if (!files.length) return 0;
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
  if (p.action === 'trainee') return out_(trainee_(String(p.code || '').trim().toUpperCase()));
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
  return out_({ error: 'unknown action' });
}

function doPost(e) {
  const body = JSON.parse(e.postData.contents || '{}');
  if (body.key !== KEY) return out_({ error: 'unauthorized' });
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
function trainee_(code) {
  if (!/^[A-Z0-9]{6,10}$/.test(code)) return { error: 'code' };
  const cache = CacheService.getScriptCache(), bad = 'bad-' + code;
  if (cache.get(bad)) return { error: 'code' };
  const data = read_();
  for (const g of data.groups || []) for (const s of g.students || []) {
    if (!s.code || String(s.code).toUpperCase() !== code) continue;
    const m = (g.marks || {})[s.id] || {}, held = (g.sessions || []).filter(x => x.doneDate);
    const sessions = (g.sessions || []).map(x => ({ n: x.n, title: x.title, objective: x.objective || '', date: x.doneDate || x.plannedDate || '', done: !!x.doneDate,
      absent: (x.absents || []).indexOf(s.id) >= 0, late: (x.lates || []).indexOf(s.id) >= 0,
      recap: x.doneDate || x.recapOpen ? (x.recap || null) : null,
      practice: x.doneDate ? (x.bank || []).filter(b => b.k !== 'reading').map(b => ({ q: b.q, o: b.o, c: b.c, k: b.k, why: b.why || '' })) : [] }));
    const tests = (g.assessments || []).filter(a => a.type !== 'Diagnostic').map(a => {
      const k = { CC1: 'cc1', CC2: 'cc2', EFM: 'efm' }[a.type], tn = m[k + 'Topic'], topic = tn ? (a.topics || []).filter(t => t.n === tn)[0] : null;
      return { type: a.type, date: a.doneDate || a.plannedDate || '', covers: a.covers || '', format: a.format || 'Written', talkMin: a.talkMin || null,
        topic: topic ? { n: topic.n, t: topic.t, q: topic.q } : null,
        mark: a.published ? (m[k] == null ? null : m[k]) : null, max: a.type === 'EFM' ? 40 : 20, feedback: a.published ? (m[k + 'Feedback'] || '') : '', rubric: a.published ? (m[k + 'Rubric'] || null) : null, published: !!a.published };
    });
    return { ok: true, trainee: { name: s.name, prenom: s.prenom || '', id: s.id }, group: { code: g.code, filiere: g.filiere, module: g.module, room: g.room || '', time: g.time || '', color: g.color || '#1F7A80', etab: etabName_(data, g) },
      teacher: (data.trainer || {}).nom || '', sessions: sessions, tests: tests, absences: held.filter(x => (x.absents || []).indexOf(s.id) >= 0).length, held: held.length,
      badges: ((g.badges || {})[s.id] || []).map(b => b.b), participation: (g.participation || {})[s.id] || 0, updated: data.updated || '' };
  }
  cache.put(bad, '1', 60);
  return { error: 'code' };
}
function etabName_(data, g) { const e = (data.etabs || []).filter(x => x.id === g.etab)[0]; return e ? e.name : 'ISTA Aït Melloul'; }
