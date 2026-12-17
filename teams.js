/* OFPPT Hub v3.6 — online sessions on Microsoft Teams (max 10 h per group): mode per session, Teams link, online hours counter,
   WhatsApp/DP messages, attendance from the Teams attendance report, adapted live-class steps. */
'use strict';
const isTeams = s => !!s && s.mode === 'teams';
const teamsMax = g => +(g.teamsMax || 10);
const onlineHours = (g, except) => g.sessions.filter(s => isTeams(s) && s !== except).reduce((a, s) => a + +(s.doneDate ? (s.doneHours ?? s.hours) : s.hours), 0);
const teamsLink = (g, s) => (s && s.teamsLink) || g.teamsLink || '';
const placeOf = (g, s) => isTeams(s) ? 'Teams (online)' : 'room ' + (s.room || g.room || '—');
const placeFr = (g, s) => isTeams(s) ? 'à distance (Microsoft Teams)' : 'salle ' + (s.room || g.room || '');

function teamsWa(g, s) {
  const w = (DATA.trainer || {}).wa || '', t = s.plannedTime || (g.time || '').split('–')[0] || '';
  return `Hello everyone 👋\n\nOur English class on ${fmt(s.plannedDate)}${t ? ' at ' + t : ''} is ONLINE on Microsoft Teams.\nSession ${s.n}: ${s.title}\n\n👉 Join here: ${teamsLink(g, s) || '(link coming)'}\n\n• Join 5 minutes early.\n• Use your FULL NAME (as on the class list) — attendance is taken from Teams.\n• Have your microphone and camera ready, and your phone for the quizzes.\n\nSee you there!${w ? '\n' + w : ''}`;
}
function teamsDp(g, s) {
  const tr = DATA.trainer || {};
  return `Bonjour Monsieur le Directeur,\n\nJe vous informe que la séance d'anglais du groupe ${g.code} (${g.filiere || ''}) du ${fmtFr(s.plannedDate)}${s.plannedTime ? ' à ' + s.plannedTime : ''} se déroulera à distance sur Microsoft Teams (${s.hours} h).\nVolume horaire à distance pour ce module : ${onlineHours(g)} h sur ${teamsMax(g)} h autorisées.\nLien de la séance : ${teamsLink(g, s) || '—'}\n\nCordialement,\n${tr.nom || ''}${tr.tel ? '\n' + tr.tel : ''}`;
}

function teamsCard(g, s) {
  const on = isTeams(s), used = onlineHours(g), max = teamsMax(g), lk = teamsLink(g, s), A = s.teamsAtt;
  const bar = `<div class="sub">Online hours for ${esc(g.code)}: <b>${used} h / ${max} h</b>${used > max ? ' <span class="pill late">over the limit</span>' : ''}</div>${progBar(Math.min(100, Math.round(used / max * 100)), used > max ? 'orange' : '')}`;
  return card(`${ic('device-laptop')} Where${on ? ' · <span class="pill warn">Teams · online</span>' : ''}`, `<div class="seg">${[['class', 'In class'], ['teams', 'Teams (online)']].map(([k, l]) => `<button class="${(on ? 'teams' : 'class') === k ? 'on' : ''}" data-act="tmode" data-g="${esc(g.id)}" data-n="${s.n}" data-v="${k}">${l}</button>`).join('')}</div>${bar}
    ${on ? `<label>Teams link ${s.teamsLink ? '(this session)' : g.teamsLink ? '(the group\'s usual link)' : ''}</label><div class="row2"><input id="tLink" placeholder="https://teams.microsoft.com/l/meetup-join/…" value="${esc(lk)}"><button data-act="tlink" data-g="${esc(g.id)}" data-n="${s.n}">Save</button></div>
      <label class="chk2"><input type="checkbox" id="tLinkAll" ${!s.teamsLink ? 'checked' : ''}> Use this link for all the Teams sessions of ${esc(g.code)}</label>
      <div class="actions">${lk ? `<a class="btn primary" href="${esc(lk)}" target="_blank" rel="noopener">${ic('device-laptop')} Open Teams</a>` : ''}<button data-act="copytxt" data-v="${esc(teamsWa(g, s))}">${ic('brand-whatsapp')} Copy the message for trainees</button><button data-act="copytxt" data-v="${esc(teamsDp(g, s))}">${ic('copy')} Note for the DP (French)</button></div>
      <p class="sub">The link also shows on the trainee page (Home → “Join on Teams”) and in your Google Calendar. On the French documents this session shows as “à distance (Microsoft Teams)”.</p>
      ${teamsImport(g, s)}${A ? `<p class="sub">Teams report ${esc(fmt(A.at))}: ${A.present} present · ${A.absent} absent · ${A.late} late${(A.unmatched || []).length ? ' · not on the list: ' + A.unmatched.map(esc).join(', ') : ''}</p>` : ''}` : ''}`);
}
function teamsImport(g, s) {
  return `<label>Attendance from Teams</label><p class="sub">In Teams: the meeting › Attendance › Download (.csv). Pick the file here — absents are ticked for you and lates are kept (check them, then mark the session as taught).</p><input type="file" accept=".csv,.txt,.tsv,.xlsx" data-teams="${esc(g.id)}|${s.n}">`;
}
function teamsLive(g, s) {
  const lk = teamsLink(g, s);
  return card(`${ic('device-laptop')} Online on Teams`, `<div class="actions">${lk ? `<a class="btn primary" href="${esc(lk)}" target="_blank" rel="noopener">${ic('device-laptop')} Open Teams</a>` : '<span class="sub">No Teams link yet (session page).</span>'}<button data-act="copytxt" data-v="${esc(teamsWa(g, s))}">${ic('brand-whatsapp')} Message with the link</button><button data-act="tpairs" data-g="${esc(g.id)}">${ic('users-group')} Copy the groups for breakout rooms</button></div>
    <ol class="small"><li><b>Start:</b> admit from the lobby, attendance comes from the Teams report at the end — no roll call.</li><li><b>Lesson:</b> Share screen › window › “Present the lesson”; tick “Include computer sound” for the listening.</li><li><b>Answers:</b> trainees write in the chat; quizzes on their phones (Live quiz, Exit ticket).</li><li><b>Role-plays:</b> make pairs here, copy them, open breakout rooms with the same pairs (8–10 min), then bring 2 pairs back to perform.</li><li><b>Speak up:</b> the speaker turns the camera on and shares a visual; others react in the chat.</li><li><b>End:</b> download the attendance report and pick it below.</li></ol>${teamsImport(g, s)}`);
}

/* ---------- Teams attendance report parser (CSV or TSV, UTF-16 or UTF-8) ---------- */
const tnorm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length > 1);
function tDur(x) { x = String(x || ''); let m = 0; const h = x.match(/(\d+)\s*h/), mi = x.match(/(\d+)\s*m(?!s)/), se = x.match(/(\d+)\s*s/); if (h || mi || se) { m = (h ? +h[1] * 60 : 0) + (mi ? +mi[1] : 0) + (se ? +se[1] / 60 : 0); return m; } const p = x.split(':').map(Number); if (p.length === 3 && p.every(n => !isNaN(n))) return p[0] * 60 + p[1] + p[2] / 60; return null; }
function teamsParse(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/), sep = lines.some(l => l.includes('\t')) ? '\t' : lines.some(l => l.split(';').length > 2) ? ';' : ',';
  const cells = l => l.split(sep).map(c => c.trim().replace(/^"|"$/g, ''));
  const people = {}; let hdr = null;
  for (const l of lines) {
    const c = cells(l), lc = c.map(x => x.toLowerCase());
    const ni = lc.findIndex(x => x === 'name' || x === 'full name' || x === 'nom' || x === 'nom complet' || x === 'participant');
    if (ni >= 0 && lc.length > 1) { hdr = { name: ni, dur: lc.findIndex(x => /duration|durée|duree/.test(x)), role: lc.findIndex(x => x === 'role' || x === 'rôle'), act: lc.findIndex(x => /user action|action/.test(x)) }; continue; }
    if (!hdr || !c[hdr.name] || /^\d+\.\s/.test(c[0])) { if (!l.trim()) hdr = hdr && Object.keys(people).length ? null : hdr; continue; }
    if (hdr.role >= 0 && /organi/i.test(c[hdr.role] || '')) continue;
    const n = c[hdr.name], d = hdr.dur >= 0 ? tDur(c[hdr.dur]) : null;
    people[n] = people[n] || { name: n, min: 0 }; if (d) people[n].min += d;
  }
  return Object.values(people);
}
function teamsMatch(g, people) {
  const studs = roster(g), longest = Math.max(1, ...people.map(p => p.min || 0)), found = {}, unmatched = [];
  for (const p of people) {
    const pt = tnorm(p.name); let best = null, bs = 0;
    for (const t of studs) { const tt = tnorm(t.name || `${t.nom || ''} ${t.prenom || ''}`), hit = tt.filter(w => pt.includes(w)).length, need = Math.min(2, tt.length); if (hit >= need && hit > bs) { best = t; bs = hit; } }
    if (best) { const f = found[best.id] = found[best.id] || { min: 0 }; f.min += p.min || 0; } else unmatched.push(p.name);
  }
  const hasDur = people.some(p => p.min > 0), absent = [], late = [];
  for (const t of studs) { const f = found[t.id]; if (!f || (hasDur && f.min < longest * 0.25)) absent.push(t.id); else if (hasDur && f.min < longest * 0.75) late.push(t.id); }
  return { absent, late, unmatched, present: studs.length - absent.length };
}
document.addEventListener('change', async e => {
  const inp = e.target.closest('input[data-teams]'); if (!inp || !inp.files[0]) return;
  const [gid, n] = inp.dataset.teams.split('|'), g = groupById(gid), s = g && g.sessions.find(x => x.n === +n); if (!s) return;
  const f = inp.files[0]; if (/\.xlsx$/i.test(f.name)) return toast('Download the report as .csv from Teams, then pick it again');
  const buf = new Uint8Array(await f.arrayBuffer()), u16 = (buf[0] === 0xFF && buf[1] === 0xFE) || (buf.length > 3 && buf[1] === 0 && buf[3] === 0);
  const text = new TextDecoder(u16 ? 'utf-16le' : 'utf-8').decode(buf), people = teamsParse(text);
  if (!people.length) return toast('No names found in this file');
  const r = teamsMatch(g, people), L = liveState();
  if (L && L.g === g.id && L.n === s.n) { L.absents = r.absent; L.lates = r.late; ls.set(LS.live, L); }
  queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }], value: { teamsAtt: { at: today(), present: r.present, absent: r.absent.length, late: r.late.length, lateIds: r.late, unmatched: r.unmatched.slice(0, 20) } } });
  setTimeout(() => { document.querySelectorAll('#doneForm input[name=abs]').forEach(c => c.checked = r.absent.includes(c.value)); }, 50);
  toast(`${r.present} present · ${r.absent.length} absent · ${r.late.length} late${r.unmatched.length ? ` · ${r.unmatched.length} name(s) not on the list` : ''}`);
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act;
  if (!['tmode', 'tlink', 'tpairs', 'tmax'].includes(act)) return;
  const g = groupById(b.dataset.g), s = g && b.dataset.n && g.sessions.find(x => x.n === +b.dataset.n); if (!g) return;
  if (act === 'tmode' && s) { const on = b.dataset.v === 'teams'; if (on === isTeams(s)) return;
    if (on && onlineHours(g, s) + +s.hours > teamsMax(g) && !confirm(`${g.code} would have ${onlineHours(g, s) + +s.hours} h online — the limit is ${teamsMax(g)} h. Put this session on Teams anyway?`)) return;
    queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }], value: { mode: on ? 'teams' : null } }); return toast(on ? 'This session is on Teams' : 'Back in class'); }
  if (act === 'tlink' && s) { const v = ($('#tLink').value || '').trim(); if (v && !/^https:\/\//.test(v)) return toast('Paste the full Teams link (https://…)');
    if ($('#tLinkAll').checked) { queue({ type: 'merge', path: ['groups', { id: g.id }], value: { teamsLink: v } }); if (s.teamsLink) queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }], value: { teamsLink: null } }); }
    else queue({ type: 'merge', path: ['groups', { id: g.id }, 'sessions', { n: s.n }], value: { teamsLink: v } });
    return toast('Link saved'); }
  if (act === 'tpairs') { const L = liveState(); if (!L || !L.pairs) return toast('Make pairs or groups first (Groups card)'); const t = L.pairs.map((p, i) => `Room ${i + 1}: ${p.map(id => student(g, id)?.name || id).join(' · ')}`).join('\n'); try { await navigator.clipboard.writeText(t); toast('Copied — paste it in the Teams chat'); } catch { prompt('Copy', t); } return; }
  if (act === 'tmax') { const v = prompt(`Maximum online hours for ${g.code}`, teamsMax(g)); if (v && +v > 0) queue({ type: 'merge', path: ['groups', { id: g.id }], value: { teamsMax: +v } }); }
});
