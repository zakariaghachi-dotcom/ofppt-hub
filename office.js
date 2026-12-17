/* OFPPT Hub v3.0 — paperwork and follow-up: search, year view, weekly check, early warning, appréciations, report cards,
   inspection pack, certificates, référentiel coverage, Excel exports, WhatsApp, weekly recap, trainees' questions and feedback,
   writing progress, copy a course to a new group, read-only link for a colleague, backups, profile photo. */
'use strict';
const norm20 = (v, d) => v == null || v === '' ? null : +v / d;
function marks20(g, sid) { const m = (g.marks || {})[sid] || {}; return [norm20(m.cc1, 1), norm20(m.cc2, 1), norm20(m.efm, 2)].filter(x => x != null); }
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
function hwRate(g, sid) { const ss = g.sessions.filter(s => s.hw && (s.hw.open === false || (s.hw.due && today() > s.hw.due))); if (!ss.length) return null; return ss.filter(s => ((g.hwSubs || {})[s.n] || {})[sid]).length / ss.length; }

/* ---------- early warning ---------- */
function riskOf(g, s) {
  const a = absCount(g, s.id), m = marks20(g, s.id), av = avg(m), hr = hwRate(g, s.id), p = (g.participation || {})[s.id] || 0, why = []; let score = 0;
  if (a >= 2) { score += a * 12; why.push(`${a} absences`); }
  if (av != null && av < 10) { score += (10 - av) * 6; why.push(`average ${av.toFixed(1)}/20`); }
  if (m.length >= 2 && m[m.length - 2] - m[m.length - 1] >= 2) { score += 15; why.push('marks falling'); }
  if (hr != null && hr < 0.5) { score += 20; why.push(`${Math.round(hr * 100)}% of homework done`); }
  if (p < 0) { score += 8; why.push('negative participation'); }
  return { s, score: Math.round(score), why };
}
function warnings(g) { return roster(g).map(s => riskOf(g, s)).filter(r => r.score >= 25).sort((a, b) => b.score - a.score); }
function warnCard() {
  const all = visibleGroups().flatMap(g => warnings(g).map(r => ({ g, ...r }))).sort((a, b) => b.score - a.score).slice(0, 6);
  if (!all.length) return '';
  return card(`${ic('alert-triangle')} Need attention this week`, all.map(r => `<a class="alert soon" href="#/group/${r.g.id}/t/${encodeURIComponent(r.s.id)}"><span class="badge">${r.score}</span><span class="at">${tag(r.g)}<b>${esc(r.s.name)}</b> · ${esc(r.why.join(' · '))}</span>${ic('chevron-right')}</a>`).join('') + `<p class="sub">Open the trainee to send a message (Messages) or a note to the surveillant.</p>`, '', 'span2');
}

/* ---------- weekly check: what is missing (Claude's Saturday task fixes what it can) ---------- */
function weeklyCheck() {
  const out = [], t = today(), in7 = addDays(t, 7);
  for (const g of visibleGroups()) {
    for (const s of g.sessions) {
      if (!s.doneDate && s.plannedDate && s.plannedDate < t) out.push([`${g.code} S${s.n}: report not done (${fmt(s.plannedDate)})`, `#/group/${g.id}/s/${s.n}`]);
      if (!s.doneDate && s.plannedDate && s.plannedDate <= in7 && s.plannedDate >= t) {
        if (!s.lessonFileId) out.push([`${g.code} S${s.n}: no lesson yet`, `#/group/${g.id}/s/${s.n}`]);
        if (!(s.prep && s.prep.phases && s.prep.phases.length)) out.push([`${g.code} S${s.n}: fiche de préparation missing`, `#/group/${g.id}/s/${s.n}`]);
        if (s.lessonFileId && !s.hw) out.push([`${g.code} S${s.n}: no homework quiz`, `#/group/${g.id}/s/${s.n}`]);
      }
      const subs = (g.hwSubs || {})[s.n] || {}, tm = Object.values(subs).filter(x => x.wMark == null && (x.ans || []).some(a => a && (typeof a === 'object' || String(a).split(/\s+/).length > 8))).length;
      if (tm) out.push([`${g.code} S${s.n}: ${tm} homework writing(s) to mark`, `#/homework/${g.id}/${s.n}`]);
    }
    for (const a of g.assessments) {
      if (a.type === 'Diagnostic') continue;
      if (a.doneDate && roster(g).some(s => { const m = (g.marks || {})[s.id] || {}; return m[markKey(a.type)] == null && !m[markKey(a.type) + 'Abs']; })) out.push([`${g.code} ${a.type}: marks missing`, `#/grading/${g.id}/${a.type}`]);
      if (!a.doneDate && a.plannedDate && a.plannedDate <= addDays(t, 10) && a.format !== 'Oral' && !a.paper) out.push([`${g.code} ${a.type} (${fmt(a.plannedDate)}): paper not made`, `#/tests/${g.id}/${a.type}`]);
      if (!a.doneDate && a.plannedDate && a.plannedDate <= addDays(t, 10) && a.format === 'Oral' && !(a.topics || []).length) out.push([`${g.code} ${a.type}: oral topics not ready`, `#/tests/${g.id}/${a.type}`]);
    }
    const q = (g.questions || []).filter(x => !x.answer).length; if (q) out.push([`${g.code}: ${q} trainee question(s) to answer`, '#/questions']);
  }
  return out;
}
function checkCard() { const l = weeklyCheck(); return card(`${ic('list-check')} Weekly check`, l.length ? l.slice(0, 8).map(([t, h]) => `<a class="alert" href="${h}"><span class="at">${esc(t)}</span>${ic('chevron-right')}</a>`).join('') + (l.length > 8 ? `<p class="sub">+ ${l.length - 8} more</p>` : '') + `<p class="sub">Claude's Saturday task fixes what it can (lessons, fiches, homework, papers).</p>` : empty('Nothing missing. 👌')); }

/* ---------- search (Ctrl+K) ---------- */
function openSearch() {
  if ($('#search')) return; const el = document.createElement('div'); el.id = 'search'; el.className = 'search';
  el.innerHTML = `<div class="sbox"><div class="sin">${ic('search')}<input id="sq" placeholder="Search trainees, sessions, words, documents…" autocomplete="off"><button id="sx" aria-label="Close">${ic('x')}</button></div><div id="sres"></div></div>`;
  document.body.appendChild(el); $('#sq').focus();
  const close = () => el.remove(); el.onclick = e => { if (e.target === el || e.target.closest('#sx') || e.target.closest('a')) setTimeout(close, 0); };
  $('#sq').oninput = () => { const q = $('#sq').value.trim().toLowerCase(); $('#sres').innerHTML = q.length < 2 ? '' : searchAll(q); };
  $('#sq').onkeydown = e => { if (e.key === 'Escape') close(); if (e.key === 'Enter') { const a = $('#sres a, #sres button'); if (a) a.click(); } };
}
function searchAll(q) {
  const hit = t => String(t || '').toLowerCase().includes(q), res = [];
  for (const z of DATA.archives || []) if (hit(z.code) || hit(z.filiere)) res.push(['Archive', `${z.code} · ${z.filiere || ''} (in Drive)`, '#/groups']);
  for (const g of DATA.groups) {
    if (hit(g.code) || hit(g.filiere)) res.push(['Group', `${g.code} · ${g.filiere}`, `#/group/${g.id}`]);
    for (const s of g.students || []) if (hit(s.name) || hit(s.cef)) res.push(['Trainee', `${s.name} · ${g.code}`, `#/group/${g.id}/t/${encodeURIComponent(s.id)}`]);
    for (const s of g.sessions) { if (hit(s.title) || hit(s.objective)) res.push(['Session', `${g.code} S${s.n} · ${s.title}`, `#/group/${g.id}/s/${s.n}`]);
      const w = ((s.recap || {}).vocab || []).find(v => hit(v.term) || hit(v.fr)); if (w) res.push(['Word', `${w.term} — ${w.fr} · ${g.code} S${s.n}`, `#/group/${g.id}/s/${s.n}`]);
      if (s.summary && s.summary.grammar && hit(s.summary.grammar.title)) res.push(['Grammar', `${s.summary.grammar.title} · ${g.code} S${s.n}`, `#/group/${g.id}/s/${s.n}`]); }
    for (const a of g.assessments) if (hit(a.type + ' ' + g.code)) res.push(['Test', `${g.code} ${a.type}`, `#/tests/${g.id}/${a.type}`]);
  }
  const j = ls.get(LS.docs, { documents: [], lessons: [] });
  for (const f of [...(j.documents || []), ...(j.lessons || [])]) if (hit(f.name)) res.push(['File', f.name, null, f.id]);
  for (const [k, h, i, l] of APPS) if (hit(l)) res.push(['Screen', l, h]);
  return res.slice(0, 40).map(([k, l, h, id]) => h ? `<a href="${h}"><span class="pill">${k}</span>${esc(l)}</a>` : `<button data-act="opendoc" data-id="${esc(id)}"><span class="pill">${k}</span>${esc(l)}</button>`).join('') || empty('Nothing found.');
}
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); } });

/* ---------- year view ---------- */
function vYear() {
  const G = visibleGroups(), dates = G.flatMap(g => g.sessions.map(s => s.doneDate || s.plannedDate).concat(g.assessments.map(a => a.plannedDate))).filter(Boolean).sort();
  if (!dates.length) return empty('No dates yet.');
  const start = new Date(dates[0].slice(0, 7) + '-01T12:00:00'), end = new Date(dates[dates.length - 1] + 'T12:00:00'), months = [];
  for (let d = new Date(start); d <= end; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
  const hol = new Set((DATA.holidays || []).map(h => h.date));
  const cell = (g, d) => { const ds = iso(d), s = g.sessions.find(x => (x.doneDate || x.plannedDate) === ds), a = g.assessments.find(x => x.plannedDate === ds && x.type !== 'Diagnostic');
    return s ? `<a class="yd ${s.doneDate ? 'done' : ''}" style="--c:${esc(g.color)}" href="#/group/${g.id}/s/${s.n}" title="${esc(g.code)} S${s.n} · ${esc(s.title)}">${a ? a.type.replace('CC', 'C').slice(0, 2) : s.n}</a>` : hol.has(ds) ? '<span class="yd hol" title="Holiday">·</span>' : ''; };
  return `${head('All groups · sessions, tests and holidays', 'Year view')}
  <div class="cards2">${G.map(g => card(`${tag(g)} ${esc(g.module || '')}`, `<div class="row2"><span>Hours done</span><b>${doneHours(g)} / ${g.hours} h</b></div>${progBar(pct(g))}<div class="sub">${g.sessions.filter(s => s.doneDate).length}/${g.sessions.length} sessions · ${g.assessments.filter(a => a.doneDate && a.type !== 'Diagnostic').length}/${g.assessments.filter(a => a.type !== 'Diagnostic').length} tests</div>`)).join('')}</div>
  ${months.map(m => { const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), list = []; for (let i = 1; i <= days; i++) list.push(new Date(m.getFullYear(), m.getMonth(), i, 12));
    return card(m.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), `<div class="yscroll"><div class="ygrid" style="grid-template-columns:90px repeat(${days},1fr)"><span></span>${list.map(d => `<span class="yh ${[0, 6].includes(d.getDay()) ? 'we' : ''} ${iso(d) === today() ? 'now' : ''}">${d.getDate()}</span>`).join('')}
      ${G.map(g => `<span class="yg">${tag(g)}</span>${list.map(d => `<span class="yc">${cell(g, d)}</span>`).join('')}`).join('')}</div></div>`); }).join('')}
  <p class="sub">Number = session · C1/C2/EF = test day · filled = done · dot = holiday.</p>`;
}

/* ---------- appréciations (French) ---------- */
function apprAuto(g, s) {
  const m = marks20(g, s.id), av = avg(m), a = absCount(g, s.id), p = (g.participation || {})[s.id] || 0, hr = hwRate(g, s.id), drop = m.length >= 2 && m[m.length - 2] - m[m.length - 1] >= 2, rise = m.length >= 2 && m[m.length - 1] - m[m.length - 2] >= 2;
  let t = av == null ? 'Résultats à confirmer.' : av >= 16 ? 'Excellent travail, très bonne maîtrise des compétences visées.' : av >= 14 ? 'Très bon travail, résultats solides.' : av >= 12 ? 'Bon travail dans l’ensemble.' : av >= 10 ? 'Résultats moyens : les acquis restent à consolider.' : 'Résultats insuffisants : un travail régulier est nécessaire.';
  if (rise) t += ' Progrès nets ce trimestre.'; if (drop) t += ' Baisse à surveiller.';
  t += p >= 3 ? ' Participation active en classe.' : p < 0 ? ' Participation à améliorer.' : '';
  if (hr != null) t += hr >= 0.8 ? ' Devoirs faits avec sérieux.' : hr < 0.5 ? ' Devoirs souvent non faits.' : '';
  if (a >= 3) t += ` Assiduité à améliorer (${a} absences).`; else if (a === 0 && g.sessions.some(x => x.doneDate)) t += ' Assidu(e).';
  return t.trim();
}
function vAppr(g) {
  const A = g.appr || {};
  return `${back('#/group/' + g.id, g.code)}${head(`${esc(g.code)} · français · pour le relevé de notes et le classeur`, 'Appréciations')}
  <div class="actions"><button class="primary" data-act="apprsave" data-g="${esc(g.id)}">${ic('check')} Save all</button><button data-act="apprgen" data-g="${esc(g.id)}">${ic('sparkles')} Write them again from the data</button><button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code}: improve the French appréciations of the trainees (personal, precise, 1–2 sentences each)`)}">${ic('send')} Improve by Claude</button><a class="btn" href="#/cards/${g.id}">${ic('printer')} Report cards</a></div>
  ${card('', `<div class="apprl">${roster(g).map((s, i) => `<div class="appr"><div><b>${i + 1}. ${esc(s.name)}</b><span class="sub"> · ${(() => { const m = marks20(g, s.id); return m.length ? 'moy. ' + avg(m).toFixed(1) : 'no mark'; })()} · ${absCount(g, s.id)} abs.</span></div><textarea data-appr="${esc(s.id)}" rows="2">${esc(A[s.id] || apprAuto(g, s))}</textarea></div>`).join('')}</div>`)}`;
}

/* ---------- report cards (French, signed) ---------- */
function reportCard(g, s) {
  const m = (g.marks || {})[s.id] || {}, a = absCount(g, s.id), held = g.sessions.filter(x => x.doneDate).length, p = (g.participation || {})[s.id] || 0, hr = hwRate(g, s.id), ms = marks20(g, s.id), ap = (g.appr || {})[s.id] || apprAuto(g, s);
  const hwDone = g.sessions.filter(x => ((g.hwSubs || {})[x.n] || {})[s.id]).length, hwAll = g.sessions.filter(x => x.hw).length;
  return `<section class="page">${docHead(`Fiche de suivi du stagiaire`, `${g.module} · ${g.filiere}`, g)}
    <div class="kv"><div><span>Stagiaire</span><b>${esc(s.name)}</b></div><div><span>CEF</span>${esc(s.cef || '—')}</div><div><span>Groupe</span>${esc(g.code)}</div><div><span>Date</span>${esc(fmtFr(today()))}</div></div>
    <h3>Évaluations</h3><div class="tbl"><table><tr><th>Diagnostic /50</th><th>CC1 /20</th><th>CC2 /20</th><th>EFM /40</th><th>Moyenne /20</th></tr><tr><td>${esc(m.diag ?? '—')}</td><td>${m.cc1Abs ? 'Absent' : esc(m.cc1 ?? '—')}</td><td>${m.cc2Abs ? 'Absent' : esc(m.cc2 ?? '—')}</td><td>${m.efmAbs ? 'Absent' : esc(m.efm ?? '—')}</td><td><b>${ms.length ? avg(ms).toFixed(2) : '—'}</b></td></tr></table></div>
    <h3>Assiduité et travail</h3><div class="tbl"><table><tr><th>Séances suivies</th><th>Absences</th><th>Participation</th><th>Devoirs en ligne</th></tr><tr><td>${held - a} / ${held}</td><td>${a}</td><td>${p > 0 ? '+' : ''}${p}</td><td>${hwAll ? `${hwDone} / ${hwAll}` : '—'}${hr != null ? ` (${Math.round(hr * 100)} %)` : ''}</td></tr></table></div>
    <h3>Appréciation du formateur</h3><p class="apprtext">${esc(ap)}</p>
    <div class="fsign"><div class="sign">Visa du Directeur Pédagogique : ______________________</div>${trainerSign()}</div></section>`;
}
function vCards(g, sid) {
  const list = sid ? [student(g, sid)].filter(Boolean) : roster(g);
  return `<div class="noprint">${back(sid ? `#/group/${g.id}/t/${encodeURIComponent(sid)}` : `#/appr/${g.id}`, sid ? 'Trainee' : 'Appréciations')}${head('Français · signé', sid ? 'Fiche de suivi' : `Fiches de suivi · ${esc(g.code)}`)}<div class="actions">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print / PDF</button>`}<button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code}: make the PDF of the report cards${sid ? ' of ' + (student(g, sid) || {}).name : ''} from the app`)}">${ic('pdf')} PDF from Claude</button></div></div>
  <div class="doc">${list.map(s => reportCard(g, s)).join('')}</div>`;
}

/* ---------- certificates ---------- */
function monthPick(g) { return roster(g).map(s => { const r = riskOf(g, s), p = (g.participation || {})[s.id] || 0, b = ((g.badges || {})[s.id] || []).length, hr = hwRate(g, s.id) || 0, m = marks20(g, s.id); return { s, v: p * 3 + b * 4 + hr * 10 + (m.length >= 2 ? (m[m.length - 1] - m[m.length - 2]) * 2 : 0) + (avg(m) || 0) - r.score / 10 }; }).sort((a, b) => b.v - a.v); }
let certSel = null;
function vCert(g) {
  const ranked = monthPick(g), sid = certSel && student(g, certSel) ? certSel : ranked[0] && ranked[0].s.id, s = sid && student(g, sid), month = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  return `<div class="noprint">${back('#/group/' + g.id, g.code)}${head('Signed · print in landscape', 'Certificate')}
    <div class="actions"><select data-act="certsel">${ranked.map((r, i) => `<option value="${esc(r.s.id)}" ${r.s.id === sid ? 'selected' : ''}>${i < 3 ? '★ ' : ''}${esc(r.s.name)}</option>`).join('')}</select><input id="certTitle" value="Trainee of the month" style="max-width:240px">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print</button>`}</div><p class="sub">★ = suggested from participation, badges, homework and progress.</p></div>
  ${s ? `<div class="cert"><img src="icons/ofppt.png" alt=""><div class="ct1">Certificate of achievement</div><div class="ct2" id="certT">Trainee of the month</div><div class="ct3">awarded to</div><div class="ctn">${esc(s.prenom || '')} ${esc(s.nom || '')}</div><div class="ct4">${esc(g.code)} · ${esc(g.filiere || '')} · English · ${esc(month)}</div><div class="ct5">for outstanding effort, participation and progress in English.</div><div class="ctsign">${trainerSign()}</div></div>` : empty('No trainee.')}`;
}

/* ---------- référentiel coverage ---------- */
function vRef(g) {
  const R = g.referentiel || [], done = g.sessions.filter(s => s.doneDate);
  if (!R.length) return `${back('#/group/' + g.id, g.code)}${head(esc(g.module || ''), 'Programme coverage')}${card('Official programme', `<p>Send the module's référentiel (programme officiel: compétences and objectives) as a photo or PDF. Claude lists the competences and links them to your sessions and tests.</p><div class="actions"><button class="primary" data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code} référentiel of module ${g.moduleCode || g.module} (attached): list the competences in groups[].referentiel [{code, label}] and link each session in sessions[].comp`)}">${ic('upload')} Send the référentiel</button></div>`)}`;
  const cov = c => g.sessions.filter(s => (s.comp || []).includes(c.code)), taught = R.filter(c => cov(c).some(s => s.doneDate));
  return `${back('#/group/' + g.id, g.code)}${head(esc(g.module || ''), 'Programme coverage')}
  <div class="kpis"><div class="kpi"><span>Competences planned</span><b>${R.filter(c => cov(c).length).length}/${R.length}</b></div><div class="kpi"><span>Taught so far</span><b>${taught.length}/${R.length}</b>${progBar(Math.round(taught.length / R.length * 100))}</div></div>
  ${card('Competences × sessions', `<div class="tbl"><table><tr><th>Compétence</th>${g.sessions.map(s => `<th>S${s.n}</th>`).join('')}<th>Tests</th></tr>${R.map(c => `<tr><td><b>${esc(c.code)}</b> ${esc(c.label)}</td>${g.sessions.map(s => `<td><button class="tick ${(s.comp || []).includes(c.code) ? (s.doneDate ? 'on done' : 'on') : ''}" data-act="comp" data-g="${esc(g.id)}" data-n="${s.n}" data-c="${esc(c.code)}">${(s.comp || []).includes(c.code) ? '●' : '·'}</button></td>`).join('')}<td>${g.assessments.filter(a => (a.comp || []).includes(c.code)).map(a => a.type).join(' ') || ''}</td></tr>`).join('')}</table></div><p class="sub">Tap a cell to link or unlink · green = already taught.</p>`)}`;
}

/* ---------- inspection pack ---------- */
function vInspection() {
  const G = visibleGroups();
  return `<div class="noprint">${back('#/admin', 'Admin')}${head('Français · un seul document signé', 'Dossier d’inspection')}<div class="actions">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print / PDF</button>`}<button data-act="ask" data-t="Make the PDF of the inspection pack (Dossier d'inspection) from the app">${ic('pdf')} PDF from Claude</button></div></div>
  <div class="doc"><section class="page">${docHead('Dossier pédagogique du formateur', `Anglais · année ${esc((G[0] || {}).annee || '')}`, G[0])}
    <div class="kv"><div><span>Formateur</span><b>${esc(DATA.trainer.nom || '')}</b></div><div><span>Spécialité</span>Anglais</div><div><span>Date</span>${esc(fmtFr(today()))}</div><div><span>Groupes</span>${G.map(g => esc(g.code)).join(', ')}</div></div>
    <h3>Sommaire</h3><ol>${G.map(g => `<li>${esc(g.code)} — progression, assiduité, évaluations</li>`).join('')}<li>Classeur pédagogique</li></ol>
    <div class="fsign"><div class="sign">Visa du Directeur Pédagogique : ______________________</div>${trainerSign()}</div></section>
  ${G.map(g => `<section class="page">${docHead(`Progression · ${g.code}`, `${g.module} · ${g.filiere}`, g)}
    <div class="tbl"><table><tr><th>Séance</th><th>Date</th><th>Durée</th><th>Thème</th><th>Objectif</th><th>Réalisée</th></tr>${g.sessions.map(s => `<tr><td>S${s.n}</td><td>${esc(fmtFr(s.doneDate || s.plannedDate) || '')}</td><td>${s.doneHours ?? s.hours} h</td><td>${esc(s.title)}</td><td>${esc(s.objectifFr || '')}</td><td>${s.doneDate ? 'Oui' : '—'}</td></tr>`).join('')}</table></div>
    <h3>Assiduité</h3><div class="tbl"><table><tr><th>N°</th><th>Stagiaire</th><th>Absences</th><th>Retards</th><th>CC1</th><th>CC2</th><th>EFM</th></tr>${roster(g).map((s, i) => { const m = (g.marks || {})[s.id] || {}; return `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td>${absCount(g, s.id)}</td><td>${g.sessions.reduce((x, y) => x + (y.lates || []).filter(z => z === s.id).length, 0)}</td><td>${esc(m.cc1 ?? '')}</td><td>${esc(m.cc2 ?? '')}</td><td>${esc(m.efm ?? '')}</td></tr>`; }).join('')}</table></div></section>
    ${g.assessments.filter(a => a.type !== 'Diagnostic' && roster(g).some(s => ((g.marks || {})[s.id] || {})[markKey(a.type)] != null)).map(a => (vReportAnalysis(g, a).match(/<div class="doc">([\s\S]*)<\/div>\s*$/) || [, ''])[1]).join('')}`).join('')}
  ${(vClasseur().match(/<div class="doc[^"]*">([\s\S]*)<\/div>\s*$/) || [, ''])[1]}</div>`;
}

/* ---------- Excel exports (SpreadsheetML: opens in Excel, French headers) ---------- */
function xls(name, sheets) {
  const cell = v => v == null || v === '' ? '<Cell/>' : typeof v === 'number' ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>` : `<Cell><Data ss:Type="String">${esc(v)}</Data></Cell>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#DDEFEF" ss:Pattern="Solid"/></Style></Styles>${sheets.map(([sn, rows]) => `<Worksheet ss:Name="${esc(sn.slice(0, 30))}"><Table>${rows.map((r, i) => `<Row${i === 0 ? ' ss:StyleID="h"' : ''}>${r.map(cell).join('')}</Row>`).join('')}</Table></Worksheet>`).join('')}</Workbook>`;
  const blob = new Blob([xml], { type: 'application/vnd.ms-excel' }), file = name + '.xls';
  if (NATIVE && window.HubNative) { const r = new FileReader(); r.onload = () => window.HubNative.shareFile(file, 'application/vnd.ms-excel', String(r.result).split(',')[1]); return r.readAsDataURL(blob); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; document.body.appendChild(a); a.click(); a.remove();
}
const num = v => v == null || v === '' ? '' : +v;
function exportNotes(g) { xls(`Releve de notes - ${g.code}`, [[g.code, [['N°', 'CEF', 'Nom', 'Prénom', 'Diagnostic /50', 'CC1 /20', 'CC2 /20', 'EFM /40', 'Moyenne /20', 'Appréciation']].concat(roster(g).map((s, i) => { const m = (g.marks || {})[s.id] || {}, ms = marks20(g, s.id); return [i + 1, s.cef || '', s.nom || '', s.prenom || '', num(m.diag), m.cc1Abs ? 'Absent' : num(m.cc1), m.cc2Abs ? 'Absent' : num(m.cc2), m.efmAbs ? 'Absent' : num(m.efm), ms.length ? Math.round(avg(ms) * 100) / 100 : '', (g.appr || {})[s.id] || apprAuto(g, s)]; }))]]); }
function exportAtt(g) { const held = g.sessions.filter(s => s.doneDate); xls(`Assiduite - ${g.code}`, [[g.code, [['N°', 'CEF', 'Nom et prénom'].concat(held.map(s => `S${s.n} ${fmtFr(s.doneDate)}`), ['Absences', 'Retards'])].concat(roster(g).map((s, i) => [i + 1, s.cef || '', s.name].concat(held.map(x => (x.absents || []).includes(s.id) ? 'A' : (x.lates || []).includes(s.id) ? 'R' : 'P'), [absCount(g, s.id), held.reduce((t, x) => t + (x.lates || []).filter(z => z === s.id).length, 0)])))]]); }
function exportHours() { xls('Heures realisees', [['Heures', [['Groupe', 'Filière', 'Module', 'Séance', 'Date', 'Durée (h)', 'Thème', 'Réalisée']].concat(visibleGroups().flatMap(g => g.sessions.map(s => [g.code, g.filiere || '', g.module || '', s.n, fmtFr(s.doneDate || s.plannedDate) || '', s.doneDate ? (s.doneHours ?? s.hours) : 0, s.title, s.doneDate ? 'Oui' : 'Non'])))]]); }
function vExports() {
  return `${head('Excel files in the official French format', 'Exports')}
  ${visibleGroups().map(g => card(`${tag(g)} ${esc(g.module || '')}`, `<div class="actions"><button data-act="xnotes" data-g="${esc(g.id)}">${ic('table')} Relevé de notes</button><button data-act="xatt" data-g="${esc(g.id)}">${ic('table')} Assiduité</button></div>`)).join('')}
  ${card('All groups', `<div class="actions"><button data-act="xhours">${ic('table')} Heures réalisées</button></div>`)}`;
}

/* ---------- WhatsApp ---------- */
const waNum = t => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '212' + d.slice(1); return d.length >= 11 ? d : ''; };
function weeklyRecap(g) {
  const last = g.sessions.filter(s => s.doneDate).slice(-1)[0], nx = g.sessions.find(s => !s.doneDate), test = g.assessments.find(a => !a.doneDate && a.type !== 'Diagnostic'), r = (last && last.recap) || {};
  return `Hello ${g.code} 👋\n\n📘 This week: S${last ? last.n + ' · ' + last.title : ''}\n${r.grammar ? '✏️ Grammar: ' + r.grammar + '\n' : ''}🔑 Key words: ${(r.vocab || []).slice(0, 5).map(v => v.term).join(', ')}\n${last && last.hw ? `📝 Homework quiz on your page${last.hw.due ? ' — by ' + fmt(last.hw.due) : ''}\n` : r.homework ? '📝 Homework: ' + r.homework + '\n' : ''}${nx ? `📅 Next class: ${fmt(nx.plannedDate)} · S${nx.n} · ${nx.title}\n` : ''}${test ? `🎯 ${test.type}: ${fmt(test.plannedDate)}\n` : ''}\nYour page (summary, homework, practice): scan the class QR code or open the class link.\n${DATA.trainer.nom || ''}`;
}

/* ---------- trainees' questions + session feedback ---------- */
function vQuestions() {
  const all = DATA.groups.flatMap(g => (g.questions || []).map(q => ({ g, q }))).sort((a, b) => (a.q.answer ? 1 : 0) - (b.q.answer ? 1 : 0) || b.q.at.localeCompare(a.q.at));
  return `${head('From the trainee page · you answer here', 'Trainees’ questions')}
  ${all.map(({ g, q }) => card(`${tag(g)} ${esc((student(g, q.sid) || {}).name || '')}`, `<p>${esc(q.text)}</p><div class="sub">${esc(new Date(q.at).toLocaleString('en-GB'))}${q.n ? ' · S' + q.n : ''}</div>
    <textarea data-qa="${esc(q.id)}" data-g="${esc(g.id)}" rows="2" placeholder="Your answer">${esc(q.answer || '')}</textarea>
    <div class="actions"><button class="primary" data-act="qans" data-g="${esc(g.id)}" data-q="${esc(q.id)}">${ic('send')} ${q.answer ? 'Update' : 'Answer'}</button><label class="inl"><input type="checkbox" data-act="qfaq" data-g="${esc(g.id)}" data-q="${esc(q.id)}" ${q.faq ? 'checked' : ''}> Show to the whole class (without the name)</label></div>`, q.answer ? '<span class="pill done">answered</span>' : '<span class="pill warn">new</span>')).join('') || empty('No question yet.')}`;
}
function fbCard(g, s) {
  const f = (g.fb || {})[s.n]; if (!f) return s.doneDate ? card(`${ic('mood-smile')} Trainees' feedback`, empty('No feedback yet: trainees answer on their page after the session.')) : '';
  const tot = Object.values(f.c).reduce((a, b) => a + b, 0), mean = tot ? Object.entries(f.c).reduce((a, [k, v]) => a + k * v, 0) / tot : 0, hard = Object.entries(f.hard || {}).sort((a, b) => b[1] - a[1]);
  return card(`${ic('mood-smile')} Trainees' feedback · ${tot} answers`, `<div class="row2"><span>How clear (1–5)</span><b>${mean.toFixed(1)} ${['😕', '🙁', '😐', '🙂', '😃'][Math.round(mean) - 1] || ''}</b></div>${progBar(Math.round(mean / 5 * 100))}
    ${hard.length ? `<p class="sub">Hardest: ${hard.map(([k, v]) => `${esc(k)} (${v})`).join(' · ')}</p>` : ''}${(f.comments || []).length ? `<ul class="acts">${f.comments.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}`);
}

/* ---------- writing progress (trainee file) ---------- */
function writingCard(g, s) {
  const pts = [];
  for (const x of g.sessions) { const z = ((g.hwSubs || {})[x.n] || {})[s.id]; if (z && z.wMark != null && z.wMax) pts.push([`S${x.n}`, z.wMark / z.wMax * 100]); }
  const m = (g.marks || {})[s.id] || {}; for (const [k, t, mx] of [['cc1', 'CC1', 0], ['cc2', 'CC2', 0], ['efm', 'EFM', 10]]) { const w = m[k + 'Writing'], plan = (g.assessments.find(a => a.type === t) || {}).plan; const max = plan && plan.writing || mx; if (w != null && w !== '' && max) pts.push([t, +w / max * 100]); }
  const hw = g.sessions.filter(x => x.hw), done = hw.filter(x => ((g.hwSubs || {})[x.n] || {})[s.id]), pr = (g.progress || {})[s.id];
  return card('Homework and writing', `<div class="kvrow"><span>Homework done</span><b>${done.length}/${hw.length}</b></div>${done.map(x => { const z = g.hwSubs[x.n][s.id]; return `<div class="kvrow"><span>S${x.n}${z.late ? ' (late)' : ''}</span><b>${z.score}/${z.max}${z.wMark != null ? ` · writing ${z.wMark}/${z.wMax}` : ''}</b></div>`; }).join('')}
    ${pr ? `<div class="kvrow"><span>Flashcards: words known</span><b>${pr.known}/${pr.total}</b></div>` : ''}
    ${pts.length >= 2 ? `<p class="sub" style="margin-top:8px">Writing over time (%)</p>${lineChart(pts.map(p => Math.round(p[1])), pts.map(p => p[0]))}` : pts.length ? `<p class="sub">Writing: ${Math.round(pts[0][1])}% (${pts[0][0]})</p>` : ''}`);
}

/* ---------- copy a course to another group (Guelmim) ---------- */
function vCopyCourse(g) {
  const others = DATA.groups.filter(x => x.id !== g.id);
  return `${back('#/group/' + g.id, g.code)}${head(`From ${esc(g.code)} · lessons, banks, summaries, homework, fiches and tests`, 'Copy the course')}
  ${card('To an existing group', others.length ? `<form id="ccExist" data-g="${esc(g.id)}"><select name="to">${others.map(x => `<option value="${esc(x.id)}">${esc(x.code)} · ${esc(x.filiere || '')}</option>`).join('')}</select><label>First session date</label><input type="date" name="start" required><div class="actions"><button class="primary">${ic('copy-plus')} Copy</button></div><p class="sub">Their sessions are replaced (marks, attendance and trainees stay).</p></form>` : empty('No other group yet.'))}
  ${card('To a new group', `<form id="ccNew" data-g="${esc(g.id)}"><div class="sgrid"><div><label>Code</label><input name="code" required placeholder="AA102"></div><div><label>Establishment</label><select name="etab">${etabs().map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}</select></div><div><label>Room</label><input name="room" placeholder="S4"></div><div><label>Time</label><input name="time" value="${esc(g.time || '13:30–18:30')}"></div><div><label>First session date</label><input type="date" name="start" required></div></div><div class="actions"><button class="primary">${ic('copy-plus')} Create and copy</button></div><p class="sub">Sessions every week on that weekday (holidays skipped), tests at the same places, then send the class list to Claude.</p></form>`)}`;
}
function planDates(start, n) { const out = [], hol = new Set((DATA.holidays || []).map(h => h.date)); let d = start; while (out.length < n) { if (!hol.has(d)) out.push(d); d = addDays(d, 7); } return out; }
function copiedSessions(g, start) { const dates = planDates(start, g.sessions.length); return g.sessions.map((s, i) => { const c = JSON.parse(JSON.stringify(s)); for (const k of ['doneDate', 'doneHours', 'contentDone', 'absents', 'lates', 'reflection', 'exit', 'notes', 'needsConfirm']) delete c[k]; c.plannedDate = dates[i]; if (c.hw) { c.hw.due = dates[i + 1] || addDays(dates[i], 7); delete c.hw.open; } return c; }); }
function copiedTests(g, sess) { return g.assessments.map(a => { const c = { type: a.type, afterSession: a.afterSession, covers: a.covers, format: a.format, plan: a.plan, reading: a.reading, writingTask: a.writingTask, topics: a.topics, prepMin: a.prepMin, talkMin: a.talkMin }; const s = sess.find(x => x.n === a.afterSession); if (s) c.plannedDate = s.plannedDate; return JSON.parse(JSON.stringify(c)); }); }

/* ---------- read-only link for a colleague ---------- */
function shareCard(g) {
  const sh = (DATA.shares || []).find(x => x.gid === g.id && x.on !== false), api = ls.get(LS.api), url = sh && api ? `${STUDENT_PAGE.replace('student.html', 'share.html')}#a=${encodeURIComponent(api)}&t=${sh.token}` : '';
  return card(`${ic('link')} Share with a colleague`, `<p class="sub">A read-only link to this course: course map, lessons and session summaries. No trainee names, marks or attendance.</p>
    ${sh ? `<input readonly value="${esc(url)}" onclick="this.select()"><div class="actions"><button data-act="copytxt" data-v="${esc(url)}">${ic('copy')} Copy the link</button><button class="danger" data-act="shareoff" data-g="${esc(g.id)}">Stop sharing</button></div>` : `<div class="actions"><button data-act="shareon" data-g="${esc(g.id)}">${ic('link')} Create a link</button></div>`}<p class="sub">Needs the sync script v6.</p>`);
}

/* ---------- backups + profile photo (Settings) ---------- */
let BK = null;
function vBackups() {
  if (!BK) { BK = { loading: true }; API.get({ action: 'backups' }).then(r => { BK = r.backups ? { list: r.backups } : { err: r.error || 'error' }; render(); }).catch(() => { BK = { err: 'offline' }; render(); }); }
  return `${back('#/settings', 'Settings')}${head('One copy of all your data per day · last 14 days', 'Backups')}
  ${BK.loading ? empty('Loading…') : BK.err ? empty(BK.err === 'offline' ? 'Connect to the internet.' : 'Install the sync script v6 first.') : card('', BK.list.map(f => `<div class="row"><span class="t"><b>${esc(f.name.replace(/^hub-|\.json$/g, ''))}</b><span class="muted">${Math.round(f.size / 1024)} KB · saved ${esc(new Date(f.modified).toLocaleString('en-GB'))}</span></span><button data-act="restore" data-id="${esc(f.id)}" data-v="${esc(f.name)}">${ic('refresh')} Restore</button></div>`).join('') || empty('No backup yet.'))}
  <p class="sub">Restoring replaces today's data with that day's copy. A copy of the current data is kept first, so you can go back.</p>`;
}
function photoCard() {
  return card('My profile photo', `<div class="hellobox">${ASSET.photo ? `<img class="me-photo" src="${ASSET.photo}" alt="">` : '<span class="me-photo ini">ZG</span>'}<div><p class="sub">Shown on your dashboard. It stays private in your Drive (never on the public website).</p><label class="btn primary">${ic('camera')} Change my photo<input type="file" accept="image/*" id="photoIn" hidden></label></div></div>`);
}
async function changePhoto(file) {
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
  const side = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 512;
  c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2.6, side, side, 0, 0, 512, 512);
  const data = c.toDataURL('image/jpeg', 0.88), b64s = data.split(',')[1]; toast('Uploading…');
  try { const r = await API.post({ action: 'asset', field: 'photoFileId', name: 'photo.jpg', mime: 'image/jpeg', base64: b64s }); if (!r.ok) throw new Error(r.error);
    await idb.put(r.id, { name: 'photo.jpg', mime: 'image/jpeg', base64: b64s, modified: new Date().toISOString(), at: Date.now() });
    DATA.trainer.photoFileId = r.id; ls.set(LS.data, DATA); ASSET.photo = data; ASSET.photoId = r.id; toast('Photo changed'); render();
  } catch (e) { toast(/unknown|unauthorized/.test(String(e.message)) ? 'Install the sync script v6 first' : 'Not saved: check the connection'); }
}

/* ---------- actions ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, g = b.dataset.g ? groupById(b.dataset.g) : null;
  if (act === 'search') return openSearch();
  if (act === 'apprgen' && g) { document.querySelectorAll('[data-appr]').forEach(t => { const s = student(g, t.dataset.appr); if (s) t.value = apprAuto(g, s); }); return toast('Written again: check and Save'); }
  if (act === 'apprsave' && g) { const v = {}; document.querySelectorAll('[data-appr]').forEach(t => { v[t.dataset.appr] = t.value.trim(); }); queue({ type: 'set', path: ['groups', { id: g.id }, 'appr'], value: v }); return toast('Appréciations saved'); }
  if (act === 'comp' && g) { const s = g.sessions.find(x => x.n === +b.dataset.n), c = b.dataset.c, list = (s.comp || []).includes(c) ? s.comp.filter(x => x !== c) : (s.comp || []).concat(c); queue({ type: 'set', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, 'comp'], value: list }); return; }
  if (act === 'xnotes' && g) return exportNotes(g);
  if (act === 'xatt' && g) return exportAtt(g);
  if (act === 'xhours') return exportHours();
  if (act === 'wa1') { const n = waNum(b.dataset.tel), t = $('#' + b.dataset.id).value; return window.open(`https://wa.me/${n}?text=${encodeURIComponent(t)}`, '_blank'); }
  if (act === 'qans' && g) { const t = document.querySelector(`[data-qa="${b.dataset.q}"]`).value.trim(); if (!t) return toast('Write the answer first'); queue({ type: 'merge', path: ['groups', { id: g.id }, 'questions', { id: b.dataset.q }], value: { answer: t, answeredAt: new Date().toISOString() } }); return toast('Answer saved: the trainee sees it on their page'); }
  if (act === 'shareon' && g) { const token = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); queue({ type: 'set', path: ['shares'], value: (DATA.shares || []).filter(x => x.gid !== g.id).concat({ token, gid: g.id, at: today() }) }); return toast('Link created'); }
  if (act === 'shareoff' && g) { queue({ type: 'set', path: ['shares'], value: (DATA.shares || []).filter(x => x.gid !== g.id) }); return toast('Sharing stopped'); }
  if (act === 'copytxt') { try { await navigator.clipboard.writeText(b.dataset.v); toast('Copied'); } catch { prompt('Copy', b.dataset.v); } return; }
  if (act === 'restore') { if (!confirm(`Restore the data of ${b.dataset.v}? Today's changes will be replaced (a copy is kept).`)) return; toast('Restoring…');
    try { const r = await API.post({ action: 'restore', id: b.dataset.id }); if (!r.ok) throw new Error(r.error); DATA = r.data; ls.set(LS.data, DATA); ls.set(LS.pending, []); toast('Restored'); BK = null; render(); } catch (err) { toast('Not restored: ' + err.message); } return; }
  if (act === 'lboard' && g) { queue({ type: 'set', path: ['groups', { id: g.id }, 'leaderboard'], value: g.leaderboard === false }); return; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'photoIn' && t.files[0]) return changePhoto(t.files[0]);
  if (t.dataset.act === 'certsel') { certSel = t.value; return render(); }
  if (t.dataset.act === 'qfaq') { const g = groupById(t.dataset.g); queue({ type: 'merge', path: ['groups', { id: g.id }, 'questions', { id: t.dataset.q }], value: { faq: t.checked } }); }
});
document.addEventListener('input', e => { if (e.target.id === 'certTitle') { const c = $('#certT'); if (c) c.textContent = e.target.value; } });
document.addEventListener('submit', e => {
  const f = e.target; if (f.id !== 'ccExist' && f.id !== 'ccNew') return; e.preventDefault();
  const g = groupById(f.dataset.g), F = new FormData(f), start = F.get('start'), sess = copiedSessions(g, start), tests = copiedTests(g, sess);
  if (f.id === 'ccExist') { const to = groupById(F.get('to')); if (!confirm(`Replace the sessions and tests of ${to.code} with the course of ${g.code}?`)) return;
    queue({ type: 'merge', path: ['groups', { id: to.id }], value: { sessions: sess, assessments: tests, courseMap: g.courseMap || null, profile: g.profile || to.profile || null, level: g.level || to.level } }); toast(`Course copied to ${to.code}`); location.hash = `#/group/${to.id}`; return; }
  const code = String(F.get('code') || '').trim().toUpperCase(); if (!code || DATA.groups.some(x => x.code === code)) return toast('Choose a new group code');
  const id = code.toLowerCase().replace(/[^a-z0-9]/g, ''), d = parseD(start), day = d.toLocaleDateString('fr-FR', { weekday: 'long' });
  const ng = { id, code, filiere: g.filiere, filiereCode: g.filiereCode, niveau: g.niveau, annee: g.annee, module: g.module, moduleCode: g.moduleCode, hours: g.hours, sessionLength: g.sessionLength, color: g.color, level: g.level, etab: F.get('etab'), room: F.get('room') || '', time: F.get('time') || '', day, startDate: start, objectif: g.objectif, profile: g.profile, courseMap: g.courseMap, students: [], sessions: sess, assessments: tests, marks: {} };
  queue({ type: 'upsert', path: ['groups'], match: { id }, value: ng }); toast(`${code} created with the course of ${g.code}`); location.hash = `#/group/${id}`;
});

/* ---------- WhatsApp: contacts file (.vcf) + send to several ---------- */
function vcfOf(g) {
  const list = roster(g).filter(s => waNum(s.tel));
  return list.map(s => ['BEGIN:VCARD', 'VERSION:3.0', `N:${g.code} · ${s.nom || ''};${s.prenom || ''};;;`, `FN:${g.code} · ${s.nom || ''} ${s.prenom || ''}`.trim(), `ORG:${g.code} · ${g.filiere || 'English'}`, `TEL;TYPE=CELL:+${waNum(s.tel)}`, `NOTE:OFPPT ${g.code} · CEF ${s.cef || s.id}`, 'END:VCARD'].join('\r\n')).join('\r\n');
}
function downloadVcf(g) {
  const txt = vcfOf(g); if (!txt) return toast('No WhatsApp number yet in this group');
  const name = `Contacts ${g.code}.vcf`, blob = new Blob([txt], { type: 'text/vcard' });
  if (NATIVE && window.HubNative) { const r = new FileReader(); r.onload = () => window.HubNative.shareFile(name, 'text/vcard', String(r.result).split(',')[1]); return r.readAsDataURL(blob); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
let SM = null; // send-to-several state
const SM_FILTERS = [['all', 'Everyone'], ['absent', 'Absent last session'], ['nohw', 'Homework not done'], ['risk', 'Need attention'], ['none', 'Nobody (tick yourself)']];
function smPick(g, f) {
  const studs = roster(g), last = g.sessions.filter(s => s.doneDate).slice(-1)[0], hw = g.sessions.filter(s => s.hw && (s.hw.open === false || (s.hw.due && today() > s.hw.due) || s.doneDate)).slice(-1)[0], risk = new Set(warnings(g).map(r => r.s.id));
  return new Set(studs.filter(s => f === 'all' || (f === 'absent' && last && (last.absents || []).includes(s.id)) || (f === 'nohw' && hw && !((g.hwSubs || {})[hw.n] || {})[s.id]) || (f === 'risk' && risk.has(s.id))).map(s => s.id));
}
function vSendMany(g) {
  if (!SM || SM.g !== g.id) SM = { g: g.id, f: 'all', sel: smPick(g, 'all'), text: `Hello {name} 👋\n\n`, i: -1, sent: new Set() };
  const studs = roster(g), withTel = studs.filter(s => waNum(s.tel)), tpl = templates(g, null).filter(t => !/^abs-/.test(t.id));
  const queue = studs.filter(s => SM.sel.has(s.id) && waNum(s.tel));
  if (SM.i >= 0) { const s = queue[SM.i];
    return `${back('#/sendmany/' + g.id, 'Choose again')}${head(`${esc(g.code)} · ${SM.i + 1} of ${queue.length}`, 'Send to several')}
    ${s ? card(`${esc(s.name)}`, `<div class="sub">+${esc(waNum(s.tel))}</div><div class="wtext">${esc(SM.text.replace(/\{name\}/g, s.prenom || s.name))}</div>
      <div class="actions"><button class="primary" data-act="smsend">${ic('brand-whatsapp')} Open WhatsApp for ${esc(s.prenom || s.name)}</button><button data-act="smskip">Skip</button></div><p class="sub">WhatsApp opens with the message written: press send there, then come back here for the next one.</p>`)
      : card('Done', `<p>${SM.sent.size} message(s) opened in WhatsApp.</p><div class="actions"><button class="primary" data-act="smreset">${ic('check')} Finish</button></div>`)}
    <div class="prog2">${queue.map((x, k) => `<span class="${SM.sent.has(x.id) ? 'done' : k === SM.i ? 'cur' : ''}" title="${esc(x.name)}"></span>`).join('')}</div>`; }
  return `${back('#/messages/' + g.id, 'Messages')}${head(`${esc(g.code)} · ${withTel.length}/${studs.length} trainees have a WhatsApp number`, 'Send to several')}
  ${card('1 · Who', `<div class="chips">${SM_FILTERS.map(([k, l]) => `<button class="chip ${SM.f === k ? 'on' : ''}" data-act="smf" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="smlist">${studs.map(s => `<label class="smrow ${waNum(s.tel) ? '' : 'off'}"><input type="checkbox" data-act="smt" data-s="${esc(s.id)}" ${SM.sel.has(s.id) && waNum(s.tel) ? 'checked' : ''} ${waNum(s.tel) ? '' : 'disabled'}><span>${esc(s.name)}</span><span class="sub">${waNum(s.tel) ? '' : 'no number'}</span></label>`).join('')}</div>`)}
  ${card('2 · Message', `<select data-act="smtpl"><option value="">Start from a ready message…</option>${tpl.map(t => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select>
    <textarea id="smText" rows="8">${esc(SM.text)}</textarea><p class="sub">{name} is replaced by each trainee's first name.</p>`)}
  <div class="actions"><button class="primary" data-act="smgo">${ic('brand-whatsapp')} Start · ${queue.length} trainee(s)</button><button data-act="vcf" data-g="${esc(g.id)}">${ic('download')} Contacts file (.vcf)</button></div>
  <p class="sub">One WhatsApp chat opens per trainee with the message ready; you press send each time. Nothing is sent automatically. For the whole class at once, a broadcast list is faster (save the contacts file first).</p>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act;
  if (act === 'vcf') { const g = groupById(b.dataset.g); return g && downloadVcf(g); }
  if (!SM || !act.startsWith('sm')) return; const g = groupById(SM.g), keep = () => { const t = $('#smText'); if (t) SM.text = t.value; };
  if (act === 'smf') { keep(); SM.f = b.dataset.v; SM.sel = smPick(g, SM.f); return render(); }
  if (act === 'smgo') { keep(); const q = roster(g).filter(s => SM.sel.has(s.id) && waNum(s.tel)); if (!q.length) return toast('Tick at least one trainee with a number'); if (!SM.text.trim()) return toast('Write the message'); SM.i = 0; SM.sent = new Set(); return render(); }
  const q = roster(g).filter(s => SM.sel.has(s.id) && waNum(s.tel)), s = q[SM.i];
  if (act === 'smsend' && s) { window.open(`https://wa.me/${waNum(s.tel)}?text=${encodeURIComponent(SM.text.replace(/\{name\}/g, s.prenom || s.name))}`, '_blank'); SM.sent.add(s.id); SM.i++; return render(); }
  if (act === 'smskip') { SM.i++; return render(); }
  if (act === 'smreset') { SM = null; location.hash = '#/messages/' + g.id; return; }
});
document.addEventListener('change', e => {
  const t = e.target; if (!SM) return;
  if (t.dataset.act === 'smt') { t.checked ? SM.sel.add(t.dataset.s) : SM.sel.delete(t.dataset.s); SM.f = ''; const b = document.querySelector('[data-act=smgo]'); if (b) b.innerHTML = `${ic('brand-whatsapp')} Start · ${roster(groupById(SM.g)).filter(s => SM.sel.has(s.id) && waNum(s.tel)).length} trainee(s)`; }
  if (t.dataset.act === 'smtpl' && t.value) { const g = groupById(SM.g), x = templates(g, null).find(y => y.id === t.value); if (x) { SM.text = x.text.replace(/^(Bonjour|Hello)[^\n,]*[,!]?/, m => m.split(' ')[0] + ' {name},'); $('#smText').value = SM.text; } }
});
