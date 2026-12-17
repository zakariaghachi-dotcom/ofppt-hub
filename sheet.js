/* OFPPT Hub v3.4 — edit or delete a trainee's answer sheet (paper scan or online test). */
'use strict';
let SHEDIT = null;
function vSheet(g, a, sid) {
  const st = student(g, sid); if (!a || !st) return empty('Not found.');
  if (!a.paper) return empty('This test has no paper in the app.');
  const k = markKey(a.type), m = (g.marks || {})[sid] || {}, sc = m[k + 'Scan'], plan = a.paper.plan, n = OMR.nQ(plan);
  if (!SHEDIT || SHEDIT.key !== g.id + a.type + sid) SHEDIT = { key: g.id + a.type + sid, ver: verL(sc ? sc.ver : 0), ans: [...((sc && sc.ans) || '').padEnd(n, '-')].slice(0, n).map(c => c === 'M' ? -2 : 'ABC'.indexOf(c)), w: m[k + 'Writing'] ?? '' };
  const E = SHEDIT, key = keysOf(a)[E.ver], right = E.ans.filter((v, i) => key[i] >= 0 && v === key[i]).length, valid = key.filter(x => x >= 0).length;
  const mcq = Math.round(right * plan.pts * 100) / 100, w = plan.writing ? (+E.w || 0) : 0, src = m[k + 'Online'] ? 'Online test' : sc ? 'Paper (scanned)' : 'No sheet yet';
  return `${back(`#/grading/${g.id}/${a.type}/${encodeURIComponent(sid)}`, 'Grading')}${head(`${esc(g.code)} · ${a.type} · ${src}`, esc(st.name))}
  <div class="kpis"><div class="kpi"><span>Right answers</span><b>${right}/${valid}</b></div><div class="kpi"><span>Questions</span><b>${fmtPts(mcq)}</b></div>${plan.writing ? `<div class="kpi"><span>Writing /${plan.writing}</span><b>${E.w === '' ? '—' : fmtPts(w)}</b></div>` : ''}<div class="kpi"><span>Total /${fmtPts(OMR.maxOf(plan))}</span><b>${fmtPts(mcq + w)}</b></div></div>
  ${card('Answer sheet', `<div class="seg" style="margin-bottom:10px">${['A', 'B'].map(v => `<button class="${E.ver === v ? 'on' : ''}" data-act="shver" data-v="${v}">Version ${v}</button>`).join('')}</div>
    <div class="shgrid">${E.ans.map((v, i) => `<div class="shq ${key[i] < 0 ? 'nokey' : v === key[i] ? 'ok' : v === -1 ? 'blank' : 'no'}"><b>${i + 1}</b>${['A', 'B', 'C'].map((L, j) => `<button class="${v === j ? 'on' : ''} ${key[i] === j ? 'key' : ''}" data-act="shset" data-i="${i}" data-v="${j}">${L}</button>`).join('')}<button class="${v < 0 ? 'on' : ''}" data-act="shset" data-i="${i}" data-v="-1" title="No answer">–</button></div>`).join('')}</div>
    <p class="sub">Tap a letter to change the answer. The underlined letter is the right one.</p>
    ${plan.writing ? `<label>Writing mark /${plan.writing}</label><input type="number" step="0.5" min="0" max="${plan.writing}" id="shW" value="${esc(E.w)}">` : ''}
    <div class="actions"><button class="primary" data-act="shsave" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(sid)}">${ic('check')} Save the sheet</button>${sc || m[k] != null ? `<button class="danger" data-act="shdel" data-g="${esc(g.id)}" data-t="${a.type}" data-s="${esc(sid)}">${ic('trash')} Delete the sheet</button>` : ''}</div>
    ${m[k + 'Online'] ? '<p class="sub">Deleting an online sheet lets the trainee take the online test again while it is open.</p>' : ''}`)}`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || !/^sh(ver|set|save|del)$/.test(b.dataset.act) || !SHEDIT) return; const act = b.dataset.act;
  if (act === 'shver') { SHEDIT.ver = b.dataset.v; return render(); }
  if (act === 'shset') { SHEDIT.ans[+b.dataset.i] = +b.dataset.v; const y = scrollY; render(); scrollTo(0, y); return; }
  const g = groupById(b.dataset.g), a = g.assessments.find(x => x.type === b.dataset.t), sid = b.dataset.s, k = markKey(a.type), m = (g.marks || {})[sid] || {}, plan = a.paper.plan;
  if (act === 'shsave') {
    const wEl = $('#shW'); if (wEl) SHEDIT.w = wEl.value === '' ? '' : Math.min(plan.writing, Math.max(0, Math.round(+wEl.value * 2) / 2));
    const key = keysOf(a)[SHEDIT.ver], right = SHEDIT.ans.filter((v, i) => key[i] >= 0 && v === key[i]).length, mcq = Math.round(right * plan.pts * 100) / 100, w = plan.writing && SHEDIT.w !== '' ? +SHEDIT.w : null;
    const ans = SHEDIT.ans.map(v => v === -2 ? 'M' : v < 0 ? '-' : 'ABC'[v]).join('');
    queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', sid], value: { [k]: Math.round((mcq + (w || 0)) * 100) / 100, [k + 'Mcq']: mcq, ...(w != null ? { [k + 'Writing']: w, [k + 'WPending']: false } : {}), [k + 'Scan']: { ...(m[k + 'Scan'] || {}), ans, ver: SHEDIT.ver === 'B' ? 1 : 0, at: new Date().toISOString(), edited: today(), doubts: [] }, [k + 'Abs']: null } });
    updateAnalysis(g, a); SHEDIT = null; toast('Sheet saved · mark updated'); return;
  }
  if (act === 'shdel') {
    if (!confirm('Delete this answer sheet and its mark? This cannot be undone.')) return;
    const clear = {}; for (const x of ['', 'Mcq', 'Scan', 'Online', 'Writing', 'WritingText', 'WPending', 'WritingProp']) clear[k + x] = null;
    queue({ type: 'merge', path: ['groups', { id: g.id }, 'marks', sid], value: clear });
    if (m[k + 'Online']) try { await API.post({ action: 'otreset', gid: g.id, type: a.type, sid }); } catch { toast('Could not reach the script: the trainee may not be able to retake it'); }
    updateAnalysis(g, a); SHEDIT = null; toast('Sheet deleted'); location.hash = `#/grading/${g.id}/${a.type}/${encodeURIComponent(sid)}`;
  }
});
