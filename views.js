/* OFPPT Hub v2.3 — screens. App in English; anything for the DP in French (classeur.js + French templates here). */
'use strict';
/* ---------- helpers ---------- */
const tag = g => g ? `<span class="tag" style="--c:${esc(g.color || '#1F7A80')}">${esc(g.code)}</span>` : '';
/* in-app navigation history: back buttons return to the page you came from (fallback = parent page) */
const NAV = { stack: (() => { try { return JSON.parse(sessionStorage.getItem('hub.nav') || '[]'); } catch { return []; } })(), scroll: {}, back: false, replace: false, last: '' };
function navTrack(h) {
  const s = NAV.stack; NAV.back = false;
  if (NAV.replace) { NAV.replace = false; if (s.length) s[s.length - 1] = h; else s.push(h); }
  else if (s.length > 1 && s[s.length - 2] === h) { s.pop(); NAV.back = true; }
  else if (s[s.length - 1] !== h) { s.push(h); if (s.length > 80) s.shift(); }
  try { sessionStorage.setItem('hub.nav', JSON.stringify(s)); } catch { }
}
function goReplace(h) { if (location.hash === h) return render(); NAV.replace = true; location.replace(h); }
const canGoBack = () => NAV.stack.length > 1;
/* moving inside the same screen (another trainee, tab or group in Grading, Tests, Lessons…) replaces the page in history,
   so Back returns to the screen you came from */
const SAME_SCREEN = /^#\/(grading|tests|analysis|homework|lessons|messages|insights|trainees|report\/week|exam\/[^/]+\/[^/]+)(?=\/|$)/;
const screenKey = h => { const m = String(h || '').match(SAME_SCREEN); return m ? m[1].replace(/\/.*$/, '') + (m[1].startsWith('exam') ? m[1] : '') : null; };
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#/"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || a.dataset.act === 'goback' || a.closest('#nav,#bnav')) return;
  const k = screenKey(a.getAttribute('href')); if (k && k === screenKey(location.hash)) { e.preventDefault(); goReplace(a.getAttribute('href')); }
}, true);
function navLabel(h) {
  let m; if (!h || h === '#/') return 'Dashboard';
  if ((m = h.match(/^#\/group\/([^/]+)\/s\/(\d+)/))) return `${(groupById(m[1]) || {}).code || ''} S${m[2]}`;
  if ((m = h.match(/^#\/group\/([^/]+)\/t\//))) return 'Trainee';
  if ((m = h.match(/^#\/group\/([^/]+)\/students/))) return 'Trainees';
  if ((m = h.match(/^#\/group\/([^/]+)/))) return (groupById(m[1]) || {}).code || 'Group';
  if ((m = h.match(/^#\/class\/([^/]+)\/(\d+)/))) return 'Live class';
  const app = APPS.find(x => x[1] !== '#/' && h.startsWith(x[1])); return app ? app[3] : 'Back';
}
const back = (href, label) => { const prev = NAV.stack[NAV.stack.length - 2], lbl = canGoBack() && prev !== href ? navLabel(prev) : label; return `<a class="back" href="${href}" data-act="goback" data-fb="${href}">${ic('chevron-left')}${esc(lbl)}</a>`; };
const head = (sub, title, right = '') => `<div class="phead"><div>${sub ? `<div class="sub">${sub}</div>` : ''}<h1>${title}</h1></div>${right}</div>`;
const card = (title, body, extra = '', cls = '') => `<section class="card ${cls}">${title ? `<div class="ctitle"><h3>${title}</h3>${extra}</div>` : ''}${body}</section>`;
const avatar = (s, cls = '') => `<span class="av ${cls}" style="--h:${hue(s.id || s.name)}">${initials(s)}</span>`;
function hue(str) { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
const pctOf = (a, b) => b ? Math.round(a / b * 100) : 0;
const empty = t => `<p class="empty">${t}</p>`;
const BADGES = { speaker: ['microphone', 'Active speaker'], team: ['heart-handshake', 'Team player'], idea: ['bulb', 'Great idea'], helper: ['star', 'Helped a peer'], effort: ['trophy', 'Great effort'] };
const latesOf = s => s.lates || [];
const lessonBtn = (g, s, cls = 'btn', label = 'Open lesson') => (s.lessonFileId || s.lessonUrl) ? `<button class="${cls}" data-act="lesson" data-g="${esc(g.id)}" data-n="${s.n}">${ic('presentation')} ${label}</button>` : '';
const themeBtn = () => `<button class="headbtn" data-act="theme" aria-label="Day or night mode">${ic(isDark() ? 'sun' : 'moon')}</button>`;
const allStudents = () => liveGroups().flatMap(g => roster(g).map(s => ({ g, s })));
function gauge(p, label, sub) {
  const r = 52, c = Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, p)) / 100);
  return `<div class="gauge"><svg viewBox="0 0 120 70"><path d="M8 62a52 52 0 0 1 104 0" class="g0"/><path d="M8 62a52 52 0 0 1 104 0" class="g1" style="stroke-dasharray:${c};stroke-dashoffset:${off}"/></svg><div class="gv"><b>${label}</b><span>${sub}</span></div></div>`;
}
function lineChart(vals, labels, max = 100, suffix = '%') {
  const pts = vals.map((v, i) => v === null ? null : [20 + i * (260 / Math.max(1, vals.length - 1)), 90 - (v / max) * 75]);
  const real = pts.filter(Boolean);
  if (!real.length) return empty('Not enough data yet.');
  const d = real.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = d + ` L${real.at(-1)[0].toFixed(1)} 92 L${real[0][0].toFixed(1)} 92 Z`;
  return `<svg class="chart" viewBox="0 0 300 112"><path d="${area}" class="area"/><path d="${d}" class="line"/>${real.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" class="pt"/>`).join('')}
  ${pts.map((p, i) => p ? `<text x="${p[0]}" y="${p[1] - 8}" class="lbl">${Math.round(vals[i])}${suffix}</text>` : '').join('')}
  ${labels.map((l, i) => `<text x="${20 + i * (260 / Math.max(1, vals.length - 1))}" y="108" class="ax">${esc(l)}</text>`).join('')}</svg>`;
}
const progBar = (p, cls = '') => `<div class="pbar ${cls}"><i style="width:${p}%"></i></div>`;
function weekStart(d) { const x = new Date(d); x.setHours(12, 0, 0, 0); const wd = (x.getDay() + 6) % 7; x.setDate(x.getDate() - wd); return x; }
function eventsOn(dateIso) {
  const ev = [];
  for (const g of liveGroups()) {
    for (const s of g.sessions) if ((s.doneDate || s.plannedDate) === dateIso) ev.push({ kind: 'session', g, s, t: `${g.code} · S${s.n}`, time: s.plannedTime || '' });
    for (const a of g.assessments) if (a.type !== 'Diagnostic' && !a.doneDate && a.plannedDate === dateIso) ev.push({ kind: 'exam', g, t: `${g.code} · ${a.type}` });
  }
  for (const x of deadlines()) if (x.kind === 'deadline' && x.due === dateIso) ev.push({ kind: 'deadline', g: x.g, t: x.text });
  for (const h of (DATA.holidays || [])) if (h.date === dateIso) ev.push({ kind: 'holiday', t: h.label });
  for (const e of (DATA.events || [])) if (e.date === dateIso) ev.push({ kind: 'event', g: e.group ? groupById(e.group) : null, t: e.title, time: e.time || '', id: e.id, manual: e.manual, place: e.place });
  for (const x of (DATA.todos || [])) if (x.manual && x.due === dateIso && !x.done) ev.push({ kind: 'task', g: x.group ? groupById(x.group) : null, t: x.text, time: x.time || '', id: x.id, manual: true });
  return ev;
}
function atRisk(g) {
  const out = [];
  for (const s of roster(g)) {
    const a = absCount(g, s.id), k = (g.marks || {})[s.id] || {}, ccs = [k.cc1, k.cc2].filter(v => v !== undefined && v !== null && v !== '').map(Number);
    const avg = ccs.length ? ccs.reduce((x, y) => x + y, 0) / ccs.length : null;
    if (a >= 3 || (avg !== null && avg < 10)) out.push({ s, a, avg });
  }
  return out;
}
function sessionAttendance(g, s) { const n = roster(g).length; return s.doneDate && n ? Math.round((n - (s.absents || []).length) / n * 100) : null; }
function lastHeld() { const l = []; for (const g of liveGroups()) for (const s of g.sessions) if (s.doneDate) l.push({ g, s }); return l.sort((a, b) => b.s.doneDate.localeCompare(a.s.doneDate))[0]; }
function materials(g, s) {
  const n = roster(g).length || g.effectif || 0, as = assessFor(g, s.n), list = [];
  list.push({ k: 'lesson', t: s.lessonUrl || s.lessonFileId ? 'Lesson deck ready' + (s.lessonFileId ? ' (offline)' : ' (online)') : 'Lesson deck: ask Claude to build it' });
  list.push({ k: 'copies', t: `Print ${n} copies of the handout` });
  list.push({ k: 'equip', t: 'Projector, laptop, speakers' });
  for (const a of as) list.push({ k: 'exam-' + a.type, t: a.format === 'Oral' ? `${a.type} oral: topic cards + score sheet` : `${a.type}: ${n} papers (A/B) + answer sheets` });
  for (const m of (s.materials || [])) list.push({ k: 'x-' + m, t: m });
  return list;
}
const briefDone = () => ls.get('hub.brief', {});

/* ---------- 1 · Dashboard ---------- */
function vHome() {
  const t = today(), nx = nextSession(), todayS = nx.filter(x => x.s.plannedDate === t), focus = todayS.length ? todayS : nx.filter(x => x.s.plannedDate === (nx[0] && nx[0].s.plannedDate));
  const lh = lastHeld(), att = lh ? sessionAttendance(lh.g, lh.s) : null, bd = briefDone();
  const name = (DATA.trainer.nom || '').split(' ').slice(-1)[0];
  const td = todos(), dm = doneMap(), openT = td.filter(x => !dm[x.key]);
  const alerts = [];
  for (const x of deadlines()) { const d = daysTo(x.due); if (d !== null && d <= 14) alerts.push({ cls: d < 0 ? 'urgent' : d <= 3 ? 'soon' : '', label: d < 0 ? 'Overdue' : d === 0 ? 'Today' : `In ${d} d`, g: x.g, text: x.text, href: x.kind === 'exam' ? '#/grading' : '#/admin' }); }
  for (const g of liveGroups()) for (const s of g.sessions) if (!s.doneDate && s.plannedDate && s.plannedDate < t) alerts.push({ cls: 'urgent', label: 'Confirm', g, text: `S${s.n} of ${fmt(s.plannedDate)}: taught? who was absent?`, href: `#/group/${g.id}/s/${s.n}` });
  for (const g of liveGroups()) for (const r of atRisk(g)) alerts.push({ cls: 'soon', label: 'Trainee', g, text: `${r.s.name}: ${r.a >= 3 ? r.a + ' absences' : 'CC average ' + r.avg.toFixed(1)}`, href: `#/group/${g.id}/t/${encodeURIComponent(r.s.id)}` });
  return `${ls.get(LS.seenVersion) !== APP_VERSION ? `<div class="card new"><b>New in ${APP_VERSION}</b> · Teams sessions: open a session › “Where” › Teams (online) — link, WhatsApp message, note for the DP, online hours counter (10 h max), attendance from the Teams report; trainees get a “Join on Teams” button; French documents show “à distance”. <button data-act="seen">Got it</button></div>` : ''}
  <div class="phead"><div class="hellobox">${ASSET.photo ? `<img class="me-photo" src="${ASSET.photo}" alt="">` : `<span class="me-photo ini">${esc((DATA.trainer.nom || 'Z G').split(' ').map(w => w[0]).slice(0, 2).join(''))}</span>`}<div><h1 class="hello">Welcome back, ${esc(name)}</h1><div class="sub">${esc(fmtLong(new Date()))}</div></div></div><div class="stools"><button class="headbtn" data-act="search" aria-label="Search (Ctrl+K)">${ic('search')}</button>${themeBtn()}<a class="headbtn btn" href="#/settings" aria-label="Settings">${ic('settings')}</a></div></div>
  ${etabBar()}<div class="dash">
    ${card(todayS.length ? "Today's class schedule" : 'Next class', focus.length ? `<div class="timeline">${focus.map(({ g, s }) => `<a class="tl" href="#/group/${g.id}/s/${s.n}"><span class="tt">${esc(s.plannedTime || '')}</span><span class="tdot" style="--c:${esc(g.color)}"></span><span class="tc" style="--c:${esc(g.color)}"><b>${esc(g.code)} · S${s.n} · ${esc(s.title)}</b><span>${esc(placeOf(g, s)).replace(/^room/, 'Room')} · ${esc(fmt(s.plannedDate))}${assessFor(g, s.n).length ? ' · ' + assessFor(g, s.n).map(a => a.type).join(' + ') : ''}</span></span><span class="pill ${s.plannedDate === t ? 'warn' : ''}">${s.plannedDate === t ? 'Today' : esc(rel(s.plannedDate))}</span></a>`).join('')}</div>` : empty('No session planned. Send me your timetable.'), `<a class="link" href="#/planner">Week ${ic('chevron-right')}</a>`, 'span2')}
    ${card('Attendance', att !== null ? `${gauge(att, att + '%', 'last session')}<div class="gstats"><span>Present <b>${(lh.g.students || []).length - (lh.s.absents || []).length - latesOf(lh.s).length}</b></span><span>Absent <b>${(lh.s.absents || []).length}</b></span><span>Late <b>${latesOf(lh.s).length}</b></span></div>` : `${gauge(0, '—', 'no session yet')}`, '', 'center')}
    ${focus[0] ? card('Morning brief', `<div class="brief">${materials(focus[0].g, focus[0].s).map(m => { const k = `${focus[0].g.id}-${focus[0].s.n}-${m.k}`; return `<button class="chk ${bd[k] ? 'on' : ''}" data-act="brief" data-k="${esc(k)}"><span class="box">${ic('check')}</span>${esc(m.t)}</button>`; }).join('')}</div><a class="btn primary wide" href="#/class/${focus[0].g.id}/${focus[0].s.n}">${ic('player-play')} Start class</a>`, tag(focus[0].g)) : ''}
    ${card('Course progress', visibleGroups().map(g => `<a class="prog" href="#/group/${g.id}"><div class="row2"><span><b>${esc(g.code)}</b> · ${esc(g.module)}</span><span>${pct(g)}%</span></div>${progBar(pct(g))}<div class="sub">${doneHours(g)} / ${g.hours} h · ${g.sessions.filter(s => s.doneDate).length}/${g.sessions.length} sessions</div></a>`).join('') || empty('No group yet.'), `<a class="link" href="#/groups">Groups ${ic('chevron-right')}</a>`)}
    ${needsCard(alerts)}
  </div>`;
}

/* ---------- 2 · Planner (week) + calendar ---------- */
let plannerOffset = 0, calOffset = 0;
function vPlanner() {
  const ws = weekStart(new Date()); ws.setDate(ws.getDate() + plannerOffset * 7);
  const days = [...Array(6)].map((_, i) => { const d = new Date(ws); d.setDate(d.getDate() + i); return d; });
  const label = `${days[0].toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${days[5].toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const slots = [['08:30', 'Morning'], ['13:30', 'Afternoon']];
  const slotOf = e => ((e.time || (e.kind === 'session' ? '13:30' : '08:00')) < '13:00' ? 'Morning' : 'Afternoon');
  const cell = (d, slot) => { const iso_ = iso(d), ev = eventsOn(iso_).filter(e => ['session', 'event', 'task'].includes(e.kind) && slotOf(e) === slot[1]);
    return ev.map(e => e.kind === 'session' ? `<a class="slot" href="#/group/${e.g.id}/s/${e.s.n}" style="--c:${esc(e.g.color)}"><b>${esc(e.g.code)} · S${e.s.n}</b><span>${esc(e.s.plannedTime || '')}–${esc((e.g.time || '').split('–')[1] || '')} · ${isTeams(e.s) ? 'Teams' : esc(e.s.room || '')}</span><span class="st2">${e.s.doneDate ? 'Done' : esc(e.s.title)}</span>${assessFor(e.g, e.s.n).map(a => `<em>${a.type}</em>`).join('')}</a>`
      : `<a class="slot mine ${e.kind}" href="#/edit/${e.kind}/${encodeURIComponent(e.id)}"><b>${e.kind === 'task' ? ic('check') : ''}${esc(e.t)}</b><span>${esc(e.time || 'All day')}${e.place ? ' · ' + esc(e.place) : ''}</span></a>`).join('') + `<a class="free" href="#/add/event/${iso_}/${slot[0]}" aria-label="Add">+</a>`; };
  return `${head('Weekly timetable', 'Planner', `<div class="hacts"><a class="btn primary" href="#/add/event">${ic('plus')} Add</a><div class="seg"><button data-act="wk" data-v="-1" aria-label="Previous week">${ic('chevron-left')}</button><button data-act="wk" data-v="0">This week</button><button data-act="wk" data-v="1" aria-label="Next week">${ic('chevron-right')}</button></div></div>`)}
  <p class="sub">${esc(label)}</p>
  <div class="week">
    <div class="wh"></div>${days.map(d => `<div class="wh ${iso(d) === today() ? 'now' : ''}">${d.toLocaleDateString('en-GB', { weekday: 'short' })}<b>${d.getDate()}</b>${eventsOn(iso(d)).some(e => e.kind === 'holiday') ? '<span class="hol">Holiday</span>' : ''}</div>`).join('')}
    ${slots.map(sl => `<div class="wt">${sl[1]}<span>${sl[0]}</span></div>${days.map(d => `<div class="wc">${cell(d, sl)}</div>`).join('')}`).join('')}
  </div>
  <div class="grid2"><a class="card tilelink" href="#/calendar">${ic('calendar')}<b>Month calendar</b><span>Sessions, exams, deadlines, holidays</span></a><a class="card tilelink" href="#/todo">${ic('list-check')}<b>To do</b><span>${todos().filter(x => !isDone(x)).length} open tasks</span></a></div>`;
}
function vCalendar() {
  const now = new Date(); const m0 = new Date(now.getFullYear(), now.getMonth() + calOffset, 1, 12);
  const start = weekStart(m0), cells = [...Array(42)].map((_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
  const monthEv = [];
  for (const d of cells) if (d.getMonth() === m0.getMonth()) for (const e of eventsOn(iso(d))) monthEv.push({ d, e });
  return `${back('#/planner', 'Planner')}${head('Sessions · exams · deadlines · holidays · your events', esc(m0.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })), `<div class="hacts"><a class="btn primary" href="#/add/event">${ic('plus')} Add</a><div class="seg"><button data-act="cal" data-v="-1" aria-label="Previous month">${ic('chevron-left')}</button><button data-act="cal" data-v="0">Today</button><button data-act="cal" data-v="1" aria-label="Next month">${ic('chevron-right')}</button></div></div>`)}
  <div class="card"><div class="month">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(w => `<div class="mh">${w}</div>`).join('')}
  ${cells.map(d => { const ev = eventsOn(iso(d)); return `<div class="md ${d.getMonth() !== m0.getMonth() ? 'out' : ''} ${iso(d) === today() ? 'now' : ''}" data-act="dayadd" data-d="${iso(d)}"><span class="dn">${d.getDate()}</span>${ev.slice(0, 3).map(e => `<span class="me ${e.kind}" style="--c:${esc(e.g?.color || '#1F7A80')}">${esc(e.kind === 'holiday' ? e.t : e.kind === 'deadline' ? 'Deadline' : e.t)}</span>`).join('')}${ev.length > 3 ? `<span class="more">+${ev.length - 3}</span>` : ''}</div>`; }).join('')}</div>
  <div class="legend"><span class="me session">Session</span><span class="me exam">Exam</span><span class="me deadline">Deadline</span><span class="me holiday">Holiday</span><span class="me event">Your event</span><span class="me task">Your task</span></div><p class="sub">Tap a day to add something on that date.</p></div>
  ${card('This month', monthEv.length ? `<div class="list">${monthEv.map(({ d, e }) => { const inner = `<span class="day"><b>${d.getDate()}</b>${d.toLocaleDateString('en-GB', { weekday: 'short' })}</span><span class="t"><b>${esc(e.t)}</b><span class="muted">${esc(e.kind === 'event' ? 'your event' : e.kind === 'task' ? 'your task' : e.kind)}${e.time ? ' · ' + esc(e.time) : ''}${e.place ? ' · ' + esc(e.place) : ''}</span></span>${tag(e.g)}${e.manual ? gpill((e.kind === 'task' ? 'todo-' : 'event-') + e.id) + ic('pencil') : ''}`; return e.manual ? `<a class="row" href="#/edit/${e.kind}/${encodeURIComponent(e.id)}">${inner}</a>` : `<div class="row">${inner}</div>`; }).join('')}</div>` : empty('Nothing this month.'))}
  <p class="sub">${esc(DATA.calendarNote || '')}</p>`;
}
function vTodo() {
  const td = todos(), t = today(), tm = addDays(t, 1), st = x => statusOf(x);
  const sections = [['In progress', x => st(x) === 'doing'], ['Overdue', x => st(x) === 'late'], ['Today', x => st(x) === 'todo' && x.due === t], ['Tomorrow', x => st(x) === 'todo' && x.due === tm], ['Later', x => st(x) === 'todo' && (!x.due || x.due > tm || x.due < t)], ['Done', x => st(x) === 'done']];
  const html = sections.map(([label, f]) => { const items = td.filter(f); if (!items.length) return ''; return `<h2>${label} <span class="muted">${items.length}</span></h2><div class="card tasks">${items.map(x => `
    <div class="task ${st(x) === 'done' ? 'done' : ''}"><button class="ck" data-act="tick" data-k="${esc(x.key)}" data-id="${esc(x.id || '')}" aria-label="Mark done"></button>
    <div class="t">${x.link ? `<a href="${x.link}">${esc(x.text)}</a>` : esc(x.text)}<div class="tags">${tag(x.g)}${x.deadline ? `<span class="pill late">due ${esc(rel(x.due))}</span>` : (x.due && label !== 'Today' && label !== 'Tomorrow' ? `<span class="pill">${esc(fmt(x.due))}</span>` : '')}${x.time ? `<span class="pill">${esc(x.time)}</span>` : ''}${x.claude ? '<span class="pill">from Claude</span>' : ''}${x.manual ? gpill(x.gkey) : ''}</div></div>${statusSel(x)}${x.id ? `<a class="btn ib" href="#/edit/task/${encodeURIComponent(x.id)}" aria-label="Edit">${ic('pencil')}</a>` : ''}</div>`).join('')}</div>`; }).join('');
  return `${back('#/planner', 'Planner')}${head('Yours and Claude’s', 'To do', `<a class="btn primary" href="#/add/task">${ic('plus')} Add a task</a>`)}${html || empty('Nothing to do. Enjoy!')}`;
}

const gpill = key => inGcal(key) ? `<span class="pill gc">${ic('calendar')} Google Calendar ✓</span>` : `<span class="pill">${ic('refresh')} to Google Calendar soon</span>`;
function vAdd(kind, a, b) {
  const isEdit = kind.startsWith('edit:'), type = isEdit ? kind.slice(5) : kind;
  const list = type === 'task' ? (DATA.todos || []) : (DATA.events || []), it = isEdit ? list.find(x => x.id === a) : null;
  if (isEdit && !it) return empty('This item no longer exists.');
  const date = it ? (type === 'task' ? it.due : it.date) : (a || ''), time = it ? it.time || '' : (b || '');
  const grp = `<label>Group (optional)</label><select name="group"><option value="">—</option>${liveGroups().map(g => `<option value="${esc(g.id)}" ${it && it.group === g.id ? 'selected' : ''}>${esc(g.code)}</option>`).join('')}</select>`;
  return `${back(type === 'task' ? '#/todo' : '#/calendar', type === 'task' ? 'To do' : 'Calendar')}${head(isEdit ? 'Edit' : 'Add', type === 'task' ? 'Task' : 'Event')}
  ${isEdit ? '' : `<div class="seg chipsbar"><a class="${type === 'event' ? 'on' : ''}" href="#/add/event${date ? '/' + date : ''}">Event (meeting, appointment…)</a><a class="${type === 'task' ? 'on' : ''}" href="#/add/task${date ? '/' + date : ''}">Task (something to do)</a></div>`}
  ${card('', `<form id="itemForm" data-type="${type}" data-id="${esc(it ? it.id : '')}">
    <label>${type === 'task' ? 'What to do' : 'Title'}</label><input name="title" required value="${esc(it ? (it.text || it.title) : '')}" placeholder="${type === 'task' ? 'Send the CC1 marks to the DP' : 'Conseil de classe AA101'}">
    <div class="sgrid"><div><label>Date${type === 'task' ? ' (optional)' : ''}</label><input type="date" name="date" ${type === 'event' ? 'required' : ''} value="${esc(date)}"></div>
    <div><label>Start time (optional)</label><input type="time" name="time" value="${esc(time)}"></div>
    <div><label>End time (optional)</label><input type="time" name="end" value="${esc(it ? it.end || '' : '')}"></div></div>
    ${type === 'event' ? `<label>Place (optional)</label><input name="place" value="${esc(it ? it.place || '' : '')}" placeholder="Salle des réunions, ISTA Aït Melloul">` : ''}
    ${type === 'task' ? `<label>Status</label><select name="status">${TSTAT.map(([k, l]) => `<option value="${k}" ${(it ? statusOf(it) : 'todo') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}
    ${grp}<label>Note (optional)</label><textarea name="note" rows="2">${esc(it ? it.note || '' : '')}</textarea>
    <label class="chk2"><input type="checkbox" name="gcal" ${!it || it.gcal !== false ? 'checked' : ''}> Show it in my Google Calendar (phone)</label>
    <div class="actions"><button class="primary" type="submit">${ic('check')} ${isEdit ? 'Save' : 'Add'}</button>${isEdit ? `<button type="button" class="danger" data-act="idel" data-type="${type}" data-id="${esc(it.id)}">${ic('trash')} Delete</button>` : ''}</div></form>`)}
  ${isEdit ? `<p class="sub">${inGcal((type === 'task' ? 'todo-' : 'event-') + it.id) ? 'Already in your Google Calendar: changes reach it at the next Claude check (09:47, 12:47, 19:47).' : 'Claude adds it to your Google Calendar at the next check (09:47, 12:47 or 19:47, Mon–Sat).'}</p>` : '<p class="sub">It appears in the app at once, and in your Google Calendar after the next Claude check (09:47, 12:47 or 19:47, Mon–Sat).</p>'}`;
}

/* ---------- 3 · Groups, trainees, sessions ---------- */
function vGroups() {
  return `${head('2026/2027', 'Groups and trainees')}
  <div class="actions"><a class="btn primary" href="#/newgroup">${ic('plus')} New group</a><a class="btn" href="#/library">${ic('book')} Course library (${(DATA.library || []).length})</a></div>
  ${etabBar()}<div class="cards2">${visibleGroups().map(g => { const ar = attendanceRate(g), risk = atRisk(g).length; return `<section class="card gcard" style="--c:${esc(g.color)}"><a href="#/group/${g.id}" style="display:block">
    <div class="ctitle"><h3>${esc(g.code)}</h3><span class="tag" style="--c:${esc(g.color)}">${esc(g.niveau)} · ${esc(g.annee)}</span></div>
    <div class="sub">${esc(g.filiere)}</div><div class="sub">${esc(etabOf(g).name)} · ${esc(g.timetable || '')}</div>
    ${progBar(pct(g))}<div class="stats3"><div><span>Hours</span><b>${doneHours(g)}/${g.hours}</b></div><div><span>Trainees</span><b>${roster(g).length || g.effectif || '—'}</b></div><div><span>Attendance</span><b>${ar !== null ? ar + '%' : '—'}</b></div></div>
    ${risk ? `<div class="pill warn">${risk} trainee${risk > 1 ? 's' : ''} to watch</div>` : ''}</a>
    <div class="gtools"><a class="btn" href="#/group/${g.id}/students">${ic('users')} Trainees</a><a class="btn" href="#/group/${g.id}/students/new">${ic('user-plus')} Add</a></div></section>`; }).join('')}</div>
  ${archivedCard()}`;
}
function vGroup(g) {
  return vGroupTabs(g);
  const studs = roster(g), m = g.marks || {}, ar = attendanceRate(g), cc1 = ccAvg(g, 'cc1'), cc2 = ccAvg(g, 'cc2'), pr = g.profile || {};
  return `${back('#/groups', 'Groups')}
  ${head(esc(g.filiere) + ' · ' + esc(g.niveau) + ' ' + esc(g.annee), esc(g.code), `<span class="tag" style="--c:${esc(g.color)}">${esc(g.moduleCode || g.module)}</span>`)}
  <div class="kpis"><div class="kpi"><span>Hours</span><b>${doneHours(g)}<small>/${g.hours}</small></b>${progBar(pct(g))}</div><div class="kpi"><span>Attendance</span><b>${ar !== null ? ar + '%' : '—'}</b></div><div class="kpi"><span>CC1 avg</span><b>${cc1 !== null ? cc1.toFixed(1) : '—'}</b></div><div class="kpi"><span>CC2 avg</span><b>${cc2 !== null ? cc2.toFixed(1) : '—'}</b></div></div>
  <div class="actions"><a class="btn primary" href="#/group/${g.id}/students">${ic('users')} Edit trainees</a><a class="btn" href="#/insights/${g.id}">${ic('chart-line')} Insights</a><a class="btn" href="#/lessons/${g.id}">${ic('presentation')} Lessons</a><a class="btn" href="#/tests/${g.id}">${ic('certificate')} Tests</a><a class="btn" href="#/grading/${g.id}">${ic('clipboard-check')} Grading</a><a class="btn" href="#/messages/${g.id}">${ic('message')} Messages</a><a class="btn" href="#/report/module/${g.id}">${ic('file-text')} Rapport de fin de module</a></div>
  ${etabs().length > 1 ? `<div class="filters"><label class="sub">Establishment</label><select data-act="getab" data-g="${esc(g.id)}">${etabs().map(e => `<option value="${esc(e.id)}" ${etabOf(g).id === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></div>` : ''}
  ${card('Sessions', `<div class="list">${g.sessions.map(s => { const [c, l] = sessStatus(s); return `<a class="row" href="#/group/${g.id}/s/${s.n}"><span class="n">S${s.n}</span><span class="t"><b>${esc(s.title)}</b><span class="muted">${s.doneDate ? 'Done ' + fmt(s.doneDate) : fmt(s.plannedDate)}${assessFor(g, s.n).length ? ' · ' + assessFor(g, s.n).map(a => a.type).join(' + ') : ''}${s.reflection ? ' · reflection ✓' : ''}</span></span><span class="pill ${c}">${l}</span></a>`; }).join('')}</div>`)}
  ${card(`Trainees <span class="muted">(${studs.length})</span>`, studs.length ? studs.map((s, i) => { const k = m[s.id] || {}, a = absCount(g, s.id), b = ((g.badges || {})[s.id] || []).length; return `<a class="st" href="#/group/${g.id}/t/${encodeURIComponent(s.id)}"><span class="no">${i + 1}</span>${avatar(s)}<span class="t">${esc(s.name)}${k.level ? `<span class="muted"> · ${esc(k.level)}</span>` : ''}</span>${b ? `<span class="pill">${ic('trophy')} ${b}</span>` : ''}${a ? `<span class="pill ${a >= 3 ? 'late' : ''}">${a} abs</span>` : ''}${k.cc1 !== undefined ? `<span class="pill">${esc(k.cc1)}</span>` : ''}${ic('chevron-right')}</a>`; }).join('') : empty("Send me the list and I'll add the trainees."), `<span class="stools"><a class="btn" href="#/group/${g.id}/students/new" aria-label="Add a trainee">${ic('user-plus')}</a><a class="btn" href="#/group/${g.id}/students" aria-label="Edit the list">${ic('pencil')}</a></span>`, 'tight')}
  ${moduleCard(g)}
  ${card('More for this group', `<div class="actions"><a class="btn" href="#/seats/${g.id}">${ic('grid-dots')} Seating plan</a><a class="btn" href="#/appr/${g.id}">${ic('pencil')} Appréciations</a><a class="btn" href="#/cards/${g.id}">${ic('file-text')} Report cards</a><a class="btn" href="#/cert/${g.id}">${ic('certificate')} Certificate</a><a class="btn" href="#/ref/${g.id}">${ic('list-check')} Programme coverage</a><a class="btn" href="#/copycourse/${g.id}">${ic('copy-plus')} Copy the course</a><a class="btn" href="#/messages/${g.id}">${ic('brand-whatsapp')} Weekly recap</a></div>`)}
  ${traineePageCard(g)}
  ${shareCard(g)}
  ${card('Weekly lessons', `<p class="sub">${g.autoLessons ? 'Course plan agreed: every Saturday Claude builds the lessons of the coming week for this group, with the fiches. You get a notification; if a warm-up picture is needed you get its prompt.' : 'Claude builds lessons when you ask. Turn this on once the course plan of this group is agreed.'}</p><div class="actions"><button class="${g.autoLessons ? 'primary' : ''}" data-act="autoles" data-g="${esc(g.id)}">${ic(g.autoLessons ? 'check' : 'sparkles')} ${g.autoLessons ? 'Automatic every Saturday: ON' : 'Build lessons automatically every Saturday'}</button></div>`)}
  ${card('Filière profile', (pr.jobs || pr.vocab || pr.situations) ? `${pr.jobs ? `<p><b>Jobs</b><br>${pr.jobs.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</p>` : ''}${pr.situations ? `<p><b>Workplace situations</b><br>${pr.situations.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</p>` : ''}${pr.vocab ? `<p><b>Key vocabulary</b><br>${pr.vocab.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</p>` : ''}` : empty('Claude will add the jobs, situations and vocabulary of this filière.'))}
  ${card('Assessments', `<div class="list">${g.assessments.map(a => `<a class="row" href="${a.type === 'Diagnostic' ? `#/grading/${g.id}/${a.type}` : `#/tests/${g.id}/${a.type}`}"><span class="n">${ic(a.type === 'EFM' ? 'certificate' : a.type === 'Diagnostic' ? 'zoom-check' : 'clipboard-check')}</span><span class="t"><b>${esc(a.type)}${a.format ? ' · ' + esc(a.format) : ''}</b><span class="muted">${esc(a.covers || '')} · ${a.doneDate ? 'done ' + fmt(a.doneDate) : fmt(a.plannedDate)}${a.type === 'EFM' && a.plannedDate ? ' · proposal due ' + fmt(addDays(a.plannedDate, -20)) : ''}</span></span><span class="pill ${a.doneDate ? 'done' : ''}">${a.doneDate ? 'Done' : 'Coming'}</span></a>`).join('')}</div>`)}`;
}
function vTrainee(g, s) {
  const k = (g.marks || {})[s.id] || {}, a = absCount(g, s.id), late = g.sessions.reduce((x, y) => x + latesOf(y).filter(i => i === s.id).length, 0), p = (g.participation || {})[s.id] || 0;
  const held = g.sessions.filter(x => x.doneDate), badges = (g.badges || {})[s.id] || [];
  const prog = [['Diag', k.diag != null && k.diag !== '' ? k.diag / 50 * 100 : null], ['CC1', k.cc1 != null && k.cc1 !== '' ? k.cc1 * 5 : null], ['CC2', k.cc2 != null && k.cc2 !== '' ? k.cc2 * 5 : null], ['EFM', k.efm != null && k.efm !== '' ? k.efm * 2.5 : null]];
  return `${back('#/group/' + g.id, g.code)}
  <div class="profile">${avatar(s, 'xl')}<div><h1>${esc(s.name)}</h1><div class="sub">${esc(g.code)} · CEF ${esc(s.cef || 'to add')} · ZipGrade ${esc(s.zipgradeId || '—')}</div><div class="actions"><a class="btn" href="#/group/${g.id}/students/${encodeURIComponent(s.id)}">${ic('pencil')} Edit</a><a class="btn" href="#/cards/${g.id}/${encodeURIComponent(s.id)}">${ic('file-text')} Report card</a>${s.tel ? `<a class="btn" href="https://wa.me/${waNum(s.tel)}" target="_blank" rel="noopener">${ic('brand-whatsapp')} WhatsApp</a>` : ''}<button class="danger" data-act="sdel" data-g="${esc(g.id)}" data-id="${esc(s.id)}">${ic('trash')} Remove</button></div></div></div>
  <div class="kpis"><div class="kpi"><span>Level</span><b>${esc(k.level || '—')}</b></div><div class="kpi"><span>Absences</span><b>${a}</b></div><div class="kpi"><span>Late</span><b>${late}</b></div><div class="kpi"><span>Participation</span><b>${p > 0 ? '+' : ''}${p}</b></div></div>
  ${a >= 3 ? `<div class="card warnbox">${ic('alert-triangle')} ${a} absences. <a href="#/messages/${g.id}/absence/${encodeURIComponent(s.id)}">Draft a note for the surveillant général</a></div>` : ''}
  ${card('Progress', lineChart(prog.map(x => x[1]), prog.map(x => x[0])) + '<p class="sub">Diagnostic /50, CC /20, EFM /40, shown as %.</p>')}
  ${card('Marks', `<div class="kvrow"><span>Diagnostic /50</span><b>${esc(k.diag ?? '—')}</b></div><div class="kvrow"><span>CC1 /20</span><b>${esc(k.cc1 ?? '—')}</b></div><div class="kvrow"><span>CC2 /20</span><b>${esc(k.cc2 ?? '—')}</b></div><div class="kvrow"><span>EFM /40</span><b>${esc(k.efm ?? '—')}</b></div>`, `<a class="link" href="#/grading/${g.id}">Grade ${ic('chevron-right')}</a>`)}
  ${writingCard(g, s)}
  ${card('Attendance', `<div class="dots">${g.sessions.map(x => `<span class="${!x.doneDate ? 'na' : (x.absents || []).includes(s.id) ? 'abs' : latesOf(x).includes(s.id) ? 'lat' : 'pre'}">S${x.n}</span>`).join('')}</div><div class="sub">${held.length ? `${held.length - a}/${held.length} sessions attended` : 'No session held yet'}</div>`)}
  ${card('Badges', `${badges.length ? `<div class="badges">${badges.map(b => `<span class="bdg">${ic((BADGES[b.b] || BADGES.effort)[0])}${esc((BADGES[b.b] || BADGES.effort)[1])}<em>${esc(fmt(b.d))}</em></span>`).join('')}</div>` : empty('No badge yet.')}<div class="actions">${Object.entries(BADGES).map(([kk, v]) => `<button data-act="badge" data-g="${esc(g.id)}" data-s="${esc(s.id)}" data-b="${kk}">${ic(v[0])} ${v[1]}</button>`).join('')}</div>`)}
  ${card('Notes', `<form id="noteForm" data-g="${esc(g.id)}" data-s="${esc(s.id)}"><textarea name="note" rows="2" placeholder="Strong in role-plays, needs work on the passive">${esc(((g.notes || {})[s.id]) || '')}</textarea><div class="actions"><button class="primary" type="submit">Save note</button></div></form>`)}`;
}
function vSession(g, s) {
  const [c, l] = sessStatus(s), as = assessFor(g, s.n), studs = roster(g), r = s.reflection || {};
  return `${back('#/group/' + g.id, g.code)}
  ${head(`${tag(g)}${s.doneDate ? 'Done ' + fmt(s.doneDate) : fmt(s.plannedDate)}${s.plannedTime ? ' · ' + esc(s.plannedTime) : ''}${isTeams(s) ? ' · Teams (online)' : s.room ? ' · room ' + esc(s.room) : ''}`, `S${s.n} · ${esc(s.title)}`, `<span class="pill ${c}">${l}</span>`)}
  ${as.length ? `<div class="card warnbox">${ic('clipboard-check')} ${as.map(a => `${a.type}${a.format ? ' (' + a.format.toLowerCase() + ')' : ''} · covers ${a.covers}`).join(' · ')}</div>` : ''}
  ${card('Objective', esc(s.objective))}
  ${teamsCard(g, s)}
  <div class="actions">
    ${!s.doneDate ? `<a class="btn primary" href="#/class/${g.id}/${s.n}">${ic('player-play')} Start class</a>` : ''}
    ${quizPool(g, s.n).length ? `<button class="btn" data-act="quiz" data-g="${esc(g.id)}" data-n="${s.n}">${ic('bulb')} Revision quiz</button>` : ''}
    ${s.lessonFileId || s.lessonUrl ? lessonBtn(g, s, 'btn', 'Open lesson' + (s.lessonFileId && offlineKeys.has(s.lessonFileId) ? ' · offline' : '')) : `<button class="btn" data-act="ask" data-t="${esc(`Build ${g.code} session ${s.n}: ${s.title}`)}" data-g="${esc(g.id)}">${ic('sparkles')} Ask Claude to build it</button>`}
    <a class="btn" href="#/fiche/${g.id}/${s.n}">${ic('printer')} Printable fiche</a>
  </div>
  ${card('Materials', `<div class="brief">${materials(g, s).map(m => { const k = `${g.id}-${s.n}-${m.k}`; return `<button class="chk ${briefDone()[k] ? 'on' : ''}" data-act="brief" data-k="${esc(k)}"><span class="box">${ic('check')}</span>${esc(m.t)}</button>`; }).join('')}</div>`)}
  ${s.doneDate ? card('Report', `Taught on <b>${fmt(s.doneDate)}</b> · ${s.doneHours ?? s.hours} h · ${(s.absents || []).length} absent${(s.absents || []).length ? ': ' + s.absents.map(id => esc(student(g, id)?.name || id)).join(', ') : ''}${latesOf(s).length ? ` · ${latesOf(s).length} late` : ''}${s.contentDone ? `<p class="sub">${esc(s.contentDone)}</p>` : ''}<div class="actions"><button data-act="undo">Undo</button></div>`)
    : card('Report', `<form id="doneForm"><div class="grid2"><div><label>Date</label><input type="date" name="date" value="${s.plannedDate && s.plannedDate <= today() ? s.plannedDate : today()}"></div><div><label>Hours</label><input type="number" step="0.5" name="hours" value="${s.hours}"></div></div>
      ${studs.length ? `<label>Absent trainees</label><div class="checks">${studs.map(st => `<label><input type="checkbox" name="abs" value="${esc(st.id)}" ${(s.absents || []).includes(st.id) ? 'checked' : ''}>${esc(st.name)}</label>`).join('')}</div>` : ''}
      <label>What was done (optional)</label><input name="content" placeholder="As planned"><div class="actions"><button class="primary" type="submit">${ic('check')} Mark as taught</button></div></form>
      <div class="replan">${ic('calendar-off')} Session cancelled? <button data-act="replan" data-g="${esc(g.id)}" data-n="${s.n}">Move it and the next ones one week later</button></div>`)}
  ${dictateCard(g, s)}
  ${hwCard(g, s)}
  ${listenCard(g, s)}
  ${speakCard(g, s)}
  ${fbCard(g, s)}
  ${catchCard(g, s)}
  ${card('Reflection', `<form id="reflForm" data-g="${esc(g.id)}" data-n="${s.n}"><label>What worked</label><div class="chips">${['Role-play', 'Game', 'Reading', 'Grammar practice', 'Writing', 'Vocabulary'].map(x => `<label class="chipc"><input type="checkbox" name="worked" value="${x}" ${(r.worked || []).includes(x) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>
    <label>To repeat or reinforce next time</label><div class="chips">${['Grammar point', 'Vocabulary', 'Instructions', 'Timing', 'Pronunciation', 'Writing task'].map(x => `<label class="chipc"><input type="checkbox" name="repeat" value="${x}" ${(r.repeat || []).includes(x) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>
    <label>Note for Claude (optional)</label><input name="note" value="${esc(r.note || '')}" placeholder="They loved the game; the passive needs more practice"><div class="actions"><button class="primary" type="submit">Save reflection</button><span class="sub">Claude adapts the next lesson to it.</span></div></form>`)}
  ${card('Fiche de préparation <span class="muted">(French · for the DP)</span>', `<p><b>Objectif opérationnel :</b> ${esc(s.objectifFr || s.objective)}</p>${prepTable(s)}`)}`;
}
function vFiche(g, s) {
  return `<div class="noprint">${back(`#/group/${g.id}/s/${s.n}`, 'S' + s.n)}<div class="actions"><button class="primary" onclick="window.print()">${ic('printer')} Print / save as PDF</button></div></div>
  <div class="doc"><section class="page"><div class="part">Fiche de préparation de séance</div><h2>${esc(g.code)} · Séance ${s.n}</h2>
  <div class="kv"><div><span>Filière / Groupe</span>${esc(g.filiereCode)} · ${esc(g.code)}</div><div><span>Module</span>${esc(g.module)}</div><div><span>Date</span>${fmtFr(s.doneDate || s.plannedDate)}</div><div><span>Durée</span>${s.hours} h</div><div><span>Modalité</span>${isTeams(s) ? 'À distance (Microsoft Teams)' : 'Présentiel'}</div><div><span>Espace</span>${esc(isTeams(s) ? 'Classe virtuelle Microsoft Teams' : s.prep?.espace || '')}</div><div><span>Équipements</span>${esc(s.prep?.supports || '')}</div></div>
  <p class="small"><b>Objectif opérationnel :</b> ${esc(s.objectifFr || s.objective)}</p>${prepTable(s)}<div class="fsign"><div class="sign">Visa du Directeur Pédagogique : ______________________</div>${trainerSign()}</div></section></div>`;
}

/* ---------- 4 · Live class tracker ---------- */
let liveTick = null;
const liveState = () => ls.get(LS.live, null);
const STEP_EN = { 'Mise en train': 'Warm-up', 'Objectifs et plan': 'Objectives and plan', 'Vocabulaire': 'Vocabulary', 'Compréhension écrite': 'Reading', 'Lecture': 'Reading', 'Grammaire': 'Grammar', 'Fonctions langagières': 'Functions', 'Expression orale': 'Speaking role-play', 'Production': 'Writing / production', 'Jeu': 'Game', 'Quiz de sortie': 'Exit quiz', 'Prochaine séance': 'Next session and homework' };
function steps(s) { return (s.prep?.phases || []).flatMap(ph => ph.steps.map(st => ({ label: STEP_EN[st.label] || st.label, minutes: st.minutes || 0 }))); }
function vClassPick() {
  const list = []; for (const g of liveGroups()) for (const s of g.sessions) if (!s.doneDate) list.push({ g, s });
  list.sort((a, b) => (a.s.plannedDate || '9').localeCompare(b.s.plannedDate || '9'));
  const f = nextSession()[0];
  return `${head('Live classroom tracker', 'Class')}
  ${f ? `<a class="hero" href="#/class/${f.g.id}/${f.s.n}" style="--c:${esc(f.g.color)}"><div class="sub">Next · ${esc(fmt(f.s.plannedDate))} · ${esc(f.s.plannedTime || '')} · ${esc(placeOf(f.g, f.s))}</div><div class="big">${esc(f.g.code)} · S${f.s.n}</div><div class="sub">${esc(f.s.title)}</div><span class="herobtn">${ic('player-play')} Start</span></a>` : ''}
  ${card('Other sessions', `<div class="list">${list.slice(0, 12).map(({ g, s }) => `<a class="row" href="#/class/${g.id}/${s.n}"><span class="n">S${s.n}</span><span class="t"><b>${esc(g.code)} · ${esc(s.title)}</b><span class="muted">${esc(fmt(s.plannedDate))}</span></span>${ic('player-play')}</a>`).join('')}</div>`)}`;
}
function vClass(g, s) {
  let L = liveState();
  if (!L || L.g !== g.id || L.n !== s.n) { L = { g: g.id, n: s.n, i: 0, start: null, elapsed: 0, absents: s.absents || [], lates: s.lates || [], picked: null, pairs: null, size: 2 }; ls.set(LS.live, L); }
  L.lates = L.lates || [];
  const st = steps(s), cur = st[L.i] || { label: 'Session', minutes: 0 }, studs = roster(g), picked = L.picked && student(g, L.picked);
  const pres = studs.length - L.absents.length;
  return `${back('#/group/' + g.id + '/s/' + s.n, 'S' + s.n)}
  ${head(`${tag(g)}S${s.n} · ${esc(s.title)}`, 'Live class', `<span class="pill">${L.i + 1}/${st.length}</span>`)}
  ${classSteps(g, s, L)}
  ${isTeams(s) ? teamsLive(g, s) : ''}
  <div class="cards2">${listenCard(g, s)}${speakCard(g, s, L.absents)}</div>
  <div class="liveacts">${quizPool(g, s.n).length ? `<button class="btn wide present quizbtn" data-act="quiz" data-g="${esc(g.id)}" data-n="${s.n}">${ic('bulb')} Revision quiz · 5 min</button>` : ''}${(() => { const ra = remedialFor(g); return ra ? `<button class="btn wide present quizbtn" data-act="remedial" data-g="${esc(g.id)}" data-t="${ra.type}">${ic('bulb')} Remedial quiz · ${ra.type}</button>` : ''; })()}${lessonBtn(g, s, 'btn primary wide present', 'Present the lesson')}${(s.bank || []).length ? `<button class="btn wide present" data-act="exitticket" data-g="${esc(g.id)}" data-n="${s.n}">${ic('list-check')} Exit ticket · 3 questions</button>` : ''}<a class="btn wide present" href="#/livequiz/${g.id}/${s.n}">${ic('bolt')} Live quiz on their phones</a></div>
  <div class="live">
    <div class="card center timercard"><div class="sub">${esc(cur.label)}</div><div class="num xl" id="timer">--:--</div>${progBar(0, 'orange" id="tbarw')}<div class="sub">${st[L.i + 1] ? 'Next: ' + esc(st[L.i + 1].label) + ' · ' + st[L.i + 1].minutes + ' min' : 'Last step'}</div>
      <div class="actions center"><button class="round" data-act="lprev" aria-label="Previous step">${ic('player-skip-back')}</button><button class="go" data-act="lgo">${L.start ? 'Pause' : 'Start'}</button><button class="round" data-act="lnext" aria-label="Next step">${ic('player-skip-forward')}</button></div></div>
    <div class="card pick">${picked ? avatar(picked, 'lg') : `<span class="av lg">${ic('dice')}</span>`}<div class="t"><div class="sub">Picked trainee</div><b>${picked ? esc(picked.name) : 'Tap to pick'}</b></div><button class="round" data-act="lpick" aria-label="Pick a trainee">${ic('refresh')}</button>${picked ? `<button class="primary" data-act="part" data-g="${esc(g.id)}" data-s="${esc(picked.id)}" data-v="1">+1</button>` : ''}</div>
    <div class="card"><div class="ctitle"><h3>Groups</h3><div class="seg">${[2, 3, 4].map(n => `<button class="${(L.size || 2) === n ? 'on' : ''}" data-act="lsize" data-v="${n}">${n === 2 ? 'Pairs' : 'Groups of ' + n}</button>`).join('')}</div></div>
      ${L.pairs ? `<div class="pairs">${L.pairs.map((p, i) => `<span><em>${i + 1}</em>${p.map(id => esc(student(g, id)?.prenom || id)).join(' · ')}</span>`).join('')}</div>` : ''}<button class="wide" data-act="lpairs">${ic('users-group')} Make ${(L.size || 2) === 2 ? 'pairs' : 'groups'}</button>${g.seats && Object.keys(g.seats.map || {}).length ? `<button class="wide" data-act="seatpairs" data-g="${esc(g.id)}">${ic('grid-dots')} Pairs from neighbours</button><div id="seatPairs"></div>` : ''}</div>
  </div>
  <div class="ctitle"><h2>Attendance</h2><span class="sub">${pres} present · ${L.absents.length} absent · ${L.lates.length} late</span></div>
  <div class="card tight" id="att">${studs.length ? attGrid(g, s, L) : empty('No trainee list yet.')}</div>
  <div class="sticky"><button class="primary wide" data-act="lend">${ic('check')} End session · ${L.absents.length} absent · ${L.lates.length} late</button></div>`;
}
function liveTimer() {
  clearInterval(liveTick);
  const m = location.hash.match(/^#\/class\/([^/]+)\/(\d+)/); if (!m) return;
  const g = groupById(m[1]), s = g && g.sessions.find(x => x.n === +m[2]); if (!s) return;
  const upd = () => {
    const L = liveState(); if (!L) return; const cur = steps(s)[L.i]; if (!cur) return;
    const el = (L.elapsed || 0) + (L.start ? (Date.now() - L.start) / 1000 : 0), left = cur.minutes * 60 - el, a = Math.abs(Math.round(left));
    const t = $('#timer'), b = $('#tbarw');
    if (t) { t.textContent = `${left < 0 ? '+' : ''}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`; t.classList.toggle('over', left < 0); }
    if (b) b.firstElementChild.style.width = Math.min(100, el / (cur.minutes * 60 || 1) * 100) + '%';
  };
  upd(); liveTick = setInterval(upd, 1000);
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }


/* ---------- trainee list editor ---------- */
function vStudents(g, editId) {
  const list = roster(g);
  const form = (st) => `<form class="sform" data-g="${esc(g.id)}" data-id="${esc(st ? st.id : '')}">
    <div class="sgrid"><div><label>Nom (family name)</label><input name="nom" required value="${esc(st ? st.nom || '' : '')}" placeholder="ABDI" autocapitalize="characters"></div>
    <div><label>Prénom (first name)</label><input name="prenom" required value="${esc(st ? st.prenom || '' : '')}" placeholder="Imane"></div>
    <div><label>CEF (optional)</label><input name="cef" value="${esc(st ? st.cef || '' : '')}" inputmode="numeric" placeholder="13 digits"></div>
    <div><label>Phone (WhatsApp, optional)</label><input name="tel" type="tel" value="${esc(st ? st.tel || '' : '')}" placeholder="06…"></div>
    <div><label>Arrived on (only if after the start)</label><input name="joined" type="date" value="${esc(st ? st.joined || '' : '')}"></div></div>
    <p class="sub">Sessions and homework before the arrival date don't count for this trainee (attendance, trainee page, reports).</p>
    <div class="actions"><button class="primary" type="submit">${ic('check')} ${st ? 'Save changes' : 'Add trainee'}</button>${st ? `<a class="btn" href="#/group/${g.id}/students">Cancel</a><button type="button" class="danger" data-act="sdel" data-g="${esc(g.id)}" data-id="${esc(st.id)}">${ic('trash')} Remove</button>` : ''}</div></form>`;
  return `${back('#/group/' + g.id, g.code)}${head(`${list.length} trainees · sorted A–Z`, 'Trainees')}
  <div class="seg chipsbar">${liveGroups().map(x => `<a class="${x.id === g.id ? 'on' : ''}" href="#/group/${x.id}/students">${esc(x.code)}</a>`).join('')}</div>
  ${card(`${ic('user-plus')} Add a trainee`, form(null), '', 'addcard')}
  ${card(`List <span class="muted">(${list.length})</span>`, list.map((st, i) => editId === st.id ? `<div class="sedit"><span class="no">${i + 1}</span>${form(st)}</div>`
    : `<div class="st"><span class="no">${i + 1}</span>${avatar(st)}<span class="t">${esc(st.name)}<span class="sub"> · CEF ${esc(st.cef || '—')}</span></span><span class="stools"><a class="btn" href="#/group/${g.id}/students/${encodeURIComponent(st.id)}" aria-label="Edit ${esc(st.name)}">${ic('pencil')}</a><button class="danger" data-act="sdel" data-g="${esc(g.id)}" data-id="${esc(st.id)}" aria-label="Remove ${esc(st.name)}">${ic('trash')}</button></span></div>`).join('') || empty('No trainee yet. Add them above, or put the class list in Drive › OFPPT Hub › My uploads.'), '', 'tight')}
  ${(g.removed || []).length ? card(`${ic('trash')} Removed trainees <span class="muted">(${g.removed.length})</span>`, g.removed.map(st => `<div class="st">${avatar(st)}<span class="t">${esc(st.name)}<span class="sub"> · removed ${esc(fmt(st.removedAt))}</span></span><button data-act="srestore" data-g="${esc(g.id)}" data-id="${esc(st.id)}">${ic('refresh')} Restore</button></div>`).join('') + '<p class="sub">Restored trainees get back their attendance, marks, homework and their trainee page.</p>', '', 'tight') : ''}
  ${card('Replace the whole list', `<p class="sub">Put the official class list (Excel, CSV or a photo) in <b>Drive › OFPPT Hub › My uploads</b>, or send it here. Claude replaces the list and keeps attendance and marks.</p><button class="btn" data-act="ask" data-t="${esc(`Class list for ${g.code}`)}" data-g="${esc(g.id)}">${ic('upload')} Send a class list</button>`)}`;
}

/* ---------- 5 · Grading ---------- */
const RUBRIC = [['content', 'Content and relevance'], ['organisation', 'Organisation and timing'], ['language', 'Grammar and vocabulary'], ['delivery', 'Voice, pronunciation, fluency'], ['nonverbal', 'Body language and notes']];
const MAX = { Diagnostic: 50, CC1: 20, CC2: 20, EFM: 40 };
const SPEECH_RUB = [['delivery', 'Voice: pace, volume, pauses', 4], ['nonverbal', 'Eye contact and body', 4], ['organisation', 'Structure: hook, points, signposting, close', 4], ['language', 'Language: words and grammar', 4], ['content', 'Content and timing', 2], ['question', 'Answering the question', 2]];
const rubricOf = (g, k) => { const a = g && g.assessments.find(x => markKey(x.type) === k); return a && a.speakGrid ? SPEECH_RUB : RUBRIC.map(r => [r[0], r[1], 4]); };
const markKey = t => ({ Diagnostic: 'diag', CC1: 'cc1', CC2: 'cc2', EFM: 'efm' })[t];
function vGrading(gid, type, sid) {
  const g = gid ? groupById(gid) : liveGroups()[0]; if (!g) return empty('No group yet.');
  const a = g.assessments.find(x => x.type === type) || g.assessments.find(x => x.type !== 'Diagnostic' && !x.doneDate) || g.assessments[1];
  const k = markKey(a.type), max = MAX[a.type], studs = roster(g), m = g.marks || {}, oral = a.format === 'Oral';
  const vals = studs.map(s => (m[s.id] || {})[k]).filter(v => v !== undefined && v !== null && v !== '').map(Number);
  const avg = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : null, pass = vals.filter(v => v >= max / 2).length;
  const sel = sid ? student(g, sid) : (oral ? studs.find(s => (m[s.id] || {})[k] == null) || studs[0] : null);
  const rub = sel ? ((m[sel.id] || {})[k + 'Rubric'] || {}) : {};
  const below = studs.filter(s => { const v = (m[s.id] || {})[k]; return v != null && v !== '' && Number(v) < max / 2; });
  return `${head('Marks, rubrics and analysis', 'Grading')}
  <div class="filters"><select data-act="gsel" aria-label="Group">${liveGroups().map(x => `<option value="${esc(x.id)}" ${x.id === g.id ? 'selected' : ''}>${esc(x.code)}</option>`).join('')}</select>
    <div class="seg">${g.assessments.map(x => `<a class="${x.type === a.type ? 'on' : ''}" href="#/grading/${g.id}/${x.type}">${x.type}</a>`).join('')}</div></div>
  <div class="kpis"><div class="kpi"><span>Average /${max}</span><b>${avg !== null ? avg.toFixed(1) : '—'}</b></div><div class="kpi"><span>Graded</span><b>${vals.length}/${studs.length}</b></div><div class="kpi"><span>Passed</span><b>${vals.length ? pass + '/' + vals.length : '—'}</b></div><div class="kpi"><span>Date</span><b class="sm">${esc(fmt(a.doneDate || a.plannedDate))}</b></div></div>
  <div class="gradegrid">
    ${card('Trainees', studs.map(s => { const v = (m[s.id] || {})[k]; const ab = (m[s.id] || {})[k + 'Abs']; return `<a class="st ${sel && sel.id === s.id ? 'sel' : ''}" href="#/grading/${g.id}/${a.type}/${encodeURIComponent(s.id)}">${avatar(s)}<span class="t">${esc(s.name)}</span><span class="pill ${ab ? '' : v == null || v === '' ? 'warn' : Number(v) >= max / 2 ? 'done' : 'late'}">${ab && (v == null || v === '') ? 'Absent' : v == null || v === '' ? 'To grade' : esc(v) + '/' + max}</span></a>`; }).join('') || empty('No trainees.'), '', 'tight')}
    ${sel ? card(`${avatar(sel)} ${esc(sel.name)}${(m[sel.id] || {})[k + 'Topic'] ? ` <span class="pill">Topic n° ${esc((m[sel.id] || {})[k + 'Topic'])}</span>` : ''}`, oral ? `<form id="rubForm" data-g="${esc(g.id)}" data-s="${esc(sel.id)}" data-k="${k}">${rubricOf(g, k).map(([rk, rl, mx]) => `<div class="crit"><div class="row2"><span>${rl}</span><b><output>${rub[rk] ?? 0}</output>/${mx}</b></div><div class="seg full">${[...Array(mx + 1).keys()].map(n => `<label><input type="radio" name="${rk}" value="${n}" ${(rub[rk] ?? -1) == n ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>`).join('')}
        <div class="total"><span>Total</span><b id="rubTotal">${rubricOf(g, k).reduce((x, [rk]) => x + (Number(rub[rk]) || 0), 0)}/20</b></div><label>Feedback</label><textarea name="fb" rows="2" placeholder="Clear ideas, work on eye contact">${esc((m[sel.id] || {})[k + 'Feedback'] || '')}</textarea><div class="actions"><button class="primary" type="submit">Save mark</button></div></form>`
      : `${a.paper ? `<a class="btn" style="margin-bottom:10px" href="#/sheet/${g.id}/${a.type}/${encodeURIComponent(sel.id)}">${ic('pencil')} ${(m[sel.id] || {})[k + 'Scan'] ? 'See, edit or delete the answer sheet' : 'Enter the answer sheet by hand'}</a>` : ''}<form id="markForm" data-g="${esc(g.id)}" data-s="${esc(sel.id)}" data-k="${k}">${OMR.planOf(a).writing && a.type !== 'Diagnostic' ? `<label>Writing /${OMR.planOf(a).writing}${(m[sel.id] || {})[k + 'Mcq'] != null ? ` · questions ${(m[sel.id] || {})[k + 'Mcq']} / ${OMR.nQ(OMR.planOf(a)) * OMR.planOf(a).pts}` : ''}</label><input type="number" step="0.5" min="0" max="${OMR.planOf(a).writing}" name="w" value="${esc((m[sel.id] || {})[k + 'Writing'] ?? '')}">` : ''}<label>Mark /${max}</label><input type="number" step="0.25" min="0" max="${max}" name="v" value="${esc((m[sel.id] || {})[k] ?? '')}"><div class="actions"><button class="primary" type="submit">Save mark</button>${(m[sel.id] || {})[k + 'Scan'] ? `<a class="btn" href="#/corrected/${g.id}/${a.type}/${encodeURIComponent(sel.id)}">${ic('file-text')} Corrected sheet</a>` : ''}</div></form>`) : card('How marks arrive', `<p>${oral ? 'Oral test: tap a trainee and score the 5 criteria (0–4 each).' : 'Written tests: scan the answer sheets (Tests › Scan the sheets) and every mark fills in automatically, with the question analysis. You can also tap a trainee to type a mark.'}</p><a class="btn" href="#/scan/${g.id}/${a.type}">${ic('camera')} Scan the sheets</a>`)}
    ${card(`${ic('world')} Trainee page`, `<p class="sub">${a.published ? 'Trainees see their mark and feedback of this test on their page.' : 'Marks of this test are hidden from trainees.'}</p><div class="actions"><button class="${a.published ? '' : 'primary'}" data-act="tpub" data-g="${esc(g.id)}" data-t="${a.type}">${ic(a.published ? 'eye' : 'send')} ${a.published ? 'Hide the marks' : 'Publish the marks'}</button></div>`)}
    ${card('Analysis', `<a class="btn wide" href="#/analysis/${g.id}/${a.type}">${ic('chart-line')} Full results analysis</a>${a.analysis ? `${a.analysis.skills ? Object.entries(a.analysis.skills).map(([n, v]) => `<div class="row2"><span>${esc(n)}</span><span>${v}%</span></div>${progBar(v, v < 55 ? 'orange' : '')}`).join('') : ''}${a.analysis.hardest ? `<p class="sub">Hardest questions</p>${a.analysis.hardest.map(h => `<div class="row2"><span>${esc(h.q)}</span><span class="pill late">${h.p}%</span></div>`).join('')}` : ''}` : `<p class="sub">Skill and question analysis appears after scanning.</p>`}
      ${below.length ? `<div class="warnbox card">${below.length} below ${max / 2}: ${below.map(s => esc(s.prenom || s.name)).join(', ')}</div><button class="btn wide" data-act="ask" data-t="${esc(`Prepare a revision sheet for ${g.code} ${a.type} for: ${below.map(s => s.name).join(', ')}`)}" data-g="${esc(g.id)}">${ic('sparkles')} Ask Claude for a revision sheet</button>` : ''}`)}
  </div>`;
}

/* ---------- 6 · Insights ---------- */
function vInsights(gid) {
  const totalH = liveGroups().reduce((a, g) => a + doneHours(g), 0), plannedH = liveGroups().reduce((a, g) => a + g.hours, 0);
  const sess = liveGroups().reduce((a, g) => a + g.sessions.filter(s => s.doneDate).length, 0);
  const gs = gid ? [groupById(gid)].filter(Boolean) : liveGroups();
  return `${head('Teaching statistics', 'Insights', gid ? `<a class="link" href="#/insights">All groups ${ic('chevron-right')}</a>` : '')}
  <div class="kpis"><div class="kpi"><span>Hours taught</span><b>${totalH}<small>/${plannedH}</small></b>${progBar(pctOf(totalH, plannedH))}</div><div class="kpi"><span>Sessions done</span><b>${sess}</b></div><div class="kpi"><span>Groups</span><b>${liveGroups().length}</b></div><div class="kpi"><span>Trainees</span><b>${allStudents().length}</b></div></div>
  ${gs.map(g => { const att = g.sessions.map(s => sessionAttendance(g, s)), lv = {}; for (const s of roster(g)) { const l = ((g.marks || {})[s.id] || {}).level || '—'; lv[l] = (lv[l] || 0) + 1; } const risk = atRisk(g);
    return `<h2>${tag(g)} ${esc(g.module)}</h2><div class="cards2">
    ${card('Attendance per session', lineChart(att, g.sessions.map(s => 'S' + s.n)))}
    ${card('CC averages /20', `<div class="vbars">${['cc1', 'cc2'].map(k => { const v = ccAvg(g, k); return `<div><i style="height:${v !== null ? v * 5 : 2}%"></i><b>${v !== null ? v.toFixed(1) : '—'}</b><span>${k.toUpperCase()}</span></div>`; }).join('')}<div><i style="height:${ccAvg(g, 'efm') !== null ? ccAvg(g, 'efm') * 2.5 : 2}%"></i><b>${ccAvg(g, 'efm') !== null ? ccAvg(g, 'efm').toFixed(1) : '—'}</b><span>EFM/40</span></div></div>`)}
    ${card('Levels (diagnostic)', Object.keys(lv).length ? Object.entries(lv).sort((a, b) => a[0].localeCompare(b[0])).map(([l, n]) => `<div class="row2"><span>${esc(l === '—' ? 'Not assessed' : l)}</span><span>${n}</span></div>${progBar(pctOf(n, roster(g).length))}`).join('') : empty('No diagnostic yet.'))}
    ${card('Needs attention', risk.length ? risk.map(r => `<a class="st" href="#/group/${g.id}/t/${encodeURIComponent(r.s.id)}">${avatar(r.s)}<span class="t">${esc(r.s.name)}</span><span class="pill late">${r.a >= 3 ? r.a + ' abs' : 'avg ' + r.avg.toFixed(1)}</span></a>`).join('') : empty('Nobody to flag.'), '', 'tight')}
    </div>`; }).join('')}`;
}

/* ---------- 7 · Resources ---------- */
let resFilter = 'all';
function vResources() {
  const j = ls.get(LS.docs, { documents: [], lessons: [] });
  const kind = m => /pdf/.test(m) ? ['PDF', 'pdf'] : /sheet|excel|csv/.test(m) ? ['XLS', 'xls'] : /word|document/.test(m) ? ['DOC', 'doc'] : /html/.test(m) ? ['WEB', 'web'] : /audio/.test(m) ? ['AUDIO', 'aud'] : ['FILE', 'file'];
  const isExam = n => /(^|[^a-z])(cc\d|efm|diag|zipgrade|key)/i.test(n);
  let files = [...(j.documents || []).map(f => ({ ...f, dp: true })), ...(j.lessons || []).map(f => ({ ...f, lesson: true }))];
  if (resFilter === 'dp') files = files.filter(f => f.dp && !isExam(f.name)); else if (resFilter === 'lessons') files = files.filter(f => f.lesson); else if (resFilter === 'exams') files = files.filter(f => isExam(f.name));
  const lessonsAll = liveGroups().flatMap(g => g.sessions.filter(s => s.lessonUrl || s.lessonFileId).map(s => ({ g, s }))), up = DATA.uploads || {};
  return `${head('Lessons, exams and documents · offline', 'Resources')}
  <div class="seg chipsbar">${[['all', 'All'], ['dp', 'For the DP'], ['lessons', 'Lessons'], ['exams', 'Exams']].map(([k, l]) => `<button class="${resFilter === k ? 'on' : ''}" data-act="rf" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="files">${files.map(f => { const [kl, kc] = kind(f.mime); return `<div class="file"><span class="fi ${kc}">${kl}</span><div class="t"><b>${esc(f.name)}</b><span class="sub">${new Date(f.modified).toLocaleDateString('en-GB')} · ${offlineKeys.has(f.id) ? 'offline ✓' : 'online'}${f.dp ? ' · FR' : ''}</span></div><div class="fa"><button data-act="opendoc" data-id="${esc(f.id)}" aria-label="Open">${ic('eye')}</button><button data-act="sharedoc" data-id="${esc(f.id)}" aria-label="Send">${ic('share')}</button></div></div>`; }).join('') || empty('Claude puts lessons, exams, the classeur, fiches, relevés and PV here.')}</div>
  ${resFilter === 'all' || resFilter === 'lessons' ? card('Lessons by session', `<div class="list">${lessonsAll.map(({ g, s }) => `<button class="row" data-act="lesson" data-g="${esc(g.id)}" data-n="${s.n}">${tag(g)}<span class="t"><b>S${s.n} · ${esc(s.title)}</b><span class="muted">${s.lessonFileId ? (offlineKeys.has(s.lessonFileId) ? 'opens in the app · offline ✓' : 'opens in the app') : 'online only'}</span></span>${ic('presentation')}</button>`).join('') || empty('None yet.')}</div>`) : ''}
  ${resFilter === 'all' ? card('My uploads', `<p class="sub">Put class lists, timetables, photos or any file for Claude in <b>Google Drive › OFPPT Hub › My uploads</b>. Claude checks it at 09:47, 12:47 and 19:47 (Mon–Sat) and on Saturday morning, then updates the hub. A warm-up picture for a lesson? Name it like “AA101 S5 picture”.</p>${up.folderId ? `<div class="actions"><a class="btn" href="https://drive.google.com/drive/folders/${esc(up.folderId)}" target="_blank" rel="noopener">${ic('folder-open')} Open My uploads in Drive</a></div>` : ''}<div class="list">${(up.seen || []).slice().reverse().slice(0, 12).map(x => `<div class="row"><span class="n">${ic('check')}</span><span class="t"><b>${esc(x.name)}</b><span class="muted">${esc(fmt((x.at || '').slice(0, 10)))}${x.result ? ' · ' + esc(x.result) : ''}</span></span></div>`).join('') || empty('Nothing processed yet.')}</div>`) : ''}`;
}

/* ---------- 8 · Admin (French documents for the DP) ---------- */
const REQUESTS = [['Demande d\'autorisation d\'absence', 'file-text'], ['Demande de matériel (vidéoprojecteur, haut-parleurs…)', 'presentation'], ['Ordre de mission / déplacement', 'map-pin'], ['Note de rattrapage de séance', 'calendar-off'], ['Compte rendu de conseil de classe', 'users'], ['Rapport de fin de module', 'certificate']];
function vAdmin() {
  const j = ls.get(LS.docs, { documents: [] }), cls = (j.documents || []).filter(f => /classeur/i.test(f.name));
  return `${head('Everything for the DP stays in French', 'Admin and DP')}
  <div class="cards2">
    ${dpCard()}
    ${card('État des heures réalisées', `<p class="sub">Hours taught per month, per group (French, signed, Excel).</p><div class="actions"><a class="btn primary" href="#/report/hours">${ic('clock')} This month</a></div>`)}
    ${card('Classeur pédagogique', `<p class="sub">Parts I–IV + annex, filled from your sessions. Always up to date.</p><div class="actions"><a class="btn primary" href="#/classeur">${ic('book')} Open classeur</a>${cls[0] ? `<button class="btn" data-act="opendoc" data-id="${esc(cls[0].id)}">${ic('file-text')} Latest PDF</button>` : ''}</div>`)}
    ${card('Deadlines (EFM)', liveGroups().map(g => { const e = g.assessments.find(x => x.type === 'EFM') || {}; return `<div class="row2"><span>${tag(g)}Proposal</span><b>${e.proposalSent ? '✓ ' + fmt(e.proposalSent) : esc(fmt(addDays(e.plannedDate, -20)))}</b></div><div class="row2"><span>${tag(g)}EFM</span><b>${esc(fmt(e.plannedDate))}</b></div>`; }).join('') + `<p class="sub">Proposal J-20 · copies and marks J+10 · results posted J+15.</p>`)}
  </div>
  ${card('Inspection, exports and year', `<div class="actions"><a class="btn primary" href="#/inspection">${ic('book')} Dossier d’inspection</a><a class="btn" href="#/exports">${ic('table')} Excel exports</a><a class="btn" href="#/year">${ic('calendar')} Year view</a><a class="btn" href="#/questions">${ic('help')} Trainees’ questions</a></div>`)}
  ${card('Reports for the DP', `<p class="sub">In French, signed, always up to date.</p><div class="actions"><a class="btn primary" href="#/report/week">${ic('file-text')} Weekly report</a>${liveGroups().map(g => `<a class="btn" href="#/report/module/${g.id}">${ic('certificate')} Fin de module · ${esc(g.code)}</a>`).join('')}</div>`)}
  ${card('Letters and requests', `<p class="sub">Tap one: Claude writes it in administrative French and puts it in Resources.</p><div class="reqs">${REQUESTS.map(([t, i]) => `<button class="req" data-act="ask" data-t="${esc('Prépare : ' + t)}">${ic(i)}<span>${esc(t)}</span></button>`).join('')}</div>`)}
  ${card('Conseil de classe · résumé', liveGroups().map(g => { const ar = attendanceRate(g), c1 = ccAvg(g, 'cc1'), risk = atRisk(g); return `<div class="conseil"><b>${esc(g.code)}</b> — Effectif : ${roster(g).length} · Assiduité : ${ar !== null ? ar + ' %' : '—'} · Moyenne CC1 : ${c1 !== null ? c1.toFixed(2) : '—'} · Avancement : ${doneHours(g)}/${g.hours} h${risk.length ? `<br><span class="sub">À suivre : ${risk.map(r => esc(r.s.name)).join(', ')}</span>` : ''}</div>`; }).join(''))}`;
}

/* ---------- 9 · Messages (prepared, never sent automatically) ---------- */
function templates(g, sid) {
  const out = [], tr = DATA.trainer.nom || '', cc = g.assessments.find(a => a.type.startsWith('CC') && !a.doneDate), efm = g.assessments.find(a => a.type === 'EFM') || {};
  const ns = g.sessions.find(s => !s.doneDate);
  const absentees = roster(g).map(s => ({ s, a: absCount(g, s.id) })).filter(x => x.a >= 3 && (!sid || x.s.id === sid));
  for (const x of absentees) out.push({ id: 'abs-' + x.s.id, to: 'Surveillant général', title: `Absences · ${x.s.name}`, text: `Bonjour,\n\nJe vous signale que le stagiaire ${x.s.name} (${g.code}${x.s.cef ? ', CEF ' + x.s.cef : ''}) cumule ${x.a} absences dans le module ${g.module}.\nMerci de bien vouloir prendre les mesures nécessaires.\n\nCordialement,\n${tr}\nFormateur d'anglais` });
  if (cc) out.push({ id: 'cc', to: `Stagiaires ${g.code}`, title: `Annonce ${cc.type}`, text: `Bonjour à tous,\n\nLe ${cc.type}${cc.format === 'Oral' ? ' (oral)' : ''} d'anglais aura lieu le ${fmtFr(cc.plannedDate)} à ${ns?.plannedTime || g.time || ''}, ${ns && isTeams(ns) && ns.n === cc.afterSession ? 'à distance sur Microsoft Teams (' + teamsLink(g, ns) + ')' : 'salle ' + (g.room || '')}.\nIl porte sur les séances ${cc.covers.replace('S', '').replace('–S', ' à ')}.\n${cc.format === 'Oral' ? 'Préparez un exposé de 2 à 3 minutes.' : 'Apportez un stylo bleu ou noir.'}\n\nBon courage !\n${tr}` });
  if (efm.plannedDate) out.push({ id: 'efm', to: 'Directeur pédagogique', title: `Proposition d'EFM · ${g.code}`, text: `Monsieur le Directeur pédagogique,\n\nVeuillez trouver ci-joint ma proposition d'EFM du module ${g.module} (${g.moduleCode || ''}) pour le groupe ${g.code}, prévu le ${fmtFr(efm.plannedDate)}.\n\nCordialement,\n${tr}\nFormateur d'anglais` });
  if (g.sessions.some(s => s.doneDate)) out.push({ id: 'recap', to: `Stagiaires ${g.code} (broadcast list)`, title: 'Weekly recap', text: weeklyRecap(g) });
  if (ns) out.push({ id: 'reminder', to: `Stagiaires ${g.code}`, title: 'Rappel de séance', text: `Bonjour,\n\nRappel : séance d'anglais ${fmtFr(ns.plannedDate)} à ${ns.plannedTime || ''}, ${placeFr(g, ns)}${isTeams(ns) && teamsLink(g, ns) ? ' : ' + teamsLink(g, ns) : ''}.\nThème : ${ns.title}.\n\n${tr}` });
  return out;
}
function vMessages(gid, kind, sid) {
  const g = gid ? groupById(gid) : liveGroups()[0]; if (!g) return empty('No group yet.');
  const st = sid && student(g, sid), list = kind === 'codes' ? codeTemplates(g) : (kind === 'absence' && st ? absenceTemplates(g, st) : []).concat(kind === 'codes' ? [] : templates(g, kind === 'absence' ? sid : null).filter(t => !(st && t.id === 'abs-' + st.id)));
  return `${head('Prepared for you · never sent automatically', 'Messages')}
  <div class="filters"><select data-act="msel" aria-label="Group">${liveGroups().map(x => `<option value="${esc(x.id)}" ${x.id === g.id ? 'selected' : ''}>${esc(x.code)}</option>`).join('')}</select><a class="btn primary" href="#/sendmany/${g.id}">${ic('brand-whatsapp')} Send to several</a><button data-act="vcf" data-g="${esc(g.id)}">${ic('download')} Contacts file</button></div>
  ${list.map(t => card(`${esc(t.title)}`, `<div class="sub">To: ${esc(t.to)}</div><textarea id="m-${esc(t.id)}" rows="7">${esc(t.text)}</textarea><div class="actions"><button data-act="copy" data-id="m-${esc(t.id)}">${ic('copy')} Copy</button>${(() => { const st2 = roster(g).find(x => x.name === t.to); return st2 && waNum(st2.tel) ? `<button class="primary" data-act="wa1" data-tel="${esc(st2.tel)}" data-id="m-${esc(t.id)}">${ic('brand-whatsapp')} WhatsApp ${esc(st2.prenom || '')}</button>` : ''; })()}<button data-act="wa" data-id="m-${esc(t.id)}">${ic('brand-whatsapp')} WhatsApp (choose)</button><button data-act="share" data-id="m-${esc(t.id)}">${ic('share')} Share</button></div>`)).join('') || empty('No message to prepare right now.')}`;
}

/* ---------- 10 · Development ---------- */
function vDev() {
  const t = DATA.trainer, perf = DATA.perfectionnement || [], cur = DATA.formationsAnnee || [];
  const lessons = liveGroups().reduce((a, g) => a + g.sessions.filter(s => s.lessonUrl || s.lessonFileId).length, 0);
  const totalH = liveGroups().reduce((a, g) => a + doneHours(g), 0);
  return `${head('Trainings, portfolio, statistics', 'Development')}
  <div class="kpis"><div class="kpi"><span>Hours taught</span><b>${totalH}</b></div><div class="kpi"><span>Lessons built</span><b>${lessons}</b></div><div class="kpi"><span>Groups</span><b>${liveGroups().length}</b></div><div class="kpi"><span>Trainings</span><b>${perf.length + cur.length}</b></div></div>
  ${card('Trainings and perfectionnement', [...cur, ...perf].map(p => `<div class="row2"><span><b>${esc(p.theme || '')}</b><br><span class="sub">${esc(p.lieu || '')}</span></span><span>${esc(fmt(p.date || p.du || ''))}</span></div>`).join('') || empty('No training recorded yet.'), `<button class="link" data-act="ask" data-t="New training to add to my record: ">${ic('plus')} Add</button>`)}
  ${card('Portfolio', `<p class="sub">Your best work for an inspection or a promotion file.</p><div class="list">${liveGroups().flatMap(g => g.sessions.filter(s => s.lessonUrl || s.lessonFileId).map(s => `<button class="row" data-act="lesson" data-g="${esc(g.id)}" data-n="${s.n}">${tag(g)}<span class="t"><b>${esc(s.title)}</b><span class="muted">Interactive lesson</span></span>${ic('presentation')}</button>`)).join('') || empty('Lessons will appear here.')}</div>`)}
  ${card('Identification (Part I of the classeur)', `<div class="kvrow"><span>Name</span><b>${esc(t.nom || '—')}</b></div><div class="kvrow"><span>Matricule</span><b>${esc(t.matricule || 'to add')}</b></div><div class="kvrow"><span>Recruited</span><b>${esc(t.dateRecrutement ? fmt(t.dateRecrutement) : 'to add')}</b></div><div class="kvrow"><span>Diploma</span><b>${esc(t.diplome || 'to add')}</b></div><div class="kvrow"><span>Établissement</span><b>${esc(t.etablissement || 'to add')}</b></div>`, `<button class="link" data-act="ask" data-t="My details for the classeur: matricule …, date de recrutement …, grade …, diplôme …">${ic('pencil')} Update</button>`)}`;
}

/* ---------- Claude assistant ---------- */
const PROMPTS = [['Session report', 'S? done, absent: …', 'clipboard-check'], ['New timetable', 'Here is my new timetable', 'calendar'], ['Class list', 'Class list for group …', 'users'], ['ZipGrade export', 'ZipGrade export for … CC?', 'upload'], ['Build a lesson', 'Build the next lesson for …', 'presentation'], ['Prepare an exam', 'Prepare the CC/EFM for …', 'certificate'], ['A letter for the DP', 'Prépare : …', 'file-text'], ['Anything else', '', 'sparkles']];
function vClaude() {
  const q = ls.get(LS.outq, []), pre = ls.get('hub.prefill', '');
  return `${head('Claude updates the hub for you', 'Claude assistant')}
  <div class="chat"><div class="bubble">Send me anything: one line after a class, a photo of an attendance sheet or a timetable, a ZipGrade export, a class list, or a request. I update the hub, prepare the documents and tell you when it's done.</div></div>
  <div class="prompts">${PROMPTS.map(([l, t, i]) => `<button class="prompt" data-act="pf" data-t="${esc(t)}">${ic(i)}<span>${esc(l)}</span></button>`).join('')}</div>
  <div class="card composer"><form id="claudeForm">
    <textarea name="text" rows="3" placeholder="AA101 S3 done, absent: Abdi, Taouil">${esc(pre)}</textarea>
    <div class="crow"><select name="group" aria-label="Group"><option value="">Group (optional)</option>${liveGroups().map(g => `<option value="${esc(g.id)}">${esc(g.code)}</option>`).join('')}</select>
    <label class="iconbtn" aria-label="Attach a file">${ic('paperclip')}<input type="file" name="file" accept="image/*,.pdf,.csv,.xlsx,.xls,.docx,.txt" hidden></label>
    <label class="iconbtn" aria-label="Take a photo">${ic('camera')}<input type="file" name="photo" accept="image/*" capture="environment" hidden></label>
    <button class="primary" type="submit">${ic('send')} Send</button></div></form></div>
  ${q.length ? card(`Waiting to send (${q.length})`, q.map(x => `<div class="row2"><span>${esc(x.text || x.name || x.kind)}</span><span class="pill warn">Offline</span></div>`).join('')) : ''}
  ${card('What Claude does automatically', `<div class="auto">${[['inbox', 'Reads your messages and the “My uploads” folder, then updates the hub', 'Mon–Sat · 09:47, 12:47, 19:47'], ['bell', 'Checks sessions, exams, deadlines and absences', 'Every morning · push notification'], ['calendar-week', 'Prepares next week: fiches PDF, and builds the lessons of groups whose course plan is agreed', 'Saturday 08:23'], ['book', 'Classeur PDF for the DP in Resources', 'Last Saturday of the month']].map(([i, t, w]) => `<div class="au">${ic(i)}<span><b>${t}</b><span class="sub">${w}</span></span></div>`).join('')}</div>`)}`;
}
function vMore() { return vMenu(); }
function vSettings() {
  const api = ls.get(LS.api) || '', p = ls.get(LS.pending, []), last = ls.get(LS.lastSync);
  return `${head('OFPPT Hub ' + APP_VERSION + ' · ' + (NATIVE ? 'Android' : 'web'), 'Settings')}
  ${healthCard()}
  ${geminiCard()}
  ${photoCard()}
  ${myWaCard()}
  ${exportCard()}
  ${card('Day and night', `<div class="seg3">${THEMES.map(([k, l, i]) => `<button class="${themeNow() === k ? 'on' : ''}" data-act="theme" data-v="${k}">${ic(i)} ${l}</button>`).join('')}</div><p class="sub">Auto follows your phone or computer.</p>`)}
  ${card('Drive sync', `<p class="sub">${api ? 'Connected to your Drive.' : 'Not connected yet.'}</p><label>Setup link (from the Drive document “lien de configuration”)</label><input id="linkIn" placeholder="https://zakariaghachi-dotcom.github.io/ofppt-hub/#/setup?api=…"><div class="actions"><button class="primary" data-act="link">Connect with this link</button><button data-act="sync">${ic('refresh')} Sync now</button></div><p class="sub">Last sync: ${last ? new Date(last).toLocaleString('en-GB') : '—'} · waiting changes: ${p.length}</p>`)}
  ${etabCard()}
  ${card('Change of establishment', `<p class="sub">Current: <b>${esc(curEtab().name)}</b>. Moving (e.g. to Guelmim)? Step by step: new establishment, new groups, close the old ones, letter.</p><div class="actions"><a class="btn" href="#/move">${ic('building')} Change of establishment</a></div>`)}
  ${card('Absence alerts', `<label>Alert from this number of absences</label><input type="number" min="1" max="10" data-act="abslimit" value="${ABS_LIMIT()}"><p class="sub">The trainee page, live quiz, backups, lesson editing and the profile photo need the sync script v12: open the Drive document “OFPPT Hub – script de synchro v12 (à copier)”.</p>`)}
  ${card('Backups', `<p class="sub">A copy of all your data is kept every day for 14 days.</p><div class="actions"><a class="btn" href="#/backups">${ic('archive')} See and restore</a></div>`)}
  ${card('Offline files', `<p class="sub">${offlineKeys.size} file(s) on this device, updated at every sync.</p><div class="actions"><button data-act="dlall">${ic('download')} Update now</button></div>`)}
  ${NATIVE ? '' : card('Install', `<p><b>Android:</b> <a class="link" href="download/OFPPT-Hub.apk">download the app (APK)</a>, then open it to install.</p><p><b>Laptop:</b> “Install” icon in the Chrome or Edge address bar.</p>`)}
  ${card('Calendar', `<p class="sub">${esc(DATA.calendarNote || '')}</p>${(DATA.holidays || []).map(h => `<div class="kvrow"><span>${esc(fmt(h.date))}</span><b>${esc(h.label)}</b></div>`).join('')}`)}`;
}

/* ---------- connect (first open on a device) ---------- */
function vConnect() {
  return `<div class="connect"><img src="icons/icon-192.png" alt=""><h1>Connect your Drive</h1><p class="sub">Your groups, trainees and lessons live in your Google Drive. Connect this device once and everything appears.</p>
  ${card('How', `<ol><li>Open <b>Google Drive › OFPPT Hub › “OFPPT Hub – lien de configuration (privé)”</b>.</li><li>Copy the long link inside (press and hold › Copy).</li><li>Come back here and tap <b>Paste link</b>.</li></ol>
  <button class="primary bigadd" data-act="paste">${ic('link')} Paste link</button>
  <label>Or paste it here</label><input id="linkIn" placeholder="https://zakariaghachi-dotcom.github.io/ofppt-hub/#/setup?api=…"><div class="actions"><button data-act="link">${ic('check')} Connect</button></div>
  <p class="sub">On the laptop you can simply open that link: it connects by itself.</p>`)}</div>`;
}
function vLoading() {
  return `<div class="connect"><img src="icons/icon-192.png" alt=""><h1>${syncErr ? 'Could not reach your Drive' : 'Loading your groups…'}</h1>
  <p class="sub">${syncErr ? `Check the internet connection, then try again. If it keeps failing, paste the setup link again. (${esc(syncErr)})` : 'This takes a few seconds the first time.'}</p>
  ${syncErr ? `<div class="actions center"><button class="primary" data-act="sync">${ic('refresh')} Try again</button><button data-act="relink">Paste the link again</button></div>` : ''}</div>`;
}

/* ---------- router ---------- */
const APPS = [['home', '#/', 'layout-dashboard', 'Dashboard'], ['planner', '#/planner', 'calendar-week', 'Planner'], ['calendar', '#/calendar', 'calendar', 'Calendar'], ['todo', '#/todo', 'list-check', 'To do'], ['class', '#/class', 'school', 'Live class'], ['lessons', '#/lessons', 'presentation', 'Lessons'], ['tests', '#/tests', 'certificate', 'Tests'], ['groups', '#/groups', 'users', 'Groups'], ['trainees', '#/trainees', 'user-plus', 'Trainees'], ['grading', '#/grading', 'clipboard-check', 'Grading'], ['insights', '#/insights', 'chart-line', 'Insights'], ['resources', '#/resources', 'folder', 'Resources'], ['admin', '#/admin', 'building', 'Admin & DP'], ['messages', '#/messages', 'message', 'Messages'], ['dev', '#/dev', 'certificate', 'Development'], ['claude', '#/claude', 'sparkles', 'Claude'], ['settings', '#/settings', 'settings', 'Settings'], ['year', '#/year', 'calendar', 'Year view'], ['questions', '#/questions', 'help', 'Questions'], ['exports', '#/exports', 'table', 'Exports'], ['library', '#/library', 'book', 'Course library']];
const BOTTOM = [['home', '#/', 'layout-dashboard', 'Home'], ['planner', '#/planner', 'calendar-week', 'Planner'], ['fab'], ['class', '#/class', 'school', 'Class'], ['more', '#/more', 'grid-dots', 'More']];
function render() {
  if (typeof scanLive === 'function' && scanLive()) { syncLabel(); const c = document.getElementById('scanCount'); return; } // keep the camera running while saving
  const h = location.hash || '#/', app = $('#app'); let m, cur = 'home', html;
  document.body.classList.toggle('projector', h.startsWith('#/projector'));
  clearInterval(liveTick);
  const R = [
    [/^#\/group\/([^/]+)\/s\/(\d+)/, m => { const g = groupById(m[1]), s = g?.sessions.find(x => x.n === +m[2]); cur = 'groups'; return s && vSession(g, s); }],
    [/^#\/trainees(?:\/([^/]+))?/, m => { const g = (m[1] && groupById(m[1])) || liveGroups()[0]; cur = 'trainees'; return g ? vStudents(g) : empty('No group yet.'); }],
    [/^#\/group\/([^/]+)\/students(?:\/(.+))?$/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vStudents(g, m[2] && decodeURIComponent(m[2])); }],
    [/^#\/group\/([^/]+)\/t\/(.+)$/, m => { const g = groupById(m[1]), s = g && student(g, decodeURIComponent(m[2])); cur = 'groups'; return s && vTrainee(g, s); }],
    [/^#\/group\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vGroup(g); }],
    [/^#\/fiche\/([^/]+)\/(\d+)/, m => { const g = groupById(m[1]), s = g?.sessions.find(x => x.n === +m[2]); return s && vFiche(g, s); }],
    [/^#\/classeur/, () => { cur = 'admin'; return vClasseur(); }],
    [/^#\/class\/([^/]+)\/(\d+)/, m => { const g = groupById(m[1]), s = g?.sessions.find(x => x.n === +m[2]); cur = 'class'; return s && vClass(g, s); }],
    [/^#\/class/, () => { cur = 'class'; return vClassPick(); }],
    [/^#\/planner/, () => { cur = 'planner'; return vPlanner(); }],
    [/^#\/add\/(task|event)(?:\/([\d-]+))?(?:\/([\d:]+))?/, m => { cur = m[1] === 'task' ? 'todo' : 'calendar'; return vAdd(m[1], m[2], m[3]); }],
    [/^#\/edit\/(task|event)\/(.+)$/, m => { cur = m[1] === 'task' ? 'todo' : 'calendar'; return vAdd('edit:' + m[1], decodeURIComponent(m[2])); }],
    [/^#\/calendar/, () => { cur = 'calendar'; return vCalendar(); }],
    [/^#\/todo/, () => { cur = 'todo'; return vTodo(); }],
    [/^#\/groups/, () => { cur = 'groups'; return vGroups(); }],
    [/^#\/grading(?:\/([^/]+))?(?:\/([^/]+))?(?:\/(.+))?/, m => { cur = 'grading'; return vGrading(m[1], m[2], m[3] && decodeURIComponent(m[3])); }],
    [/^#\/insights(?:\/([^/]+))?/, m => { cur = 'insights'; return vInsights(m[1]); }],
    [/^#\/slips\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vSlips(g); }],
    [/^#\/speak\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vSpeak(g); }],
    [/^#\/sheet\/([^/]+)\/([^/]+)\/(.+)$/, m => { const g = groupById(m[1]); cur = 'grading'; return g && vSheet(g, g.assessments.find(x => x.type === m[2]), decodeURIComponent(m[3])); }],
    [/^#\/online\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vOnline(g, g.assessments.find(x => x.type === m[2])); }],
    [/^#\/writings\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vWritings(g, g.assessments.find(x => x.type === m[2])); }],
    [/^#\/pv\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vPV(g, g.assessments.find(x => x.type === m[2])); }],
    [/^#\/caneva\/([^/]+)\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vCaneva(g, g.assessments.find(x => x.type === m[2]), m[3]); }],
    [/^#\/exam\/([^/]+)\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vExam(g, g.assessments.find(x => x.type === m[2]), m[3]); }],
    [/^#\/sheets\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vSheets(g, g.assessments.find(x => x.type === m[2])); }],
    [/^#\/scan\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vScan(g, g.assessments.find(x => x.type === m[2])); }],
    [/^#\/corrected\/([^/]+)\/([^/]+)(?:\/(.+))?/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vCorrected(g, g.assessments.find(x => x.type === m[2]), m[3] && decodeURIComponent(m[3])); }],
    [/^#\/report\/week(?:\/([\d-]+))?/, m => { cur = 'admin'; return vReportWeek(m[1]); }],
    [/^#\/homework\/([^/]+)\/(\d+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vHomework(g, +m[2]); }],
    [/^#\/homework\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vHomeworkAll(g); }],
    [/^#\/qr/, () => { cur = 'groups'; return vQrPoster(); }],
    [/^#\/report\/analysis\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vReportAnalysis(g, g.assessments.find(x => x.type === m[2])); }],
    [/^#\/analysis\/([^/]+)\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'tests'; return g && vAnalysis(g, g.assessments.find(x => x.type === m[2])); }],
    [/^#\/report\/module\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'admin'; return g && vReportModule(g); }],
    [/^#\/lessons(?:\/([^/]+))?/, m => { cur = 'lessons'; return vLessons(m[1]); }],
    [/^#\/tests(?:\/([^/]+))?(?:\/([^/]+))?/, m => { cur = 'tests'; return vTests(m[1], m[2]); }],
    [/^#\/(resources|docs)/, () => { cur = 'resources'; return vResources(); }],
    [/^#\/admin/, () => { cur = 'admin'; return vAdmin(); }],
    [/^#\/messages(?:\/([^/]+))?(?:\/([^/]+))?(?:\/(.+))?/, m => { cur = 'messages'; return vMessages(m[1], m[2], m[3] && decodeURIComponent(m[3])); }],
    [/^#\/dev/, () => { cur = 'dev'; return vDev(); }],
    [/^#\/claude/, () => { cur = 'claude'; return vClaude(); }],
    [/^#\/settings/, () => { cur = 'settings'; if (!GEM) setTimeout(geminiStatus, 50); return vSettings(); }],
    [/^#\/backups/, () => { cur = 'settings'; return vBackups(); }],
    [/^#\/library/, () => { cur = 'library'; return vLibrary(); }],
    [/^#\/newgroup(?:\/([^/]+))?/, m => { cur = 'groups'; return vNewGroup(m[1]); }],
    [/^#\/review\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vReview(g); }],
    [/^#\/report\/hours(?:\/([\d-]+))?/, m => { cur = 'admin'; return vReportHours(m[1]); }],
    [/^#\/move/, () => { cur = 'settings'; return vMove(); }],
    [/^#\/week1\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; if (g) setTimeout(() => drawGroupPic(g), 30); return g && vWeek1(g); }],
    [/^#\/close\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vClose(g); }],
    [/^#\/sendmany\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'messages'; return g && vSendMany(g); }],
    [/^#\/projector/, () => vProjector()],
    [/^#\/year/, () => { cur = 'year'; return vYear(); }],
    [/^#\/questions/, () => { cur = 'questions'; return vQuestions(); }],
    [/^#\/exports/, () => { cur = 'exports'; return vExports(); }],
    [/^#\/inspection/, () => { cur = 'admin'; return vInspection(); }],
    [/^#\/seats\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vSeats(g); }],
    [/^#\/livequiz\/([^/]+)\/(\d+)/, m => { const g = groupById(m[1]); cur = 'class'; return g && vLiveQuiz(g, +m[2]); }],
    [/^#\/appr\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vAppr(g); }],
    [/^#\/cards\/([^/]+)(?:\/([^/]+))?/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vCards(g, m[2] && decodeURIComponent(m[2])); }],
    [/^#\/cert\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vCert(g); }],
    [/^#\/ref\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vRef(g); }],
    [/^#\/copycourse\/([^/]+)/, m => { const g = groupById(m[1]); cur = 'groups'; return g && vCopyCourse(g); }],
    [/^#\/more/, () => { cur = 'more'; return vMore(); }],
  ];
  const ready = ls.get(LS.api) && ls.get(LS.data);
  if (!ready && !h.startsWith('#/settings')) { html = ls.get(LS.api) ? vLoading() : vConnect(); cur = ''; }
  else { for (const [re, fn] of R) { if ((m = h.match(re))) { html = fn(m); break; } }
    if (!html) { html = vHome(); cur = 'home'; } }
  app.innerHTML = html;
  if (cur !== 'home' && canGoBack() && !app.querySelector('.back') && !/^#\/(more)?$/.test(h)) app.insertAdjacentHTML('afterbegin', back(NAV.stack[NAV.stack.length - 2] || '#/', navLabel(NAV.stack[NAV.stack.length - 2])));
  if (/\/students\/new$/.test(h)) { const i = $('.addcard input[name=nom]'); if (i) { i.closest('.card').scrollIntoView({ block: 'start' }); i.focus(); } }
  $('#nav').innerHTML = navHtml(cur);
  const mobileCur = ['home', 'planner', 'class'].includes(cur) ? cur : 'more';
  $('#bnav').innerHTML = BOTTOM.map(b => b[0] === 'fab' ? `<a class="bfab" href="#/claude" aria-label="Send to Claude">${ic('plus')}</a>` : `<a href="${b[1]}" class="${mobileCur === b[0] ? 'on' : ''}">${ic(b[2])}<span>${b[3]}</span></a>`).join('');
  $('#fab').hidden = /^#\/(claude|class\/|classeur|fiche|slips|exam|report|sheets|scan|corrected|pv|caneva)/.test(h);
  if (h.startsWith('#/class/')) liveTimer();
  syncLabel();
}

/* ---------- actions ---------- */
function setStudentList(g, s, field, list) { queue({ type: 'set', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, field], value: list }); }
function askClaude(text, group) { ls.set('hub.prefill', text); location.hash = '#/claude'; setTimeout(() => { const f = $('#claudeForm'); if (f && group) f.group.value = group; f && f.text.focus(); }, 50); }
function replan(g, fromN) {
  const hol = new Set((DATA.holidays || []).map(h => h.date)), ops = [];
  let d = addDays(g.sessions.find(s => s.n === fromN).plannedDate || today(), 7);
  const dates = {};
  for (const s of g.sessions.filter(s => s.n >= fromN && !s.doneDate)) { while (hol.has(d)) d = addDays(d, 7); dates[s.n] = d; ops.push({ type: 'set', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, 'plannedDate'], value: d }); d = addDays(d, 7); }
  for (const a of g.assessments) if (!a.doneDate && dates[a.afterSession || 1] && a.type !== 'Diagnostic') ops.push({ type: 'set', path: ['groups', { id: g.id }, 'assessments', { type: a.type }, 'plannedDate'], value: dates[a.afterSession] });
  if (dates[8]) ops.push({ type: 'set', path: ['groups', { id: g.id }, 'endDate'], value: dates[8] });
  ops.forEach(op => queue(op));
  queueInbox({ kind: 'note', text: `${g.code} S${fromN} cancelled: sessions moved one week later (app re-plan).`, group: g.id });
}
async function shareText(t) { if (navigator.share) { try { await navigator.share({ text: t }); return; } catch { } } await navigator.clipboard.writeText(t); toast('Copied'); }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, m = location.hash.match(/^#\/group\/([^/]+)\/s\/(\d+)/), lm = location.hash.match(/^#\/class\/([^/]+)\/(\d+)/);
  try {
    if (act === 'goback') { e.preventDefault(); if (canGoBack()) history.back(); else goReplace(b.dataset.fb || '#/'); return; }
    if (act === 'theme') { applyTheme(b.dataset.v || (isDark() ? 'light' : 'dark')); return render(); }
    if (act === 'lesson') { const g = groupById(b.dataset.g), s = g && g.sessions.find(x => x.n === +b.dataset.n); return s && openLesson(g, s); }
    if (act === 'relink') { ls.del(LS.api); ls.del(LS.key); return render(); }
    if (act === 'paste') { let v = ''; try { v = await navigator.clipboard.readText(); } catch { } if (!/#\/setup\?/.test(v)) { $('#linkIn').focus(); return toast('Press and hold in the box below, then Paste'); } $('#linkIn').value = v; }
    if (act === 'link' || act === 'paste') { const v = $('#linkIn').value.trim(), q = new URLSearchParams(v.split('#/setup?')[1] || ''); if (!q.get('api') || !q.get('key')) return toast('Link not recognised'); ls.set(LS.api, q.get('api')); ls.set(LS.key, q.get('key')); ls.del(LS.data); ls.del(LS.docs); location.hash = '#/'; render(); await sync(true); return; }
    if (act === 'sync') return sync(true);
    if (act === 'dlall') { toast('Updating offline files…'); docsBusy = false; await refreshDocs(); return toast('Offline files up to date'); }
    if (act === 'opendoc') { e.preventDefault(); return await openDoc(b.dataset.id); }
    if (act === 'sharedoc') return await shareDoc(b.dataset.id);
    if (act === 'seen') { ls.set(LS.seenVersion, APP_VERSION); return render(); }
    if (act === 'tick') { if (b.dataset.id) { const x = (DATA.todos || []).find(y => y.id === b.dataset.id); queue({ type: 'merge', path: ['todos', { id: b.dataset.id }], value: { done: !(x && x.done), status: x && x.done ? 'todo' : 'done', doneAt: new Date().toISOString() } }); return; } const dm = doneMap(); dm[b.dataset.k] = dm[b.dataset.k] === true ? 'todo' : true; ls.set(LS.todoDone, dm); return render(); }
    if (act === 'autoles') { const g = groupById(b.dataset.g); queue({ type: 'set', path: ['groups', { id: g.id }, 'autoLessons'], value: !g.autoLessons }); return toast(g.autoLessons ? 'Automatic lessons turned off' : 'Lessons will be built every Saturday'); }
    if (act === 'dayadd') { location.hash = '#/add/event/' + b.dataset.d; return; }
    if (act === 'idel') { if (!confirm('Delete this ' + b.dataset.type + '? It is also removed from your Google Calendar at the next check.')) return; queue({ type: 'remove', path: [b.dataset.type === 'task' ? 'todos' : 'events'], match: { id: b.dataset.id } }); toast('Deleted'); goReplace(b.dataset.type === 'task' ? '#/todo' : '#/calendar'); return; }
    if (act === 'brief') { const bd = briefDone(); bd[b.dataset.k] = !bd[b.dataset.k]; ls.set('hub.brief', bd); return render(); }
    if (act === 'wk') { plannerOffset = +b.dataset.v === 0 ? 0 : plannerOffset + +b.dataset.v; return render(); }
    if (act === 'cal') { calOffset = +b.dataset.v === 0 ? 0 : calOffset + +b.dataset.v; return render(); }
    if (act === 'rf') { resFilter = b.dataset.v; return render(); }
    if (act === 'pf') { ls.set('hub.prefill', b.dataset.t); render(); const t = $('#claudeForm textarea'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } return; }
    if (act === 'ask') return askClaude(b.dataset.t, b.dataset.g);
    if (act === 'copy') { await navigator.clipboard.writeText($('#' + b.dataset.id).value); return toast('Copied'); }
    if (act === 'wa') { const t = $('#' + b.dataset.id).value; return window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); }
    if (act === 'share') return shareText($('#' + b.dataset.id).value);
    if (act === 'srestore') { const g = groupById(b.dataset.g), st = (g.removed || []).find(x => x.id === b.dataset.id); if (!st) return; const { removedAt, ...back0 } = st; queue({ type: 'upsert', path: ['groups', { id: g.id }, 'students'], match: { id: st.id }, value: back0 }); queue({ type: 'remove', path: ['groups', { id: g.id }, 'removed'], match: { id: st.id } }); return toast(`${st.name} restored`); }
    if (act === 'sdel') { const g = groupById(b.dataset.g), st = student(g, b.dataset.id); if (!confirm(`Remove ${st.name} from ${g.code}? You can restore them later (Removed trainees).`)) return; queue({ type: 'upsert', path: ['groups', { id: g.id }, 'removed'], match: { id: st.id }, value: { ...st, removedAt: today() } }); queue({ type: 'remove', path: ['groups', { id: g.id }, 'students'], match: { id: st.id } }); toast(`${st.name} removed`); location.hash = `#/group/${g.id}/students`; return; }
    if (act === 'undo' && m) return queue({ type: 'sessionUndo', group: m[1], n: +m[2] });
    if (act === 'replan') { const g = groupById(b.dataset.g); if (!confirm(`Move S${b.dataset.n} and the following sessions of ${g.code} one week later?`)) return; replan(g, +b.dataset.n); return toast('Sessions moved one week later'); }
    if (act === 'part') { const g = groupById(b.dataset.g), cur = (g.participation || {})[b.dataset.s] || 0; queue({ type: 'set', path: ['groups', { id: g.id }, 'participation', b.dataset.s], value: cur + +b.dataset.v }); return toast((+b.dataset.v > 0 ? '+1 for ' : '−1 for ') + (student(g, b.dataset.s)?.prenom || '')); }
    if (act === 'badge') { const g = groupById(b.dataset.g), list = ((g.badges || {})[b.dataset.s] || []).concat([{ b: b.dataset.b, d: today() }]); queue({ type: 'set', path: ['groups', { id: g.id }, 'badges', b.dataset.s], value: list }); return toast(BADGES[b.dataset.b][1] + ' · ' + (student(g, b.dataset.s)?.prenom || '')); }
    if (lm) {
      const g = groupById(lm[1]), s = g.sessions.find(x => x.n === +lm[2]), L = liveState(), st = steps(s); L.lates = L.lates || [];
      if (act === 'lgo') { if (L.start) { L.elapsed += (Date.now() - L.start) / 1000; L.start = null; } else L.start = Date.now(); }
      else if (act === 'lnext' || act === 'lprev') { L.i = Math.max(0, Math.min(st.length - 1, L.i + (act === 'lnext' ? 1 : -1))); L.elapsed = 0; L.start = L.start ? Date.now() : null; }
      else if (act === 'lpick') { const pool = roster(g).filter(x => !L.absents.includes(x.id) && x.id !== L.picked); if (pool.length) L.picked = pool[Math.floor(Math.random() * pool.length)].id; }
      else if (act === 'lsize') L.size = +b.dataset.v;
      else if (act === 'lpairs') { const n = L.size || 2, ids = shuffle(roster(g).filter(x => !L.absents.includes(x.id)).map(x => x.id)), gr = []; for (let i = 0; i < ids.length; i += n) gr.push(ids.slice(i, i + n)); if (gr.length > 1 && gr.at(-1).length < Math.ceil(n / 2)) gr.pop().forEach((id, i) => gr[i % gr.length].push(id)); L.pairs = gr; }
      else if (act === 'att') { const id = b.dataset.id, v = b.dataset.v; L.absents = L.absents.filter(x => x !== id); L.lates = L.lates.filter(x => x !== id); if (v === 'a') L.absents.push(id); if (v === 'l') L.lates.push(id); }
      else if (act === 'lbadge') { const choice = prompt('Badge: 1 Active speaker · 2 Team player · 3 Great idea · 4 Helped a peer · 5 Great effort', '1'); const k = Object.keys(BADGES)[(+choice || 0) - 1]; if (k) { const list = ((g.badges || {})[b.dataset.s] || []).concat([{ b: k, d: today() }]); queue({ type: 'set', path: ['groups', { id: g.id }, 'badges', b.dataset.s], value: list }); toast(BADGES[k][1]); } return; }
      else if (act === 'lend') { queue({ type: 'sessionDone', group: g.id, n: s.n, date: today(), hours: s.hours, absents: L.absents }); if (L.lates.length) setStudentList(g, s, 'lates', L.lates); ls.del(LS.live); toast(`S${s.n} saved · ${L.absents.length} absent · ${L.lates.length} late`); goReplace(`#/group/${g.id}/s/${s.n}`); return; }
      ls.set(LS.live, L); render();
    }
  } catch (err) { toast(err.message); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'photo' && t.files[0]) t.closest('form').requestSubmit();
  if (t.dataset.act === 'gsel') goReplace('#/grading/' + t.value);
  if (t.dataset.act === 'getab') queue({ type: 'set', path: ['groups', { id: t.dataset.g }, 'etab'], value: t.value });
  if (t.dataset.act === 'abslimit') { ls.set('hub.abslimit', Math.max(1, +t.value || 3)); render(); }
  if (t.dataset.act === 'msel') goReplace('#/messages/' + t.value);
  if (t.closest('#rubForm') && t.type === 'radio') { const f = t.closest('form'); t.closest('.crit').querySelector('output').textContent = t.value; $('#rubTotal').textContent = rubricOf(groupById(f.dataset.g), f.dataset.k).reduce((x, [rk]) => x + (Number((f.querySelector(`[name=${rk}]:checked`) || {}).value) || 0), 0) + '/20'; }
});
document.addEventListener('submit', async e => {
  const f = e.target, F = new FormData(f); e.preventDefault();
  if (f.id === 'claudeForm') {
    const file = (F.get('photo') && F.get('photo').size ? F.get('photo') : null) || (F.get('file') && F.get('file').size ? F.get('file') : null);
    const text = (F.get('text') || '').trim();
    if (!text && !file) return toast('Write a message or attach a file');
    try {
      const item = { kind: file ? (/^image/.test(file.type) ? 'photo' : 'file') : 'note', text, group: F.get('group') || '' };
      if (file) { const sm = await shrinkImage(file); if (sm.size > 8e6) return toast('File too large (8 MB max)'); item.name = sm.name; item.mime = sm.type || 'application/octet-stream'; item.base64 = await b64(sm); }
      await queueInbox(item); ls.del('hub.prefill'); toast(navigator.onLine ? 'Sent to Claude' : 'Saved: will be sent when online'); render();
    } catch (err) { toast(err.message); }
    return;
  }
  if (f.id === 'itemForm') {
    const type = f.dataset.type, id = f.dataset.id || ('m' + Date.now().toString(36)), title = (F.get('title') || '').trim(), date = F.get('date') || '';
    if (!title) return toast('Write a title');
    const common = { id, manual: true, time: F.get('time') || '', end: F.get('end') || '', group: F.get('group') || '', note: (F.get('note') || '').trim(), gcal: !!F.get('gcal'), updated: new Date().toISOString() };
    const value = type === 'task' ? Object.assign(common, { text: title, due: date, status: F.get('status') || 'todo', done: F.get('status') === 'done' }) : Object.assign(common, { title, date, place: (F.get('place') || '').trim() });
    queue({ type: 'upsert', path: [type === 'task' ? 'todos' : 'events'], match: { id }, value });
    toast(f.dataset.id ? 'Saved' : (type === 'task' ? 'Task added' : 'Event added')); if (canGoBack()) history.back(); else goReplace(type === 'task' ? '#/todo' : '#/calendar'); return;
  }
  if (f.classList.contains('sform')) {
    const g = groupById(f.dataset.g), nom = (F.get('nom') || '').trim().toUpperCase(), prenom = (F.get('prenom') || '').trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase()), cef = (F.get('cef') || '').trim();
    if (!nom || !prenom) return toast('Nom and prénom are required');
    const old = f.dataset.id;
    if (cef && roster(g).some(s => s.cef === cef && s.id !== old)) return toast('This CEF is already in the list');
    const id = old || cef || ('t' + Date.now().toString(36));
    queue({ type: 'upsert', path: ['groups', { id: g.id }, 'students'], match: { id }, value: { cef, nom, prenom, name: nom + ' ' + prenom, tel: (F.get('tel') || '').trim(), joined: F.get('joined') || null } });
    toast(old ? 'Trainee updated' : `${nom} ${prenom} added`); goReplace(`#/group/${g.id}/students`); return;
  }
  if (f.id === 'doneForm') { const m = location.hash.match(/^#\/group\/([^/]+)\/s\/(\d+)/); queue({ type: 'sessionDone', group: m[1], n: +m[2], date: F.get('date'), hours: +F.get('hours'), absents: F.getAll('abs'), content: F.get('content') || '' }); { const g = groupById(m[1]), s = g && g.sessions.find(x => x.n === +m[2]), lt = s && s.teamsAtt && s.teamsAtt.lateIds; if (lt && lt.length) setStudentList(g, s, 'lates', lt.filter(id => !F.getAll('abs').includes(id))); } return toast('Session saved'); }
  if (f.id === 'reflForm') { const g = groupById(f.dataset.g); queue({ type: 'set', path: ['groups', { id: g.id }, 'sessions', { n: +f.dataset.n }, 'reflection'], value: { worked: F.getAll('worked'), repeat: F.getAll('repeat'), note: F.get('note') || '', at: new Date().toISOString() } }); return toast('Reflection saved'); }
  if (f.id === 'noteForm') { const g = groupById(f.dataset.g); queue({ type: 'set', path: ['groups', { id: g.id }, 'notes', f.dataset.s], value: F.get('note') || '' }); return toast('Note saved'); }
  if (f.id === 'markForm') { const g = groupById(f.dataset.g), k = f.dataset.k, cur = (g.marks || {})[f.dataset.s] || {}, w = F.get('w'); let v = F.get('v');
    const val = { [k]: v === '' ? null : Number(v) };
    if (w != null && w !== '' && Number(w) !== cur[k + 'Writing']) { val[k + 'Writing'] = Number(w); if (cur[k + 'Mcq'] != null) val[k] = Math.round((cur[k + 'Mcq'] + Number(w)) * 100) / 100; }
    queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', f.dataset.s], value: val }); return toast(`Mark saved${val[k] != null ? ' · ' + val[k] : ''}`); }
  if (f.id === 'rubForm') { const g = groupById(f.dataset.g), r = {}; let tot = 0; for (const [rk] of rubricOf(g, f.dataset.k)) { r[rk] = Number(F.get(rk) || 0); tot += r[rk]; } queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', f.dataset.s], value: { [f.dataset.k]: tot, [f.dataset.k + 'Rubric']: r, [f.dataset.k + 'Feedback']: F.get('fb') || '' } }); toast(`Saved · ${tot}/20`);
    const g2 = groupById(f.dataset.g), next = (g2.students || []).find(s => ((g2.marks || {})[s.id] || {})[f.dataset.k] == null); if (next) goReplace(location.hash.replace(/\/[^/]+$/, '/' + encodeURIComponent(next.id))); return; }
});
let toastT; function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 3000); }
$('#syncBtn').onclick = () => sync(true);
window.addEventListener('hashchange', () => {
  NAV.scroll[NAV.last] = window.scrollY; const h = location.hash || '#/'; navTrack(h); NAV.last = h;
  render(); window.scrollTo(0, NAV.back ? (NAV.scroll[h] || 0) : 0);
});
window.hubResume = () => { sync(); flushInbox(); };
window.addEventListener('online', () => { sync(); flushInbox(); });
window.addEventListener('offline', syncLabel);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });

/* ---------- boot ---------- */
(async function boot() {
  const sm = location.hash.match(/^#\/setup\?(.*)$/);
  if (sm) { const q = new URLSearchParams(sm[1]); if (q.get('api')) ls.set(LS.api, q.get('api')); if (q.get('key')) ls.set(LS.key, q.get('key')); ls.del(LS.data); history.replaceState(null, '', location.pathname + '#/'); }
  ls.del('hub.demo');
  DATA = ls.get(LS.data) || { year: '', trainer: {}, groups: [], competences: [], perfectionnement: [], formationsAnnee: [], activites: [] };
  applyTheme(themeNow());
  await refreshOfflineKeys();
  { const h = location.hash || '#/'; navTrack(h); NAV.last = h; }
  render(); sync(); scheduleNotifications(); loadAssets();
  if (!NATIVE && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
})();
