/* OFPPT Hub v2.7 — written tests without ZipGrade: paper from the question bank (varied types, A/B),
   answer sheets (personal + spare), camera scanner, marks + analysis, corrected sheets. */
'use strict';
const SKILLS = ['reading', 'vocab', 'grammar', 'functions'];
const TFDS = ['True', 'False', 'Doesn’t say'];

/* ---------- paper ---------- */
function coveredSessions(g, a) { const m = String(a.covers || '').match(/S(\d+)\D+S?(\d+)/); const lo = m ? +m[1] : 1, hi = m ? +m[2] : (a.afterSession || 8); return g.sessions.filter(s => s.n >= lo && s.n <= hi); }
function coverage(g, a) { const out = {}; for (const s of coveredSessions(g, a)) { out[s.n] = {}; for (const b of (s.bank || [])) out[s.n][b.k] = (out[s.n][b.k] || 0) + 1; } return out; }
function seeded(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; }; }
function sh(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const subtype = b => b.t || (/^Find the mistake/.test(b.q) ? 'err' : /in English is/.test(b.q) ? 'fr' : /_____/.test(b.q) ? 'gap' : 'other');
function buildPaper(g, a, seed) {
  const plan = OMR.planOf(a), r = seeded(seed), ses = coveredSessions(g, a), sections = [];
  for (const [k, n] of plan.sections) {
    if (k === 'reading') { const rd = a.reading, items = rd ? rd.items.slice() : []; items.sort((x, y) => (y.t === 'tfds') - (x.t === 'tfds')); sections.push({ k, need: n, items: items.slice(0, n).map(it => it.t === 'tfds' ? { ...it, o: TFDS, fixed: true } : it) }); continue; }
    // varied types: round-robin over (session × type) pools
    const pools = []; for (const s of ses) { const by = {}; for (const b of sh((s.bank || []).filter(b => b.k === k), r)) (by[subtype(b)] = by[subtype(b)] || []).push(b); for (const t of Object.keys(by)) pools.push(by[t]); }
    const order = sh(pools, r), items = []; while (items.length < n && order.some(p => p.length)) for (const p of order) { if (items.length < n && p.length) items.push(p.shift()); }
    sections.push({ k, need: n, items });
  }
  return { seed, made: today(), plan, sections };
}
function versionOf(a, v) {
  // question numbers follow the PLAN (= the answer sheet): each section starts at its planned number, missing questions leave gaps
  const p = a.paper, r = seeded(p.seed + (v === 'B' ? 7919 : 0)), total = OMR.nQ(p.plan || OMR.planOf(a));
  const key = Array(total).fill(-9), labels = Array.from({ length: total }, () => ['A', 'B', 'C']), map = Array(total).fill(null); let start = 0;
  const secs = p.sections.map(sec0 => {
    const sec = sec0.k === 'reading' && a.reading ? { ...sec0, items: a.reading.items.slice().sort((x, y) => (y.t === 'tfds') - (x.t === 'tfds')).slice(0, sec0.need).map(it => it.t === 'tfds' ? { ...it, o: TFDS, fixed: true } : it) } : sec0;
    // version B: shuffle the movable questions, keep fixed ones (T/F/DS) in place
    let items = sec.items.slice();
    if (v === 'B') { const mov = sh(items.filter(q => !q.fixed), r); items = items.map(q => q.fixed ? q : mov.shift()); }
    items = items.slice(0, sec0.need).map((q, j) => { const order = v === 'B' && !q.fixed ? sh([0, 1, 2], r) : [0, 1, 2]; const o = order.map(i => q.o[i]), c = order.indexOf(q.c), no = start + j + 1; key[no - 1] = c; labels[no - 1] = q.fixed ? ['T', 'F', 'DS'] : ['A', 'B', 'C']; map[no - 1] = { id: q.id || (sec0.k + ':' + q.q), ord: order, k: sec0.k, item: q }; return { no, q: q.q, o, c, fixed: q.fixed }; });
    const first = start + 1; start += sec0.need;
    return { ...sec, items, first };
  });
  return { secs, key, labels, map };
}
const keysOf = a => ({ A: versionOf(a, 'A').key, B: versionOf(a, 'B').key });
const sheetGeom = a => OMR.geom(a.paper ? a.paper.plan : OMR.planOf(a), a.paper ? versionOf(a, 'A').labels : null);
const fmtPts = v => String(Math.round(v * 100) / 100).replace('.', ',');
function examHtml(g, a, v, teacher) {
  const p = a.paper; if (!p) return '';
  const { secs, key } = versionOf(a, v), e = etabOf(g), plan = p.plan, n = OMR.nQ(plan), max = OMR.maxOf(plan);
  return `<div class="exam"><div class="exhead"><img src="icons/ofppt.png" alt="" class="exlogo"><div><b>Office de la Formation Professionnelle et de la Promotion du Travail</b><br>${esc(e.dr || 'Direction Régionale')} · ${esc(e.name)}</div><div class="exbadge">${esc(a.type)} · Version ${v}${teacher ? ' · KEY' : ''}</div></div>
    <table class="exinfo"><tr><td>Filière / Groupe : <b>${esc(g.filiere)} · ${esc(g.code)}</b></td><td>Module : <b>${esc(g.module)}</b></td></tr><tr><td>Date : ${esc(fmtFr(a.plannedDate) || '')}</td><td>Durée : ${a.type === 'EFM' ? '2 h' : '60 min'} · Barème : /${fmtPts(max)} · ${n} questions (${fmtPts(plan.pts)} pt)${plan.writing ? ` + writing /${plan.writing}` : ''}</td></tr><tr><td>Nom et prénom : ______________________</td><td>Answer on the answer sheet (fill the circle completely)</td></tr></table>
    ${secs.map(sec => `<h3>${OMR.SKILL_NAME[sec.k]} <span class="muted">(${sec.need} questions)</span></h3>${sec.k === 'reading' && a.reading ? `<div class="extext"><b>${esc(a.reading.title)}</b><p>${esc(a.reading.text).replace(/\n\n/g, '</p><p>')}</p></div>` : ''}
      ${sec.items.length < sec.need ? `<p class="warnbox">${sec.need - sec.items.length} question(s) still missing for this part${sec.k === 'reading' ? ' (Claude writes the reading text with its questions)' : ' in the question bank'}.</p>` : ''}
      ${sec.items.some(q => q.fixed) ? '<p class="extip">True (T), False (F) or Doesn’t say (DS)?</p>' : ''}
      <ol start="${sec.items[0] ? sec.items[0].no : sec.first}" class="exq">${sec.items.map(q => `<li>${esc(q.q)}<div class="exo">${q.o.map((o, i) => `<span class="${teacher && i === q.c ? 'right' : ''}">${q.fixed ? ['T', 'F', 'DS'][i] : 'ABC'[i]}. ${esc(o)}</span>`).join('')}</div></li>`).join('')}</ol>`).join('')}
    ${plan.writing ? `<h3>Writing <span class="muted">(${plan.writing} points)</span></h3><div class="extext">${a.writingTask ? esc(a.writingTask).replace(/\n/g, '<br>') : '<i>Writing task: Claude writes it with the reading text.</i>'}</div>${gridHtml(plan.writing, 'exgrid')}<div class="exlines">${'<div></div>'.repeat(teacher ? 0 : 12)}</div>` : ''}
    ${teacher ? `<h3>Answer key · Version ${v}</h3><div class="exkey">${key.map((k, i) => k >= 0 ? `<span>${i + 1} ${'ABC'[k]}</span>` : '').join('')}</div>` : ''}
    <div class="exfoot">${esc(g.code)} · ${esc(a.type)} · Version ${v} · ${esc(DATA.trainer.nom || '')}</div></div>`;
}
function bankCard(g, a) {
  const cov = coverage(g, a), ses = Object.keys(cov), plan = a.paper ? a.paper.plan : OMR.planOf(a), tot = k => ses.reduce((x, n) => x + (cov[n][k] || 0), 0);
  const scanned = roster(g).filter(s => ((g.marks || {})[s.id] || {})[markKey(a.type) + 'Scan']).length;
  return card(`${ic('clipboard-check')} Paper, answer sheets and scanning`, `<div class="tbl"><table><tr><th>Session</th>${plan.sections.map(([k]) => `<th>${OMR.SKILL_NAME[k]}</th>`).join('')}</tr>
    ${ses.map(n => `<tr><td>S${n}</td>${plan.sections.map(([k]) => `<td>${k === 'reading' ? '—' : cov[n][k] || 0}</td>`).join('')}</tr>`).join('')}
    <tr><td><b>On the paper</b></td>${plan.sections.map(([k, n]) => `<td><b>${k === 'reading' ? (a.reading ? `✓ text · ${n}` : `new text · ${n}`) : Math.min(tot(k), n) + '/' + n}</b></td>`).join('')}</tr></table></div>
    <p class="sub">${OMR.nQ(plan)} questions × ${fmtPts(plan.pts)} pt${plan.writing ? ` + writing ${plan.writing}` : ''} = /${fmtPts(OMR.maxOf(plan))} · 3 choices · varied types (gap fill, odd one out, find the mistake, same meaning, situations, dialogues${a.reading && a.reading.items.some(i => i.t === 'tfds') ? ', True / False / Doesn’t say' : ''}).</p>
    <div class="actions"><button class="primary" data-act="mkpaper" data-g="${esc(g.id)}" data-t="${a.type}">${ic('sparkles')} ${a.paper ? 'Make a new paper' : 'Make the paper (A + B)'}</button>
    ${a.paper ? `<a class="btn" href="#/exam/${g.id}/${a.type}/A">${ic('eye')} Version A</a><a class="btn" href="#/exam/${g.id}/${a.type}/B">${ic('eye')} Version B</a><a class="btn" href="#/exam/${g.id}/${a.type}/key">${ic('check')} Keys</a>` : ''}
    ${a.reading ? '' : `<button data-act="ask" data-t="${esc(`${g.code} ${a.type}: write the reading text (level of the group, theme of ${a.covers}) with ${plan.sections.find(s => s[0] === 'reading')[1]} three-option questions, the first ones True / False / Doesn't say${plan.writing ? `, and the writing task (${plan.writing} points)` : ''}, and put them in the app`)}" data-g="${esc(g.id)}">${ic('book')} Reading text${plan.writing ? ' + writing task' : ''} from Claude</button>`}</div>
    <div class="actions"><a class="btn ${a.paper ? 'primary' : ''}" href="#/sheets/${g.id}/${a.type}">${ic('printer')} Answer sheets</a><a class="btn ${a.paper ? 'primary' : ''}" href="#/scan/${g.id}/${a.type}">${ic('camera')} Scan the sheets</a>${scanned ? `<a class="btn" href="#/corrected/${g.id}/${a.type}">${ic('file-text')} Corrected sheets (${scanned})</a>` : ''}
    <button data-act="ask" data-t="${esc(`${g.code} ${a.type}: make the final PDFs (papers A/B with the official header, keys, answer sheets, PV) from the paper in the app`)}" data-g="${esc(g.id)}">${ic('pdf')} PDFs + PV from Claude</button></div>`);
}
function sheetInfo(g, a, s) {
  const e = etabOf(g); return { etab: e.name, dr: e.dr, test: a.type, date: fmtFr(a.plannedDate) || '', name: s ? s.name : '', no: s ? roster(g).indexOf(s) + 1 : 0, group: g.code, module: `${g.module}${g.filiere ? ' · ' + g.filiere.replace(/\s*\(.*\)/, '') : ''}`.slice(0, 58), trainer: DATA.trainer.nom || '', logo: 'icons/ofppt.png', spare: !s };
}
function vSheets(g, a) {
  if (!a) return empty('Unknown test.');
  const geo = sheetGeom(a), studs = roster(g), spares = 4;
  return `<div class="noprint">${back(`#/tests/${g.id}/${a.type}`, 'Tests')}${head(`${esc(g.code)} · ${a.type} · ${studs.length} personal + ${spares} spare`, 'Answer sheets')}
    ${a.paper ? '' : `<div class="warnbox card">Make the paper first if you use True / False / Doesn’t say questions: the T · F · DS circles come from the paper.</div>`}
    <div class="actions">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print (A4, 100 %, no “fit to page”)</button>`}<button data-act="ask" data-t="${esc(`${g.code} ${a.type}: make the answer sheets PDF (personal + spare) from the app`)}" data-g="${esc(g.id)}">${ic('pdf')} PDF from Claude</button></div>
    <p class="sub">One sheet per trainee with the name already printed, plus ${spares} spare sheets (the trainee writes the name and fills the number in the class list).</p></div>
  <div class="sheets">${studs.map(s => `<div class="sheetpage">${OMR.svg(geo, sheetInfo(g, a, s))}</div>`).join('')}${Array.from({ length: spares }, () => `<div class="sheetpage">${OMR.svg(geo, sheetInfo(g, a, null))}</div>`).join('')}</div>`;
}

/* ---------- scanning ---------- */
let SCAN = null; // {g, a, geo, keys, stream, timer, last, results:[], busy}
function scanMarks(g, a, rd, override) {
  const plan = a.paper ? a.paper.plan : OMR.planOf(a), sc = OMR.score(rd, keysOf(a), plan, null, override);
  const sid = rd.num ? (roster(g)[rd.num - 1] || {}).id : null, k = markKey(a.type), old = ((g.marks || {})[sid] || {})[k + 'Writing'];
  if (plan.writing && sc.w == null && old != null) { sc.w = +old; sc.total = sc.mcq + sc.w; }
  return { ...sc, sid, plan };
}
function saveScan(g, a, rd, override) {
  const s = scanMarks(g, a, rd, override), k = markKey(a.type); if (!s.sid) return toast('Trainee number not read: choose the trainee');
  const ans = rd.qs.map((q, i) => { const v = override && override[i] !== undefined ? override[i] : q.a; return Array.isArray(v) ? 'M' : v < 0 ? '-' : 'ABC'[v]; }).join('');
  queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', s.sid], value: { [k]: Math.round(s.total * 100) / 100, [k + 'Mcq']: s.mcq, ...(s.w != null ? { [k + 'Writing']: s.w } : {}), [k + 'Scan']: { ans, ver: s.ver, at: new Date().toISOString(), doubts: rd.qs.map((q, i) => q.doubt && !(override && override[i] !== undefined) ? i + 1 : 0).filter(Boolean) } } });
  updateAnalysis(g, a); return s;
}
function updateAnalysis(g, a) {
  const k = markKey(a.type), keys = keysOf(a), plan = a.paper ? a.paper.plan : OMR.planOf(a), n = OMR.nQ(plan), right = Array(n).fill(0); let cnt = 0;
  for (const s of roster(g)) { const sc = ((g.marks || {})[s.id] || {})[k + 'Scan']; if (!sc) continue; cnt++; const key = keys[verL(sc.ver)];
    // per question of version A order: map B answers back through the paper (same question = same section position only for A); analysis uses each sheet's own order
    [...sc.ans].forEach((c, i) => { if ('ABC'.indexOf(c) === key[i]) right[i]++; }); }
  if (!cnt) return;
  const skills = {}; let q = 0; for (const [sk, m] of plan.sections) { let r = 0; for (let i = 0; i < m; i++, q++) r += right[q]; skills[OMR.SKILL_NAME[sk]] = Math.round(r / (m * cnt) * 100); }
  const kA = keys.A, hardest = right.map((r, i) => ({ q: 'Q' + (i + 1), p: Math.round(r / cnt * 100), ok: kA[i] >= 0 })).filter(x => x.ok).map(({ q, p }) => ({ q, p })).sort((x, y) => x.p - y.p).slice(0, 5);
  queue({ type: 'set', path: aPath(g, a, 'analysis'), value: { skills, hardest, n: cnt, at: today() } });
}
function vScan(g, a) {
  if (!a) return empty('Unknown test.');
  const k = markKey(a.type), done = roster(g).filter(s => ((g.marks || {})[s.id] || {})[k + 'Scan']);
  return `${back(`#/tests/${g.id}/${a.type}`, 'Tests')}${head(`${esc(g.code)} · ${a.type} · ${done.length}/${roster(g).length} scanned`, 'Scan the sheets')}
  ${a.paper ? '' : `<div class="warnbox card">No paper in the app for this test: make the paper first, the answer keys come from it.</div>`}
  <div class="scanwrap"><div class="scancam"><video id="scanVideo" playsinline muted></video><div class="scanframe"><i></i><i></i><i></i><i></i></div><div class="scanflash" id="scanFlash"></div><div class="scanstate" id="scanState">Tap Start camera</div></div>
    <div class="scanside"><div class="actions"><button class="primary" data-act="scancam" data-g="${esc(g.id)}" data-t="${a.type}">${ic('camera')} Start camera</button><label class="btn">${ic('upload')} Photos<input type="file" accept="image/*" multiple id="scanFiles" data-g="${esc(g.id)}" data-t="${a.type}" hidden></label></div>
    <p class="sub">Hold the phone above the sheet so the 4 black corner squares are visible. It reads by itself, beeps, and shows the result. The camera keeps going: show the next sheet after the mark appears. Unclear answers are shown in orange: tap the right letter, then Save.</p>
    <div id="scanResult"></div><div id="scanLog"></div><div id="scanStats">${scanStatsHtml(g, a)}</div><div id="scanMissing">${missingHtml(g, a)}</div></div></div>
  ${card('Scanned', done.length ? done.map(s => { const m = g.marks[s.id]; return `<div class="row"><span class="t"><b>${esc(s.name)}</b><span class="muted">${(m[k + 'Scan'].doubts || []).length ? m[k + 'Scan'].doubts.length + ' checked by you · ' : ''}version ${verL(m[k + 'Scan'].ver) === 'B' ? 'B' : 'A'}</span></span><span class="pill ${m[k] >= MAX[a.type] / 2 ? 'done' : 'late'}">${fmtPts(m[k])} / ${MAX[a.type]}</span><a class="btn ib" href="#/corrected/${g.id}/${a.type}/${encodeURIComponent(s.id)}" aria-label="Corrected sheet">${ic('file-text')}</a></div>`; }).join('') : empty('Nothing scanned yet.'), `<a class="link" href="#/grading/${g.id}/${a.type}">Marks and analysis ${ic('chevron-right')}</a>`)}`;
}
function showScanResult(g, a, rd, saved) {
  const host = $('#scanResult'); if (!host) return; const ov = SCAN.override = SCAN.override || {};
  const s = scanMarks(g, a, rd, ov), st = s.sid && student(g, s.sid), old = !saved && st && ((g.marks || {})[st.id] || {})[markKey(a.type) + 'Scan'], oldMark = old ? (g.marks[st.id] || {})[markKey(a.type)] : null, doubts = rd.qs.map((q, i) => q.doubt && ov[i] === undefined ? i : -1).filter(i => i >= 0);
  const labels = (sheetGeom(a).qs || []).map(q => q.b.map(b => b.l));
  host.innerHTML = `<div class="card scanres ${doubts.length || !st ? 'warn' : 'ok'}"><div class="row2"><b>${st ? esc(st.name) : 'Trainee ?'}</b><span class="pill">${fmtPts(s.total)} / ${fmtPts(OMR.maxOf(s.plan))}</span></div>
    <div class="sub">Version ${s.ver === 1 ? 'B' : 'A'}${rd.verDoubt ? ' (check)' : ''} · ${s.right}/${s.qs.filter(q => !q.nokey).length} right${s.plan.writing ? ` · writing ${s.w == null ? 'not filled' : fmtPts(s.w)}` : ''}${saved ? ' · saved ✓' : ''}</div>
    ${old ? `<div class="oldnew"><b>Already scanned${old.at ? ' on ' + esc(fmt(old.at.slice(0, 10))) : ''}</b><div class="row2"><span>Old mark</span><b>${oldMark == null ? '—' : fmtPts(+oldMark)} / ${fmtPts(OMR.maxOf(s.plan))}</b></div><div class="row2"><span>New mark</span><b>${fmtPts(s.total)} / ${fmtPts(OMR.maxOf(s.plan))}</b></div></div>` : ''}
    ${!st ? `<label>Who is it?</label><select id="scanWho">${roster(g).map((x, i) => `<option value="${i + 1}">${i + 1}. ${esc(x.name)}</option>`).join('')}</select>` : ''}
    ${doubts.map(i => `<div class="doubt"><span>Q${i + 1}</span>${labels[i].map((l, j) => `<button data-act="scanfix" data-q="${i}" data-v="${j}">${l}</button>`).join('')}<button data-act="scanfix" data-q="${i}" data-v="-1">blank</button></div>`).join('')}
    ${s.plan.writing && (rd.wDoubt || s.w == null) ? `<div class="doubt"><span>Writing</span><input id="scanW" type="number" min="0" max="${s.plan.writing}" step="0.5" value="${s.w ?? ''}" placeholder="0–${s.plan.writing}"></div>` : ''}
    <div class="actions">${saved ? '' : `<button class="primary" data-act="scansave" data-g="${esc(g.id)}" data-t="${a.type}">${ic('check')} ${old ? 'Use the new one' : 'Save'}</button>${old ? `<button data-act="scankeep">Keep the old one</button>` : ''}`}${saved ? '' : `<button data-act="scannext">Skip</button>`}</div></div>`;
}
function beepOk() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(); o.connect(c.destination); o.frequency.value = 1320; o.start(); setTimeout(() => { o.stop(); c.close(); }, 140); } catch { } if (navigator.vibrate) navigator.vibrate(60); }
function oldScan(g, a, num) { const s = num && roster(g)[num - 1]; return s ? ((g.marks || {})[s.id] || {})[markKey(a.type) + 'Scan'] : null; }
function isClean(g, a, rd) { return !!(rd.num && roster(g)[rd.num - 1] && !oldScan(g, a, rd.num) && !rd.numDoubt && !rd.verDoubt && !rd.qs.some(q => q.doubt) && !(OMR.planOf(a).writing && (rd.w == null || rd.wDoubt))); }
/* big mark on the camera picture + a line in the session list */
function scanDone(g, a, s) {
  const st = s && s.sid && student(g, s.sid); if (!st) return;
  const txt = `${fmtPts(s.total)} / ${fmtPts(OMR.maxOf(s.plan))}`, f = $('#scanFlash');
  if (f) { f.innerHTML = `<b>${txt}</b><span>${esc(st.name)}</span>`; f.classList.add('on'); clearTimeout(SCAN.flashT); SCAN.flashT = setTimeout(() => f.classList.remove('on'), 2500); }
  refreshScanSide(g, a); const log = $('#scanLog'); if (log) { if (!log.innerHTML) log.innerHTML = '<h3>This session</h3>'; log.querySelector('h3').insertAdjacentHTML('afterend', `<div class="row"><span class="t"><b>${esc(st.name)}</b><span class="muted">version ${s.ver === 1 ? 'B' : 'A'} · ${s.right} right</span></span><span class="pill ${s.total >= MAX[a.type] / 2 ? 'done' : 'late'}">${txt}</span></div>`); }
}
function resumeCamera(ms) { if (!SCAN || !SCAN.stream) return; clearTimeout(SCAN.resumeT); SCAN.resumeT = setTimeout(() => { if (!SCAN) return; SCAN.paused = false; SCAN.override = {}; const st = $('#scanState'); if (st) st.textContent = 'Next sheet…'; }, ms); }
function handleReading(g, a, rd) {
  SCAN.rd = rd; SCAN.override = {}; beepOk();
  if (isClean(g, a, rd)) { const s = saveScan(g, a, rd); showScanResult(g, a, rd, true); scanDone(g, a, s); resumeCamera(1800); }
  else { showScanResult(g, a, rd, false); const st = $('#scanState'); if (st) st.textContent = 'Check the result, then Save'; }
}
async function startCamera(g, a) {
  stopCamera(); SCAN = { g: g.id, a: a.type, last: null, stableKey: null };
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    const v = $('#scanVideo'); v.srcObject = st; await v.play(); SCAN.stream = st; $('#scanState').textContent = 'Looking for the 4 corner squares…';
    const geo = sheetGeom(a);
    SCAN.timer = setInterval(() => {
      if (SCAN.busy || SCAN.paused || !v.videoWidth) return; SCAN.busy = true;
      try { const rd = OMR.read(v, geo);
        if (!rd) { $('#scanState').textContent = 'Looking for the 4 corner squares…'; SCAN.stableKey = null; SCAN.lastGone = true; return; }
        const key = rd.num + '|' + rd.qs.map(q => Array.isArray(q.a) ? 'M' : q.a).join('');
        $('#scanState').textContent = 'Reading… hold still';
        if (key !== SCAN.stableKey) { SCAN.stableKey = key; return; }   // same reading twice in a row = stable
        if (!SCAN.lastGone && (SCAN.last === key || (rd.num && rd.num === SCAN.lastNum))) { $('#scanState').textContent = 'Done ✓ · show the next sheet'; return; }   // same sheet still in front of the camera
        SCAN.last = key; SCAN.lastNum = rd.num; SCAN.lastGone = false; SCAN.paused = true; $('#scanState').textContent = 'Read ✓';
        handleReading(groupById(SCAN.g), groupById(SCAN.g).assessments.find(x => x.type === SCAN.a), rd);
      } finally { SCAN.busy = false; }
    }, 350);
  } catch (e) { toast('Camera not available: ' + (e.message || e.name) + ' — use Photos'); }
}
function nextPending(g, a) { if (!SCAN || !SCAN.pending || !SCAN.pending.length) return false; SCAN.rd = SCAN.pending.shift(); SCAN.override = {}; showScanResult(g, a, SCAN.rd, false); const h = $('#scanResult .row2'); if (h && SCAN.pending.length) h.insertAdjacentHTML('afterend', `<div class="sub">${SCAN.pending.length} more to check after this one</div>`); return true; }
function stopCamera() { if (SCAN && SCAN.timer) clearInterval(SCAN.timer); if (SCAN && SCAN.stream) SCAN.stream.getTracks().forEach(t => t.stop()); }
async function scanFiles(g, a, files) {
  SCAN = SCAN || { g: g.id, a: a.type }; SCAN.g = g.id; SCAN.a = a.type; SCAN.pending = []; SCAN.photos = true; const geo = sheetGeom(a); let ok = 0; const bad = [];
  for (const f of files) {
    const im = new Image(); im.src = URL.createObjectURL(f); try { await im.decode(); } catch { bad.push(f.name); continue; }
    const rd = OMR.read(im, geo); URL.revokeObjectURL(im.src); if (!rd) { bad.push(f.name); continue; }
    if (isClean(g, a, rd)) { scanDone(g, a, saveScan(g, a, rd)); ok++; } else SCAN.pending.push(rd);
  }
  toast(`${ok} sheet(s) saved${SCAN.pending.length ? ` · ${SCAN.pending.length} need(s) you` : ''}${bad.length ? ` · not readable: ${bad.join(', ')}` : ''}`);
  nextPending(g, a);
}

const verL = v => v === 1 || v === 'B' ? 'B' : 'A';
/* ---------- corrected sheets ---------- */
function correctedResult(g, a, s) {
  const k = markKey(a.type), m = ((g.marks || {})[s.id] || {}), sc = m[k + 'Scan']; if (!sc) return null;
  const plan = a.paper ? a.paper.plan : OMR.planOf(a), key = keysOf(a)[verL(sc.ver)];
  const qs = [...sc.ans].map((c, i) => { const v = c === 'M' ? -2 : 'ABC'.indexOf(c); return { a: v, key: key[i], ok: v >= 0 && v === key[i] }; });
  const right = qs.filter(q => q.ok).length, w = plan.writing ? (m[k + 'Writing'] ?? null) : null;
  return { qs, ver: sc.ver, mcq: right * plan.pts, w, total: right * plan.pts + (w || 0) };
}
function vCorrected(g, a, sid) {
  if (!a) return empty('Unknown test.');
  const geo = sheetGeom(a), k = markKey(a.type), list = (sid ? [student(g, sid)] : roster(g)).filter(s => s && ((g.marks || {})[s.id] || {})[k + 'Scan']);
  return `<div class="noprint">${back(`#/tests/${g.id}/${a.type}`, 'Tests')}${head(`${esc(g.code)} · ${a.type} · ${list.length} sheet(s)`, 'Corrected sheets')}<div class="actions">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print</button>`}<button data-act="ask" data-t="${esc(`${g.code} ${a.type}: make the PDF of the corrected sheets${sid ? ' of ' + student(g, sid).name : ''}`)}" data-g="${esc(g.id)}">${ic('pdf')} PDF from Claude</button></div></div>
  <div class="sheets">${list.map(s => `<div class="sheetpage">${OMR.svg(geo, sheetInfo(g, a, s), correctedResult(g, a, s))}</div>`).join('') || empty('Nothing scanned yet.')}</div>`;
}

function vExam(g, a, v) {
  if (!a || !a.paper) return empty('Make the paper first (Tests).');
  const keyText = w => versionOf(a, w).key.map((k, i) => k >= 0 ? `${i + 1} ${'ABC'[k]}` : '').filter(Boolean).join('  ');
  return `<div class="noprint">${back(`#/tests/${g.id}/${a.type}`, 'Tests')}${head(`${esc(g.code)} · ${a.type}`, v === 'key' ? 'Answer keys' : 'Version ' + v)}<div class="actions">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print / save as PDF</button>`}${v === 'key' ? `<button data-act="share-key" data-k="${esc(keyText('A'))}">${ic('share')} Key A</button><button data-act="share-key" data-k="${esc(keyText('B'))}">${ic('share')} Key B</button>` : ''}</div></div>
  ${v === 'key' ? examHtml(g, a, 'A', true) + examHtml(g, a, 'B', true) : examHtml(g, a, v, false)}`;
}
function scanLive() { return !!(SCAN && (SCAN.stream || SCAN.photos) && /^#\/scan\//.test(location.hash) && document.getElementById('scanVideo')); }

/* ---------- actions ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g), a = g && b.dataset.t && g.assessments.find(x => x.type === b.dataset.t);
  try {
    if (act === 'mkpaper') { if (a.online && (a.online.open || roster(g).some(st => ((g.marks || {})[st.id] || {})[markKey(a.type) + 'Online']))) return toast('Locked: this test already has online results (or is running). Delete them first to make a new paper.'); if (a.paper && !confirm('Make a new paper? Versions A/B and the keys change (sheets already scanned keep their marks).')) return; const p = buildPaper(g, a, Date.now() % 1e9); queue({ type: 'set', path: aPath(g, a, 'paper'), value: p }); return toast('Paper ready: versions A and B'); }
    if (act === 'scancam') return startCamera(g, a);
    if (act === 'share-key') return shareText(b.dataset.k);
    if (act === 'scanfix') { SCAN.override[+b.dataset.q] = +b.dataset.v; const G = groupById(SCAN.g); return showScanResult(G, G.assessments.find(x => x.type === SCAN.a), SCAN.rd, false); }
    if (act === 'scansave') { const w = $('#scanW'); if (w && w.value !== '') SCAN.override.w = Math.min(+w.max, Math.max(0, +w.value)); const who = $('#scanWho'); if (who) { SCAN.rd.num = +who.value; } const s = saveScan(g, a, SCAN.rd, SCAN.override); if (s && s.sid) { toast(`Saved · ${student(g, s.sid).name} · ${fmtPts(s.total)}`); scanDone(g, a, s); if (!nextPending(g, a)) { showScanResult(g, a, SCAN.rd, true); resumeCamera(1200); } } return; }
    if (act === 'scankeep') { toast('Old mark kept'); $('#scanResult').innerHTML = ''; const G = groupById(SCAN.g), A = G.assessments.find(x => x.type === SCAN.a); if (!nextPending(G, A)) resumeCamera(600); return; }
    if (act === 'scannext') { $('#scanResult').innerHTML = ''; if (SCAN && SCAN.pending && SCAN.pending.length) { const G = groupById(SCAN.g); return nextPending(G, G.assessments.find(x => x.type === SCAN.a)); } if (SCAN) { SCAN.paused = false; SCAN.override = {}; } const st = $('#scanState'); if (st) st.textContent = 'Looking for the 4 corner squares…'; return; }
  } catch (err) { toast(err.message); }
});
document.addEventListener('change', e => { const t = e.target; if (t.id === 'scanFiles' && t.files.length) { const g = groupById(t.dataset.g); scanFiles(g, g.assessments.find(x => x.type === t.dataset.t), [...t.files]); t.value = ''; } });
window.addEventListener('hashchange', () => { if (!/^#\/scan\//.test(location.hash)) { stopCamera(); if (SCAN) { SCAN.stream = null; SCAN.photos = false; SCAN.pending = []; } } });
