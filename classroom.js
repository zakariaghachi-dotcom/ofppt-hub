/* OFPPT Hub v3.0 — in class: lesson editing, projector mode, presenter window, read aloud, seating plan,
   class-mode stepper + 10-second attendance grid, live phone quiz (like Kahoot). */
'use strict';
const API = {
  get: async q => { const api = ls.get(LS.api), key = ls.get(LS.key); const r = await fetch(`${api}?${new URLSearchParams({ ...q, key })}`); return r.json(); },
  post: async b => { const api = ls.get(LS.api), key = ls.get(LS.key); const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...b, key }) }); return r.json(); },
};
const frameDoc = () => { try { return $('#viewerFrame').contentDocument; } catch { return null; } };
const curSession = () => { const c = window.VIEWCTX, g = c && groupById(c.g); return g ? { g, s: g.sessions.find(x => x.n === c.n) } : {}; };

/* ---------- edit a lesson in the viewer ---------- */
let EDIT = false;
function editBar(on) {
  let b = $('#editbar'); if (!on) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'editbar'; b.className = 'editbar'; document.body.appendChild(b); }
  b.innerHTML = `<span>${ic('pencil')} Editing: click a text in the lesson and type. Buttons don't work while editing.</span><button class="primary" id="edSave">${ic('check')} Save</button><button id="edCancel">Cancel</button>`;
  $('#edSave').onclick = saveLessonEdit; $('#edCancel').onclick = () => { stopEdit(); const { g, s } = curSession(); if (s) openLesson(g, s); };
}
function startEdit() { const d = frameDoc(); if (!d) return; EDIT = true; d.designMode = 'on'; editBar(true); toast('Edit mode: change any text, then Save'); }
function stopEdit() { const d = frameDoc(); if (d) d.designMode = 'off'; EDIT = false; editBar(false); }
async function saveLessonEdit() {
  const d = frameDoc(), { g, s } = curSession(); if (!d || !s) return;
  if (!navigator.onLine) return toast('Connect to the internet to save the lesson');
  d.designMode = 'off';
  const root = d.documentElement.cloneNode(true); root.removeAttribute('data-theme'); root.style.removeProperty('zoom'); if (!root.getAttribute('style')) root.removeAttribute('style');
  root.querySelectorAll('style[data-hub]').forEach(x => x.remove());
  const html = '<!DOCTYPE html>\n' + root.outerHTML, name = `${g.code} S${s.n} - ${s.title} (edited ${today()}).html`;
  $('#edSave').disabled = true; $('#edSave').textContent = 'Saving…';
  try {
    const r = await API.post({ action: 'savelesson', name, content: html, old: s.lessonFileId }); if (!r.ok) throw new Error(r.error || 'save');
    await idb.put(r.id, { name, mime: 'text/html', html, modified: new Date().toISOString(), at: Date.now() }); offlineKeys.add(r.id);
    queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }], value: { lessonFileId: r.id, lessonEdited: today() } });
    EDIT = false; editBar(false); toast('Lesson saved in Drive');
  } catch (e) { d.designMode = 'on'; $('#edSave').disabled = false; $('#edSave').textContent = 'Save'; toast(/unknown|unauthorized/.test(String(e.message)) ? 'Install the sync script v6 first (Settings)' : 'Not saved: ' + e.message); }
}
$('#viewerEdit').onclick = () => EDIT ? stopEdit() : startEdit();

/* ---------- projector mode: bigger, bolder, more contrast ---------- */
let PROJ = ls.get('hub.proj', false);
function applyProj() {
  const d = frameDoc(); $('#viewerProj').classList.toggle('on', PROJ); if (!d || !d.head) return;
  let st = d.getElementById('hub-proj'); if (!PROJ) { if (st) st.remove(); return; }
  if (!st) { st = d.createElement('style'); st.id = 'hub-proj'; st.dataset.hub = '1'; d.head.appendChild(st); }
  st.textContent = 'body{filter:contrast(1.22) saturate(1.12)}body,p,li,td,span,div{font-weight:600}h1,h2,h3{font-weight:800}';
}
$('#viewerProj').onclick = () => { PROJ = !PROJ; ls.set('hub.proj', PROJ); if (PROJ && vZoom < 1.2) setZoom(1.25); applyProj(); toast(PROJ ? 'Projector mode on' : 'Projector mode off'); };

/* ---------- read aloud (the browser's English voice) ---------- */
function speakText(t, slow) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = slow ? 0.72 : 0.95; const v = speechSynthesis.getVoices().find(x => /^en[-_]GB/i.test(x.lang)) || speechSynthesis.getVoices().find(x => /^en/i.test(x.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch { toast('No voice on this device'); } }
function slideText() {
  const d = frameDoc(); if (!d) return ''; const sel = String(d.getSelection ? d.getSelection() : '').trim(); if (sel) return sel;
  const act = [...d.querySelectorAll('section')].find(x => x.offsetParent !== null && x.getBoundingClientRect().width > 0) || d.body;
  const lines = [...act.querySelectorAll('.line,.dlg p,.dialogue p,.turn,blockquote,p')].map(x => x.innerText.trim()).filter(Boolean);
  return (lines.length ? lines.join('. ') : act.innerText).replace(/\s+/g, ' ').slice(0, 1500);
}
$('#viewerSpeak').onclick = e => {
  e.stopPropagation(); if (speechSynthesis.speaking) { speechSynthesis.cancel(); return closeTimerMenu(); }
  if ($('#ctmenu')) return closeTimerMenu();
  const m = document.createElement('div'); m.id = 'ctmenu'; m.className = 'ctmenu';
  m.innerHTML = `<p class="sub">Select a sentence or a dialogue in the slide first, or read the whole slide.</p><button class="primary wide" data-sp="1">${ic('volume')} Read aloud</button><button class="wide" data-sp="2">${ic('volume')} Read slowly</button>`;
  document.body.appendChild(m); const r = $('#viewerSpeak').getBoundingClientRect(); m.style.top = r.bottom + 6 + 'px'; m.style.left = Math.max(8, r.right - 260) + 'px';
  m.onclick = ev => { const b = ev.target.closest('[data-sp]'); if (!b) return; const t = slideText(); closeTimerMenu(); if (!t) return toast('Nothing to read on this slide'); speakText(t, b.dataset.sp === '2'); };
};

/* ---------- presenter mode: the lesson on the projector (second window), the laptop keeps the controls ---------- */
const BC = 'BroadcastChannel' in window ? new BroadcastChannel('hub-present') : null;
let PRESENT = null;
$('#viewerPresent').onclick = () => {
  const src = $('#viewerFrame').src; if (!src || src === 'about:blank') return;
  PRESENT = window.open('#/projector', 'hubprojector', 'popup,width=1280,height=720');
  if (!PRESENT) return toast('Allow pop-ups for this site, then try again');
  setTimeout(() => presentSend({ src, title: $('#viewerTitle').textContent, theme: isDark() ? 'dark' : 'light' }), 700);
  toast('Drag the new window to the projector and press F11 there');
};
function presentSend(m) { if (BC) BC.postMessage(m); }
function slideNo() { const d = deckDoc(); const n = d && d.getElementById('slideNum'); return n ? +n.textContent : null; }
// laptop → projector: slide changes, timer, picked name, theme
new MutationObserver(() => { const n = slideNo(); if (n) presentSend({ slide: n }); }).observe($('#vCount'), { childList: true, characterData: true, subtree: true });
setInterval(() => { if (!PRESENT || PRESENT.closed) return; const el = $('#ctimer'); presentSend({ timer: el ? { t: $('#ctTime').textContent, cls: el.className } : null }); const p = $('#vpick .vpname'); presentSend({ pick: p ? p.textContent : null }); }, 500);
function vProjector() {
  document.body.classList.add('projector');
  return `<div class="projwrap"><iframe id="projFrame" title="Lesson"></iframe><div id="projTimer" class="ctimer" hidden><div class="ct-time"></div></div><div id="projPick" class="vpick" hidden><div class="sub">Your turn</div><div class="vpname"></div></div><div id="projWait" class="projwait">Waiting for the lesson… open a lesson on the laptop and press the projector button.</div></div>`;
}
if (BC) BC.onmessage = e => {
  if (!location.hash.startsWith('#/projector')) return; const m = e.data, fr = $('#projFrame'); if (!fr) return;
  if (m.src) { fr.src = m.src; $('#projWait').hidden = true; document.title = m.title || 'Lesson';
    fr.onload = () => { try { const d = fr.contentDocument; d.documentElement.dataset.theme = m.theme; const f = d.querySelector('.deck-footer'); if (f) f.style.display = 'none'; } catch { } }; }
  if (m.slide) { try { const d = fr.contentDocument, num = () => +d.getElementById('slideNum').textContent; let k = 0; while (num() !== m.slide && k++ < 60) d.getElementById(num() < m.slide ? 'nextBtn' : 'prevBtn').click(); } catch { } }
  if ('timer' in m) { const t = $('#projTimer'); t.hidden = !m.timer; if (m.timer) { t.className = m.timer.cls.replace('big', '') + ' proj'; t.querySelector('.ct-time').textContent = m.timer.t; } }
  if ('pick' in m) { const p = $('#projPick'); p.hidden = !m.pick; if (m.pick) p.querySelector('.vpname').textContent = m.pick; }
};

/* ---------- viewer button states ---------- */
$('#viewerFrame').addEventListener('load', () => { applyProj(); const { s } = curSession(); $('#viewerEdit').hidden = !(s && s.lessonFileId); if (EDIT) stopEdit(); });
new MutationObserver(() => { if ($('#viewer').hidden) { if (EDIT) stopEdit(); try { speechSynthesis.cancel(); } catch { } } }).observe($('#viewer'), { attributes: true, attributeFilter: ['hidden'] });

/* ---------- seating plan ---------- */
let seatPick = null;
const seatsOf = g => g.seats || { rows: 5, cols: 6, map: {} };
function seatOf(g, sid) { const S = seatsOf(g); const k = Object.keys(S.map || {}).find(x => S.map[x] === sid); if (!k) return ''; const [r, c] = k.split('-').map(Number); return `row ${r + 1} · seat ${c + 1}`; }
function vSeats(g) {
  const S = seatsOf(g), studs = roster(g), placed = new Set(Object.values(S.map || {})), free = studs.filter(s => !placed.has(s.id));
  let grid = ''; for (let r = 0; r < S.rows; r++) for (let c = 0; c < S.cols; c++) { const k = `${r}-${c}`, st = S.map[k] && student(g, S.map[k]);
    grid += `<button class="seat ${st ? 'full' : ''} ${seatPick === k ? 'sel' : ''}" data-act="seat" data-g="${esc(g.id)}" data-k="${k}">${st ? `<b>${esc(st.prenom || st.name)}</b><span>${esc((st.nom || '').slice(0, 10))}</span>` : `<span>${r + 1}·${c + 1}</span>`}</button>`; }
  return `${back('#/group/' + g.id, g.code)}${head(`${esc(g.code)} · room ${esc(g.room || '')}`, 'Seating plan', '')}
  <div class="actions"><label class="inl">Rows <input type="number" min="1" max="10" value="${S.rows}" data-act="seatdim" data-g="${esc(g.id)}" data-v="rows"></label><label class="inl">Seats per row <input type="number" min="1" max="10" value="${S.cols}" data-act="seatdim" data-g="${esc(g.id)}" data-v="cols"></label><button data-act="seatfill" data-g="${esc(g.id)}">${ic('sparkles')} Fill A–Z</button><button data-act="seatclear" data-g="${esc(g.id)}">Clear</button><button data-act="seatpairs" data-g="${esc(g.id)}">${ic('users-group')} Pairs from neighbours</button></div>
  <p class="sub">Front of the class (board) is at the top. Tap a trainee below, then a seat. Tap a seat with a trainee to take them off.</p>
  <div class="board">Board</div><div class="seats" style="grid-template-columns:repeat(${S.cols},1fr)">${grid}</div>
  ${free.length ? card(`Not seated (${free.length})`, `<div class="chips">${free.map(s => `<button class="chip ${seatPick === 's:' + s.id ? 'on' : ''}" data-act="seatst" data-g="${esc(g.id)}" data-s="${esc(s.id)}">${esc(s.name)}</button>`).join('')}</div>`) : ''}
  <div id="seatPairs"></div>`;
}
function neighbourPairs(g) {
  const S = seatsOf(g), L = liveState(), abs = L && L.g === g.id ? L.absents : [], out = [];
  for (let r = 0; r < S.rows; r++) { const row = []; for (let c = 0; c < S.cols; c++) { const id = S.map[`${r}-${c}`]; if (id && !abs.includes(id)) row.push(id); } for (let i = 0; i < row.length; i += 2) out.push(row.slice(i, i + 2)); }
  for (let i = out.length - 1; i > 0; i--) if (out[i].length === 1) { const lone = out.splice(i, 1)[0]; out[i - 1] ? out[i - 1].push(...lone) : out.push(lone); }
  return out;
}

/* ---------- class mode: steps + 10-second attendance grid (inside Live class) ---------- */
function classSteps(g, s, L) {
  const st = [['att', 'Attendance', 'users'], ['lesson', 'Lesson', 'presentation'], ['exit', 'Exit ticket', 'list-check'], ['end', 'Report & fiche', 'clipboard-check']], cur = L.step || 'att';
  return `<div class="flow">${st.map(([k, l, i], n) => `<button class="${cur === k ? 'on' : ''} ${st.findIndex(x => x[0] === cur) > n ? 'past' : ''}" data-act="cstep" data-v="${k}"><em>${n + 1}</em>${ic(i)} ${l}</button>`).join('')}</div>`;
}
function attGrid(g, s, L) {
  const studs = seatOrder(g);
  return `<div class="attgrid">${studs.map(x => { const ab = L.absents.includes(x.id), la = L.lates.includes(x.id); return `<button class="atile ${ab ? 'a' : la ? 'l' : 'p'}" data-act="attc" data-id="${esc(x.id)}"><b>${esc(x.prenom || x.name)}</b><span>${esc((x.nom || '').slice(0, 12))}</span><em>${ab ? 'Absent' : la ? 'Late' : 'Present'}</em></button>`; }).join('')}</div>
  <p class="sub">Everyone starts present: tap once = absent, twice = late, three times = present again.</p>
  <div class="actions"><button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`Attendance sheet for ${g.code} S${s.n} (photo attached): mark the absent and late trainees`)}">${ic('camera')} Photo of the paper list instead</button></div>`;
}
function seatOrder(g) { const S = g.seats, studs = roster(g); if (!S || !S.map) return studs; const order = []; for (let r = 0; r < S.rows; r++) for (let c = 0; c < S.cols; c++) { const id = S.map[`${r}-${c}`]; const st = id && student(g, id); if (st) order.push(st); } return order.concat(studs.filter(s => !order.includes(s))); }

/* ---------- live phone quiz (like Kahoot), through the Apps Script cache ---------- */
let LQ = null, lqTimer = null;
function lqPool(g, n) { const ss = g.sessions.filter(s => s.n <= n && (s.bank || []).length), pool = []; for (const s of ss.slice(-3)) for (const b of s.bank) if (b.k !== 'reading') pool.push({ ...b, s: s.n }); return mixed(pool).slice(0, 10); }
function vLiveQuiz(g, n) {
  if (!LQ || LQ.g !== g.id) LQ = { g: g.id, n, id: 'L' + Date.now().toString(36), qs: lqPool(g, n), i: -1, open: false, ans: {}, pts: {}, total: {}, sec: 20 };
  const q = LQ.qs[LQ.i], answered = Object.keys(LQ.ans).length, studs = roster(g), counts = q ? [0, 1, 2].map(k => Object.values(LQ.ans).filter(a => a === k).length) : [];
  const top = Object.entries(LQ.total).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `${back('#/class/' + g.id + '/' + n, 'Live class')}${head(`${esc(g.code)} · trainees answer on their phones (their page › Join the live quiz)`, 'Live quiz', `<span class="pill">${LQ.i + 1}/${LQ.qs.length}</span>`)}
  ${!LQ.qs.length ? empty('No questions yet for these sessions.') : LQ.i < 0 ? card('Ready', `<p>Ask the trainees to open their English page and tap <b>⚡ Join the live quiz</b>. ${LQ.qs.length} questions from the last sessions, ${LQ.sec} seconds each.</p><div class="actions"><button class="primary" data-act="lqnext">${ic('player-play')} Start</button><label class="inl">Seconds <input type="number" min="5" max="90" value="${LQ.sec}" data-act="lqsec"></label></div>`)
    : LQ.i >= LQ.qs.length ? card('Final ranking', `${top.map(([sid, p], i) => `<div class="lqrank"><em>${i + 1}</em><b>${esc(student(g, sid)?.name || sid)}</b><span>${p}</span></div>`).join('') || empty('No answer.')}<div class="actions"><button class="primary" data-act="lqend">${ic('check')} Finish</button></div>`)
    : `<div class="lqbox"><div class="lqq">${esc(q.q)}</div><div class="lqopts">${q.o.map((o, k) => `<div class="lqo ${!LQ.open && k === q.c ? 'ok' : ''}"><b>${'ABC'[k]}</b> ${esc(o)}${!LQ.open ? `<span>${counts[k]}</span>` : ''}</div>`).join('')}</div>
      <div class="lqbar"><span id="lqLeft">${LQ.open ? '' : 'Closed'}</span><span>${answered}/${studs.length} answered</span></div>
      <div class="actions center">${LQ.open ? `<button class="primary" data-act="lqclose">Show the answer</button>` : `<button class="primary" data-act="lqnext">${LQ.i + 1 < LQ.qs.length ? 'Next question' : 'Final ranking'} ${ic('chevron-right')}</button>`}</div>
      ${!LQ.open && top.length ? `<div class="lqtop">${top.map(([sid, p], i) => `<span><em>${i + 1}</em>${esc(student(g, sid)?.prenom || '')} · ${p}</span>`).join('')}</div>` : ''}</div>`}`;
}
async function lqPush(g) {
  const q = LQ.qs[LQ.i];
  const state = LQ.i < 0 ? { id: LQ.id, i: -1, msg: 'Get ready!' } : LQ.i >= LQ.qs.length ? { id: LQ.id, i: LQ.i, msg: 'Finished — well done!' } : { id: LQ.id, i: LQ.i, n: LQ.qs.length, q: { q: q.q, o: q.o }, open: LQ.open, t: LQ.t, sec: LQ.sec };
  try { const r = await API.post({ action: 'live', g: g.id, state, correct: q ? q.c : null, roster: roster(g).map(s => s.id), scores: LQ.open ? null : LQ.total }); if (r.error) toast(r.error === 'unauthorized' ? 'Wrong key' : 'Install the sync script v6 (Settings)'); } catch { toast('No connection'); }
}
async function lqPoll(g) {
  clearTimeout(lqTimer); if (!LQ || !LQ.open || !location.hash.startsWith('#/livequiz/')) return;
  try { const r = await API.get({ action: 'liveres', g: g.id, id: LQ.id, i: LQ.i }); if (r.ok) { LQ.ans = r.ans; LQ.pts = r.pts; } } catch { }
  const left = Math.ceil((LQ.t + LQ.sec * 1000 - Date.now()) / 1000);
  if (left <= 0 || Object.keys(LQ.ans).length >= roster(g).length) return lqClose(g);
  render(); const el = $('#lqLeft'); if (el) el.textContent = left + ' s';
  lqTimer = setTimeout(() => lqPoll(g), 1500);
}
function lqClose(g) { LQ.open = false; const q = LQ.qs[LQ.i]; for (const [sid, a] of Object.entries(LQ.ans)) if (a === q.c) LQ.total[sid] = (LQ.total[sid] || 0) + (LQ.pts[sid] || 500); lqPush(g); render(); }

/* ---------- actions ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, g = b.dataset.g ? groupById(b.dataset.g) : null;
  if (act === 'seatst') { seatPick = seatPick === 's:' + b.dataset.s ? null : 's:' + b.dataset.s; return render(); }
  if (act === 'seat' && g) { const S = JSON.parse(JSON.stringify(seatsOf(g))), k = b.dataset.k; S.map = S.map || {};
    if (seatPick && seatPick.startsWith('s:')) { S.map[k] = seatPick.slice(2); seatPick = null; } else if (S.map[k]) { if (seatPick && !seatPick.startsWith('s:')) { const o = S.map[seatPick]; S.map[seatPick] = S.map[k]; S.map[k] = o; seatPick = null; } else seatPick = k; } else if (seatPick) { S.map[k] = S.map[seatPick]; delete S.map[seatPick]; seatPick = null; } else return;
    Object.keys(S.map).forEach(x => { if (!S.map[x]) delete S.map[x]; }); queue({ type: 'set', path: ['groups', { id: g.id }, 'seats'], value: S }); return; }
  if (act === 'seatfill' && g) { const S = seatsOf(g), map = {}; roster(g).forEach((s, i) => { const r = Math.floor(i / S.cols); if (r < S.rows) map[`${r}-${i % S.cols}`] = s.id; }); queue({ type: 'set', path: ['groups', { id: g.id }, 'seats'], value: { ...S, map } }); return; }
  if (act === 'seatclear' && g) { if (!confirm('Clear the seating plan?')) return; queue({ type: 'set', path: ['groups', { id: g.id }, 'seats'], value: { ...seatsOf(g), map: {} } }); return; }
  if (act === 'seatpairs' && g) { const p = neighbourPairs(g); $('#seatPairs').innerHTML = card('Pairs from neighbours', `<div class="pairs">${p.map((x, i) => `<span><em>${i + 1}</em>${x.map(id => esc(student(g, id)?.prenom || '')).join(' · ')}</span>`).join('')}</div>`); return; }
  if (act === 'cstep' || act === 'attc') { const L = liveState(); if (!L) return;
    if (act === 'cstep') { L.step = b.dataset.v; ls.set(LS.live, L); const m = location.hash.match(/^#\/class\/([^/]+)\/(\d+)/), G = groupById(m[1]), S = G.sessions.find(x => x.n === +m[2]);
      if (L.step === 'lesson') openLesson(G, S); if (L.step === 'exit') runExit(G, S); render(); return; }
    const id = b.dataset.id, ab = L.absents.includes(id), la = L.lates.includes(id); L.absents = L.absents.filter(x => x !== id); L.lates = L.lates.filter(x => x !== id);
    if (!ab && !la) L.absents.push(id); else if (ab) L.lates.push(id); ls.set(LS.live, L); const y = scrollY; render(); scrollTo(0, y); return; }
  if (act === 'lqnext') { const G = groupById(LQ.g); LQ.i++; LQ.ans = {}; LQ.pts = {}; if (LQ.i < LQ.qs.length) { LQ.open = true; LQ.t = Date.now(); lqPush(G); render(); lqPoll(G); } else { LQ.open = false; lqPush(G); render(); } return; }
  if (act === 'lqclose') return lqClose(groupById(LQ.g));
  if (act === 'lqend') { const G = groupById(LQ.g); API.post({ action: 'live', g: G.id, state: null }).catch(() => { }); const back_ = `#/class/${G.id}/${LQ.n}`; LQ = null; location.hash = back_; return; }
});
document.addEventListener('change', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const g = b.dataset.g ? groupById(b.dataset.g) : null;
  if (b.dataset.act === 'seatdim' && g) { const S = seatsOf(g), v = Math.max(1, Math.min(10, +b.value || 1)); queue({ type: 'set', path: ['groups', { id: g.id }, 'seats'], value: { ...S, [b.dataset.v]: v } }); }
  if (b.dataset.act === 'lqsec' && LQ) LQ.sec = Math.max(5, Math.min(90, +b.value || 20));
});
