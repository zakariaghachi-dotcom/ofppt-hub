/* OFPPT Hub v3.2 — new group in 2 minutes, course library, module review, DP read-only page,
   change of establishment, monthly hours statement, class WhatsApp link, teacher's WhatsApp username,
   Friday reminder. */
'use strict';
const waHandle = () => (DATA.trainer || {}).wa || '';
const waMe = () => waHandle() ? 'https://wa.me/' + waHandle().replace(/^@/, '') : '';
const curEtab = () => etabs().find(e => e.id === (DATA.trainer || {}).etab) || etabs()[0];
const slug = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

/* ---------- course library ---------- */
function libId(g) { return 'lib-' + slug(g.filiereCode || g.filiere || g.code) + '-' + (g.level || 'x').toLowerCase(); }
function libSessions(list) { return list.map(s => { const c = JSON.parse(JSON.stringify(s)); for (const k of ['doneDate', 'doneHours', 'contentDone', 'absents', 'lates', 'reflection', 'exit', 'notes', 'needsConfirm', 'plannedDate', 'plannedTime', 'room', 'recapOpen']) delete c[k]; if (c.hw) { delete c.hw.due; delete c.hw.open; } return c; }); }
function libTests(g) { return g.assessments.map(a => JSON.parse(JSON.stringify({ type: a.type, afterSession: a.afterSession, covers: a.covers, format: a.format, plan: a.plan, reading: a.reading, writingTask: a.writingTask, topics: a.topics, prepMin: a.prepMin, talkMin: a.talkMin }))); }
function libEntry(g) {
  return { id: libId(g), name: `${g.filiere || g.code} · ${g.level || ''}`.trim(), filiere: g.filiere, filiereCode: g.filiereCode, niveau: g.niveau, annee: g.annee, module: g.module, moduleCode: g.moduleCode,
    hours: g.hours, sessionLength: g.sessionLength, level: g.level, color: g.color, profile: g.profile || null, courseMap: g.courseMap || null, objectif: g.objectif || '',
    from: g.code, at: today(), review: g.review || null, sessions: libSessions(g.sessions), assessments: libTests(g) };
}
function saveToLibrary(g) { queue({ type: 'upsert', path: ['library'], match: { id: libId(g) }, value: libEntry(g) }); }
function vLibrary() {
  const L = DATA.library || [];
  return `${back('#/groups', 'Groups')}${head('Every finished course, ready to reuse with a new group', 'Course library')}
  <div class="actions"><a class="btn primary" href="#/newgroup">${ic('plus')} New group</a></div>
  ${L.length ? `<div class="cards2">${L.map(t => { const les = (t.sessions || []).filter(s => s.lessonFileId).length, hw = (t.sessions || []).filter(s => s.hw).length;
    return card(`<span class="tag" style="--c:${esc(t.color || '#1F7A80')}">${esc(t.level || '')}</span> ${esc(t.filiere || t.name)}`, `<p class="sub">${esc(t.module || '')} · ${t.hours || ''} h · ${(t.sessions || []).length} sessions · ${les} lessons · ${hw} homework quizzes<br>Last version from ${esc(t.from || '')} · ${esc(fmt(t.at))}</p>
      ${t.review && t.review.notes ? `<p class="wtext">${esc(t.review.notes)}</p>` : ''}
      <div class="actions"><a class="btn primary" href="#/newgroup/${esc(t.id)}">${ic('copy-plus')} New group with this course</a><button class="danger" data-act="libdel" data-id="${esc(t.id)}">${ic('trash')} Delete</button></div>`); }).join('')}</div>`
    : card('', empty('Empty for now. A course is saved here when you close a module (or with “Save to the library” on the group’s Module review).'))}`;
}

/* ---------- new group in 2 minutes ---------- */
function vNewGroup(tplId) {
  const L = DATA.library || [], tpl = L.find(t => t.id === tplId), last = DATA.groups.slice().reverse().find(g => !g.archived) || {};
  return `${back('#/groups', 'Groups')}${head('Group, sessions, tests and lessons in one go', 'New group')}
  ${card('Fastest: send a photo of the timetable', `<p class="sub">Claude reads it, creates the groups with their sessions, tests and calendar. Then send the class list.</p><div class="actions"><button data-act="ask" data-t="New timetable: here is the photo — create the groups, sessions and calendar">${ic('camera')} Send the timetable to Claude</button></div>`)}
  ${card('Or type it here', `<form id="ngForm"><div class="sgrid">
    <div><label>Course</label><select name="tpl"><option value="">Empty course (Claude builds the lessons)</option>${L.map(t => `<option value="${esc(t.id)}" ${t.id === tplId ? 'selected' : ''}>${esc(t.name)} · from ${esc(t.from || '')}</option>`).join('')}${liveGroups().map(g => `<option value="g:${esc(g.id)}">Copy from ${esc(g.code)} (current)</option>`).join('')}</select></div>
    <div><label>Group code</label><input name="code" required placeholder="AA102"></div>
    <div><label>Filière</label><input name="filiere" value="${esc(tpl ? tpl.filiere || '' : '')}" placeholder="Assistant Administratif"></div>
    <div><label>Year</label><input name="niveau" value="${esc(tpl ? tpl.niveau || '' : '')}" placeholder="T · 1ère année"></div>
    <div><label>Level</label><select name="level">${LEVELS.map(l => `<option ${(tpl ? tpl.level : 'A2') === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label>Hours</label><select name="hours">${[40, 30, 20].map(h => `<option ${(tpl ? +tpl.hours : 40) === h ? 'selected' : ''}>${h}</option>`).join('')}</select></div>
    <div><label>Establishment</label><select name="etab">${etabs().map(e => `<option value="${esc(e.id)}" ${e.id === curEtab().id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></div>
    <div><label>First session</label><input type="date" name="start" required></div>
    <div><label>Time</label><input name="time" value="${esc(last.time || '13:30–18:30')}"></div>
    <div><label>Room</label><input name="room" value="${esc(last.room || '')}"></div>
    <div><label>Colour</label><input type="color" name="color" value="${esc(tpl ? tpl.color || '#1F7A80' : '#1F7A80')}"></div>
    </div><div class="actions"><button class="primary">${ic('plus')} Create the group</button></div>
    <p class="sub">Sessions every week on that weekday (holidays skipped). CC1 written after S3 · CC2 oral = the presentation each trainee prepares from S1 (Speak up, last hour of every session), in the session before the EFM · EFM in the last session. Next: the Week 1 pack opens; send the class list, then draw the presentation topics.</p></form>`)}`;
}
function blankCourse(hours, len, start) {
  const n = Math.max(1, Math.round(hours / (len || 5))), dates = planDates(start, n);
  const sessions = dates.map((d, i) => ({ n: i + 1, hours: len || 5, title: `Session ${i + 1}`, plannedDate: d }));
  const at = (k, after, covers) => ({ type: k, afterSession: after, covers, format: 'Written', plannedDate: dates[after - 1] });
  const tests = [{ type: 'Diagnostic', afterSession: 1, covers: '—', format: 'Written', plannedDate: dates[0] }];
  tests.push(at('CC1', Math.min(3, n - 2) || 1, 'S1–S3'), { ...at('CC2', Math.max(2, n - 1), 'Presentation prepared since S1'), format: 'Oral', speakGrid: true, prepMin: 0, talkMin: 3 }, at('EFM', n, `S1–S${n - 1}`));
  return { sessions, tests };
}
document.addEventListener('submit', e => {
  const f = e.target; if (f.id !== 'ngForm') return; e.preventDefault();
  const F = new FormData(f), code = String(F.get('code') || '').trim().toUpperCase(), start = F.get('start'); if (!code || DATA.groups.some(x => x.code === code)) return toast('Choose a new group code');
  const tv = F.get('tpl') || '', src = tv.startsWith('g:') ? groupById(tv.slice(2)) : (DATA.library || []).find(t => t.id === tv), hours = +F.get('hours') || 40;
  let sessions, tests;
  if (src && src.sessions && src.sessions.length) { const dates = planDates(start, src.sessions.length); sessions = libSessions(src.sessions).map((s, i) => { s.plannedDate = dates[i]; if (s.hw) s.hw.due = dates[i + 1] || addDays(dates[i], 7); return s; });
    tests = (src.assessments || []).map(a => { const c = JSON.parse(JSON.stringify(a)); delete c.doneDate; delete c.analysis; delete c.paper; delete c.published; delete c.remedialDone; delete c.online; if (c.type === 'CC1') { c.format = 'Written'; delete c.topics; } if (c.type === 'CC2') { Object.assign(c, { format: 'Oral', speakGrid: true, afterSession: Math.max(2, sessions.length - 1), covers: 'Presentation prepared since S1', prepMin: 0, talkMin: 3 }); delete c.topics; } const s = sessions.find(x => x.n === (c.afterSession || 1)); if (s) c.plannedDate = s.plannedDate; return c; });
    if (!tests.some(t => t.type === 'CC2')) { const n = sessions.length; tests.splice(tests.length - 1, 0, { type: 'CC2', afterSession: n - 1, covers: 'Presentation prepared since S1', format: 'Oral', speakGrid: true, prepMin: 0, talkMin: 3, plannedDate: sessions[n - 2].plannedDate }); } }
  else ({ sessions, tests } = blankCourse(hours, 5, start));
  const id = code.toLowerCase().replace(/[^a-z0-9]/g, ''), day = parseD(start).toLocaleDateString('fr-FR', { weekday: 'long' }), T = src || {};
  const ng = { id, code, filiere: F.get('filiere') || T.filiere || '', filiereCode: T.filiereCode || '', niveau: F.get('niveau') || T.niveau || '', annee: T.annee || '', module: T.module || 'Anglais technique', moduleCode: T.moduleCode || '',
    hours: src ? (T.hours || hours) : hours, sessionLength: T.sessionLength || 5, color: F.get('color') || T.color || '#1F7A80', level: F.get('level'), etab: F.get('etab'), room: F.get('room') || '', time: F.get('time') || '', day, startDate: start,
    objectif: T.objectif || '', profile: T.profile || null, courseMap: T.courseMap || null, autoLessons: true, speakPlan: true, students: [], sessions, assessments: tests, marks: {} };
  queue({ type: 'upsert', path: ['groups'], match: { id }, value: ng }); toast(`${code} created · ${sessions.length} sessions`); location.hash = `#/week1/${id}`;
});

/* ---------- module review (what worked / what didn't) ---------- */
function reviewRows(g) {
  return g.sessions.map(s => {
    const f = (g.fb || {})[s.n], cnt = f ? Object.values(f.c || {}).reduce((a, b) => a + b, 0) : 0, clar = cnt ? Object.entries(f.c).reduce((a, [k, v]) => a + k * v, 0) / cnt : null;
    const hard = f && f.hard ? Object.entries(f.hard).sort((a, b) => b[1] - a[1])[0] : null, S = s.hw ? hwStats(g, s) : null;
    return { s, clar, cnt, hard: hard && hard[0] !== 'Nothing' ? hard[0] : null, hwDone: S ? Math.round(S.done.length / Math.max(1, S.rows.length) * 100) : null, hwAvg: S ? S.avg : null, comments: f ? (f.comments || []).slice(-3) : [] };
  });
}
function vReview(g) {
  const R = reviewRows(g), good = R.filter(r => r.clar != null && r.clar >= 4 && (r.hwAvg == null || r.hwAvg >= 70)), bad = R.filter(r => (r.clar != null && r.clar < 3.5) || (r.hwAvg != null && r.hwAvg < 60) || (r.hwDone != null && r.hwDone < 50));
  const tests = g.assessments.filter(a => a.analysis && a.analysis.skills).map(a => { const sk = Object.entries(a.analysis.skills).sort((x, y) => x[1] - y[1]); return { a, weak: sk[0], strong: sk[sk.length - 1] }; });
  const col = v => v == null ? '' : v >= 70 ? 'good' : v >= 50 ? 'mid' : 'bad';
  return `${back('#/group/' + g.id, g.code)}${head(`${esc(g.code)} · to improve the course for the next group`, 'Module review')}
  <div class="cards2">${card('Worked well', good.length ? good.map(r => `<div class="row2"><span>S${r.s.n} · ${esc(r.s.title)}</span><b>${r.clar.toFixed(1)}/5${r.hwAvg != null ? ' · hw ' + r.hwAvg + '%' : ''}</b></div>`).join('') : empty('Not enough feedback yet.'))}
  ${card('To improve', bad.length ? bad.map(r => `<div class="row2"><span>S${r.s.n} · ${esc(r.s.title)}${r.hard ? ` <span class="pill warn">hardest: ${esc(r.hard)}</span>` : ''}</span><b>${r.clar != null ? r.clar.toFixed(1) + '/5' : ''}${r.hwAvg != null ? ' · hw ' + r.hwAvg + '%' : ''}${r.hwDone != null && r.hwDone < 50 ? ' · done ' + r.hwDone + '%' : ''}</b></div>`).join('') : empty('Nothing stands out.'))}</div>
  ${card('Session by session', `<div class="tbl"><table><tr><th>Session</th><th>Clarity (votes)</th><th>Hardest part</th><th>Homework done</th><th>Homework score</th><th>Comments</th></tr>${R.map(r => `<tr><td>S${r.s.n} · ${esc(r.s.title)}</td><td>${r.clar == null ? '—' : r.clar.toFixed(1) + '/5 (' + r.cnt + ')'}</td><td>${esc(r.hard || '—')}</td><td class="${col(r.hwDone)}">${r.hwDone == null ? '—' : r.hwDone + '%'}</td><td class="${col(r.hwAvg)}">${r.hwAvg == null ? '—' : r.hwAvg + '%'}</td><td class="sub">${r.comments.map(esc).join(' · ')}</td></tr>`).join('')}</table></div>`)}
  ${tests.length ? card('Tests', tests.map(t => `<div class="row2"><span>${esc(t.a.type)}</span><span>strongest <b>${esc(t.strong[0])}</b> ${t.strong[1]}% · weakest <b>${esc(t.weak[0])}</b> ${t.weak[1]}%</span></div>`).join('')) : ''}
  ${card('My notes for next time', `<textarea id="revNotes" rows="5" placeholder="e.g. S4: shorten the reading; S6: more speaking practice; game in S3 worked very well">${esc((g.review || {}).notes || '')}</textarea>
    <div class="actions"><button data-act="revsave" data-g="${esc(g.id)}">${ic('check')} Save my notes</button><button class="primary" data-act="libsave" data-g="${esc(g.id)}">${ic('book')} Save the course to the library</button><button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code}: improve the course in the library from the module review (feedback, homework results, test analysis and my notes) — rewrite the weak sessions' activities, homework and bank items`)}">${ic('sparkles')} Improve it with Claude</button></div>
    <p class="sub">The library keeps the newest version for “${esc(g.filiere || g.code)} · ${esc(g.level || '')}”. New groups start from it.</p>`)}`;
}

/* ---------- read-only page for the DP ---------- */
function dpCard() {
  const sh = (DATA.dpShares || []).find(x => x.on !== false), api = ls.get(LS.api), url = sh && api ? `${STUDENT_PAGE.replace('student.html', 'dp.html')}#a=${encodeURIComponent(api)}&t=${sh.token}` : '';
  return card(`${ic('eye')} Page pour le Directeur Pédagogique`, `<p class="sub">A read-only page in French: progression, hours done, attendance, tests and marks of every group. Always up to date, nothing to print. Only people with the link can open it.</p>
    ${sh ? `<input readonly value="${esc(url)}" onclick="this.select()"><div class="actions"><button data-act="copytxt" data-v="${esc(url)}">${ic('copy')} Copy the link</button><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${ic('link')} Open</a><button class="danger" data-act="dpoff">Stop the link</button></div>
    <textarea id="dpMsg" rows="4">${esc(`Bonjour Monsieur le Directeur,\n\nVoici le lien de suivi de mes groupes d'anglais (progression, heures réalisées, assiduité et évaluations), mis à jour en continu :\n${url}\n\nCordialement,\n${(DATA.trainer || {}).nom || ''}`)}</textarea><div class="actions"><button data-act="copy" data-id="dpMsg">${ic('copy')} Copy the message</button></div>`
    : `<div class="actions"><button class="primary" data-act="dpon">${ic('link')} Create the link</button></div>`}<p class="sub">Needs the sync script v9.</p>`);
}

/* ---------- monthly hours statement (French) ---------- */
function vReportHours(ym) {
  ym = ym || today().slice(0, 7); const [y, m] = ym.split('-').map(Number), prev = iso(new Date(y, m - 2, 15)).slice(0, 7), next = iso(new Date(y, m, 15)).slice(0, 7);
  const label = new Date(y, m - 1, 15).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const rows = DATA.groups.concat((DATA.archives || []).map(z => ({ ...z, id: z.gid, sessions: z.done || [], archivedStub: true }))).flatMap(g => g.sessions.filter(s => s.doneDate && s.doneDate.startsWith(ym)).map(s => ({ g, s }))).sort((a, b) => a.s.doneDate.localeCompare(b.s.doneDate));
  const tot = {}; rows.forEach(({ g, s }) => { tot[g.code] = (tot[g.code] || 0) + +(s.doneHours ?? s.hours); }); const all = Object.values(tot).reduce((a, b) => a + b, 0);
  const planned = DATA.groups.flatMap(g => g.sessions.filter(s => !s.doneDate && s.plannedDate && s.plannedDate.startsWith(ym) && s.plannedDate < today()).map(s => ({ g, s })));
  return `<div class="noprint">${back('#/admin', 'Admin')}${head('French · heures réalisées', 'Monthly hours')}<div class="actions"><a class="btn" href="#/report/hours/${prev}">${ic('chevron-left')} Previous month</a><a class="btn" href="#/report/hours/${next}">Next month ${ic('chevron-right')}</a><button data-act="hoursxls" data-v="${ym}">${ic('table')} Excel</button>${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print / PDF</button>`}<button data-act="ask" data-t="${esc(`Make the PDF of the monthly hours statement (#/report/hours/${ym}) with my signature`)}">${ic('pdf')} PDF from Claude</button></div>
    ${planned.length ? `<p class="sub">⚠ ${planned.length} past session(s) this month are not marked done: ${planned.map(({ g, s }) => `${esc(g.code)} S${s.n}`).join(', ')}.</p>` : ''}</div>
  <div class="doc"><section class="page">${docHead('État des heures réalisées', `Mois de ${label}`)}
    <div class="tbl"><table><tr><th>Date</th><th>Groupe</th><th>Filière</th><th>Module</th><th>Séance</th><th>Établissement</th><th>Heures</th></tr>
    ${rows.map(({ g, s }) => `<tr><td>${esc(fmtFr(s.doneDate))}</td><td>${esc(g.code)}</td><td>${esc(g.filiere || '')}</td><td>${esc(g.module || '')}</td><td>S${s.n}${isTeams(s) ? ' (à distance)' : ''}</td><td>${esc(g.archivedStub ? g.etabName || '' : etabOf(g).name)}</td><td>${s.doneHours ?? s.hours} h</td></tr>`).join('') || '<tr><td colspan="7">Aucune séance réalisée ce mois-ci.</td></tr>'}</table></div>
    <h3>Récapitulatif</h3><div class="tbl"><table><tr><th>Groupe</th><th>Heures du mois</th><th>Heures réalisées depuis le début du module</th><th>Masse horaire</th></tr>${DATA.groups.filter(g => tot[g.code] || (!g.archived && g.sessions.some(s => (s.plannedDate || '').startsWith(ym)))).map(g => `<tr><td>${esc(g.code)}</td><td>${tot[g.code] || 0} h</td><td>${doneHours(g)} h</td><td>${g.hours} h</td></tr>`).join('')}${(DATA.archives || []).filter(z => tot[z.code]).map(z => `<tr><td>${esc(z.code)}</td><td>${tot[z.code]} h</td><td>${z.hoursDone || ''} h</td><td>${z.hours || ''} h</td></tr>`).join('')}<tr><th>Total</th><th>${all} h</th><th></th><th></th></tr></table></div>
    <p>Arrêté le présent état à ${all} heure(s) pour le mois de ${label}.</p>
    <div class="fsign"><div class="sign">Visa du Directeur Pédagogique : ______________________</div>${trainerSign()}</div></section></div>`;
}
function hoursXls(ym) {
  const rows = DATA.groups.concat((DATA.archives || []).map(z => ({ ...z, sessions: z.done || [], archivedStub: true }))).flatMap(g => g.sessions.filter(s => s.doneDate && s.doneDate.startsWith(ym)).map(s => [fmtFr(s.doneDate), g.code, g.filiere || '', g.module || '', 'S' + s.n + (isTeams(s) ? ' (à distance)' : ''), g.archivedStub ? g.etabName || '' : etabOf(g).name, +(s.doneHours ?? s.hours)]));
  xls(`Heures realisees - ${ym}`, [[ym, [['Date', 'Groupe', 'Filière', 'Module', 'Séance', 'Établissement', 'Heures']].concat(rows)]]);
}

/* ---------- change of establishment (e.g. Guelmim) ---------- */
function vMove() {
  const cur = curEtab(), others = etabs().filter(e => e.id !== cur.id);
  return `${back('#/settings', 'Settings')}${head('For a move such as Aït Melloul → Guelmim', 'Change of establishment')}
  ${card('1 · Current establishment', `<p class="sub">Used for new groups, for the header of the documents that are not tied to one group, and for the calendar place.</p><select data-act="curetab">${etabs().map(e => `<option value="${esc(e.id)}" ${e.id === cur.id ? 'selected' : ''}>${esc(e.name)}${e.city ? ' · ' + esc(e.city) : ''}</option>`).join('')}</select>${others.length ? '' : '<p class="sub">Add the new establishment in step 2 first.</p>'}`)}
  ${card('2 · Add the new establishment', `<form id="etabForm" class="sgrid"><div><label>Name</label><input name="name" placeholder="ISTA Guelmim"></div><div><label>City</label><input name="city" placeholder="Guelmim"></div><div><label>Direction régionale</label><input name="dr" placeholder="Direction Régionale Guelmim-Oued Noun"></div></form><div class="actions"><button class="primary" form="etabForm" type="submit">${ic('plus')} Add</button></div>`)}
  ${card('3 · New groups', `<div class="actions"><button data-act="ask" data-t="New timetable (new establishment): here is the photo — create the groups, sessions and calendar">${ic('camera')} Send the new timetable to Claude</button><a class="btn" href="#/newgroup">${ic('plus')} Create a group by hand</a><a class="btn" href="#/library">${ic('book')} Course library</a></div>`)}
  ${card('4 · Finish the old groups', liveGroups().filter(g => etabOf(g).id !== cur.id).map(g => `<div class="row"><span class="tag" style="--c:${esc(g.color)}">${esc(g.code)}</span><span class="t"><b>${esc(etabOf(g).name)}</b><span class="muted">${g.sessions.filter(s => s.doneDate).length}/${g.sessions.length} sessions done</span></span><a class="btn" href="#/close/${g.id}">${ic('archive')} Close the module</a></div>`).join('') || empty('No open group left in the other establishments.'))}
  ${card('5 · Tell the administration', `<textarea id="moveMsg" rows="6">${esc(`Objet : Prise de fonction\n\nMonsieur le Directeur,\n\nJ'ai l'honneur de vous informer de ma prise de fonction en qualité de formateur d'anglais au sein de votre établissement à compter du ${fmtFr(today())}.\n\nJe reste à votre disposition pour toute information complémentaire.\n\nVeuillez agréer, Monsieur le Directeur, l'expression de mes salutations distinguées.\n\n${(DATA.trainer || {}).nom || ''}`)}</textarea><div class="actions"><button data-act="copy" data-id="moveMsg">${ic('copy')} Copy</button><button data-act="ask" data-t="Prépare : lettre de prise de fonction au nouvel établissement (${esc(cur.name)}), signée">${ic('sparkles')} Signed letter from Claude</button></div>`)}`;
}

/* ---------- small cards used elsewhere ---------- */
function waLinkCard(g) {
  return card(`${ic('brand-whatsapp')} Class WhatsApp group`, `<p class="sub">Create the group in WhatsApp, then Group info › Invite via link › Copy, and paste it here. It goes into the welcome message and onto the trainee page (“Join the class WhatsApp group”).</p>
    <div class="crow"><input id="waLinkIn" value="${esc(g.waLink || '')}" placeholder="https://chat.whatsapp.com/…"><button class="primary" data-act="walink" data-g="${esc(g.id)}">${ic('check')} Save</button></div>`);
}
function myWaCard() {
  return card(`${ic('brand-whatsapp')} My WhatsApp`, `<p class="sub">Your WhatsApp username is shown to trainees instead of your phone number (trainee page, welcome and goodbye messages).</p><div class="crow"><input id="waIn" value="${esc(waHandle())}" placeholder="@username"><button class="primary" data-act="wasave">${ic('check')} Save</button></div>${waMe() ? `<p class="sub">Trainees open <b>${esc(waMe().replace('https://', ''))}</b>. Phone number kept for French documents only.</p>` : ''}`);
}
function catchCard(g, s) {
  if (!s.doneDate || !(s.absents || []).length) return '';
  const c = (g.catchup || {})[s.n] || {}, list = (s.absents || []).map(id => student(g, id)).filter(Boolean);
  return card(`${ic('refresh')} Catch-up (absent trainees)`, `<p class="sub">Absent trainees see “Catch up S${s.n}” on their page: summary, key words, 5-question quiz.</p>${list.map(st => { const x = c[st.id]; return `<div class="row2"><span>${esc(st.name)}</span>${x ? `<span class="pill done">✓ ${x.score}/${x.max} · ${esc(fmt(x.at.slice(0, 10)))}</span>` : '<span class="pill warn">not yet</span>'}</span></div>`; }).join('')}`);
}
function mockCard(g, a) {
  const m = (g.mocks || {})[a.type]; if (!m) return '';
  const rows = roster(g).map(s => ({ s, x: m[s.id] })), done = rows.filter(r => r.x);
  return card(`${ic('list-check')} Practice test on the trainee page`, `<p class="sub">${done.length}/${rows.length} trainees practised · average best ${done.length ? Math.round(done.reduce((t, r) => t + r.x.best / Math.max(1, r.x.max) * 100, 0) / done.length) : 0}%</p>${done.sort((p, q) => q.x.best / q.x.max - p.x.best / p.x.max).map(r => `<div class="row2"><span>${esc(r.s.name)}</span><b>${r.x.best}/${r.x.max} · ${r.x.tries} try(s)</b></div>`).join('')}`);
}

/* ---------- actions ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g);
  if (act === 'libdel') { if (!confirm('Delete this course from the library? Groups already created keep their sessions.')) return; queue({ type: 'remove', path: ['library'], match: { id: b.dataset.id } }); return toast('Deleted'); }
  if (act === 'libsave' && g) { saveToLibrary(g); return toast(`Saved to the library: ${g.filiere || g.code} · ${g.level || ''}`); }
  if (act === 'revsave' && g) { queue({ type: 'merge', path: ['groups', { id: g.id }], value: { review: { notes: $('#revNotes').value.trim(), at: today() } } }); return toast('Notes saved'); }
  if (act === 'dpon') { queue({ type: 'upsert', path: ['dpShares'], match: { token: '' }, value: { token: newCode() + newCode() + newCode(), at: today(), on: true } }); return toast('Link created'); }
  if (act === 'dpoff') { if (!confirm('Stop the link? The DP will not be able to open it any more.')) return; queue({ type: 'set', path: ['dpShares'], value: [] }); return toast('Link stopped'); }
  if (act === 'hoursxls') return hoursXls(b.dataset.v);
  if (act === 'walink' && g) { const v = $('#waLinkIn').value.trim(); if (v && !/^https:\/\/chat\.whatsapp\.com\//.test(v)) return toast('Paste the invite link (https://chat.whatsapp.com/…)'); queue({ type: 'merge', path: ['groups', { id: g.id }], value: { waLink: v || null } }); return toast('Saved'); }
  if (act === 'wasave') { let v = $('#waIn').value.trim().replace(/\s/g, ''); if (v && !v.startsWith('@')) v = '@' + v; queue({ type: 'merge', path: ['trainer'], value: { wa: v } }); return toast('Saved'); }
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.act === 'curetab') { queue({ type: 'merge', path: ['trainer'], value: { etab: e.target.value } }); toast('Current establishment changed'); } });

/* ---------- Friday evening: what is not done this week (phone notification) ---------- */
function fridayReminders(startId) {
  const out = [], items = typeof weeklyCheck === 'function' ? weeklyCheck() : [], n = items.length;
  for (let k = 0, d = new Date(); out.length < 4 && k < 35; k++, d = new Date(Date.now() + k * 864e5)) {
    if (d.getDay() !== 5) continue; const at = new Date(d); at.setHours(19, 0, 0, 0); if (at <= new Date()) continue;
    out.push({ id: startId + out.length, title: 'Friday week check', body: n ? `At the last sync: ${n} thing(s) not done (${items.slice(0, 2).map(x => Array.isArray(x) ? x[0] : String(x)).join(' · ')}). Open the app for the up-to-date list.` : 'Open the app to check that reports, marks and writings are up to date.', at });
  }
  return out;
}

/* ---------- health check, demo trainee, end-of-year export ---------- */
let HC = null;
async function runHealth() {
  const R = [], add = (ok, t, fix) => R.push([ok, t, fix || '']);
  HC = { running: true, rows: R }; render();
  let v = null; try { const r = await API.get({ action: 'ping' }); v = r.version; } catch (e) { }
  add(v != null, v != null ? `Sync script answers (version ${v})` : 'Sync script does not answer', 'Check the internet connection, or redeploy the script.');
  if (v != null) add(v >= 12, `Script version ${v} ${v >= 12 ? '= latest' : '< 12'}`, 'Deploy “OFPPT Hub – script de synchro v12 (à copier)”.');
  const p = ls.get(LS.pending, []).length; add(!p, p ? `${p} change(s) waiting to be sent` : 'Every change is sent to Drive', 'Tap the sync button while online.');
  let used = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); used += ((localStorage.getItem(k) || '').length + k.length) * 2; } } catch (e) { }
  const mb = used / 1048576; add(mb < 3.5, `Storage used in this browser: ${mb.toFixed(1)} MB of about 5 MB`, 'Archive finished groups (Close the module).');
  const dg = liveGroups().find(g => (g.students || []).some(s => s.demo));
  if (dg && v != null) { try { const api = ls.get(LS.api), r = await (await fetch(`${api}?${new URLSearchParams({ action: 'trainee', name: 'demo trainee', dob: '20000101' })}`)).json(); add(!!r.ok, r.ok ? 'Trainee page sign-in works (demo trainee)' : 'Trainee page sign-in fails: ' + (r.error || ''), 'Check the demo trainee, then the script.'); } catch (e) { add(false, 'Trainee page cannot be reached', 'Check the internet connection.'); } }
  else add(false, 'No demo trainee yet: sign-in not tested', 'Group › Trainees › “Add a demo trainee”.');
  if (v != null) { const g = liveGroups()[0]; try { const r = await API.get({ action: 'otmonitor', gid: g ? g.id : 'x', type: 'CC1' }); add(!!r.ok, r.ok ? 'Online tests are available' : 'Online tests: ' + (r.error || 'no answer'), 'Deploy script v10 or later.'); } catch (e) { add(false, 'Online tests cannot be reached', ''); } }
  HC = { running: false, rows: R }; render();
}
function healthCard() {
  return card(`${ic('heart-rate-monitor')} Health check`, `<p class="sub">Checks the script, the sync, the storage, the trainee page sign-in and online tests. Run it after a script update and before an online test.</p>
    ${HC ? HC.rows.map(([ok, t, fix]) => `<div class="row"><span class="pill ${ok ? 'done' : 'warn'}">${ok ? '✓' : '!'}</span><span class="t"><b>${esc(t)}</b>${!ok && fix ? `<span class="muted">${esc(fix)}</span>` : ''}</span></div>`).join('') + (HC.running ? '<p class="sub">Checking…</p>' : '') : ''}
    <div class="actions"><button class="primary" data-act="health">${ic('player-play')} ${HC ? 'Run again' : 'Run the health check'}</button></div>`);
}
function demoCard(g) {
  const d = (g.students || []).find(s => s.demo);
  return card(`${ic('eye')} See what trainees see`, d ? `<p class="sub">Demo trainee: sign in on the trainee page with <b>Demo Trainee</b> · date of birth <b>01/01/2000</b>. Not counted in lists, attendance, marks or documents.</p><div class="actions"><button data-act="demoopen">${ic('link')} Open the trainee page as the demo trainee</button><button data-act="demodel" data-g="${esc(g.id)}">${ic('trash')} Remove the demo trainee</button></div>`
    : `<p class="sub">Add a demo trainee to this group to open the trainee page exactly as a trainee sees it (lessons, homework, online tests).</p><div class="actions"><button data-act="demoadd" data-g="${esc(g.id)}">${ic('user-plus')} Add a demo trainee</button></div>`);
}
function exportCard() {
  return card(`${ic('download')} End-of-year export`, `<p class="sub">Everything for your records: all data (JSON), Excel files of marks and attendance, and the PDFs made by Claude. Finished groups are already in Drive › OFPPT Hub › archives.</p>
    <div class="actions"><button data-act="expjson">${ic('download')} All data (JSON)</button><a class="btn" href="#/exports">${ic('table')} Excel exports</a><button data-act="ask" data-t="${esc(`End-of-year export: make the PDFs of the classeur, the end-of-module reports, the results analyses and the relevés for every group of ${acYear(today())} (including the groups in the Drive archives) and put them in documents › Export ${acYear(today())}`)}">${ic('pdf')} All PDFs from Claude</button></div>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g);
  if (act === 'health') return runHealth();
  if (act === 'demoadd' && g) { queue({ type: 'upsert', path: ['groups', { id: g.id }, 'students'], match: { id: 'demo-' + g.id }, value: { demo: true, nom: 'DEMO', prenom: 'Trainee', name: 'DEMO Trainee', cef: '2000010100000' } }); return toast('Demo trainee added'); }
  if (act === 'demodel' && g) { queue({ type: 'remove', path: ['groups', { id: g.id }, 'students'], match: { id: 'demo-' + g.id } }); return toast('Demo trainee removed'); }
  if (act === 'demoopen') { try { localStorage.setItem('st.id', JSON.stringify({ name: 'demo trainee', dob: '20000101' })); localStorage.setItem('st.api', JSON.stringify(ls.get(LS.api))); localStorage.removeItem('st.data'); } catch (x) { } open(STUDENT_PAGE, '_blank'); return; }
  if (act === 'expjson') { const bl = new Blob([JSON.stringify(DATA, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = `OFPPT Hub - all data - ${today()}.json`; document.body.appendChild(a); a.click(); a.remove(); }
});
