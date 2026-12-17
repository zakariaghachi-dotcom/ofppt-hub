/* the trainer's own signature (private image from Drive › assets) on every signed French page */
function trainerSign() { const t = DATA.trainer || {}; return `<div class="trainer">Le formateur : <b>${esc(t.nom || '')}</b>${(ASSET.signature || ls.get('hub.sig')) ? `<img src="${ASSET.signature || ls.get('hub.sig')}" alt="Signature">` : '<br><br>______________________'}</div>`; }
/* French documents for the DP: fiche de préparation table + classeur pédagogique */
function prepTable(s) {
  const p = s.prep; if (!p) return '<p class="muted">Fiche de préparation à venir.</p>';
  const total = p.phases.reduce((a, ph) => a + ph.steps.reduce((b, st) => b + (st.minutes || 0), 0), 0);
  return `<div class="tbl"><table><tr><th style="width:20%">Phase</th><th>Contenu (mots clés, idées clés)</th><th style="width:26%">Stratégies et supports</th><th style="width:9%">Durée</th></tr>
  ${p.phases.map(ph => ph.steps.map((st, i) => `<tr>${i === 0 ? `<td rowspan="${ph.steps.length}"><b>${esc(ph.phase)}</b></td>` : ''}<td><b>${esc(st.label)}</b> · ${esc(st.content)}</td><td>${esc(st.strategy)}</td><td>${st.minutes} min</td></tr>`).join('')).join('')}
  <tr><td colspan="3" style="text-align:right"><b>Total</b></td><td><b>${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}</b></td></tr></table></div>`;
}


/* ---------- classeur (French, for the DP) ---------- */
function vClasseur() {
  const t = DATA.trainer, G = DATA.groups, cell = v => esc(v || '');
  const months = ['Sept.', 'Oct.', 'Nov.', 'Déc.', 'Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin'];
  const y0 = parseInt(DATA.year, 10) || new Date().getFullYear();
  const monthEnd = i => iso(new Date(i < 4 ? y0 : y0 + 1, (i < 4 ? 9 + i : i - 4 + 1), 0));
  const cumul = (g, end) => g.sessions.reduce((a, s) => a + (s.doneDate && s.doneDate <= end ? (s.doneHours ?? s.hours) : 0), 0);
  const signer = `<div class="fsign"><div class="sign">Émargement du Directeur Pédagogique : ______________________</div>${trainerSign()}</div>`;
  const obj = s => cell(s.objectifFr || s.objective);
  const jour = { Monday: 'Lundi', Tuesday: 'Mardi', Wednesday: 'Mercredi', Thursday: 'Jeudi', Friday: 'Vendredi', Saturday: 'Samedi' };
  return `<div class="noprint">${back('#/', 'Home')}${head('French document for the DP · always up to date', 'Classeur')}<div class="actions">${NATIVE ? `<a class="btn primary" href="#/docs">${ic('file')} Classeur PDF (Documents)</a>` : `<button class="primary" onclick="window.print()">${ic('printer')} Print / save as PDF</button>`}</div></div>
  <div class="doc">
  <section class="page cover">
    <div class="small">ROYAUME DU MAROC · Office de la Formation Professionnelle et de la Promotion du Travail</div>
    <div class="title">CLASSEUR PÉDAGOGIQUE DU FORMATEUR</div><div>Année de formation ${esc(DATA.year)}</div>
    <div class="kv"><div><span>Direction Régionale</span>${cell(t.directionRegionale) || '—'}</div><div><span>Établissement</span>${cell(t.etablissement) || '—'}</div>
      <div><span>Formateur</span>${cell(t.nom)}</div><div><span>Matricule</span>${cell(t.matricule) || '—'}</div>
      <div><span>Secteur / Spécialité</span>${cell(t.secteur)}</div><div><span>Filières encadrées</span>${esc([...new Set(G.map(g => g.filiereCode))].join(', '))}</div></div>
  </section>
  <section class="page"><div class="part">Partie I</div><h2>Identification du formateur et de ses compétences</h2>
    <h3>1. Fiche d'identification</h3>
    <div class="tbl"><table>
      <tr><td><b>Nom et prénom</b></td><td>${cell(t.nom)}</td><td><b>Matricule</b></td><td>${cell(t.matricule)}</td></tr>
      <tr><td><b>Date de recrutement</b></td><td>${fmtFr(t.dateRecrutement)}</td><td><b>Grade / Échelon</b></td><td>${cell(t.grade)}</td></tr>
      <tr><td><b>Diplôme</b></td><td>${cell(t.diplome)}</td><td><b>Date d'obtention</b></td><td>${fmtFr(t.dateDiplome)}</td></tr>
      <tr><td><b>Spécialité d'origine</b></td><td>${cell(t.specialiteOrigine)}</td><td><b>Spécialité d'affectation</b></td><td>${cell(t.specialiteAffectation)}</td></tr>
      <tr><td><b>Date d'affectation</b></td><td>${fmtFr(t.dateAffectation)}</td><td><b>Bilan de compétences</b></td><td>${cell(t.bilan)}</td></tr></table></div>
    <h3>2. Résultats du bilan de compétences</h3>
    <div class="tbl"><table><tr><th>Modules</th><th>Niveau (Maîtrise / Initié / Débutant / Non évalué)</th></tr>${(DATA.competences.length ? DATA.competences : [{}]).map(c => `<tr><td>${cell(c.module)}</td><td>${cell(c.niveau)}</td></tr>`).join('')}</table></div>
    <h3>3. Perfectionnement des deux dernières années</h3>
    <div class="tbl"><table><tr><th>Date</th><th>Lieu</th><th>Thème</th><th>Modules concernés</th><th>Filières</th></tr>${(DATA.perfectionnement.length ? DATA.perfectionnement : [{}]).map(p => `<tr><td>${fmtFr(p.date)}</td><td>${cell(p.lieu)}</td><td>${cell(p.theme)}</td><td>${cell(p.modules)}</td><td>${cell(p.filieres)}</td></tr>`).join('')}</table></div>
    <h3>4. Formation pendant l'année en cours</h3>
    <div class="tbl"><table><tr><th>Thème</th><th>Lieu</th><th>Du</th><th>Au</th><th>Durée (j)</th><th>Récupérations prévues</th></tr>${(DATA.formationsAnnee.length ? DATA.formationsAnnee : [{}]).map(p => `<tr><td>${cell(p.theme)}</td><td>${cell(p.lieu)}</td><td>${fmtFr(p.du)}</td><td>${fmtFr(p.au)}</td><td>${cell(p.jours)}</td><td>${cell(p.recup)}</td></tr>`).join('')}</table></div>
    <h3>5. Autres activités</h3>
    <div class="tbl"><table><tr><th>Activité</th><th>Lieu</th><th>Date et horaire</th><th>Durée</th><th>Observations</th></tr>${(DATA.activites.length ? DATA.activites : [{}]).map(p => `<tr><td>${cell(p.activite)}</td><td>${cell(p.lieu)}</td><td>${cell(p.date)}</td><td>${cell(p.duree)}</td><td>${cell(p.obs)}</td></tr>`).join('')}</table></div>
  </section>
  <section class="page"><div class="part">Partie II</div><h2>Planification de la formation</h2>
    <h3>1. Modules pris en charge</h3>
    <div class="tbl"><table><tr><th>N°</th><th>Module</th><th>Filière</th><th>Groupe</th><th>Masse horaire</th><th>Début</th><th>Fin</th></tr>
      ${G.map((g, i) => `<tr><td>${i + 1}</td><td>${cell(g.module)}${g.moduleCode ? ' (' + cell(g.moduleCode) + ')' : ''}</td><td>${cell(g.filiere)}</td><td>${cell(g.code)}</td><td>${g.hours} h</td><td>${fmtFr(g.startDate)}</td><td>${fmtFr(g.endDate)}</td></tr>`).join('')}
      <tr><td colspan="4" style="text-align:right"><b>Total annuel</b></td><td><b>${G.reduce((a, g) => a + g.hours, 0)} h</b></td><td colspan="2"></td></tr></table></div>${signer}
    <h3>2. Sources documentaires</h3>
    <div class="tbl"><table><tr><th>Module / Groupe</th><th>DRIF</th><th>Livres URD</th><th>Sites Internet</th><th>Documents personnels</th></tr>${G.map(g => `<tr><td>${cell(g.module)} · ${cell(g.code)}</td><td>${cell(g.sources?.drif)}</td><td>${cell(g.sources?.urd)}</td><td>${cell(g.sources?.internet)}</td><td>${cell(g.sources?.personnels)}</td></tr>`).join('')}</table></div>
    <h3>3. Emploi du temps</h3>
    <div class="tbl"><table><tr><th>Groupe</th><th>Jour</th><th>Horaire</th><th>Salle</th></tr>${G.map(g => `<tr><td>${cell(g.code)}</td><td>${jour[g.day] || ''}</td><td>${cell(g.time)}</td><td>${cell(g.room)}</td></tr>`).join('')}</table></div>
    <p class="small muted">Emplois du temps émargés par le Directeur pédagogique et chronogrammes des filières : joints en annexe papier.</p>
  </section>
  <section class="page"><div class="part">Partie III</div><h2>Réalisation et suivi de la formation</h2>
    ${G.map((g, i) => { let cum = 0; return `
    <h3>Fiche Module N° ${i + 1} · ${cell(g.code)}</h3>
    <div class="kv"><div><span>Filière</span>${cell(g.filiere)}</div><div><span>Module</span>${cell(g.module)}</div><div><span>Masse horaire</span>${g.hours} h · ${g.sessions.length} séances</div><div><span>Année / Effectif</span>${cell(g.annee)} · ${roster(g).length || g.effectif || '—'}</div></div>
    <p class="small"><b>Objectif du module :</b> ${cell(g.objectif)}</p>
    <div class="tbl"><table><tr><th>N°</th><th>Date prévue</th><th>Objectif opérationnel de la séance</th><th>Durée</th><th>Date réalisée</th><th>Contenu réalisé</th><th>Réal.</th><th>Cumul</th><th>Absents</th></tr>
      ${g.sessions.map(s => { const h = s.doneDate ? (s.doneHours ?? s.hours) : 0; cum += h; return `<tr><td>${s.n}</td><td>${fmtFr(s.plannedDate)}</td><td>${obj(s)}${isTeams(s) ? ' <i>(à distance – Teams)</i>' : ''}${assessFor(g, s.n).length ? ' <b>[' + assessFor(g, s.n).map(a => a.type).join(' + ') + ']</b>' : ''}</td><td>${s.hours} h</td><td>${s.doneDate ? fmtFr(s.doneDate) : ''}</td><td>${s.doneDate ? cell(s.contentDone || 'Conforme au prévu') : ''}</td><td>${s.doneDate ? h + ' h' : ''}</td><td>${s.doneDate ? cum + ' h' : ''}</td><td>${s.doneDate ? (s.absents || []).length : ''}</td></tr>`; }).join('')}
    </table></div>${signer}`; }).join('')}
    <h3>Synthèse mensuelle de l'avancement (heures cumulées)</h3>
    <div class="tbl"><table><tr><th>Groupe</th><th>Masse</th>${months.map(m => `<th>${m}</th>`).join('')}</tr>${G.map(g => `<tr><td>${cell(g.code)}</td><td>${g.hours}</td>${months.map((_, i) => `<td>${cumul(g, monthEnd(i)) || ''}</td>`).join('')}</tr>`).join('')}</table></div>
    <div class="fsign"><div class="sign">Visa du Directeur Pédagogique : ______________________</div>${trainerSign()}</div>
  </section>
  <section class="page"><div class="part">Partie IV</div><h2>Planification et suivi des évaluations</h2>
    <h3>1. Contrôles continus</h3>
    <div class="tbl"><table><tr><th>Groupe</th><th>CC1 prévu</th><th>CC1 effectif</th><th>CC2 prévu</th><th>CC2 effectif</th></tr>${G.map(g => { const a = t => g.assessments.find(x => x.type === t) || {}; return `<tr><td>${cell(g.code)}</td><td>${fmtFr(a('CC1').plannedDate)}${a('CC1').format === 'Oral' ? ' (oral)' : ''}</td><td>${fmtFr(a('CC1').doneDate)}</td><td>${fmtFr(a('CC2').plannedDate)}</td><td>${fmtFr(a('CC2').doneDate)}</td></tr>`; }).join('')}</table></div>
    <h3>2. Examens de fin de module</h3>
    <div class="tbl"><table><tr><th>Groupe</th><th>Remise proposition (J-20)</th><th>EFM prévu</th><th>EFM effectif</th><th>Restitution notes (J+10)</th><th>Émargement DP</th></tr>${G.map(g => { const e = g.assessments.find(x => x.type === 'EFM') || {}; return `<tr><td>${cell(g.code)}</td><td>${e.proposalSent ? fmtFr(e.proposalSent) : (e.plannedDate ? 'avant le ' + fmtFr(addDays(e.plannedDate, -20)) : '')}</td><td>${fmtFr(e.plannedDate)}</td><td>${fmtFr(e.doneDate)}</td><td>${e.gradesReturned ? fmtFr(e.gradesReturned) : (e.doneDate ? 'avant le ' + fmtFr(addDays(e.doneDate, 10)) : '')}</td><td></td></tr>`; }).join('')}</table></div>
    <h3>3. Relevés de notes</h3>
    ${G.map(g => { const m = g.marks || {}, st = roster(g); return `<p class="small"><b>${cell(g.code)}</b> · ${cell(g.module)} · ${g.hours} h</p>
      <div class="tbl"><table><tr><th>N°</th><th>CEF</th><th>Nom et prénom</th><th>CC1</th><th>CC2</th><th>Moy. CC</th><th>EFM /40</th></tr>
      ${st.length ? st.map((s, i) => { const k = m[s.id] || {}; const cc = [k.cc1, k.cc2].filter(v => v !== undefined && v !== null && v !== ''); return `<tr><td>${i + 1}</td><td>${cell(s.cef)}</td><td>${cell(s.name)}</td><td>${k.cc1 ?? ''}</td><td>${k.cc2 ?? ''}</td><td>${cc.length ? (cc.reduce((a, b) => a + +b, 0) / cc.length).toFixed(2) : ''}</td><td>${k.efm ?? ''}</td></tr>`; }).join('') : '<tr><td colspan="7">Liste des stagiaires à importer</td></tr>'}</table></div>`; }).join('')}
  </section>
  <section class="page"><div class="part">Annexe</div><h2>Fiches de préparation de séance</h2>
    ${G.map(g => g.sessions.map(s => `<div class="fiche"><h3>${cell(g.code)} · Séance ${s.n}</h3>
      <div class="kv"><div><span>Filière / Groupe</span>${cell(g.filiereCode)} · ${cell(g.code)}</div><div><span>Module</span>${cell(g.module)}</div><div><span>Date</span>${fmtFr(s.doneDate || s.plannedDate)}</div><div><span>Durée</span>${s.hours} h</div><div><span>Espace</span>${cell(s.prep?.espace)}</div><div><span>Équipements</span>${cell(s.prep?.supports)}</div></div>
      <p class="small"><b>Objectif opérationnel :</b> ${obj(s)}</p>${prepTable(s)}</div>`).join('')).join('')}
  </section></div>`;
}

