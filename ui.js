/* OFPPT Hub v3.2 — interface: grouped menu, one "Needs you" card on the dashboard, tabs on the group page. */
'use strict';
const NAV_SECTIONS = [
  ['Today', ['home', 'class', 'todo']],
  ['Teaching', ['groups', 'lessons', 'tests', 'grading']],
  ['Planning', ['planner', 'calendar']],
  ['Office', ['messages', 'admin', 'resources']],
  ['More', ['trainees', 'insights', 'library', 'questions', 'exports', 'year', 'dev']],
  ['', ['claude', 'settings']],
];
const appOf = k => APPS.find(a => a[0] === k);
function navHtml(cur) {
  return NAV_SECTIONS.map(([label, keys]) => {
    const links = keys.map(appOf).filter(Boolean).map(([k, hr, i, l]) => `<a href="${hr}" class="${cur === k ? 'on' : ''}">${ic(i)}<span>${l}</span></a>`).join('');
    if (label === 'More') return `<details class="navmore" ${keys.includes(cur) ? 'open' : ''}><summary>${ic('grid-dots')}<span>More</span></summary>${links}</details>`;
    return `${label ? `<div class="navlabel">${label}</div>` : '<div class="navsep"></div>'}${links}`;
  }).join('');
}
function vMenu() {
  return `${head('', 'Menu')}<button class="searchbar" data-act="search">${ic('search')} Search groups, trainees, lessons…</button>
  ${NAV_SECTIONS.map(([label, keys]) => `${label ? `<h2 class="menulabel">${label}</h2>` : '<h2 class="menulabel">App</h2>'}<div class="apps">${keys.map(appOf).filter(Boolean).map(a => `<a class="app" href="${a[1]}"><span class="ai">${ic(a[2])}</span>${a[3]}</a>`).join('')}</div>`).join('')}`;
}

/* dashboard: alerts, trainees needing attention, absences and the weekly check in ONE card with tabs */
function needsCard(alerts) {
  const warn = visibleGroups().flatMap(g => warnings(g).map(r => ({ g, ...r }))).sort((a, b) => b.score - a.score);
  const abs = absenceAlerts(), chk = weeklyCheck();
  const tabs = [['alerts', 'To do now', alerts.length], ['trainees', 'Trainees', warn.length + abs.length], ['check', 'Week check', chk.length]];
  let t = ls.get('hub.dtab', 'alerts'); if (!tabs.find(x => x[0] === t)) t = 'alerts';
  const body = t === 'alerts' ? (alerts.length ? alerts.slice(0, 8).map(a => `<a class="alert ${a.cls}" href="${a.href}"><span class="badge">${esc(a.label)}</span><span class="at">${tag(a.g)}${esc(a.text)}</span>${ic('chevron-right')}</a>`).join('') : empty('Nothing urgent. 👌'))
    : t === 'trainees' ? ((abs.map(({ g, s, a }) => `<a class="alert urgent" href="#/messages/${g.id}/absence/${encodeURIComponent(s.id)}"><span class="badge">${a} abs</span><span class="at">${tag(g)}<b>${esc(s.name)}</b> · absence limit: prepared messages</span>${ic('chevron-right')}</a>`).join('')
      + warn.slice(0, 8).map(r => `<a class="alert soon" href="#/group/${r.g.id}/t/${encodeURIComponent(r.s.id)}"><span class="badge">${r.score}</span><span class="at">${tag(r.g)}<b>${esc(r.s.name)}</b> · ${esc(r.why.join(' · '))}</span>${ic('chevron-right')}</a>`).join('')) || empty('Every trainee is on track. 👌'))
    : (chk.length ? chk.slice(0, 10).map(([x, h]) => `<a class="alert" href="${h}"><span class="at">${esc(x)}</span>${ic('chevron-right')}</a>`).join('') + (chk.length > 10 ? `<p class="sub">+ ${chk.length - 10} more</p>` : '') : empty('Nothing missing this week. 👌'));
  return card('Needs you', `<div class="seg tabs3">${tabs.map(([k, l, n]) => `<button class="${t === k ? 'on' : ''}" data-act="dtab" data-v="${k}">${l}${n ? ` <span class="cnt">${n}</span>` : ''}</button>`).join('')}</div><div class="needs">${body}</div>`, '', 'span2');
}

/* group page with tabs */
const GTABS = [['overview', 'Overview', 'layout-dashboard'], ['sessions', 'Sessions', 'presentation'], ['trainees', 'Trainees', 'users'], ['tests', 'Tests', 'certificate'], ['more', 'More', 'grid-dots']];
function vGroupTabs(g) {
  const studs = roster(g), m = g.marks || {}, ar = attendanceRate(g), cc1 = ccAvg(g, 'cc1'), cc2 = ccAvg(g, 'cc2'), pr = g.profile || {};
  let t = ls.get('hub.gtab.' + g.id, 'overview'); if (!GTABS.find(x => x[0] === t)) t = 'overview';
  const next = g.sessions.find(s => !s.doneDate);
  const sessList = card('Sessions', `<div class="list">${g.sessions.map(s => { const [c, l] = sessStatus(s); return `<a class="row" href="#/group/${g.id}/s/${s.n}"><span class="n">S${s.n}</span><span class="t"><b>${esc(s.title)}</b><span class="muted">${s.doneDate ? 'Done ' + fmt(s.doneDate) : fmt(s.plannedDate)}${assessFor(g, s.n).length ? ' · ' + assessFor(g, s.n).map(a => a.type).join(' + ') : ''}${isTeams(s) ? ' · Teams' : ''}${s.lessonFileId ? ' · lesson ✓' : ''}${s.hw ? ' · homework ✓' : ''}</span></span><span class="pill ${c}">${l}</span></a>`; }).join('')}</div>`);
  const weekly = card('Weekly lessons', `<p class="sub">${g.autoLessons ? 'Every Saturday Claude builds the lessons of the coming week for this group, with the fiches and homework.' : 'Claude builds lessons when you ask. Turn this on once the course plan is agreed.'}</p><div class="actions"><button class="${g.autoLessons ? 'primary' : ''}" data-act="autoles" data-g="${esc(g.id)}">${ic(g.autoLessons ? 'check' : 'sparkles')} ${g.autoLessons ? 'Automatic every Saturday: ON' : 'Build lessons automatically every Saturday'}</button></div>`);
  const trainees = card(`Trainees <span class="muted">(${studs.length})</span>`, studs.length ? studs.map((s, i) => { const k = m[s.id] || {}, a = absCount(g, s.id), b = ((g.badges || {})[s.id] || []).length; return `<a class="st" href="#/group/${g.id}/t/${encodeURIComponent(s.id)}"><span class="no">${i + 1}</span>${avatar(s)}<span class="t">${esc(s.name)}${k.level ? `<span class="muted"> · ${esc(k.level)}</span>` : ''}</span>${s.tel ? `<span class="pill" title="WhatsApp number added">${ic('brand-whatsapp')}</span>` : ''}${b ? `<span class="pill">${ic('trophy')} ${b}</span>` : ''}${a ? `<span class="pill ${a >= 3 ? 'late' : ''}">${a} abs</span>` : ''}${k.cc1 !== undefined ? `<span class="pill">${esc(k.cc1)}</span>` : ''}${ic('chevron-right')}</a>`; }).join('') : empty('Send the class list to Claude (Week 1 pack) and the trainees are added.'), `<span class="stools"><a class="btn" href="#/group/${g.id}/students/new" aria-label="Add a trainee">${ic('user-plus')}</a><a class="btn" href="#/group/${g.id}/students" aria-label="Edit the list">${ic('pencil')}</a></span>`, 'tight');
  const tests = card('Assessments', `<div class="list">${g.assessments.map(a => `<a class="row" href="${a.type === 'Diagnostic' ? `#/grading/${g.id}/${a.type}` : `#/tests/${g.id}/${a.type}`}"><span class="n">${ic(a.type === 'EFM' ? 'certificate' : a.type === 'Diagnostic' ? 'zoom-check' : 'clipboard-check')}</span><span class="t"><b>${esc(a.type)}${a.format ? ' · ' + esc(a.format) : ''}</b><span class="muted">${esc(a.covers || '')} · ${a.doneDate ? 'done ' + fmt(a.doneDate) : fmt(a.plannedDate)}${a.type === 'EFM' && a.plannedDate && !a.doneDate ? ' · proposal due ' + fmt(addDays(a.plannedDate, -20)) : ''}</span></span><span class="pill ${a.doneDate ? 'done' : ''}">${a.doneDate ? 'Done' : 'Coming'}</span></a>`).join('')}</div>`);
  const body = {
    overview: `${next ? card('Next session', `<a class="row" href="#/group/${g.id}/s/${next.n}"><span class="n">S${next.n}</span><span class="t"><b>${esc(next.title)}</b><span class="muted">${fmt(next.plannedDate)}${next.plannedTime ? ' · ' + esc(next.plannedTime) : g.time ? ' · ' + esc(g.time) : ''}${' · ' + esc(placeOf(g, next))} · ${next.lessonFileId ? 'lesson ready ✓' : 'no lesson yet'}</span></span>${ic('chevron-right')}</a><div class="actions"><a class="btn primary" href="#/class/${g.id}/${next.n}">${ic('player-play')} Start class</a><a class="btn" href="#/lessons/${g.id}">${ic('presentation')} Lessons</a></div>`) : ''}
      ${moduleCard(g)}${card('Trainee page', `<p class="sub">${studs.filter(x => x.tel).length}/${studs.length} WhatsApp numbers · ${g.waLink ? 'class group link saved ✓' : 'no class group link yet'}</p><div class="actions"><a class="btn" href="#/qr">${ic('qrcode')} QR poster</a><button data-act="gtab" data-g="${esc(g.id)}" data-v="trainees">${ic('users')} Trainee page and WhatsApp</button></div>`)}`,
    sessions: `${sessList}${card(`${ic('device-laptop')} Online sessions (Teams)`, `<p class="sub"><b>${onlineHours(g)} h / ${teamsMax(g)} h</b> online${g.sessions.some(isTeams) ? ': ' + g.sessions.filter(isTeams).map(s => 'S' + s.n).join(', ') : ''}. Open a session › “Where” to put it on Teams.</p>${progBar(Math.min(100, Math.round(onlineHours(g) / teamsMax(g) * 100)))}<div class="actions"><button data-act="tmax" data-g="${esc(g.id)}">Change the limit</button></div>`)}${weekly}`,
    trainees: `${trainees}${traineePageCard(g)}${demoCard(g)}<div class="actions"><a class="btn" href="#/messages/${g.id}">${ic('message')} Messages</a><a class="btn" href="#/sendmany/${g.id}">${ic('brand-whatsapp')} Send to several</a><a class="btn" href="#/seats/${g.id}">${ic('grid-dots')} Seating plan</a><a class="btn" href="#/speak/${g.id}">${ic('microphone')} Presentations</a><a class="btn" href="#/insights/${g.id}">${ic('chart-line')} Insights</a></div>`,
    tests: `${tests}<div class="actions"><a class="btn" href="#/tests/${g.id}">${ic('certificate')} Tests</a><a class="btn" href="#/grading/${g.id}">${ic('clipboard-check')} Grading</a><a class="btn" href="#/homework/${g.id}">${ic('list-check')} All homework</a></div>`,
    more: `${card('Documents (French)', `<div class="actions"><a class="btn" href="#/report/module/${g.id}">${ic('file-text')} Rapport de fin de module</a><a class="btn" href="#/appr/${g.id}">${ic('pencil')} Appréciations</a><a class="btn" href="#/cards/${g.id}">${ic('file-text')} Report cards</a><a class="btn" href="#/cert/${g.id}">${ic('certificate')} Certificate</a><a class="btn" href="#/ref/${g.id}">${ic('list-check')} Programme coverage</a></div>`)}
      ${card('Course', `<div class="actions"><a class="btn" href="#/review/${g.id}">${ic('chart-line')} Module review</a><button data-act="libsave" data-g="${esc(g.id)}">${ic('book')} Save to the library</button><a class="btn" href="#/copycourse/${g.id}">${ic('copy-plus')} Copy the course</a></div>`)}
      ${waLinkCard(g)}${shareCard(g)}
      ${etabs().length > 1 ? card('Establishment', `<select data-act="getab" data-g="${esc(g.id)}">${etabs().map(e => `<option value="${esc(e.id)}" ${etabOf(g).id === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select>`) : ''}
      ${card('Filière profile', (pr.jobs || pr.vocab || pr.situations) ? `${pr.jobs ? `<p><b>Jobs</b><br>${pr.jobs.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</p>` : ''}${pr.situations ? `<p><b>Workplace situations</b><br>${pr.situations.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</p>` : ''}${pr.vocab ? `<p><b>Key vocabulary</b><br>${pr.vocab.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</p>` : ''}` : empty('Claude will add the jobs, situations and vocabulary of this filière.'))}`,
  }[t];
  return `${back('#/groups', 'Groups')}
  ${head(esc(g.filiere) + ' · ' + esc(g.niveau) + ' ' + esc(g.annee), esc(g.code), `<span class="tag" style="--c:${esc(g.color)}">${esc(g.moduleCode || g.module)}</span>`)}
  <div class="kpis"><div class="kpi"><span>Hours</span><b>${doneHours(g)}<small>/${g.hours}</small></b>${progBar(pct(g))}</div><div class="kpi"><span>Attendance</span><b>${ar !== null ? ar + '%' : '—'}</b></div><div class="kpi"><span>CC1 avg</span><b>${cc1 !== null ? cc1.toFixed(1) : '—'}</b></div><div class="kpi"><span>CC2 avg</span><b>${cc2 !== null ? cc2.toFixed(1) : '—'}</b></div></div>
  <div class="gtabs">${GTABS.map(([k, l, i]) => `<button class="${t === k ? 'on' : ''}" data-act="gtab" data-g="${esc(g.id)}" data-v="${k}">${ic(i)}<span>${l}</span></button>`).join('')}</div>
  <div class="gbody">${body}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'dtab') { ls.set('hub.dtab', b.dataset.v); render(); }
  if (b.dataset.act === 'gtab') { ls.set('hub.gtab.' + b.dataset.g, b.dataset.v); const y = scrollY; render(); scrollTo(0, Math.min(y, ($('.gtabs') || { offsetTop: 0 }).offsetTop - 70)); }
});
