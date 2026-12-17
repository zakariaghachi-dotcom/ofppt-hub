/* OFPPT Hub v3.1 — groups last 8 weeks: week 1 pack (start) and "Close the module" + archive (end). */
'use strict';
const addMonths = (d, n) => { const x = parseD(d); x.setMonth(x.getMonth() + n); return iso(x); };

/* ---------- week 1 pack ---------- */
function welcomeMsg(g) {
  return `Hello ${g.code} 👋 Welcome to the English module!\n\n📘 Your English page (lessons, summaries, homework, marks):\n${CLASS_LINK}\n\n1️⃣ Sign in with your full name and your date of birth.\n2️⃣ Tap “Install” to put it on your phone.\n3️⃣ In “Me”, add your WhatsApp number.\n\n📅 Class: ${g.day || ''} ${g.time || ''}${g.room ? ' · room ' + g.room : ''}${g.waLink ? `\n\n💬 Class WhatsApp group: ${g.waLink}` : ''}\nSee you in class!\n${DATA.trainer.nom || ''}${waHandle() ? ' · WhatsApp ' + waHandle() : ''}`;
}
function week1Checks(g) {
  const studs = roster(g), s1 = g.sessions[0] || {}, dob = studs.filter(s => dobOf(s)).length;
  return [
    [studs.length > 0, `Class list: ${studs.length} trainees`, studs.length ? '' : `<button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(g.code + ': class list attached (photo or file): create the trainees with their CEF')}">${ic('upload')} Send the class list</button>`],
    [studs.length && dob === studs.length, `Sign-in ready (date of birth from the CEF): ${dob}/${studs.length}`, ''],
    [!!s1.lessonFileId, `S1 lesson ready${s1.title ? ': ' + esc(s1.title) : ''}`, s1.lessonFileId ? '' : `<a class="btn" href="#/group/${g.id}/s/1">Open S1</a>`],
    [!!(s1.hw), 'S1 homework quiz ready', ''],
    [!!g.waLink, 'Class WhatsApp group link saved (step 3)', ''],
    ...(g.assessments.some(x => x.speakGrid) ? [(() => { const a = g.assessments.find(x => x.speakGrid), k = markKey(a.type), n = roster(g).filter(s => ((g.marks || {})[s.id] || {})[k + 'Topic']).length; return [roster(g).length && n === roster(g).length, `Presentation topics drawn (${a.type} oral): ${n}/${roster(g).length}`, `<a class="btn" href="#/tests/${g.id}/${a.type}">Topics and draw</a>`]; })()] : []),
    [!!g.sessions.length && g.sessions.every(s => s.plannedDate), `${g.sessions.length} sessions planned`, ''],
    [g.assessments.some(a => a.type === 'Diagnostic' && (a.doneDate || roster(g).some(s => ((g.marks || {})[s.id] || {}).diag != null))), 'Diagnostic test done (S1)', ''],
  ];
}
function vWeek1(g) {
  const qr = DATA.studentQr;
  return `${back('#/group/' + g.id, g.code)}${head(`${esc(g.code)} · everything for the first session`, 'Week 1 pack')}
  ${card('Ready?', week1Checks(g).map(([ok, t, act]) => `<div class="row"><span class="pill ${ok ? 'done' : 'warn'}">${ok ? '✓' : '!'}</span><span class="t">${t}</span>${act}</div>`).join(''))}
  <div class="cards2">
  ${card('1 · Show it on the projector', `<p class="sub">Trainees scan with their phone camera, or type the short link.</p>${qr ? `<div class="qrmini" style="width:200px;height:200px">${qr.svg}</div>` : ''}<p><b>${esc(CLASS_LINK.replace('https://', ''))}</b></p><div class="actions"><a class="btn primary" href="#/qr">${ic('printer')} QR poster</a></div>`)}
  ${card('2 · In class (5 minutes)', `<ol class="acts"><li>Everyone opens the page and signs in (full name + date of birth).</li><li>“Install” to put it on the phone.</li><li>Me › add the WhatsApp number.</li><li>Message your WhatsApp ${esc(waHandle() || 'username')} once (so they have it).</li><li>Join the class WhatsApp group (your invite link or QR).</li></ol><p class="sub">The Trainee page card shows who signed in and who added a number.</p>`)}
  </div>
  ${waLinkCard(g)}
  ${card('3 · Welcome message (WhatsApp)', `<textarea id="w1msg" rows="11">${esc(welcomeMsg(g))}</textarea><div class="actions"><button class="primary" data-act="copy" data-id="w1msg">${ic('copy')} Copy</button><button data-act="wa" data-id="w1msg">${ic('brand-whatsapp')} WhatsApp</button></div>`)}
  ${card('4 · Group picture', `<canvas id="gpic" width="640" height="640" style="width:180px;height:180px;border-radius:50%"></canvas><div class="actions"><button data-act="gpicdl" data-g="${esc(g.id)}">${ic('download')} Download</button><label class="inl"><input type="checkbox" id="gpicCode" checked> With ${esc(g.code)}</label></div>`)}`;
}
function drawGroupPic(g) {
  const c = $('#gpic'); if (!c) return; const x = c.getContext('2d'), withCode = ($('#gpicCode') || {}).checked !== false, col = g.color || '#1F7A80';
  const gr = x.createRadialGradient(190, 160, 40, 320, 320, 520); gr.addColorStop(0, col); gr.addColorStop(1, '#0b2b33'); x.fillStyle = gr; x.fillRect(0, 0, 640, 640);
  const draw = img => {
    x.fillStyle = '#fff'; const w = 190, h = 92; x.beginPath(); x.roundRect(320 - w / 2, 92, w, h, 20); x.fill(); if (img) x.drawImage(img, 320 - 76, 100, 152, 76);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `900 ${withCode ? (g.code.length > 6 ? 96 : 116) : 108}px Inter, system-ui, sans-serif`; x.fillText(withCode ? g.code : 'English', 320, withCode ? 330 : 320);
    x.fillStyle = '#F08A3E'; x.beginPath(); x.roundRect(170, withCode ? 362 : 352, 300, 66, 33); x.fill(); x.fillStyle = '#fff'; x.font = '800 38px Inter, system-ui, sans-serif'; x.fillText(withCode ? 'English' : 'Class', 320, withCode ? 408 : 398);
    const sur = (DATA.trainer.nom || '').split(' ')[0] || ''; x.font = '600 24px Inter, system-ui, sans-serif'; x.globalAlpha = .9; x.fillText(`${(g.filiere || '').split(' (')[0].split(' option ')[0].slice(0, 34)}${sur ? ' · Mr ' + sur.charAt(0) + sur.slice(1).toLowerCase() : ''}`, 320, withCode ? 468 : 458); x.globalAlpha = 1;
  };
  const img = new Image(); img.onload = () => draw(img); img.onerror = () => draw(null); img.src = 'icons/ofppt.png';
}

/* ---------- close the module ---------- */
function closeChecks(g) {
  const studs = roster(g), M = g.marks || {}, done = g.sessions.filter(s => s.doneDate).length, out = [];
  out.push([done === g.sessions.length, `Sessions done: ${done}/${g.sessions.length}`, done === g.sessions.length ? '' : `<a class="btn" href="#/group/${g.id}">Open the group</a>`]);
  for (const a of g.assessments.filter(a => a.type !== 'Diagnostic')) {
    const k = markKey(a.type), miss = studs.filter(s => (M[s.id] || {})[k] == null && !(M[s.id] || {})[k + 'Abs']).length;
    out.push([!miss, `${a.type}: ${studs.length - miss}/${studs.length} marks`, miss ? `<a class="btn" href="#/grading/${g.id}/${a.type}">Grade</a>` : '']);
    out.push([!!a.published || !studs.some(s => (M[s.id] || {})[k] != null), `${a.type}: marks ${a.published ? 'published' : 'not published'} on the trainee page`, a.published ? '' : `<button data-act="tpub" data-g="${esc(g.id)}" data-t="${a.type}">Publish</button>`]);
  }
  const open = g.sessions.filter(s => s.hw && s.hw.open !== false).length;
  out.push([!open, `Homework still open: ${open}`, open ? `<button data-act="hwcloseall" data-g="${esc(g.id)}">Close all</button>` : '']);
  const q = (g.questions || []).filter(x => !x.answer).length; out.push([!q, `Trainee questions without answer: ${q}`, q ? '<a class="btn" href="#/questions">Answer</a>' : '']);
  return out;
}
function goodbyeMsg(g) { return `Hello ${g.code} 👋\n\nOur English module is finished. Thank you for your work and your energy! 🎓\nYour marks are on your English page: ${CLASS_LINK}\nYou can still open your lesson summaries for revision for 30 days.\n\nGood luck for the rest of your training!\n${DATA.trainer.nom || ''}${waHandle() ? ' · WhatsApp ' + waHandle() : ''}`; }
function vClose(g) {
  const ch = closeChecks(g), ok = ch.every(c => c[0]), efm = g.assessments.find(a => a.type === 'EFM');
  if (g.archived) return `${back('#/groups', 'Groups')}${head(esc(g.code), 'Module closed')}${card('Archived', `<p>Closed on ${esc(fmt(g.archived))}. Trainees can open their page (read only) until ${esc(fmt(g.archiveUntil))}.</p><div class="actions"><button data-act="unarchive" data-g="${esc(g.id)}">${ic('refresh')} Bring it back</button></div>`)}`;
  return `${back('#/group/' + g.id, g.code)}${head(`${esc(g.code)} · end of the module`, 'Close the module')}
  ${card('1 · Check', ch.map(([o, t, a]) => `<div class="row"><span class="pill ${o ? 'done' : 'warn'}">${o ? '✓' : '!'}</span><span class="t">${t}</span>${a}</div>`).join(''))}
  ${card('2 · Documents (French, signed)', `<div class="actions"><a class="btn primary" href="#/report/module/${g.id}">${ic('file-text')} Rapport de fin de module</a>${efm ? `<a class="btn" href="#/report/analysis/${g.id}/EFM">${ic('chart-line')} Analyse EFM</a>` : ''}<a class="btn" href="#/cards/${g.id}">${ic('file-text')} Fiches de suivi</a><a class="btn" href="#/appr/${g.id}">${ic('pencil')} Appréciations</a><a class="btn" href="#/cert/${g.id}">${ic('certificate')} Certificate</a><a class="btn" href="#/exports">${ic('table')} Excel</a></div>
    <div class="actions"><button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code}: end of module — make the PDFs of the Rapport de fin de module, the EFM analysis and the report cards from the app`)}">${ic('pdf')} All the PDFs from Claude</button></div>`)}
  ${card('3 · Goodbye message', `<textarea id="byemsg" rows="9">${esc(goodbyeMsg(g))}</textarea><div class="actions"><button class="primary" data-act="copy" data-id="byemsg">${ic('copy')} Copy</button><button data-act="wa" data-id="byemsg">${ic('brand-whatsapp')} WhatsApp</button></div><p class="sub">After sending it, delete the WhatsApp group or broadcast list of ${esc(g.code)} when you like.</p>`)}
  ${card('4 · Improve the course for the next group', `<p class="sub">See what worked (trainee feedback, homework, tests), write your notes; the course is saved to the library when you archive.</p><div class="actions"><a class="btn" href="#/review/${g.id}">${ic('chart-line')} Module review</a></div>`)}
  ${card('5 · Archive', `<p>The group leaves the dashboard, planner, alerts and reminders. Everything is kept (search, inspection pack, exports, Copy the course). Trainees keep their page in read only for 30 days.</p>${ok ? '' : '<p class="sub">Some checks are not green: you can still archive.</p>'}<div class="actions"><button class="primary" data-act="archive" data-g="${esc(g.id)}">${ic('archive')} Close the module and archive ${esc(g.code)}</button></div>`)}`;
}
function archivedCard() {
  const A = DATA.groups.filter(g => g.archived), Z = DATA.archives || []; if (!A.length && !Z.length) return '';
  return card(`Archived groups (${A.length + Z.length})`, Z.map(z => `<div class="row"><span class="tag" style="--c:${esc(z.color || '#1F7A80')}">${esc(z.code)}</span><span class="t"><b>${esc(z.filiere || '')}</b><span class="muted">${esc(fmt(z.from))} – ${esc(fmt(z.to))} · ${z.students || 0} trainees · in Drive</span></span><a class="btn" href="https://drive.google.com/file/d/${esc(z.fileId)}/view" target="_blank" rel="noopener">${ic('link')} File</a><button data-act="ask" data-t="${esc(`Bring back the archived group ${z.code} from Drive (file ${z.fileId}) into the app`)}">${ic('refresh')} Bring it back</button></div>`).join('') + A.map(g => `<div class="row"><span class="tag" style="--c:${esc(g.color)}">${esc(g.code)}</span><span class="t"><b>${esc(g.filiere || '')}</b><span class="muted">closed ${esc(fmt(g.archived))} · ${roster(g).length} trainees</span></span><a class="btn" href="#/group/${g.id}">Open</a><a class="btn" href="#/copycourse/${g.id}">${ic('copy-plus')} Copy the course</a></div>`).join(''));
}
function moduleCard(g) {
  if (g.archived) return card(`${ic('archive')} Module closed`, `<p class="sub">Closed on ${esc(fmt(g.archived))} · trainee page read only until ${esc(fmt(g.archiveUntil))}.</p><div class="actions"><a class="btn" href="#/close/${g.id}">Details</a><a class="btn" href="#/review/${g.id}">${ic('chart-line')} Module review</a></div>`);
  const done = g.sessions.filter(s => s.doneDate).length, start = done <= 1, end = done >= g.sessions.length - 1;
  return card(start ? `${ic('flag')} Start of the module` : end ? `${ic('flag')} End of the module` : 'Module', `<div class="actions"><a class="btn ${start ? 'primary' : ''}" href="#/week1/${g.id}">${ic('qrcode')} Week 1 pack</a><a class="btn ${end ? 'primary' : ''}" href="#/close/${g.id}">${ic('archive')} Close the module</a>${done >= 4 ? `<a class="btn" href="#/review/${g.id}">${ic('chart-line')} Module review</a>` : ''}</div>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g); if (!g) return;
  if (act === 'hwcloseall') { g.sessions.filter(s => s.hw && s.hw.open !== false).forEach(s => queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, 'hw'], value: { open: false } })); return toast('Homework closed'); }
  if (act === 'archive') { if (!confirm(`Close the module and archive ${g.code}?`)) return; saveToLibrary(g); queue({ type: 'merge', path: ['groups', { id: g.id }], value: { archived: today(), archiveUntil: addDays(today(), 30) } }); toast(`${g.code} archived · course saved to the library`); location.hash = '#/groups'; return; }
  if (act === 'unarchive') { queue({ type: 'merge', path: ['groups', { id: g.id }], value: { archived: null, archiveUntil: null } }); toast(`${g.code} is back`); return; }
  if (act === 'gpicdl') { const c = $('#gpic'); c.toBlob(bl => { const n = `${g.code} WhatsApp group.png`; if (NATIVE && window.HubNative) { const r = new FileReader(); r.onload = () => window.HubNative.shareFile(n, 'image/png', String(r.result).split(',')[1]); r.readAsDataURL(bl); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = n; document.body.appendChild(a); a.click(); a.remove(); }, 'image/png'); }
});
document.addEventListener('change', e => { if (e.target.id === 'gpicCode') { const m = location.hash.match(/^#\/week1\/([^/]+)/); if (m) drawGroupPic(groupById(m[1])); } });
