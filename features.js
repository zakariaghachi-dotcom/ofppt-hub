/* OFPPT Hub v2.6 — trainee page codes, revision quiz, spoken report, exams from the question bank,
   absence alerts, DP reports (French), establishments. */
'use strict';
const STUDENT_PAGE = 'https://zakariaghachi-dotcom.github.io/ofppt-hub/student.html';

/* ---------- establishments (Aït Melloul now, Guelmim next) ---------- */
const DEFAULT_ETAB = { id: 'ista-am', name: 'ISTA Aït Melloul', city: 'Aït Melloul', dr: 'Direction Régionale Souss Massa' };
const etabs = () => (DATA.etabs && DATA.etabs.length) ? DATA.etabs : [DEFAULT_ETAB];
const etabOf = g => etabs().find(e => e.id === g.etab) || etabs()[0];
let etabFilter = ls.get('hub.etab', '');
const visibleGroups = () => DATA.groups.filter(g => !etabFilter || etabOf(g).id === etabFilter);
function etabBar() { if (etabs().length < 2) return ''; return `<div class="seg chipsbar">${[['', 'All']].concat(etabs().map(e => [e.id, e.name])).map(([k, l]) => `<button class="${etabFilter === k ? 'on' : ''}" data-act="etabf" data-v="${esc(k)}">${esc(l)}</button>`).join('')}</div>`; }
function etabCard() {
  return card('Establishments', `${etabs().map(e => `<div class="row"><span class="n">${ic('building')}</span><span class="t"><b>${esc(e.name)}</b><span class="muted">${esc(e.city || '')}${e.dr ? ' · ' + esc(e.dr) : ''} · ${DATA.groups.filter(g => etabOf(g).id === e.id).length} group(s)</span></span></div>`).join('')}
    <form id="etabForm" class="sgrid"><div><label>New establishment</label><input name="name" placeholder="ISTA Guelmim"></div><div><label>City</label><input name="city" placeholder="Guelmim"></div><div><label>Direction régionale</label><input name="dr" placeholder="Direction Régionale Guelmim-Oued Noun"></div></form>
    <div class="actions"><button class="primary" form="etabForm" type="submit">${ic('plus')} Add</button><button data-act="ask" data-t="New timetable: here is the photo — create the groups, sessions and calendar">${ic('camera')} Send a new timetable to Claude</button></div>
    <p class="sub">Send a photo of a new timetable (+ button or the button above): Claude creates the groups, their sessions and the Google Calendar entries.</p>`);
}

/* ---------- trainee page: codes, links, slips ---------- */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode() { const a = new Uint32Array(7); crypto.getRandomValues(a); return Array.from(a, x => CODE_CHARS[x % CODE_CHARS.length]).join(''); }
const groupLink = () => `${STUDENT_PAGE}#a=${encodeURIComponent(ls.get(LS.api) || '')}`;
const personalLink = s => `${groupLink()}&c=${s.code}`;
function traineePageCard(g) {
  const studs = roster(g), withCode = studs.filter(s => s.code).length;
  return card(`${ic('world')} Trainee page`, `<p class="sub">Each trainee opens a page on their phone with their personal code: lesson words, grammar and homework, practice quizzes, their oral topic, absences and the marks you publish. They see only their own data.</p>
    <div class="actions">${withCode < studs.length ? `<button class="primary" data-act="mkcodes" data-g="${esc(g.id)}">${ic('sparkles')} Create codes (${studs.length - withCode})</button>` : ''}
    ${withCode ? `<a class="btn" href="#/slips/${g.id}">${ic('printer')} Code slips</a><button data-act="glink" data-g="${esc(g.id)}">${ic('share')} Share the class link</button><a class="btn" href="#/messages/${g.id}/codes">${ic('brand-whatsapp')} Personal links</a>` : ''}</div>
    <p class="sub">${withCode}/${studs.length} trainees have a code. Needs the sync script v4 (Settings).</p>`);
}
function vSlips(g) {
  const studs = roster(g).filter(s => s.code);
  return `<div class="noprint">${back('#/group/' + g.id, g.code)}${head('Cut and give one slip per trainee', 'Code slips')}<div class="actions"><button class="primary" onclick="window.print()">${ic('printer')} Print</button></div></div>
  <div class="slips">${studs.map(s => `<div class="slip"><div class="sub">${esc(g.code)} · English · ${esc(DATA.trainer.nom || '')}</div><b>${esc(s.name)}</b><div class="code">${esc(s.code)}</div><div class="sub">Open the class link shared on WhatsApp, then type this code. Keep it private.</div></div>`).join('')}</div>`;
}

/* ---------- revision quiz (spaced repetition) ---------- */
function quizPool(g, beforeN) { return g.sessions.filter(s => s.n < beforeN && (s.bank || []).length).flatMap(s => s.bank.filter(b => b.k !== 'reading').map(b => ({ ...b, s: s.n }))); }
function pickQuiz(g, beforeN, n = 6) {
  const st = g.quiz || {}, now = Date.now(), pool = quizPool(g, beforeN);
  const w = b => { const x = st[b.id]; if (!x) return 3 + Math.random(); const wr = x.w / Math.max(1, x.n), days = (now - (x.t || 0)) / 864e5; return 0.5 + 4 * wr + Math.min(3, days / 7) + Math.random(); };
  const ranked = pool.map(b => [w(b), b]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const out = [], seen = new Set(); for (const b of ranked) { if (out.length >= n) break; const kk = b.k + b.s; if (seen.has(kk) && ranked.length > n * 2) continue; seen.add(kk); out.push(b); }
  for (const b of ranked) { if (out.length >= n) break; if (!out.includes(b)) out.push(b); }
  return out;
}
function runQuiz(g, s) {
  const list = pickQuiz(g, s.n); if (!list.length) return toast('No questions yet: they come with the lessons');
  closeTopic(); let i = 0, shown = false;
  const el = document.createElement('div'); el.id = 'tstage'; el.className = 'tstage quiz'; document.body.appendChild(el); document.body.style.overflow = 'hidden';
  const draw = () => {
    if (i >= list.length) { el.innerHTML = `<div class="tbox"><div class="tnum">Revision done</div><h2>Well done, ${esc(g.code)}!</h2><p class="tcat">The questions the class found hard will come back next time.</p><div class="actions"><button class="primary" id="qClose">${ic('player-play')} Start the lesson</button></div></div>`; el.querySelector('#qClose').onclick = closeTopic; return; }
    const q = list[i];
    el.innerHTML = `<div class="tbox"><div class="tsub">${esc(g.code)} · Revision quiz · ${i + 1}/${list.length} · from S${q.s} · ${esc(q.k)}</div><h2 class="qq">${esc(q.q)}</h2>
      <div class="qopts">${q.o.map((o, k) => `<div class="qopt ${shown && k === q.c ? 'ok' : ''} ${shown && k !== q.c ? 'dim' : ''}"><b>${'ABC'[k]}</b> ${esc(o)}</div>`).join('')}</div>
      ${shown ? `${q.why ? `<p class="tcat">${esc(q.why)}</p>` : ''}<p class="sub">How many got it right?</p><div class="actions"><button data-r="0" class="primary">Most</button><button data-r="0.5">About half</button><button data-r="1">Few</button></div>`
        : `<div class="actions"><button class="primary" id="qShow">${ic('eye')} Show the answer</button><button id="qSkip">Skip</button><button id="qClose">${ic('x')} Close</button></div>`}</div>`;
    const b = el.querySelector('#qShow'); if (b) b.onclick = () => { shown = true; draw(); };
    const sk = el.querySelector('#qSkip'); if (sk) sk.onclick = () => { i++; shown = false; draw(); };
    const c = el.querySelector('#qClose'); if (c) c.onclick = closeTopic;
    el.querySelectorAll('[data-r]').forEach(x => x.onclick = () => { const st = (g.quiz || {})[q.id] || { n: 0, w: 0 };
      queue({ type: 'merge', path: ['groups', { id: g.id }, 'quiz'], value: { [q.id]: { n: st.n + 1, w: st.w + +x.dataset.r, t: Date.now() } } }); i++; shown = false; draw(); });
  };
  draw();
}

/* ---------- spoken report (dictation) ---------- */
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9؀-ۿ ]/g, ' ');
function parseReport(g, text) {
  const abs = new Set(), late = new Set(), LATE = /\b(late|retard|en retard|متأخر|متأخرة)\b/g, ABS = /\b(absent|absente|absents|absentes|missing|not here|away|غائب|غائبة)\b/g;
  const pats = roster(g).map(s => ({ s, keys: [s.nom, s.prenom, s.name].filter(Boolean).map(norm).flatMap(k => [k.trim(), ...k.split(' ').filter(w => w.length > 3)]).filter(Boolean) }));
  for (const sent of String(text || '').split(/[.;!?\n]+/)) {
    const w = norm(sent); if (!w.trim()) continue;
    const kw = []; let m; for (const [re, k] of [[LATE, 'l'], [ABS, 'a']]) { re.lastIndex = 0; while ((m = re.exec(w))) kw.push({ i: m.index, k }); }
    if (!kw.length) continue;
    for (const { s, keys } of pats) {
      let pos = -1; for (const k of keys) { const mm = w.match(new RegExp(`\\b${k.replace(/\s+/g, '\\s+')}\\b`)); if (mm) { pos = mm.index; break; } }
      if (pos < 0) continue;
      const near = kw.slice().sort((x, y) => Math.abs(x.i - pos) - Math.abs(y.i - pos))[0];
      (near.k === 'l' ? late : abs).add(s.id);
    }
  }
  for (const id of late) abs.delete(id);
  return { absents: [...abs], lates: [...late] };
}
let recog = null;
async function startDictation(lang, onText, onEnd) {
  if (NATIVE && window.Capacitor?.Plugins?.SpeechRecognition) {
    const SR = window.Capacitor.Plugins.SpeechRecognition;
    try { const p = await SR.requestPermissions(); if (p && p.speechRecognition && p.speechRecognition !== 'granted') return toast('Microphone permission needed'); } catch { }
    let acc = ''; await SR.removeAllListeners();
    SR.addListener('partialResults', d => onText(acc + ' ' + ((d.matches || [])[0] || '')));
    SR.addListener('listeningState', d => { if (d.status === 'stopped') onEnd && onEnd(); });
    try { const r = await SR.start({ language: lang, partialResults: true, popup: false, maxResults: 1 }); if (r && r.matches) { acc += ' ' + r.matches[0]; onText(acc); } } catch (e) { toast(e.message || 'Microphone error'); }
    recog = { stop: () => SR.stop() }; return;
  }
  const W = window.SpeechRecognition || window.webkitSpeechRecognition; if (!W) return toast('Dictation needs Chrome or Edge (or the Android app)');
  const r = new W(); r.lang = lang; r.continuous = true; r.interimResults = true; let fin = '';
  r.onresult = e => { let inter = ''; for (let k = e.resultIndex; k < e.results.length; k++) { const t = e.results[k][0].transcript; if (e.results[k].isFinal) fin += t + ' '; else inter += t; } onText(fin + inter); };
  r.onerror = e => toast('Microphone: ' + e.error); r.onend = () => onEnd && onEnd(); r.start(); recog = r;
}
function dictateCard(g, s) {
  return card(`${ic('microphone')} Speak your report`, `<p class="sub">Press the mic and say what happened, e.g. “S${s.n} done. Absent: Hamza and Imane. Salma late. The game took longer, the passive needs more practice.” The app ticks the absent and late trainees and fills the report, the reflection and the French fiche.</p>
    <div class="seg">${[['en-GB', 'English'], ['fr-FR', 'Français'], ['ar-MA', 'العربية']].map(([k, l]) => `<button class="${(ls.get('hub.dlang', 'en-GB')) === k ? 'on' : ''}" data-act="dlang" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="actions"><button class="primary" id="micBtn" data-act="mic" data-g="${esc(g.id)}" data-n="${s.n}">${ic('microphone')} Start speaking</button></div>
    <textarea id="dictText" rows="4" placeholder="Your words appear here. You can also type or correct them."></textarea>
    <div id="dictParse"></div>
    <div class="actions"><button data-act="dapply" data-g="${esc(g.id)}" data-n="${s.n}">${ic('check')} Use this report</button></div>`);
}
function showParse(g) { const t = $('#dictText'); if (!t) return; const p = parseReport(g, t.value), nm = id => esc(student(g, id)?.name || id);
  $('#dictParse').innerHTML = `${p.absents.length ? `<p><b>Absent:</b> ${p.absents.map(nm).join(', ')}</p>` : ''}${p.lates.length ? `<p><b>Late:</b> ${p.lates.map(nm).join(', ')}</p>` : ''}`; return p; }
function applyReport(g, s) {
  const text = ($('#dictText') || {}).value || ''; if (!text.trim()) return toast('Say or type the report first');
  const p = parseReport(g, text), clean = text.trim();
  if (!s.doneDate) {
    queue({ type: 'sessionDone', group: g.id, n: s.n, date: s.plannedDate && s.plannedDate <= today() ? s.plannedDate : today(), hours: s.hours, absents: p.absents, content: clean });
    if (p.lates.length) setStudentList(g, s, 'lates', p.lates);
  } else { queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }], value: { contentDone: clean } }); }
  queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, 'reflection'], value: { note: clean, spoken: true, at: new Date().toISOString() } });
  queueInbox({ kind: 'note', text: `Spoken report ${g.code} S${s.n}: ${clean}`, group: g.id, session: s.n });
  toast(`Report saved · ${p.absents.length} absent · ${p.lates.length} late`);
}

/* ---------- exams from the question bank ---------- */
const CC_PLAN = [['reading', 10], ['vocab', 15], ['grammar', 15], ['functions', 10]];
const SKILL = { reading: 'Reading', vocab: 'Vocabulary', grammar: 'Grammar', functions: 'Functions' };
function coveredSessions(g, a) { const m = String(a.covers || '').match(/S(\d+)\D+S?(\d+)/); const lo = m ? +m[1] : 1, hi = m ? +m[2] : (a.afterSession || 8); return g.sessions.filter(s => s.n >= lo && s.n <= hi); }
function coverage(g, a) { const out = {}; for (const s of coveredSessions(g, a)) { out[s.n] = {}; for (const b of (s.bank || [])) out[s.n][b.k] = (out[s.n][b.k] || 0) + 1; } return out; }
function seeded(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; }
function sh(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function buildPaper(g, a) {
  const seed = (a.paper && a.paper.seed) || Date.now() % 1e9, r = seeded(seed), ses = coveredSessions(g, a), sections = [];
  for (const [k, n] of CC_PLAN) {
    if (k === 'reading') { const rd = a.reading; sections.push({ k, text: rd ? rd.text : '', title: rd ? rd.title : '', items: rd ? rd.items.slice(0, n) : [], need: n }); continue; }
    const per = ses.map(s => sh((s.bank || []).filter(b => b.k === k), r)); const items = [];
    for (let round = 0; items.length < n && per.some(p => p.length); round++) for (const p of per) { if (items.length < n && p.length) items.push(p.shift()); }
    sections.push({ k, items, need: n });
  }
  return { seed, sections };
}
function versionOf(paper, v, a) {
  const r = seeded(paper.seed + (v === 'B' ? 7919 : 0)); let no = 0; const key = [];
  const secs = paper.sections.map(sec0 => { const sec = sec0.k === 'reading' && a && a.reading ? { ...sec0, text: a.reading.text, title: a.reading.title, items: a.reading.items.slice(0, sec0.need) } : sec0; const items = (v === 'B' ? sh(sec.items, r) : sec.items).map(q => { const order = v === 'B' ? sh([0, 1, 2], r) : [0, 1, 2]; const o = order.map(i => q.o[i]), c = order.indexOf(q.c); no++; key.push('ABC'[c]); return { no, q: q.q, o, c }; }); return { ...sec, items }; });
  return { secs, key };
}
function examHtml(g, a, v, teacher) {
  const p = a.paper; if (!p) return '';
  const { secs, key } = versionOf(p, v, a), e = etabOf(g);
  return `<div class="exam"><div class="exhead"><div><b>Office de la Formation Professionnelle et de la Promotion du Travail</b><br>${esc(e.dr || 'Direction Régionale')} · ${esc(e.name)}</div><div class="exbadge">${esc(a.type)} · Version ${v}${teacher ? ' · KEY' : ''}</div></div>
    <table class="exinfo"><tr><td>Filière / Groupe : <b>${esc(g.filiere)} · ${esc(g.code)}</b></td><td>Module : <b>${esc(g.module)}</b></td></tr><tr><td>Date : ${esc(fmtFr(a.plannedDate) || '')}</td><td>Durée : 60 min · Barème : /20 · 50 questions (0,4 pt)</td></tr><tr><td>Nom et prénom : ______________________</td><td>CEF : ______________ · Answer on the ZipGrade sheet</td></tr></table>
    ${secs.map(sec => `<h3>${SKILL[sec.k]} <span class="muted">(${sec.need} questions)</span></h3>${sec.k === 'reading' && sec.text ? `<div class="extext"><b>${esc(sec.title)}</b><p>${esc(sec.text).replace(/\n\n/g, '</p><p>')}</p></div>` : ''}
      ${sec.items.length < sec.need ? `<p class="warnbox">${sec.need - sec.items.length} question(s) missing in the bank for this part${sec.k === 'reading' ? ' (Claude writes a new reading text with 10 questions)' : ''}.</p>` : ''}
      <ol start="${sec.items[0] ? sec.items[0].no : 1}" class="exq">${sec.items.map(q => `<li>${esc(q.q)}<div class="exo">${q.o.map((o, i) => `<span class="${teacher && i === q.c ? 'right' : ''}">${'ABC'[i]}. ${esc(o)}</span>`).join('')}</div></li>`).join('')}</ol>`).join('')}
    ${teacher ? `<h3>Answer key · Version ${v}</h3><div class="exkey">${key.map((k, i) => `<span>${i + 1} ${k}</span>`).join('')}</div>` : ''}
    <div class="exfoot">${esc(g.code)} · ${esc(a.type)} · Version ${v} · ${esc(DATA.trainer.nom || '')}</div></div>`;
}
function zipKey(g, a, v) { const { key } = versionOf(a.paper, v, a); return key.map((k, i) => `${i + 1},${k}`).join('\n'); }
function bankCard(g, a) {
  const cov = coverage(g, a), ses = Object.keys(cov), tot = k => ses.reduce((x, n) => x + (cov[n][k] || 0), 0);
  return card(`${ic('clipboard-check')} Question bank · ${esc(a.covers || '')}`, `<div class="tbl"><table><tr><th>Session</th>${CC_PLAN.map(([k]) => `<th>${SKILL[k]}</th>`).join('')}</tr>
    ${ses.map(n => `<tr><td>S${n}</td>${CC_PLAN.map(([k]) => `<td>${k === 'reading' ? '—' : cov[n][k] || 0}</td>`).join('')}</tr>`).join('')}
    <tr><td><b>Needed</b></td>${CC_PLAN.map(([k, n]) => `<td><b>${k === 'reading' ? (a.reading ? '✓ text' : 'new text') : tot(k) + '/' + n}</b></td>`).join('')}</tr></table></div>
    <p class="sub">Questions come from the lessons you taught (vocabulary, grammar, useful phrases). The reading part needs a new text: Claude writes it.</p>
    <div class="actions"><button class="primary" data-act="mkpaper" data-g="${esc(g.id)}" data-t="${a.type}">${ic('sparkles')} ${a.paper ? 'Make a new paper' : 'Make the paper (A + B)'}</button>
    ${a.paper ? `<a class="btn" href="#/exam/${g.id}/${a.type}/A">${ic('eye')} Version A</a><a class="btn" href="#/exam/${g.id}/${a.type}/B">${ic('eye')} Version B</a><a class="btn" href="#/exam/${g.id}/${a.type}/key">${ic('check')} Keys</a>` : ''}
    ${a.reading ? '' : `<button data-act="ask" data-t="${esc(`${g.code} ${a.type}: write the reading text (B-level of the group, theme of ${a.covers}) with 10 three-option questions and put it in the app`)}" data-g="${esc(g.id)}">${ic('book')} Reading text from Claude</button>`}
    <button data-act="ask" data-t="${esc(`${g.code} ${a.type}: make the final PDFs (papers A/B, keys, ZipGrade keys, PV) from the paper in the app`)}" data-g="${esc(g.id)}">${ic('pdf')} PDFs + PV from Claude</button></div>`);
}
function vExam(g, a, v) {
  if (!a || !a.paper) return empty('Make the paper first (Tests).');
  return `<div class="noprint">${back(`#/tests/${g.id}/${a.type}`, 'Tests')}${head(`${esc(g.code)} · ${a.type}`, v === 'key' ? 'Answer keys' : 'Version ' + v, '')}<div class="actions">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print / save as PDF</button>`}${v === 'key' ? `<button data-act="zkey" data-g="${esc(g.id)}" data-t="${a.type}" data-v="A">${ic('share')} ZipGrade key A</button><button data-act="zkey" data-g="${esc(g.id)}" data-t="${a.type}" data-v="B">${ic('share')} ZipGrade key B</button>` : ''}</div></div>
  ${v === 'key' ? examHtml(g, a, 'A', true) + examHtml(g, a, 'B', true) : examHtml(g, a, v, false)}`;
}

/* ---------- absence alerts ---------- */
const ABS_LIMIT = () => ls.get('hub.abslimit', 3);
function absenceAlerts() { const out = []; for (const g of visibleGroups()) for (const s of roster(g)) { const a = absCount(g, s.id), h = (g.alerts || {})[s.id]; if (a >= ABS_LIMIT() && (!h || h.count < a)) out.push({ g, s, a }); } return out; }
function absenceCard() {
  const al = absenceAlerts(); if (!al.length) return '';
  return card(`${ic('alert-triangle')} Absence alerts`, al.map(({ g, s, a }) => `<div class="row"><span class="n">${a}</span><span class="t"><b>${esc(s.name)}</b><span class="muted">${esc(g.code)} · ${a} absences</span></span><a class="btn ib" href="#/messages/${g.id}/absence/${encodeURIComponent(s.id)}" aria-label="Prepared messages">${ic('message')}</a><button class="btn ib" data-act="abshandled" data-g="${esc(g.id)}" data-s="${esc(s.id)}" data-v="${a}" aria-label="Handled">${ic('check')}</button></div>`).join('') + `<p class="sub">From ${ABS_LIMIT()} absences: a note for the surveillant général and a message for the trainee are ready in Messages. Tick when it's handled.</p>`, '', 'alertcard');
}
function absenceTemplates(g, s) {
  const a = absCount(g, s.id), tr = DATA.trainer.nom || '', dates = g.sessions.filter(x => (x.absents || []).includes(s.id)).map(x => fmtFr(x.doneDate)).join(', ');
  return [{ id: 'absnote-' + s.id, to: 'Surveillant général', title: `Note · absences répétées · ${s.name}`, text: `Objet : Absences répétées d'un stagiaire\n\nMonsieur le Surveillant général,\n\nJ'ai l'honneur de vous informer que le stagiaire ${s.name}${s.cef ? ' (CEF ' + s.cef + ')' : ''}, du groupe ${g.code} (${g.filiere}), cumule ${a} absences au module ${g.module}, aux séances du ${dates}.\n\nJe vous prie de bien vouloir prendre les mesures prévues par le règlement intérieur et d'en informer, le cas échéant, son tuteur.\n\nVeuillez agréer, Monsieur le Surveillant général, l'expression de mes salutations distinguées.\n\n${tr}\nFormateur d'anglais — ${etabOf(g).name}` },
    { id: 'absmsg-' + s.id, to: s.name, title: `Message au stagiaire · ${s.prenom || s.name}`, text: `Bonjour ${s.prenom || s.name},\n\nTu as ${a} absences en anglais (${dates}). Au-delà, cela peut avoir des conséquences sur ta note et ta validation du module.\nLes mots, la grammaire et les devoirs de chaque séance sont sur ta page : rattrape ce que tu as manqué et viens me voir si tu as besoin d'aide.\n\nÀ la prochaine séance,\n${tr}` }];
}
function codeTemplates(g) { return roster(g).filter(s => s.code).map(s => ({ id: 'code-' + s.id, to: s.name, title: `Personal link · ${s.name}`, text: `Bonjour ${s.prenom || s.name},\n\nVoici ta page d'anglais (leçons, exercices, ton sujet d'oral, tes notes) :\n${personalLink(s)}\n\nTon code personnel : ${s.code} — garde-le pour toi.\n\n${DATA.trainer.nom || ''}` })); }

/* ---------- DP reports (French, signed) ---------- */
function weekRange(d) { const m = weekStart(d ? new Date(d + 'T12:00:00') : new Date()); return [iso(m), iso(new Date(m.getTime() + 6 * 864e5))]; }
function vReportWeek(d) {
  const [a, b] = weekRange(d), prev = iso(new Date(new Date(a + 'T12:00:00').getTime() - 7 * 864e5)), next = iso(new Date(new Date(a + 'T12:00:00').getTime() + 7 * 864e5));
  const G = visibleGroups(), rows = G.flatMap(g => g.sessions.filter(s => (s.doneDate || s.plannedDate) >= a && (s.doneDate || s.plannedDate) <= b).map(s => ({ g, s })));
  const ahead = G.flatMap(g => g.assessments.filter(x => x.type !== 'Diagnostic' && !x.doneDate && x.plannedDate && x.plannedDate > b && x.plannedDate <= iso(new Date(new Date(b + 'T12:00:00').getTime() + 21 * 864e5))).map(x => ({ g, x })));
  return `<div class="noprint">${back('#/admin', 'Admin')}${head('French · for the DP', 'Weekly report', '')}<div class="actions"><a class="btn" href="#/report/week/${prev}">${ic('chevron-left')} Previous week</a><a class="btn" href="#/report/week/${next}">Next week ${ic('chevron-right')}</a>${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print / PDF</button>`}<button data-act="ask" data-t="${esc(`Make the PDF of the weekly report for the week of ${fmtFr(a)}`)}">${ic('pdf')} PDF from Claude</button></div></div>
  <div class="doc"><section class="page">${docHead('Rapport hebdomadaire d\'activité', `Semaine du ${fmtFr(a)} au ${fmtFr(b)}`)}
    <div class="tbl"><table><tr><th>Groupe</th><th>Séance</th><th>Date</th><th>Contenu</th><th>Heures</th><th>Absents</th></tr>
    ${rows.map(({ g, s }) => `<tr><td>${esc(g.code)}</td><td>S${s.n} · ${esc(s.title)}</td><td>${esc(fmtFr(s.doneDate || s.plannedDate))}</td><td>${esc(s.objectifFr || s.objective || '')}</td><td>${s.doneDate ? (s.doneHours ?? s.hours) + ' h' : 'prévue'}</td><td>${s.doneDate ? (s.absents || []).length : '—'}</td></tr>`).join('') || '<tr><td colspan="6">Aucune séance cette semaine.</td></tr>'}</table></div>
    <h3>Avancement des modules</h3><div class="tbl"><table><tr><th>Groupe</th><th>Module</th><th>Heures réalisées</th><th>Avancement</th><th>Assiduité</th></tr>${G.map(g => { const ar = attendanceRate(g); return `<tr><td>${esc(g.code)}</td><td>${esc(g.module)}</td><td>${doneHours(g)} / ${g.hours} h</td><td>${pct(g)} %</td><td>${ar !== null ? ar + ' %' : '—'}</td></tr>`; }).join('')}</table></div>
    <h3>Évaluations à venir</h3><p>${ahead.map(({ g, x }) => `${esc(g.code)} : ${x.type}${x.format === 'Oral' ? ' (oral)' : ''} le ${esc(fmtFr(x.plannedDate))}`).join(' · ') || 'Aucune dans les trois prochaines semaines.'}</p>
    <h3>Observations</h3><p>${rows.filter(({ s }) => s.reflection && s.reflection.note).map(({ g, s }) => `${esc(g.code)} S${s.n} : ${esc(s.reflection.note)}`).join('<br>') || '—'}</p>
    <div class="fsign"><div class="sign">Visa du Directeur Pédagogique : ______________________</div>${trainerSign()}</div></section></div>`;
}
function vReportModule(g) {
  const held = g.sessions.filter(s => s.doneDate), ar = attendanceRate(g), studs = roster(g), m = g.marks || {};
  const avg = k => ccAvg(g, k), pass = (k, max) => { const v = studs.map(s => (m[s.id] || {})[k]).filter(x => x != null && x !== '').map(Number); return v.length ? `${v.filter(x => x >= max / 2).length}/${v.length}` : '—'; };
  return `<div class="noprint">${back('#/group/' + g.id, g.code)}${head('French · for the DP', 'Rapport de fin de module', '')}<div class="actions">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print / PDF</button>`}<button data-act="ask" data-t="${esc(`Make the PDF of the end-of-module report for ${g.code}`)}" data-g="${esc(g.id)}">${ic('pdf')} PDF from Claude</button></div></div>
  <div class="doc"><section class="page">${docHead('Rapport de fin de module', `${g.module} · ${g.code} · ${g.filiere}`, g)}
    <div class="kv"><div><span>Niveau</span>${esc(g.niveau)} · ${esc(g.annee)}</div><div><span>Effectif</span>${studs.length}</div><div><span>Masse horaire</span>${doneHours(g)} / ${g.hours} h</div><div><span>Période</span>${esc(fmtFr(g.startDate))} – ${esc(fmtFr(g.endDate))}</div><div><span>Assiduité moyenne</span>${ar !== null ? ar + ' %' : '—'}</div><div><span>Séances réalisées</span>${held.length} / ${g.sessions.length}</div></div>
    <h3>Contenus réalisés</h3><div class="tbl"><table><tr><th>Séance</th><th>Date</th><th>Objectif</th><th>Absents</th></tr>${g.sessions.map(s => `<tr><td>S${s.n} · ${esc(s.title)}</td><td>${s.doneDate ? esc(fmtFr(s.doneDate)) : 'non réalisée'}</td><td>${esc(s.objectifFr || s.objective || '')}</td><td>${s.doneDate ? (s.absents || []).length : '—'}</td></tr>`).join('')}</table></div>
    <h3>Résultats</h3><div class="tbl"><table><tr><th>Évaluation</th><th>Forme</th><th>Moyenne</th><th>Admis (≥ moyenne)</th></tr>${[['CC1', 'cc1', 20], ['CC2', 'cc2', 20], ['EFM', 'efm', 40]].map(([t, k, max]) => { const a = g.assessments.find(x => x.type === t) || {}; const v = avg(k); return `<tr><td>${t}</td><td>${a.format === 'Oral' ? 'Oral' : 'Écrit'}</td><td>${v !== null ? v.toFixed(2) + ' / ' + max : '—'}</td><td>${pass(k, max)}</td></tr>`; }).join('')}</table></div>
    <h3>Observations et recommandations</h3><p>${esc(g.reportNote || '') || 'Points forts : participation orale, travail en binômes et jeux pédagogiques. À renforcer : précision grammaticale et production écrite. Recommandation : poursuivre l\'anglais technique de la filière en mettant l\'accent sur la communication professionnelle.'}</p>
    <div class="fsign"><div class="sign">Visa du Directeur Pédagogique : ______________________</div>${trainerSign()}</div></section></div>`;
}
function docHead(title, sub, g) { const e = g ? etabOf(g) : etabs()[0]; return `<div class="small">ROYAUME DU MAROC · Office de la Formation Professionnelle et de la Promotion du Travail<br>${esc(e.dr || '')} · ${esc(e.name)}</div><div class="title">${esc(title)}</div><div>${esc(sub)} · Année ${esc(DATA.year || '')}</div><div class="kv"><div><span>Formateur</span>${esc(DATA.trainer.nom || '')}</div><div><span>Spécialité</span>Anglais</div></div>`; }

/* ---------- actions ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g), a = g && b.dataset.t && g.assessments.find(x => x.type === b.dataset.t);
  try {
    if (act === 'etabf') { etabFilter = b.dataset.v; ls.set('hub.etab', etabFilter); return render(); }
    if (act === 'mkcodes') { const used = new Set(DATA.groups.flatMap(x => roster(x).map(s => s.code).filter(Boolean))); for (const s of roster(g)) { if (s.code) continue; let c; do c = newCode(); while (used.has(c)); used.add(c); queue({ type: 'merge', path: ['groups', { id: g.id }, 'students', { id: s.id }], value: { code: c } }); } return toast('Codes created'); }
    if (act === 'glink') return shareText(`Page d'anglais ${g.code} : ${groupLink()}\nOuvre le lien puis tape ton code personnel.`);
    if (act === 'tpub') { queue({ type: 'set', path: aPath(g, a, 'published'), value: !a.published }); return toast(a.published ? 'Marks hidden from trainees' : 'Marks visible on the trainee page'); }
    if (act === 'quiz') { const s = g.sessions.find(x => x.n === +b.dataset.n); return runQuiz(g, s); }
    if (act === 'dlang') { ls.set('hub.dlang', b.dataset.v); return render(); }
    if (act === 'mic') { if (recog) { recog.stop(); recog = null; b.innerHTML = `${ic('microphone')} Start speaking`; return; } b.innerHTML = `${ic('microphone')} Listening… tap to stop`; b.classList.add('rec');
      const base = $('#dictText').value ? $('#dictText').value + ' ' : '';
      return startDictation(ls.get('hub.dlang', 'en-GB'), t => { $('#dictText').value = base + t.trim(); showParse(g); }, () => { recog = null; const m = $('#micBtn'); if (m) { m.innerHTML = `${ic('microphone')} Start speaking`; m.classList.remove('rec'); } }); }
    if (act === 'dapply') { const s = g.sessions.find(x => x.n === +b.dataset.n); return applyReport(g, s); }
    if (act === 'mkpaper') { if (a.paper && !confirm('Make a new paper? The current A/B versions will change.')) return; const p = buildPaper(g, { ...a, paper: null }); queue({ type: 'set', path: aPath(g, a, 'paper'), value: { seed: p.seed, made: today(), sections: p.sections.map(s => ({ k: s.k, need: s.need, items: s.k === 'reading' ? [] : s.items, text: s.text, title: s.title })) } }); return toast('Paper ready: versions A and B'); }
    if (act === 'zkey') return shareText(zipKey(g, a, b.dataset.v));
    if (act === 'abshandled') { queue({ type: 'merge', path: ['groups', { id: g.id }, 'alerts'], value: { [b.dataset.s]: { count: +b.dataset.v, at: today() } } }); return toast('Marked as handled'); }
  } catch (err) { toast(err.message); }
});
document.addEventListener('input', e => { if (e.target.id === 'dictText') { const m = location.hash.match(/^#\/(?:group\/([^/]+)\/s|class\/([^/]+))/); const g = m && groupById(m[1] || m[2]); if (g) showParse(g); } });
document.addEventListener('submit', e => {
  const f = e.target; if (f.id !== 'etabForm') return; e.preventDefault(); const F = new FormData(f), name = (F.get('name') || '').trim(); if (!name) return toast('Write the name');
  const list = etabs().slice(); list.push({ id: 'e' + Date.now().toString(36), name, city: (F.get('city') || '').trim(), dr: (F.get('dr') || '').trim() });
  queue({ type: 'set', path: ['etabs'], value: list }); toast('Establishment added');
});
