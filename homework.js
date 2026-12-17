/* OFPPT Hub v2.9 — homework quizzes (made in the app from the session bank, or written by Claude with listening + writing),
   trainees' results, sign-in with full name + date of birth, class QR code poster. */
'use strict';
const TM = t => t === 'write' || t === 'speak'; // parts marked by the teacher (writing, speaking)
const ansHtml = a => !a ? '' : typeof a === 'string' ? esc(a) : a.audioId ? `🎤 <a href="https://drive.google.com/file/d/${esc(a.audioId)}/view" target="_blank" rel="noopener">Listen to the recording</a>${a.transcript ? ` · <i>“${esc(a.transcript)}”</i>` : ''}` : a.photoId ? `📷 <a href="https://drive.google.com/file/d/${esc(a.photoId)}/view" target="_blank" rel="noopener">See the photo</a>` : '';
const HWK = { vocab: 'Vocabulary', grammar: 'Grammar', functions: 'Functions', reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking' };
const dobOf = s => { const m = String(s.cef || s.id || '').match(/^(\d{4})(\d{2})(\d{2})/); if (!m) return ''; const y = +m[1], mo = +m[2], d = +m[3]; return y > 1950 && y < 2020 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${m[1]}-${m[2]}-${m[3]}` : ''; };
const mixed = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nextDate = (g, s) => { const nx = g.sessions.find(x => x.n === s.n + 1); if (nx && nx.plannedDate) { const d = new Date(nx.plannedDate + 'T12:00:00'); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); } const d = new Date(); d.setDate(d.getDate() + 6); return d.toISOString().slice(0, 10); };

/* homework made in the app: 9 MCQ + 2 typed words + 1 listening (from the lesson's example sentences) + 1 short writing */
function autoHw(g, s) {
  const b = s.bank || [], by = k => mixed(b.filter(x => x.k === k)), voc = ((s.recap || {}).vocab || []).filter(v => v.term && v.ex);
  const mcq = [...by('vocab').slice(0, 3), ...by('grammar').slice(0, 4), ...by('functions').slice(0, 2)].map(x => ({ t: 'mcq', k: x.k, q: x.q, o: x.o, c: x.c, why: x.why || '' }));
  const typed = mixed(voc.filter(v => v.fr)).slice(0, 2).map(v => ({ t: 'type', k: 'vocab', q: `Write the English word: “${v.fr}”`, a: [v.term, v.term.replace(/^(a|an|the) /i, '')], why: v.ex }));
  const items = mcq.concat(typed);
  if (voc.length >= 3) { const pick = mixed(voc).slice(0, 3), terms = voc.map(v => v.term);
    items.push({ t: 'listen', k: 'listening', q: 'Listen to the three sentences. What is each sentence about?', text: pick.map(v => v.ex).join(' … '),
      qs: pick.map((v, j) => { const o = mixed([v.term, ...mixed(terms.filter(t => t !== v.term)).slice(0, 2)]); return { q: `Sentence ${j + 1} is about…`, o, c: o.indexOf(v.term) }; }) }); }
  items.push({ t: 'write', k: 'writing', prompt: `Write 40–60 words about “${s.title}”. Use at least four words or expressions from this session.`, min: 40, pts: 5 });
  return { title: `S${s.n} · ${s.title}`, due: nextDate(g, s), auto: true, items };
}
const hwSubs = (g, n) => ((g.hwSubs || {})[n]) || {};
function hwStats(g, s) {
  const hw = s.hw, subs = hwSubs(g, s.n), studs = roster(g).filter(st => inSession(st, s) || subs[st.id]), now = today(), past = !!(hw.due && now > hw.due) || hw.open === false;
  const absent = new Set(s.absents || []);
  const rows = studs.map((st, i) => { const x = subs[st.id]; return { st, no: i + 1, x, state: x ? (x.late ? 'late' : 'done') : past ? 'missed' : 'todo', abs: absent.has(st.id) }; });
  const done = rows.filter(r => r.x), pct = r => r.x.max ? r.x.score / r.x.max * 100 : 0;
  const items = (hw.items || []).map((it, i) => { if (TM(it.t)) return null; let n = 0, ok = 0; done.forEach(r => { const m = (r.x.marks || [])[i]; if (Array.isArray(m)) { n += m.length; ok += m.reduce((a, b) => a + b, 0); } else if (m != null) { n++; ok += m; } }); return n ? Math.round(ok / n * 100) : null; });
  return { rows, done, avg: done.length ? Math.round(done.reduce((a, r) => a + pct(r), 0) / done.length) : null, missed: rows.filter(r => r.state === 'missed'), todo: rows.filter(r => r.state === 'todo'), items, past, writing: (hw.items || []).some(it => TM(it.t)) };
}

/* ---------- session page card ---------- */
function hwCard(g, s) {
  if (!s.hw) return card(`${ic('clipboard-check')} Homework quiz`, `<p class="sub">A short quiz the trainees do on their page after the session (words, grammar, useful language, listening, writing). You see who did it, their score, and who missed it.</p>
    <div class="actions">${(s.bank || []).length ? `<button class="primary" data-act="hwmake" data-g="${esc(g.id)}" data-n="${s.n}">${ic('sparkles')} Make it now from the lesson</button>` : ''}<button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code} S${s.n}: write the homework quiz (vocabulary, grammar, functions, a listening text and a writing task) and the session summary`)}">${ic('send')} Ask Claude for a full homework</button></div>`);
  const S = hwStats(g, s), st = s.hw.open === false ? 'Closed' : s.doneDate || s.hw.open === true ? 'Open on the trainee page' : 'Opens when the session is marked done';
  return card(`${ic('clipboard-check')} Homework quiz`, `<div class="row2"><span>${esc(st)}</span><b>${(s.hw.items || []).length} questions</b></div>
    <div class="kpis mini"><div class="kpi"><span>Done</span><b>${S.done.length}/${S.rows.length}</b></div><div class="kpi"><span>Average</span><b>${S.avg == null ? '—' : S.avg + '%'}</b></div><div class="kpi"><span>${S.past ? 'Missed' : 'Not yet'}</span><b>${S.past ? S.missed.length : S.todo.length}</b></div></div>
    <label>Due date</label><input type="date" value="${esc(s.hw.due || '')}" data-act="hwdue" data-g="${esc(g.id)}" data-n="${s.n}">
    <div class="actions"><a class="btn primary" href="#/homework/${g.id}/${s.n}">${ic('chart-line')} Results</a><button data-act="hwopen" data-g="${esc(g.id)}" data-n="${s.n}" data-v="${s.hw.open === false ? 1 : 0}">${s.hw.open === false ? 'Open it again' : 'Close it'}</button>${s.doneDate || s.hw.open === true ? '' : `<button data-act="hwopen" data-g="${esc(g.id)}" data-n="${s.n}" data-v="2">Open it now</button>`}${!S.done.length ? `<button data-act="hwdel" data-g="${esc(g.id)}" data-n="${s.n}">${ic('trash')} Remove</button>` : ''}</div>`);
}

/* ---------- results of one homework ---------- */
function vHomework(g, n) {
  const s = g.sessions.find(x => x.n === n); if (!s || !s.hw) return empty('No homework for this session.');
  const S = hwStats(g, s), tag = { done: ['done', 'Done'], late: ['warn', 'Done late'], missed: ['late', 'Missed'], todo: ['', 'Not yet'] };
  const wMax = s.hw.items.filter(i => TM(i.t)).reduce((t, i) => t + (+i.pts || 0), 0);
  return `${back(`#/group/${g.id}/s/${n}`, `S${n}`)}${head(`${esc(g.code)} · S${n} · due ${esc(fmt(s.hw.due))}`, 'Homework results')}
  <div class="filters"><div class="seg">${g.sessions.filter(x => x.hw).map(x => `<a class="${x.n === n ? 'on' : ''}" href="#/homework/${g.id}/${x.n}">S${x.n}</a>`).join('')}<a href="#/homework/${g.id}">All</a></div></div>
  <div class="kpis"><div class="kpi"><span>Done</span><b>${S.done.length}/${S.rows.length}</b>${progBar(Math.round(S.done.length / S.rows.length * 100))}</div><div class="kpi"><span>Average score</span><b>${S.avg == null ? '—' : S.avg + '%'}</b></div><div class="kpi"><span>${S.past ? 'Missed' : 'Not done yet'}</span><b>${S.past ? S.missed.length : S.todo.length}</b></div>${S.writing ? `<div class="kpi"><span>Writings to mark</span><b>${S.done.filter(r => r.x.wMark == null && (r.x.ans || []).some((a, i) => s.hw.items[i] && TM(s.hw.items[i].t) && a)).length}</b></div>` : ''}</div>
  ${(S.past ? S.missed : S.todo).length ? card(S.past ? 'Missed it' : 'Not done yet', `<p>${(S.past ? S.missed : S.todo).map(r => esc(r.st.name) + (r.abs ? ' <span class="muted">(absent in class)</span>' : '')).join(' · ')}</p><div class="actions"><button data-act="hwremind" data-g="${esc(g.id)}" data-n="${n}">${ic('copy')} Copy a reminder message</button></div>`) : ''}
  ${card('Trainees', `<div class="tbl"><table><tr><th>#</th><th>Trainee</th><th>Status</th><th>Score</th>${S.writing ? `<th>Writing/speaking /${wMax}</th>` : ''}<th>Sent</th></tr>
    ${S.rows.map(r => `<tr><td>${r.no}</td><td>${esc(r.st.name)}</td><td><span class="pill ${tag[r.state][0]}">${tag[r.state][1]}</span></td><td>${r.x ? `<b>${r.x.score}/${r.x.max}</b>` : '—'}</td>${S.writing ? `<td>${r.x ? `<input class="wmark" type="number" min="0" max="${wMax}" step="0.5" value="${r.x.wMark == null ? '' : r.x.wMark}" data-act="hwmark" data-g="${esc(g.id)}" data-n="${n}" data-s="${esc(r.st.id)}">${r.x.wPending ? ` <button class="sm" data-act="hwapprove" data-g="${esc(g.id)}" data-n="${n}" data-s="${esc(r.st.id)}" title="${esc(r.x.wNote || '')}">Approve Claude's mark</button>` : ''}${r.x.ans && r.x.ans.some(a => a && a.photoId) ? ` <button class="sm" data-act="opendoc" data-id="${esc(r.x.ans.find(a => a && a.photoId).photoId)}">Photo</button>` : ''}` : ''}</td>` : ''}<td>${r.x ? esc(new Date(r.x.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : ''}</td></tr>`).join('')}</table></div>`)}
  ${S.done.length ? card('Questions', `<div class="qgrid">${s.hw.items.map((it, i) => TM(it.t) ? '' : `<span class="${S.items[i] == null ? '' : S.items[i] < 50 ? 'bad' : S.items[i] < 70 ? 'mid' : 'good'}" title="${esc(it.q || it.prompt || '')}"><b>${i + 1} · ${esc((HWK[it.k] || it.k).slice(0, 5))}</b>${S.items[i] == null ? '—' : S.items[i] + '%'}</span>`).join('')}</div>`) : ''}
  ${S.writing && S.done.length ? card('Writing and speaking', `${S.done.map(r => { const w = (r.x.ans || []).map((a, i) => s.hw.items[i] && TM(s.hw.items[i].t) ? a : null).filter(Boolean); return w.length ? `<div class="qrow"><div class="row2"><b>${esc(r.st.name)}</b><span class="pill ${r.x.wMark == null ? 'warn' : 'done'}">${r.x.wMark == null ? 'to mark' : r.x.wMark + '/' + wMax}</span></div>${w.map(t => `<p class="wtext">${ansHtml(t)}</p>`).join('')}</div>` : ''; }).join('')}
    <div class="actions"><button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code} S${n} homework: mark the writings (/${wMax}) with a short comment for each trainee`)}">${ic('sparkles')} Mark the writings by Claude</button></div>`) : ''}
  ${card('Questions of this homework', `<ol class="hwlist">${s.hw.items.map(it => `<li><span class="muted">${esc(HWK[it.k] || it.k)}</span> · ${esc(it.q || it.prompt || '')}${it.t === 'mcq' ? ` → <b>${esc(it.o[it.c])}</b>` : it.t === 'type' ? ` → <b>${esc((it.a || [])[0])}</b>` : it.t === 'listen' ? `<div class="muted">“${esc(it.text)}”</div>` : ''}</li>`).join('')}</ol>`)}`;
}
function vHomeworkAll(g) {
  const ss = g.sessions.filter(s => s.hw), studs = roster(g);
  return `${back(`#/group/${g.id}`, g.code)}${head(`${esc(g.code)} · every homework`, 'Homework')}
  ${ss.length ? card('Who did what', `<div class="tbl"><table><tr><th>#</th><th>Trainee</th>${ss.map(s => `<th><a href="#/homework/${g.id}/${s.n}">S${s.n}</a></th>`).join('')}<th>Done</th></tr>
    ${studs.map((st, i) => { let d = 0; const cells = ss.map(s => { const x = hwSubs(g, s.n)[st.id], past = (s.hw.due && today() > s.hw.due) || s.hw.open === false; if (x) d++; return `<td>${x ? `<span class="pill ${x.late ? 'warn' : 'done'}">${x.score}/${x.max}</span>` : past ? '<span class="pill late">missed</span>' : '<span class="muted">—</span>'}</td>`; }).join(''); return `<tr><td>${i + 1}</td><td>${esc(st.name)}</td>${cells}<td><b>${d}/${ss.length}</b></td></tr>`; }).join('')}</table></div>`) : empty('No homework yet: open a session and make one.')}`;
}

/* ---------- trainee page card + QR poster ---------- */
function traineePageCard(g) {
  const studs = roster(g), noDob = studs.filter(s => !dobOf(s)), qr = DATA.studentQr;
  return card(`${ic('world')} Trainee page`, `<p class="sub">Trainees scan the class QR code (or open the class link) and sign in with their <b>full name</b> and <b>date of birth</b> — the first 8 digits of their CEF. They see the next session, their tests and published marks, the summary of each session (to download), their homework and practice quizzes.</p>
    <div class="actions"><a class="btn primary" href="#/qr">${ic('printer')} QR code poster</a><button data-act="glink" data-g="${esc(g.id)}">${ic('share')} Share the class link</button><a class="btn" href="#/homework/${g.id}">${ic('clipboard-check')} Homework results</a></div>
    <div class="row2"><span>Class link (short, for WhatsApp)</span></div><input readonly value="${CLASS_LINK}" onclick="this.select()"><div class="actions"><button data-act="copytxt" data-v="${CLASS_LINK}">${ic('copy')} Copy</button><button data-act="vcf" data-g="${esc(g.id)}">${ic('download')} Contacts file</button><button data-act="copytxt" data-v="${esc(`📘 Your English page (lessons, summaries, homework, marks):\n${CLASS_LINK}\n\nSign in with your full name and your date of birth. Then tap “Install” to put it on your phone.`)}">${ic('brand-whatsapp')} Copy a WhatsApp message</button></div>
    ${qr ? `<div class="qrmini">${qr.svg}</div>` : ''}
    <p class="sub">${ic('brand-whatsapp')} ${studs.filter(s => s.tel).length}/${studs.length} trainees added their WhatsApp number on their page${studs.some(s => !s.tel) ? ` · missing: ${studs.filter(s => !s.tel).map(s => esc(s.prenom || s.name)).join(', ')}` : ''}.</p>
    <p class="sub">${studs.length - noDob.length}/${studs.length} trainees can sign in.${noDob.length ? ` No date of birth in the CEF for: ${noDob.map(s => esc(s.name)).join(', ')} — check their CEF in Edit trainees.` : ''} Needs the sync script v5 (Settings).</p>`);
}
function vQrPoster() {
  const qr = DATA.studentQr; if (!qr) return empty('The QR code is not ready yet: ask Claude.');
  return `<div class="noprint">${back('#/groups', 'Groups')}${head('Print it and put it in the classroom, or project it', 'Class QR code')}<div class="actions"><button class="primary" onclick="window.print()">${ic('printer')} Print</button></div></div>
  <div class="qrposter"><div class="qrp-top"><img src="icons/ofppt.png" alt=""><div><b>English · ${esc(DATA.trainer.nom || '')}</b><div class="sub">${esc(DATA.groups.map(x => x.code).join(' · '))}</div></div></div>
    <h1>My English class</h1><p class="big">Scan with your phone camera</p><div class="qrbig">${qr.svg}</div>
    <p class="biglink">or type <b>zakariaghachi-dotcom.github.io/ofppt-hub/class</b></p><ol><li>Scan the code, or type the address above, or tap the link shared on WhatsApp.</li><li>Sign in with your <b>full name</b> and your <b>date of birth</b>.</li><li>Find your lessons, session summaries, homework and marks.</li></ol>
    <p class="sub">Add the page to your home screen: browser menu › “Add to Home screen”.</p></div>`;
}

/* ---------- actions ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g), s = g && g.sessions.find(x => x.n === +b.dataset.n);
  if (act === 'hwmake' && s) { queue({ type: 'set', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, 'hw'], value: autoHw(g, s) }); toast('Homework ready'); return render(); }
  if (act === 'hwopen' && s) { const v = b.dataset.v; queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, 'hw'], value: { open: v === '0' ? false : v === '2' ? true : null } }); toast(v === '0' ? 'Closed' : 'Open'); return render(); }
  if (act === 'hwdel' && s) { if (!confirm('Remove this homework?')) return; queue({ type: 'set', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, 'hw'], value: null }); return render(); }
  if (act === 'hwapprove' && g) { queue({ type: 'merge', path: ['groups', { id: g.id }, 'hwSubs', String(b.dataset.n), b.dataset.s], value: { wPending: false } }); toast('Approved: the trainee sees the mark and the comment'); return; }
  if (act === 'hwremind' && s) { const S = hwStats(g, s), who = (S.past ? S.missed : S.todo).map(r => r.st.prenom || r.st.name);
    const txt = `Hello ${g.code} 👋 Reminder: the S${s.n} homework (“${s.title}”) is on your English page${s.hw.due ? `, due ${fmt(s.hw.due)}` : ''}. Scan the class QR code or open the class link, sign in with your full name and date of birth, then go to Homework.${who.length ? `\nNot done yet: ${who.join(', ')}.` : ''}`;
    try { navigator.clipboard.writeText(txt); toast('Copied: paste it in WhatsApp'); } catch { prompt('Copy this message', txt); } return; }
});
document.addEventListener('change', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g);
  if (act === 'hwdue' && g) { queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: +b.dataset.n }, 'hw'], value: { due: b.value } }); toast('Due date saved'); }
  if (act === 'hwmark' && g) { const v = b.value === '' ? null : +b.value; queue({ type: 'merge', path: ['groups', { id: g.id }, 'hwSubs', String(b.dataset.n), b.dataset.s], value: { wMark: v, wPending: false } }); toast('Writing mark saved'); }
});
