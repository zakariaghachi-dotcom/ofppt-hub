/* OFPPT Hub v3.3 — online tests (CC1, CC2, EFM): start with a code, live screen, close, writing marking grid. Needs sync script v10. */
'use strict';
const WGRID = [['Task', 3, 'Answers the question, covers the points asked, right type of text (email, letter, report…)'], ['Organisation', 2, 'Opening, paragraphs, linking words, closing'], ['Vocabulary', 2.5, 'Words from the module, used correctly'], ['Grammar and spelling', 2.5, 'Tenses, structures studied in class, spelling']];
const WKEYS = ['task', 'org', 'voc', 'gram'];
const gridPts = pts => { const f = (+pts || 10) / 10; return WGRID.map(([l, p, d]) => [l, Math.round(p * f * 2) / 2, d]); };
function gridHtml(pts, cls) {
  return `<table class="wgrid ${cls || ''}"><tr><th>How your writing is marked</th><th>Points</th><th>What the teacher checks</th></tr>${gridPts(pts).map(([l, p, d]) => `<tr><td><b>${l}</b></td><td>${fmtPts(p)}</td><td>${d}</td></tr>`).join('')}<tr><td colspan="3" class="wnote">Too short (below the minimum number of words): the Task mark is limited. Off topic: Task = 0. Half points are possible. Total /${fmtPts(pts)}.</td></tr></table>`;
}
function makePack(a) {
  const plan = a.paper.plan, pack = { n: OMR.nQ(plan), pts: plan.pts, reading: a.reading ? { title: a.reading.title, text: a.reading.text } : null, writing: plan.writing ? { task: a.writingTask || '', pts: plan.writing, min: a.type === 'EFM' ? 80 : 50 } : null };
  for (const v of ['A', 'B']) { const { secs, key } = versionOf(a, v); pack[v] = { key, items: secs.flatMap(sec => sec.items.map(q => ({ no: q.no, k: sec.k, q: q.q, o: q.o, fixed: !!q.fixed, why: q.why || '' }))) }; }
  return pack;
}
const otLive = a => a.online && a.online.open;
function onlineCard(g, a) {
  if (a.type === 'Diagnostic' || a.format === 'Oral') return '';
  const o = a.online || {}, mode = o.mode || 'paper', k = markKey(a.type), M = g.marks || {}, studs = roster(g);
  const took = studs.filter(s => (M[s.id] || {})[k + 'Online']).length, pend = studs.filter(s => (M[s.id] || {})[k + 'WPending']).length;
  const head0 = `<div class="seg" style="margin-bottom:10px">${[['paper', 'Paper'], ['online', 'Online'], ['both', 'Both']].map(([v, l]) => `<button class="${mode === v ? 'on' : ''}" data-act="otmode" data-g="${esc(g.id)}" data-t="${a.type}" data-v="${v}">${l}</button>`).join('')}</div>`;
  if (mode === 'paper') return card(`${ic('device-laptop')} Online test`, `${head0}<p class="sub">Trainees take this test on their phone or a computer, with a code, a timer and instant feedback. Choose Online, or Both (online + paper for those without a phone).</p>`);
  if (otLive(a)) return card(`${ic('device-laptop')} Online test · running`, `<p>Code <b class="otcode-s">${esc(o.code)}</b> · ${o.minutes} min · started ${esc(new Date(o.openedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }))}</p><div class="actions"><a class="btn primary" href="#/online/${g.id}/${a.type}">${ic('player-play')} Open the live screen</a></div>`);
  return card(`${ic('device-laptop')} Online test`, `${head0}
    ${a.paper ? '' : '<p class="warnbox">Make the paper first (above): the online test uses the same questions, versions A and B.</p>'}
    ${a.type === 'EFM' ? '<p class="sub">⚠ The EFM is an official exam: check with your DP before giving it online.</p>' : ''}
    <div class="sgrid"><div><label>Duration (minutes)</label><input type="number" id="otMin" min="10" max="240" value="${o.minutes || (a.type === 'EFM' ? 120 : 60)}"></div>
    <div><label>Corrections for trainees</label><select id="otRev">${[['close', 'When I close the test'], ['now', 'Right after they finish'], ['never', 'Never (score only)']].map(([v, l]) => `<option value="${v}" ${(o.reveal || 'close') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <div class="actions">${a.paper ? `<button class="primary" data-act="otopen" data-g="${esc(g.id)}" data-t="${a.type}">${ic('player-play')} ${o.closedAt ? 'Open it again' : 'Start the online test'}</button>` : ''}${o.closedAt ? `<a class="btn" href="#/online/${g.id}/${a.type}">${ic('list-check')} Results (${took})</a>` : ''}${o.pack && o.pack.writing ? `<a class="btn ${pend ? 'primary' : ''}" href="#/writings/${g.id}/${a.type}">${ic('pencil')} Writings${pend ? ` (${pend} to mark)` : ''}</a>` : ''}</div>
    ${o.closedAt ? `<p class="sub">Closed ${esc(new Date(o.closedAt).toLocaleString('fr-FR'))} · ${took}/${studs.length} took it online.</p>` : ''}`);
}

/* ---------- live screen ---------- */
let OTMON = null;
function vOnline(g, a) {
  if (!a || !a.online) return empty('No online test.');
  const o = a.online, studs = roster(g), k = markKey(a.type), M = g.marks || {}, R = (OTMON && OTMON.key === g.id + a.type) ? OTMON.rows : {};
  const st = s => { const r = R[s.id], m = M[s.id] || {}; if (r && r.done || m[k + 'Online']) return 'done'; if (r) return 'in'; return 'out'; };
  const cnt = { in: 0, done: 0, out: 0 }; studs.forEach(s => cnt[st(s)]++);
  const ends = o.openedAt ? new Date(o.openedAt).getTime() + o.minutes * 60000 : 0, left = Math.max(0, Math.round((ends - Date.now()) / 60000));
  return `${back(`#/tests/${g.id}/${a.type}`, 'Tests')}${head(`${esc(g.code)} · ${a.type} online`, o.open ? 'Live screen' : 'Online results')}
  ${o.open ? `<div class="otboard"><div><span class="sub">Code to type</span><div class="otcode">${esc(o.code)}</div></div><div><span class="sub">Time</span><div class="ottime" id="otLeft">${left} min left</div><span class="sub">(${o.minutes} min from the start of each trainee)</span></div>
    <div><span class="sub">Trainees open</span><div><b>${esc(CLASS_LINK.replace('https://', ''))}</b></div><span class="sub">Home › “${a.type} · Online test”</span></div></div>` : ''}
  <div class="kpis"><div class="kpi"><span>In the test</span><b>${cnt.in}</b></div><div class="kpi"><span>Finished</span><b>${cnt.done}</b></div><div class="kpi"><span>Not joined</span><b>${cnt.out}</b></div></div>
  ${card('Trainees', `<div class="tbl"><table><tr><th>Trainee</th><th>Progress</th><th>Result</th><th>Warnings</th><th></th></tr>${studs.map(s => { const r = R[s.id], m = M[s.id] || {}, on = m[k + 'Online'], x = st(s);
    const prog = x === 'out' ? '<span class="muted">not joined</span>' : x === 'done' ? 'finished' : `${r.answered}/${o.pack.n}${o.pack.writing ? ` · ${r.words} words` : ''}`;
    const res = r && r.mcq != null ? `${fmtPts(r.mcq)}/${fmtPts(r.max)}` : on ? `${fmtPts(on.res.mcq)}/${fmtPts(on.res.max)}` : '';
    const lv = r ? r.leaves : on ? on.leaves : 0, aw = r ? r.away : on ? on.away : 0;
    return `<tr><td>${x === 'done' ? `<a href="#/sheet/${g.id}/${a.type}/${encodeURIComponent(s.id)}">${esc(s.name)}</a>` : esc(s.name)}</td><td>${prog}</td><td><b>${res}</b>${o.pack.writing && m[k + 'WPending'] ? ' <span class="pill warn">writing</span>' : ''}</td><td>${lv ? `<span class="pill ${lv >= 3 || aw >= 60 ? 'late' : 'warn'}">left the page ${lv}× · ${aw >= 60 ? Math.round(aw / 60) + ' min' : aw + ' s'}</span>` : ''}</td><td>${o.open && x === 'in' ? `<button data-act="otextra" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(s.id)}">+5 min</button>` : ''}${o.open && x === 'done' && r ? `<button data-act="otreopen" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(s.id)}">Let back in</button>` : ''}</td></tr>`; }).join('')}</table></div>`)}
  <div class="actions">${o.open ? `<button class="danger" data-act="otclose" data-g="${esc(g.id)}" data-t="${a.type}">${ic('lock')} Close the test</button>` : ''}
  ${!o.open && o.pack.writing ? `<a class="btn primary" href="#/writings/${g.id}/${a.type}">${ic('pencil')} Writings</a>` : ''}<a class="btn" href="#/grading/${g.id}/${a.type}">${ic('clipboard-check')} Grading</a><a class="btn" href="#/analysis/${g.id}/${a.type}">${ic('chart-line')} Analysis</a><a class="btn" href="#/pv/${g.id}/${a.type}">${ic('file-text')} PV de présence</a></div>
  ${o.open ? `<p class="sub">Updates every 5 seconds. Closing sends the unfinished tests as they are and ${o.reveal === 'close' ? 'shows the corrections to the trainees' : o.reveal === 'now' ? 'keeps showing the corrections' : 'shows only the scores'}.</p>` : ''}`;
}
async function otPoll() {
  const m = location.hash.match(/^#\/online\/([^/]+)\/([^/]+)/); if (!m) { OTMON = null; return; }
  const g = groupById(m[1]), a = g && g.assessments.find(x => x.type === m[2]); if (!a || !a.online) return;
  if (a.online.open || !OTMON) try { const r = await API.get({ action: 'otmonitor', gid: g.id, type: a.type }); if (r.ok) { OTMON = { key: g.id + a.type, rows: r.rows }; const y = scrollY; render(); scrollTo(0, y); } } catch (e) { }
  setTimeout(otPoll, a.online.open ? 5000 : 60000);
}

/* ---------- writings: Claude proposes, Zakaria approves ---------- */
function vWritings(g, a) {
  if (!a || !a.online || !a.online.pack || !a.online.pack.writing) return empty('This test has no writing part.');
  const k = markKey(a.type), M = g.marks || {}, pts = a.online.pack.writing.pts, G = gridPts(pts);
  const list = roster(g).filter(s => (M[s.id] || {})[k + 'WritingText'] != null), props = list.filter(s => (M[s.id] || {})[k + 'WritingProp'] && M[s.id][k + 'WPending']);
  return `${back(`#/tests/${g.id}/${a.type}`, 'Tests')}${head(`${esc(g.code)} · ${a.type} · writing /${fmtPts(pts)}`, 'Writings')}
  <div class="actions"><button class="primary" data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code} ${a.type} online: mark the writings with the grid (Task ${G[0][1]}, Organisation ${G[1][1]}, Vocabulary ${G[2][1]}, Grammar and spelling ${G[3][1]} = /${pts}) and propose the marks`)}">${ic('sparkles')} Mark them by Claude</button>${props.length ? `<button data-act="wokall" data-g="${esc(g.id)}" data-t="${a.type}">${ic('check')} Accept all proposals (${props.length})</button>` : ''}</div>
  <details class="card"><summary><b>The marking grid</b> (shown to trainees too)</summary>${gridHtml(pts)}</details>
  ${list.map(s => { const m = M[s.id] || {}, t = m[k + 'WritingText'] || '', p = m[k + 'WritingProp'] || {}, ok = !m[k + 'WPending'], wc = t.trim() ? t.trim().split(/\s+/).length : 0;
    return card(`${esc(s.name)} <span class="muted">· ${wc} words · MCQ ${fmtPts(m[k + 'Mcq'] || 0)}</span> ${ok ? `<span class="pill done">${fmtPts(m[k + 'Writing'])}/${fmtPts(pts)} ✓</span>` : p.total != null ? '<span class="pill warn">proposal</span>' : '<span class="pill">not marked</span>'}`,
      `<p class="wtext">${t ? esc(t).replace(/\n/g, '<br>') : '<i>No text.</i>'}</p>${(p.flags || []).length ? `<p class="warnbox">${p.flags.map(esc).join(' · ')}</p>` : ''}
      <div class="wrow">${G.map(([l, mx], i) => `<label>${l} /${fmtPts(mx)}<input type="number" step="0.5" min="0" max="${mx}" data-w="${esc(s.id)}" data-c="${WKEYS[i]}" value="${p[WKEYS[i]] ?? ''}"></label>`).join('')}</div>
      ${p.note ? `<p><b>Comment:</b> ${esc(p.note)}</p>` : ''}${(p.fixes || []).length ? `<ul class="fixes">${p.fixes.map(f => `<li>“${esc(f[0])}” → <b>${esc(f[1])}</b>${f[2] ? ` <span class="muted">(${esc(f[2])})</span>` : ''}</li>`).join('')}</ul>` : ''}
      <div class="actions"><button class="primary" data-act="wok" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(s.id)}">${ic('check')} ${ok ? 'Update the mark' : 'Accept'}</button></div>`); }).join('') || empty('No writing yet.')}`;
}
function acceptWriting(g, a, sid) {
  const k = markKey(a.type), m = (g.marks || {})[sid] || {}, p = { ...(m[k + 'WritingProp'] || {}) }, G = gridPts(a.online.pack.writing.pts);
  WKEYS.forEach((c, i) => { const el = document.querySelector(`[data-w="${CSS.escape(sid)}"][data-c="${c}"]`); if (el && el.value !== '') p[c] = Math.min(G[i][1], Math.max(0, Math.round(+el.value * 2) / 2)); });
  if (WKEYS.some(c => p[c] == null)) return toast('Give the 4 marks first');
  const w = WKEYS.reduce((t, c) => t + +p[c], 0); p.total = w;
  queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', sid], value: { [k + 'Writing']: w, [k]: Math.round(((+m[k + 'Mcq'] || 0) + w) * 100) / 100, [k + 'WPending']: false, [k + 'WritingProp']: p } });
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act; if (!/^(otmode|otopen|otextra|otreopen|otclose|wok|wokall)$/.test(act)) return;
  const g = groupById(b.dataset.g), a = g && g.assessments.find(x => x.type === b.dataset.t); if (!a) return;
  const path = ['groups', { id: g.id }, 'assessments', { type: a.type }, 'online'];
  if (act === 'otmode') { queue({ type: 'merge', path, value: { mode: b.dataset.v } }); return; }
  if (act === 'otopen') {
    if (!a.paper) return toast('Make the paper first');
    if (!confirm(`Start the ${a.type} online test for ${g.code} now?`)) return;
    const code = String(1000 + Math.floor(Math.random() * 9000));
    queue({ type: 'merge', path, value: { mode: (a.online || {}).mode === 'both' ? 'both' : 'online', minutes: +$('#otMin').value || 60, reveal: $('#otRev').value, open: true, code, openedAt: new Date().toISOString(), closedAt: null, pack: makePack(a) } });
    OTMON = null; location.hash = `#/online/${g.id}/${a.type}`; setTimeout(otPoll, 1500); return;
  }
  if (act === 'otextra' || act === 'otreopen') { try { const r = await API.post({ action: act, gid: g.id, type: a.type, sid: b.dataset.s, min: 5 }); toast(r.ok ? (act === 'otextra' ? '+5 minutes' : 'Let back in (+5 min)') : 'Not possible: ' + (r.error || '')); } catch { toast('No connection'); } return; }
  if (act === 'otclose') {
    if (!confirm('Close the test? Unfinished tests are sent as they are.')) return;
    b.disabled = true; try { const r = await API.post({ action: 'otclose', gid: g.id, type: a.type }); if (!r.ok) throw r.error; toast('Test closed · marks saved'); await sync(true); } catch (x) { toast('Could not close: ' + x); b.disabled = false; } return;
  }
  if (act === 'wok') { acceptWriting(g, a, b.dataset.s); return toast('Saved'); }
  if (act === 'wokall') { const k = markKey(a.type); roster(g).filter(s => ((g.marks || {})[s.id] || {})[k + 'WPending'] && ((g.marks || {})[s.id] || {})[k + 'WritingProp']).forEach(s => acceptWriting(g, a, s.id)); return toast('All accepted'); }
});
window.addEventListener('hashchange', () => { if (/^#\/online\//.test(location.hash)) { OTMON = null; otPoll(); } });
setInterval(() => { const el = document.getElementById('otLeft'), m = location.hash.match(/^#\/online\/([^/]+)\/([^/]+)/); if (!el || !m) return; const g = groupById(m[1]), a = g && g.assessments.find(x => x.type === m[2]); if (a && a.online && a.online.openedAt) el.textContent = Math.max(0, Math.round((new Date(a.online.openedAt).getTime() + a.online.minutes * 60000 - Date.now()) / 60000)) + ' min left'; }, 20000);
setTimeout(() => { if (/^#\/online\//.test(location.hash)) otPoll(); }, 1500);
