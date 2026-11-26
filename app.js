/* OFPPT Hub — offline-first teaching hub. Data lives in Google Drive (hub.json), served by the owner's Apps Script. */
'use strict';
const APP_VERSION = '1.0.0';
const LS = { data: 'hub.data', pending: 'hub.pending', api: 'hub.api', key: 'hub.key', lastSync: 'hub.lastSync' };
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn(e); } },
  del(k) { try { localStorage.removeItem(k); } catch { } }
};
let DATA = null;

/* ---------- dates ---------- */
const parseD = s => { if (!s) return null; const d = new Date(s + (s.length === 10 ? 'T12:00:00' : '')); return isNaN(d) ? null : d; };
const fmt = s => { const d = typeof s === 'string' ? parseD(s) : s; return d ? d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'; };
const iso = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = parseD(s); if (!d) return ''; d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const daysTo = s => { const d = parseD(s); if (!d) return null; return Math.round((d - parseD(today())) / 864e5); };

/* ---------- domain helpers ---------- */
const doneHours = g => g.sessions.reduce((a, s) => a + (s.doneDate ? (s.doneHours ?? s.hours) : 0), 0);
const pct = g => g.hours ? Math.min(100, Math.round(doneHours(g) / g.hours * 100)) : 0;
const groupById = id => DATA.groups.find(g => g.id === id);
const student = (g, id) => (g.students || []).find(s => s.id === id);
const sessStatus = s => s.doneDate ? ['done', 'Réalisée'] : (s.plannedDate && daysTo(s.plannedDate) < 0 ? ['late', 'À renseigner'] : ['', s.plannedDate ? 'Prévue' : 'À planifier']);
const assessFor = (g, n) => g.assessments.filter(a => a.afterSession === n && a.type !== 'Diagnostic');

function alerts() {
  const out = [];
  for (const g of DATA.groups) {
    for (const a of g.assessments) {
      if (a.type === 'EFM') {
        if (a.plannedDate && !a.proposalSent) {
          const due = addDays(a.plannedDate, -20), d = daysTo(due);
          if (d !== null && d <= 7) out.push({ late: d < 0, g, text: `Proposition d'EFM à remettre ${d < 0 ? 'depuis le' : 'avant le'} ${fmt(due)}`, when: due });
        }
        if (a.doneDate && !a.gradesReturned) {
          const due = addDays(a.doneDate, 10), d = daysTo(due);
          out.push({ late: d < 0, g, text: `Copies et notes de l'EFM à restituer à la DP avant le ${fmt(due)}`, when: due });
        }
        if (a.doneDate && !a.resultsPosted) {
          const due = addDays(a.doneDate, 15), d = daysTo(due);
          if (d !== null && d <= 7) out.push({ late: d < 0, g, text: `Résultats de l'EFM à afficher avant le ${fmt(due)}`, when: due });
        }
      } else if (a.type.startsWith('CC') && !a.doneDate) {
        const s = g.sessions.find(x => x.n === a.afterSession);
        if (s && s.doneDate) out.push({ late: true, g, text: `${a.type} prévu après la séance ${a.afterSession} : pas encore réalisé`, when: s.doneDate });
        else if (a.plannedDate && daysTo(a.plannedDate) >= 0 && daysTo(a.plannedDate) <= 7) out.push({ late: false, g, text: `${a.type} le ${fmt(a.plannedDate)} (${a.covers || ''})`, when: a.plannedDate });
      }
    }
  }
  return out.sort((x, y) => (x.when || '').localeCompare(y.when || ''));
}
function upcoming() {
  const out = [];
  for (const g of DATA.groups) for (const s of g.sessions) if (!s.doneDate && s.plannedDate && daysTo(s.plannedDate) >= 0) out.push({ g, s });
  return out.sort((a, b) => a.s.plannedDate.localeCompare(b.s.plannedDate)).slice(0, 6);
}

/* ---------- operations (applied locally now, on Drive at next sync) ---------- */
function applyOp(data, op) {
  const g = data.groups.find(x => x.id === op.group); if (!g) return;
  if (op.type === 'sessionDone') {
    const s = g.sessions.find(x => x.n === op.n); if (!s) return;
    s.doneDate = op.date; s.doneHours = op.hours; s.absents = op.absents || []; if (op.content) s.contentDone = op.content; if (op.notes) s.notes = op.notes;
  } else if (op.type === 'sessionUndo') {
    const s = g.sessions.find(x => x.n === op.n); if (!s) return;
    s.doneDate = ''; s.doneHours = null; s.absents = [];
  } else if (op.type === 'assessmentField') {
    const a = g.assessments.find(x => x.type === op.assessment); if (a) a[op.field] = op.value;
  }
}
function queue(op) {
  op.at = new Date().toISOString();
  const p = ls.get(LS.pending, []); p.push(op); ls.set(LS.pending, p);
  applyOp(DATA, op); ls.set(LS.data, DATA);
  render(); sync();
}

/* ---------- sync with Drive (via the owner's Apps Script) ---------- */
let syncing = false;
function setSync(state, text) { $('#syncDot').className = 'dot ' + state; $('#syncText').textContent = text; }
function syncLabel() {
  const api = ls.get(LS.api), p = ls.get(LS.pending, []).length, last = ls.get(LS.lastSync);
  if (!api) return setSync('off', 'Démo');
  if (!navigator.onLine) return setSync('off', p ? `Hors ligne · ${p} en attente` : 'Hors ligne');
  setSync('ok', last ? 'Synchro ' + new Date(last).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'En ligne');
}
async function sync(manual = false) {
  const api = ls.get(LS.api), key = ls.get(LS.key);
  if (!api || !key || syncing) { syncLabel(); return; }
  if (!navigator.onLine) { syncLabel(); if (manual) toast('Hors ligne : les changements seront envoyés plus tard.'); return; }
  syncing = true; setSync('busy', 'Synchro…');
  try {
    const pending = ls.get(LS.pending, []);
    let res;
    if (pending.length) {
      res = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, ops: pending }) });
    } else {
      res = await fetch(`${api}?action=data&key=${encodeURIComponent(key)}&t=${Date.now()}`);
    }
    const j = await res.json();
    if (j.error) throw new Error(j.error);
    const data = j.data || j;
    if (!data.groups) throw new Error('Réponse inattendue');
    if (pending.length) { const now = ls.get(LS.pending, []); ls.set(LS.pending, now.slice(pending.length)); }
    DATA = data; ls.get(LS.pending, []).forEach(op => applyOp(DATA, op));
    ls.set(LS.data, DATA); ls.set(LS.lastSync, Date.now());
    render(); if (manual) toast('Synchronisé avec Drive');
  } catch (e) {
    console.warn(e); setSync('off', 'Erreur synchro'); if (manual) toast('Synchro impossible : ' + e.message);
    syncing = false; return;
  }
  syncing = false; syncLabel();
}

/* ---------- offline lesson files (IndexedDB) ---------- */
const idb = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((ok, ko) => { const r = indexedDB.open('ofppt-hub', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((ok, ko) => { const t = db.transaction('files', mode); const q = fn(t.objectStore('files')); t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), put: (k, v) => tx('readwrite', s => s.put(v, k)), keys: () => tx('readonly', s => s.getAllKeys()) };
})();
let offlineKeys = new Set();
async function refreshOfflineKeys() { try { offlineKeys = new Set(await idb.keys()); } catch { } }
async function downloadLesson(fileId) {
  const api = ls.get(LS.api), key = ls.get(LS.key);
  if (!api) throw new Error('Configurer la synchro dans Réglages');
  const r = await fetch(`${api}?action=file&id=${encodeURIComponent(fileId)}&key=${encodeURIComponent(key)}`);
  const j = await r.json(); if (j.error) throw new Error(j.error);
  await idb.put(fileId, { name: j.name, html: j.content, at: Date.now() }); offlineKeys.add(fileId);
}
async function openLesson(fileId, title) {
  let f = await idb.get(fileId);
  if (!f) { if (!navigator.onLine) return toast('Leçon non téléchargée pour le hors ligne'); toast('Téléchargement…'); await downloadLesson(fileId); f = await idb.get(fileId); render(); }
  const url = URL.createObjectURL(new Blob([f.html], { type: 'text/html' }));
  $('#viewerTitle').textContent = title; $('#viewerFrame').src = url; $('#viewer').hidden = false;
}
$('#viewerClose').onclick = () => { $('#viewer').hidden = true; $('#viewerFrame').src = 'about:blank'; };
async function downloadAll() {
  const ids = DATA.groups.flatMap(g => g.sessions.map(s => s.lessonFileId)).filter(Boolean);
  let n = 0; for (const id of ids) { try { await downloadLesson(id); n++; } catch (e) { console.warn(e); } }
  toast(`${n}/${ids.length} leçons disponibles hors ligne`); render();
}

/* ---------- views ---------- */
function vHome() {
  const al = alerts(), up = upcoming();
  return `
  <h1>Bonjour ${esc((DATA.trainer.nom || '').split(' ').slice(-1)[0])}</h1>
  <p class="muted">Année de formation ${esc(DATA.year)} · ${DATA.groups.length} groupe(s) · ${DATA.groups.reduce((a, g) => a + g.hours, 0)} h</p>
  ${al.length ? `<h2>À faire</h2>${al.map(a => `<div class="alert ${a.late ? 'late' : ''}"><b>${esc(a.g.code)}</b> · ${esc(a.text)}</div>`).join('')}` : ''}
  <h2>Prochaines séances</h2>
  ${up.length ? `<div class="list">${up.map(({ g, s }) => `<a class="row" href="#/group/${g.id}/s/${s.n}"><span class="n">S${s.n}</span><span class="t"><b>${esc(g.code)} · ${esc(s.title)}</b><span class="muted small">${fmt(s.plannedDate)} · ${s.hours} h</span></span><span class="pill">${daysTo(s.plannedDate) === 0 ? "Aujourd'hui" : 'J-' + daysTo(s.plannedDate)}</span></a>`).join('')}</div>` : `<p class="muted small">Aucune séance datée. Les dates arrivent avec l'emploi du temps.</p>`}
  <h2>Groupes</h2>
  <div class="grid">${DATA.groups.map(g => `
    <a class="card" href="#/group/${g.id}" style="border-top:4px solid ${esc(g.color || '#1F4A85')}">
      <h3>${esc(g.code)} ${g.sample ? '<span class="pill warn">Exemple</span>' : ''}</h3>
      <div class="muted small">${esc(g.filiere)} · ${esc(g.niveau)} ${esc(g.annee)}</div>
      <div class="small" style="margin-top:8px">${doneHours(g)} / ${g.hours} h · ${g.sessions.filter(s => s.doneDate).length}/${g.sessions.length} séances</div>
      <div class="bar"><i style="width:${pct(g)}%"></i></div>
    </a>`).join('')}</div>`;
}

function vGroup(g) {
  const studs = g.students || [];
  const absCount = id => g.sessions.reduce((a, s) => a + (s.absents || []).filter(x => x === id).length, 0);
  const m = g.marks || {};
  return `
  <p class="small"><a href="#/">← Tableau de bord</a></p>
  <h1>${esc(g.code)} <span class="muted" style="font-weight:400">· ${esc(g.module)}</span></h1>
  ${g.sample ? '<div class="sample">Groupe exemple (ISTA Aït Melloul) pour tester le hub. Il sera remplacé par vos groupes de Guelmim.</div>' : ''}
  <div class="kv">
    <div><span>Filière</span>${esc(g.filiere)}</div><div><span>Niveau</span>${esc(g.niveau)} · ${esc(g.annee)}</div>
    <div><span>Masse horaire</span>${g.hours} h · ${g.sessions.length} séances</div><div><span>Effectif</span>${g.effectif || studs.length || '—'}</div>
  </div>
  <div class="bar"><i style="width:${pct(g)}%"></i></div><p class="small muted">${doneHours(g)} h réalisées sur ${g.hours} h (${pct(g)} %)</p>
  ${g.courseHub ? `<div class="actions"><a class="btn" href="${esc(g.courseHub)}" target="_blank" rel="noopener">Plan du cours (en ligne)</a></div>` : ''}
  <h2>Séances</h2>
  <div class="list">${g.sessions.map(s => { const [c, l] = sessStatus(s); const as = assessFor(g, s.n); return `
    <a class="row" href="#/group/${g.id}/s/${s.n}"><span class="n">S${s.n}</span>
      <span class="t"><b>${esc(s.title)}</b><span class="muted small">${s.doneDate ? 'Réalisée le ' + fmt(s.doneDate) : (s.plannedDate ? 'Prévue le ' + fmt(s.plannedDate) : '')}${as.length ? ' · ' + as.map(a => a.type).join(' + ') : ''}</span></span>
      <span class="pill ${c}">${l}</span></a>`; }).join('')}</div>
  <h2>Évaluations</h2>
  <div class="tbl"><table><tr><th>Évaluation</th><th>Porte sur</th><th>Date prévue</th><th>Date effective</th><th>Statut</th></tr>
  ${g.assessments.map(a => `<tr><td><b>${esc(a.type)}</b></td><td>${esc(a.covers || (a.type === 'Diagnostic' ? 'Avant S1' : ''))}</td><td>${fmt(a.plannedDate)}</td><td>${fmt(a.doneDate)}</td><td><span class="pill ${a.doneDate ? 'done' : ''}">${a.doneDate ? 'Réalisé' : 'À venir'}</span></td></tr>`).join('')}
  </table></div>
  <h2>Stagiaires</h2>
  ${studs.length ? `<div class="tbl"><table><tr><th>N°</th><th>Nom et prénom</th><th>Absences</th><th>CC1</th><th>CC2</th><th>Moy. CC</th><th>EFM /40</th></tr>
    ${studs.map((s, i) => { const k = m[s.id] || {}; const cc = [k.cc1, k.cc2].filter(v => v !== undefined && v !== null && v !== ''); return `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td>${absCount(s.id) || ''}</td><td>${k.cc1 ?? ''}</td><td>${k.cc2 ?? ''}</td><td>${cc.length ? (cc.reduce((a, b) => a + +b, 0) / cc.length).toFixed(2) : ''}</td><td>${k.efm ?? ''}</td></tr>`; }).join('')}
  </table></div>` : `<p class="muted small">La liste des stagiaires sera ajoutée dès que vous l'envoyez (photo ou fichier).</p>`}`;
}

function prepTable(s) {
  const p = s.prep; if (!p) return '<p class="muted small">Fiche de préparation à venir.</p>';
  const total = p.phases.reduce((a, ph) => a + ph.steps.reduce((b, st) => b + (st.minutes || 0), 0), 0);
  return `<div class="tbl"><table><tr><th style="width:20%">Phase</th><th>Contenu (mots clés, idées clés)</th><th style="width:26%">Stratégies et supports</th><th style="width:9%">Durée</th></tr>
  ${p.phases.map(ph => ph.steps.map((st, i) => `<tr>${i === 0 ? `<td rowspan="${ph.steps.length}"><b>${esc(ph.phase)}</b></td>` : ''}<td><b>${esc(st.label)}</b> · ${esc(st.content)}</td><td>${esc(st.strategy)}</td><td>${st.minutes} min</td></tr>`).join('')).join('')}
  <tr><td colspan="3" style="text-align:right"><b>Total</b></td><td><b>${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}</b></td></tr></table></div>`;
}

function vSession(g, s) {
  const [c, l] = sessStatus(s), as = assessFor(g, s.n), studs = g.students || [];
  const off = s.lessonFileId && offlineKeys.has(s.lessonFileId);
  return `
  <p class="small"><a href="#/group/${g.id}">← ${esc(g.code)}</a></p>
  <h1>Séance ${s.n} · ${esc(s.title)}</h1>
  <p><span class="pill ${c}">${l}</span> ${as.map(a => `<span class="pill warn">${a.type}</span>`).join(' ')}</p>
  <div class="card"><h3>Objectif opérationnel</h3>${esc(s.objective)}</div>
  <div class="actions">
    ${s.lessonFileId ? `<button class="primary" data-act="open" data-id="${esc(s.lessonFileId)}">Ouvrir la leçon ${off ? '(hors ligne ✓)' : ''}</button>` : ''}
    ${s.lessonUrl ? `<a class="btn ${s.lessonFileId ? '' : 'primary'}" href="${esc(s.lessonUrl)}" target="_blank" rel="noopener">Leçon en ligne</a>` : '<span class="muted small">Leçon pas encore construite.</span>'}
  </div>
  <h2>Réalisation</h2>
  ${s.doneDate ? `<div class="card">Réalisée le <b>${fmt(s.doneDate)}</b> · ${s.doneHours ?? s.hours} h · ${(s.absents || []).length} absent(s)${(s.absents || []).length ? ' : ' + s.absents.map(id => esc(student(g, id)?.name || id)).join(', ') : ''}
     ${s.contentDone ? `<p class="small">${esc(s.contentDone)}</p>` : ''}<div class="actions"><button data-act="undo">Annuler</button></div></div>`
    : `<div class="card"><form id="doneForm">
      <div class="kv" style="margin:0"><div><label style="margin-top:0">Date</label><input type="date" name="date" value="${s.plannedDate || today()}"></div><div><label style="margin-top:0">Durée (h)</label><input type="number" step="0.5" name="hours" value="${s.hours}"></div></div>
      ${studs.length ? `<label>Absents</label><div class="checks">${studs.map(st => `<label><input type="checkbox" name="abs" value="${esc(st.id)}">${esc(st.name)}</label>`).join('')}</div>` : ''}
      <label>Contenu réalisé (facultatif)</label><input name="content" placeholder="Identique au prévu">
      <div class="actions"><button class="primary" type="submit">Marquer comme réalisée</button></div></form>
      <p class="muted small">Ou envoyez simplement une ligne à Claude, il s'en charge.</p></div>`}
  <h2>Fiche de préparation</h2>
  <div class="kv"><div><span>Espace</span>${esc(s.prep?.espace || '')}</div><div><span>Durée</span>${s.hours} h</div><div><span>Supports</span>${esc(s.prep?.supports || '')}</div></div>
  ${prepTable(s)}`;
}

function vClasseur() {
  const t = DATA.trainer, G = DATA.groups;
  const cell = v => esc(v || '');
  const months = ['Sept.', 'Oct.', 'Nov.', 'Déc.', 'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin'];
  const y0 = parseInt(DATA.year, 10) || new Date().getFullYear();
  const monthEnd = i => iso(new Date(i < 4 ? y0 : y0 + 1, (i < 4 ? 9 + i : i - 4 + 1), 0));
  const cumul = (g, end) => g.sessions.reduce((a, s) => a + (s.doneDate && s.doneDate <= end ? (s.doneHours ?? s.hours) : 0), 0);
  const signer = `<div class="sign">Émargement du Directeur Pédagogique : ______________________</div>`;
  return `<div class="noprint actions"><button class="primary" onclick="window.print()">Imprimer / Enregistrer en PDF</button><span class="muted small" style="align-self:center">Toujours à jour avec les dernières données.</span></div>
  <div class="doc">
  <section class="page cover">
    <div class="small">ROYAUME DU MAROC · Office de la Formation Professionnelle et de la Promotion du Travail</div>
    <div class="title">CLASSEUR PÉDAGOGIQUE DU FORMATEUR</div>
    <div>Année de formation ${esc(DATA.year)}</div>
    <div class="kv" style="text-align:left;margin-top:28px">
      <div><span>Direction Régionale</span>${cell(t.directionRegionale) || '—'}</div><div><span>Établissement</span>${cell(t.etablissement) || '—'}</div>
      <div><span>Formateur</span>${cell(t.nom)}</div><div><span>Matricule</span>${cell(t.matricule) || '—'}</div>
      <div><span>Secteur / Spécialité</span>${cell(t.secteur)}</div><div><span>Filières encadrées</span>${esc([...new Set(G.map(g => g.filiereCode))].join(', '))}</div>
    </div>
  </section>

  <section class="page"><div class="part">Partie I</div><h2>Identification du formateur et de ses compétences</h2>
    <h3>1. Fiche d'identification</h3>
    <div class="tbl"><table>
      <tr><td><b>Nom et prénom</b></td><td>${cell(t.nom)}</td><td><b>Matricule</b></td><td>${cell(t.matricule)}</td></tr>
      <tr><td><b>Date de recrutement</b></td><td>${fmt(t.dateRecrutement)}</td><td><b>Grade / Échelon</b></td><td>${cell(t.grade)}</td></tr>
      <tr><td><b>Diplôme</b></td><td>${cell(t.diplome)}</td><td><b>Date d'obtention</b></td><td>${fmt(t.dateDiplome)}</td></tr>
      <tr><td><b>Spécialité d'origine</b></td><td>${cell(t.specialiteOrigine)}</td><td><b>Spécialité d'affectation</b></td><td>${cell(t.specialiteAffectation)}</td></tr>
      <tr><td><b>Date d'affectation</b></td><td>${fmt(t.dateAffectation)}</td><td><b>Bilan de compétences</b></td><td>${cell(t.bilan)}</td></tr>
    </table></div>
    <h3>2. Résultats du bilan de compétences</h3>
    <div class="tbl"><table><tr><th>Modules</th><th>Niveau (Maîtrise / Initié / Débutant / Non évalué)</th></tr>
      ${(DATA.competences.length ? DATA.competences : [{ module: '—', niveau: '' }]).map(c => `<tr><td>${cell(c.module)}</td><td>${cell(c.niveau)}</td></tr>`).join('')}</table></div>
    <h3>3. Perfectionnement des deux dernières années</h3>
    <div class="tbl"><table><tr><th>Date</th><th>Lieu</th><th>Thème</th><th>Modules concernés</th><th>Filières</th></tr>
      ${(DATA.perfectionnement.length ? DATA.perfectionnement : [{}]).map(p => `<tr><td>${fmt(p.date)}</td><td>${cell(p.lieu)}</td><td>${cell(p.theme)}</td><td>${cell(p.modules)}</td><td>${cell(p.filieres)}</td></tr>`).join('')}</table></div>
    <h3>4. Formation pendant l'année en cours</h3>
    <div class="tbl"><table><tr><th>Thème</th><th>Lieu</th><th>Du</th><th>Au</th><th>Durée (j)</th><th>Récupérations prévues</th></tr>
      ${(DATA.formationsAnnee.length ? DATA.formationsAnnee : [{}]).map(p => `<tr><td>${cell(p.theme)}</td><td>${cell(p.lieu)}</td><td>${fmt(p.du)}</td><td>${fmt(p.au)}</td><td>${cell(p.jours)}</td><td>${cell(p.recup)}</td></tr>`).join('')}</table></div>
    <h3>5. Autres activités</h3>
    <div class="tbl"><table><tr><th>Activité</th><th>Lieu</th><th>Date et horaire</th><th>Durée</th><th>Observations</th></tr>
      ${(DATA.activites.length ? DATA.activites : [{}]).map(p => `<tr><td>${cell(p.activite)}</td><td>${cell(p.lieu)}</td><td>${cell(p.date)}</td><td>${cell(p.duree)}</td><td>${cell(p.obs)}</td></tr>`).join('')}</table></div>
  </section>

  <section class="page"><div class="part">Partie II</div><h2>Planification de la formation</h2>
    <h3>1. Modules pris en charge</h3>
    <div class="tbl"><table><tr><th>N°</th><th>Module</th><th>Filière</th><th>Groupe</th><th>Masse horaire</th><th>Début</th><th>Fin</th></tr>
      ${G.map((g, i) => `<tr><td>${i + 1}</td><td>${cell(g.module)}${g.moduleCode ? ' (' + cell(g.moduleCode) + ')' : ''}</td><td>${cell(g.filiere)}</td><td>${cell(g.code)}</td><td>${g.hours} h</td><td>${fmt(g.startDate || g.sessions[0]?.plannedDate)}</td><td>${fmt(g.endDate || g.sessions.at(-1)?.plannedDate)}</td></tr>`).join('')}
      <tr><td colspan="4" style="text-align:right"><b>Total annuel</b></td><td><b>${G.reduce((a, g) => a + g.hours, 0)} h</b></td><td colspan="2"></td></tr></table></div>${signer}
    <h3>2. Sources documentaires</h3>
    <div class="tbl"><table><tr><th>Module / Filière</th><th>DRIF</th><th>Livres URD</th><th>Sites Internet</th><th>Documents personnels</th></tr>
      ${G.map(g => `<tr><td>${cell(g.module)} · ${cell(g.code)}</td><td>${cell(g.sources?.drif)}</td><td>${cell(g.sources?.urd)}</td><td>${cell(g.sources?.internet)}</td><td>${cell(g.sources?.personnels)}</td></tr>`).join('')}</table></div>
    <h3>3. Emplois du temps et chronogrammes</h3>
    <p class="small muted">Emplois du temps émargés par le Directeur pédagogique (initial puis modifiés, sans recouvrir le précédent) et chronogrammes des filières : à joindre en annexe papier.</p>
  </section>

  <section class="page"><div class="part">Partie III</div><h2>Réalisation et suivi de la formation</h2>
    ${G.map((g, i) => { let cum = 0; return `
    <h3>Fiche Module N° ${i + 1} · ${cell(g.code)}</h3>
    <div class="kv"><div><span>Filière</span>${cell(g.filiere)}</div><div><span>Module</span>${cell(g.module)}</div><div><span>Masse horaire</span>${g.hours} h · ${g.sessions.length} séances</div><div><span>Année / Effectif</span>${cell(g.annee)} · ${g.effectif || (g.students || []).length || '—'}</div></div>
    <p class="small"><b>Objectif du module :</b> ${cell(g.objectif)}</p>
    <div class="tbl"><table><tr><th>N°</th><th>Date prévue</th><th>Objectif opérationnel de la séance</th><th>Durée</th><th>Date réalisée</th><th>Contenu réalisé</th><th>Réal.</th><th>Cumul</th><th>Absents</th></tr>
      ${g.sessions.map(s => { const h = s.doneDate ? (s.doneHours ?? s.hours) : 0; cum += h; return `<tr><td>${s.n}</td><td>${fmt(s.plannedDate)}</td><td>${cell(s.objective)}${assessFor(g, s.n).length ? ' <b>[' + assessFor(g, s.n).map(a => a.type).join(' + ') + ']</b>' : ''}</td><td>${s.hours} h</td><td>${s.doneDate ? fmt(s.doneDate) : ''}</td><td>${s.doneDate ? cell(s.contentDone || 'Conforme au prévu') : ''}</td><td>${s.doneDate ? h + ' h' : ''}</td><td>${s.doneDate ? cum + ' h' : ''}</td><td>${s.doneDate ? (s.absents || []).length : ''}</td></tr>`; }).join('')}
    </table></div>${signer}`; }).join('')}
    <h3>Synthèse mensuelle de l'avancement (heures cumulées)</h3>
    <div class="tbl"><table><tr><th>Module · Groupe</th><th>Masse</th>${months.map(m => `<th>${m}</th>`).join('')}</tr>
      ${G.map(g => `<tr><td>${cell(g.code)}</td><td>${g.hours}</td>${months.map((_, i) => { const v = cumul(g, monthEnd(i)); return `<td>${v || ''}</td>`; }).join('')}</tr>`).join('')}</table></div>
    <div class="sign">Visa du Directeur Pédagogique : ______________________</div>
  </section>

  <section class="page"><div class="part">Partie IV</div><h2>Planification et suivi des évaluations</h2>
    <h3>1. Contrôles continus</h3>
    <div class="tbl"><table><tr><th>Module · Groupe</th><th>CC1 prévue</th><th>CC1 effective</th><th>CC2 prévue</th><th>CC2 effective</th></tr>
      ${G.map(g => { const a = t => g.assessments.find(x => x.type === t) || {}; return `<tr><td>${cell(g.code)}</td><td>${fmt(a('CC1').plannedDate)}</td><td>${fmt(a('CC1').doneDate)}</td><td>${fmt(a('CC2').plannedDate)}</td><td>${fmt(a('CC2').doneDate)}</td></tr>`; }).join('')}</table></div>
    <h3>2. Examens de fin de module</h3>
    <div class="tbl"><table><tr><th>Module · Groupe</th><th>Remise proposition (J-20)</th><th>EFM prévu</th><th>EFM effectif</th><th>Restitution notes (J+10)</th><th>Émargement DP</th></tr>
      ${G.map(g => { const e = g.assessments.find(x => x.type === 'EFM') || {}; return `<tr><td>${cell(g.code)}</td><td>${e.proposalSent ? fmt(e.proposalSent) : (e.plannedDate ? 'avant ' + fmt(addDays(e.plannedDate, -20)) : '')}</td><td>${fmt(e.plannedDate)}</td><td>${fmt(e.doneDate)}</td><td>${e.gradesReturned ? fmt(e.gradesReturned) : (e.doneDate ? 'avant ' + fmt(addDays(e.doneDate, 10)) : '')}</td><td></td></tr>`; }).join('')}</table></div>
    <h3>3. Relevés de notes</h3>
    ${G.map(g => { const m = g.marks || {}; const st = g.students || []; return `<p class="small"><b>${cell(g.code)}</b> · ${cell(g.module)} · ${g.hours} h</p>
      <div class="tbl"><table><tr><th>N°</th><th>Nom et prénom</th><th>CC1</th><th>CC2</th><th>Moy. CC</th><th>EFM /40</th></tr>
      ${st.length ? st.map((s, i) => { const k = m[s.id] || {}; const cc = [k.cc1, k.cc2].filter(v => v !== undefined && v !== null && v !== ''); return `<tr><td>${i + 1}</td><td>${cell(s.name)}</td><td>${k.cc1 ?? ''}</td><td>${k.cc2 ?? ''}</td><td>${cc.length ? (cc.reduce((a, b) => a + +b, 0) / cc.length).toFixed(2) : ''}</td><td>${k.efm ?? ''}</td></tr>`; }).join('') : '<tr><td colspan="6" class="muted">Liste des stagiaires à importer</td></tr>'}</table></div>`; }).join('')}
  </section>

  <section class="page"><div class="part">Annexe</div><h2>Fiches de préparation de séance</h2>
    ${G.map(g => g.sessions.map(s => `
      <h3>${cell(g.code)} · Séance ${s.n} · ${cell(s.title)}</h3>
      <div class="kv"><div><span>Filière / Groupe</span>${cell(g.filiereCode)} · ${cell(g.code)}</div><div><span>Module</span>${cell(g.module)}</div><div><span>Date</span>${fmt(s.doneDate || s.plannedDate)}</div><div><span>Durée</span>${s.hours} h</div><div><span>Espace</span>${cell(s.prep?.espace)}</div><div><span>Équipements</span>${cell(s.prep?.supports)}</div></div>
      <p class="small"><b>Objectif opérationnel :</b> ${cell(s.objective)}</p>
      ${prepTable(s)}`).join('')).join('')}
  </section>
  </div>`;
}

function vSettings() {
  const api = ls.get(LS.api) || '', p = ls.get(LS.pending, []), last = ls.get(LS.lastSync);
  return `<h1>Réglages</h1>
  <div class="card"><h3>Synchronisation avec Google Drive</h3>
    <p class="small muted">${api ? 'Connecté à votre script Drive.' : 'Mode démo : données d\'exemple. Ouvrez votre lien de configuration pour connecter Drive.'}</p>
    <label>Adresse du script (Apps Script)</label><input id="apiIn" value="${esc(api)}" placeholder="https://script.google.com/macros/s/…/exec">
    <label>Clé privée</label><input id="keyIn" type="password" value="${esc(ls.get(LS.key) || '')}">
    <div class="actions"><button class="primary" data-act="save">Enregistrer</button><button data-act="sync">Synchroniser maintenant</button></div>
    <p class="small muted">Dernière synchro : ${last ? new Date(last).toLocaleString('fr-FR') : '—'} · Changements en attente : ${p.length}</p>
  </div>
  <div class="card" style="margin-top:14px"><h3>Leçons hors ligne</h3>
    <p class="small muted">${offlineKeys.size} leçon(s) enregistrée(s) sur cet appareil.</p>
    <div class="actions"><button data-act="dlall">Télécharger toutes les leçons</button></div></div>
  <div class="card" style="margin-top:14px"><h3>Installer l'application</h3>
    <p class="small">PC (Chrome ou Edge) : icône « Installer » dans la barre d'adresse. Android (Chrome) : menu ⋮ → « Installer l'application » ou « Ajouter à l'écran d'accueil ».</p>
    <p class="small muted">Version ${APP_VERSION}</p></div>`;
}

/* ---------- router ---------- */
function render() {
  const h = location.hash || '#/', app = $('#app');
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', (h.startsWith('#/' + a.dataset.nav)) || (a.dataset.nav === 'home' && (h === '#/' || h.startsWith('#/group')))));
  let m;
  if ((m = h.match(/^#\/group\/([^/]+)\/s\/(\d+)/))) { const g = groupById(m[1]); const s = g?.sessions.find(x => x.n === +m[2]); app.innerHTML = s ? vSession(g, s) : vHome(); }
  else if ((m = h.match(/^#\/group\/([^/]+)/))) { const g = groupById(m[1]); app.innerHTML = g ? vGroup(g) : vHome(); }
  else if (h.startsWith('#/classeur')) app.innerHTML = vClasseur();
  else if (h.startsWith('#/settings')) app.innerHTML = vSettings();
  else app.innerHTML = vHome();
  syncLabel();
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, m = location.hash.match(/^#\/group\/([^/]+)\/s\/(\d+)/);
  try {
    if (act === 'save') { ls.set(LS.api, $('#apiIn').value.trim()); ls.set(LS.key, $('#keyIn').value.trim()); toast('Enregistré'); sync(true); }
    else if (act === 'sync') sync(true);
    else if (act === 'dlall') { toast('Téléchargement des leçons…'); await downloadAll(); }
    else if (act === 'open') { const g = groupById(m[1]); const s = g.sessions.find(x => x.n === +m[2]); await openLesson(b.dataset.id, `${g.code} · S${s.n} · ${s.title}`); }
    else if (act === 'undo' && m) queue({ type: 'sessionUndo', group: m[1], n: +m[2] });
  } catch (err) { toast(err.message); }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'doneForm') return; e.preventDefault();
  const m = location.hash.match(/^#\/group\/([^/]+)\/s\/(\d+)/), f = new FormData(e.target);
  queue({ type: 'sessionDone', group: m[1], n: +m[2], date: f.get('date'), hours: +f.get('hours'), absents: f.getAll('abs'), content: f.get('content') || '' });
  toast('Séance enregistrée');
});
let toastT; function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 3200); }
$('#syncBtn').onclick = () => sync(true);
window.addEventListener('hashchange', render);
window.addEventListener('online', () => sync());
window.addEventListener('offline', syncLabel);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });

/* ---------- boot ---------- */
(async function boot() {
  // one-tap setup link: #/setup?api=...&key=...
  const sm = location.hash.match(/^#\/setup\?(.*)$/);
  if (sm) { const q = new URLSearchParams(sm[1]); if (q.get('api')) ls.set(LS.api, q.get('api')); if (q.get('key')) ls.set(LS.key, q.get('key')); ls.del(LS.data); history.replaceState(null, '', location.pathname + '#/'); }
  DATA = ls.get(LS.data);
  if (!DATA) { try { DATA = await (await fetch('demo-data.json')).json(); } catch { DATA = { year: '', trainer: {}, groups: [], competences: [], perfectionnement: [], formationsAnnee: [], activites: [] }; } }
  await refreshOfflineKeys();
  render(); sync();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
})();
