/* OFPPT Hub v2.5 — Lessons & course maps, Tests (CC1 · CC2 · EFM, written or oral with in-app topic draw), task status. */
'use strict';

/* ---------- task status: To do · In progress · Done · Overdue ---------- */
const TSTAT = [['todo', 'To do', ''], ['doing', 'In progress', 'warn'], ['done', 'Done', 'done'], ['late', 'Overdue', 'late']];
function manualStatus(x) { if (x.id) return x.status || (x.done ? 'done' : ''); const v = doneMap()[x.key]; return v === true ? 'done' : (v || ''); }
function statusOf(x) { const m = manualStatus(x); if (m) return m; return x.due && x.due < today() ? 'late' : 'todo'; }
function statusSel(x) {
  const s = statusOf(x), auto = !manualStatus(x) && s === 'late';
  return `<select class="stsel ${(TSTAT.find(t => t[0] === s) || [])[2] || ''}" data-act="tstat" data-k="${esc(x.key || '')}" data-id="${esc(x.id || '')}" aria-label="Status">${TSTAT.map(([k, l]) => `<option value="${k}" ${k === s ? 'selected' : ''}>${l}${auto && k === 'late' ? ' (date passed)' : ''}</option>`).join('')}</select>`;
}
function setTaskStatus(id, key, v) {
  if (id) return queue({ type: 'merge', path: ['todos', { id }], value: { status: v, done: v === 'done', doneAt: v === 'done' ? new Date().toISOString() : '' } });
  const dm = doneMap(); if (v === 'todo') delete dm[key]; else dm[key] = v === 'done' ? true : v; ls.set(LS.todoDone, dm); render();
}

/* ---------- Lessons & course maps ---------- */
function vLessons(gid) {
  const g = (gid && groupById(gid)) || liveGroups()[0]; if (!g) return empty('No group yet.');
  const cm = g.courseMap || {}, built = g.sessions.filter(s => s.lessonFileId || s.lessonUrl).length;
  return `${head('Course maps and lesson decks · offline', 'Lessons')}
  <div class="seg chipsbar">${liveGroups().map(x => `<a class="${x.id === g.id ? 'on' : ''}" href="#/lessons/${x.id}">${esc(x.code)}</a>`).join('')}</div>
  ${card(`${ic('map-pin')} Course map`, `<p class="sub">${esc(g.module || '')} · ${g.hours}h · ${g.sessions.length} sessions · ${built}/${g.sessions.length} lessons ready</p>
    <div class="actions">${cm.fileId || cm.url ? `<button class="primary" data-act="cmap" data-g="${esc(g.id)}">${ic('presentation')} Open the course map${cm.fileId && offlineKeys.has(cm.fileId) ? ' · offline ✓' : ''}</button>` : `<button data-act="ask" data-t="${esc(`Build the course map of ${g.code}`)}" data-g="${esc(g.id)}">${ic('sparkles')} Ask Claude for the course map</button>`}</div>`)}
  ${timerCard()}
  ${card('Lessons', `<div class="list">${g.sessions.map(s => { const has = s.lessonFileId || s.lessonUrl, ex = assessFor(g, s.n).map(a => a.type).join(' + ');
    return has ? `<button class="row" data-act="lesson" data-g="${esc(g.id)}" data-n="${s.n}"><span class="n">S${s.n}</span><span class="t"><b>${esc(s.title)}</b><span class="muted">${esc(fmt(s.doneDate || s.plannedDate))}${ex ? ' · ' + ex : ''} · ${s.lessonFileId ? (offlineKeys.has(s.lessonFileId) ? 'offline ✓' : 'opens in the app') : 'online only'}</span></span><span class="pill done">${ic('presentation')} Open</span></button>`
      : `<div class="row"><span class="n">S${s.n}</span><span class="t"><b>${esc(s.title)}</b><span class="muted">${esc(fmt(s.plannedDate))}${ex ? ' · ' + ex : ''} · ${g.autoLessons ? 'built on the Saturday before' : 'not built yet'}</span></span><button class="btn ib" data-act="ask" data-t="${esc(`Build ${g.code} session ${s.n}: ${s.title}`)}" data-g="${esc(g.id)}" aria-label="Ask Claude to build it">${ic('sparkles')}</button></div>`; }).join('')}</div>`)}`;
}
function openCourseMap(g) { const cm = g.courseMap || {}; window.VIEWCTX = { g: g.id, n: 0 }; if (cm.fileId) return openDoc(cm.fileId); if (cm.url) window.open(cm.url, '_blank', 'noopener'); }

/* ---------- Tests ---------- */
const TCAT = { A2: ['Work and career', 'Skills and technology', 'Daily life and society', 'Office and administration'], B2: ['Networks and infrastructure', 'Systems and servers', 'Cloud and virtualisation', 'Security', 'Careers and profession', 'Technology and society', 'Work and society'] };
const levelOf = g => g.level || (/B2|C1/.test(g.cefr || '') ? 'B2' : 'A2');
let genSel = null, drawOpen = null;
function testsOf(g) { return g.assessments.filter(a => a.type !== 'Diagnostic'); }
function drawnMap(g, a) { const k = markKey(a.type), m = g.marks || {}, d = {}; for (const s of roster(g)) { const v = (m[s.id] || {})[k + 'Topic']; if (v != null && v !== '') d[s.id] = +v; } return d; }
function vTests(gid, type) {
  const g = (gid && groupById(gid)) || liveGroups()[0]; if (!g) return empty('No group yet.');
  const ts = testsOf(g), a = ts.find(x => x.type === type) || ts.find(x => !x.doneDate) || ts[0];
  const canOral = a.type !== 'EFM', oral = canOral && a.format === 'Oral', n = roster(g).length;
  return `${head('CC1 · CC2 · EFM — written or oral', 'Tests')}
  <div class="filters"><div class="seg">${liveGroups().map(x => `<a class="${x.id === g.id ? 'on' : ''}" href="#/tests/${x.id}/${a.type}">${esc(x.code)}</a>`).join('')}</div>
    <div class="seg">${ts.map(x => `<a class="${x.type === a.type ? 'on' : ''}" href="#/tests/${g.id}/${x.type}">${x.type}${x.doneDate ? ' ✓' : ''}</a>`).join('')}</div></div>
  <div class="kpis"><div class="kpi"><span>Date</span><b class="sm">${esc(fmt(a.doneDate || a.plannedDate))}</b></div><div class="kpi"><span>Covers</span><b class="sm">${esc(a.covers || '')}</b></div><div class="kpi"><span>Format</span><b class="sm">${oral ? 'Oral' : 'Written'}</b></div><div class="kpi"><span>Marked</span><b>${roster(g).filter(s => ((g.marks || {})[s.id] || {})[markKey(a.type)] != null).length}/${n}</b></div></div>
  ${canOral ? card('Format', `<div class="seg"><button class="${!oral ? 'on' : ''}" data-act="tfmt" data-g="${esc(g.id)}" data-t="${a.type}" data-v="Written">${ic('file-text')} Written (multiple choice · scanned in the app)</button><button class="${oral ? 'on' : ''}" data-act="tfmt" data-g="${esc(g.id)}" data-t="${a.type}" data-v="Oral">${ic('microphone')} Oral (presentation · topic draw)</button></div>`) : ''}
  ${resultsCard(g, a)}
  ${mockCard(g, a)}
  ${onlineCard(g, a)}
  ${a.type !== 'Diagnostic' ? officialCard(g, a) : ''}
  ${oral ? oralPanel(g, a) : bankCard(g, a) + writtenPanel(g, a)}
  ${card(`${ic('world')} Trainee page`, `<p class="sub">${a.published ? 'Marks and feedback of this test are visible on each trainee page.' : 'Marks of this test are hidden from trainees.'}${oral ? ' Each trainee already sees their drawn topic.' : ''}</p><div class="actions"><button class="${a.published ? '' : 'primary'}" data-act="tpub" data-g="${esc(g.id)}" data-t="${a.type}">${ic(a.published ? 'eye' : 'send')} ${a.published ? 'Hide the marks' : 'Publish the marks'}</button></div>`)}`;
}
function writtenPanel(g, a) {
  const j = ls.get(LS.docs, { documents: [], lessons: [] }), re = new RegExp(`${g.code}.*${a.type}|${a.type}.*${g.code}`, 'i');
  const files = [...(j.documents || []), ...(j.lessons || [])].filter(f => re.test(f.name) || (a.files || []).includes(f.id));
  return `${card('Exam papers', `<div class="files">${files.map(f => `<div class="file"><span class="fi pdf">${/pdf/.test(f.mime) ? 'PDF' : /sheet|csv/.test(f.mime) ? 'XLS' : 'DOC'}</span><div class="t"><b>${esc(f.name)}</b><span class="sub">${offlineKeys.has(f.id) ? 'offline ✓' : 'online'}</span></div><div class="fa"><button data-act="opendoc" data-id="${esc(f.id)}" aria-label="Open">${ic('eye')}</button><button data-act="sharedoc" data-id="${esc(f.id)}" aria-label="Send">${ic('share')}</button></div></div>`).join('') || empty(`No ${a.type} paper yet.`)}</div>
    <p class="sub">${a.type === 'EFM' ? 'EFM on S1–S7: proposal to the DP 20 days before.' : `${a.type} on ${esc(a.covers || '')}.`} PDFs made by Claude (papers, keys, answer sheets, PV) appear here.</p>
    <div class="actions"><button class="primary" data-act="ask" data-t="${esc(`Build the ${g.code} ${a.type} written test (${a.covers}): papers A/B, answer keys, answer sheets and PV`)}" data-g="${esc(g.id)}">${ic('sparkles')} ${files.length ? 'Ask Claude to change it' : 'Ask Claude to build it'}</button></div>`)}
  ${card('After the test', `<div class="actions"><a class="btn" href="#/grading/${g.id}/${a.type}">${ic('clipboard-check')} Marks and analysis</a><a class="btn" href="#/scan/${g.id}/${a.type}">${ic('camera')} Scan the sheets</a></div>`)}`;
}
function oralPanel(g, a) {
  const tp = a.topics || [], d = drawnMap(g, a), studs = roster(g), used = new Set(Object.values(d)), lv = levelOf(g);
  if (!genSel || genSel.g !== g.id) genSel = { g: g.id, l: lv, cats: new Set(TCAT[lv]) };
  const pool = TOPIC_BANK.filter(t => t.l === genSel.l && genSel.cats.has(t.c));
  const gen = card('Generate the topics', `<p class="sub">Choose the level and the types of topics. The app picks ${studs.length || 24} different topics (one per trainee), each with 3 guide questions.</p>
    <div class="seg">${[['A2', 'A2–B1'], ['B2', 'B2+']].map(([k, l]) => `<button class="${genSel.l === k ? 'on' : ''}" data-act="glev" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="catpick">${TCAT[genSel.l].map(c => `<button class="chip ${genSel.cats.has(c) ? 'on' : ''}" data-act="gcat" data-v="${esc(c)}">${genSel.cats.has(c) ? '✓ ' : ''}${esc(c)} <small>${TOPIC_BANK.filter(t => t.l === genSel.l && t.c === c).length}</small></button>`).join('')}</div>
    <p class="sub">${pool.length} topics available in these types.${pool.length < studs.length ? ' Not enough for every trainee: add types, or ask Claude for fresh topics.' : ''}</p>
    <div class="actions"><button class="primary" data-act="tgen" data-g="${esc(g.id)}" data-t="${a.type}" ${pool.length ? '' : 'disabled'}>${ic('dice')} ${tp.length ? 'Replace the topics' : 'Generate the topics'}</button><button data-act="ask" data-t="${esc(`${g.code} ${a.type} oral: write ${studs.length || 24} fresh presentation topics (${genSel.l === 'B2' ? 'B2+' : 'A2–B1'}; types: ${[...genSel.cats].join(', ')}), 3 guide questions each, and put them in the app`)}" data-g="${esc(g.id)}">${ic('sparkles')} Fresh topics from Claude</button></div>`);
  const settings = `<div class="sgrid"><div><label>Preparation (min)</label><input type="number" min="0" max="60" data-act="tset" data-f="prepMin" data-g="${esc(g.id)}" data-t="${a.type}" value="${a.prepMin ?? 15}"></div><div><label>Presentation (min)</label><input type="number" min="1" max="15" data-act="tset" data-f="talkMin" data-g="${esc(g.id)}" data-t="${a.type}" value="${a.talkMin ?? (levelOf(g) === 'B2' ? 4 : 3)}"></div></div>`;
  const list = tp.length ? card(`Topics <span class="muted">(${tp.length} · ${used.size} drawn)</span>`, `<div class="list">${tp.map(t => `<div class="row ${used.has(t.n) ? 'dim' : ''}"><span class="n">${t.n}</span><span class="t"><b>${esc(t.t)}</b><span class="muted">${esc(t.c || '')}${used.has(t.n) ? ' · drawn' : ''}</span></span>${used.has(t.n) ? '' : `<button class="btn ib" data-act="tswap" data-g="${esc(g.id)}" data-t="${a.type}" data-n="${t.n}" aria-label="Change this topic">${ic('refresh')}</button>`}</div>`).join('')}</div><div class="actions"><button data-act="tshare" data-g="${esc(g.id)}" data-t="${a.type}">${ic('share')} Send the list</button></div>`) : '';
  const draw = tp.length ? card(`${ic('dice')} The draw`, `${settings}<p class="sub">Tap <b>Draw</b> next to a trainee: the topic appears full screen with its questions, then the preparation and presentation timers. No topic comes out twice.</p>
    <div class="list">${studs.map((s, i) => { const n = d[s.id], t = n && tp.find(x => x.n === n); return `<div class="st">${avatar(s)}<span class="t">${i + 1}. ${esc(s.name)}${t ? `<span class="muted"> · n° ${n} ${esc(t.t)}</span>` : ''}</span>${t ? `<button class="btn ib" data-act="tshow" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(s.id)}" aria-label="Show topic">${ic('eye')}</button><a class="btn ib" href="#/grading/${g.id}/${a.type}/${encodeURIComponent(s.id)}" aria-label="Score">${ic('clipboard-check')}</a><button class="btn ib" data-act="tundo" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(s.id)}" aria-label="Undo the draw">${ic('x')}</button>` : `<button class="primary small" data-act="tdraw" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(s.id)}">${ic('dice')} Draw</button>`}</div>`; }).join('') || empty('Add the trainees first.')}</div>
    <div class="actions"><a class="btn" href="#/grading/${g.id}/${a.type}">${ic('clipboard-check')} Score with the rubric (/20)</a><button data-act="ask" data-t="${esc(`${g.code} ${a.type} oral: prepare the rubric, score sheets with the drawn topics and the PV`)}" data-g="${esc(g.id)}">${ic('printer')} Score sheets + PV from Claude</button></div>`) : '';
  return `${tp.length ? '' : gen}${draw}${list}${tp.length && !used.size ? gen : ''}`;
}
function genTopics(g, a) {
  const pool = shuffle(TOPIC_BANK.filter(t => t.l === genSel.l && genSel.cats.has(t.c))), n = Math.min(pool.length, roster(g).length || 24);
  // spread the types evenly: round-robin over categories
  const by = {}; for (const t of pool) (by[t.c] = by[t.c] || []).push(t);
  const cats = shuffle(Object.keys(by)), out = []; while (out.length < n) for (const c of cats) { if (out.length < n && by[c].length) out.push(by[c].pop()); }
  return out.map((t, i) => ({ n: i + 1, c: t.c, t: t.t, q: t.q }));
}
function aPath(g, a, f) { return ['groups', { id: g.id }, 'assessments', { type: a.type }, f]; }

/* full-screen topic + timers (lives on <body>, survives re-renders) */
function showTopic(g, a, s, n, fresh) {
  const t = (a.topics || []).find(x => x.n === n); if (!t) return;
  closeTopic(); const prep = (a.prepMin ?? 15) * 60, talk = (a.talkMin ?? (levelOf(g) === 'B2' ? 4 : 3)) * 60;
  const el = document.createElement('div'); el.id = 'tstage'; el.className = 'tstage';
  el.innerHTML = `<div class="tbox"><div class="tsub">${esc(g.code)} · ${a.type} oral · ${esc(s.name)}</div><div class="tnum ${fresh ? 'spin' : ''}">Topic n° ${n}</div><h2>${esc(t.t)}</h2><div class="tcat">${esc(t.c || '')}</div><ol>${(t.q || []).map(q => `<li>${esc(q)}</li>`).join('')}</ol>
    <div class="tclock" id="tclock">—</div><div class="tphase" id="tphase">Ready</div>
    <div class="actions"><button class="primary" id="tPrep">${ic('player-play')} Preparation ${prep / 60} min</button><button id="tTalk">${ic('microphone')} Presentation ${talk / 60} min</button><button id="tStop">Stop</button><button id="tClose">${ic('x')} Close</button></div></div>`;
  document.body.appendChild(el); document.body.style.overflow = 'hidden';
  let iv = null; const clock = el.querySelector('#tclock'), ph = el.querySelector('#tphase');
  const run = (secs, label, up) => { clearInterval(iv); const t0 = Date.now(); ph.textContent = label; el.classList.remove('over');
    const tick = () => { const e = Math.floor((Date.now() - t0) / 1000), r = secs - e; clock.textContent = mmss(up ? e : Math.max(0, r)); if (r <= 0) { el.classList.add('over'); if (!up) { clearInterval(iv); ph.textContent = label + ' · time is up'; beep(); } } else if (r <= 30) el.classList.add('warn'); else el.classList.remove('warn'); };
    tick(); iv = setInterval(tick, 250); };
  el.querySelector('#tPrep').onclick = () => run(prep, 'Preparation');
  el.querySelector('#tTalk').onclick = () => run(talk, 'Presentation');
  el.querySelector('#tStop').onclick = () => { clearInterval(iv); ph.textContent = 'Stopped'; };
  el.querySelector('#tClose').onclick = () => { clearInterval(iv); closeTopic(); };
  el._stop = () => clearInterval(iv);
}
function closeTopic() { const el = $('#tstage'); if (el) { el._stop && el._stop(); el.remove(); document.body.style.overflow = ''; return true; } return false; }
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(); o.connect(c.destination); o.frequency.value = 880; o.start(); setTimeout(() => { o.stop(); c.close(); }, 600); } catch { } if (navigator.vibrate) navigator.vibrate([300, 150, 300]); }

/* ---------- actions of this file ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g), a = g && g.assessments.find(x => x.type === b.dataset.t);
  try {
    if (act === 'cmap') return openCourseMap(g);
    if (act === 'tfmt') { if (a.format === b.dataset.v || (!a.format && b.dataset.v === 'Written')) return; return queue({ type: 'set', path: aPath(g, a, 'format'), value: b.dataset.v }); }
    if (act === 'glev') { genSel.l = b.dataset.v; genSel.cats = new Set(TCAT[b.dataset.v]); return render(); }
    if (act === 'gcat') { genSel.cats.has(b.dataset.v) ? genSel.cats.delete(b.dataset.v) : genSel.cats.add(b.dataset.v); return render(); }
    if (act === 'tgen') { if ((a.topics || []).length && !confirm('Replace the current topics?')) return; queue({ type: 'set', path: aPath(g, a, 'topics'), value: genTopics(g, a) }); return toast('Topics ready'); }
    if (act === 'tswap') { const tp = a.topics.slice(), have = new Set(tp.map(x => x.t)), i = tp.findIndex(x => x.n === +b.dataset.n), cur = tp[i];
      const alt = shuffle(TOPIC_BANK.filter(t => t.l === levelOf(g) && !have.has(t.t))), pick = alt.find(t => t.c === cur.c) || alt[0];
      if (!pick) return toast('No other topic in the bank: ask Claude for fresh topics'); tp[i] = { n: cur.n, c: pick.c, t: pick.t, q: pick.q }; return queue({ type: 'set', path: aPath(g, a, 'topics'), value: tp }); }
    if (act === 'tdraw') { const d = drawnMap(g, a), used = new Set(Object.values(d)), left = (a.topics || []).filter(t => !used.has(t.n)); if (!left.length) return toast('All topics are drawn');
      const n = left[Math.floor(Math.random() * left.length)].n, s = student(g, b.dataset.s);
      queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', s.id], value: { [markKey(a.type) + 'Topic']: n } });
      return showTopic(g, a, s, n, true); }
    if (act === 'tshow') { const s = student(g, b.dataset.s); return showTopic(g, a, s, drawnMap(g, a)[s.id]); }
    if (act === 'tundo') { const s = student(g, b.dataset.s); if (!confirm(`Cancel the draw of ${s.name}? The topic goes back into the pot.`)) return; return queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', s.id], value: { [markKey(a.type) + 'Topic']: null } }); }
    if (act === 'tshare') { const d = drawnMap(g, a), L = [`${g.code} · ${a.type} oral · topics`]; for (const t of a.topics) { const who = roster(g).find(s => d[s.id] === t.n); L.push(`${t.n}. ${t.t}${who ? ' — ' + who.name : ''}`); for (const q of t.q || []) L.push(`   • ${q}`); } return shareText(L.join('\n')); }
  } catch (err) { toast(err.message); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.act === 'tstat') return setTaskStatus(t.dataset.id, t.dataset.k, t.value);
  if (t.dataset.act === 'tset') { const g = groupById(t.dataset.g), a = g.assessments.find(x => x.type === t.dataset.t), v = Math.max(0, +t.value || 0); queue({ type: 'set', path: aPath(g, a, t.dataset.f), value: v }); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTopic(); });
