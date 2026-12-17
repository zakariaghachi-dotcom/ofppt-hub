/* OFPPT Hub v2.8 — results analysis (CC / EFM, report in French), remedial quiz, exit ticket,
   scan helpers (live class results, who's missing, absent), classroom countdown timer, name picker in the lesson viewer. */
'use strict';
const SKILL_FR = { reading: 'Compréhension écrite', vocab: 'Vocabulaire', grammar: 'Grammaire', functions: 'Fonctions langagières', writing: 'Production écrite' };
const RUB_FR = { question: 'Réponse aux questions', content: 'Contenu et pertinence', organisation: 'Organisation et gestion du temps', language: 'Grammaire et vocabulaire', delivery: 'Voix, prononciation, aisance', nonverbal: 'Langage corporel et notes' };
const r1 = v => v == null ? '—' : fmtPts(Math.round(v * 10) / 10);

/* ---------- statistics of one test ---------- */
function examStats(g, a) {
  const k = markKey(a.type), max = MAX[a.type], M = g.marks || {}, studs = roster(g), oral = a.format === 'Oral';
  const plan = a.paper ? a.paper.plan : OMR.planOf(a);
  const rows = studs.map((s, i) => { const m = M[s.id] || {}, v = m[k]; return { s, no: i + 1, abs: !!m[k + 'Abs'], v: v == null || v === '' ? null : +v, sc: m[k + 'Scan'], w: m[k + 'Writing'], rub: m[k + 'Rubric'] }; });
  const marked = rows.filter(r => r.v != null && !r.abs), vals = marked.map(r => r.v).sort((x, y) => x - y), n = vals.length;
  const mean = arr => arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : null;
  const avg = mean(vals), med = n ? (n % 2 ? vals[(n - 1) / 2] : (vals[n / 2 - 1] + vals[n / 2]) / 2) : null;
  const edges = [0, 5, 8, 10, 12, 15, 20].map(x => x * max / 20);
  const bins = edges.slice(0, -1).map((lo, i) => { const hi = edges[i + 1], last = i === edges.length - 2; return { lo, hi, n: vals.filter(v => v >= lo && (last ? v <= hi : v < hi)).length }; });
  // questions (written, scanned) — each sheet is mapped back to the real question through its own version
  const items = {}, skill = {}, per = {}, V = a.paper && !oral ? { A: versionOf(a, 'A'), B: versionOf(a, 'B') } : null;
  if (V) for (const ver of ['A', 'B']) V[ver].map.forEach((m, i) => { if (!m) return; const it = items[m.id] = items[m.id] || { id: m.id, k: m.k, item: m.item, n: 0, right: 0, wrong: [0, 0, 0], blank: 0 }; it['no' + ver] = i + 1; });
  const verAvg = { A: [], B: [] };
  for (const r of rows) {
    if (!r.sc || r.abs || !V) continue; const vv = V[verL(r.sc.ver)], ps = per[r.s.id] = {}; if (r.v != null) verAvg[verL(r.sc.ver)].push(r.v);
    [...r.sc.ans].forEach((c, i) => { const m = vv.map[i]; if (!m) return; const it = items[m.id], x = 'ABC'.indexOf(c), sk = skill[m.k] = skill[m.k] || { n: 0, r: 0 }, p = ps[m.k] = ps[m.k] || { n: 0, r: 0 };
      it.n++; sk.n++; p.n++; if (x === vv.key[i]) { it.right++; sk.r++; p.r++; } else if (x >= 0) it.wrong[m.ord[x]]++; else it.blank++; });
  }
  const skills = [];
  if (oral) { for (const [rk, rl] of (typeof rubricOf === 'function' ? rubricOf(g, k) : RUBRIC)) { const v = marked.map(r => r.rub && r.rub[rk]).filter(x => x != null).map(Number); if (v.length) skills.push({ k: rk, name: rl, fr: RUB_FR[rk], pct: Math.round(mean(v) / 4 * 100) }); }
    for (const r of marked) if (r.rub) { const ps = per[r.s.id] = {}; for (const [rk, , mx] of (typeof rubricOf === 'function' ? rubricOf(g, k) : RUBRIC)) if (r.rub[rk] != null) ps[rk] = { n: mx || 4, r: +r.rub[rk] }; } }
  else {
    for (const [sk] of plan.sections) if (skill[sk] && skill[sk].n) skills.push({ k: sk, name: OMR.SKILL_NAME[sk], fr: SKILL_FR[sk], pct: Math.round(skill[sk].r / skill[sk].n * 100) });
    if (plan.writing) { const ws = marked.map(r => r.w).filter(x => x != null && x !== '').map(Number); if (ws.length) { skills.push({ k: 'writing', name: 'Writing', fr: SKILL_FR.writing, pct: Math.round(mean(ws) / plan.writing * 100) }); for (const r of marked) if (r.w != null && r.w !== '') (per[r.s.id] = per[r.s.id] || {}).writing = { n: plan.writing, r: +r.w }; } }
  }
  const qs = Object.values(items).filter(it => it.n).map(it => { const mx = Math.max(...it.wrong), j = it.wrong.indexOf(mx); return { ...it, p: Math.round(it.right / it.n * 100), trap: mx >= Math.max(2, it.n * 0.4) ? j : -1, trapP: Math.round(mx / it.n * 100) }; });
  const hardest = qs.slice().sort((x, y) => x.p - y.p).slice(0, 5), easiest = qs.slice().sort((x, y) => y.p - x.p).slice(0, 5), traps = qs.filter(q => q.trap >= 0).sort((x, y) => y.trapP - x.trapP);
  // trainees
  const name = k2 => (skills.find(s => s.k === k2) || {}).name || OMR.SKILL_NAME[k2] || k2;
  const prog = s => { const m = M[s.id] || {}, f = (x, d) => x == null || x === '' ? null : +x / d; return { cc1: f(m.cc1, 1), cc2: f(m.cc2, 1), efm: f(m.efm, 2) }; };
  const trainees = rows.map(r => { const ps = per[r.s.id] || {}, ws = Object.entries(ps).filter(([, x]) => x.n >= 2).map(([kk, x]) => [kk, x.r / x.n]).sort((x, y) => x[1] - y[1]);
    const pr = prog(r.s), prevK = a.type === 'CC2' ? 'cc1' : a.type === 'EFM' ? ['cc1', 'cc2'] : null, nowV = r.v == null ? null : r.v * 20 / max;
    const prev = prevK ? (Array.isArray(prevK) ? mean(prevK.map(x => pr[x]).filter(x => x != null)) : pr[prevK]) : null, drop = prev != null && nowV != null && prev - nowV >= 2;
    return { ...r, weak: ws.length ? name(ws[0][0]) : '', weakFr: ws.length ? ((skills.find(s => s.k === ws[0][0]) || {}).fr || '') : '', pr, drop, risk: !r.abs && r.v != null && (r.v < max / 2 || drop) }; });
  const ranked = trainees.filter(t => t.v != null && !t.abs).sort((x, y) => y.v - x.v);
  const absent = trainees.filter(t => t.abs), missing = trainees.filter(t => t.v == null && !t.abs);
  // comparisons (/20)
  const avgOf = (gg, t) => { const kk = markKey(t), d = t === 'EFM' ? 2 : 1, v = roster(gg).map(s => ((gg.marks || {})[s.id] || {})).filter(m => !m[kk + 'Abs'] && m[kk] != null && m[kk] !== '').map(m => +m[kk] / d); return v.length ? mean(v) : null; };
  const tests = ['CC1', 'CC2', 'EFM'].filter(t => g.assessments.some(x => x.type === t)).map(t => ({ t, v: avgOf(g, t) }));
  const others = DATA.groups.filter(x => x.id !== g.id && x.assessments.some(y => y.type === a.type)).map(x => ({ g: x, v: avgOf(x, a.type) })).filter(x => x.v != null);
  return { k, max, plan, oral, rows, n, avg, med, high: n ? vals[n - 1] : null, low: n ? vals[0] : null, pass: vals.filter(v => v >= max / 2).length, bins, skills, qs, hardest, easiest, traps, trainees, ranked, absent, missing,
    ver: { A: mean(verAvg.A), B: mean(verAvg.B), nA: verAvg.A.length, nB: verAvg.B.length }, tests, others, remedial: remedialItems(qs) };
}
function remedialItems(qs) { const pool = qs.filter(q => q.k !== 'reading' && q.item && q.item.o), low = pool.filter(q => q.p < 60).sort((x, y) => x.p - y.p); return (low.length >= 3 ? low : pool.slice().sort((x, y) => x.p - y.p)).slice(0, 8); }
const qno = q => `Q${q.noA}${q.noB && q.noB !== q.noA ? ` <span class="muted">(B: Q${q.noB})</span>` : ''}`;
const qnoFr = q => `Q${q.noA}${q.noB && q.noB !== q.noA ? ` (B : Q${q.noB})` : ''}`;
const optTxt = (q, j) => q.item && q.item.o ? (q.item.fixed ? ['True', 'False', 'Doesn’t say'][j] : q.item.o[j]) : 'ABC'[j];

/* ---------- small card on the Tests screen ---------- */
function resultsCard(g, a) {
  const S = examStats(g, a); if (!S.n) return '';
  return card(`${ic('chart-line')} Results`, `<div class="row2"><span>Average</span><b>${r1(S.avg)} / ${S.max}</b></div><div class="row2"><span>Passed</span><b>${S.pass}/${S.n}</b></div>${S.absent.length ? `<div class="row2"><span>Absent</span><b>${S.absent.length}</b></div>` : ''}
    <div class="actions"><a class="btn primary" href="#/analysis/${g.id}/${a.type}">${ic('chart-line')} Results analysis</a><a class="btn" href="#/report/analysis/${g.id}/${a.type}">${ic('file-text')} Rapport (FR)</a></div>`);
}

/* ---------- analysis screen ---------- */
function vAnalysis(g, a) {
  if (!a) return empty('Unknown test.'); const S = examStats(g, a), maxBin = Math.max(1, ...S.bins.map(b => b.n));
  const top = `${back(`#/tests/${g.id}/${a.type}`, 'Tests')}${head(`${esc(g.code)} · ${a.type} · ${S.oral ? 'oral' : 'written'} · /${S.max}`, 'Results analysis')}
  <div class="filters"><div class="seg">${g.assessments.filter(x => x.type !== 'Diagnostic').map(x => `<a class="${x.type === a.type ? 'on' : ''}" href="#/analysis/${g.id}/${x.type}">${x.type}</a>`).join('')}</div></div>`;
  if (!S.n) return top + empty('No marks yet: scan the sheets or grade the trainees first.');
  return `${top}
  <div class="actions"><a class="btn primary" href="#/report/analysis/${g.id}/${a.type}">${ic('file-text')} Rapport d’analyse (FR)</a>${S.remedial.length ? `<button data-act="remedial" data-g="${esc(g.id)}" data-t="${a.type}">${ic('bulb')} Remedial quiz · ${S.remedial.length} questions</button>` : ''}<button data-act="ask" data-t="${esc(`${g.code} ${a.type}: make the PDF of the results analysis report (French, signed) from the app`)}" data-g="${esc(g.id)}">${ic('pdf')} PDF from Claude</button></div>
  <div class="kpis"><div class="kpi"><span>Average</span><b>${r1(S.avg)}<small>/${S.max}</small></b></div><div class="kpi"><span>Median</span><b>${r1(S.med)}</b></div><div class="kpi"><span>Highest · lowest</span><b class="sm">${r1(S.high)} · ${r1(S.low)}</b></div><div class="kpi"><span>Passed (≥ ${S.max / 2})</span><b>${S.pass}/${S.n}</b>${progBar(Math.round(S.pass / S.n * 100))}</div><div class="kpi"><span>Absent · not marked</span><b class="sm">${S.absent.length} · ${S.missing.length}</b></div></div>
  <div class="cards2">
    ${card('Spread of marks', `<div class="vbars">${S.bins.map(b => `<div><i style="height:${b.n / maxBin * 100}%;${b.hi <= S.max / 2 ? 'background:var(--orange)' : ''}"></i><b>${b.n}</b><span>${fmtPts(b.lo)}–${fmtPts(b.hi)}</span></div>`).join('')}</div>`)}
    ${card(S.oral ? 'Criteria (class average)' : 'Skills (class success)', S.skills.length ? S.skills.map(s => `<div class="row2"><span>${esc(s.name)}</span><b>${s.pct}%</b></div>${progBar(s.pct, s.pct < 55 ? 'orange' : '')}`).join('') + (() => { const o = S.skills.slice().sort((x, y) => y.pct - x.pct); return o.length > 1 ? `<p class="sub">Strongest: <b>${esc(o[0].name)}</b> · weakest: <b>${esc(o[o.length - 1].name)}</b></p>` : ''; })() : empty(S.oral ? 'Score the criteria in Grading.' : 'Skills appear after scanning the sheets.'))}
  </div>
  ${S.qs.length ? `<div class="cards2">
    ${card('Hardest questions', S.hardest.map(q => `<div class="qrow"><div class="row2"><span>${qno(q)} · ${esc(OMR.SKILL_NAME[q.k] || q.k)}</span><span class="pill late">${q.p}%</span></div><div class="muted">${esc(q.item.q || '')}</div></div>`).join(''))}
    ${card('Easiest questions', S.easiest.map(q => `<div class="qrow"><div class="row2"><span>${qno(q)} · ${esc(OMR.SKILL_NAME[q.k] || q.k)}</span><span class="pill done">${q.p}%</span></div><div class="muted">${esc(q.item.q || '')}</div></div>`).join(''))}
  </div>
  ${card('Same wrong answer (misunderstanding or unclear question)', S.traps.length ? S.traps.map(q => `<div class="qrow"><div class="row2"><span>${qno(q)}</span><span class="pill warn">${q.trapP}% chose “${esc(optTxt(q, q.trap))}”</span></div><div class="muted">${esc(q.item.q || '')} · right answer: <b>${esc(optTxt(q, q.item.c))}</b></div></div>`).join('') : empty('No question where most of the class chose the same wrong answer.'))}
  ${card('Every question', `<div class="qgrid">${S.qs.slice().sort((x, y) => x.noA - y.noA).map(q => `<span class="${q.p < 50 ? 'bad' : q.p < 70 ? 'mid' : 'good'}" title="${esc(q.item.q || '')}"><b>Q${q.noA}</b>${q.p}%</span>`).join('')}</div><p class="sub">Question numbers of version A. Version B sheets are counted on the same questions.</p>`)}` : ''}
  ${card('Trainees', `<div class="tbl"><table><tr><th>#</th><th>Trainee</th><th>Mark</th><th>${S.oral ? 'Weakest criterion' : 'Weakest skill'}</th><th>CC1 → CC2 → EFM (/20)</th><th></th></tr>
    ${S.ranked.map((t, i) => `<tr><td>${i + 1}</td><td><a href="#/group/${g.id}/t/${encodeURIComponent(t.s.id)}">${esc(t.s.name)}</a></td><td><b>${fmtPts(t.v)}</b></td><td>${esc(t.weak)}</td><td>${['cc1', 'cc2', 'efm'].map(x => t.pr[x] == null ? '—' : r1(t.pr[x])).join(' → ')}</td><td>${t.risk ? `<span class="pill late">${t.v < S.max / 2 ? 'below ' + S.max / 2 : 'dropped'}</span>` : ''}</td></tr>`).join('')}
    ${S.absent.map(t => `<tr><td></td><td>${esc(t.s.name)}</td><td colspan="4"><span class="pill">Absent</span></td></tr>`).join('')}</table></div>`)}
  <div class="cards2">
    ${S.ver.nA && S.ver.nB ? card('Versions A and B', `<div class="row2"><span>Version A · ${S.ver.nA} sheets</span><b>${r1(S.ver.A)}</b></div><div class="row2"><span>Version B · ${S.ver.nB} sheets</span><b>${r1(S.ver.B)}</b></div><p class="sub">${Math.abs(S.ver.A - S.ver.B) < S.max * 0.075 ? 'Both versions gave similar results: the papers were fair.' : 'The gap between versions is large: check the hardest questions of the weaker version.'}</p>`) : ''}
    ${card('Comparison (/20)', `${S.tests.map(t => `<div class="row2"><span>${esc(g.code)} · ${t.t}</span><b>${r1(t.v)}</b></div>`).join('')}${S.others.map(o => `<div class="row2"><span>${esc(o.g.code)} · ${a.type}</span><b>${r1(o.v)}</b></div>`).join('')}`)}
  </div>
  ${card('What to do next', actionsHtml(g, a, S, false))}`;
}
function actionsList(S, fr) {
  const out = [], weak = S.skills.filter(s => s.pct < 55);
  if (weak.length) out.push(fr ? `Reprendre en remédiation : ${weak.map(s => `${s.fr} (${s.pct} %)`).join(', ')}.` : `Revise: ${weak.map(s => `${s.name} (${s.pct}%)`).join(', ')}.`);
  const low = S.qs.filter(q => q.p < 50); if (low.length) out.push(fr ? `${low.length} question(s) réussie(s) par moins de la moitié du groupe : ${low.slice(0, 8).map(qnoFr).join(', ')} — quiz de remédiation en début de séance.` : `${low.length} question(s) right for less than half of the class: the remedial quiz uses them.`);
  if (S.traps.length) out.push(fr ? `Erreur commune sur ${S.traps.slice(0, 5).map(qnoFr).join(', ')} : point à réexpliquer (ou consigne à clarifier).` : `Same wrong answer on ${S.traps.slice(0, 5).map(q => 'Q' + q.noA).join(', ')}: explain the point again (or check the question).`);
  const risk = S.trainees.filter(t => t.risk); if (risk.length) out.push(fr ? `Stagiaires à accompagner : ${risk.map(t => t.s.name + (t.weakFr ? ` (${t.weakFr})` : '')).join(', ')}.` : `Support: ${risk.map(t => t.s.name + (t.weak ? ` (${t.weak})` : '')).join(', ')}.`);
  if (S.absent.length) out.push(fr ? `Absents à l’évaluation : ${S.absent.map(t => t.s.name).join(', ')} — prévoir un rattrapage selon le règlement.` : `Absent: ${S.absent.map(t => t.s.name).join(', ')} — plan a catch-up test.`);
  if (!out.length) out.push(fr ? 'Résultats satisfaisants : poursuivre la progression prévue.' : 'Good results: keep the planned progression.');
  return out;
}
function actionsHtml(g, a, S, fr) {
  return `<ul class="acts">${actionsList(S, fr).map(x => `<li>${esc(x)}</li>`).join('')}</ul>${fr ? '' : `<div class="actions">${S.remedial.length ? `<button class="primary" data-act="remedial" data-g="${esc(g.id)}" data-t="${a.type}">${ic('bulb')} Start the remedial quiz</button>` : ''}${S.trainees.some(t => t.risk) ? `<button data-act="ask" data-t="${esc(`Prepare a revision sheet for ${g.code} ${a.type} for: ${S.trainees.filter(t => t.risk).map(t => t.s.name).join(', ')}`)}" data-g="${esc(g.id)}">${ic('sparkles')} Revision sheet from Claude</button>` : ''}</div>`}`;
}

/* ---------- French report for the DP ---------- */
function vReportAnalysis(g, a) {
  if (!a) return empty('Unknown test.'); const S = examStats(g, a), e = a.type === 'EFM' ? 'Examen de fin de module' : 'Contrôle continu';
  return `<div class="noprint">${back(`#/analysis/${g.id}/${a.type}`, 'Analysis')}${head('French · for the DP', 'Rapport d’analyse des résultats', '')}<div class="actions">${NATIVE ? '' : `<button class="primary" onclick="window.print()">${ic('printer')} Print / PDF</button>`}<button data-act="ask" data-t="${esc(`${g.code} ${a.type}: make the PDF of the results analysis report (French, signed) from the app`)}" data-g="${esc(g.id)}">${ic('pdf')} PDF from Claude</button></div></div>
  <div class="doc"><section class="page">${docHead(`Analyse des résultats – ${a.type} – ${g.code}`, `${g.module} · ${g.filiere}`, g)}
    <div class="kv"><div><span>Évaluation</span>${e} (${a.type}) · ${S.oral ? 'oral' : 'écrit'}</div><div><span>Date</span>${esc(fmtFr(a.doneDate || a.plannedDate) || '')}</div><div><span>Effectif</span>${roster(g).length} · évalués ${S.n} · absents ${S.absent.length}</div><div><span>Barème</span>/${S.max}${!S.oral && S.plan ? ` · ${OMR.nQ(S.plan)} QCM × ${fmtPts(S.plan.pts)} pt${S.plan.writing ? ` + production écrite /${S.plan.writing}` : ''}` : ''}</div></div>
    <h3>1. Résultats du groupe</h3><div class="tbl"><table><tr><th>Moyenne</th><th>Médiane</th><th>Note la plus haute</th><th>Note la plus basse</th><th>Admis (≥ ${S.max / 2})</th><th>Taux de réussite</th></tr><tr><td>${r1(S.avg)}</td><td>${r1(S.med)}</td><td>${r1(S.high)}</td><td>${r1(S.low)}</td><td>${S.pass} / ${S.n}</td><td>${S.n ? Math.round(S.pass / S.n * 100) + ' %' : '—'}</td></tr></table></div>
    <div class="tbl"><table><tr><th>Tranche</th>${S.bins.map(b => `<th>${fmtPts(b.lo)}–${fmtPts(b.hi)}</th>`).join('')}</tr><tr><td>Stagiaires</td>${S.bins.map(b => `<td>${b.n}</td>`).join('')}</tr></table></div>
    ${S.skills.length ? `<h3>2. ${S.oral ? 'Résultats par critère' : 'Résultats par compétence'}</h3><div class="tbl"><table><tr><th>${S.oral ? 'Critère' : 'Compétence'}</th><th>Taux de réussite</th><th>Appréciation</th></tr>${S.skills.map(s => `<tr><td>${esc(s.fr)}</td><td>${s.pct} %</td><td>${s.pct >= 70 ? 'Bien maîtrisé' : s.pct >= 55 ? 'Assez bien maîtrisé' : 'À renforcer'}</td></tr>`).join('')}</table></div>` : ''}
    ${S.qs.length ? `<h3>3. Analyse des questions</h3><p>Questions les moins réussies : ${S.hardest.map(q => `${qnoFr(q)} (${q.p} %)`).join(', ')}. Questions les mieux réussies : ${S.easiest.map(q => `${qnoFr(q)} (${q.p} %)`).join(', ')}.${S.traps.length ? ` Erreur commune (même mauvaise réponse choisie par une grande partie du groupe) : ${S.traps.slice(0, 5).map(q => `${qnoFr(q)} (${q.trapP} %)`).join(', ')}.` : ''}${S.ver.nA && S.ver.nB ? ` Moyenne version A : ${r1(S.ver.A)} · version B : ${r1(S.ver.B)}.` : ''}</p>` : ''}
    <h3>${S.qs.length ? 4 : 3}. Résultats individuels</h3><div class="tbl"><table><tr><th>N°</th><th>Nom et prénom</th><th>Note /${S.max}</th><th>Point faible</th><th>CC1 → CC2 → EFM (/20)</th><th>Observation</th></tr>
      ${S.trainees.map(t => `<tr><td>${t.no}</td><td>${esc(t.s.name)}</td><td>${t.abs ? 'Absent' : t.v == null ? '—' : fmtPts(t.v)}</td><td>${esc(t.weakFr)}</td><td>${['cc1', 'cc2', 'efm'].map(x => t.pr[x] == null ? '—' : r1(t.pr[x])).join(' → ')}</td><td>${t.abs ? 'Rattrapage' : t.v == null ? '' : t.v < S.max / 2 ? 'À accompagner' : t.drop ? 'En baisse' : t.v >= S.max * 0.75 ? 'Très bien' : ''}</td></tr>`).join('')}</table></div>
    ${S.tests.filter(t => t.v != null).length > 1 || S.others.length ? `<h3>${S.qs.length ? 5 : 4}. Comparaison (moyennes /20)</h3><p>${S.tests.filter(t => t.v != null).map(t => `${esc(g.code)} ${t.t} : ${r1(t.v)}`).join(' · ')}${S.others.length ? ' · ' + S.others.map(o => `${esc(o.g.code)} ${a.type} : ${r1(o.v)}`).join(' · ') : ''}</p>` : ''}
    <h3>Mesures de remédiation</h3>${actionsHtml(g, a, S, true)}
    <div class="fsign"><div class="sign">Visa du Directeur Pédagogique : ______________________</div>${trainerSign()}</div></section></div>`;
}

/* ---------- quizzes on the big screen: remedial (after a test) and exit ticket (end of a session) ---------- */
function runQuizList(g, list, o) {
  closeTopic(); let i = 0, shown = false; const res = [];
  const el = document.createElement('div'); el.id = 'tstage'; el.className = 'tstage quiz'; document.body.appendChild(el); document.body.style.overflow = 'hidden';
  const draw = () => {
    if (i >= list.length) { const rev = res.filter(x => x.r >= 0.5); el.innerHTML = `<div class="tbox"><div class="tnum">${esc(o.title)} · done</div><h2>${rev.length ? 'To revise next time' : `Well done, ${esc(g.code)}!`}</h2>${rev.length ? `<div class="qrev">${rev.map(x => `<p>${esc(x.q.q)} → <b>${esc(x.q.o[x.q.c])}</b></p>`).join('')}</div>` : '<p class="tcat">Most of the class got everything right.</p>'}<div class="actions"><button class="primary" id="qClose">${ic('check')} Close</button></div></div>`;
      el.querySelector('#qClose').onclick = closeTopic; if (o.done) o.done(res); return; }
    const q = list[i];
    el.innerHTML = `<div class="tbox"><div class="tsub">${esc(g.code)} · ${esc(o.title)} · ${i + 1}/${list.length}${q.from ? ' · ' + esc(q.from) : ''}</div><h2 class="qq">${esc(q.q)}</h2>
      <div class="qopts">${q.o.map((x, k) => `<div class="qopt ${shown && k === q.c ? 'ok' : ''} ${shown && k !== q.c ? 'dim' : ''}"><b>${q.fixed ? ['T', 'F', 'DS'][k] : 'ABC'[k]}</b> ${esc(x)}</div>`).join('')}</div>
      ${shown ? `${q.why ? `<p class="tcat">${esc(q.why)}</p>` : ''}<p class="sub">How many got it right?</p><div class="actions"><button data-r="0" class="primary">Most</button><button data-r="0.5">About half</button><button data-r="1">Few</button></div>`
        : `<div class="actions"><button class="primary" id="qShow">${ic('eye')} Show the answer</button><button id="qSkip">Skip</button><button id="qClose">${ic('x')} Close</button></div>`}</div>`;
    const b = el.querySelector('#qShow'); if (b) b.onclick = () => { shown = true; draw(); };
    const sk = el.querySelector('#qSkip'); if (sk) sk.onclick = () => { i++; shown = false; draw(); };
    const c = el.querySelector('#qClose'); if (c) c.onclick = closeTopic;
    el.querySelectorAll('[data-r]').forEach(x => x.onclick = () => { const r = +x.dataset.r; res.push({ q, r });
      if (q.id) { const st = (g.quiz || {})[q.id] || { n: 0, w: 0 }; queue({ type: 'merge', path: ['groups', { id: g.id }, 'quiz'], value: { [q.id]: { n: st.n + 1, w: st.w + r, t: Date.now() } } }); }
      i++; shown = false; draw(); });
  };
  draw();
}
function runRemedial(g, a) {
  const S = examStats(g, a); if (!S.remedial.length) return toast('No question to revise yet: scan the sheets first');
  const list = S.remedial.map(q => ({ id: q.item.id, q: q.item.q, o: q.item.fixed ? ['True', 'False', 'Doesn’t say'] : q.item.o, c: q.item.c, why: q.item.why, fixed: q.item.fixed, from: `${a.type} Q${q.noA} · ${q.p}% right` }));
  runQuizList(g, list, { title: `Remedial quiz · ${a.type}`, done: () => queue({ type: 'set', path: ['groups', { id: g.id }, 'assessments', { type: a.type }, 'remedialDone'], value: today() }) });
}
function remedialFor(g) { return g.assessments.find(a => a.type !== 'Diagnostic' && a.format !== 'Oral' && !a.remedialDone && roster(g).filter(s => ((g.marks || {})[s.id] || {})[markKey(a.type) + 'Scan']).length >= 3); }
function exitItems(s) { const b = s.bank || [], out = []; for (const k of ['vocab', 'grammar', 'functions']) { const p = b.filter(x => x.k === k); if (p.length) out.push(p[Math.floor(Math.random() * p.length)]); } return out; }
function runExit(g, s) {
  const list = exitItems(s).map(b => ({ ...b, from: 'S' + s.n + ' · ' + b.k })); if (!list.length) return toast('No questions for this session yet: they come with the lesson');
  runQuizList(g, list, { title: 'Exit ticket', done: res => queue({ type: 'set', path: ['groups', { id: g.id }, 'sessions', { n: s.n }, 'exit'], value: { at: today(), items: res.map(x => ({ id: x.q.id, q: x.q.q, r: x.r })) } }) });
}

/* ---------- scanning helpers: live results, who's missing, absent ---------- */
function scanStatsHtml(g, a) {
  const S = examStats(g, a); if (!S.n) return '';
  return card(`${ic('chart-line')} Class results so far`, `<div class="kpis mini"><div class="kpi"><span>Average</span><b>${r1(S.avg)}<small>/${S.max}</small></b></div><div class="kpi"><span>Highest · lowest</span><b class="sm">${r1(S.high)} · ${r1(S.low)}</b></div><div class="kpi"><span>Passed</span><b>${S.pass}/${S.n}</b></div></div>
    ${S.hardest.length ? `<p class="sub">Hardest so far: ${S.hardest.slice(0, 3).map(q => `Q${q.noA} (${q.p}%)`).join(' · ')}</p>` : ''}<a class="link" href="#/analysis/${g.id}/${a.type}">Full analysis ${ic('chevron-right')}</a>`);
}
function missingHtml(g, a) {
  const k = markKey(a.type), M = g.marks || {}, studs = roster(g), miss = studs.filter(s => !(M[s.id] || {})[k + 'Scan'] && !(M[s.id] || {})[k + 'Abs']), abs = studs.filter(s => (M[s.id] || {})[k + 'Abs']);
  return card(`Not scanned yet · ${miss.length}`, `${miss.map(s => `<div class="row"><span class="n">${studs.indexOf(s) + 1}</span><span class="t"><b>${esc(s.name)}</b></span><button class="btn sm" data-act="mabs" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(s.id)}" data-v="1">Absent</button></div>`).join('') || empty('Every sheet is scanned.')}
    ${abs.length ? `<p class="sub">Absent (not counted in the results)</p>${abs.map(s => `<div class="row"><span class="n">${studs.indexOf(s) + 1}</span><span class="t"><b>${esc(s.name)}</b></span><span class="pill">Absent</span><button class="btn sm" data-act="mabs" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(s.id)}" data-v="0">Undo</button></div>`).join('')}` : ''}`, '', 'tight');
}
function refreshScanSide(g, a) { const s = $('#scanStats'), m = $('#scanMissing'); if (s) s.innerHTML = scanStatsHtml(g, a); if (m) m.innerHTML = missingHtml(g, a); }

/* ---------- classroom countdown timer (lesson viewer + Lessons tab) ---------- */
const TMR = { end: 0, left: 0, total: 0, run: false, t: null, done: false };
const tfmt = s => { s = Math.max(0, Math.ceil(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function timerEl() {
  let el = $('#ctimer'); if (el) return el;
  el = document.createElement('div'); el.id = 'ctimer'; el.className = 'ctimer';
  el.innerHTML = `<div class="ct-time" id="ctTime">00:00</div><div class="ct-bar"><i id="ctBar"></i></div><div class="ct-acts"><button data-ct="pause" aria-label="Pause">${ic('player-pause')}</button><button data-ct="plus" aria-label="Add one minute">+1</button><button data-ct="big" aria-label="Large">${ic('maximize')}</button><button data-ct="close" aria-label="Close">${ic('x')}</button></div>`;
  document.body.appendChild(el);
  el.addEventListener('click', e => { const b = e.target.closest('[data-ct]'); if (!b) return; const c = b.dataset.ct;
    if (c === 'pause') { if (TMR.run) { TMR.left = (TMR.end - Date.now()) / 1000; TMR.run = false; } else { TMR.end = Date.now() + TMR.left * 1000; TMR.run = true; } b.innerHTML = ic(TMR.run ? 'player-pause' : 'player-play'); tick(); }
    if (c === 'plus') { if (TMR.run) TMR.end = Math.max(TMR.end, Date.now()) + 60000; else TMR.left = Math.max(0, TMR.left) + 60; TMR.total += 60; TMR.done = false; el.classList.remove('zero'); tick(); }
    if (c === 'big') { const on = el.classList.toggle('big'); b.innerHTML = ic(on ? 'minimize' : 'maximize'); if (on) { el.style.left = el.style.top = ''; } }
    if (c === 'close') stopTimer(); });
  // drag it anywhere (small mode)
  let d = null; el.addEventListener('pointerdown', e => { if (e.target.closest('button') || el.classList.contains('big')) return; const r = el.getBoundingClientRect(); d = { x: e.clientX - r.left, y: e.clientY - r.top }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!d) return; el.style.left = Math.max(0, Math.min(innerWidth - el.offsetWidth, e.clientX - d.x)) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - el.offsetHeight, e.clientY - d.y)) + 'px'; el.style.right = 'auto'; });
  el.addEventListener('pointerup', () => { d = null; });
  return el;
}
function tick() {
  const el = $('#ctimer'); if (!el) return; const left = TMR.run ? (TMR.end - Date.now()) / 1000 : TMR.left;
  $('#ctTime').textContent = left <= 0 ? 'Time’s up' : tfmt(left); $('#ctBar').style.width = Math.max(0, Math.min(100, left / (TMR.total || 1) * 100)) + '%';
  el.classList.toggle('last', left > 0 && left <= 60); el.classList.toggle('paused', !TMR.run && left > 0);
  if (left <= 0 && !TMR.done) { TMR.done = true; TMR.run = false; TMR.left = 0; el.classList.add('zero'); beep(); setTimeout(beep, 900); setTimeout(beep, 1800); }
}
function startTimer(sec) { const el = timerEl(); TMR.total = sec; TMR.end = Date.now() + sec * 1000; TMR.left = sec; TMR.run = true; TMR.done = false; el.classList.remove('zero'); el.querySelector('[data-ct=pause]').innerHTML = ic('player-pause'); clearInterval(TMR.t); TMR.t = setInterval(tick, 250); tick(); closeTimerMenu(); }
function stopTimer() { clearInterval(TMR.t); TMR.run = false; const el = $('#ctimer'); if (el) el.remove(); }
/* suggested time from the part of the deck being shown */
const ACT_TIMES = [[/warm|lead.?in|starter/i, 5, 'Warm-up'], [/vocab/i, 10, 'Vocabulary'], [/read/i, 15, 'Reading'], [/listen/i, 10, 'Listening'], [/grammar/i, 15, 'Grammar'], [/game|duel|challenge|quiz/i, 10, 'Game'], [/speak|role|dialog|your turn|conversation/i, 10, 'Speaking'], [/writ|email|letter/i, 15, 'Writing'], [/project/i, 10, 'Project'], [/homework|wrap|review|exit/i, 5, 'Wrap-up']];
function suggestedTime() {
  try { const d = $('#viewerFrame').contentDocument; if (!d) return null; const p = d.getElementById('slidePart'), act = d.querySelector('section.active, .slide.active, section.current, .slide.current'), h = act && act.querySelector('h1,h2,h3');
    const txt = `${p ? p.textContent : ''} ${h ? h.textContent : ''}`; for (const [re, m, l] of ACT_TIMES) if (re.test(txt)) return { m, l }; } catch { }
  return null;
}
function closeTimerMenu() { const m = $('#ctmenu'); if (m) m.remove(); }
function timerMenu(anchor, sugg) {
  if ($('#ctmenu')) return closeTimerMenu();
  const m = document.createElement('div'); m.id = 'ctmenu'; m.className = 'ctmenu';
  m.innerHTML = `${sugg ? `<button class="primary wide" data-min="${sugg.m}">${ic('clock')} ${esc(sugg.l)} · ${sugg.m} min (suggested)</button>` : ''}<div class="ctpre">${[1, 3, 5, 10, 15].map(n => `<button data-min="${n}">${n} min</button>`).join('')}</div>
    <form class="ctcustom"><input type="number" min="0.5" max="180" step="0.5" placeholder="Minutes" aria-label="Minutes"><button class="primary" type="submit">Start</button></form>${$('#ctimer') ? `<button class="wide" data-stop="1">${ic('x')} Stop the timer</button>` : ''}`;
  document.body.appendChild(m); const r = anchor.getBoundingClientRect(); m.style.top = (r.bottom + 6) + 'px'; m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px';
  m.addEventListener('click', e => { const b = e.target.closest('[data-min]'); if (b) startTimer(+b.dataset.min * 60); if (e.target.closest('[data-stop]')) { stopTimer(); closeTimerMenu(); } });
  m.querySelector('form').onsubmit = e => { e.preventDefault(); const v = +m.querySelector('input').value; if (v > 0) startTimer(Math.round(v * 60)); };
  setTimeout(() => document.addEventListener('click', function off(e) { if (!e.target.closest('#ctmenu') && e.target !== anchor && !anchor.contains(e.target)) { closeTimerMenu(); document.removeEventListener('click', off); } }), 0);
}
function timerCard() {
  return card(`${ic('clock')} Classroom timer`, `<p class="sub">For pair work, quiet reading or a game. It stays on top of the lesson; tap the big button to show it full screen on the projector.</p>
    <div class="actions">${[1, 3, 5, 10, 15, 20].map(n => `<button data-act="tstart" data-v="${n}">${n} min</button>`).join('')}</div>
    <form id="tcustom" class="actions"><input type="number" name="m" min="0.5" max="180" step="0.5" placeholder="Other: minutes" style="max-width:170px"><button class="primary" type="submit">${ic('player-play')} Start</button><button type="button" data-act="tbig">${ic('maximize')} Start full screen</button></form>`);
}

/* ---------- name picker in the lesson viewer ---------- */
const PICK = { last: null, used: new Set(), key: '' };
function pickPool(g, n) {
  const L = ls.get(LS.live, null), abs = L && L.g === g.id && L.n === n ? (L.absents || []) : (g.sessions.find(s => s.n === n) || {}).absents || [];
  const k = g.id + '|' + n; if (PICK.key !== k) { PICK.key = k; PICK.used = new Set(); PICK.last = null; }
  let pool = roster(g).filter(s => !abs.includes(s.id)); if (!pool.length) return [];
  let fresh = pool.filter(s => !PICK.used.has(s.id) && s.id !== PICK.last); if (!fresh.length) { PICK.used = new Set(); fresh = pool.filter(s => s.id !== PICK.last); }
  return fresh.length ? fresh : pool;
}
function showPick() {
  const c = window.VIEWCTX, g = c && groupById(c.g); if (!g) return; const pool = pickPool(g, c.n); if (!pool.length) return toast('No trainee list');
  const s = pool[Math.floor(Math.random() * pool.length)]; PICK.last = s.id; PICK.used.add(s.id);
  let el = $('#vpick'); if (!el) { el = document.createElement('div'); el.id = 'vpick'; el.className = 'vpick'; document.body.appendChild(el); }
  const pts = (g.participation || {})[s.id] || 0;
  el.innerHTML = `<div class="sub">${esc(g.code)} · picked</div><div class="vpname">${esc(s.name)}</div>${typeof seatOf === 'function' && seatOf(g, s.id) ? `<div class="sub">${esc(seatOf(g, s.id))}</div>` : ''}<div class="actions center"><button class="primary" data-act="part" data-g="${esc(g.id)}" data-s="${esc(s.id)}" data-v="1" id="vpPlus">+1 participation${pts ? ` · ${pts}` : ''}</button><button id="vpAgain">${ic('dice')} Again</button><button id="vpClose" aria-label="Close">${ic('x')}</button></div>`;
  el.querySelector('#vpAgain').onclick = showPick; el.querySelector('#vpClose').onclick = () => el.remove();
  el.querySelector('#vpPlus').addEventListener('click', () => setTimeout(() => { const b = $('#vpPlus'); if (b) { b.textContent = '+1 ✓'; b.disabled = true; } }, 0));
}
$('#viewerPick').onclick = showPick;
$('#viewerTimer').onclick = e => { e.stopPropagation(); timerMenu($('#viewerTimer'), suggestedTime()); };
// keep the viewer's extra buttons in step with what is open
new MutationObserver(() => { const v = $('#viewer'); $('#viewerPick').hidden = v.hidden || !window.VIEWCTX; if (v.hidden) { window.VIEWCTX = null; const p = $('#vpick'); if (p) p.remove(); closeTimerMenu(); } }).observe($('#viewer'), { attributes: true, attributeFilter: ['hidden'] });

/* ---------- actions ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, g = b.dataset.g && groupById(b.dataset.g), a = g && b.dataset.t && g.assessments.find(x => x.type === b.dataset.t);
  if (act === 'remedial' && a) return runRemedial(g, a);
  if (act === 'exitticket' && g) { const s = g.sessions.find(x => x.n === +b.dataset.n); return s && runExit(g, s); }
  if (act === 'mabs' && a) { const k = markKey(a.type), on = b.dataset.v === '1'; queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', b.dataset.s], value: { [k + 'Abs']: on } }); toast(on ? `${student(g, b.dataset.s).name}: absent` : 'Undone'); return refreshScanSide(g, a); }
  if (act === 'tstart') return startTimer(+b.dataset.v * 60);
  if (act === 'tbig') { const f = $('#tcustom'), v = +(f && f.m.value) || 5; startTimer(Math.round(v * 60)); const el = $('#ctimer'); el.classList.add('big'); el.querySelector('[data-ct=big]').innerHTML = ic('minimize'); return; }
});
document.addEventListener('submit', e => { if (e.target.id !== 'tcustom') return; e.preventDefault(); const v = +e.target.m.value; if (v > 0) startTimer(Math.round(v * 60)); });
