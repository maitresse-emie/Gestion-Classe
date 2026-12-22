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

const JOURS_PREFERENCES_MATIERE = {
    Lundi: ['maths'],
    Mardi: ['orthographe'],
    Jeudi: ['grammaire', 'conjugaison'],
    Vendredi: ['maths', 'francais']
};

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
let filtreProgSpecial = 'tous'; // 'tous' | 'cheval' | 'incomplet'
const sequencesDeplieesProg = new Set();
let afficherArchivesDash = false;
let tagsSeqSimpleTemp = [];
let tagsCompSimpleTemp = [];

// ==========================================
// UTILITAIRES GÉNÉRAUX
// ==========================================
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

function normaliserTexteMatiere(val) {
    return (val || '')
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

// ==========================================
// STRUCTURES PAR DÉFAUT & SAUVEGARDE
// ==========================================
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
    if (!Array.isArray(progPeriodesData.datesBloquees)) progPeriodesData.datesBloquees = [];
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
        quotasLeconsSemaine: {
            CP: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 0, francais: 1 },
            CE1: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 },
            CE2: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 },
            'CM1-CM2': { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 }
        },
        creneauxVerrouilles: {},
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
    if (!configQuotidien || typeof configQuotidien !== 'object') configQuotidien = def;
    if (!configQuotidien.jourActif) configQuotidien.jourActif = 'Lundi';
    if (!configQuotidien.groupeActif) configQuotidien.groupeActif = 'CM1-CM2';
    if (!configQuotidien.plans || typeof configQuotidien.plans !== 'object') configQuotidien.plans = {};
    if (!configQuotidien.quotasParGroupe || typeof configQuotidien.quotasParGroupe !== 'object') configQuotidien.quotasParGroupe = def.quotasParGroupe;
    if (!configQuotidien.ordreLeconsParGroupe || typeof configQuotidien.ordreLeconsParGroupe !== 'object') configQuotidien.ordreLeconsParGroupe = def.ordreLeconsParGroupe;
    GROUPES_CLASSE.forEach(g => {
        if (!configQuotidien.quotasParGroupe[g]) configQuotidien.quotasParGroupe[g] = { ...def.quotasParGroupe[g] };
        if (!Array.isArray(configQuotidien.ordreLeconsParGroupe[g])) configQuotidien.ordreLeconsParGroupe[g] = [];
    });
    if (!configQuotidien.exercicesDejaPlaces || typeof configQuotidien.exercicesDejaPlaces !== 'object') configQuotidien.exercicesDejaPlaces = {};
    if (!configQuotidien.revisionsCfg || typeof configQuotidien.revisionsCfg !== 'object') configQuotidien.revisionsCfg = def.revisionsCfg;
    if (configQuotidien.revisionsCfg.maxRepropositionsAutonomie === undefined) configQuotidien.revisionsCfg.maxRepropositionsAutonomie = 4;
    if (!Array.isArray(configQuotidien.tempsJour) || configQuotidien.tempsJour.length === 0) configQuotidien.tempsJour = def.tempsJour;
    assurerStructureLimitesEtLecons();
    assurerStructureFragmentationLecons();
    assurerStructureQuotasHebdoLecons();
}

function assurerStructureQuotasHebdoLecons() {
    if (!configQuotidien) return;
    if (!configQuotidien.quotasLeconsSemaine || typeof configQuotidien.quotasLeconsSemaine !== 'object') {
        configQuotidien.quotasLeconsSemaine = {};
    }
    const defParNiveau = {
        CP: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 0, francais: 1 },
        CE1: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 },
        CE2: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 },
        'CM1-CM2': { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 }
    };
    GROUPES_CLASSE.forEach(g => {
        if (!configQuotidien.quotasLeconsSemaine[g]) {
            configQuotidien.quotasLeconsSemaine[g] = { ...defParNiveau[g] };
        }
    });
    if (!configQuotidien.creneauxVerrouilles || typeof configQuotidien.creneauxVerrouilles !== 'object') {
        configQuotidien.creneauxVerrouilles = {};
    }
}

function sauvegarderBase() {
    sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
    enregistrerSnapshotAuto();
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ base: baseDonnees });
}

function sauvegarderEleves() {
    sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
    if (typeof pousserBranchesFirebase === 'function') {
        const elevesMap = {};
        eleves.forEach((e, i) => { elevesMap[e.id || ('eleve_' + i)] = e; });
        pousserBranchesFirebase({ eleves: elevesMap });
    }
}

function sauvegarderArchives() {
    sauvegarderJSONLocal(STORAGE_KEYS.ARCHIVES, archivesEleves);
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ archives: archivesEleves });
}

function sauvegarderProgrammations() {
    sauvegarderJSONLocal(STORAGE_KEYS.PROG, programmations);
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ programmations });
}

function sauvegarderProgPeriodes() {
    sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData);
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ progPeriodesData });
}

function sauvegarderConfigQuotidien() {
    sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien);
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ configQuotidien });
}

function sauvegarderConfigImpression() {
    const inp = document.getElementById('printInputTaillePolice');
    if (inp) configImpression.taillePolice = parseFloat(inp.value) || 11;
    sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression);
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ printConfig: configImpression });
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
    if (!nom) return showToast('Saisissez un prénom d’élève.', 'error');
    const nouveau = {
        id: 'el_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        nom, niveau, parcoursNiveau: 2,
        absencesRecurrentes: [], absencesPonctuelles: [], notesATravailler: [], validations: {}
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
    if (!confirm('Supprimer définitivement l’élève ' + eleves[idx].nom + ' ?')) return;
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
    if (idEleveCourant) ouvrirModalGestionEleveComplet(idEleveCourant);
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
        { code: 'Lundi', label: 'Lundi (journée)' }, { code: 'Lundi_aprem', label: 'Lundi après-midi' },
        { code: 'Mardi', label: 'Mardi (journée)' }, { code: 'Mardi_aprem', label: 'Mardi après-midi' },
        { code: 'Jeudi', label: 'Jeudi (journée)' }, { code: 'Jeudi_aprem', label: 'Jeudi après-midi' },
        { code: 'Vendredi', label: 'Vendredi (journée)' }, { code: 'Vendredi_aprem', label: 'Vendredi après-midi' }
    ];

    modal.innerHTML =
        '<div class="modal-card" style="max-width:620px; max-height:90vh; overflow-y:auto;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">👤 Fiche Élève — ' + escHTML(el.nom) + '</h3>' +
            '<div class="form-grid">' +
                '<label>Prénom :<input type="text" id="edElNom" value="' + escHTML(el.nom) + '" /></label>' +
                '<label>Classe :<select id="edElClasse">' + ['CP','CE1','CE2','CM1','CM2'].map(c => '<option value="' + c + '" ' + (el.niveau === c ? 'selected' : '') + '>' + c + '</option>').join('') + '</select></label>' +
            '</div>' +
            '<div style="background:#f8fafc; border:1px solid #d0d7de; border-radius:8px; padding:10px; margin-bottom:12px;">' +
                '<strong style="font-size:13px; display:block; margin-bottom:6px;">🎯 Parcours différencié :</strong>' +
                '<div style="display:flex; gap:14px; flex-wrap:wrap;">' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="1" ' + (nivAct === 1 ? 'checked' : '') + '> 🟢 <strong>Niveau 1</strong></label>' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="2" ' + (nivAct === 2 ? 'checked' : '') + '> 🟡 <strong>Niveau 2</strong></label>' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="3" ' + (nivAct === 3 ? 'checked' : '') + '> 🟠 <strong>Niveau 3</strong></label>' +
                '</div>' +
            '</div>' +
            '<div style="background:#fffdf7; border:1px solid #f5b041; border-radius:8px; padding:10px; margin-bottom:12px;">' +
                '<strong style="font-size:13px; display:block; margin-bottom:6px;">🚫 Absences récurrentes :</strong>' +
                '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:4px;">' +
                    joursAbsOptions.map(op => '<label style="font-size:12px; cursor:pointer;"><input type="checkbox" class="cb-abs-rec-el" value="' + op.code + '" ' + (el.absencesRecurrentes.includes(op.code) ? 'checked' : '') + '> ' + escHTML(op.label) + '</label>').join('') +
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
            '<h3 style="margin-top:0; color:#1b4f72;">🎓 Clôture d\'année &amp; Archivage</h3>' +
            '<table class="table-classique" style="margin-bottom:12px;"><thead><tr><th>Élève</th><th>Classe</th><th>Parcours</th><th>Action</th></tr></thead><tbody>' +
            liste.map(e => {
                const parc = getNiveauParcoursEleve(e);
                const cible = ordreSuiv[e.niveau] || e.niveau;
                return '<tr data-passage-el="' + e.id + '"><td><strong>' + escHTML(e.nom) + '</strong></td><td>' + escHTML(e.niveau) + '</td>' +
                    '<td><select class="pass-parcours"><option value="1" ' + (parc===1?'selected':'') + '>🟢 Niv. 1</option><option value="2" ' + (parc===2?'selected':'') + '>🟡 Niv. 2</option><option value="3" ' + (parc===3?'selected':'') + '>🟠 Niv. 3</option></select></td>' +
                    '<td><select class="pass-cible">' + ['CP','CE1','CE2','CM1','CM2'].map(c => '<option value="' + c + '" ' + (cible===c?'selected':'') + '>Passer en ' + c + '</option>').join('') + '<option value="ARCHIVE_6E" ' + (cible==='ARCHIVE_6E'?'selected':'') + '>🎒 Archiver</option></select></td></tr>';
            }).join('') +
            '</tbody></table>' +
            '<div style="display:flex; justify-content:space-between; gap:8px;"><button type="button" class="btn-valid" style="flex:1;" onclick="executerPassageFinAnnee()">✅ Valider</button><button type="button" class="filter-btn" onclick="fermerModal(\'modalFinAnneePassage\')">Annuler</button></div>' +
        '</div>';
    modal.style.display = 'flex';
}

function executerPassageFinAnnee() {
    if (!confirm('Confirmer le passage à l’année suivante ?')) return;
    enregistrerSnapshotAuto(true);
    const nouveauxActifs = [];
    document.querySelectorAll('#modalFinAnneePassage tr[data-passage-el]').forEach(tr => {
        const idEl = tr.getAttribute('data-passage-el');
        const el = eleves.find(e => e.id === idEl);
        if (!el) return;
        const cible = tr.querySelector('.pass-cible')?.value || el.niveau;
        el.parcoursNiveau = parseInt(tr.querySelector('.pass-parcours')?.value) || 2;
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
    showToast('🎓 Passage d’année effectué !', 'success');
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
    const t = normaliserTexteMatiere(act.typeRes || '');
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
    if (estSupportAutonomieEtRevisionAuto(act)) return nbDeja < getMaxRepropositionsAutonomie();
    if (estEnRevision && act.pourRevision) return nbDeja < getMaxRepropositionsAutonomie();
    if (act.recurrence) return true;
    return nbDeja === 0;
}

function reinitialiserCompteursAutonomiePeriode(groupeClasse) {
    assurerStructureConfigQuotidien();
    Object.keys(configQuotidien.exercicesDejaPlaces || {}).forEach(cle => {
        if (cle.startsWith(groupeClasse + '||')) delete configQuotidien.exercicesDejaPlaces[cle];
    });
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('🔄 Compteurs réinitialisés pour ' + groupeClasse + '.', 'success');
}

function actCompatibleAvecGroupeClasse(act, groupeClasse) {
    if (!act) return false;
    const nivStr = (act.niveau || '').toUpperCase();
    if (!nivStr || nivStr === 'TOUS') return true;
    if (groupeClasse === 'CM1-CM2') return nivStr.includes('CM1') || nivStr.includes('CM2');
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
    if (nivEl === 1) ref = act.refNiv1 || act.varianteJaune || act.refNiv2 || act.pageManuel || '';
    else if (nivEl === 3) ref = act.refNiv3 || act.pageOrange || act.refNiv2 || act.pageManuel || '';
    else ref = act.refNiv2 || act.pageManuel || '';
    return { inclus: true, texteRef: ref };
}

function getInfosActivitePourEleve(act, eleve) {
    const resolu = resoudreExercicePourEleve(act, eleve);
    const nivEl = getNiveauParcoursEleve(eleve);
    const detailPage = (resolu && resolu.texteRef) ? resolu.texteRef : '';
    let badgeLivre = '';
    if (detailPage) {
        if (nivEl === 1) badgeLivre = '<span style="background:#e6f4ea; color:#1e6f50; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #81c784;">🟢 ' + escHTML(detailPage) + '</span>';
        else if (nivEl === 3) badgeLivre = '<span style="background:#fdebd0; color:#9c640c; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #f39c12;">🟠 ' + escHTML(detailPage) + '</span>';
        else badgeLivre = '<span style="background:#fef9e7; color:#7d6608; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #f1c40f;">🟡 ' + escHTML(detailPage) + '</span>';
    }
    const coulAct = (act && act.visuel && act.visuel.startsWith('#')) ? act.visuel : '';
    return { inclus: resolu ? resolu.inclus : true, detailPage, badgeLivre, typeEffectif: (act && act.typeRes) ? act.typeRes : '', couleurForcee: coulAct };
}

function assurerStructureLimitesEtLecons() {
    if (!configQuotidien) return;
    if (!configQuotidien.limitesPlanApresRecre || typeof configQuotidien.limitesPlanApresRecre !== 'object') {
        configQuotidien.limitesPlanApresRecre = { mode: 'periode', parPeriode: { P1: 3, P2: 3, P3: 3, P4: 3, P5: 3 }, parSemaine: {} };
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
        if (cfg.parSemaine && cfg.parSemaine[cleSem] !== undefined) return Math.max(1, parseInt(cfg.parSemaine[cleSem]) || 3);
        return getQuotaPlanPourNiveau(groupeClasse, nivParcours);
    }
    const pKey = per || 'P1';
    if (cfg.parPeriode && cfg.parPeriode[pKey] !== undefined) return Math.max(1, parseInt(cfg.parPeriode[pKey]) || 3);
    return getQuotaPlanPourNiveau(groupeClasse, nivParcours);
}

function definirLimitePlanApresRecre(mode, per, semIdx, valeur) {
    assurerStructureLimitesEtLecons();
    const nb = Math.max(1, Math.min(20, parseInt(valeur) || 3));
    configQuotidien.limitesPlanApresRecre.mode = (mode === 'semaine') ? 'semaine' : 'periode';
    if (configQuotidien.limitesPlanApresRecre.mode === 'semaine') {
        configQuotidien.limitesPlanApresRecre.parSemaine[(per || 'P1') + '||' + (parseInt(semIdx) || 0)] = nb;
    } else {
        configQuotidien.limitesPlanApresRecre.parPeriode[per || 'P1'] = nb;
    }
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function estMatiereOrthographe(texteOuAct) {
    const raw = typeof texteOuAct === 'string' ? texteOuAct : ((texteOuAct?.matiere || '') + ' ' + (texteOuAct?.sequence || '') + ' ' + (texteOuAct?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);
    return norm.includes('orthographe') || norm.includes('ortho');
}

function estMatiereMaths(texteOuAct) {
    const raw = typeof texteOuAct === 'string' ? texteOuAct : ((texteOuAct?.matiere || '') + ' ' + (texteOuAct?.sequence || '') + ' ' + (texteOuAct?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);
    return norm.includes('math') || norm.includes('numeration') || norm.includes('calcul') || norm.includes('geometrie') || norm.includes('mesure');
}

function categoriserMatiereLecon(actOuTexte) {
    const raw = typeof actOuTexte === 'string' ? actOuTexte : ((actOuTexte?.matiere || '') + ' ' + (actOuTexte?.sequence || '') + ' ' + (actOuTexte?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);
    if (norm.includes('ortho')) return 'orthographe';
    if (norm.includes('conjug')) return 'conjugaison';
    if (norm.includes('gram')) return 'grammaire';
    if (estMatiereMaths(raw)) return 'maths';
    return 'francais';
}

function getMemeMatiereCle(texteOuAct) {
    const raw = typeof texteOuAct === 'string' ? texteOuAct : ((texteOuAct?.matiere || '') + ' ' + (texteOuAct?.sequence || '') + ' ' + (texteOuAct?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);
    if (norm.includes('conjugaison')) return 'francais_conjugaison';
    if (norm.includes('orthographe') || norm.includes('ortho')) return 'francais_orthographe';
    if (norm.includes('grammaire')) return 'francais_grammaire';
    if (norm.includes('lexique') || norm.includes('vocabulaire')) return 'francais_lexique';
    if (norm.includes('numeration') || norm.includes('fraction') || norm.includes('decimal')) return 'maths_numeration';
    if (norm.includes('calcul')) return 'maths_calcul';
    if (norm.includes('geometrie')) return 'maths_geometrie';
    if (norm.includes('mesure')) return 'maths_mesures';
    if (norm.includes('math')) return 'maths_general';
    const clean = normaliserTexteMatiere(typeof texteOuAct === 'string' ? texteOuAct : (texteOuAct?.matiere || 'autre')).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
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
    if (estOrtho && jour !== 'Mardi' && estGroupeMardiOrtho) return false;
    return true;
}

function assurerStructureFragmentationLecons() {
    if (!configQuotidien) return;
    if (!configQuotidien.etatsLecons || typeof configQuotidien.etatsLecons !== 'object') configQuotidien.etatsLecons = {};
    if (!configQuotidien.fragmentsLecons || typeof configQuotidien.fragmentsLecons !== 'object') configQuotidien.fragmentsLecons = {};
}

function getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct) {
    return (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + (groupeClasse || 'CM1-CM2') + '||' + (jour || 'Lundi') + '||' + idAct;
}

function getCleFragmentationLecon(actLecon, groupeClasse) {
    return (groupeClasse || '') + '||' + ((actLecon?.leconCode || actLecon?.lecon || '').trim().toLowerCase()) + '||' + ((actLecon?.titre || actLecon?.ressource || '').trim().toLowerCase());
}

function estLeconFaite(per, semIdx, groupeClasse, jour, idAct) {
    assurerStructureLimitesEtLecons();
    return Boolean(configQuotidien.leconsValidees[getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct)]);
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
        afficherInterfacePlansQuotidiens();
        ouvrirModalFragmentationLecon(per, semIdx, groupeClasse, jour, idAct, 2);
        return;
    }
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirDashboard();
    rafraichirFicheImpression();
}

function collecterCreneauxSemaineOrdre() {
    assurerStructureProgPeriodes();
    const creneaux = [];
    PERIODES_LISTE.forEach((per, pIdx) => {
        (progPeriodesData.periodes[per]?.semaines || []).forEach((sem, sIdx) => {
            JOURS_SEMAINE_PROF.forEach((jour, jIdx) => {
                const dateISO = getDateISODuCreneau(per, sIdx, jour);
                if (!estDateBloquee(dateISO)) creneaux.push({ per, pIdx, semIdx: sIdx, jour, jIdx, dateISO });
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
        if (estCreneauVerrouille(cr.per, cr.semIdx, groupeClasse, cr.jour)) continue;
        const pj = assurerPlanQuotidienExiste(cr.per, cr.semIdx, groupeClasse, cr.jour);
        ['lecon1Ids', 'lecon2Ids'].forEach(champ => {
            const conserves = [];
            (pj[champ] || []).forEach(idA => {
                if (estLeconFaite(cr.per, cr.semIdx, groupeClasse, cr.jour, idA)) {
                    conserves.push(idA);
                } else {
                    const matCle = getMemeMatiereCle(baseDonnees.find(b => b.id === idA));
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
            for (let i = idxDepart; i < creneaux.length; i++) {
                const cr = creneaux[i];
                if (estCreneauVerrouille(cr.per, cr.semIdx, groupeClasse, cr.jour)) continue;
                const pj = assurerPlanQuotidienExiste(cr.per, cr.semIdx, groupeClasse, cr.jour);
                const l1Ids = pj.lecon1Ids || [];
                const l1LibreOuMemeMat = l1Ids.length === 0 || l1Ids.every(exId => getMemeMatiereCle(baseDonnees.find(b => b.id === exId)) === matCle);
                if (l1LibreOuMemeMat && estCreneauAutorisePourLecon(groupeClasse, cr.jour, act, 'lecon1')) {
                    if (l1Ids.length > 0) l1Ids.forEach(decalId => file.unshift(decalId));
                    pj.lecon1Ids = [idA];
                    break;
                }
            }
        }
    });
    showToast('↪️ Leçon(s) reportée(s) sur le prochain créneau de la même matière.', 'success');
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
    let champs = '';
    for (let i = 1; i <= nbParts; i++) {
        champs += '<div style="display:grid; grid-template-columns:120px 1fr; gap:8px; margin-bottom:8px;"><strong>Partie ' + i + '/' + nbParts + ' :</strong><input type="text" class="frag-note-input" value="Partie ' + i + '" /></div>';
    }
    modal.innerHTML = '<div class="modal-card" style="max-width:620px;"><h3 style="margin-top:0;">✂️ Fragmenter : ' + escHTML(titreBase) + '</h3>' +
        '<label>Morceaux : <input type="number" min="2" max="8" value="' + nbParts + '" onchange="ouvrirModalFragmentationLecon(\'' + escJS(per) + '\',' + semIdx + ',\'' + escJS(groupeClasse) + '\',\'' + escJS(jour) + '\',\'' + escJS(idActLecon || '') + '\', this.value)" style="width:60px;" /></label>' +
        '<div style="margin-top:10px;">' + champs + '</div>' +
        '<div style="display:flex; gap:8px; margin-top:12px;"><button type="button" class="btn-valid" style="flex:1;" onclick="validerFragmentationLecon(\'' + escJS(per) + '\',' + semIdx + ',\'' + escJS(groupeClasse) + '\',\'' + escJS(jour) + '\',\'' + escJS(idActLecon || '') + '\')">💾 Créer les parties</button><button type="button" class="filter-btn" onclick="fermerModal(\'modalFragmentationLecon\')">Fermer</button></div></div>';
    modal.style.display = 'flex';
}

function validerFragmentationLecon(per, semIdx, groupeClasse, jour, idActLecon) {
    assurerStructureFragmentationLecons();
    const actOrig = idActLecon ? baseDonnees.find(b => b.id === idActLecon) : null;
    const notes = Array.from(document.querySelectorAll('#modalFragmentationLecon .frag-note-input')).map((inp, idx) => (inp.value || '').trim() || ('Partie ' + (idx + 1)));
    const nbParts = notes.length;
    if (nbParts < 2) return;
    const titreRacine = actOrig ? (actOrig.ressource || 'Leçon').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() : 'Leçon';
    const sousLeconsIds = [];
    for (let i = 0; i < nbParts; i++) {
        const titrePartie = titreRacine + ' (' + (i + 1) + '/' + nbParts + ')';
        if (i === 0 && actOrig) {
            actOrig.ressource = titrePartie;
            actOrig.noteFragmentation = notes[i];
            actOrig.nbFragmentsTotal = nbParts;
            sousLeconsIds.push(actOrig.id);
        } else {
            const newId = 'lec_frag_' + Date.now() + '_' + i;
            baseDonnees.push({
                ...(actOrig || {}),
                id: newId,
                ressource: titrePartie,
                estLecon: true,
                noteFragmentation: notes[i],
                nbFragmentsTotal: nbParts
            });
            sousLeconsIds.push(newId);
        }
    }
    const cleFrag = getCleFragmentationLecon({ titre: titreRacine, leconCode: actOrig?.lecon || '' }, groupeClasse);
    configQuotidien.fragmentsLecons[cleFrag] = { titreRacine, nbParts, notes, sousLeconsIds };
    sauvegarderBase();
    sauvegarderConfigQuotidien();
    fermerModal('modalFragmentationLecon');
    afficherInterfacePlansQuotidiens();
    afficherProgrammation();
    showToast('✂️ Leçon fragmentée en ' + nbParts + ' parties !', 'success');
}

// ==========================================
// QUOTAS HEBDOMADAIRES, VERROUS & RÉPARTITION INTELLIGENTE
// ==========================================
function definirQuotaLeconSemaine(groupe, cleMat, valeur) {
    assurerStructureQuotasHebdoLecons();
    configQuotidien.quotasLeconsSemaine[groupe][cleMat] = Math.max(0, Math.min(8, parseInt(valeur) || 0));
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function toggleVerrouCreneau(per, semIdx, groupe, jour) {
    assurerStructureQuotasHebdoLecons();
    const cle = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + groupe + '||' + jour;
    configQuotidien.creneauxVerrouilles[cle] = !configQuotidien.creneauxVerrouilles[cle];
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function estCreneauVerrouille(per, semIdx, groupe, jour) {
    assurerStructureQuotasHebdoLecons();
    const cle = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + groupe + '||' + jour;
    return Boolean(configQuotidien.creneauxVerrouilles[cle]);
}

function repartirLeconsSemaineIntelligente(per, semIdx, groupe) {
    assurerStructureQuotasHebdoLecons();
    const quotas = { ...configQuotidien.quotasLeconsSemaine[groupe] };
    const pool = baseDonnees.filter(a => a && estLeconProf(a) && actCompatibleAvecGroupeClasse(a, groupe));
    const utilises = new Set();

    JOURS_SEMAINE_PROF.forEach(jour => {
        if (estCreneauVerrouille(per, semIdx, groupe, jour)) return;
        const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
        const prefs = JOURS_PREFERENCES_MATIERE[jour] || ['maths', 'francais'];

        let choisi = null;
        for (const pref of prefs) {
            if ((quotas[pref] || 0) <= 0 && !(jour === 'Vendredi' && pref === 'maths' && (quotas.francais || 0) > 0)) continue;
            choisi = pool.find(a => !utilises.has(a.id) && categoriserMatiereLecon(a) === pref);
            if (choisi) {
                const cat = categoriserMatiereLecon(choisi);
                if ((quotas[cat] || 0) > 0) quotas[cat]--;
                else if (cat === 'francais' && (quotas.maths || 0) > 0) quotas.maths--;
                break;
            }
        }
        if (!choisi) choisi = pool.find(a => !utilises.has(a.id));
        if (choisi) {
            utilises.add(choisi.id);
            pj.lecon1Ids = [choisi.id];
            completerPlanDepuisLecon(per, semIdx, groupe, jour, {
                titre: choisi.ressource,
                matiere: choisi.matiere,
                sequence: choisi.sequence,
                leconCode: choisi.lecon
            });
        }
    });

    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('📐 Semaine répartie selon les quotas et préférences de ' + groupe + '.', 'success');
}

function planifierReactivationsSequenceUlterieures(matiere, sequence, groupe, periodeSource) {
    const idxStart = PERIODES_LISTE.indexOf(periodeSource);
    if (idxStart < 0) return showToast('Affectez d’abord une période à cette séquence.', 'info');

    const exosReactivation = baseDonnees.filter(a =>
        a && !estLeconProf(a) &&
        actCompatibleAvecGroupeClasse(a, groupe) &&
        String(a.matiere || '').trim() === String(matiere || '').trim() &&
        activiteAppartientASequence(a, sequence)
    );
    if (exosReactivation.length === 0) return showToast('Aucun exercice à réactiver pour cette séquence.', 'info');

    const periodesCibles = PERIODES_LISTE.slice(idxStart + 1);
    if (periodesCibles.length === 0) return showToast('Aucune période ultérieure disponible.', 'info');

    let places = 0;
    periodesCibles.forEach((perCible, pOffset) => {
        const sems = progPeriodesData.periodes[perCible]?.semaines || [];
        const semCible = Math.min(sems.length - 1, 1 + (pOffset % 2));
        const jourCible = JOURS_SEMAINE_PROF[(pOffset * 2) % JOURS_SEMAINE_PROF.length];
        const pj = assurerPlanQuotidienExiste(perCible, Math.max(0, semCible), groupe, jourCible);
        const exo = exosReactivation[pOffset % exosReactivation.length];

        if (!pj.planIds.includes(exo.id) && !estCreneauVerrouille(perCible, semCible, groupe, jourCible)) {
            pj.planIds.push(exo.id);
            places++;
        }
    });

    sauvegarderConfigQuotidien();
    showToast('🔁 ' + places + ' réactivation(s) placée(s) sur les périodes suivantes.', 'success');
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 3/4)
// ==========================================

function assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour) {
    assurerStructureConfigQuotidien();
    const cle = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + (groupeClasse || 'CM1-CM2') + '||' + (jour || 'Lundi');
    if (!configQuotidien.plans[cle]) {
        configQuotidien.plans[cle] = {
            estBloque: false, motifBloque: '',
            lecon1Ids: [], lecon2Ids: [], autonomie1Ids: [], autonomie2Ids: [], planIds: [],
            revisionId: null, revisionInfo: null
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
        return (codeL && ((a.lecon || '').trim().toLowerCase() === codeL || (a.ressource || '').toLowerCase().includes(codeL))) ||
               (seqL && activiteAppartientASequence(a, leconObj.sequence)) ||
               (titreL && (a.ressource || '').toLowerCase().includes(titreL));
    });
}

function verifierEtatChronologiqueExercices(activitesLiees) {
    const exos = (activitesLiees || []).filter(a => a && !estLeconProf(a) && !a.estTampon);
    if (exos.length === 0) return { etat: 'AUCUN', exos: [] };
    const sansOrdre = exos.filter(a => !(parseInt(a.ordreExo) > 0));
    const ordresNum = exos.map(a => parseInt(a.ordreExo) || 0).filter(n => n > 0);
    if (sansOrdre.length > 0 || ordresNum.length !== new Set(ordresNum).size) return { etat: 'NON_ORDONNE', exos };
    return { etat: 'OK', exos };
}

function placerLeconDansSemaineJour(per, semIdx, groupeClasse, jour, idActLecon, titreLecon, codeLecon, seqLecon) {
    assurerStructureConfigQuotidien();
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour);
    const actLecon = idActLecon ? baseDonnees.find(b => b.id === idActLecon) : null;
    const titreFinal = (titreLecon || (actLecon ? actLecon.ressource : '') || '').trim();
    if (!titreFinal) return showToast('Choisissez ou saisissez une leçon.', 'error');

    const leconRef = {
        id: 'lec_' + Date.now(),
        titre: titreFinal,
        matiere: actLecon?.matiere || '',
        sequence: (seqLecon || actLecon?.sequence || '').trim(),
        leconCode: (codeLecon || actLecon?.lecon || '').trim()
    };
    if (actLecon && !pj.lecon1Ids.includes(actLecon.id)) pj.lecon1Ids.push(actLecon.id);
    configQuotidien.ordreLeconsParGroupe[groupeClasse].push(leconRef);

    const res = completerPlanDepuisLecon(per, semIdx, groupeClasse, jour, leconRef);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    if (res.alerteType === 'AUCUN') ouvrirAssistantCreationEtOrdreLecon(per, semIdx, groupeClasse, jour, leconRef, 'AUCUN', []);
    else if (res.alerteType === 'NON_ORDONNE') ouvrirAssistantCreationEtOrdreLecon(per, semIdx, groupeClasse, jour, leconRef, 'NON_ORDONNE', res.exos);
    else showToast('✅ Leçon placée et plan complété !', 'success');
}

function completerPlanDepuisLecon(per, semIdx, groupeClasse, jour, leconRef) {
    assurerStructureConfigQuotidien();
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour);
    const quotas = configQuotidien.quotasParGroupe[groupeClasse] || { autonomie1: 2, planNiv2: 3 };
    const diag = verifierEtatChronologiqueExercices(getActivitesLieesALecon(leconRef, groupeClasse));
    if (diag.etat === 'AUCUN') return { alerteType: 'AUCUN', exos: [] };

    const exosTries = [...diag.exos].sort((a, b) => (parseInt(a.ordreExo) || 999) - (parseInt(b.ordreExo) || 999));
    const autoChoisis = exosTries.filter(a => estSupportAutonomieEtRevisionAuto(a) || a.estEvaluation).slice(0, parseInt(quotas.autonomie1) || 2);
    const maxPlan = Math.max(getLimitePlanApresRecre(per, semIdx, groupeClasse, 3), parseInt(quotas.planNiv2) || 3);
    const planChoisis = exosTries.filter(a => !autoChoisis.some(x => x.id === a.id)).slice(0, maxPlan);

    autoChoisis.forEach(a => { if (!pj.autonomie1Ids.includes(a.id)) pj.autonomie1Ids.push(a.id); });
    planChoisis.forEach(a => { if (!pj.planIds.includes(a.id)) pj.planIds.push(a.id); });
    return { alerteType: diag.etat, exos: exosTries };
}

function ouvrirAssistantCreationEtOrdreLecon(per, semIdx, groupeClasse, jour, leconRef, modeAlerte, exosExistants) {
    let modal = document.getElementById('modalAssistantLeconExos');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalAssistantLeconExos';
        modal.className = 'modal-overlay no-print';
        document.body.appendChild(modal);
    }
    const rows = (exosExistants || []).map((a, i) => '<tr data-exo-id="' + a.id + '"><td><input type="number" class="asst-ordre-exo" value="' + (parseInt(a.ordreExo) || (i+1)) + '" style="width:52px;" /></td><td>' + escHTML(a.ressource) + '</td><td><input type="text" class="asst-r1" value="' + escHTML(a.refNiv1||'') + '" style="width:76px;" /></td><td><input type="text" class="asst-r2" value="' + escHTML(a.refNiv2||'') + '" style="width:76px;" /></td><td><input type="text" class="asst-r3" value="' + escHTML(a.refNiv3||'') + '" style="width:76px;" /></td></tr>').join('');
    modal.innerHTML = '<div class="modal-card" style="max-width:720px;"><h3 style="margin-top:0;">🧩 Ordre des exercices — ' + escHTML(leconRef.titre) + '</h3>' +
        (rows ? '<table class="table-classique"><thead><tr><th>Ordre</th><th>Activité</th><th>🟢 N1</th><th>🟡 N2</th><th>🟠 N3</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<p>Aucun exercice relié.</p>') +
        '<div style="display:flex; gap:8px; margin-top:12px;"><button type="button" class="btn-valid" onclick="validerOrdreEtCompleterPlanLecon(\'' + escJS(per) + '\',' + semIdx + ',\'' + escJS(groupeClasse) + '\',\'' + escJS(jour) + '\',\'' + escJS(leconRef.titre) + '\',\'' + escJS(leconRef.leconCode||'') + '\',\'' + escJS(leconRef.sequence||'') + '\')">💾 Valider</button><button type="button" class="filter-btn" onclick="fermerModal(\'modalAssistantLeconExos\')">Fermer</button></div></div>';
    modal.style.display = 'flex';
}

function validerOrdreEtCompleterPlanLecon(per, semIdx, groupeClasse, jour, titreLecon, codeLecon, seqLecon) {
    document.querySelectorAll('#modalAssistantLeconExos tbody tr[data-exo-id]').forEach((tr, idx) => {
        const act = baseDonnees.find(b => b.id === tr.getAttribute('data-exo-id'));
        if (!act) return;
        act.ordreExo = parseInt(tr.querySelector('.asst-ordre-exo')?.value) || (idx + 1);
        act.refNiv1 = (tr.querySelector('.asst-r1')?.value || '').trim();
        act.refNiv2 = (tr.querySelector('.asst-r2')?.value || '').trim();
        act.refNiv3 = (tr.querySelector('.asst-r3')?.value || '').trim();
    });
    sauvegarderBase();
    fermerModal('modalAssistantLeconExos');
    completerPlanDepuisLecon(per, semIdx, groupeClasse, jour, { titre: titreLecon, leconCode: codeLecon, sequence: seqLecon });
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function calculerRevisionJour(groupeClasse, indexGlobalSeance) {
    assurerStructureConfigQuotidien();
    const exos = baseDonnees.filter(a => a && !estLeconProf(a) && actCompatibleAvecGroupeClasse(a, groupeClasse) && estSupportAutonomieEtRevisionAuto(a) && peutEncoreProposerActivite(groupeClasse, a, true));
    if (exos.length === 0) return null;
    const pick = exos[indexGlobalSeance % exos.length];
    return { idAct: pick.id, ecartSemaines: 2, label: 'Révision : ' + pick.ressource };
}

function remplirSemaineOuPeriodeAutomatiquement(portee, per, semIdx, groupeClasse) {
    assurerStructureConfigQuotidien();
    assurerStructureProgPeriodes();
    const semsCibles = portee === 'periode' ? (progPeriodesData.periodes[per]?.semaines || []).map((_, i) => i) : [parseInt(semIdx) || 0];
    let nbRemplis = 0;
    semsCibles.forEach(sIdx => {
        repartirLeconsSemaineIntelligente(per, sIdx, groupeClasse);
        JOURS_SEMAINE_PROF.forEach((jour, jIdx) => {
            const pj = assurerPlanQuotidienExiste(per, sIdx, groupeClasse, jour);
            if (!pj.revisionId && configQuotidien.quotasParGroupe[groupeClasse]?.inclureRevision !== false) {
                const rev = calculerRevisionJour(groupeClasse, sIdx * 4 + jIdx);
                if (rev) { pj.revisionId = rev.idAct; pj.revisionInfo = rev; nbRemplis++; }
            }
        });
    });
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('⚡ ' + nbRemplis + ' révision(s) complétée(s) !', 'success');
}

function retirerActivitePlanQuotidien(per, semIdx, groupe, jour, champListe, idAct) {
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    if (Array.isArray(pj[champListe])) pj[champListe] = pj[champListe].filter(id => id !== idAct);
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
    assurerStructureQuotasHebdoLecons();

    const per = progPeriodesData.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    const groupe = configQuotidien.groupeActif || 'CM1-CM2';
    const jour = configQuotidien.jourActif || 'Lundi';
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    const limPlanAffiche = getLimitePlanApresRecre(per, semIdx, groupe, 2);
    const qSem = configQuotidien.quotasLeconsSemaine[groupe];
    const estVerrou = estCreneauVerrouille(per, semIdx, groupe, jour);
    const revCfg = configQuotidien.revisionsCfg;
    const limCfg = configQuotidien.limitesPlanApresRecre;

    const optionsSemainesPer = (progPeriodesData.periodes[per]?.semaines || []).map((s, idx) =>
        '<option value="' + idx + '" ' + (idx === semIdx ? 'selected' : '') + '>Semaine ' + (idx + 1) + (s.dateDebut ? ' (' + s.dateDebut + ')' : '') + '</option>'
    ).join('');

    const leconsDispoBase = baseDonnees.filter(a => a && estLeconProf(a) && actCompatibleAvecGroupeClasse(a, groupe));
    const optsLeconsBase = '<option value="">-- Choisir une leçon de la base --</option>' +
        leconsDispoBase.map(l => '<option value="' + l.id + '" data-titre="' + escHTML(l.ressource) + '" data-code="' + escHTML(l.lecon || '') + '" data-seq="' + escHTML(l.sequence || '') + '">' + escHTML(l.ressource) + (l.lecon ? ' [' + escHTML(l.lecon) + ']' : '') + '</option>').join('');

    const rendreListe = (ids, champ, isLec = false) => (!ids || !ids.length) ? '<small style="color:#64748b;">Aucun élément.</small>' : ids.map(idA => {
        const a = baseDonnees.find(b => b.id === idA);
        if (!a) return '';
        const nbProp = getNbPropositionsActivite(groupe, a.id);
        const badgeAuto = estSupportAutonomieEtRevisionAuto(a)
            ? ' <span style="background:#eef6ff; color:#1e3a8a; border:1px solid #93c5fd; border-radius:4px; padding:0 5px; font-size:10.5px;">' + nbProp + '/' + getMaxRepropositionsAutonomie() + '</span>'
            : '';
        const ctrl = isLec
            ? '<select style="margin-left:4px; font-size:11px;" onchange="definirEtatLeconSeance(\''+per+'\','+semIdx+',\''+groupe+'\',\''+jour+'\',\''+a.id+'\',this.value)"><option value="en_cours" '+(getEtatLeconSeance(per,semIdx,groupe,jour,a.id)==='en_cours'?'selected':'')+'>⏳</option><option value="terminee" '+(getEtatLeconSeance(per,semIdx,groupe,jour,a.id)==='terminee'?'selected':'')+'>✅</option><option value="non_faite" '+(getEtatLeconSeance(per,semIdx,groupe,jour,a.id)==='non_faite'?'selected':'')+'>↪️</option><option value="non_finie" '+(getEtatLeconSeance(per,semIdx,groupe,jour,a.id)==='non_finie'?'selected':'')+'>✂️</option></select>'
            : '';
        return '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 6px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:4px; background:#fff;"><span><strong>' + escHTML(a.ressource) + '</strong>' + badgeAuto + ctrl + '</span><button type="button" class="btn-remove" style="padding:1px 6px; font-size:11px;" onclick="retirerActivitePlanQuotidien(\''+per+'\','+semIdx+',\''+groupe+'\',\''+jour+'\',\''+champ+'\',\''+a.id+'\')">✖</button></div>';
    }).join('');

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h2 style="margin:0; color:#1b4f72;">🗓️ Plans Quotidiens — ' + escHTML(groupe) + ' (' + escHTML(per) + ' • Semaine ' + (semIdx + 1) + ' • ' + escHTML(jour) + ')</h2>' +
            '<div style="display:flex; gap:4px; flex-wrap:wrap;">' +
                PERIODES_LISTE.map(p => '<button type="button" class="filter-btn ' + (p === per ? 'active' : '') + '" onclick="progPeriodesData.periodeActiveDash=\'' + p + '\'; progPeriodesData.semaineIndexDash=0; sauvegarderProgPeriodes(); afficherInterfacePlansQuotidiens();">' + p + '</button>').join('') +
            '</div>' +
        '</div>' +
        '<div class="toolbar-row" style="margin-bottom:8px;">' +
            GROUPES_CLASSE.map(g => '<button type="button" class="filter-btn ' + (g === groupe ? 'active' : '') + '" onclick="configQuotidien.groupeActif=\'' + g + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">👥 ' + g + '</button>').join('') +
            '<span style="margin:0 6px;">|</span>' +
            JOURS_SEMAINE_PROF.map(j => '<button type="button" class="filter-btn ' + (j === jour ? 'active' : '') + '" onclick="configQuotidien.jourActif=\'' + j + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">' + j + '</button>').join('') +
            '<button type="button" class="filter-btn" style="margin-left:auto;" onclick="toggleVerrouCreneau(\''+per+'\','+semIdx+',\''+groupe+'\',\''+jour+'\')">' + (estVerrou ? '🔒 Déverrouiller ce jour' : '📌 Verrouiller ce jour') + '</button>' +
        '</div>' +
        '<div style="background:#f8fafc; border:1px solid #d0d7de; border-radius:8px; padding:10px; margin-bottom:10px; font-size:12px;">' +
            '<div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:8px;">' +
                '<strong>📚 Leçons / sem. (' + escHTML(groupe) + ') :</strong>' +
                '<label>Maths <input type="number" min="0" max="8" value="' + (qSem.maths ?? 2) + '" style="width:44px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'maths\',this.value)" /></label>' +
                '<label>Ortho <input type="number" min="0" max="8" value="' + (qSem.orthographe ?? 1) + '" style="width:44px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'orthographe\',this.value)" /></label>' +
                '<label>Gram <input type="number" min="0" max="8" value="' + (qSem.grammaire ?? 1) + '" style="width:44px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'grammaire\',this.value)" /></label>' +
                '<label>Conj <input type="number" min="0" max="8" value="' + (qSem.conjugaison ?? 1) + '" style="width:44px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'conjugaison\',this.value)" /></label>' +
                '<label>Français <input type="number" min="0" max="8" value="' + (qSem.francais ?? 1) + '" style="width:44px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'francais\',this.value)" /></label>' +
            '</div>' +
            '<div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center;">' +
                '<label>🎲 Max jeux/Anton/ateliers <input type="number" min="1" max="30" value="' + (revCfg.maxRepropositionsAutonomie ?? 4) + '" style="width:48px;" onchange="configQuotidien.revisionsCfg.maxRepropositionsAutonomie=Math.max(1,parseInt(this.value)||4); sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();" /></label>' +
                '<label>✏️ Max Plan après récré ' +
                    '<select onchange="definirLimitePlanApresRecre(this.value, \''+per+'\', '+semIdx+', document.getElementById(\'inpLimitePlanApresRecre\').value)">' +
                        '<option value="periode" ' + (limCfg.mode==='periode'?'selected':'') + '>Période</option>' +
                        '<option value="semaine" ' + (limCfg.mode==='semaine'?'selected':'') + '>Semaine</option>' +
                    '</select> ' +
                    '<input type="number" id="inpLimitePlanApresRecre" min="1" max="20" value="' + limPlanAffiche + '" style="width:48px;" onchange="definirLimitePlanApresRecre(\''+limCfg.mode+'\', \''+per+'\', '+semIdx+', this.value)" />' +
                '</label>' +
                '<button type="button" class="btn-action" style="padding:4px 9px; font-size:11.5px;" onclick="repartirLeconsSemaineIntelligente(\''+per+'\','+semIdx+',\''+groupe+'\')">📐 Répartir la semaine</button>' +
                '<button type="button" class="filter-btn" style="padding:4px 9px; font-size:11.5px;" onclick="remplirSemaineOuPeriodeAutomatiquement(\'periode\',\''+per+'\','+semIdx+',\''+groupe+'\')">📅 Remplir ' + per + '</button>' +
                '<button type="button" class="filter-btn" style="padding:4px 9px; font-size:11.5px;" onclick="reinitialiserCompteursAutonomiePeriode(\''+groupe+'\')">🔄 Reset compteurs</button>' +
            '</div>' +
        '</div>' +
        '<div style="background:#eff6ff; border:1px solid #93c5fd; border-radius:8px; padding:8px; margin-bottom:10px;">' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
                '<select onchange="progPeriodesData.semaineIndexDash=parseInt(this.value)||0; sauvegarderProgPeriodes(); afficherInterfacePlansQuotidiens();" style="font-size:12px;">' + optionsSemainesPer + '</select>' +
                '<select id="selLeconBasePlacement" style="flex:1; min-width:180px; font-size:12px;" onchange="const op=this.options[this.selectedIndex]; if(op&&op.value){ document.getElementById(\'inpTitreLeconPlacement\').value=op.dataset.titre||\'\'; document.getElementById(\'inpCodeLeconPlacement\').value=op.dataset.code||\'\'; document.getElementById(\'inpSeqLeconPlacement\').value=op.dataset.seq||\'\'; }">' + optsLeconsBase + '</select>' +
                '<input type="text" id="inpTitreLeconPlacement" placeholder="Ou titre de leçon..." style="min-width:140px; font-size:12px;" />' +
                '<input type="text" id="inpCodeLeconPlacement" placeholder="Code" style="width:68px; font-size:12px;" />' +
                '<input type="hidden" id="inpSeqLeconPlacement" />' +
                '<button type="button" class="btn-valid" style="padding:5px 10px; font-size:12px;" onclick="placerLeconDansSemaineJour(\''+per+'\','+semIdx+',\''+groupe+'\',\''+jour+'\', document.getElementById(\'selLeconBasePlacement\').value, document.getElementById(\'inpTitreLeconPlacement\').value, document.getElementById(\'inpCodeLeconPlacement\').value, document.getElementById(\'inpSeqLeconPlacement\').value)">➕ Placer &amp; Compléter</button>' +
            '</div>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:10px;">' +
            '<div class="dash-card" style="background:#f8fbff;"><h4 style="margin-top:0; color:#1b4f72;">👩‍🏫 Leçons (avant récré)</h4>' + rendreListe(pj.lecon1Ids, 'lecon1Ids', true) + '</div>' +
            '<div class="dash-card" style="background:#f4fbf7;"><h4 style="margin-top:0; color:#1e6f50;">🎲 Jeux, Anton &amp; Ateliers (avant récré)</h4>' + rendreListe(pj.autonomie1Ids, 'autonomie1Ids') + '</div>' +
            '<div class="dash-card" style="background:#fffdf7;"><h4 style="margin-top:0; color:#7d6608;">☕ Après récré : Plan (max ' + limPlanAffiche + ' ex.)</h4>' + rendreListe((pj.planIds||[]).slice(0, limPlanAffiche), 'planIds') + '</div>' +
            '<div class="dash-card" style="background:#f5f3ff;"><h4 style="margin-top:0; color:#5b21b6;">🔁 Réactivation du jour</h4>' + (pj.revisionInfo ? escHTML(pj.revisionInfo.label) : '<small>Aucune</small>') + '</div>' +
        '</div>';
}

// ==========================================
// PROGRAMMATION PAR PÉRIODE (CHEVAL, CATÉGORIES, ACCORDÉON, CHARGE & RÉACTIVATION)
// ==========================================
function normaliserPeriodesSequence(val) {
    if (Array.isArray(val)) return [...new Set(val.map(p => String(p || '').trim()).filter(p => PERIODES_LISTE.includes(p)))];
    if (typeof val === 'string' && val.trim()) {
        return val.split(/[+,|/]/).map(p => p.trim()).filter(p => PERIODES_LISTE.includes(p));
    }
    return [];
}

function getPeriodesSequence(matiere, sequence, actsDeLaSequence) {
    const cleSeq = 'SEQ||' + String(matiere || '').trim() + '||' + String(sequence || '').trim();
    if (programmations && programmations[cleSeq] !== undefined) {
        const pers = normaliserPeriodesSequence(programmations[cleSeq]);
        if (pers.length > 0) return pers;
    }
    const collectees = [];
    (actsDeLaSequence || []).forEach(a => {
        const fromAct = normaliserPeriodesSequence(a?.periode);
        if (fromAct.length > 0) collectees.push(...fromAct);
        else if (programmations && programmations[a?.id]) collectees.push(...normaliserPeriodesSequence(programmations[a.id]));
    });
    return [...new Set(collectees)];
}

function getPeriodeEffectiveActivite(act) {
    const pers = normaliserPeriodesSequence(act?.periode);
    if (pers.length > 0) return pers[0];
    if (programmations && typeof programmations === 'object') {
        if (programmations[act?.id]) {
            const pId = normaliserPeriodesSequence(programmations[act.id]);
            if (pId.length > 0) return pId[0];
        }
        const seqs = String(act?.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
        for (const sq of seqs) {
            const pSeq = normaliserPeriodesSequence(programmations['SEQ||' + String(act?.matiere || '').trim() + '||' + sq]);
            if (pSeq.length > 0) return pSeq[0];
        }
    }
    return 'Non_affecte';
}

function getNbLeconsEffectivesActivite(act, groupeClasse) {
    if (!act || !estLeconProf(act)) return 0;
    const nbDirect = parseInt(act.nbFragmentsTotal) || 0;
    if (nbDirect > 1) return nbDirect;
    assurerStructureFragmentationLecons();
    const cleFrag = getCleFragmentationLecon(
        { titre: (act.ressource || '').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim(), leconCode: act.lecon || '' },
        groupeClasse || ''
    );
    const frag = configQuotidien?.fragmentsLecons?.[cleFrag];
    if (frag && parseInt(frag.nbParts) > 1) return parseInt(frag.nbParts);
    return 1;
}

function getRangTriPeriodes(periodesArr) {
    if (!Array.isArray(periodesArr) || periodesArr.length === 0) return 0;
    const idx = PERIODES_LISTE.indexOf(periodesArr[0]);
    return idx === -1 ? 0 : idx + 1;
}

function formaterLabelCategorieProg(typeRes) {
    const brut = String(typeRes || 'Activité').trim();
    const norm = normaliserTexteMatiere(brut);
    if (!brut || norm === 'exercice' || norm === 'exercices' || norm === 'fichier' || norm === 'cahier') return 'exercices';
    if (norm === 'anton') return 'Anton';
    if (norm === 'atelier' || norm === 'ateliers') return 'ateliers';
    if (norm === 'jeu' || norm === 'jeux') return 'jeux';
    if (norm === 'autonomie') return 'autonomie';
    if (norm === 'evaluation' || norm === 'évaluation') return 'évaluations';
    return brut;
}

function formaterResumeCategoriesSequence(acts) {
    const compteurs = new Map();
    (acts || []).forEach(a => {
        if (!a || estLeconProf(a)) return;
        const label = formaterLabelCategorieProg(a.typeRes);
        compteurs.set(label, (compteurs.get(label) || 0) + 1);
    });
    if (compteurs.size === 0) return 'aucune activité';
    return Array.from(compteurs.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
        .map(([label, nb]) => nb + ' ' + label)
        .join(', ');
}

function reglerNbFragmentsSequenceLecon(idAct, nbParts) {
    const act = baseDonnees.find(a => a.id === idAct);
    if (!act) return;
    const n = Math.max(1, Math.min(8, parseInt(nbParts) || 1));
    act.nbFragmentsTotal = n;
    if (n === 1) delete act.nbFragmentsTotal;
    sauvegarderBase();
    afficherProgrammation();
}

function toggleAccordionSequenceProg(cle) {
    if (sequencesDeplieesProg.has(cle)) sequencesDeplieesProg.delete(cle);
    else sequencesDeplieesProg.add(cle);
    afficherProgrammation();
}

function togglePeriodeSequence(matiere, sequence, per) {
    const matNorm = String(matiere || '').trim();
    const seqNorm = String(sequence || '').trim();
    const cleSeq = 'SEQ||' + matNorm + '||' + seqNorm;
    const acts = (Array.isArray(baseDonnees) ? baseDonnees : []).filter(a => {
        if (!a) return false;
        const memeMat = String(a.matiere || '').trim() === matNorm;
        const memeSeq = seqNorm === 'Sans séquence' ? !String(a.sequence || '').trim() : activiteAppartientASequence(a, seqNorm);
        return memeMat && memeSeq;
    });

    let actuelles = getPeriodesSequence(matNorm, seqNorm, acts);
    if (per === 'Non_affecte') actuelles = [];
    else if (actuelles.includes(per)) actuelles = actuelles.filter(p => p !== per);
    else actuelles = [...actuelles, per].slice(-2).sort((a, b) => PERIODES_LISTE.indexOf(a) - PERIODES_LISTE.indexOf(b));

    if (actuelles.length === 0) delete programmations[cleSeq];
    else programmations[cleSeq] = actuelles.join('+');

    const valeurAct = actuelles.join('+');
    acts.forEach(a => {
        a.periode = valeurAct;
        if (actuelles.length === 0) delete programmations[a.id];
        else programmations[a.id] = actuelles[0];
    });

    sauvegarderProgrammations();
    sauvegarderBase();
    afficherProgrammation();
    afficherBase();
}

function affecterPeriodeActivite(idAct, per) {
    const a = baseDonnees.find(x => x.id === idAct);
    if (!a) return;
    a.periode = per === 'Non_affecte' ? '' : per;
    if (per === 'Non_affecte') delete programmations[idAct];
    else programmations[idAct] = per;
    sauvegarderProgrammations();
    sauvegarderBase();
    afficherProgrammation();
    afficherBase();
}

function afficherProgrammation() {
    afficherInterfacePlansQuotidiens();
    const cont = document.getElementById('contenuProgrammation');
    if (!cont) return;

    const niv = document.getElementById('selectNiveauProg')?.value || 'Tous';
    const matFiltre = document.getElementById('selectMatiereProg')?.value || 'Toutes';
    const perFiltre = document.getElementById('selectPeriodeProg')?.value || 'Toutes';
    const groupePourFrag = (niv === 'CM1' || niv === 'CM2') ? 'CM1-CM2' : niv;

    const parMatiere = {};
    const chargeParPeriode = { Non_affecte: { lecons: 0, acts: 0 } };
    PERIODES_LISTE.forEach(p => { chargeParPeriode[p] = { lecons: 0, acts: 0 }; });

    (Array.isArray(baseDonnees) ? baseDonnees : []).forEach(a => {
        if (!a) return;
        const nivAct = String(a.niveau || '');
        if (niv !== 'Tous' && nivAct && !nivAct.toUpperCase().includes(niv.toUpperCase())) return;
        const mat = String(a.matiere || 'Sans matière').trim() || 'Sans matière';
        if (matFiltre !== 'Toutes' && mat !== matFiltre) return;
        const seqs = String(a.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
        (seqs.length > 0 ? seqs : ['Sans séquence']).forEach(sq => {
            if (!parMatiere[mat]) parMatiere[mat] = {};
            if (!parMatiere[mat][sq]) parMatiere[mat][sq] = [];
            parMatiere[mat][sq].push(a);
        });
    });

    const matieresTriees = Object.keys(parMatiere).sort((a, b) => a.localeCompare(b, 'fr'));
    let htmlSections = '';
    let totalSequencesAffichees = 0;

    matieresTriees.forEach(mat => {
        const seqsObj = parMatiere[mat];
        const lignesPreparees = Object.keys(seqsObj).map(sq => {
            const acts = seqsObj[sq];
            const periodesSeq = getPeriodesSequence(mat, sq, acts);
            const labelPer = periodesSeq.length > 0 ? periodesSeq.join(' + ') : 'Non_affecte';

            const groupesLecons = new Map();
            let nbActivites = 0;
            acts.forEach(a => {
                if (estLeconProf(a)) {
                    const racine = (a.ressource || a.sequence || a.id).replace(/\s*\(\d+\/\d+\)\s*$/, '').trim().toLowerCase();
                    groupesLecons.set(racine, Math.max(groupesLecons.get(racine) || 0, getNbLeconsEffectivesActivite(a, groupePourFrag)));
                } else nbActivites++;
            });
            const nbLecons = Array.from(groupesLecons.values()).reduce((acc, n) => acc + n, 0);

            if (periodesSeq.length === 0) {
                chargeParPeriode.Non_affecte.lecons += nbLecons;
                chargeParPeriode.Non_affecte.acts += nbActivites;
            } else {
                periodesSeq.forEach(p => {
                    chargeParPeriode[p].lecons += nbLecons;
                    chargeParPeriode[p].acts += nbActivites;
                });
            }

            if (perFiltre !== 'Toutes') {
                if (perFiltre === 'Non_affecte' && periodesSeq.length > 0) return null;
                if (perFiltre !== 'Non_affecte' && !periodesSeq.includes(perFiltre)) return null;
            }
            if (filtreProgSpecial === 'cheval' && periodesSeq.length < 2) return null;
            if (filtreProgSpecial === 'incomplet' && nbLecons > 0 && nbActivites > 0) return null;

            return { sq, acts, periodesSeq, labelPer, rang: getRangTriPeriodes(periodesSeq), nbLecons, nbActivites };
        }).filter(Boolean).sort((a, b) => a.rang !== b.rang ? a.rang - b.rang : a.sq.localeCompare(b.sq, 'fr'));

        if (lignesPreparees.length === 0) return;
        totalSequencesAffichees += lignesPreparees.length;

        const lignesHtml = lignesPreparees.map(item => {
            const cleAcc = mat + '||' + item.sq;
            const estOuvert = sequencesDeplieesProg.has(cleAcc);
            const detailCategories = formaterResumeCategoriesSequence(item.acts);
            const boutons = PERIODES_LISTE.map(px =>
                '<button type="button" class="prog-pill ' + (item.periodesSeq.includes(px) ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(mat) + '\',\'' + escJS(item.sq) + '\',\'' + px + '\')">' + px + '</button>'
            ).join('') + '<button type="button" class="prog-pill ' + (item.periodesSeq.length === 0 ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(mat) + '\',\'' + escJS(item.sq) + '\',\'Non_affecte\')">Non affecté</button>';
            const badgeCheval = item.periodesSeq.length === 2 ? ' <span style="background:#fef9e7; color:#7d6608; border:1px solid #f5b041; border-radius:999px; padding:1px 7px; font-size:11px; font-weight:700;">À cheval : ' + escHTML(item.labelPer) + '</span>' : '';
            const btnReact = item.periodesSeq.length > 0
                ? ' <button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="planifierReactivationsSequenceUlterieures(\'' + escJS(mat) + '\',\'' + escJS(item.sq) + '\',\'' + escJS(groupePourFrag === 'Tous' ? 'CM1-CM2' : groupePourFrag) + '\',\'' + item.periodesSeq[0] + '\')">🔁 Réactiver P+1..P5</button>'
                : '';

            let trDetail = '';
            if (estOuvert) {
                const subRows = item.acts.map(a => {
                    if (estLeconProf(a)) {
                        const fr = parseInt(a.nbFragmentsTotal) || 1;
                        return '<tr><td>👩‍🏫 <strong>' + escHTML(a.ressource) + '</strong></td><td>Leçon</td><td>Couper en <select onchange="reglerNbFragmentsSequenceLecon(\''+escJS(a.id)+'\',this.value)">' + [1,2,3,4,5,6].map(n => '<option value="'+n+'" '+(fr===n?'selected':'')+'>'+n+'x</option>').join('') + '</select></td></tr>';
                    }
                    return '<tr><td>' + (imagesParType[a.typeRes] || '📌') + ' ' + escHTML(a.ressource) + '</td><td>' + escHTML(a.typeRes || '') + '</td><td>Ordre #<input type="number" min="1" max="99" value="'+(parseInt(a.ordreExo)||'')+'" style="width:46px;" onchange="const act=baseDonnees.find(x=>x.id===\''+escJS(a.id)+'\'); if(act){act.ordreExo=parseInt(this.value)||0; sauvegarderBase();}" /></td></tr>';
                }).join('');
                trDetail = '<tr style="background:#f8fafc;"><td colspan="3"><table class="table-classique" style="margin:4px 0;"><tbody>' + subRows + '</tbody></table></td></tr>';
            }

            return '<tr>' +
                '<td><button type="button" class="filter-btn" style="padding:1px 6px; margin-right:6px;" onclick="toggleAccordionSequenceProg(\'' + escJS(cleAcc) + '\')">' + (estOuvert ? '▴' : '▾') + '</button><strong>' + escHTML(item.sq) + '</strong>' + badgeCheval + btnReact + '</td>' +
                '<td><div><strong>' + item.nbLecons + '</strong> leçon(s) • <strong>' + item.nbActivites + '</strong> activité(s)</div><small style="color:#475569;">' + escHTML(detailCategories) + '</small></td>' +
                '<td style="white-space:nowrap;">' + boutons + '</td>' +
            '</tr>' + trDetail;
        }).join('');

        htmlSections += '<div class="card-panel" style="margin-bottom:12px;"><h3 style="margin:0 0 8px; color:#1b4f72;">' + escHTML(mat) + '</h3>' +
            '<table class="table-classique"><thead><tr><th>Séquence</th><th>Volume prévu</th><th style="width:360px;">Période(s) (2 max)</th></tr></thead><tbody>' + lignesHtml + '</tbody></table></div>';
    });

    const bandeauCharge = '<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">' +
        ['Non_affecte', ...PERIODES_LISTE].map(p =>
            '<div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:4px 8px; font-size:11.5px;"><strong>' + (p === 'Non_affecte' ? 'Non aff.' : p) + ' :</strong> ' + chargeParPeriode[p].lecons + ' lec. / ' + chargeParPeriode[p].acts + ' act.' +
            (p !== 'Non_affecte' ? ' <button type="button" style="border:none; background:none; cursor:pointer; padding:0 2px;" title="Exporter JSON ' + p + '" onclick="exporterSauvegardePeriodeJSON(\'' + p + '\')">💾</button>' : '') + '</div>'
        ).join('') + '</div>';

    const barreFiltresSpeciaux = '<div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">' +
        '<button type="button" class="filter-btn ' + (filtreProgSpecial === 'tous' ? 'active' : '') + '" onclick="filtreProgSpecial=\'tous\'; afficherProgrammation();">Toutes</button>' +
        '<button type="button" class="filter-btn ' + (filtreProgSpecial === 'cheval' ? 'active' : '') + '" onclick="filtreProgSpecial=\'cheval\'; afficherProgrammation();">À cheval (2 périodes)</button>' +
        '<button type="button" class="filter-btn ' + (filtreProgSpecial === 'incomplet' ? 'active' : '') + '" onclick="filtreProgSpecial=\'incomplet\'; afficherProgrammation();">Sans leçon / Sans atelier</button>' +
    '</div>';

    cont.innerHTML = bandeauCharge + barreFiltresSpeciaux +
        '<p style="font-size:0.85rem; color:#475569; margin:0 0 10px;"><strong>' + totalSequencesAffichees + '</strong> séquence(s) triée(s) : Non affectées → P1 → P2 → P3 → P4 → P5.</p>' +
        (totalSequencesAffichees ? htmlSections : '<div class="empty-state">Aucune séquence pour ce filtre.</div>');
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 4/4)
// ==========================================

function genererHtmlFicheQuotidienneEleve(eleve, per, semIdx, jour) {
    assurerStructureEleve(eleve);
    const groupe = getGroupeClassePourNiveau(eleve.niveau);
    const nivParc = getNiveauParcoursEleve(eleve);
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    const idsPlan = (pj.planIds || []).slice(0, getLimitePlanApresRecre(per, semIdx, groupe, nivParc));
    const actRev = pj.revisionId ? baseDonnees.find(b => b.id === pj.revisionId) : null;

    const rendre = ids => (!ids || !ids.length) ? '<div style="color:#94a3b8;">—</div>' : ids.map(idA => {
        const a = baseDonnees.find(b => b.id === idA);
        return a ? '<div>☐ <strong>' + escHTML(a.ressource) + '</strong> ' + getInfosActivitePourEleve(a, eleve).badgeLivre + '</div>' : '';
    }).join('');

    return '<div class="fiche-quotidienne-card" style="border:1.5px solid #1b4f72; border-radius:8px; padding:8px 10px; background:#fff; display:flex; flex-direction:column; justify-content:space-between; height:100%;">' +
        '<div>' +
            '<div style="display:flex; justify-content:space-between; border-bottom:1.5px solid #1b4f72; padding-bottom:4px; margin-bottom:5px;">' +
                '<strong>' + escHTML(eleve.nom) + '</strong> <span>(' + escHTML(eleve.niveau) + ' • ' + getLabelParcoursNiveau(nivParc) + ')</span>' +
                '<span>' + escHTML(jour) + '</span>' +
            '</div>' +
            '<div style="margin-bottom:4px;"><strong style="color:#1b4f72;">👩‍🏫 Leçons :</strong>' + rendre([...(pj.lecon1Ids||[]), ...(pj.lecon2Ids||[])]) + '</div>' +
            '<div style="margin-bottom:5px;"><strong style="color:#1e6f50;">🎲 Jeux, Anton &amp; Ateliers :</strong>' + rendre(pj.autonomie1Ids) + '</div>' +
            '<div style="margin:6px 0; padding:3px 8px; text-align:center; font-weight:700; font-size:0.82em; background:#f1f5f9; border-top:1px dashed #64748b; border-bottom:1px dashed #64748b; border-radius:4px;">☕ Récréation</div>' +
            '<div style="margin-bottom:4px;"><strong style="color:#7d6608;">✏️ Exercices en autonomie (Plan de travail) :</strong>' + rendre(idsPlan) + '</div>' +
            (actRev ? '<div><strong style="color:#5b21b6;">🔁 Réactivation :</strong><div>☐ ' + escHTML(actRev.ressource) + ' ' + getInfosActivitePourEleve(actRev, eleve).badgeLivre + '</div></div>' : '') +
        '</div>' +
        '<div style="border-top:1px dashed #cbd5e1; padding-top:3px; font-size:0.78em; color:#64748b; display:flex; justify-content:space-between;">' +
            '<span>Bilan : 😊   😐</span><span>Signature :</span>' +
        '</div>' +
    '</div>';
}

function rafraichirFicheImpression() {
    const zone = document.getElementById('zoneFichesImpression');
    if (!zone) return;
    const per = progPeriodesData.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    const jour = configQuotidien.jourActif || 'Lundi';
    const dateISO = getDateISODuCreneau(per, semIdx, jour);
    const presents = getElevesTries(false).filter(e => !estEleveAbsentCeJour(e, dateISO, jour, 'matin'));
    if (!presents.length) { zone.innerHTML = '<div class="empty-state">Aucun élève présent.</div>'; return; }
    let html = '';
    for (let i = 0; i < presents.length; i += 4) {
        html += '<div class="plan-eleve-page" style="display:grid; grid-template-columns:1fr 1fr; grid-template-rows:1fr 1fr; gap:6mm; height:278mm; font-size:' + (parseFloat(configImpression.taillePolice)||11) + 'pt;">' +
            presents.slice(i, i + 4).map(el => genererHtmlFicheQuotidienneEleve(el, per, semIdx, jour)).join('') + '</div>';
    }
    zone.innerHTML = html;
}

function changementEleveImpression() { rafraichirFicheImpression(); }
function modifierTaillePoliceImpression(delta) {
    const inp = document.getElementById('printInputTaillePolice');
    if (!inp) return;
    inp.value = Math.max(6, Math.min(22, (parseFloat(inp.value) || 11) + delta));
    sauvegarderConfigImpression();
}

function calculerCouleurAutomatique(matiere) { return normaliserTexteMatiere(matiere).includes('math') ? '#e0f2fe' : '#f1f5f9'; }
function calculerProchainSymboleAtelier() { return 'A' + (baseDonnees.length + 1); }
function getNiveauxCochesFormulaire(sel = '.cb-niveau-form') { return Array.from(document.querySelectorAll(sel + ':checked')).map(cb => cb.value); }
function verifierNiveauxCMFormSimple() {}
function gererCocheEstLeconSimple(c) { const s = document.getElementById('selectTypeRessource'); if (c && s) s.value = 'Leçon'; }
function ajouterTagSequenceSimple() { const i = document.getElementById('inputSequencePickerSimple'); if (i?.value.trim()) { tagsSeqSimpleTemp.push(i.value.trim()); i.value = ''; rendreTagsFormulaireSimple(); } }
function ajouterTagCompetenceSimple() { const i = document.getElementById('inputCompetencePickerSimple'); if (i?.value.trim()) { tagsCompSimpleTemp.push(i.value.trim()); i.value = ''; rendreTagsFormulaireSimple(); } }
function rendreTagsFormulaireSimple() {
    const zS = document.getElementById('tagsSequencesSimple');
    const zC = document.getElementById('tagsCompetencesSimple');
    if (zS) zS.innerHTML = tagsSeqSimpleTemp.map((t, i) => '<span class="seq-tag-pill">' + escHTML(t) + ' <span class="comp-tag-remove" onclick="tagsSeqSimpleTemp.splice('+i+',1);rendreTagsFormulaireSimple();">×</span></span>').join('');
    if (zC) zC.innerHTML = tagsCompSimpleTemp.map((t, i) => '<span class="comp-tag-pill">' + escHTML(t) + ' <span class="comp-tag-remove" onclick="tagsCompSimpleTemp.splice('+i+',1);rendreTagsFormulaireSimple();">×</span></span>').join('');
}

function enregistrerActiviteBase() {
    const ressource = (document.getElementById('inputRessource')?.value || '').trim();
    const competence = tagsCompSimpleTemp.join(' | ');
    if (!ressource && !competence) return showToast('Saisissez un intitulé.', 'error');
    const payload = {
        matiere: (document.getElementById('inputMatiere')?.value || '').trim(),
        sequence: tagsSeqSimpleTemp.join(' | '),
        lecon: (document.getElementById('inputLecon')?.value || '').trim(),
        competence, ressource: ressource || competence,
        typeRes: document.getElementById('selectTypeRessource')?.value || 'Atelier',
        refNiv1: (document.getElementById('inputVarianteJaune')?.value || '').trim(),
        refNiv2: (document.getElementById('inputPageManuel')?.value || '').trim(),
        refNiv3: (document.getElementById('inputPageOrange')?.value || '').trim(),
        periode: document.getElementById('selectPeriodeForm')?.value || '',
        niveau: getNiveauxCochesFormulaire().join(', ') || 'CP',
        estLecon: Boolean(document.getElementById('cbEstLecon')?.checked)
    };
    const newId = 'act_' + Date.now();
    baseDonnees.push({ id: newId, ...payload });
    sauvegarderBase();
    postEditGlobal();
    showToast('✅ Activité ajoutée !', 'success');
}

function editerActiviteBase(idAct) { const a = baseDonnees.find(x => x.id === idAct); if (a) { idEditionBase = idAct; document.getElementById('inputRessource').value = a.ressource || ''; } }
function annulerEditionBase() { idEditionBase = null; }
function supprimerActiviteBase(idAct) { baseDonnees = baseDonnees.filter(a => a.id !== idAct); sauvegarderBase(); postEditGlobal(); }
function viderBase() { if (confirm('Vider la base ?')) { baseDonnees = []; sauvegarderBase(); postEditGlobal(); } }
function filtrerBaseMatiere(v) { filtreMatiereBase = v || 'Toutes'; afficherBase(); }
function filtrerBaseSequence(v) { filtreSequenceBase = v || 'Toutes'; afficherBase(); }
function filtrerBaseType(v) { filtreTypeBase = v || 'Tous'; afficherBase(); }
function cocherToutBase(e) { document.querySelectorAll('.cb-row-base').forEach(cb => cb.checked = e); majBarreActionGroupeeBase(); }
function majBarreActionGroupeeBase() { const n = document.querySelectorAll('.cb-row-base:checked').length; const el = document.getElementById('nbAteliersCochesBase'); if (el) el.textContent = n; const b = document.getElementById('barreActionGroupeeBase'); if (b) b.style.display = n ? 'block' : 'none'; }
function appliquerModificationGroupeeBase() {}
function supprimerSelectionGroupeeBase() { const ids = Array.from(document.querySelectorAll('.cb-row-base:checked')).map(c => c.value); baseDonnees = baseDonnees.filter(a => !ids.includes(a.id)); sauvegarderBase(); postEditGlobal(); }

function afficherBase() {
    const tbody = document.getElementById('tableBaseDonnees');
    if (!tbody) return;
    const rech = (document.getElementById('inputRechercheBase')?.value || '').trim().toLowerCase();
    const filtres = baseDonnees.filter(a => {
        if (filtreNiveauBase !== 'Tous' && !(a.niveau || '').includes(filtreNiveauBase)) return false;
        if (filtreMatiereBase !== 'Toutes' && (a.matiere || '') !== filtreMatiereBase) return false;
        if (filtreSequenceBase !== 'Toutes' && !activiteAppartientASequence(a, filtreSequenceBase)) return false;
        if (filtreTypeBase !== 'Tous' && (a.typeRes || '') !== filtreTypeBase) return false;
        if (rech && !JSON.stringify(a).toLowerCase().includes(rech)) return false;
        return true;
    });
    const cpt = document.getElementById('compteurBaseAffichee');
    if (cpt) cpt.textContent = filtres.length;
    tbody.innerHTML = filtres.slice(0, 300).map(a => '<tr><td><input type="checkbox" class="cb-row-base" value="'+a.id+'" onchange="majBarreActionGroupeeBase()"/></td><td>'+escHTML(a.niveau||'')+'</td><td>'+escHTML(a.periode||programmations[a.id]||'')+'</td><td>'+escHTML(a.matiere||'')+'</td><td>'+escHTML(a.competence||'')+'</td><td><strong>'+escHTML(a.ressource||'')+'</strong></td><td>'+escHTML(a.typeRes||'')+'</td><td>'+escHTML(a.personnes||'')+'</td><td>'+escHTML(a.symbole||'')+'</td><td><button type="button" class="btn-remove" onclick="supprimerActiviteBase(\''+a.id+'\')">🗑️</button></td></tr>').join('');
}

function toggleAfficherArchives() { afficherArchivesDash = !afficherArchivesDash; rafraichirDashboard(); }
function viderArchives() { archivesEleves = []; sauvegarderArchives(); rafraichirDashboard(); }
function rafraichirDashboard() {
    const cont = document.getElementById('dashboardContent');
    if (!cont) return;
    cont.innerHTML = '<div class="card-panel"><h3>👥 Élèves actifs : ' + eleves.length + ' • 📚 Activités : ' + baseDonnees.length + '</h3></div>';
}
function afficherChoixEtiquettes() { genererApercuEtiquettes(); }
function cocherToutesEtiquettes() {}
function genererApercuEtiquettes() {}
function lancerImpressionEtiquettes() { window.print(); }
function afficherMatrice() { const c = document.getElementById('conteneurMatrice'); if (c) c.innerHTML = '<div class="card-panel">📌 Repères actifs (' + baseDonnees.length + ' activités).</div>'; }
function genererBilanEleve() {}
function exporterBilanEdulivret() {}

function exporterSauvegardePeriodeJSON(perCible) {
    const actsFiltres = baseDonnees.filter(a => getPeriodesSequence(a.matiere, a.sequence, [a]).includes(perCible));
    const blob = new Blob([JSON.stringify({ periode: perCible, dateExport: new Date().toISOString(), baseDonnees: actsFiltres }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'classe-unique-' + perCible + '-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
}

function exporterSauvegardeJSON() {
    const blob = new Blob([JSON.stringify({ baseDonnees, eleves, archivesEleves, programmations, progPeriodesData, configQuotidien, configImpression, imagesParType }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'classe-unique-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
}
function restaurerSauvegarde() { document.getElementById('inputFichierJson')?.click(); }
function restaurerFichierJSON(ev) { const f = ev.target?.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = e => importerObjetSauvegarde(e.target.result); r.readAsText(f); }
function restaurerDepuisTexteColle() { importerObjetSauvegarde(document.getElementById('textareaJsonSecours')?.value || ''); }
function importerObjetSauvegarde(str) {
    try {
        const o = JSON.parse(str);
        if (Array.isArray(o.baseDonnees)) baseDonnees = o.baseDonnees;
        if (Array.isArray(o.eleves)) eleves = o.eleves;
        if (o.configQuotidien) configQuotidien = o.configQuotidien;
        postEditGlobal();
        showToast('📥 Restauration OK', 'success');
    } catch (e) { showToast('❌ JSON invalide', 'error'); }
}
function enregistrerSnapshotAuto() {}
function viderCacheApplication() { if ('caches' in window) caches.keys().then(ks => ks.forEach(k => caches.delete(k))); }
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
let dernierUpdatedAtFirebase = '';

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
    if (raw.base !== undefined || raw.baseDonnees !== undefined || raw.eleves !== undefined || raw.configQuotidien !== undefined || raw.progPeriodesData !== undefined || raw.programmations !== undefined) {
        return raw;
    }
    for (const cle of Object.keys(raw)) {
        const sous = raw[cle];
        if (sous && typeof sous === "object" && (sous.base !== undefined || sous.baseDonnees !== undefined || sous.eleves !== undefined || sous.configQuotidien !== undefined)) {
            return sous;
        }
    }
    return raw;
}

function appliquerDonneesRecuesFirebase(rawData) {
    const source = trouverObjetDonneesClasse(rawData);
    if (!source || typeof source !== "object") return false;
    let aChange = false;

    if (source.updatedAt) dernierUpdatedAtFirebase = source.updatedAt;

    const rawBase = source.base !== undefined ? source.base : source.baseDonnees;
    if (rawBase !== undefined) {
        baseDonnees = normaliserListeFirebase(rawBase);
        sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
        aChange = true;
    }
    if (source.eleves !== undefined) {
        eleves = normaliserListeFirebase(source.eleves);
        eleves.forEach(assurerStructureEleve);
        sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
        aChange = true;
    }
    const rawArchives = source.archivesEleves !== undefined ? source.archivesEleves : source.archives;
    if (rawArchives !== undefined) {
        archivesEleves = normaliserListeFirebase(rawArchives);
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
    if (source.printConfig && typeof source.printConfig === "object") {
        configImpression = { ...configImpression, ...source.printConfig };
        sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression);
        aChange = true;
    } else if (source.configImpression && typeof source.configImpression === "object") {
        configImpression = source.configImpression;
        sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression);
        aChange = true;
    }
    const rawImages = source.images || source.imagesParType;
    if (rawImages && typeof rawImages === "object") {
        imagesParType = { ...imagesParType, ...rawImages };
        sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType);
        aChange = true;
    }
    if (typeof source.theme === "string" && source.theme) {
        appliquerThemeVisuel(source.theme);
        aChange = true;
    }
    if (aChange && typeof postEditGlobal === "function") postEditGlobal();
    return aChange;
}

function initialiserFirebaseClasse() {
    try {
        if (!window.firebase) return majStatutFirebaseUI("⚠️ SDK Firebase non chargé", "#c0392b");
        if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG_CLASSE);
        firebaseDbRef = firebase.database().ref(FIREBASE_CHEMIN_CLASSE);
        synchronisationFirebaseActive = true;
        majStatutFirebaseUI("☁️ Lecture de classe_data...", "#2980b9");
        chargerDepuisFirebase();
    } catch (err) {
        majStatutFirebaseUI("⚠️ Erreur connexion Firebase", "#c0392b");
    }
}

function pousserBranchesFirebase(branches = {}) {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    if (branches.base !== undefined && (!Array.isArray(branches.base) || branches.base.length === 0)) {
        return majStatutFirebaseUI("⚠️ Envoi annulé (base locale vide)", "#d35400");
    }
    const payload = { updatedAt: new Date().toISOString(), ...branches };
    firebaseDbRef.update(payload)
        .then(() => {
            dernierUpdatedAtFirebase = payload.updatedAt;
            majStatutFirebaseUI("☁️ Synchronisé (" + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ")", "#1e8449");
        })
        .catch(() => majStatutFirebaseUI("⚠️ Échec envoi Firebase", "#c0392b"));
}

function pousserVersFirebaseMaintenant() {
    if (!Array.isArray(baseDonnees) || baseDonnees.length === 0) {
        return majStatutFirebaseUI("⚠️ Envoi annulé (base locale vide)", "#d35400");
    }
    const elevesMap = {};
    eleves.forEach((e, i) => { elevesMap[e.id || ("eleve_" + i)] = e; });
    pousserBranchesFirebase({
        base: baseDonnees,
        eleves: elevesMap,
        archives: archivesEleves,
        programmations,
        progPeriodesData,
        configQuotidien,
        printConfig: configImpression,
        images: imagesParType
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
    firebaseDbRef.once("value").then((snap) => {
        const data = snap.val();
        if (!data) return majStatutFirebaseUI("☁️ Nœud classe_data vide", "#2980b9");
        const ok = appliquerDonneesRecuesFirebase(data);
        if (ok) {
            majStatutFirebaseUI("☁️ Données restaurées : " + baseDonnees.length + " activités et " + eleves.length + " élèves", "#1e8449");
            showToast("☁️ Données de classe_data restaurées !", "success");
        } else {
            majStatutFirebaseUI("☁️ Clés : " + Object.keys(data).join(", "), "#2980b9");
        }
    }).catch((err) => {
        majStatutFirebaseUI("⚠️ Lecture refusée : " + (err?.code || "règles/réseau"), "#c0392b");
    });
}

// ==========================================
// NAVIGATION, LISTES DÉROULANTES & INITIALISATION UNIQUE
// ==========================================
function majSelectsEtDatalists() {
    const matieres = [...new Set(baseDonnees.map(a => a.matiere).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const sequences = [...new Set(baseDonnees.flatMap(a => (a.sequence || '').split('|').map(s => s.trim())).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const types = Object.keys(imagesParType || TYPES_DEFAUT);

    const selType = document.getElementById('selectTypeRessource');
    if (selType) selType.innerHTML = types.map(t => '<option value="' + escHTML(t) + '">' + (imagesParType[t] || '') + ' ' + escHTML(t) + '</option>').join('');

    ['selectFiltreMatiereBase', 'selectMatiereProg', 'selectMatiereEtiquettes'].forEach(id => {
        const s = document.getElementById(id);
        if (!s) return;
        const valPrec = s.value || 'Toutes';
        s.innerHTML = '<option value="Toutes">Toutes matières</option>' + matieres.map(m => '<option value="' + escHTML(m) + '">' + escHTML(m) + '</option>').join('');
        s.value = valPrec;
    });

    const sSeq = document.getElementById('selectFiltreSequenceBase');
    if (sSeq) sSeq.innerHTML = '<option value="Toutes">Toutes séquences</option>' + sequences.map(sq => '<option value="' + escHTML(sq) + '">' + escHTML(sq) + '</option>').join('');

    ['selectFiltreTypeBase', 'selectTypeEtiquettes'].forEach(id => {
        const s = document.getElementById(id);
        if (s) s.innerHTML = '<option value="Tous">Tous supports</option>' + types.map(t => '<option value="' + escHTML(t) + '">' + escHTML(t) + '</option>').join('');
    });

    const barreNiv = document.getElementById('barreFiltresNiveauxBase');
    if (barreNiv) barreNiv.innerHTML = ['Tous','CP','CE1','CE2','CM1','CM2'].map(n => '<button type="button" class="filter-btn '+(filtreNiveauBase===n?'active':'')+'" onclick="filtreNiveauBase=\''+n+'\';afficherBase();">'+n+'</button>').join('');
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
    document.getElementById(idPage)?.classList.add('active');
    btn?.classList.add('active');
    if (idPage === 'pageSuivi' && typeof afficherRecapElevesSuivi === 'function') afficherRecapElevesSuivi();
    if (idPage === 'pageProg') afficherProgrammation();
    if (idPage === 'pageImpression') {
        if (typeof majSemainesImpressionSelect === 'function') majSemainesImpressionSelect();
        rafraichirFicheImpression();
    }
    if (idPage === 'pageDashboard') rafraichirDashboard();
    if (idPage === 'pageBase') afficherBase();
    if (idPage === 'pageMatrice') afficherMatrice();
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
    appliquerThemeVisuel(localStorage.getItem(STORAGE_KEYS.THEME) || 'classique');

    postEditGlobal();
    setTimeout(initialiserFirebaseClasse, 250);
});
