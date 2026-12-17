/* OFPPT Hub v3.5 — listening audio (made automatically by the sync script with Gemini voices) and public speaking ("Speak up"). Needs script v12. */
'use strict';
const audioUrl = id => `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
const SPK = [['v', 'Voice', 'pace, volume, pauses'], ['e', 'Eye contact and body', 'looks at the audience, posture, gestures'], ['s', 'Structure', 'hook, clear points, signposting, close'], ['l', 'Language', 'words and grammar of the session, clear meaning']];
const SPK_PLAN = ['Stand, breathe, eye contact', 'Voice: pace, volume, pauses', 'Structure: hook, three points, close', 'Signposting: “First… Moving on… To sum up…”', 'Body language and gestures', 'Using a visual (slide, object, photo)', 'Answering questions, handling nerves', 'Final presentation (2–3 minutes)'];
const TALK8 = ['Get your topic · say in 30 seconds why it matters', 'Plan: your 3 key ideas', 'Start and finish: a hook and a strong close', 'Link your ideas: signposting', 'Voice, eye contact and body language', 'Add a visual · full rehearsal with a partner', 'PRESENT (CC2 oral): 2–3 minutes + 1 question'];
const TALK6 = ['Get your topic · why it matters · your 3 key ideas', 'A hook and a strong close', 'Link your ideas: signposting', 'Voice, body language, a visual · full rehearsal', 'PRESENT (CC2 oral): 2–3 minutes + 1 question'];
const talkSteps = g => { const n = g.sessions.length, a = g.assessments.find(x => x.speakGrid), last = a ? a.afterSession : n - 1; return last >= 7 ? TALK8 : TALK6; };
const speakSkill = s => { const g = DATA.groups.find(x => x.sessions.includes(s)); if (s.speakup && s.speakup.skill) return s.speakup.skill; if (g && g.speakPlan) { const st = talkSteps(g)[s.n - 1]; return st || 'EFM revision'; } return SPK_PLAN[(s.n - 1) % SPK_PLAN.length]; };

/* ---------- listening ---------- */
function audioPlayer(L, id) {
  return `<div class="lplayer"><audio id="${id}" controls preload="none" src="${audioUrl(L.audioFileId)}"></audio><div class="seg small">${[0.75, 1].map(r => `<button data-act="arate" data-id="${id}" data-v="${r}" class="${r === 1 ? 'on' : ''}">${r === 1 ? 'Normal' : 'Slower'}</button>`).join('')}</div></div>`;
}
function listenCard(g, s) {
  const L = s.listening;
  if (!L || !(L.lines || []).length) return card(`${ic('headphones')} Listening`, `<p class="sub">No listening yet for this session. Claude writes it with the lesson (a ${'workplace'} dialogue tied to the mission, with before / while / after tasks); the audio is then made automatically.</p><div class="actions"><button data-act="ask" data-g="${esc(g.id)}" data-t="${esc(`${g.code} S${s.n}: write the listening (2 speakers, tied to the session's mission, 1–1.5 min, with before/while/after tasks) in sessions[].listening`)}">${ic('sparkles')} Ask Claude to write it</button></div>`);
  const st = L.audioFileId ? `<span class="pill done">audio ready${L.secs ? ' · ' + Math.floor(L.secs / 60) + ':' + String(L.secs % 60).padStart(2, '0') : ''}</span>` : L.audioError ? `<span class="pill late">not made: ${esc(L.audioError)}</span>` : '<span class="pill warn">audio coming (made automatically within 15 min)</span>';
  return card(`${ic('headphones')} Listening · ${esc(L.title || '')} ${st}`, `${L.audioFileId ? audioPlayer(L, 'aud' + s.n) : ''}
    <p class="sub">${(L.speakers || []).map(z => `<b>${esc(z.name)}</b>${z.style ? ' (' + esc(z.style) + ')' : ''}`).join(' · ')}</p>
    <details><summary><b>Script</b> (${L.lines.length} lines)</summary><div class="ltrans">${L.lines.map(l => `<p><b>${esc(l[0])}:</b> ${esc(l[1])}</p>`).join('')}</div></details>
    ${L.tasks ? `<details><summary><b>Tasks</b></summary>${(L.tasks.before || []).length ? `<p><b>Before:</b> ${L.tasks.before.map(esc).join(' · ')}</p>` : ''}${L.tasks.gist ? `<p><b>Gist:</b> ${esc(L.tasks.gist.q)}</p>` : ''}${(L.tasks.detail || []).length ? `<ol>${L.tasks.detail.map(d => `<li>${esc(d.q)} <span class="muted">(${esc(d.o ? d.o[d.c] : d.a || '')})</span></li>`).join('')}</ol>` : ''}${L.tasks.after ? `<p><b>After:</b> ${esc(L.tasks.after)}</p>` : ''}</details>` : ''}
    <div class="actions"><button data-act="ttsnow" data-g="${esc(g.id)}" data-n="${s.n}">${ic('refresh')} ${L.audioFileId ? 'Make the audio again' : 'Make the audio now'}</button><button data-act="aplay" data-g="${esc(g.id)}" data-n="${s.n}" ${L.audioFileId ? '' : 'hidden'}>${ic('headphones')} Big player (projector)</button></div>`);
}
function bigPlayer(g, s) {
  const L = s.listening; let el = $('#lbig'); if (el) el.remove(); if (!L || !L.audioFileId) return;
  el = document.createElement('div'); el.id = 'lbig'; el.className = 'lbig';
  el.innerHTML = `<div class="lbigbox"><div class="lbighead"><b>${ic('headphones')} ${esc(L.title || 'Listening')}</b><button class="round" data-act="lbigx" aria-label="Close">${ic('x')}</button></div>${audioPlayer(L, 'audBig')}<button data-act="ltrans">${ic('file-text')} Show / hide the script</button><div class="ltrans" hidden>${L.lines.map(l => `<p><b>${esc(l[0])}:</b> ${esc(l[1])}</p>`).join('')}</div></div>`;
  document.body.appendChild(el);
}

/* ---------- public speaking ---------- */
function speakCount(g, sid) { return Object.values(g.speak || {}).filter(m => m && m[sid]).length; }
function speakCard(g, s, absents) {
  const sk = speakSkill(s), su = s.speakup || {}, M = (g.speak || {})[s.n] || {}, here = roster(g).filter(t => !(absents || s.absents || []).includes(t.id));
  const cur = SPEAKSEL && SPEAKSEL.n === s.n && SPEAKSEL.g === g.id ? student(g, SPEAKSEL.sid) : null;
  return card(`${ic('microphone')} Speak up · ${esc(sk)}`, `${su.tips ? `<ul class="tips">${su.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${su.task ? `<p><b>Task:</b> ${esc(su.task)}</p>` : '<p class="sub">Pairs practise, then 2–3 trainees present 1–2 minutes; classmates note one strength and one tip.</p>'}
    <div class="actions"><button class="primary" data-act="spnext" data-g="${esc(g.id)}" data-n="${s.n}">${ic('dice')} Next speaker</button><button data-act="sptimer" data-v="2">${ic('clock')} 2 min</button><a class="btn" href="#/speak/${g.id}">${ic('chart-line')} All presentations</a></div>
    ${cur ? `<div class="spnow"><div class="ctitle"><h3>${esc(cur.name)}</h3><span class="muted">${speakCount(g, cur.id)} presentation(s) so far</span></div>
      <div class="sprub">${SPK.map(([k, l, d]) => `<div><b>${l}</b> <span class="muted">${d}</span><div class="seg">${[1, 2, 3].map(v => `<button data-act="spscore" data-k="${k}" data-v="${v}" class="${(SPEAKSEL.r || {})[k] === v ? 'on' : ''}">${['', 'Working on it', 'Good', 'Excellent'][v]}</button>`).join('')}</div></div>`).join('')}</div>
      <input id="spNote" placeholder="One strength, one tip (optional)" value="${esc((SPEAKSEL.r || {}).note || '')}"><div class="actions"><button class="primary" data-act="spsave" data-g="${esc(g.id)}" data-n="${s.n}">${ic('check')} Save</button></div></div>` : ''}
    <p class="sub">Presented today: ${Object.keys(M).map(id => esc((student(g, id) || {}).prenom || id)).join(', ') || 'nobody yet'} · ${here.filter(t => !speakCount(g, t.id)).length} trainee(s) have not presented yet this module.</p>`);
}
let SPEAKSEL = null;
function vSpeak(g) {
  const R = roster(g), S = g.sessions;
  return `${back('#/group/' + g.id, g.code)}${head(`${esc(g.code)} · public speaking`, 'Presentations')}
  ${card('Plan of the module', `<ol class="tips">${S.map(s => `<li><b>S${s.n}</b> · ${esc(speakSkill(s))}</li>`).join('')}</ol>`)}
  ${card('Who presented', `<div class="tbl"><table><tr><th>Trainee</th>${S.map(s => `<th>S${s.n}</th>`).join('')}<th>Times</th><th>Average /12</th></tr>${R.map(t => { const rs = S.map(s => ((g.speak || {})[s.n] || {})[t.id]), got = rs.filter(Boolean);
    return `<tr><td>${esc(t.name)}</td>${rs.map(r => `<td>${r ? `<b>${r.total}</b>` : ''}</td>`).join('')}<td>${got.length}</td><td>${got.length ? (got.reduce((a, r) => a + r.total, 0) / got.length).toFixed(1) : '—'}</td></tr>`; }).join('')}</table></div>`)}`;
}

/* ---------- settings: Gemini key ---------- */
let GEM = null;
function geminiCard() {
  return card(`${ic('headphones')} Listening voices (Gemini, free)`, `<p class="sub">The sync script makes each session's listening audio with Google's Gemini voices. It needs your free Gemini API key: open <b>aistudio.google.com</b> › <b>Get API key</b> › <b>Create API key</b>, copy it and paste it here. It is kept only in your private Google script.</p>
    ${GEM ? `<p>${GEM.key ? '<span class="pill done">key saved</span>' : '<span class="pill warn">no key yet</span>'} ${GEM.model ? `<span class="muted">model ${esc(GEM.model)} · ${(GEM.today || {}).n || 0} audio request(s) today (free limit about 10)</span>` : ''}</p>` : ''}
    <div class="crow"><input id="gemKey" type="password" autocomplete="off" placeholder="Paste the API key"><button class="primary" data-act="gemsave">${ic('check')} Save</button></div>
    <div class="actions"><button data-act="gemcheck">${ic('refresh')} Check</button>${GEM && GEM.key ? '<button data-act="gemdel" class="danger">Remove the key</button>' : ''}</div>`);
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act;
  if (act === 'arate') { const a = document.getElementById(b.dataset.id); if (a) a.playbackRate = +b.dataset.v; b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); return; }
  if (act === 'lbigx') { const el = $('#lbig'); if (el) { const a = el.querySelector('audio'); if (a) a.pause(); el.remove(); } return; }
  if (act === 'ltrans') { const t = b.nextElementSibling; t.hidden = !t.hidden; return; }
  if (act === 'gemsave') { const v = ($('#gemKey').value || '').trim(); if (v.length < 20) return toast('Paste the whole key'); try { const r = await API.post({ action: 'setgemini', gkey: v }); toast(r.ok ? 'Key saved' : 'Not saved'); $('#gemKey').value = ''; GEM = null; geminiStatus(); } catch { toast('No connection'); } return; }
  if (act === 'gemdel') { if (!confirm('Remove the Gemini key? Listening audio will not be made any more.')) return; await API.post({ action: 'setgemini', gkey: '' }); GEM = null; geminiStatus(); return; }
  if (act === 'gemcheck') { GEM = null; geminiStatus(); return; }
  const g = b.dataset.g && groupById(b.dataset.g), s = g && b.dataset.n && g.sessions.find(x => x.n === +b.dataset.n);
  if (act === 'aplay' && s) return bigPlayer(g, s);
  if (act === 'ttsnow' && s) { b.disabled = true; toast('Making the audio… (up to a minute)'); try { const r = await API.post({ action: 'tts', gid: g.id, n: s.n }); if (r.ok) { toast('Audio ready'); await sync(true); } else toast(r.error === 'nokey' ? 'Add your Gemini key in Settings first' : 'Not made: ' + (r.detail || r.error)); } catch { toast('No connection'); } b.disabled = false; return; }
  if (act === 'spnext' && s) { const L = liveState(), abs = (L && L.n === s.n && L.g === g.id ? L.absents : s.absents) || [], M = (g.speak || {})[s.n] || {}; const pool = roster(g).filter(t => !abs.includes(t.id) && !M[t.id]); if (!pool.length) return toast('Everyone present has presented'); const min = Math.min(...pool.map(t => speakCount(g, t.id))), c = pool.filter(t => speakCount(g, t.id) === min), t = c[Math.floor(Math.random() * c.length)]; SPEAKSEL = { g: g.id, n: s.n, sid: t.id, r: {} }; return render(); }
  if (act === 'spscore' && SPEAKSEL) { SPEAKSEL.r[b.dataset.k] = +b.dataset.v; const y = scrollY; render(); scrollTo(0, y); return; }
  if (act === 'spsave' && SPEAKSEL && s) { const r = SPEAKSEL.r; if (SPK.some(([k]) => !r[k])) return toast('Give the 4 marks'); const note = ($('#spNote') || {}).value || ''; queue({ type: 'merge', path: ['groups', { id: g.id }, 'speak', String(s.n)], value: { [SPEAKSEL.sid]: { v: r.v, e: r.e, s: r.s, l: r.l, total: r.v + r.e + r.s + r.l, note: note.trim(), at: today() } } }); toast('Saved'); SPEAKSEL = null; return; }
  if (act === 'sptimer' && typeof startTimer === 'function') { startTimer(+b.dataset.v * 60); return; }
});
async function geminiStatus() { try { GEM = await API.get({ action: 'geministatus' }); } catch { GEM = { key: false }; } if (location.hash.startsWith('#/settings')) { const y = scrollY; render(); scrollTo(0, y); } }
/* headphones button in the lesson viewer bar */
(function () { const bar = document.querySelector('#viewer .viewer-bar'), tm = document.getElementById('viewerTimer'); if (!bar || !tm) return;
  const bt = document.createElement('button'); bt.id = 'viewerListen'; bt.type = 'button'; bt.title = 'Listening'; bt.hidden = true; bt.innerHTML = ic('headphones'); tm.parentNode.insertBefore(bt, tm);
  bt.addEventListener('click', () => { const c = window.VIEWCTX; if (!c) return; const g = groupById(c.g), s = g && g.sessions.find(x => x.n === c.n); if (s) bigPlayer(g, s); });
  new MutationObserver(() => { const c = window.VIEWCTX, g = c && groupById(c.g), s = g && g.sessions.find(x => x.n === c.n); bt.hidden = !(s && s.listening && s.listening.audioFileId); }).observe(document.getElementById('viewer'), { attributes: true });
})();
