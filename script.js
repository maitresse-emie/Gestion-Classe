// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 1/4)
// ==========================================

const STORAGE_KEYS = {
    BASE: 'cu_baseDonnees_v3',
    ELEVES: 'cu_eleves_v3',
    PROG: 'cu_programmations_v3',
    PROG_PERIODES: 'cu_progPeriodes_v3',
    CONFIG_QUOTIDIEN: 'cu_configQuotidien_v3',
    CONFIG_IMPRESSION: 'cu_configImpression_v3',
    IMAGES_TYPES: 'cu_imagesParType_v3',
    THEME: 'cu_themeVisuel_v3',
    SNAPSHOTS: 'cu_snapshotsAuto_v3',
    ARCHIVES: 'cu_archivesEleves_v3'
};

const PERIODES_LISTE = ['P1', 'P2', 'P3', 'P4', 'P5'];
const JOURS_SEMAINE_PROF = ['Lundi', 'Mardi', 'Jeudi', 'Vendredi'];
const GROUPES_CLASSE = ['CP', 'CE1', 'CE2', 'CM1-CM2'];

let baseDonnees = [];
let eleves = [];
let archivesEleves = [];
let programmations = {};
let progPeriodesData = null;
let configQuotidien = null;
let configImpression = { taillePolice: 11, printLeconsOnly: false };
let imagesParType = {};
let idEleveCourant = '';
let idEditionBase = null;
let filtreNiveauBase = 'Tous';
let filtreMatiereBase = 'Toutes';
let filtreSequenceBase = 'Toutes';
let filtreTypeBase = 'Tous';
let afficherArchivesDash = false;
let tagsSeqSimpleTemp = [];
let tagsCompSimpleTemp = [];

const TYPES_DEFAUT = {
    'Leçon': '👩‍🏫',
    'Atelier': '🧩',
    'Jeu': '🎲',
    'Anton': '📱',
    'Fichier': '📘',
    'Cahier': '📓',
    'Évaluation': '🎯',
    'Autonomie': '⭐'
};

function escHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function escJS(str) {
    return String(str ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '');
}

function showToast(msg, type = 'info') {
    const cont = document.getElementById('toast-container');
    if (!cont) return;
    const div = document.createElement('div');
    div.className = 'toast ' + (type === 'success' ? 'success' : (type === 'error' ? 'error' : ''));
    div.textContent = msg;
    cont.appendChild(div);
    setTimeout(() => {
        div.style.opacity = '0';
        div.style.transition = 'opacity 0.25s';
        setTimeout(() => div.remove(), 260);
    }, 3200);
}

function fermerModal(idModal) {
    const m = document.getElementById(idModal);
    if (m) m.style.display = 'none';
}

function chargerJSONLocal(cle, defaut) {
    try {
        const raw = localStorage.getItem(cle);
        if (!raw) return defaut;
        const parsed = JSON.parse(raw);
        return parsed ?? defaut;
    } catch (e) {
        return defaut;
    }
}

function sauvegarderJSONLocal(cle, valeur) {
    try {
        localStorage.setItem(cle, JSON.stringify(valeur));
    } catch (e) {
        showToast('⚠️ Espace de stockage navigateur saturé.', 'error');
    }
}

function creerProgPeriodesDefaut() {
    const periodes = {};
    PERIODES_LISTE.forEach((p, idx) => {
        const sems = [];
        for (let s = 0; s < 7; s++) {
            sems.push({ numero: s + 1, dateDebut: '' });
        }
        periodes[p] = { nom: p, semaines: sems, ordre: idx + 1 };
    });
    return {
        periodeActiveDash: 'P1',
        semaineIndexDash: 0,
        datesBloquees: [],
        periodes
    };
}

function assurerStructureProgPeriodes() {
    if (!progPeriodesData || typeof progPeriodesData !== 'object') {
        progPeriodesData = creerProgPeriodesDefaut();
    }
    if (!progPeriodesData.periodes || typeof progPeriodesData.periodes !== 'object') {
        progPeriodesData.periodes = creerProgPeriodesDefaut().periodes;
    }
    PERIODES_LISTE.forEach(p => {
        if (!progPeriodesData.periodes[p]) {
            progPeriodesData.periodes[p] = { nom: p, semaines: [{ numero: 1, dateDebut: '' }] };
        }
        if (!Array.isArray(progPeriodesData.periodes[p].semaines) || progPeriodesData.periodes[p].semaines.length === 0) {
            progPeriodesData.periodes[p].semaines = [{ numero: 1, dateDebut: '' }];
        }
    });
    if (!Array.isArray(progPeriodesData.datesBloquees)) {
        progPeriodesData.datesBloquees = [];
    }
    if (!progPeriodesData.periodeActiveDash) progPeriodesData.periodeActiveDash = 'P1';
    if (progPeriodesData.semaineIndexDash === undefined) progPeriodesData.semaineIndexDash = 0;
}

function creerConfigQuotidienDefaut() {
    const quotasParGroupe = {};
    const ordreLeconsParGroupe = {};
    GROUPES_CLASSE.forEach(g => {
        quotasParGroupe[g] = {
            autonomie1: 2,
            autonomie2: 1,
            planNiv1: 2,
            planNiv2: 3,
            planNiv3: 4,
            inclureRevision: true
        };
        ordreLeconsParGroupe[g] = [];
    });
    return {
        jourActif: 'Lundi',
        groupeActif: 'CM1-CM2',
        plans: {},
        quotasParGroupe,
        ordreLeconsParGroupe,
        exercicesDejaPlaces: {},
        revisionsCfg: {
            minSemaines: 1,
            maxSemaines: 10,
            jusquaFinAnnee: true,
            alternerMathsFrancais: true,
            maxRepropositionsAutonomie: 4
        },
        limitesPlanApresRecre: {
            mode: 'periode',
            parPeriode: { P1: 3, P2: 3, P3: 3, P4: 3, P5: 3 },
            parSemaine: {}
        },
        etatsLecons: {},
        leconsValidees: {},
        fragmentsLecons: {},
        tempsJour: [
            { id: 't1', titre: '1. Accueil / Leçon 1', horaire: '08h45 - 09h15' },
            { id: 't2', titre: '2. Autonomie 1 (Jeux / Anton / Ateliers)', horaire: '09h15 - 09h45' },
            { id: 't3', titre: '3. Leçon 2 / Atelier dirigé', horaire: '09h45 - 10h15' },
            { id: 't4', titre: '4. Plan de travail (après la récréation)', horaire: '10h35 - 11h30' },
            { id: 't5', titre: '5. Révisions espacées / Reprise', horaire: '13h45 - 14h30' }
        ]
    };
}

function assurerStructureConfigQuotidien() {
    const def = creerConfigQuotidienDefaut();
    if (!configQuotidien || typeof configQuotidien !== 'object') {
        configQuotidien = def;
    }
    if (!configQuotidien.jourActif) configQuotidien.jourActif = 'Lundi';
    if (!configQuotidien.groupeActif) configQuotidien.groupeActif = 'CM1-CM2';
    if (!configQuotidien.plans || typeof configQuotidien.plans !== 'object') configQuotidien.plans = {};
    if (!configQuotidien.quotasParGroupe || typeof configQuotidien.quotasParGroupe !== 'object') {
        configQuotidien.quotasParGroupe = def.quotasParGroupe;
    }
    if (!configQuotidien.ordreLeconsParGroupe || typeof configQuotidien.ordreLeconsParGroupe !== 'object') {
        configQuotidien.ordreLeconsParGroupe = def.ordreLeconsParGroupe;
    }
    GROUPES_CLASSE.forEach(g => {
        if (!configQuotidien.quotasParGroupe[g]) {
            configQuotidien.quotasParGroupe[g] = { ...def.quotasParGroupe[g] };
        }
        if (!Array.isArray(configQuotidien.ordreLeconsParGroupe[g])) {
            configQuotidien.ordreLeconsParGroupe[g] = [];
        }
    });
    if (!configQuotidien.exercicesDejaPlaces || typeof configQuotidien.exercicesDejaPlaces !== 'object') {
        configQuotidien.exercicesDejaPlaces = {};
    }
    if (!configQuotidien.revisionsCfg || typeof configQuotidien.revisionsCfg !== 'object') {
        configQuotidien.revisionsCfg = def.revisionsCfg;
    }
    if (configQuotidien.revisionsCfg.maxRepropositionsAutonomie === undefined) {
        configQuotidien.revisionsCfg.maxRepropositionsAutonomie = 4;
    }
    if (!Array.isArray(configQuotidien.tempsJour) || configQuotidien.tempsJour.length === 0) {
        configQuotidien.tempsJour = def.tempsJour;
    }
    assurerStructureLimitesEtLecons();
    assurerStructureFragmentationLecons();
}

function sauvegarderBase() {
    sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
    enregistrerSnapshotAuto();
    if (typeof sauvegarderVersFirebase === 'function') sauvegarderVersFirebase();
}

function sauvegarderEleves() {
    sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
    if (typeof sauvegarderVersFirebase === 'function') sauvegarderVersFirebase();
}

function sauvegarderArchives() {
    sauvegarderJSONLocal(STORAGE_KEYS.ARCHIVES, archivesEleves);
    if (typeof sauvegarderVersFirebase === 'function') sauvegarderVersFirebase();
}

function sauvegarderProgrammations() {
    sauvegarderJSONLocal(STORAGE_KEYS.PROG, programmations);
    if (typeof sauvegarderVersFirebase === 'function') sauvegarderVersFirebase();
}

function sauvegarderProgPeriodes() {
    sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData);
    if (typeof sauvegarderVersFirebase === 'function') sauvegarderVersFirebase();
}

function sauvegarderConfigQuotidien() {
    sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien);
    if (typeof sauvegarderVersFirebase === 'function') sauvegarderVersFirebase();
}

function sauvegarderConfigImpression() {
    const inp = document.getElementById('printInputTaillePolice');
    if (inp) configImpression.taillePolice = parseFloat(inp.value) || 11;
    sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression);
    if (typeof sauvegarderVersFirebase === 'function') sauvegarderVersFirebase();
    if (typeof rafraichirFicheImpression === 'function') rafraichirFicheImpression();
}

// ==========================================
// ÉLÈVES, PARCOURS (🟢 NIV 1 / 🟡 NIV 2 / 🟠 NIV 3), ABSENCES & FIN D'ANNÉE
// ==========================================
function assurerStructureEleve(e) {
    if (!e || typeof e !== 'object') return;
    if (!e.id) e.id = 'el_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
    if (!e.nom) e.nom = 'Élève';
    if (!e.niveau) e.niveau = 'CP';
    if (![1, 2, 3].includes(parseInt(e.parcoursNiveau))) e.parcoursNiveau = 2;
    if (!Array.isArray(e.absencesRecurrentes)) e.absencesRecurrentes = [];
    if (!Array.isArray(e.absencesPonctuelles)) e.absencesPonctuelles = [];
    if (!Array.isArray(e.notesATravailler)) e.notesATravailler = [];
    if (!e.validations || typeof e.validations !== 'object') e.validations = {};
}

function getNiveauParcoursEleve(eleve) {
    if (!eleve) return 2;
    const n = parseInt(eleve.parcoursNiveau);
    return [1, 2, 3].includes(n) ? n : 2;
}

function getLabelParcoursNiveau(numNiv) {
    if (numNiv === 1) return '🟢 Niveau 1';
    if (numNiv === 3) return '🟠 Niveau 3';
    return '🟡 Niveau 2';
}

function getGroupeClassePourNiveau(niv) {
    if (niv === 'CM1' || niv === 'CM2') return 'CM1-CM2';
    if (GROUPES_CLASSE.includes(niv)) return niv;
    return 'CP';
}

function getElevesTries(inclureArchives = false) {
    const ordreNiv = { CP: 1, CE1: 2, CE2: 3, CM1: 4, CM2: 5 };
    const liste = inclureArchives ? [...eleves, ...archivesEleves] : [...eleves];
    return liste.sort((a, b) => {
        const na = ordreNiv[a.niveau] || 99;
        const nb = ordreNiv[b.niveau] || 99;
        if (na !== nb) return na - nb;
        return (a.nom || '').localeCompare(b.nom || '', 'fr');
    });
}

function getDateISODuCreneau(per, semIdx, jour) {
    assurerStructureProgPeriodes();
    const pObj = progPeriodesData.periodes[per || 'P1'];
    const sem = pObj?.semaines?.[parseInt(semIdx) || 0];
    if (!sem || !sem.dateDebut) return '';
    const d = new Date(sem.dateDebut + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    const decalages = { Lundi: 0, Mardi: 1, Mercredi: 2, Jeudi: 3, Vendredi: 4 };
    d.setDate(d.getDate() + (decalages[jour] || 0));
    return d.toISOString().slice(0, 10);
}

function formaterDateISOEnFR(dateISO) {
    if (!dateISO || !dateISO.includes('-')) return dateISO || '';
    const [y, m, d] = dateISO.split('-');
    return d + '/' + m + '/' + y;
}

function estDateBloquee(dateISO) {
    if (!dateISO) return null;
    assurerStructureProgPeriodes();
    return progPeriodesData.datesBloquees.find(b => b.dateISO === dateISO) || null;
}

function estEleveAbsentCeJour(eleve, dateISO, jour, moment = 'journee') {
    if (!eleve) return false;
    assurerStructureEleve(eleve);
    if (dateISO && eleve.absencesPonctuelles.includes(dateISO)) return true;
    if (jour) {
        if (eleve.absencesRecurrentes.includes(jour)) return true;
        if (moment && eleve.absencesRecurrentes.includes(jour + '_' + moment)) return true;
    }
    return false;
}

function getResumeAbsencesEleve(eleve) {
    if (!eleve) return '';
    assurerStructureEleve(eleve);
    const parts = [];
    if (eleve.absencesRecurrentes.length > 0) {
        parts.push('Récurrent : ' + eleve.absencesRecurrentes.join(', '));
    }
    if (eleve.absencesPonctuelles.length > 0) {
        parts.push('Ponctuel : ' + eleve.absencesPonctuelles.slice(-3).map(formaterDateISOEnFR).join(', '));
    }
    return parts.join(' | ');
}

function toggleAbsencePonctuelleEleve(idEleve, dateISO) {
    const el = eleves.find(e => e.id === idEleve);
    if (!el || !dateISO) return;
    assurerStructureEleve(el);
    const idx = el.absencesPonctuelles.indexOf(dateISO);
    if (idx > -1) {
        el.absencesPonctuelles.splice(idx, 1);
        showToast('✅ ' + el.nom + ' marqué(e) présent(e) le ' + formaterDateISOEnFR(dateISO), 'success');
    } else {
        el.absencesPonctuelles.push(dateISO);
        showToast('🚫 ' + el.nom + ' marqué(e) absent(e) le ' + formaterDateISOEnFR(dateISO), 'info');
    }
    sauvegarderEleves();
    if (typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
    if (typeof rafraichirFicheImpression === 'function') rafraichirFicheImpression();
}

function creerEleve() {
    const inpNom = document.getElementById('nouvelEleveNom');
    const selNiv = document.getElementById('nouvelEleveNiveau');
    const nom = (inpNom?.value || '').trim();
    const niveau = selNiv?.value || 'CP';
    if (!nom) {
        showToast('Saisissez un prénom d’élève.', 'error');
        return;
    }
    const nouveau = {
        id: 'el_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        nom,
        niveau,
        parcoursNiveau: 2,
        absencesRecurrentes: [],
        absencesPonctuelles: [],
        notesATravailler: [],
        validations: {}
    };
    eleves.push(nouveau);
    idEleveCourant = nouveau.id;
    if (inpNom) inpNom.value = '';
    sauvegarderEleves();
    majListeEleves();
    if (typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
    showToast('👤 Élève « ' + nom + ' » (' + niveau + ') ajouté !', 'success');
}

function supprimerEleve() {
    if (!idEleveCourant) return;
    const idx = eleves.findIndex(e => e.id === idEleveCourant);
    if (idx === -1) return;
    const nom = eleves[idx].nom;
    if (!confirm('Supprimer définitivement l’élève ' + nom + ' ?')) return;
    eleves.splice(idx, 1);
    idEleveCourant = eleves[0]?.id || '';
    sauvegarderEleves();
    majListeEleves();
    if (typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
    showToast('🗑️ Élève supprimé.', 'info');
}

function majListeEleves() {
    const liste = getElevesTries(false);
    const sel = document.getElementById('selectEleveProfile');
    const btnEdit = document.getElementById('btnEditEleve');
    const btnSuppr = document.getElementById('btnSupprEleve');

    if (sel) {
        sel.innerHTML = '<option value="">-- Sélectionner un élève --</option>' +
            liste.map(e => '<option value="' + e.id + '" ' + (e.id === idEleveCourant ? 'selected' : '') + '>' + escHTML(e.nom) + ' (' + escHTML(e.niveau) + ' — ' + getLabelParcoursNiveau(getNiveauParcoursEleve(e)) + ')</option>').join('');
    }
    const actif = Boolean(idEleveCourant && liste.some(e => e.id === idEleveCourant));
    if (btnEdit) btnEdit.style.display = actif ? 'inline-block' : 'none';
    if (btnSuppr) btnSuppr.style.display = actif ? 'inline-block' : 'none';

    const selImp = document.getElementById('selectEleveImpression');
    if (selImp) {
        const valPrec = selImp.value || 'TOUS_ELEVES';
        selImp.innerHTML =
            '<option value="TOUS_ELEVES">📚 TOUS les élèves présents</option>' +
            GROUPES_CLASSE.map(g => '<option value="GROUPE_' + g + '">👥 Groupe ' + g + '</option>').join('') +
            liste.map(e => '<option value="' + e.id + '">👤 ' + escHTML(e.nom) + ' (' + escHTML(e.niveau) + ')</option>').join('');
        selImp.value = valPrec;
    }

    const selBilan = document.getElementById('selectEleveBilan');
    if (selBilan) {
        const valB = selBilan.value || idEleveCourant || (liste[0]?.id || '');
        selBilan.innerHTML = liste.map(e => '<option value="' + e.id + '" ' + (e.id === valB ? 'selected' : '') + '>' + escHTML(e.nom) + ' (' + escHTML(e.niveau) + ')</option>').join('');
    }
}

function ouvrirModalEditionEleve() {
    if (!idEleveCourant) return;
    ouvrirModalGestionEleveComplet(idEleveCourant);
}

function ouvrirModalGestionEleveComplet(idEl) {
    const el = eleves.find(e => e.id === idEl);
    if (!el) return;
    assurerStructureEleve(el);
    idEleveCourant = idEl;

    let modal = document.getElementById('modalGestionEleveComplet');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalGestionEleveComplet';
        modal.className = 'modal-overlay no-print';
        document.body.appendChild(modal);
    }

    const nivAct = getNiveauParcoursEleve(el);
    const joursAbsOptions = [
        { code: 'Lundi', label: 'Lundi (journée)' },
        { code: 'Lundi_aprem', label: 'Lundi après-midi' },
        { code: 'Mardi', label: 'Mardi (journée)' },
        { code: 'Mardi_aprem', label: 'Mardi après-midi' },
        { code: 'Jeudi', label: 'Jeudi (journée)' },
        { code: 'Jeudi_aprem', label: 'Jeudi après-midi' },
        { code: 'Vendredi', label: 'Vendredi (journée)' },
        { code: 'Vendredi_aprem', label: 'Vendredi après-midi' }
    ];

    modal.innerHTML =
        '<div class="modal-card" style="max-width:620px; max-height:90vh; overflow-y:auto;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">👤 Fiche Élève — ' + escHTML(el.nom) + '</h3>' +
            '<div class="form-grid">' +
                '<label>Prénom :<input type="text" id="edElNom" value="' + escHTML(el.nom) + '" /></label>' +
                '<label>Classe :' +
                    '<select id="edElClasse">' +
                        ['CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(c => '<option value="' + c + '" ' + (el.niveau === c ? 'selected' : '') + '>' + c + '</option>').join('') +
                    '</select>' +
                '</label>' +
            '</div>' +
            '<div style="background:#f8fafc; border:1px solid #d0d7de; border-radius:8px; padding:10px; margin-bottom:12px;">' +
                '<strong style="font-size:13px; display:block; margin-bottom:6px;">🎯 Parcours différencié :</strong>' +
                '<div style="display:flex; gap:14px; flex-wrap:wrap;">' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="1" ' + (nivAct === 1 ? 'checked' : '') + '> 🟢 <strong>Niveau 1</strong> (allégé / guidé)</label>' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="2" ' + (nivAct === 2 ? 'checked' : '') + '> 🟡 <strong>Niveau 2</strong> (standard)</label>' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="3" ' + (nivAct === 3 ? 'checked' : '') + '> 🟠 <strong>Niveau 3</strong> (approfondi)</label>' +
                '</div>' +
            '</div>' +
            '<div style="background:#fffdf7; border:1px solid #f5b041; border-radius:8px; padding:10px; margin-bottom:12px;">' +
                '<strong style="font-size:13px; display:block; margin-bottom:6px;">🚫 Absences récurrentes (ex. prise en charge, orthophoniste...) :</strong>' +
                '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:4px;">' +
                    joursAbsOptions.map(op =>
                        '<label style="font-size:12px; cursor:pointer;">' +
                            '<input type="checkbox" class="cb-abs-rec-el" value="' + op.code + '" ' + (el.absencesRecurrentes.includes(op.code) ? 'checked' : '') + '> ' + escHTML(op.label) +
                        '</label>'
                    ).join('') +
                '</div>' +
            '</div>' +
            '<div style="display:flex; justify-content:space-between; gap:8px;">' +
                '<button type="button" class="btn-valid" style="flex:1;" onclick="sauvegarderGestionEleveComplet(\'' + el.id + '\')">💾 Enregistrer</button>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalGestionEleveComplet\')">Fermer</button>' +
            '</div>' +
        '</div>';
    modal.style.display = 'flex';
}

function sauvegarderGestionEleveComplet(idEl) {
    const el = eleves.find(e => e.id === idEl);
    if (!el) return;
    const nom = (document.getElementById('edElNom')?.value || '').trim();
    if (nom) el.nom = nom;
    el.niveau = document.getElementById('edElClasse')?.value || el.niveau;
    const radioParc = document.querySelector('input[name="edElParcours"]:checked');
    el.parcoursNiveau = radioParc ? (parseInt(radioParc.value) || 2) : 2;
    el.absencesRecurrentes = Array.from(document.querySelectorAll('.cb-abs-rec-el:checked')).map(cb => cb.value);

    sauvegarderEleves();
    fermerModal('modalGestionEleveComplet');
    majListeEleves();
    if (typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
    if (typeof rafraichirFicheImpression === 'function') rafraichirFicheImpression();
    showToast('✅ Fiche de ' + el.nom + ' mise à jour !', 'success');
}

function ouvrirModalFinAnneePassage() {
    let modal = document.getElementById('modalFinAnneePassage');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalFinAnneePassage';
        modal.className = 'modal-overlay no-print';
        document.body.appendChild(modal);
    }
    const ordreSuiv = { CP: 'CE1', CE1: 'CE2', CE2: 'CM1', CM1: 'CM2', CM2: 'ARCHIVE_6E' };
    const liste = getElevesTries(false);

    modal.innerHTML =
        '<div class="modal-card" style="max-width:680px; max-height:90vh; overflow-y:auto;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">🎓 Clôture d\'année, Passage de classe &amp; Archivage</h3>' +
            '<p style="font-size:12.5px; color:#475569;">Choisissez l\'orientation de chaque élève pour la nouvelle année scolaire (les CM2 partant en 6e sont archivés proprement) :</p>' +
            '<table class="table-classique" style="margin-bottom:12px;">' +
                '<thead><tr><th>Élève</th><th>Classe actuelle</th><th>Parcours</th><th>Nouvelle classe / Action</th></tr></thead>' +
                '<tbody>' +
                liste.map(e => {
                    const parc = getNiveauParcoursEleve(e);
                    const cible = ordreSuiv[e.niveau] || e.niveau;
                    return '<tr data-passage-el="' + e.id + '">' +
                        '<td><strong>' + escHTML(e.nom) + '</strong></td>' +
                        '<td>' + escHTML(e.niveau) + '</td>' +
                        '<td>' +
                            '<select class="pass-parcours">' +
                                '<option value="1" ' + (parc === 1 ? 'selected' : '') + '>🟢 Niveau 1</option>' +
                                '<option value="2" ' + (parc === 2 ? 'selected' : '') + '>🟡 Niveau 2</option>' +
                                '<option value="3" ' + (parc === 3 ? 'selected' : '') + '>🟠 Niveau 3</option>' +
                            '</select>' +
                        '</td>' +
                        '<td>' +
                            '<select class="pass-cible">' +
                                ['CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(c => '<option value="' + c + '" ' + (cible === c ? 'selected' : '') + '>Passer en ' + c + '</option>').join('') +
                                '<option value="ARCHIVE_6E" ' + (cible === 'ARCHIVE_6E' ? 'selected' : '') + '>🎒 Archiver (départ 6e / déménagement)</option>' +
                            '</select>' +
                        '</td>' +
                    '</tr>';
                }).join('') +
                '</tbody>' +
            '</table>' +
            '<div style="display:flex; justify-content:space-between; gap:8px;">' +
                '<button type="button" class="btn-valid" style="flex:1;" onclick="executerPassageFinAnnee()">✅ Valider le passage d\'année</button>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalFinAnneePassage\')">Annuler</button>' +
            '</div>' +
        '</div>';
    modal.style.display = 'flex';
}

function executerPassageFinAnnee() {
    if (!confirm('Confirmer le passage à l’année suivante et l’archivage des élèves sortants ? (Une sauvegarde automatique est créée avant).')) return;
    enregistrerSnapshotAuto(true);
    const nouveauxActifs = [];
    document.querySelectorAll('#modalFinAnneePassage tr[data-passage-el]').forEach(tr => {
        const idEl = tr.getAttribute('data-passage-el');
        const el = eleves.find(e => e.id === idEl);
        if (!el) return;
        const cible = tr.querySelector('.pass-cible')?.value || el.niveau;
        const parc = parseInt(tr.querySelector('.pass-parcours')?.value) || 2;
        el.parcoursNiveau = parc;
        el.notesATravailler = [];
        el.absencesPonctuelles = [];

        if (cible === 'ARCHIVE_6E') {
            el.archiveDate = new Date().toISOString().slice(0, 10);
            archivesEleves.push(el);
        } else {
            el.niveau = cible;
            nouveauxActifs.push(el);
        }
    });
    eleves = nouveauxActifs;
    sauvegarderEleves();
    sauvegarderArchives();
    fermerModal('modalFinAnneePassage');
    majListeEleves();
    if (typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
    showToast('🎓 Passage d’année effectué avec succès !', 'success');
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 2/4)
// ==========================================

function estLeconProf(act) {
    if (!act) return false;
    if (act.estLecon) return true;
    const t = (act.typeRes || '').trim().toLowerCase();
    return t === 'leçon' || t === 'lecon';
}

function estSupportAutonomieEtRevisionAuto(act) {
    if (!act || estLeconProf(act)) return false;
    const t = (act.typeRes || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return t === 'jeu' || t.includes('jeu') || t === 'anton' || t.includes('anton') || t === 'atelier' || t.includes('atelier');
}

function getMaxRepropositionsAutonomie() {
    assurerStructureConfigQuotidien();
    const val = parseInt(configQuotidien.revisionsCfg?.maxRepropositionsAutonomie);
    return isNaN(val) ? 4 : Math.max(1, Math.min(30, val));
}

function getNbPropositionsActivite(groupeClasse, idAct) {
    assurerStructureConfigQuotidien();
    const entry = configQuotidien.exercicesDejaPlaces[groupeClasse + '||' + idAct];
    if (!entry) return 0;
    if (typeof entry === 'number') return entry;
    return parseInt(entry.nbPropositions) || 1;
}

function enregistrerPropositionActivite(groupeClasse, act, infoDate = '') {
    if (!act || !act.id || act.estTampon) return;
    assurerStructureConfigQuotidien();
    const cle = groupeClasse + '||' + act.id;
    const actuel = getNbPropositionsActivite(groupeClasse, act.id);
    configQuotidien.exercicesDejaPlaces[cle] = {
        dateFR: infoDate || (configQuotidien.exercicesDejaPlaces[cle]?.dateFR || ''),
        nbPropositions: actuel + 1
    };
}

function peutEncoreProposerActivite(groupeClasse, act, estEnRevision = false) {
    if (!act) return false;
    if (act.estTampon) return true;
    const nbDeja = getNbPropositionsActivite(groupeClasse, act.id);
    if (estSupportAutonomieEtRevisionAuto(act)) {
        return nbDeja < getMaxRepropositionsAutonomie();
    }
    if (estEnRevision && act.pourRevision) {
        return nbDeja < getMaxRepropositionsAutonomie();
    }
    if (act.recurrence) return true;
    return nbDeja === 0;
}

function reinitialiserCompteursAutonomiePeriode(groupeClasse) {
    assurerStructureConfigQuotidien();
    Object.keys(configQuotidien.exercicesDejaPlaces || {}).forEach(cle => {
        if (cle.startsWith(groupeClasse + '||')) {
            delete configQuotidien.exercicesDejaPlaces[cle];
        }
    });
    sauvegarderConfigQuotidien();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    showToast('🔄 Compteurs de jeux, Anton et ateliers réinitialisés pour ' + groupeClasse + '.', 'success');
}

function actCompatibleAvecGroupeClasse(act, groupeClasse) {
    if (!act) return false;
    const nivStr = (act.niveau || '').toUpperCase();
    if (!nivStr || nivStr === 'TOUS') return true;
    if (groupeClasse === 'CM1-CM2') {
        return nivStr.includes('CM1') || nivStr.includes('CM2');
    }
    return nivStr.includes(groupeClasse.toUpperCase());
}

function activiteAppartientASequence(act, seqCible) {
    if (!act || !seqCible) return false;
    const sCible = seqCible.trim().toLowerCase();
    const sAct = (act.sequence || '').trim().toLowerCase();
    if (!sAct) return false;
    return sAct.split('|').map(x => x.trim()).includes(sCible) || sAct === sCible;
}

function resoudreExercicePourEleve(act, eleve) {
    if (!act) return { inclus: false, texteRef: '' };
    const nivEl = getNiveauParcoursEleve(eleve);
    let ref = '';
    if (nivEl === 1) {
        ref = act.refNiv1 || act.varianteJaune || act.refNiv2 || act.pageManuel || '';
    } else if (nivEl === 3) {
        ref = act.refNiv3 || act.pageOrange || act.refNiv2 || act.pageManuel || '';
    } else {
        ref = act.refNiv2 || act.pageManuel || '';
    }
    return { inclus: true, texteRef: ref };
}

function getInfosActivitePourEleve(act, eleve) {
    const resolu = resoudreExercicePourEleve(act, eleve);
    const nivEl = getNiveauParcoursEleve(eleve);
    const detailPage = (resolu && resolu.texteRef) ? resolu.texteRef : '';
    let badgeLivre = '';

    if (detailPage) {
        if (nivEl === 1) {
            badgeLivre = '<span style="background:#e6f4ea; color:#1e6f50; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #81c784;">🟢 ' + escHTML(detailPage) + '</span>';
        } else if (nivEl === 3) {
            badgeLivre = '<span style="background:#fdebd0; color:#9c640c; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #f39c12;">🟠 ' + escHTML(detailPage) + '</span>';
        } else {
            badgeLivre = '<span style="background:#fef9e7; color:#7d6608; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #f1c40f;">🟡 ' + escHTML(detailPage) + '</span>';
        }
    }

    const coulAct = (act && act.visuel && act.visuel.startsWith('#')) ? act.visuel : '';
    return {
        inclus: resolu ? resolu.inclus : true,
        detailPage,
        badgeLivre,
        typeEffectif: (act && act.typeRes) ? act.typeRes : '',
        couleurForcee: coulAct
    };
}

// ==========================================
// LIMITE PLAN DE TRAVAIL (PAR PÉRIODE OU SEMAINE) & RÈGLE DU MARDI (ORTHO + MATHS CM)
// ==========================================
function assurerStructureLimitesEtLecons() {
    if (!configQuotidien) return;
    if (!configQuotidien.limitesPlanApresRecre || typeof configQuotidien.limitesPlanApresRecre !== 'object') {
        configQuotidien.limitesPlanApresRecre = {
            mode: 'periode',
            parPeriode: { P1: 3, P2: 3, P3: 3, P4: 3, P5: 3 },
            parSemaine: {}
        };
    }
    if (!configQuotidien.leconsValidees || typeof configQuotidien.leconsValidees !== 'object') {
        configQuotidien.leconsValidees = {};
    }
}

function getQuotaPlanPourNiveau(groupeClasse, nivParcours = 2) {
    assurerStructureConfigQuotidien();
    const q = configQuotidien.quotasParGroupe[groupeClasse] || {};
    if (nivParcours === 1) return parseInt(q.planNiv1) || 2;
    if (nivParcours === 3) return parseInt(q.planNiv3) || 4;
    return parseInt(q.planNiv2) || 3;
}

function getLimitePlanApresRecre(per, semIdx, groupeClasse, nivParcours = 2) {
    assurerStructureLimitesEtLecons();
    const cfg = configQuotidien.limitesPlanApresRecre;
    if (cfg.mode === 'semaine') {
        const cleSem = (per || 'P1') + '||' + (parseInt(semIdx) || 0);
        if (cfg.parSemaine && cfg.parSemaine[cleSem] !== undefined) {
            return Math.max(1, parseInt(cfg.parSemaine[cleSem]) || 3);
        }
        return getQuotaPlanPourNiveau(groupeClasse, nivParcours);
    }
    const pKey = per || 'P1';
    if (cfg.parPeriode && cfg.parPeriode[pKey] !== undefined) {
        return Math.max(1, parseInt(cfg.parPeriode[pKey]) || 3);
    }
    return getQuotaPlanPourNiveau(groupeClasse, nivParcours);
}

function definirLimitePlanApresRecre(mode, per, semIdx, valeur) {
    assurerStructureLimitesEtLecons();
    const nb = Math.max(1, Math.min(20, parseInt(valeur) || 3));
    configQuotidien.limitesPlanApresRecre.mode = (mode === 'semaine') ? 'semaine' : 'periode';
    if (configQuotidien.limitesPlanApresRecre.mode === 'semaine') {
        const cleSem = (per || 'P1') + '||' + (parseInt(semIdx) || 0);
        configQuotidien.limitesPlanApresRecre.parSemaine[cleSem] = nb;
    } else {
        configQuotidien.limitesPlanApresRecre.parPeriode[per || 'P1'] = nb;
    }
    sauvegarderConfigQuotidien();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    if (typeof rafraichirFicheImpression === 'function') rafraichirFicheImpression();
}

function normaliserTexteMatiere(val) {
    return (val || '')
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

function estMatiereOrthographe(texteOuAct) {
    const raw = typeof texteOuAct === 'string'
        ? texteOuAct
        : ((texteOuAct?.matiere || '') + ' ' + (texteOuAct?.sequence || '') + ' ' + (texteOuAct?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);
    return norm.includes('orthographe') || norm.includes('ortho');
}

function estMatiereMaths(texteOuAct) {
    const raw = typeof texteOuAct === 'string'
        ? texteOuAct
        : ((texteOuAct?.matiere || '') + ' ' + (texteOuAct?.sequence || '') + ' ' + (texteOuAct?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);
    return norm.includes('math') || norm.includes('numeration') || norm.includes('calcul') ||
           norm.includes('geometrie') || norm.includes('mesure') || norm.includes('algebre') ||
           norm.includes('proportionnalite') || norm.includes('programmation');
}

function getMemeMatiereCle(texteOuAct) {
    const raw = typeof texteOuAct === 'string'
        ? texteOuAct
        : ((texteOuAct?.matiere || '') + ' ' + (texteOuAct?.sequence || '') + ' ' + (texteOuAct?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);

    if (norm.includes('conjugaison') || norm.includes('verbe') || norm.includes('temps')) return 'francais_conjugaison';
    if (norm.includes('orthographe') || norm.includes('ortho') || norm.includes('accord') || norm.includes('son')) return 'francais_orthographe';
    if (norm.includes('grammaire') || norm.includes('phrase') || norm.includes('nature') || norm.includes('fonction')) return 'francais_grammaire';
    if (norm.includes('lexique') || norm.includes('vocabulaire') || norm.includes('dictionnaire') || norm.includes('synonyme') || norm.includes('contraire')) return 'francais_lexique';
    if (norm.includes('lecture') || norm.includes('comprehension') || norm.includes('litterature')) return 'francais_lecture';
    if (norm.includes('redaction') || norm.includes('expression ecrite') || norm.includes('production d\'ecrit')) return 'francais_ecriture';
    if (norm.includes('etude de la langue') || norm.includes('francais')) return 'francais_general';

    if (norm.includes('numeration') || norm.includes('nombre') || norm.includes('fraction') || norm.includes('decimal')) return 'maths_numeration';
    if (norm.includes('calcul') || norm.includes('addition') || norm.includes('soustraction') || norm.includes('multiplication') || norm.includes('division') || norm.includes('mental')) return 'maths_calcul';
    if (norm.includes('geometrie') || norm.includes('solide') || norm.includes('polygone') || norm.includes('angle') || norm.includes('symetrie')) return 'maths_geometrie';
    if (norm.includes('mesure') || norm.includes('grandeur') || norm.includes('longueur') || norm.includes('masse') || norm.includes('contenance') || norm.includes('duree') || norm.includes('aire')) return 'maths_mesures';
    if (norm.includes('probleme') || norm.includes('proportionnalite')) return 'maths_problemes';
    if (norm.includes('math')) return 'maths_general';

    if (norm.includes('histoire')) return 'histoire';
    if (norm.includes('geographie')) return 'geographie';
    if (norm.includes('sciences') || norm.includes('vivant') || norm.includes('matiere') || norm.includes('objet')) return 'sciences';
    if (norm.includes('questionner le monde') || norm.includes('qlm')) return 'qlm';
    if (norm.includes('emc') || norm.includes('morale') || norm.includes('civique')) return 'emc';

    const matSeule = typeof texteOuAct === 'string' ? texteOuAct : (texteOuAct?.matiere || 'autre');
    const clean = normaliserTexteMatiere(matSeule).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return clean || 'autre';
}

function estCreneauAutorisePourLecon(groupeClasse, jour, actOuLecon, slotLecon = 'lecon1') {
    const estOrtho = estMatiereOrthographe(actOuLecon);
    const estMath = estMatiereMaths(actOuLecon);
    const estGroupeMardiOrtho = (groupeClasse === 'CE1' || groupeClasse === 'CE2' || groupeClasse === 'CM1-CM2');

    if (jour === 'Mardi' && estGroupeMardiOrtho) {
        if (slotLecon === 'lecon1') return estOrtho;
        if (slotLecon === 'lecon2') return (groupeClasse === 'CM1-CM2') && estMath;
        return estOrtho || ((groupeClasse === 'CM1-CM2') && estMath);
    }

    if (estOrtho && jour !== 'Mardi' && estGroupeMardiOrtho) {
        return false;
    }
    return true;
}

// ==========================================
// ÉTATS DE LEÇON (TERMINÉE / NON FAITE / NON FINIE), REPORT & FRAGMENTATION
// ==========================================
function assurerStructureFragmentationLecons() {
    if (!configQuotidien) return;
    if (!configQuotidien.etatsLecons || typeof configQuotidien.etatsLecons !== 'object') {
        configQuotidien.etatsLecons = {};
    }
    if (!configQuotidien.fragmentsLecons || typeof configQuotidien.fragmentsLecons !== 'object') {
        configQuotidien.fragmentsLecons = {};
    }
}

function getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct) {
    return (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + (groupeClasse || 'CM1-CM2') + '||' + (jour || 'Lundi') + '||' + idAct;
}

function getCleFragmentationLecon(actLecon, groupeClasse) {
    const baseTitre = (actLecon?.titre || actLecon?.ressource || '').trim().toLowerCase();
    const code = (actLecon?.leconCode || actLecon?.lecon || '').trim().toLowerCase();
    return (groupeClasse || '') + '||' + code + '||' + baseTitre;
}

function estLeconFaite(per, semIdx, groupeClasse, jour, idAct) {
    assurerStructureLimitesEtLecons();
    const cle = getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct);
    return Boolean(configQuotidien.leconsValidees[cle]);
}

function getEtatLeconSeance(per, semIdx, groupeClasse, jour, idAct) {
    assurerStructureFragmentationLecons();
    const cle = getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct);
    if (configQuotidien.etatsLecons[cle]) return configQuotidien.etatsLecons[cle];
    if (configQuotidien.leconsValidees && configQuotidien.leconsValidees[cle]) return 'terminee';
    return 'en_cours';
}

function definirEtatLeconSeance(per, semIdx, groupeClasse, jour, idAct, nouvelEtat) {
    assurerStructureFragmentationLecons();
    const cle = getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct);
    configQuotidien.etatsLecons[cle] = nouvelEtat;
    configQuotidien.leconsValidees[cle] = (nouvelEtat === 'terminee');

    if (nouvelEtat === 'non_faite') {
        reporterLeconsNonFaitesEnCascade(per, semIdx, groupeClasse);
    } else if (nouvelEtat === 'non_finie') {
        sauvegarderConfigQuotidien();
        if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
        ouvrirModalFragmentationLecon(per, semIdx, groupeClasse, jour, idAct, 2);
        return;
    }

    sauvegarderConfigQuotidien();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    if (typeof rafraichirDashboard === 'function') rafraichirDashboard();
    if (typeof rafraichirFicheImpression === 'function') rafraichirFicheImpression();
}

function collecterCreneauxSemaineOrdre() {
    assurerStructureProgPeriodes();
    const creneaux = [];
    PERIODES_LISTE.forEach((per, pIdx) => {
        const sems = progPeriodesData.periodes[per]?.semaines || [];
        sems.forEach((sem, sIdx) => {
            JOURS_SEMAINE_PROF.forEach((jour, jIdx) => {
                const dateISO = getDateISODuCreneau(per, sIdx, jour);
                if (!estDateBloquee(dateISO)) {
                    creneaux.push({ per, pIdx, semIdx: sIdx, jour, jIdx, dateISO });
                }
            });
        });
    });
    return creneaux;
}

function reporterLeconsNonFaitesEnCascade(perStart, semStartIdx, groupeClasse) {
    assurerStructureLimitesEtLecons();
    const creneaux = collecterCreneauxSemaineOrdre();
    let idxDepart = creneaux.findIndex(c => c.per === perStart && c.semIdx === parseInt(semStartIdx));
    if (idxDepart < 0) idxDepart = 0;

    const fileAttenteParMatiere = {};

    for (let i = idxDepart; i < creneaux.length; i++) {
        const cr = creneaux[i];
        const pj = assurerPlanQuotidienExiste(cr.per, cr.semIdx, groupeClasse, cr.jour);

        ['lecon1Ids', 'lecon2Ids'].forEach(champ => {
            const listeIds = pj[champ] || [];
            const conserves = [];
            listeIds.forEach(idA => {
                if (estLeconFaite(cr.per, cr.semIdx, groupeClasse, cr.jour, idA)) {
                    conserves.push(idA);
                } else {
                    const act = baseDonnees.find(b => b.id === idA);
                    const matCle = getMemeMatiereCle(act);
                    if (!fileAttenteParMatiere[matCle]) fileAttenteParMatiere[matCle] = [];
                    fileAttenteParMatiere[matCle].push(idA);
                }
            });
            pj[champ] = conserves;
        });
    }

    Object.keys(fileAttenteParMatiere).forEach(matCle => {
        const file = fileAttenteParMatiere[matCle] || [];
        while (file.length > 0) {
            const idA = file.shift();
            const act = baseDonnees.find(b => b.id === idA);
            if (!act) continue;

            let place = false;
            for (let i = idxDepart; i < creneaux.length; i++) {
                const cr = creneaux[i];
                const pj = assurerPlanQuotidienExiste(cr.per, cr.semIdx, groupeClasse, cr.jour);

                const l1Ids = pj.lecon1Ids || [];
                const l1LibreOuMemeMat = l1Ids.length === 0 || l1Ids.every(existingId => {
                    const exAct = baseDonnees.find(b => b.id === existingId);
                    return getMemeMatiereCle(exAct) === matCle;
                });

                if (l1LibreOuMemeMat && estCreneauAutorisePourLecon(groupeClasse, cr.jour, act, 'lecon1')) {
                    if (l1Ids.length > 0) l1Ids.forEach(decalId => file.unshift(decalId));
                    pj.lecon1Ids = [idA];
                    place = true;
                    break;
                }

                if (groupeClasse === 'CM1-CM2' && cr.jour === 'Mardi') {
                    const l2Ids = pj.lecon2Ids || [];
                    const l2LibreOuMemeMat = l2Ids.length === 0 || l2Ids.every(existingId => {
                        const exAct = baseDonnees.find(b => b.id === existingId);
                        return getMemeMatiereCle(exAct) === matCle;
                    });
                    if (l2LibreOuMemeMat && estCreneauAutorisePourLecon(groupeClasse, cr.jour, act, 'lecon2')) {
                        if (l2Ids.length > 0) l2Ids.forEach(decalId => file.unshift(decalId));
                        pj.lecon2Ids = [idA];
                        place = true;
                        break;
                    }
                }
            }
            if (!place) {
                showToast('⚠️ Plus de créneau de même matière disponible pour « ' + act.ressource + ' ».', 'error');
            }
        }
    });

    showToast('↪️ Leçon(s) reportée(s) sur le prochain créneau de la même matière avec décalage.', 'success');
}

function ouvrirModalFragmentationLecon(per, semIdx, groupeClasse, jour, idActLecon, nbPartsInitial = 2) {
    assurerStructureFragmentationLecons();
    const act = idActLecon ? baseDonnees.find(b => b.id === idActLecon) : null;
    const titreBase = act ? act.ressource : 'Leçon';
    const nbParts = Math.max(2, Math.min(8, parseInt(nbPartsInitial) || 2));

    let modal = document.getElementById('modalFragmentationLecon');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalFragmentationLecon';
        modal.className = 'modal-overlay no-print';
        document.body.appendChild(modal);
    }

    let champsNotesHtml = '';
    for (let i = 1; i <= nbParts; i++) {
        const noteDef = (i === 1)
            ? 'Partie 1 : découverte et premières notions'
            : (i === nbParts ? 'Partie ' + i + ' : approfondissement et synthèse' : 'Partie ' + i + ' : suite de la notion');
        champsNotesHtml +=
            '<div style="display:grid; grid-template-columns:120px 1fr; gap:8px; align-items:center; margin-bottom:8px;">' +
                '<strong style="font-size:12.5px; color:#1b4f72;">Partie ' + i + ' / ' + nbParts + ' :</strong>' +
                '<input type="text" class="frag-note-input" value="' + escHTML(noteDef) + '" placeholder="Ce que travaille la partie ' + i + '..." style="font-size:12.5px;" />' +
            '</div>';
    }

    modal.innerHTML =
        '<div class="modal-card" style="max-width:640px; max-height:90vh; overflow-y:auto;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">✂️ Fragmenter la leçon pour les prochaines années</h3>' +
            '<p style="font-size:12.5px; color:#475569; margin-top:0;">' +
                'Leçon : <strong>' + escHTML(titreBase) + '</strong> (' + escHTML(groupeClasse) + ').<br>' +
                'Découpez cette leçon en 2 ou plusieurs parties et ajoutez une note précisant le contenu de chacune.' +
            '</p>' +
            '<div style="margin-bottom:12px;">' +
                '<label style="font-size:12.5px; font-weight:700;">Nombre de morceaux :' +
                    '<input type="number" min="2" max="8" value="' + nbParts + '" onchange="ouvrirModalFragmentationLecon(\'' + escJS(per) + '\',' + semIdx + ',\'' + escJS(groupeClasse) + '\',\'' + escJS(jour) + '\',\'' + escJS(idActLecon || '') + '\', this.value)" style="width:62px; margin-left:6px;" />' +
                '</label>' +
            '</div>' +
            '<div>' + champsNotesHtml + '</div>' +
            '<div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:14px;">' +
                '<button type="button" class="btn-valid" style="flex:1; padding:9px;" onclick="validerFragmentationLecon(\'' + escJS(per) + '\',' + semIdx + ',\'' + escJS(groupeClasse) + '\',\'' + escJS(jour) + '\',\'' + escJS(idActLecon || '') + '\')">💾 Créer les parties &amp; Placer la suite</button>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalFragmentationLecon\')">Fermer</button>' +
            '</div>' +
        '</div>';
    modal.style.display = 'flex';
}

function validerFragmentationLecon(per, semIdx, groupeClasse, jour, idActLecon) {
    assurerStructureFragmentationLecons();
    const actOrig = idActLecon ? baseDonnees.find(b => b.id === idActLecon) : null;
    const inputsNotes = Array.from(document.querySelectorAll('#modalFragmentationLecon .frag-note-input'));
    const notes = inputsNotes.map((inp, idx) => (inp.value || '').trim() || ('Partie ' + (idx + 1)));
    const nbParts = notes.length;
    if (nbParts < 2) return;

    const titreRacine = actOrig ? (actOrig.ressource || 'Leçon').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() : 'Leçon';
    const nivStr = actOrig ? actOrig.niveau : (groupeClasse === 'CM1-CM2' ? 'CM1, CM2' : groupeClasse);
    const matStr = actOrig ? actOrig.matiere : 'Étude de la langue';
    const seqStr = actOrig ? actOrig.sequence : titreRacine;
    const codeBase = actOrig ? (actOrig.lecon || '') : '';
    const sousLeconsIds = [];

    for (let i = 0; i < nbParts; i++) {
        const titrePartie = titreRacine + ' (' + (i + 1) + '/' + nbParts + ')';
        const codePartie = codeBase ? (codeBase + '-' + (i + 1)) : '';
        const notePartie = notes[i];

        if (i === 0 && actOrig) {
            actOrig.ressource = titrePartie;
            if (codePartie) actOrig.lecon = codePartie;
            actOrig.noteFragmentation = notePartie;
            actOrig.nbFragmentsTotal = nbParts;
            actOrig.fragmentIndex = i + 1;
            sousLeconsIds.push(actOrig.id);
        } else {
            const newId = 'lec_frag_' + Date.now() + '_' + i + '_' + Math.random().toString(36).substr(2, 4);
            baseDonnees.push({
                id: newId,
                matiere: matStr,
                sequence: seqStr,
                lecon: codePartie,
                competence: actOrig ? (actOrig.competence || '') : '',
                ressource: titrePartie,
                typeRes: actOrig ? (actOrig.typeRes || 'Leçon') : 'Leçon',
                symbole: '',
                personnes: '',
                pageManuel: actOrig ? (actOrig.pageManuel || '') : '',
                pageOrange: actOrig ? (actOrig.pageOrange || '') : '',
                varianteJaune: actOrig ? (actOrig.varianteJaune || '') : '',
                refNiv1: actOrig ? (actOrig.refNiv1 || '') : '',
                refNiv2: actOrig ? (actOrig.refNiv2 || '') : '',
                refNiv3: actOrig ? (actOrig.refNiv3 || '') : '',
                periode: per,
                difficulte: 0,
                niveau: nivStr,
                visuel: actOrig ? actOrig.visuel : calculerCouleurAutomatique(matStr, nivStr, 'Leçon'),
                estEvaluation: false,
                estLecon: true,
                noteFragmentation: notePartie,
                nbFragmentsTotal: nbParts,
                fragmentIndex: i + 1
            });
            sousLeconsIds.push(newId);
        }
    }

    const cleFrag = getCleFragmentationLecon({ titre: titreRacine, leconCode: codeBase }, groupeClasse);
    configQuotidien.fragmentsLecons[cleFrag] = { titreRacine, nbParts, notes, sousLeconsIds };

    const creneaux = collecterCreneauxSemaineOrdre();
    let idxDepart = creneaux.findIndex(c => c.per === per && c.semIdx === parseInt(semIdx));
    if (idxDepart < 0) idxDepart = 0;

    const matCle = getMemeMatiereCle(actOrig || titreRacine);
    for (let k = 1; k < sousLeconsIds.length; k++) {
        const idSuite = sousLeconsIds[k];
        const actSuite = baseDonnees.find(b => b.id === idSuite);
        for (let i = idxDepart + 1; i < creneaux.length; i++) {
            const cr = creneaux[i];
            const pj = assurerPlanQuotidienExiste(cr.per, cr.semIdx, groupeClasse, cr.jour);
            const l1Ids = pj.lecon1Ids || [];
            const l1LibreOuMemeMat = l1Ids.length === 0 || l1Ids.every(exId => {
                const exObj = baseDonnees.find(b => b.id === exId);
                return getMemeMatiereCle(exObj) === matCle;
            });
            if (l1LibreOuMemeMat && estCreneauAutorisePourLecon(groupeClasse, cr.jour, actSuite, 'lecon1')) {
                if (l1Ids.length > 0) {
                    l1Ids.forEach(decalId => {
                        if (!pj.lecon1Ids.includes(decalId)) pj.lecon1Ids.push(decalId);
                    });
                }
                pj.lecon1Ids = [idSuite];
                break;
            }
        }
    }

    sauvegarderBase();
    sauvegarderConfigQuotidien();
    fermerModal('modalFragmentationLecon');
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    showToast('✂️ Leçon fragmentée en ' + nbParts + ' parties avec notes mémorisées !', 'success');
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 3/4)
// ==========================================

function assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour) {
    assurerStructureConfigQuotidien();
    const cle = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + (groupeClasse || 'CM1-CM2') + '||' + (jour || 'Lundi');
    if (!configQuotidien.plans[cle]) {
        configQuotidien.plans[cle] = {
            estBloque: false,
            motifBloque: '',
            lecon1Ids: [],
            lecon2Ids: [],
            autonomie1Ids: [],
            autonomie2Ids: [],
            planIds: [],
            revisionId: null,
            revisionInfo: null
        };
    }
    return configQuotidien.plans[cle];
}

function getActivitesLieesALecon(leconObj, groupeClasse) {
    if (!leconObj) return [];
    const codeL = (leconObj.leconCode || '').trim().toLowerCase();
    const seqL = (leconObj.sequence || '').trim().toLowerCase();
    const titreL = (leconObj.titre || '').trim().toLowerCase();

    return baseDonnees.filter(a => {
        if (!a || !actCompatibleAvecGroupeClasse(a, groupeClasse)) return false;
        const matchCode = codeL && (
            (a.lecon || '').trim().toLowerCase() === codeL ||
            (a.ressource || '').toLowerCase().includes(codeL)
        );
        const matchSeq = seqL && activiteAppartientASequence(a, leconObj.sequence);
        const matchTitre = titreL && (a.ressource || '').toLowerCase().includes(titreL);
        return Boolean(matchCode || matchSeq || matchTitre);
    });
}

function verifierEtatChronologiqueExercices(activitesLiees) {
    const exos = (activitesLiees || []).filter(a => a && !estLeconProf(a) && !a.estTampon);
    if (exos.length === 0) return { etat: 'AUCUN', exos: [] };
    const sansOrdre = exos.filter(a => !(parseInt(a.ordreExo) > 0));
    const ordresNum = exos.map(a => parseInt(a.ordreExo) || 0).filter(n => n > 0);
    const doublonsOrdre = ordresNum.length !== new Set(ordresNum).size;
    if (sansOrdre.length > 0 || doublonsOrdre) return { etat: 'NON_ORDONNE', exos };
    return { etat: 'OK', exos };
}

function placerLeconDansSemaineJour(per, semIdx, groupeClasse, jour, idActLecon, titreLecon, codeLecon, seqLecon) {
    assurerStructureConfigQuotidien();
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour);
    const actLecon = idActLecon ? baseDonnees.find(b => b.id === idActLecon) : null;

    const titreFinal = (titreLecon || (actLecon ? actLecon.ressource : '') || '').trim();
    if (!titreFinal) {
        showToast('Choisissez ou saisissez une leçon à placer.', 'error');
        return;
    }

    const leconRef = {
        id: 'lec_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        titre: titreFinal,
        matiere: (actLecon ? actLecon.matiere : '') || '',
        sequence: (seqLecon || (actLecon ? actLecon.sequence : '') || '').trim(),
        leconCode: (codeLecon || (actLecon ? actLecon.lecon : '') || '').trim(),
        jourFixe: ''
    };

    if (actLecon) {
        if (groupeClasse === 'CM1-CM2' && jour === 'Mardi' && estMatiereMaths(actLecon) && pj.lecon1Ids.length > 0) {
            if (!pj.lecon2Ids.includes(actLecon.id)) pj.lecon2Ids.push(actLecon.id);
        } else if (!pj.lecon1Ids.includes(actLecon.id)) {
            pj.lecon1Ids.push(actLecon.id);
        }
    }

    const listeOrdre = configQuotidien.ordreLeconsParGroupe[groupeClasse] || [];
    if (!listeOrdre.some(l => l.titre.toLowerCase() === leconRef.titre.toLowerCase() && (l.leconCode || '').toLowerCase() === leconRef.leconCode.toLowerCase())) {
        listeOrdre.push(leconRef);
    }

    const res = completerPlanDepuisLecon(per, semIdx, groupeClasse, jour, leconRef);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();

    if (res.alerteType === 'AUCUN') {
        ouvrirAssistantCreationEtOrdreLecon(per, semIdx, groupeClasse, jour, leconRef, 'AUCUN', []);
    } else if (res.alerteType === 'NON_ORDONNE') {
        ouvrirAssistantCreationEtOrdreLecon(per, semIdx, groupeClasse, jour, leconRef, 'NON_ORDONNE', res.exos);
    } else {
        showToast('✅ Leçon placée et plan complété automatiquement !', 'success');
    }
}

function completerPlanDepuisLecon(per, semIdx, groupeClasse, jour, leconRef) {
    assurerStructureConfigQuotidien();
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour);
    const quotas = configQuotidien.quotasParGroupe[groupeClasse] || { autonomie1: 2, planNiv1: 2, planNiv2: 3, planNiv3: 4 };

    const liees = getActivitesLieesALecon(leconRef, groupeClasse);
    const diag = verifierEtatChronologiqueExercices(liees);

    if (diag.etat === 'AUCUN') return { alerteType: 'AUCUN', exos: [] };

    const exosTries = [...diag.exos].sort((a, b) => (parseInt(a.ordreExo) || 999) - (parseInt(b.ordreExo) || 999));

    const autoChoisis = exosTries.filter(a => {
        if (estSupportAutonomieEtRevisionAuto(a)) return true;
        const t = (a.typeRes || '').toLowerCase();
        return t.includes('scratch') || a.estEvaluation;
    }).slice(0, parseInt(quotas.autonomie1) || 2);

    const maxPlan = Math.max(getLimitePlanApresRecre(per, semIdx, groupeClasse, 3), parseInt(quotas.planNiv2) || 3);
    const planChoisis = exosTries
        .filter(a => !autoChoisis.some(x => x.id === a.id))
        .slice(0, maxPlan);

    autoChoisis.forEach(a => {
        if (!pj.autonomie1Ids.includes(a.id)) pj.autonomie1Ids.push(a.id);
    });
    planChoisis.forEach(a => {
        if (!pj.planIds.includes(a.id)) pj.planIds.push(a.id);
    });

    const dateISO = getDateISODuCreneau(per, semIdx, jour);
    const dateLabel = dateISO ? formaterDateISOEnFR(dateISO) : (per + ' S' + (semIdx + 1) + ' ' + jour);
    [...autoChoisis, ...planChoisis].forEach(a => enregistrerPropositionActivite(groupeClasse, a, dateLabel));

    if (diag.etat === 'NON_ORDONNE') return { alerteType: 'NON_ORDONNE', exos: exosTries };
    return { alerteType: 'OK', exos: exosTries };
}

function ouvrirAssistantCreationEtOrdreLecon(per, semIdx, groupeClasse, jour, leconRef, modeAlerte, exosExistants) {
    let modal = document.getElementById('modalAssistantLeconExos');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalAssistantLeconExos';
        modal.className = 'modal-overlay no-print';
        document.body.appendChild(modal);
    }

    const messageBandeau = (modeAlerte === 'AUCUN')
        ? '<div style="background:#fdedec; border:1px solid #e74c3c; color:#922b21; padding:10px; border-radius:8px; margin-bottom:12px; font-size:12.5px;">' +
            '<strong>⚠️ Aucun atelier ni exercice relié à cette leçon.</strong><br>' +
            'Créez ci-dessous les ateliers et exercices associés à <strong>' + escHTML(leconRef.titre) + '</strong> et définissez leur ordre chronologique.' +
          '</div>'
        : '<div style="background:#fef9e7; border:1px solid #f39c12; color:#7d6608; padding:10px; border-radius:8px; margin-bottom:12px; font-size:12.5px;">' +
            '<strong>⏳ Les exercices reliés à cette leçon n\'ont pas été ordonnés par ordre chronologique.</strong><br>' +
            'Attribuez un numéro d\'ordre (1, 2, 3...) et ajoutez de nouveaux exercices ou ateliers si besoin.' +
          '</div>';

    const rowsExosHtml = (exosExistants || []).map((a, idx) =>
        '<tr data-exo-id="' + a.id + '">' +
            '<td><input type="number" class="asst-ordre-exo" value="' + (parseInt(a.ordreExo) || (idx + 1)) + '" min="1" max="99" style="width:52px; text-align:center;" /></td>' +
            '<td><strong>' + escHTML(a.ressource) + '</strong><br><small style="color:#64748b;">' + escHTML(a.typeRes || 'Exercice') + ' • ' + escHTML(a.niveau || groupeClasse) + '</small></td>' +
            '<td><input type="text" class="asst-r1" value="' + escHTML(a.refNiv1 || a.varianteJaune || '') + '" placeholder="🟢 Niv. 1" style="width:82px;" /></td>' +
            '<td><input type="text" class="asst-r2" value="' + escHTML(a.refNiv2 || a.pageManuel || '') + '" placeholder="🟡 Niv. 2" style="width:82px;" /></td>' +
            '<td><input type="text" class="asst-r3" value="' + escHTML(a.refNiv3 || a.pageOrange || '') + '" placeholder="🟠 Niv. 3" style="width:82px;" /></td>' +
        '</tr>'
    ).join('');

    const optsTypes = Object.keys(imagesParType || {})
        .filter(t => t.toLowerCase() !== 'leçon' && t.toLowerCase() !== 'lecon')
        .map(t => '<option value="' + escHTML(t) + '">' + escHTML(t) + '</option>')
        .join('');

    modal.innerHTML =
        '<div class="modal-card" style="max-width:760px; max-height:90vh; overflow-y:auto;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">🧩 Ateliers &amp; Exercices — ' + escHTML(leconRef.titre) + ' (' + escHTML(groupeClasse) + ')</h3>' +
            messageBandeau +
            (rowsExosHtml
                ? '<table class="table-classique" style="margin-bottom:12px;"><thead><tr><th>Ordre</th><th>Activité existante</th><th>🟢 Niv. 1</th><th>🟡 Niv. 2</th><th>🟠 Niv. 3</th></tr></thead><tbody>' + rowsExosHtml + '</tbody></table>'
                : '') +
            '<div style="background:#f8fbff; border:1px solid #aed6f1; border-radius:8px; padding:10px; margin-bottom:12px;">' +
                '<strong style="font-size:12.5px; color:#1b4f72;">➕ Ajouter un exercice ou un atelier relié à cette leçon :</strong>' +
                '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(120px, 1fr)); gap:6px; margin-top:8px;">' +
                    '<input type="text" id="asstNewTitre" placeholder="Intitulé (ex: Jeu fractions)" />' +
                    '<select id="asstNewType">' + (optsTypes || '<option value="Atelier">Atelier</option><option value="Jeu">Jeu</option><option value="Anton">Anton</option><option value="Fichier">Fichier</option>') + '</select>' +
                    '<input type="number" id="asstNewOrdre" min="1" max="99" value="' + ((exosExistants ? exosExistants.length : 0) + 1) + '" placeholder="Ordre" />' +
                    '<input type="text" id="asstNewR1" placeholder="🟢 Niv. 1" />' +
                    '<input type="text" id="asstNewR2" placeholder="🟡 Niv. 2" />' +
                    '<input type="text" id="asstNewR3" placeholder="🟠 Niv. 3" />' +
                '</div>' +
                '<button type="button" class="btn-action" style="margin-top:8px; padding:5px 10px; font-size:12px;" onclick="ajouterExoDepuisAssistantLecon(\'' + escJS(per) + '\',' + semIdx + ',\'' + escJS(groupeClasse) + '\',\'' + escJS(jour) + '\',\'' + escJS(leconRef.titre) + '\',\'' + escJS(leconRef.leconCode || '') + '\',\'' + escJS(leconRef.sequence || '') + '\',\'' + escJS(leconRef.matiere || '') + '\',\'' + modeAlerte + '\')">➕ Ajouter cet exercice / atelier</button>' +
            '</div>' +
            '<div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">' +
                '<button type="button" class="btn-valid" style="flex:1; padding:9px;" onclick="validerOrdreEtCompleterPlanLecon(\'' + escJS(per) + '\',' + semIdx + ',\'' + escJS(groupeClasse) + '\',\'' + escJS(jour) + '\',\'' + escJS(leconRef.titre) + '\',\'' + escJS(leconRef.leconCode || '') + '\',\'' + escJS(leconRef.sequence || '') + '\')">💾 Valider l\'ordre &amp; Compléter le plan</button>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalAssistantLeconExos\')">Plus tard</button>' +
            '</div>' +
        '</div>';
    modal.style.display = 'flex';
}

function ajouterExoDepuisAssistantLecon(per, semIdx, groupeClasse, jour, titreLecon, codeLecon, seqLecon, matiereLecon, modeAlerte) {
    const titreExo = (document.getElementById('asstNewTitre')?.value || '').trim();
    if (!titreExo) {
        showToast('Saisissez l’intitulé de l’exercice ou de l’atelier.', 'error');
        return;
    }
    const typeRes = document.getElementById('asstNewType')?.value || 'Atelier';
    const ordreExo = parseInt(document.getElementById('asstNewOrdre')?.value) || 1;
    const r1 = (document.getElementById('asstNewR1')?.value || '').trim();
    const r2 = (document.getElementById('asstNewR2')?.value || '').trim();
    const r3 = (document.getElementById('asstNewR3')?.value || '').trim();
    const nivStr = (groupeClasse === 'CM1-CM2') ? 'CM1, CM2' : groupeClasse;
    const matFinale = matiereLecon || (document.getElementById('inputMatiere')?.value || '').trim() || 'Mathématiques';

    const newId = 'act_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
    baseDonnees.push({
        id: newId,
        matiere: matFinale,
        sequence: seqLecon || titreLecon,
        lecon: codeLecon,
        competence: '',
        ressource: titreExo,
        typeRes,
        symbole: typeRes.toLowerCase() === 'atelier' ? calculerProchainSymboleAtelier(matFinale, nivStr, typeRes) : '',
        personnes: '',
        pageManuel: r2,
        pageOrange: r3,
        varianteJaune: r1,
        refNiv1: r1,
        refNiv2: r2,
        refNiv3: r3,
        ordreExo,
        periode: per,
        difficulte: 0,
        niveau: nivStr,
        visuel: calculerCouleurAutomatique(matFinale, nivStr, typeRes),
        estEvaluation: false,
        estLecon: false
    });

    sauvegarderBase();
    const leconObj = { titre: titreLecon, leconCode: codeLecon, sequence: seqLecon, matiere: matFinale };
    const lieesMaj = getActivitesLieesALecon(leconObj, groupeClasse).filter(a => !estLeconProf(a) && !a.estTampon);
    ouvrirAssistantCreationEtOrdreLecon(per, semIdx, groupeClasse, jour, leconObj, modeAlerte, lieesMaj);
    showToast('➕ « ' + titreExo + ' » ajouté (ordre #' + ordreExo + ') !', 'success');
}

function validerOrdreEtCompleterPlanLecon(per, semIdx, groupeClasse, jour, titreLecon, codeLecon, seqLecon) {
    document.querySelectorAll('#modalAssistantLeconExos tbody tr[data-exo-id]').forEach((tr, idx) => {
        const idExo = tr.getAttribute('data-exo-id');
        const act = baseDonnees.find(b => b.id === idExo);
        if (!act) return;
        act.ordreExo = parseInt(tr.querySelector('.asst-ordre-exo')?.value) || (idx + 1);
        const r1 = (tr.querySelector('.asst-r1')?.value || '').trim();
        const r2 = (tr.querySelector('.asst-r2')?.value || '').trim();
        const r3 = (tr.querySelector('.asst-r3')?.value || '').trim();
        act.refNiv1 = r1; act.varianteJaune = r1;
        act.refNiv2 = r2; act.pageManuel = r2;
        act.refNiv3 = r3; act.pageOrange = r3;
    });

    sauvegarderBase();
    fermerModal('modalAssistantLeconExos');

    const leconObj = { titre: titreLecon, leconCode: codeLecon, sequence: seqLecon };
    completerPlanDepuisLecon(per, semIdx, groupeClasse, jour, leconObj);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('✅ Ordre enregistré et plan de travail complété !', 'success');
}

function calculerRevisionJour(groupeClasse, indexGlobalSeance) {
    assurerStructureConfigQuotidien();
    const cfg = configQuotidien.revisionsCfg || { minSemaines: 1, maxSemaines: 10, jusquaFinAnnee: true, alternerMathsFrancais: true, maxRepropositionsAutonomie: 4 };
    const minS = Math.max(1, parseInt(cfg.minSemaines) || 1);
    const maxS = cfg.jusquaFinAnnee ? 52 : Math.max(minS, parseInt(cfg.maxSemaines) || 10);

    const ordreLecons = configQuotidien.ordreLeconsParGroupe[groupeClasse] || [];
    if (ordreLecons.length === 0) return null;

    const veutMaths = cfg.alternerMathsFrancais ? (indexGlobalSeance % 2 === 1) : null;
    const candidates = [];

    for (let i = 0; i < ordreLecons.length; i++) {
        const lec = ordreLecons[i];
        if (!lec || lec.posSeance === undefined || lec.posSeance >= indexGlobalSeance) continue;
        const ecartSeances = indexGlobalSeance - lec.posSeance;
        const ecartSemaines = Math.max(1, Math.round(ecartSeances / 4));
        if (ecartSemaines < minS || ecartSemaines > maxS) continue;

        const estMath = estMatiereMaths(lec.matiere || lec.titre);
        if (veutMaths !== null && estMath !== veutMaths) continue;

        const exosAssocies = baseDonnees.filter(a => {
            if (!a || estLeconProf(a)) return false;
            if (!actCompatibleAvecGroupeClasse(a, groupeClasse)) return false;
            const estEligible = Boolean(a.pourRevision) || estSupportAutonomieEtRevisionAuto(a);
            if (!estEligible) return false;
            if (!peutEncoreProposerActivite(groupeClasse, a, true)) return false;

            const codeL = (lec.leconCode || '').trim().toLowerCase();
            const seqL = (lec.sequence || '').trim().toLowerCase();
            const matchCode = codeL && ((a.lecon || '').trim().toLowerCase() === codeL || (a.ressource || '').toLowerCase().includes(codeL));
            const matchSeq = seqL && activiteAppartientASequence(a, lec.sequence);
            return matchCode || matchSeq;
        });

        if (exosAssocies.length > 0) {
            exosAssocies.sort((a, b) => getNbPropositionsActivite(groupeClasse, a.id) - getNbPropositionsActivite(groupeClasse, b.id));
            candidates.push({ act: exosAssocies[0], ecartSemaines });
        }
    }

    if (candidates.length === 0) return null;
    const pick = candidates[indexGlobalSeance % candidates.length];
    const nbSuiv = getNbPropositionsActivite(groupeClasse, pick.act.id) + 1;
    return {
        idAct: pick.act.id,
        ecartSemaines: pick.ecartSemaines,
        label: 'Révision (' + nbSuiv + '/' + getMaxRepropositionsAutonomie() + ', vu il y a ' + pick.ecartSemaines + ' sem.) : ' + pick.act.ressource
    };
}

function remplirSemaineOuPeriodeAutomatiquement(portee, per, semIdx, groupeClasse) {
    assurerStructureConfigQuotidien();
    assurerStructureProgPeriodes();
    assurerStructureLimitesEtLecons();

    const semsCibles = (portee === 'periode')
        ? (progPeriodesData.periodes[per]?.semaines || []).map((_, idx) => idx)
        : [parseInt(semIdx) || 0];

    const ordreLecons = [...(configQuotidien.ordreLeconsParGroupe[groupeClasse] || [])];
    let nbRemplis = 0;

    semsCibles.forEach((sIdx, loopIdx) => {
        JOURS_SEMAINE_PROF.forEach((jour, jIdx) => {
            const dateISO = getDateISODuCreneau(per, sIdx, jour);
            const bloque = estDateBloquee(dateISO);
            const pj = assurerPlanQuotidienExiste(per, sIdx, groupeClasse, jour);
            if (bloque) {
                pj.estBloque = true;
                pj.motifBloque = bloque.motif;
                return;
            }
            pj.estBloque = false;

            if (!pj.lecon1Ids || pj.lecon1Ids.length === 0) {
                const idxLec = ordreLecons.findIndex(lec => {
                    const actCandidat = baseDonnees.find(b => b && estLeconProf(b) && actCompatibleAvecGroupeClasse(b, groupeClasse) && (
                        (lec.leconCode && (b.lecon || '').toLowerCase() === lec.leconCode.toLowerCase()) ||
                        (lec.titre && (b.ressource || '').toLowerCase().includes(lec.titre.toLowerCase()))
                    ));
                    return estCreneauAutorisePourLecon(groupeClasse, jour, actCandidat || lec, 'lecon1');
                });

                if (idxLec > -1) {
                    const lecChoisie = ordreLecons.splice(idxLec, 1)[0];
                    lecChoisie.posSeance = loopIdx * 4 + jIdx;
                    const actLec = baseDonnees.find(b => b && estLeconProf(b) && actCompatibleAvecGroupeClasse(b, groupeClasse) && (
                        (lecChoisie.leconCode && (b.lecon || '').toLowerCase() === lecChoisie.leconCode.toLowerCase()) ||
                        (lecChoisie.titre && (b.ressource || '').toLowerCase().includes(lecChoisie.titre.toLowerCase()))
                    ));
                    if (actLec) {
                        pj.lecon1Ids = [actLec.id];
                        completerPlanDepuisLecon(per, sIdx, groupeClasse, jour, lecChoisie);
                        nbRemplis++;
                    }
                }
            }

            if (groupeClasse === 'CM1-CM2' && jour === 'Mardi' && (!pj.lecon2Ids || pj.lecon2Ids.length === 0)) {
                const idxMath = ordreLecons.findIndex(lec => {
                    const actCandidat = baseDonnees.find(b => b && estLeconProf(b) && actCompatibleAvecGroupeClasse(b, groupeClasse) && (
                        (lec.leconCode && (b.lecon || '').toLowerCase() === lec.leconCode.toLowerCase()) ||
                        (lec.titre && (b.ressource || '').toLowerCase().includes(lec.titre.toLowerCase()))
                    ));
                    return estCreneauAutorisePourLecon(groupeClasse, jour, actCandidat || lec, 'lecon2');
                });
                if (idxMath > -1) {
                    const lecMath = ordreLecons.splice(idxMath, 1)[0];
                    const actMath = baseDonnees.find(b => b && estLeconProf(b) && actCompatibleAvecGroupeClasse(b, groupeClasse) && (
                        (lecMath.leconCode && (b.lecon || '').toLowerCase() === lecMath.leconCode.toLowerCase()) ||
                        (lecMath.titre && (b.ressource || '').toLowerCase().includes(lecMath.titre.toLowerCase()))
                    ));
                    if (actMath) {
                        pj.lecon2Ids = [actMath.id];
                        completerPlanDepuisLecon(per, sIdx, groupeClasse, jour, lecMath);
                    }
                }
            }

            if (configQuotidien.quotasParGroupe[groupeClasse]?.inclureRevision !== false && !pj.revisionId) {
                const rev = calculerRevisionJour(groupeClasse, (sIdx * 4) + jIdx);
                if (rev) {
                    pj.revisionId = rev.idAct;
                    pj.revisionInfo = rev;
                    const actRev = baseDonnees.find(b => b.id === rev.idAct);
                    if (actRev) enregistrerPropositionActivite(groupeClasse, actRev, dateISO ? formaterDateISOEnFR(dateISO) : '');
                }
            }
        });
    });

    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('⚡ ' + nbRemplis + ' créneau(x) complété(s) automatiquement !', 'success');
}

function retirerActivitePlanQuotidien(per, semIdx, groupe, jour, champListe, idAct) {
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    if (Array.isArray(pj[champListe])) {
        pj[champListe] = pj[champListe].filter(id => id !== idAct);
    }
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function afficherInterfacePlansQuotidiens() {
    let zone = document.getElementById('zonePlansQuotidiensParNiveau');
    const contProg = document.getElementById('contenuProgrammation');
    if (!zone && contProg && contProg.parentElement) {
        zone = document.createElement('div');
        zone.id = 'zonePlansQuotidiensParNiveau';
        zone.className = 'card-panel';
        contProg.parentElement.insertBefore(zone, contProg.parentElement.firstChild);
    }
    if (!zone) return;

    assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();
    assurerStructureLimitesEtLecons();
    assurerStructureFragmentationLecons();

    const per = progPeriodesData.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    const groupe = configQuotidien.groupeActif || 'CM1-CM2';
    const jour = configQuotidien.jourActif || 'Lundi';
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    const revCfg = configQuotidien.revisionsCfg;
    const limCfg = configQuotidien.limitesPlanApresRecre;
    const valLimActuelle = getLimitePlanApresRecre(per, semIdx, groupe, 2);

    const optionsSemainesPer = (progPeriodesData.periodes[per]?.semaines || []).map((s, idx) =>
        '<option value="' + idx + '" ' + (idx === semIdx ? 'selected' : '') + '>Semaine ' + (idx + 1) + (s.dateDebut ? ' (' + s.dateDebut + ')' : '') + '</option>'
    ).join('');

    const leconsDispoBase = baseDonnees.filter(a => a && estLeconProf(a) && actCompatibleAvecGroupeClasse(a, groupe));
    const optsLeconsBase = '<option value="">-- Choisir une leçon de la base --</option>' +
        leconsDispoBase.map(l => '<option value="' + l.id + '" data-titre="' + escHTML(l.ressource) + '" data-code="' + escHTML(l.lecon || '') + '" data-seq="' + escHTML(l.sequence || '') + '">' + escHTML(l.ressource) + (l.lecon ? ' [' + escHTML(l.lecon) + ']' : '') + '</option>').join('');

    const rendreListeIds = (ids, champListe, estLeconBloc = false) => {
        if (!Array.isArray(ids) || ids.length === 0) {
            return '<small style="color:#64748b;">Aucun élément placé.</small>';
        }
        return ids.map(idA => {
            const a = baseDonnees.find(b => b.id === idA);
            if (!a) return '';
            const nbProp = getNbPropositionsActivite(groupe, a.id);
            const badgeAuto = estSupportAutonomieEtRevisionAuto(a)
                ? ' <span style="background:#eef6ff; color:#1e3a8a; border:1px solid #93c5fd; border-radius:4px; padding:0 5px; font-size:10.5px;">Autonomie/Rév (' + nbProp + '/' + getMaxRepropositionsAutonomie() + ')</span>'
                : '';

            let controlsLecon = '';
            if (estLeconBloc) {
                const etatAct = getEtatLeconSeance(per, semIdx, groupe, jour, a.id);
                controlsLecon =
                    '<select style="margin-left:6px; font-size:11px; padding:2px 4px;" onchange="definirEtatLeconSeance(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + jour + '\',\'' + a.id + '\', this.value)">' +
                        '<option value="en_cours" ' + (etatAct === 'en_cours' ? 'selected' : '') + '>⏳ À faire</option>' +
                        '<option value="terminee" ' + (etatAct === 'terminee' ? 'selected' : '') + '>✅ Terminée</option>' +
                        '<option value="non_faite" ' + (etatAct === 'non_faite' ? 'selected' : '') + '>↪️ Non faite (reporter)</option>' +
                        '<option value="non_finie" ' + (etatAct === 'non_finie' ? 'selected' : '') + '>✂️ Non finie (fragmenter)</option>' +
                    '</select>' +
                    '<button type="button" class="filter-btn" style="margin-left:4px; padding:1px 6px; font-size:11px;" onclick="ouvrirModalFragmentationLecon(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + jour + '\',\'' + a.id + '\', ' + (a.nbFragmentsTotal || 2) + ')">✂️ Découper</button>' +
                    (a.noteFragmentation ? '<div style="font-size:11px; color:#1e3a8a; margin-top:2px;">📝 <em>' + escHTML(a.noteFragmentation) + '</em></div>' : '');
            }

            return '<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:4px 6px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:4px; background:#ffffff;">' +
                '<div><strong>' + escHTML(a.ressource) + '</strong> <small style="color:#64748b;">(' + escHTML(a.typeRes || '') + ')</small>' + badgeAuto + controlsLecon + '</div>' +
                '<button type="button" class="btn-remove" style="padding:1px 6px; font-size:11px;" onclick="retirerActivitePlanQuotidien(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + jour + '\',\'' + champListe + '\',\'' + a.id + '\')">✖</button>' +
            '</div>';
        }).join('');
    };

    const limPlanAffiche = getLimitePlanApresRecre(per, semIdx, groupe, 2);

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h2 style="margin:0; color:#1b4f72;">🗓️ Plans Quotidiens par Niveau — ' + escHTML(groupe) + ' (' + escHTML(per) + ' • Semaine ' + (semIdx + 1) + ' • ' + escHTML(jour) + ')</h2>' +
            '<div style="display:flex; gap:4px; flex-wrap:wrap;">' +
                PERIODES_LISTE.map(p => '<button type="button" class="filter-btn ' + (p === per ? 'active' : '') + '" onclick="progPeriodesData.periodeActiveDash=\'' + p + '\'; progPeriodesData.semaineIndexDash=0; sauvegarderProgPeriodes(); afficherInterfacePlansQuotidiens();">' + p + '</button>').join('') +
            '</div>' +
        '</div>' +

        '<div class="toolbar-row">' +
            GROUPES_CLASSE.map(g => '<button type="button" class="filter-btn ' + (g === groupe ? 'active' : '') + '" onclick="configQuotidien.groupeActif=\'' + g + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">👥 ' + g + '</button>').join('') +
            '<span style="margin:0 6px;">|</span>' +
            JOURS_SEMAINE_PROF.map(j => '<button type="button" class="filter-btn ' + (j === jour ? 'active' : '') + '" onclick="configQuotidien.jourActif=\'' + j + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">' + j + (j === 'Mardi' && groupe !== 'CP' ? ' (Ortho' + (groupe === 'CM1-CM2' ? ' + Maths' : '') + ')' : '') + '</button>').join('') +
        '</div>' +

        '<div style="background:#f8fafc; border:1px solid #d0d7de; border-radius:8px; padding:10px; margin-bottom:10px; font-size:12px;">' +
            '<div style="display:flex; flex-wrap:wrap; gap:14px; align-items:center; margin-bottom:8px;">' +
                '<div>🎲 <strong>Max propositions (Jeux, Anton, Ateliers) :</strong> ' +
                    '<input type="number" min="1" max="30" value="' + (revCfg.maxRepropositionsAutonomie ?? 4) + '" onchange="configQuotidien.revisionsCfg.maxRepropositionsAutonomie=Math.max(1,parseInt(this.value)||4); sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();" style="width:52px;" /> fois max' +
                '</div>' +
                '<div>✏️ <strong>Max exercices Plan de travail (après récré) :</strong> ' +
                    '<select onchange="definirLimitePlanApresRecre(this.value, \'' + per + '\', ' + semIdx + ', document.getElementById(\'inpLimitePlanApresRecre\').value)">' +
                        '<option value="periode" ' + (limCfg.mode === 'periode' ? 'selected' : '') + '>Par période (' + per + ')</option>' +
                        '<option value="semaine" ' + (limCfg.mode === 'semaine' ? 'selected' : '') + '>Par semaine (S' + (semIdx + 1) + ')</option>' +
                    '</select> ' +
                    '<input type="number" id="inpLimitePlanApresRecre" min="1" max="20" value="' + valLimActuelle + '" onchange="definirLimitePlanApresRecre(\'' + limCfg.mode + '\', \'' + per + '\', ' + semIdx + ', this.value)" style="width:52px;" /> ex. max' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">' +
                '<button type="button" class="btn-action" style="padding:5px 9px; font-size:11.5px;" onclick="remplirSemaineOuPeriodeAutomatiquement(\'semaine\', \'' + per + '\', ' + semIdx + ', \'' + groupe + '\')">⚡ Remplir la semaine</button>' +
                '<button type="button" class="filter-btn" style="padding:5px 9px; font-size:11.5px;" onclick="remplirSemaineOuPeriodeAutomatiquement(\'periode\', \'' + per + '\', ' + semIdx + ', \'' + groupe + '\')">📅 Remplir la période ' + per + '</button>' +
                '<button type="button" class="filter-btn" style="padding:5px 9px; font-size:11.5px;" onclick="reinitialiserCompteursAutonomiePeriode(\'' + groupe + '\')">🔄 Reset compteurs jeux/ateliers</button>' +
            '</div>' +
        '</div>' +

        '<div style="background:#eff6ff; border:1px solid #93c5fd; border-radius:8px; padding:10px; margin-bottom:12px;">' +
            '<div style="font-weight:bold; font-size:12.5px; color:#1e3a8a; margin-bottom:6px;">📌 Placer une leçon de la période (' + escHTML(per) + ') &amp; compléter automatiquement le plan :</div>' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
                '<select id="selSemPlacementLecon" onchange="progPeriodesData.semaineIndexDash=parseInt(this.value)||0; sauvegarderProgPeriodes(); afficherInterfacePlansQuotidiens();" style="font-size:12px;">' + optionsSemainesPer + '</select>' +
                '<select id="selJourPlacementLecon" onchange="configQuotidien.jourActif=this.value; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();" style="font-size:12px;">' +
                    JOURS_SEMAINE_PROF.map(j => '<option value="' + j + '" ' + (j === jour ? 'selected' : '') + '>' + j + '</option>').join('') +
                '</select>' +
                '<select id="selLeconBasePlacement" style="flex:1; min-width:180px; font-size:12px;" onchange="const op=this.options[this.selectedIndex]; if(op&&op.value){ document.getElementById(\'inpTitreLeconPlacement\').value=op.dataset.titre||\'\'; document.getElementById(\'inpCodeLeconPlacement\').value=op.dataset.code||\'\'; document.getElementById(\'inpSeqLeconPlacement\').value=op.dataset.seq||\'\'; }">' + optsLeconsBase + '</select>' +
                '<input type="text" id="inpTitreLeconPlacement" placeholder="Ou titre de leçon..." style="min-width:140px; font-size:12px;" />' +
                '<input type="text" id="inpCodeLeconPlacement" placeholder="Code (ex: N7)" style="width:72px; font-size:12px;" />' +
                '<input type="hidden" id="inpSeqLeconPlacement" />' +
                '<button type="button" class="btn-valid" style="padding:5px 10px; font-size:12px;" onclick="placerLeconDansSemaineJour(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + jour + '\', document.getElementById(\'selLeconBasePlacement\').value, document.getElementById(\'inpTitreLeconPlacement\').value, document.getElementById(\'inpCodeLeconPlacement\').value, document.getElementById(\'inpSeqLeconPlacement\').value)">➕ Placer &amp; Compléter</button>' +
            '</div>' +
        '</div>' +

        '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:10px;">' +
            '<div class="dash-card" style="background:#f8fbff;">' +
                '<h4 style="margin-top:0; color:#1b4f72;">👩‍🏫 Leçon 1 (et Leçon 2 mardi CM)</h4>' +
                rendreListeIds(pj.lecon1Ids, 'lecon1Ids', true) +
                (groupe === 'CM1-CM2' && jour === 'Mardi' ? '<hr style="border:none; border-top:1px dashed #cbd5e1; margin:6px 0;"><strong>➕ Leçon 2 (Maths CM mardi) :</strong>' + rendreListeIds(pj.lecon2Ids, 'lecon2Ids', true) : '') +
            '</div>' +
            '<div class="dash-card" style="background:#f4fbf7;">' +
                '<h4 style="margin-top:0; color:#1e6f50;">🎲 Autonomie (Jeux, Anton, Ateliers)</h4>' +
                rendreListeIds(pj.autonomie1Ids, 'autonomie1Ids', false) +
            '</div>' +
            '<div class="dash-card" style="background:#fffdf7;">' +
                '<h4 style="margin-top:0; color:#7d6608;">✏️ Plan de travail (après la récréation — max ' + limPlanAffiche + ' ex.)</h4>' +
                rendreListeIds((pj.planIds || []).slice(0, limPlanAffiche), 'planIds', false) +
                ((pj.planIds || []).length > limPlanAffiche ? '<small style="color:#d35400;">⚠️ ' + ((pj.planIds.length) - limPlanAffiche) + ' exercice(s) en réserve au-delà de la limite.</small>' : '') +
            '</div>' +
            '<div class="dash-card" style="background:#f5f3ff;">' +
                '<h4 style="margin-top:0; color:#5b21b6;">🔁 Révision espacée du jour</h4>' +
                (pj.revisionInfo ? '<div style="font-size:12.5px; font-weight:600;">' + escHTML(pj.revisionInfo.label) + '</div>' : '<small style="color:#64748b;">Aucune révision programmée sur ce jour.</small>') +
            '</div>' +
        '</div>';
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 4/4)
// ==========================================

// ==========================================
// IMPRESSION QUOTIDIENNE (4 FICHES PAR PAGE A4)
// ==========================================
function genererHtmlFicheQuotidienneEleve(eleve, per, semIdx, jour) {
    assurerStructureEleve(eleve);
    const groupe = getGroupeClassePourNiveau(eleve.niveau);
    const nivParc = getNiveauParcoursEleve(eleve);
    const labelParc = getLabelParcoursNiveau(nivParc);
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    const dateISO = getDateISODuCreneau(per, semIdx, jour);
    const dateFR = dateISO ? formaterDateISOEnFR(dateISO) : (per + ' — Semaine ' + (parseInt(semIdx) + 1));

    const quotaMaxPlan = getLimitePlanApresRecre(per, semIdx, groupe, nivParc);
    const idsPlanLimites = (pj.planIds || []).slice(0, quotaMaxPlan);

    const rendreItemsPrint = (ids) => {
        if (!Array.isArray(ids) || ids.length === 0) return '<div style="color:#94a3b8; font-style:italic;">—</div>';
        return ids.map(idA => {
            const a = baseDonnees.find(b => b.id === idA);
            if (!a) return '';
            const infos = getInfosActivitePourEleve(a, eleve);
            const icone = imagesParType[a.typeRes] || '📌';
            return '<div style="display:flex; align-items:center; justify-content:space-between; gap:4px; padding:2px 0; border-bottom:1px dotted #e2e8f0;">' +
                '<span>☐ ' + icone + ' <strong>' + escHTML(a.ressource) + '</strong> ' + infos.badgeLivre + '</span>' +
            '</div>';
        }).join('');
    };

    const actRev = pj.revisionId ? baseDonnees.find(b => b.id === pj.revisionId) : null;
    const infosRev = actRev ? getInfosActivitePourEleve(actRev, eleve) : null;

    return '<div class="fiche-quotidienne-card" style="border:1.5px solid #1b4f72; border-radius:8px; padding:8px 10px; background:#ffffff; display:flex; flex-direction:column; justify-content:space-between; height:100%;">' +
        '<div>' +
            '<div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1.5px solid #1b4f72; padding-bottom:4px; margin-bottom:6px;">' +
                '<div><strong style="font-size:1.08em; color:#1b4f72;">' + escHTML(eleve.nom) + '</strong> <span style="font-size:0.88em; color:#475569;">(' + escHTML(eleve.niveau) + ' • ' + labelParc + ')</span></div>' +
                '<div style="font-size:0.85em; font-weight:700; color:#1e293b;">' + escHTML(jour) + ' ' + escHTML(dateFR) + '</div>' +
            '</div>' +
            '<div style="margin-bottom:5px;">' +
                '<div style="font-weight:700; color:#1b4f72; font-size:0.86em;">👩‍🏫 Leçon(s) du jour :</div>' +
                rendreItemsPrint([...(pj.lecon1Ids || []), ...(pj.lecon2Ids || [])]) +
            '</div>' +
            '<div style="margin-bottom:5px;">' +
                '<div style="font-weight:700; color:#1e6f50; font-size:0.86em;">🎲 Autonomie (Jeux, Anton, Ateliers) :</div>' +
                rendreItemsPrint(pj.autonomie1Ids || []) +
            '</div>' +
            '<div style="margin-bottom:5px;">' +
                '<div style="font-weight:700; color:#7d6608; font-size:0.86em;">✏️ Plan de travail (après la récréation) :</div>' +
                rendreItemsPrint(idsPlanLimites) +
            '</div>' +
            (actRev
                ? '<div><div style="font-weight:700; color:#5b21b6; font-size:0.86em;">🔁 Révision espacée :</div>' +
                  '<div>☐ ' + (imagesParType[actRev.typeRes] || '🔁') + ' <strong>' + escHTML(actRev.ressource) + '</strong> ' + (infosRev ? infosRev.badgeLivre : '') + '</div></div>'
                : '') +
        '</div>' +
        '<div style="border-top:1px dashed #cbd5e1; padding-top:3px; margin-top:4px; font-size:0.8em; color:#64748b; display:flex; justify-content:space-between;">' +
            '<span>Bilan : 😊 Bien réussi   😐 À revoir</span>' +
            '<span>Signature :</span>' +
        '</div>' +
    '</div>';
}

function rafraichirFicheImpression() {
    const zone = document.getElementById('zoneFichesImpression');
    if (!zone) return;
    assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();

    const per = progPeriodesData.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    const jour = configQuotidien.jourActif || 'Lundi';
    const dateISO = getDateISODuCreneau(per, semIdx, jour);
    const choix = document.getElementById('selectEleveImpression')?.value || 'TOUS_ELEVES';
    const taillePt = parseFloat(configImpression.taillePolice) || 11;

    let listeEleves = getElevesTries(false);
    if (choix.startsWith('GROUPE_')) {
        const gCible = choix.replace('GROUPE_', '');
        listeEleves = listeEleves.filter(e => getGroupeClassePourNiveau(e.niveau) === gCible);
    } else if (choix !== 'TOUS_ELEVES') {
        listeEleves = listeEleves.filter(e => e.id === choix);
    }

    const presents = listeEleves.filter(e => !estEleveAbsentCeJour(e, dateISO, jour, 'matin'));

    if (presents.length === 0) {
        zone.innerHTML = '<div class="empty-state"><p>Aucun élève présent à imprimer pour ce créneau.</p></div>';
        return;
    }

    let pagesHtml = '';
    for (let i = 0; i < presents.length; i += 4) {
        const lot = presents.slice(i, i + 4);
        pagesHtml +=
            '<div class="plan-eleve-page" style="display:grid; grid-template-columns:1fr 1fr; grid-template-rows:1fr 1fr; gap:6mm; height:278mm; font-size:' + taillePt + 'pt; margin-bottom:12px;">' +
                lot.map(el => genererHtmlFicheQuotidienneEleve(el, per, semIdx, jour)).join('') +
            '</div>';
    }
    zone.innerHTML = pagesHtml;
}

function changementEleveImpression() {
    rafraichirFicheImpression();
}

function modifierTaillePoliceImpression(delta) {
    const inp = document.getElementById('printInputTaillePolice');
    if (!inp) return;
    const nv = Math.max(6, Math.min(22, (parseFloat(inp.value) || 11) + delta));
    inp.value = nv;
    sauvegarderConfigImpression();
}

// ==========================================
// BASE DE DONNÉES (AJOUT, ÉDITION, FILTRES & GROUPES)
// ==========================================
function calculerCouleurAutomatique(matiere, niveau, typeRes) {
    const m = normaliserTexteMatiere(matiere);
    const n = (niveau || '').toUpperCase();
    if (m.includes('francais') || m.includes('grammaire') || m.includes('conjugaison') || m.includes('orthographe') || m.includes('lexique')) {
        if (n.includes('CP')) return '#c8e6c9';
        if (n.includes('CE1')) return '#bbdefb';
        if (n.includes('CE2')) return '#fff9c4';
        if (n.includes('CM1')) return '#ffe0b2';
        return '#e1bee7';
    }
    if (m.includes('math')) return '#e0f2fe';
    return '#f1f5f9';
}

function calculerProchainSymboleAtelier(matiere, niveau, typeRes) {
    const existants = baseDonnees.filter(a => (a.typeRes || '').toLowerCase() === (typeRes || '').toLowerCase());
    return 'A' + (existants.length + 1);
}

function getNiveauxCochesFormulaire(selector = '.cb-niveau-form') {
    return Array.from(document.querySelectorAll(selector + ':checked')).map(cb => cb.value);
}

function verifierNiveauxCMFormSimple() {}
function gererCocheEstLeconSimple(estCoche) {
    const selType = document.getElementById('selectTypeRessource');
    if (estCoche && selType) selType.value = 'Leçon';
}

function ajouterTagSequenceSimple() {
    const inp = document.getElementById('inputSequencePickerSimple');
    const val = (inp?.value || '').trim();
    if (!val) return;
    if (!tagsSeqSimpleTemp.includes(val)) tagsSeqSimpleTemp.push(val);
    inp.value = '';
    rendreTagsFormulaireSimple();
}

function ajouterTagCompetenceSimple() {
    const inp = document.getElementById('inputCompetencePickerSimple');
    const val = (inp?.value || '').trim();
    if (!val) return;
    if (!tagsCompSimpleTemp.includes(val)) tagsCompSimpleTemp.push(val);
    inp.value = '';
    rendreTagsFormulaireSimple();
}

function rendreTagsFormulaireSimple() {
    const zSeq = document.getElementById('tagsSequencesSimple');
    const zComp = document.getElementById('tagsCompetencesSimple');
    const hSeq = document.getElementById('inputSequence');
    const hComp = document.getElementById('inputCompetence');
    if (zSeq) {
        zSeq.innerHTML = tagsSeqSimpleTemp.map((t, i) => '<span class="seq-tag-pill">' + escHTML(t) + ' <span class="comp-tag-remove" onclick="tagsSeqSimpleTemp.splice(' + i + ',1); rendreTagsFormulaireSimple();">×</span></span>').join('');
    }
    if (zComp) {
        zComp.innerHTML = tagsCompSimpleTemp.map((t, i) => '<span class="comp-tag-pill">' + escHTML(t) + ' <span class="comp-tag-remove" onclick="tagsCompSimpleTemp.splice(' + i + ',1); rendreTagsFormulaireSimple();">×</span></span>').join('');
    }
    if (hSeq) hSeq.value = tagsSeqSimpleTemp.join(' | ');
    if (hComp) hComp.value = tagsCompSimpleTemp.join(' | ');
}

function enregistrerActiviteBase() {
    const matiere = (document.getElementById('inputMatiere')?.value || '').trim();
    const seqPicker = (document.getElementById('inputSequencePickerSimple')?.value || '').trim();
    if (seqPicker && !tagsSeqSimpleTemp.includes(seqPicker)) tagsSeqSimpleTemp.push(seqPicker);
    const compPicker = (document.getElementById('inputCompetencePickerSimple')?.value || '').trim();
    if (compPicker && !tagsCompSimpleTemp.includes(compPicker)) tagsCompSimpleTemp.push(compPicker);

    const sequence = tagsSeqSimpleTemp.join(' | ');
    const competence = tagsCompSimpleTemp.join(' | ');
    const lecon = (document.getElementById('inputLecon')?.value || '').trim();
    const ressource = (document.getElementById('inputRessource')?.value || '').trim();
    const typeRes = document.getElementById('selectTypeRessource')?.value || 'Atelier';
    const symbole = (document.getElementById('inputSymbole')?.value || '').trim();
    const personnes = (document.getElementById('inputPersonnes')?.value || '').trim();
    const refNiv2 = (document.getElementById('inputPageManuel')?.value || '').trim();
    const refNiv3 = (document.getElementById('inputPageOrange')?.value || '').trim();
    const refNiv1 = (document.getElementById('inputVarianteJaune')?.value || '').trim();
    const pageProf = (document.getElementById('inputPageProf')?.value || '').trim();
    const lienExterne = (document.getElementById('inputLienExterne')?.value || '').trim();
    const periode = document.getElementById('selectPeriodeForm')?.value || '';
    const difficulte = parseInt(document.getElementById('selectDifficulte')?.value) || 0;
    const visuel = document.getElementById('selectCouleurRapide')?.value || '';
    const imageAct = (document.getElementById('inputImageAct')?.value || '').trim();
    const estLecon = Boolean(document.getElementById('cbEstLecon')?.checked) || typeRes.toLowerCase() === 'leçon';
    const estEvaluation = !estLecon && Boolean(document.getElementById('cbEstEvaluation')?.checked);
    const nivArr = getNiveauxCochesFormulaire('.cb-niveau-form');
    const niveau = nivArr.length > 0 ? nivArr.join(', ') : 'CP';

    if (!ressource && !competence) {
        showToast('Saisissez au moins un intitulé ou une compétence.', 'error');
        return;
    }

    const payload = {
        matiere, sequence, lecon, competence, ressource: ressource || competence,
        typeRes, symbole, personnes, pageManuel: refNiv2, pageOrange: refNiv3, varianteJaune: refNiv1,
        refNiv1, refNiv2, refNiv3, pageProf, lienExterne, periode, difficulte,
        niveau, visuel: visuel || calculerCouleurAutomatique(matiere, niveau, typeRes),
        imageAct, estEvaluation, estLecon
    };

    if (idEditionBase) {
        const idx = baseDonnees.findIndex(a => a.id === idEditionBase);
        if (idx > -1) {
            baseDonnees[idx] = { ...baseDonnees[idx], ...payload };
            if (periode) programmations[idEditionBase] = periode;
        }
        idEditionBase = null;
        const btnAnn = document.getElementById('btnAnnulerEditBase');
        if (btnAnn) btnAnn.style.display = 'none';
        const titreF = document.getElementById('titreFormulaireBase');
        if (titreF) titreF.textContent = '➕ Ajouter ou modifier une activité / une leçon';
        showToast('✅ Activité mise à jour !', 'success');
    } else {
        const newId = 'act_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        baseDonnees.push({ id: newId, ...payload });
        if (periode) programmations[newId] = periode;
        showToast('✅ Activité ajoutée à la base !', 'success');
    }

    annulerEditionBase(false);
    sauvegarderProgrammations();
    postEditGlobal();
}

function editerActiviteBase(idAct) {
    const a = baseDonnees.find(x => x.id === idAct);
    if (!a) return;
    idEditionBase = idAct;
    document.getElementById('inputMatiere').value = a.matiere || '';
    document.getElementById('inputLecon').value = a.lecon || '';
    document.getElementById('inputRessource').value = a.ressource || '';
    document.getElementById('selectTypeRessource').value = a.typeRes || 'Atelier';
    document.getElementById('inputSymbole').value = a.symbole || '';
    document.getElementById('inputPersonnes').value = a.personnes || '';
    document.getElementById('inputPageManuel').value = a.refNiv2 || a.pageManuel || '';
    document.getElementById('inputPageOrange').value = a.refNiv3 || a.pageOrange || '';
    document.getElementById('inputVarianteJaune').value = a.refNiv1 || a.varianteJaune || '';
    document.getElementById('inputPageProf').value = a.pageProf || '';
    document.getElementById('inputLienExterne').value = a.lienExterne || '';
    document.getElementById('selectPeriodeForm').value = a.periode || programmations[a.id] || '';
    document.getElementById('selectDifficulte').value = String(a.difficulte || '');
    document.getElementById('inputImageAct').value = a.imageAct || '';
    document.getElementById('cbEstEvaluation').checked = Boolean(a.estEvaluation);
    document.getElementById('cbEstLecon').checked = Boolean(a.estLecon);

    tagsSeqSimpleTemp = (a.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
    tagsCompSimpleTemp = (a.competence || '').split('|').map(s => s.trim()).filter(Boolean);
    rendreTagsFormulaireSimple();

    const nivs = (a.niveau || '').split(',').map(n => n.trim());
    document.querySelectorAll('.cb-niveau-form').forEach(cb => {
        cb.checked = nivs.includes(cb.value);
    });

    const btnAnn = document.getElementById('btnAnnulerEditBase');
    if (btnAnn) btnAnn.style.display = 'inline-block';
    const titreF = document.getElementById('titreFormulaireBase');
    if (titreF) titreF.textContent = '✏️ Modifier : ' + a.ressource;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function annulerEditionBase(resetMsg = true) {
    idEditionBase = null;
    ['inputMatiere', 'inputLecon', 'inputRessource', 'inputSymbole', 'inputPersonnes', 'inputPageManuel', 'inputPageOrange', 'inputVarianteJaune', 'inputPageProf', 'inputLienExterne', 'inputImageAct', 'inputSequencePickerSimple', 'inputCompetencePickerSimple'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    tagsSeqSimpleTemp = [];
    tagsCompSimpleTemp = [];
    rendreTagsFormulaireSimple();
    const cbEval = document.getElementById('cbEstEvaluation');
    const cbLec = document.getElementById('cbEstLecon');
    if (cbEval) cbEval.checked = false;
    if (cbLec) cbLec.checked = false;
    const btnAnn = document.getElementById('btnAnnulerEditBase');
    if (btnAnn) btnAnn.style.display = 'none';
    const titreF = document.getElementById('titreFormulaireBase');
    if (titreF && resetMsg) titreF.textContent = '➕ Ajouter ou modifier une activité / une leçon';
}

function supprimerActiviteBase(idAct) {
    if (!confirm('Supprimer cette activité de la base ?')) return;
    baseDonnees = baseDonnees.filter(a => a.id !== idAct);
    delete programmations[idAct];
    sauvegarderProgrammations();
    postEditGlobal();
    showToast('🗑️ Activité supprimée.', 'info');
}

function viderBase() {
    if (!confirm('Vider toute la base de données ? (Une sauvegarde automatique sera enregistrée avant).')) return;
    enregistrerSnapshotAuto(true);
    baseDonnees = [];
    programmations = {};
    sauvegarderProgrammations();
    postEditGlobal();
    showToast('🧹 Base vidée.', 'info');
}

function filtrerBaseMatiere(val) { filtreMatiereBase = val || 'Toutes'; afficherBase(); }
function filtrerBaseSequence(val) { filtreSequenceBase = val || 'Toutes'; afficherBase(); }
function filtrerBaseType(val) { filtreTypeBase = val || 'Tous'; afficherBase(); }

function cocherToutBase(etat) {
    document.querySelectorAll('.cb-row-base').forEach(cb => { cb.checked = etat; });
    majBarreActionGroupeeBase();
}

function majBarreActionGroupeeBase() {
    const coches = Array.from(document.querySelectorAll('.cb-row-base:checked'));
    const barre = document.getElementById('barreActionGroupeeBase');
    const nbEl = document.getElementById('nbAteliersCochesBase');
    if (nbEl) nbEl.textContent = coches.length;
    if (barre) barre.style.display = coches.length > 0 ? 'block' : 'none';
}

function appliquerModificationGroupeeBase() {
    const ids = Array.from(document.querySelectorAll('.cb-row-base:checked')).map(cb => cb.value);
    if (ids.length === 0) return;
    const nvType = document.getElementById('bulkSelectType')?.value || '';
    const nvMat = (document.getElementById('bulkInputMatiere')?.value || '').trim();
    const nvSeq = (document.getElementById('bulkInputSequence')?.value || '').trim();
    const nvPer = document.getElementById('bulkSelectPeriode')?.value || '';
    const nvEt = document.getElementById('bulkSelectEtoiles')?.value || '';

    baseDonnees.forEach(a => {
        if (!ids.includes(a.id)) return;
        if (nvType) {
            a.typeRes = nvType;
            a.estLecon = nvType.toLowerCase() === 'leçon';
        }
        if (nvMat) a.matiere = nvMat;
        if (nvSeq) a.sequence = nvSeq;
        if (nvPer === 'VIDER') {
            a.periode = '';
            delete programmations[a.id];
        } else if (nvPer) {
            a.periode = nvPer;
            programmations[a.id] = nvPer;
        }
        if (nvEt !== '') a.difficulte = parseInt(nvEt) || 0;
    });

    sauvegarderProgrammations();
    postEditGlobal();
    showToast('✅ ' + ids.length + ' élément(s) mis à jour !', 'success');
}

function supprimerSelectionGroupeeBase() {
    const ids = Array.from(document.querySelectorAll('.cb-row-base:checked')).map(cb => cb.value);
    if (ids.length === 0 || !confirm('Supprimer ' + ids.length + ' élément(s) sélectionné(s) ?')) return;
    baseDonnees = baseDonnees.filter(a => !ids.includes(a.id));
    ids.forEach(id => delete programmations[id]);
    sauvegarderProgrammations();
    postEditGlobal();
    showToast('🗑️ Sélection supprimée.', 'info');
}

function afficherBase() {
    const tbody = document.getElementById('tableBaseDonnees');
    if (!tbody) return;

    const rech = (document.getElementById('inputRechercheBase')?.value || '').trim().toLowerCase();
    const filtres = baseDonnees.filter(a => {
        if (filtreNiveauBase !== 'Tous' && !(a.niveau || '').includes(filtreNiveauBase)) return false;
        if (filtreMatiereBase !== 'Toutes' && (a.matiere || '') !== filtreMatiereBase) return false;
        if (filtreSequenceBase !== 'Toutes' && !activiteAppartientASequence(a, filtreSequenceBase)) return false;
        if (filtreTypeBase !== 'Tous' && (a.typeRes || '') !== filtreTypeBase) return false;
        if (rech) {
            const blob = [a.matiere, a.sequence, a.lecon, a.competence, a.ressource, a.typeRes, a.niveau].join(' ').toLowerCase();
            if (!blob.includes(rech)) return false;
        }
        return true;
    });

    const cpt = document.getElementById('compteurBaseAffichee');
    if (cpt) cpt.textContent = filtres.length;

    tbody.innerHTML = filtres.map(a => {
        const per = a.periode || programmations[a.id] || '';
        let badgesNiv123 = '';
        if (a.refNiv1 || a.varianteJaune) badgesNiv123 += '<span style="background:#e6f4ea; color:#1e6f50; padding:1px 5px; border-radius:4px; font-size:10.5px;">🟢 N1: ' + escHTML(a.refNiv1 || a.varianteJaune) + '</span> ';
        if (a.refNiv2 || a.pageManuel) badgesNiv123 += '<span style="background:#fef9e7; color:#7d6608; padding:1px 5px; border-radius:4px; font-size:10.5px;">🟡 N2: ' + escHTML(a.refNiv2 || a.pageManuel) + '</span> ';
        if (a.refNiv3 || a.pageOrange) badgesNiv123 += '<span style="background:#fdebd0; color:#9c640c; padding:1px 5px; border-radius:4px; font-size:10.5px;">🟠 N3: ' + escHTML(a.refNiv3 || a.pageOrange) + '</span> ';
        const badgeAuto = estSupportAutonomieEtRevisionAuto(a)
            ? '<span style="background:#eef6ff; color:#1e3a8a; border:1px solid #93c5fd; border-radius:4px; padding:1px 5px; font-size:10.5px;">🎲 Autonomie/Rév</span>'
            : '';

        return '<tr style="background:' + (a.visuel || '#ffffff') + '33;">' +
            '<td style="text-align:center;"><input type="checkbox" class="cb-row-base" value="' + a.id + '" onchange="majBarreActionGroupeeBase()" /></td>' +
            '<td><strong>' + escHTML(a.niveau || '') + '</strong></td>' +
            '<td><strong>' + escHTML(per || '—') + '</strong></td>' +
            '<td><div>' + escHTML(a.matiere || '') + '</div><small style="color:#64748b;">' + escHTML(a.sequence || '') + (a.lecon ? ' [' + escHTML(a.lecon) + ']' : '') + '</small></td>' +
            '<td><small>' + escHTML(a.competence || '') + '</small></td>' +
            '<td><strong>' + escHTML(a.ressource || '') + '</strong>' + (a.ordreExo ? ' <small style="color:#1b4f72;">(#' + a.ordreExo + ')</small>' : '') + '<div>' + badgesNiv123 + badgeAuto + '</div>' + (a.noteFragmentation ? '<div><small style="color:#1e3a8a;">✂️ ' + escHTML(a.noteFragmentation) + '</small></div>' : '') + '</td>' +
            '<td>' + (imagesParType[a.typeRes] || '📌') + ' ' + escHTML(a.typeRes || '') + '</td>' +
            '<td>' + escHTML(a.personnes || '') + '</td>' +
            '<td>' + escHTML(a.symbole || '') + '</td>' +
            '<td style="white-space:nowrap;">' +
                '<button type="button" class="filter-btn" onclick="editerActiviteBase(\'' + a.id + '\')">✏️</button> ' +
                '<button type="button" class="btn-remove" onclick="supprimerActiviteBase(\'' + a.id + '\')">🗑️</button>' +
            '</td>' +
        '</tr>';
    }).join('');
}

// ==========================================
// PROGRAMMATION PAR PÉRIODE, TABLEAU DE BORD, ÉTIQUETTES, MATRICE, BILAN & SAUVEGARDE
// ==========================================
function afficherProgrammation() {
    afficherInterfacePlansQuotidiens();
    const cont = document.getElementById('contenuProgrammation');
    if (!cont) return;

    const niv = document.getElementById('selectNiveauProg')?.value || 'Tous';
    const mat = document.getElementById('selectMatiereProg')?.value || 'Toutes';
    const per = document.getElementById('selectPeriodeProg')?.value || 'Toutes';

    const items = baseDonnees.filter(a => {
        const p = a.periode || programmations[a.id] || 'Non_affecte';
        if (niv !== 'Tous' && !(a.niveau || '').includes(niv)) return false;
        if (mat !== 'Toutes' && (a.matiere || '') !== mat) return false;
        if (per !== 'Toutes' && p !== per) return false;
        return true;
    });

    if (items.length === 0) {
        cont.innerHTML = '<div class="empty-state"><p>Aucune activité sur ce filtre de programmation.</p></div>';
        return;
    }

    cont.innerHTML = '<table class="table-classique"><thead><tr><th>Période</th><th>Niveau</th><th>Matière</th><th>Séquence / Leçon</th><th>Activité</th><th>Ordre</th></tr></thead><tbody>' +
        items.map(a => {
            const p = a.periode || programmations[a.id] || '';
            return '<tr>' +
                '<td>' +
                    PERIODES_LISTE.map(px => '<button type="button" class="prog-pill ' + (p === px ? 'active' : '') + '" onclick="affecterPeriodeActivite(\'' + a.id + '\',\'' + px + '\')">' + px + '</button>').join('') +
                '</td>' +
                '<td><strong>' + escHTML(a.niveau || '') + '</strong></td>' +
                '<td>' + escHTML(a.matiere || '') + '</td>' +
                '<td>' + escHTML(a.sequence || '') + (a.lecon ? ' [' + escHTML(a.lecon) + ']' : '') + '</td>' +
                '<td><strong>' + escHTML(a.ressource || '') + '</strong></td>' +
                '<td><input type="number" min="1" max="99" value="' + (parseInt(a.ordreExo) || '') + '" placeholder="#" style="width:52px;" onchange="const act=baseDonnees.find(x=>x.id===\'' + a.id + '\'); if(act){act.ordreExo=parseInt(this.value)||0; sauvegarderBase();}" /></td>' +
            '</tr>';
        }).join('') +
        '</tbody></table>';
}

function affecterPeriodeActivite(idAct, per) {
    const a = baseDonnees.find(x => x.id === idAct);
    if (!a) return;
    a.periode = per;
    programmations[idAct] = per;
    sauvegarderProgrammations();
    sauvegarderBase();
    afficherProgrammation();
    afficherBase();
}

function toggleAfficherArchives() {
    afficherArchivesDash = !afficherArchivesDash;
    const btn = document.getElementById('btnToggleArchivesDash');
    if (btn) btn.textContent = afficherArchivesDash ? '🙈 Masquer les archives' : '👁️ Voir les archives';
    rafraichirDashboard();
}

function viderArchives() {
    if (!confirm('Supprimer définitivement tous les élèves archivés ?')) return;
    archivesEleves = [];
    sauvegarderArchives();
    rafraichirDashboard();
    showToast('🧹 Archives vidées.', 'info');
}

function ajouterNoteATravaillerEleve(idEl) {
    const el = eleves.find(e => e.id === idEl);
    const inp = document.getElementById('inpNoteEleve_' + idEl);
    const txt = (inp?.value || '').trim();
    if (!el || !txt) return;
    assurerStructureEleve(el);
    el.notesATravailler.push({
        id: 'note_' + Date.now(),
        texte: txt,
        date: new Date().toISOString().slice(0, 10),
        resolu: false
    });
    inp.value = '';
    sauvegarderEleves();
    rafraichirDashboard();
    if (typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
}

function basculerResolutionNoteEleve(idEl, idNote) {
    const el = eleves.find(e => e.id === idEl);
    if (!el) return;
    const n = (el.notesATravailler || []).find(x => x.id === idNote);
    if (n) n.resolu = !n.resolu;
    sauvegarderEleves();
    rafraichirDashboard();
    if (typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
}

function rafraichirDashboard() {
    const cont = document.getElementById('dashboardContent');
    if (!cont) return;
    const actifs = getElevesTries(false);

    let html = '<div class="card-panel"><h3 style="margin-top:0; color:#1b4f72;">📝 Notes élèves (« À retravailler avec… ») &amp; Suivi rapide</h3>' +
        '<div class="dashboard-grid">' +
        actifs.map(e => {
            assurerStructureEleve(e);
            const notes = e.notesATravailler || [];
            return '<div class="dash-card">' +
                '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">' +
                    '<strong>' + escHTML(e.nom) + ' (' + escHTML(e.niveau) + ')</strong>' +
                    '<span style="font-size:11.5px;">' + getLabelParcoursNiveau(getNiveauParcoursEleve(e)) + '</span>' +
                '</div>' +
                '<div style="display:flex; gap:4px; margin-bottom:6px;">' +
                    '<input type="text" id="inpNoteEleve_' + e.id + '" placeholder="À retravailler..." style="flex:1; font-size:12px;" onkeydown="if(event.key===\'Enter\') ajouterNoteATravaillerEleve(\'' + e.id + '\')" />' +
                    '<button type="button" class="btn-action" style="padding:4px 8px;" onclick="ajouterNoteATravaillerEleve(\'' + e.id + '\')">➕</button>' +
                '</div>' +
                (notes.length === 0
                    ? '<small style="color:#64748b;">Aucune note.</small>'
                    : notes.map(n =>
                        '<div style="font-size:12px; display:flex; align-items:center; justify-content:space-between; gap:4px; padding:2px 0; text-decoration:' + (n.resolu ? 'line-through' : 'none') + '; opacity:' + (n.resolu ? '0.6' : '1') + ';">' +
                            '<label style="cursor:pointer;"><input type="checkbox" ' + (n.resolu ? 'checked' : '') + ' onchange="basculerResolutionNoteEleve(\'' + e.id + '\',\'' + n.id + '\')" /> ' + escHTML(n.texte) + '</label>' +
                        '</div>'
                    ).join('')) +
            '</div>';
        }).join('') +
        '</div></div>';

    if (afficherArchivesDash) {
        html += '<div class="card-panel"><h3 style="margin-top:0;">🎒 Élèves archivés (' + archivesEleves.length + ')</h3>' +
            (archivesEleves.length === 0
                ? '<p style="color:#64748b;">Aucun élève archivé.</p>'
                : '<ul>' + archivesEleves.map(a => '<li><strong>' + escHTML(a.nom) + '</strong> (' + escHTML(a.niveau) + ' — archivé le ' + escHTML(a.archiveDate || '') + ')</li>').join('') + '</ul>') +
            '</div>';
    }
    cont.innerHTML = html;
}

function afficherChoixEtiquettes() {
    const cont = document.getElementById('listeChoixEtiquettes');
    if (!cont) return;
    const niv = document.getElementById('selectNiveauEtiquettes')?.value || 'Tous';
    const mat = document.getElementById('selectMatiereEtiquettes')?.value || 'Toutes';
    const typ = document.getElementById('selectTypeEtiquettes')?.value || 'Tous';

    const liste = baseDonnees.filter(a => {
        if (niv !== 'Tous' && !(a.niveau || '').includes(niv)) return false;
        if (mat !== 'Toutes' && (a.matiere || '') !== mat) return false;
        if (typ !== 'Tous' && (a.typeRes || '') !== typ) return false;
        return true;
    });

    cont.innerHTML = '<div style="display:flex; flex-wrap:wrap; gap:6px; max-height:180px; overflow-y:auto; padding:6px; border:1px solid #e2e8f0; border-radius:6px;">' +
        liste.map(a =>
            '<label style="font-size:12px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:3px 8px; cursor:pointer;">' +
                '<input type="checkbox" class="cb-etiq-item" value="' + a.id + '" checked onchange="genererApercuEtiquettes()" /> ' +
                escHTML(a.ressource) + ' (' + escHTML(a.niveau || '') + ')' +
            '</label>'
        ).join('') +
        '</div>';
    genererApercuEtiquettes();
}

function cocherToutesEtiquettes(etat) {
    document.querySelectorAll('.cb-etiq-item').forEach(cb => { cb.checked = etat; });
    genererApercuEtiquettes();
}

function genererApercuEtiquettes() {
    const cont = document.getElementById('printEtiquettesContainer');
    if (!cont) return;
    const cols = parseInt(document.getElementById('etiqColsInput')?.value) || 3;
    const larg = parseFloat(document.getElementById('etiqLargeurInput')?.value) || 66;
    const haut = parseFloat(document.getElementById('etiqHauteurInput')?.value) || 33.8;
    const fontPt = parseFloat(document.getElementById('etiqFontInput')?.value) || 10.5;
    const border = document.getElementById('cbEtiqShowBorder')?.checked ? '1px solid #94a3b8' : 'none';

    cont.style.gridTemplateColumns = 'repeat(' + cols + ', ' + larg + 'mm)';
    cont.style.gap = '2mm';

    const ids = Array.from(document.querySelectorAll('.cb-etiq-item:checked')).map(cb => cb.value);
    cont.innerHTML = ids.map(idA => {
        const a = baseDonnees.find(b => b.id === idA);
        if (!a) return '';
        return '<div class="etiquette-item" style="width:' + larg + 'mm; height:' + haut + 'mm; font-size:' + fontPt + 'pt; border:' + border + '; background:' + (a.visuel || '#ffffff') + ';">' +
            '<div style="font-size:0.75em; font-weight:700;">' + escHTML(a.niveau || '') + ' • ' + escHTML(a.matiere || '') + '</div>' +
            '<div style="font-weight:700;">' + (imagesParType[a.typeRes] || '📌') + ' ' + escHTML(a.ressource || '') + '</div>' +
            '<div style="font-size:0.75em;">' + escHTML(a.sequence || '') + (a.symbole ? ' • ' + escHTML(a.symbole) : '') + '</div>' +
        '</div>';
    }).join('');
}

function lancerImpressionEtiquettes() {
    genererApercuEtiquettes();
    window.print();
}

function afficherMatrice() {
    const cont = document.getElementById('conteneurMatrice');
    if (!cont) return;
    cont.innerHTML = '<div class="card-panel"><h2 style="margin-top:0; color:#1b4f72;">📌 Repères des parcours &amp; supports</h2>' +
        '<p><strong>Parcours élèves :</strong> 🟢 Niveau 1 (allégé/guidé) • 🟡 Niveau 2 (standard) • 🟠 Niveau 3 (approfondi)</p>' +
        '<p><strong>Autonomie &amp; Révisions automatiques :</strong> Les 🎲 Jeux, 📱 Anton et 🧩 Ateliers sont proposés automatiquement en autonomie et en révisions espacées jusqu’à <strong>' + getMaxRepropositionsAutonomie() + '</strong> fois.</p>' +
        '</div>';
}

function genererBilanEleve() {
    const cont = document.getElementById('conteneurBilanEleve');
    const idEl = document.getElementById('selectEleveBilan')?.value || idEleveCourant;
    const el = eleves.find(e => e.id === idEl);
    if (!cont) return;
    if (!el) {
        cont.innerHTML = '<div class="empty-state"><p>Sélectionnez un élève pour afficher son bilan.</p></div>';
        return;
    }
    assurerStructureEleve(el);
    cont.innerHTML = '<div class="card-panel">' +
        '<h2 style="margin-top:0; color:#1b4f72;">📝 Bilan de ' + escHTML(el.nom) + ' (' + escHTML(el.niveau) + ' — ' + getLabelParcoursNiveau(getNiveauParcoursEleve(el)) + ')</h2>' +
        '<h4>Notes à retravailler :</h4>' +
        ((el.notesATravailler || []).length === 0
            ? '<p style="color:#64748b;">Aucune note enregistrée.</p>'
            : '<ul>' + el.notesATravailler.map(n => '<li>' + (n.resolu ? '✅ ' : '📝 ') + escHTML(n.texte) + ' <small>(' + escHTML(n.date || '') + ')</small></li>').join('') + '</ul>') +
    '</div>';
}

function exporterBilanEdulivret() {
    const idEl = document.getElementById('selectEleveBilan')?.value || idEleveCourant;
    const el = eleves.find(e => e.id === idEl);
    const zone = document.getElementById('zoneExportEdulivret');
    const ta = document.getElementById('textareaExportLSU');
    if (!el || !zone || !ta) return;
    const notesTxt = (el.notesATravailler || []).map(n => '- ' + n.texte + (n.resolu ? ' (acquis)' : ' (à poursuivre)')).join('\n');
    ta.value = 'Bilan ' + el.nom + ' (' + el.niveau + ' - ' + getLabelParcoursNiveau(getNiveauParcoursEleve(el)) + ') :\n' + (notesTxt || 'Parcours régulier et satisfaisant.');
    zone.style.display = 'block';
    ta.select();
    showToast('📋 Texte de bilan prêt à copier !', 'success');
}

function exporterSauvegardeJSON() {
    const data = {
        version: '2026.12',
        dateExport: new Date().toISOString(),
        baseDonnees,
        eleves,
        archivesEleves,
        programmations,
        progPeriodesData,
        configQuotidien,
        configImpression,
        imagesParType
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'classe-unique-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('💾 Sauvegarde JSON exportée !', 'success');
}

function restaurerSauvegarde() {
    document.getElementById('inputFichierJson')?.click();
}

function restaurerFichierJSON(event) {
    const file = event.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        importerObjetSauvegarde(e.target?.result || '');
    };
    reader.readAsText(file);
}

function restaurerDepuisTexteColle() {
    const txt = (document.getElementById('textareaJsonSecours')?.value || '').trim();
    if (!txt) return;
    importerObjetSauvegarde(txt);
}

function importerObjetSauvegarde(jsonStr) {
    try {
        const obj = JSON.parse(jsonStr);
        if (Array.isArray(obj.baseDonnees)) baseDonnees = obj.baseDonnees;
        if (Array.isArray(obj.eleves)) eleves = obj.eleves;
        if (Array.isArray(obj.archivesEleves)) archivesEleves = obj.archivesEleves;
        if (obj.programmations && typeof obj.programmations === 'object') programmations = obj.programmations;
        if (obj.progPeriodesData) progPeriodesData = obj.progPeriodesData;
        if (obj.configQuotidien) configQuotidien = obj.configQuotidien;
        if (obj.configImpression) configImpression = obj.configImpression;
        if (obj.imagesParType) imagesParType = obj.imagesParType;

        sauvegarderBase();
        sauvegarderEleves();
        sauvegarderArchives();
        sauvegarderProgrammations();
        sauvegarderProgPeriodes();
        sauvegarderConfigQuotidien();
        postEditGlobal();
        showToast('📥 Données restaurées avec succès !', 'success');
    } catch (err) {
        showToast('❌ Fichier ou texte JSON invalide.', 'error');
    }
}

function enregistrerSnapshotAuto(force = false) {
    try {
        const snaps = chargerJSONLocal(STORAGE_KEYS.SNAPSHOTS, []);
        const now = Date.now();
        if (!force && snaps.length > 0 && (now - snaps[0].ts) < 10 * 60 * 1000) return;
        snaps.unshift({
            ts: now,
            date: new Date().toLocaleString('fr-FR'),
            nbBase: baseDonnees.length,
            nbEleves: eleves.length,
            data: { baseDonnees, eleves, archivesEleves, programmations, progPeriodesData, configQuotidien }
        });
        sauvegarderJSONLocal(STORAGE_KEYS.SNAPSHOTS, snaps.slice(0, 5));
    } catch (e) {}
}

function viderCacheApplication() {
    if ('caches' in window) {
        caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => {
            showToast('🧹 Cache PWA vidé.', 'success');
        });
    }
}

function appliquerThemeVisuel(theme) {
    document.body.classList.remove('theme-pastel', 'theme-doodles', 'theme-nature');
    if (theme && theme !== 'classique') document.body.classList.add('theme-' + theme);
    localStorage.setItem(STORAGE_KEYS.THEME, theme || 'classique');
}


// ==========================================
// SYNCHRONISATION FIREBASE REALTIME DATABASE — NŒUD CLASSE_DATA
// ==========================================
const FIREBASE_CONFIG_CLASSE = {
    apiKey: "AIzaSyBN-GsWg5HphzZf3cabo0PHPiRbVDo5j98",
    authDomain: "gestionclasse-cc401.firebaseapp.com",
    databaseURL: "https://gestionclasse-cc401-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "gestionclasse-cc401",
    storageBucket: "gestionclasse-cc401.firebasestorage.app",
    messagingSenderId: "830662649874",
    appId: "1:830662649874:web:94c6ab5928a492dfc150cb"
};

const FIREBASE_CHEMIN_CLASSE = "classe_data";
let firebaseDbRef = null;
let synchronisationFirebaseActive = false;
let timerSynchroFirebase = null;

function majStatutFirebaseUI(texte, couleur = "#475569") {
    const el = document.getElementById("statutFirebase");
    if (!el) return;
    el.textContent = texte;
    el.style.color = couleur;
}

function normaliserListeFirebase(val) {
    if (Array.isArray(val)) return val.filter(Boolean);
    if (val && typeof val === "object") {
        return Object.keys(val)
            .sort((a, b) => (isNaN(a) || isNaN(b)) ? String(a).localeCompare(String(b)) : Number(a) - Number(b))
            .map(k => val[k])
            .filter(Boolean);
    }
    return [];
}

function trouverObjetDonneesClasse(raw) {
    if (!raw || typeof raw !== "object") return null;

    // Cas 1 : les clés attendues sont directement présentes dans l'objet
    if (
        raw.baseDonnees !== undefined ||
        raw.eleves !== undefined ||
        raw.configQuotidien !== undefined ||
        raw.progPeriodesData !== undefined ||
        raw.programmations !== undefined
    ) {
        return raw;
    }

    // Cas 2 : un sous-objet (ex. un compte ou un identifiant de classe) contient les données
    for (const cle of Object.keys(raw)) {
        const sous = raw[cle];
        if (sous && typeof sous === "object" && (
            sous.baseDonnees !== undefined ||
            sous.eleves !== undefined ||
            sous.configQuotidien !== undefined ||
            sous.progPeriodesData !== undefined ||
            sous.programmations !== undefined
        )) {
            return sous;
        }
    }

    return raw;
}

function appliquerDonneesRecuesFirebase(rawData) {
    const source = trouverObjetDonneesClasse(rawData);
    if (!source || typeof source !== "object") return false;
    let aChange = false;

    if (source.baseDonnees !== undefined) {
        baseDonnees = normaliserListeFirebase(source.baseDonnees);
        sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
        aChange = true;
    }
    if (source.eleves !== undefined) {
        eleves = normaliserListeFirebase(source.eleves);
        eleves.forEach(assurerStructureEleve);
        sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
        aChange = true;
    }
    if (source.archivesEleves !== undefined) {
        archivesEleves = normaliserListeFirebase(source.archivesEleves);
        sauvegarderJSONLocal(STORAGE_KEYS.ARCHIVES, archivesEleves);
        aChange = true;
    }
    if (source.programmations && typeof source.programmations === "object") {
        programmations = source.programmations;
        sauvegarderJSONLocal(STORAGE_KEYS.PROG, programmations);
        aChange = true;
    }
    if (source.progPeriodesData && typeof source.progPeriodesData === "object") {
        progPeriodesData = source.progPeriodesData;
        assurerStructureProgPeriodes();
        sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData);
        aChange = true;
    }
    if (source.configQuotidien && typeof source.configQuotidien === "object") {
        configQuotidien = source.configQuotidien;
        assurerStructureConfigQuotidien();
        sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien);
        aChange = true;
    }
    if (source.configImpression && typeof source.configImpression === "object") {
        configImpression = source.configImpression;
        sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression);
        aChange = true;
    }
    if (source.imagesParType && typeof source.imagesParType === "object") {
        imagesParType = source.imagesParType;
        sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType);
        aChange = true;
    }

    if (aChange && typeof postEditGlobal === "function") {
        postEditGlobal();
    }
    return aChange;
}

function initialiserFirebaseClasse() {
    try {
        if (!window.firebase) {
            majStatutFirebaseUI("⚠️ SDK Firebase non chargé", "#c0392b");
            return;
        }
        if (!firebase.apps.length) {
            firebase.initializeApp(FIREBASE_CONFIG_CLASSE);
        }
        firebaseDbRef = firebase.database().ref(FIREBASE_CHEMIN_CLASSE);
        synchronisationFirebaseActive = true;
        majStatutFirebaseUI("☁️ Lecture de classe_data...", "#2980b9");
        chargerDepuisFirebase();
    } catch (err) {
        majStatutFirebaseUI("⚠️ Erreur connexion Firebase", "#c0392b");
    }
}

function pousserVersFirebaseMaintenant() {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    const payload = {
        updatedAt: new Date().toISOString(),
        baseDonnees,
        eleves,
        archivesEleves,
        programmations,
        progPeriodesData,
        configQuotidien,
        configImpression,
        imagesParType
    };
    firebaseDbRef.update(payload)
        .then(() => {
            majStatutFirebaseUI("☁️ Synchronisé (" + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ")", "#1e8449");
        })
        .catch((err) => {
            console.error("Erreur écriture Firebase :", err);
            majStatutFirebaseUI("⚠️ Échec envoi Firebase", "#c0392b");
        });
}

function sauvegarderVersFirebase() {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    clearTimeout(timerSynchroFirebase);
    timerSynchroFirebase = setTimeout(pousserVersFirebaseMaintenant, 600);
}

function chargerDepuisFirebase() {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    majStatutFirebaseUI("☁️ Chargement de classe_data...", "#2980b9");

    firebaseDbRef.once("value")
        .then((snap) => {
            const data = snap.val();
            console.log("Contenu classe_data :", data);

            if (!data) {
                majStatutFirebaseUI("☁️ Nœud classe_data vide", "#2980b9");
                return;
            }

            const ok = appliquerDonneesRecuesFirebase(data);
            if (ok) {
                majStatutFirebaseUI("☁️ Données restaurées (" + baseDonnees.length + " act., " + eleves.length + " élèves)", "#1e8449");
                showToast("☁️ Données de classe_data restaurées !", "success");
            } else {
                const sousCles = typeof data === "object" ? Object.keys(data).join(", ") : typeof data;
                majStatutFirebaseUI("☁️ Clés dans classe_data : " + sousCles, "#2980b9");
            }
        })
        .catch((err) => {
            console.error("Erreur lecture classe_data :", err);
            majStatutFirebaseUI("⚠️ Lecture refusée : " + (err && err.code ? err.code : "règles/réseau"), "#c0392b");
        });
}
// ==========================================
// NAVIGATION, LISTES DÉROULANTES & INITIALISATION GLOBALE
// ==========================================
function majSelectsEtDatalists() {
    const matieres = [...new Set(baseDonnees.map(a => a.matiere).filter(Boolean))].sort();
    const sequences = [...new Set(baseDonnees.flatMap(a => (a.sequence || '').split('|').map(s => s.trim())).filter(Boolean))].sort();
    const competences = [...new Set(baseDonnees.flatMap(a => (a.competence || '').split('|').map(s => s.trim())).filter(Boolean))].sort();
    const types = Object.keys(imagesParType || TYPES_DEFAUT);

    const dlMat = document.getElementById('listeMatieresConnues');
    if (dlMat) dlMat.innerHTML = matieres.map(m => '<option value="' + escHTML(m) + '"></option>').join('');
    const dlSeq = document.getElementById('listeSequencesConnues');
    if (dlSeq) dlSeq.innerHTML = sequences.map(s => '<option value="' + escHTML(s) + '"></option>').join('');
    const dlComp = document.getElementById('listeCompetencesConnues');
    if (dlComp) dlComp.innerHTML = competences.map(c => '<option value="' + escHTML(c) + '"></option>').join('');

    const selType = document.getElementById('selectTypeRessource');
    if (selType) selType.innerHTML = types.map(t => '<option value="' + escHTML(t) + '">' + (imagesParType[t] || '') + ' ' + escHTML(t) + '</option>').join('');

    const bulkType = document.getElementById('bulkSelectType');
    if (bulkType) bulkType.innerHTML = '<option value="">-- Support --</option>' + types.map(t => '<option value="' + escHTML(t) + '">' + escHTML(t) + '</option>').join('');

    ['selectFiltreMatiereBase', 'selectMatiereProg', 'selectMatiereEtiquettes'].forEach(id => {
        const s = document.getElementById(id);
        if (s) s.innerHTML = '<option value="Toutes">Toutes matières</option>' + matieres.map(m => '<option value="' + escHTML(m) + '">' + escHTML(m) + '</option>').join('');
    });

    const sSeqBase = document.getElementById('selectFiltreSequenceBase');
    if (sSeqBase) sSeqBase.innerHTML = '<option value="Toutes">Toutes séquences</option>' + sequences.map(sq => '<option value="' + escHTML(sq) + '">' + escHTML(sq) + '</option>').join('');

    ['selectFiltreTypeBase', 'selectTypeEtiquettes'].forEach(id => {
        const s = document.getElementById(id);
        if (s) s.innerHTML = '<option value="Tous">Tous supports</option>' + types.map(t => '<option value="' + escHTML(t) + '">' + escHTML(t) + '</option>').join('');
    });

    const barreNiv = document.getElementById('barreFiltresNiveauxBase');
    if (barreNiv) {
        barreNiv.innerHTML = ['Tous', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(n =>
            '<button type="button" class="filter-btn ' + (filtreNiveauBase === n ? 'active' : '') + '" onclick="filtreNiveauBase=\'' + n + '\'; afficherBase(); majSelectsEtDatalists();">' + n + '</button>'
        ).join('');
    }
}

function postEditGlobal() {
    sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
    majSelectsEtDatalists();
    majListeEleves();
    afficherBase();
    afficherProgrammation();
    rafraichirDashboard();
    rafraichirFicheImpression();
    afficherMatrice();
}

function changerOnglet(idPage, btn) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const page = document.getElementById(idPage);
    if (page) page.classList.add('active');
    if (btn) btn.classList.add('active');

    if (idPage === 'pageSuivi' && typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
    if (idPage === 'pageProg') afficherProgrammation();
    if (idPage === 'pageImpression') {
        if (typeof majSemainesImpressionSelect === 'function') majSemainesImpressionSelect();
        rafraichirFicheImpression();
    }
    if (idPage === 'pageDashboard') rafraichirDashboard();
    if (idPage === 'pageBase') afficherBase();
    if (idPage === 'pageEtiquettes') afficherChoixEtiquettes();
    if (idPage === 'pageMatrice') afficherMatrice();
    if (idPage === 'pageBilan') genererBilanEleve();
}

document.addEventListener('DOMContentLoaded', function() {
    baseDonnees = chargerJSONLocal(STORAGE_KEYS.BASE, []);
    eleves = chargerJSONLocal(STORAGE_KEYS.ELEVES, []);
    archivesEleves = chargerJSONLocal(STORAGE_KEYS.ARCHIVES, []);
    programmations = chargerJSONLocal(STORAGE_KEYS.PROG, {});
    progPeriodesData = chargerJSONLocal(STORAGE_KEYS.PROG_PERIODES, creerProgPeriodesDefaut());
    configQuotidien = chargerJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, creerConfigQuotidienDefaut());
    configImpression = chargerJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, { taillePolice: 11, printLeconsOnly: false });
    imagesParType = chargerJSONLocal(STORAGE_KEYS.IMAGES_TYPES, { ...TYPES_DEFAUT });

    assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();
    eleves.forEach(assurerStructureEleve);

    const themeSauve = localStorage.getItem(STORAGE_KEYS.THEME) || 'classique';
    appliquerThemeVisuel(themeSauve);

    const inpPol = document.getElementById('printInputTaillePolice');
    if (inpPol && configImpression.taillePolice) inpPol.value = configImpression.taillePolice;

    postEditGlobal();
    setTimeout(initialiserFirebaseClasse, 250);
});
