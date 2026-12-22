// ==========================================
// CLASSE UNIQUE — SCRIPT.JS INTÉGRAL (PARTIE 1/4)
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
const NIVEAUX_CRENEAU_EDT = ['TOUS', 'CP', 'CE1', 'CE2', 'CM1-CM2'];

const CRENEAUX_LECON_20MIN = [
    { slot: 'c1', horaire: '08h40 - 09h00', label: 'Créneau 1 (8h40)' },
    { slot: 'c2', horaire: '09h00 - 09h20', label: 'Créneau 2 (9h00)' },
    { slot: 'c3', horaire: '09h20 - 09h40', label: 'Créneau 3 (9h20)' },
    { slot: 'c4', horaire: '09h40 - 10h00', label: 'Créneau 4 (9h40)' }
];

const MATIERES_SOUS_MATIERES_EDT = [
    'Mathématiques',
    'Mathématiques - Numération',
    'Mathématiques - Calcul',
    'Mathématiques - Géométrie',
    'Mathématiques - Grandeurs et mesures',
    'Français - Orthographe',
    'Français - Grammaire',
    'Français - Conjugaison',
    'Français - Lexique',
    'Français - Lecture / Étude de la langue'
];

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
let dernieresPropositionsComblement = [];
let afficherArchivesDash = false;
let tagsSeqSimpleTemp = [];
let tagsCompSimpleTemp = [];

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

function creerProgPeriodesDefaut() {
    const periodes = {};
    PERIODES_LISTE.forEach((p, idx) => {
        const sems = [];
        for (let s = 0; s < 7; s++) sems.push({ numero: s + 1, dateDebut: '' });
        periodes[p] = { nom: p, semaines: sems, ordre: idx + 1 };
    });
    return {
        periodeActiveDash: 'P1',
        semaineIndexDash: 0,
        datesBloquees: [],
        evenementsPeriodes: { P1: [], P2: [], P3: [], P4: [], P5: [] },
        periodes
    };
}

function assurerStructureProgPeriodes() {
    if (!progPeriodesData || typeof progPeriodesData !== 'object') progPeriodesData = creerProgPeriodesDefaut();
    if (!progPeriodesData.periodes || typeof progPeriodesData.periodes !== 'object') progPeriodesData.periodes = creerProgPeriodesDefaut().periodes;
    PERIODES_LISTE.forEach(p => {
        if (!progPeriodesData.periodes[p]) progPeriodesData.periodes[p] = { nom: p, semaines: [{ numero: 1, dateDebut: '' }] };
        if (!Array.isArray(progPeriodesData.periodes[p].semaines) || progPeriodesData.periodes[p].semaines.length === 0) {
            progPeriodesData.periodes[p].semaines = [{ numero: 1, dateDebut: '' }];
        }
    });
    if (!Array.isArray(progPeriodesData.datesBloquees)) progPeriodesData.datesBloquees = [];
    if (!progPeriodesData.evenementsPeriodes || typeof progPeriodesData.evenementsPeriodes !== 'object') {
        progPeriodesData.evenementsPeriodes = { P1: [], P2: [], P3: [], P4: [], P5: [] };
    }
    PERIODES_LISTE.forEach(p => {
        if (!Array.isArray(progPeriodesData.evenementsPeriodes[p])) progPeriodesData.evenementsPeriodes[p] = [];
    });
    if (!progPeriodesData.periodeActiveDash) progPeriodesData.periodeActiveDash = 'P1';
    if (progPeriodesData.semaineIndexDash === undefined) progPeriodesData.semaineIndexDash = 0;
}

function creerConfigQuotidienDefaut() {
    const quotasParGroupe = {};
    const ordreLeconsParGroupe = {};
    GROUPES_CLASSE.forEach(g => {
        quotasParGroupe[g] = { autonomie1: 2, autonomie2: 1, planNiv1: 2, planNiv2: 3, planNiv3: 4, inclureRevision: true };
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
        revisionsCfg: { minSemaines: 1, maxSemaines: 10, jusquaFinAnnee: true, alternerMathsFrancais: true, maxRepropositionsAutonomie: 4 },
        limitesPlanApresRecre: { mode: 'periode', parPeriode: { P1: 3, P2: 3, P3: 3, P4: 3, P5: 3 }, parSemaine: {} },
        etatsLecons: {},
        leconsValidees: {},
        fragmentsLecons: {},
        rituelsEntree: [
            { id: 'rit_1', label: 'Dictée du jour', jours: ['Lundi', 'Mardi', 'Jeudi', 'Vendredi'], groupes: ['CE1', 'CE2', 'CM1-CM2'] },
            { id: 'rit_2', label: 'Phrase du jour', jours: ['Lundi', 'Jeudi'], groupes: ['CP', 'CE1', 'CE2', 'CM1-CM2'] },
            { id: 'rit_3', label: 'Problème du jour', jours: ['Mardi', 'Vendredi'], groupes: ['CP', 'CE1', 'CE2', 'CM1-CM2'] }
        ],
        edtGrille20Min: {},
        tempsJour: [
            { id: 't1', titre: '1. Rituels & Leçons (20 min)', horaire: '08h40 - 10h00' },
            { id: 't2', titre: '2. Jeux, Anton & Ateliers', horaire: '10h00 - 10h20' },
            { id: 't3', titre: '3. Récréation', horaire: '10h20 - 10h40' },
            { id: 't4', titre: '4. Plan de travail (exercices)', horaire: '10h40 - 11h45' },
            { id: 't5', titre: '5. Réactivations espacées', horaire: '13h45 - 14h30' }
        ]
    };
}

function normaliserSlotEDT20Min(val) {
    if (Array.isArray(val)) return { niveauCible: 'TOUS', matieres: val.filter(Boolean) };
    if (val && typeof val === 'object') {
        return {
            niveauCible: NIVEAUX_CRENEAU_EDT.includes(val.niveauCible) ? val.niveauCible : 'TOUS',
            matieres: Array.isArray(val.matieres) ? val.matieres.filter(Boolean) : []
        };
    }
    return { niveauCible: 'TOUS', matieres: [] };
}

function assurerStructureEDT20MinEtEvenements() {
    assurerStructureProgPeriodes();
    if (!configQuotidien || typeof configQuotidien !== 'object') return;
    if (!Array.isArray(configQuotidien.rituelsEntree) || configQuotidien.rituelsEntree.length === 0) {
        configQuotidien.rituelsEntree = creerConfigQuotidienDefaut().rituelsEntree;
    }
    if (!configQuotidien.edtGrille20Min || typeof configQuotidien.edtGrille20Min !== 'object') {
        configQuotidien.edtGrille20Min = {};
    }
    const defSemaine = {
        Lundi:    { c1: { niveauCible: 'TOUS', matieres: ['Mathématiques'] }, c2: { niveauCible: 'TOUS', matieres: ['Mathématiques - Calcul'] }, c3: { niveauCible: 'TOUS', matieres: ['Français - Grammaire'] }, c4: { niveauCible: 'TOUS', matieres: [] } },
        Mardi:    { c1: { niveauCible: 'TOUS', matieres: ['Français - Orthographe'] }, c2: { niveauCible: 'TOUS', matieres: ['Mathématiques'] }, c3: { niveauCible: 'TOUS', matieres: ['Français - Lexique'] }, c4: { niveauCible: 'TOUS', matieres: [] } },
        Jeudi:    { c1: { niveauCible: 'TOUS', matieres: ['Français - Conjugaison'] }, c2: { niveauCible: 'TOUS', matieres: ['Mathématiques'] }, c3: { niveauCible: 'TOUS', matieres: ['Français - Grammaire'] }, c4: { niveauCible: 'TOUS', matieres: [] } },
        Vendredi: { c1: { niveauCible: 'TOUS', matieres: ['Français - Grammaire', 'Français - Conjugaison'] }, c2: { niveauCible: 'TOUS', matieres: ['Mathématiques'] }, c3: { niveauCible: 'TOUS', matieres: [] }, c4: { niveauCible: 'TOUS', matieres: [] } }
    };
    GROUPES_CLASSE.forEach(g => {
        if (!configQuotidien.edtGrille20Min[g]) configQuotidien.edtGrille20Min[g] = JSON.parse(JSON.stringify(defSemaine));
        JOURS_SEMAINE_PROF.forEach(j => {
            if (!configQuotidien.edtGrille20Min[g][j]) configQuotidien.edtGrille20Min[g][j] = { c1: {}, c2: {}, c3: {}, c4: {} };
            CRENEAUX_LECON_20MIN.forEach(cr => {
                configQuotidien.edtGrille20Min[g][j][cr.slot] = normaliserSlotEDT20Min(configQuotidien.edtGrille20Min[g][j][cr.slot]);
            });
        });
    });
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
    assurerStructureEDT20MinEtEvenements();
}

function assurerStructureQuotasHebdoLecons() {
    if (!configQuotidien) return;
    if (!configQuotidien.quotasLeconsSemaine || typeof configQuotidien.quotasLeconsSemaine !== 'object') configQuotidien.quotasLeconsSemaine = {};
    const defParNiveau = {
        CP: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 0, francais: 1 },
        CE1: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 },
        CE2: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 },
        'CM1-CM2': { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1, francais: 1 }
    };
    GROUPES_CLASSE.forEach(g => {
        if (!configQuotidien.quotasLeconsSemaine[g]) configQuotidien.quotasLeconsSemaine[g] = { ...defParNiveau[g] };
    });
    if (!configQuotidien.creneauxVerrouilles || typeof configQuotidien.creneauxVerrouilles !== 'object') configQuotidien.creneauxVerrouilles = {};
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
    return liste.sort((a, b) => (ordreNiv[a.niveau] || 99) - (ordreNiv[b.niveau] || 99) || (a.nom || '').localeCompare(b.nom || '', 'fr'));
}

function getDateISODuCreneau(per, semIdx, jour) {
    assurerStructureProgPeriodes();
    const sem = progPeriodesData.periodes[per || 'P1']?.semaines?.[parseInt(semIdx) || 0];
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

function creerEleve() {
    const inpNom = document.getElementById('nouvelEleveNom');
    const selNiv = document.getElementById('nouvelEleveNiveau');
    const nom = (inpNom?.value || '').trim();
    const niveau = selNiv?.value || 'CP';
    if (!nom) return showToast('Saisissez un prénom d’élève.', 'error');
    const nouveau = { id: 'el_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4), nom, niveau, parcoursNiveau: 2, absencesRecurrentes: [], absencesPonctuelles: [], notesATravailler: [], validations: {} };
    eleves.push(nouveau);
    idEleveCourant = nouveau.id;
    if (inpNom) inpNom.value = '';
    sauvegarderEleves();
    majListeEleves();
    showToast('👤 Élève « ' + nom + ' » ajouté !', 'success');
}

function supprimerEleve() {
    if (!idEleveCourant) return;
    const idx = eleves.findIndex(e => e.id === idEleveCourant);
    if (idx === -1 || !confirm('Supprimer définitivement ' + eleves[idx].nom + ' ?')) return;
    eleves.splice(idx, 1);
    idEleveCourant = eleves[0]?.id || '';
    sauvegarderEleves();
    majListeEleves();
}

function majListeEleves() {
    const liste = getElevesTries(false);
    const sel = document.getElementById('selectEleveProfile');
    const btnEdit = document.getElementById('btnEditEleve');
    const btnSuppr = document.getElementById('btnSupprEleve');
    if (sel) sel.innerHTML = '<option value="">-- Sélectionner un élève --</option>' + liste.map(e => '<option value="' + e.id + '" ' + (e.id === idEleveCourant ? 'selected' : '') + '>' + escHTML(e.nom) + ' (' + escHTML(e.niveau) + ' — ' + getLabelParcoursNiveau(getNiveauParcoursEleve(e)) + ')</option>').join('');
    const actif = Boolean(idEleveCourant && liste.some(e => e.id === idEleveCourant));
    if (btnEdit) btnEdit.style.display = actif ? 'inline-block' : 'none';
    if (btnSuppr) btnSuppr.style.display = actif ? 'inline-block' : 'none';

    const selImp = document.getElementById('selectEleveImpression');
    if (selImp) {
        const valPrec = selImp.value || 'TOUS_ELEVES';
        selImp.innerHTML = '<option value="TOUS_ELEVES">📚 TOUS les élèves présents</option>' + GROUPES_CLASSE.map(g => '<option value="GROUPE_' + g + '">👥 Groupe ' + g + '</option>').join('') + liste.map(e => '<option value="' + e.id + '">👤 ' + escHTML(e.nom) + ' (' + escHTML(e.niveau) + ')</option>').join('');
        selImp.value = valPrec;
    }
    const selBilan = document.getElementById('selectEleveBilan');
    if (selBilan) {
        const valB = selBilan.value || idEleveCourant || (liste[0]?.id || '');
        selBilan.innerHTML = liste.map(e => '<option value="' + e.id + '" ' + (e.id === valB ? 'selected' : '') + '>' + escHTML(e.nom) + ' (' + escHTML(e.niveau) + ')</option>').join('');
    }
}

function ouvrirModalEditionEleve() { if (idEleveCourant) ouvrirModalGestionEleveComplet(idEleveCourant); }
function ouvrirModalGestionEleveComplet(idEl) {
    const el = eleves.find(e => e.id === idEl);
    if (!el) return;
    assurerStructureEleve(el);
    let modal = document.getElementById('modalGestionEleveComplet');
    if (!modal) { modal = document.createElement('div'); modal.id = 'modalGestionEleveComplet'; modal.className = 'modal-overlay no-print'; document.body.appendChild(modal); }
    const nivAct = getNiveauParcoursEleve(el);
    modal.innerHTML = '<div class="modal-card" style="max-width:560px;"><h3 style="margin-top:0;">👤 ' + escHTML(el.nom) + '</h3>' +
        '<div class="form-grid"><label>Prénom :<input type="text" id="edElNom" value="' + escHTML(el.nom) + '" /></label>' +
        '<label>Classe :<select id="edElClasse">' + ['CP','CE1','CE2','CM1','CM2'].map(c => '<option value="'+c+'" '+(el.niveau===c?'selected':'')+'>'+c+'</option>').join('') + '</select></label></div>' +
        '<div style="margin:10px 0;"><strong>Parcours :</strong> ' + [1,2,3].map(n => '<label style="margin-right:10px;"><input type="radio" name="edElParcours" value="'+n+'" '+(nivAct===n?'checked':'')+'> '+getLabelParcoursNiveau(n)+'</label>').join('') + '</div>' +
        '<div style="display:flex; gap:8px;"><button type="button" class="btn-valid" style="flex:1;" onclick="sauvegarderGestionEleveComplet(\''+el.id+'\')">💾 Enregistrer</button><button type="button" class="filter-btn" onclick="fermerModal(\'modalGestionEleveComplet\')">Fermer</button></div></div>';
    modal.style.display = 'flex';
}
function sauvegarderGestionEleveComplet(idEl) {
    const el = eleves.find(e => e.id === idEl);
    if (!el) return;
    const nom = (document.getElementById('edElNom')?.value || '').trim();
    if (nom) el.nom = nom;
    el.niveau = document.getElementById('edElClasse')?.value || el.niveau;
    el.parcoursNiveau = parseInt(document.querySelector('input[name="edElParcours"]:checked')?.value) || 2;
    sauvegarderEleves();
    fermerModal('modalGestionEleveComplet');
    majListeEleves();
    rafraichirFicheImpression();
}
function ouvrirModalFinAnneePassage() { showToast('Utilisez l’archivage depuis le tableau de bord.', 'info'); }
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS INTÉGRAL (PARTIE 2/4)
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
    return typeof entry === 'number' ? entry : (parseInt(entry.nbPropositions) || 1);
}

function peutEncoreProposerActivite(groupeClasse, act, estEnRevision = false) {
    if (!act) return false;
    if (act.estTampon) return true;
    const nbDeja = getNbPropositionsActivite(groupeClasse, act.id);
    if (estSupportAutonomieEtRevisionAuto(act) || (estEnRevision && act.pourRevision)) return nbDeja < getMaxRepropositionsAutonomie();
    return act.recurrence ? true : nbDeja === 0;
}

function reinitialiserCompteursAutonomiePeriode(groupeClasse) {
    assurerStructureConfigQuotidien();
    Object.keys(configQuotidien.exercicesDejaPlaces || {}).forEach(cle => { if (cle.startsWith(groupeClasse + '||')) delete configQuotidien.exercicesDejaPlaces[cle]; });
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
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
    return Boolean(sAct && (sAct.split('|').map(x => x.trim()).includes(sCible) || sAct === sCible));
}

function getInfosActivitePourEleve(act, eleve) {
    const nivEl = getNiveauParcoursEleve(eleve);
    const detailPage = nivEl === 1 ? (act.refNiv1 || act.varianteJaune || act.refNiv2 || act.pageManuel || '')
        : (nivEl === 3 ? (act.refNiv3 || act.pageOrange || act.refNiv2 || act.pageManuel || '') : (act.refNiv2 || act.pageManuel || ''));
    let badgeLivre = '';
    if (detailPage) {
        const style = nivEl === 1 ? 'background:#e6f4ea; color:#1e6f50; border:1px solid #81c784;'
            : (nivEl === 3 ? 'background:#fdebd0; color:#9c640c; border:1px solid #f39c12;' : 'background:#fef9e7; color:#7d6608; border:1px solid #f1c40f;');
        badgeLivre = '<span style="' + style + ' padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold;">' + escHTML(detailPage) + '</span>';
    }
    return { badgeLivre };
}

function assurerStructureLimitesEtLecons() {
    if (!configQuotidien) return;
    if (!configQuotidien.limitesPlanApresRecre) configQuotidien.limitesPlanApresRecre = { mode: 'periode', parPeriode: { P1: 3, P2: 3, P3: 3, P4: 3, P5: 3 }, parSemaine: {} };
    if (!configQuotidien.leconsValidees) configQuotidien.leconsValidees = {};
}

function getLimitePlanApresRecre(per, semIdx, groupeClasse, nivParcours = 2) {
    assurerStructureLimitesEtLecons();
    const cfg = configQuotidien.limitesPlanApresRecre;
    if (cfg.mode === 'semaine') {
        const cle = (per || 'P1') + '||' + (parseInt(semIdx) || 0);
        if (cfg.parSemaine?.[cle] !== undefined) return Math.max(1, parseInt(cfg.parSemaine[cle]) || 3);
    }
    const pKey = per || 'P1';
    if (cfg.parPeriode?.[pKey] !== undefined) return Math.max(1, parseInt(cfg.parPeriode[pKey]) || 3);
    return nivParcours === 1 ? 2 : (nivParcours === 3 ? 4 : 3);
}

function definirLimitePlanApresRecre(mode, per, semIdx, valeur) {
    assurerStructureLimitesEtLecons();
    const nb = Math.max(1, Math.min(20, parseInt(valeur) || 3));
    configQuotidien.limitesPlanApresRecre.mode = mode === 'semaine' ? 'semaine' : 'periode';
    if (configQuotidien.limitesPlanApresRecre.mode === 'semaine') configQuotidien.limitesPlanApresRecre.parSemaine[(per || 'P1') + '||' + (parseInt(semIdx) || 0)] = nb;
    else configQuotidien.limitesPlanApresRecre.parPeriode[per || 'P1'] = nb;
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function estMatiereMaths(texteOuAct) {
    const raw = typeof texteOuAct === 'string' ? texteOuAct : ((texteOuAct?.matiere || '') + ' ' + (texteOuAct?.sequence || '') + ' ' + (texteOuAct?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);
    return norm.includes('math') || norm.includes('numeration') || norm.includes('calcul') || norm.includes('geometrie') || norm.includes('mesure');
}

function categoriserMatiereLecon(actOuTexte) {
    const raw = typeof actOuTexte === 'string' ? actOuTexte : ((texteOuAct?.matiere || '') + ' ' + (actOuTexte?.sequence || '') + ' ' + (actOuTexte?.ressource || ''));
    const norm = normaliserTexteMatiere(raw);
    if (norm.includes('ortho')) return 'orthographe';
    if (norm.includes('conjug')) return 'conjugaison';
    if (norm.includes('gram')) return 'grammaire';
    if (estMatiereMaths(raw)) return 'maths';
    return 'francais';
}

function assurerStructureFragmentationLecons() {
    if (!configQuotidien) return;
    if (!configQuotidien.etatsLecons) configQuotidien.etatsLecons = {};
    if (!configQuotidien.fragmentsLecons) configQuotidien.fragmentsLecons = {};
}

function getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct) {
    return (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + (groupeClasse || 'CM1-CM2') + '||' + (jour || 'Lundi') + '||' + idAct;
}

function getEtatLeconSeance(per, semIdx, groupeClasse, jour, idAct) {
    assurerStructureFragmentationLecons();
    const cle = getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct);
    return configQuotidien.etatsLecons[cle] || (configQuotidien.leconsValidees[cle] ? 'terminee' : 'en_cours');
}

function definirEtatLeconSeance(per, semIdx, groupeClasse, jour, idAct, nouvelEtat) {
    assurerStructureFragmentationLecons();
    const cle = getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct);
    configQuotidien.etatsLecons[cle] = nouvelEtat;
    configQuotidien.leconsValidees[cle] = nouvelEtat === 'terminee';
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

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
    return Boolean(configQuotidien.creneauxVerrouilles[(per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + groupe + '||' + jour]);
}

function getRituelsDuJour(groupeClasse, jour) {
    assurerStructureEDT20MinEtEvenements();
    return (configQuotidien.rituelsEntree || []).filter(r => (!r.jours || r.jours.includes(jour)) && (!r.groupes || r.groupes.includes(groupeClasse)));
}

function ajouterRituelEntree() {
    assurerStructureEDT20MinEtEvenements();
    const label = (document.getElementById('inpNewRituelLabel')?.value || '').trim();
    if (!label) return showToast('Saisissez un nom de rituel.', 'error');
    const jours = Array.from(document.querySelectorAll('.cb-rituel-jour:checked')).map(cb => cb.value);
    configQuotidien.rituelsEntree.push({ id: 'rit_' + Date.now(), label, jours: jours.length ? jours : [...JOURS_SEMAINE_PROF], groupes: [...GROUPES_CLASSE] });
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function supprimerRituelEntree(idRit) {
    configQuotidien.rituelsEntree = (configQuotidien.rituelsEntree || []).filter(r => r.id !== idRit);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function definirNiveauSlotEDT20Min(groupe, jour, slot, niveauCible) {
    assurerStructureEDT20MinEtEvenements();
    const slotObj = normaliserSlotEDT20Min(configQuotidien.edtGrille20Min[groupe][jour][slot]);
    slotObj.niveauCible = NIVEAUX_CRENEAU_EDT.includes(niveauCible) ? niveauCible : 'TOUS';
    configQuotidien.edtGrille20Min[groupe][jour][slot] = slotObj;
    sauvegarderConfigQuotidien();
    afficherProgrammation();
}

function toggleMatiereEDT20Min(groupe, jour, slot, matiere) {
    assurerStructureEDT20MinEtEvenements();
    const slotObj = normaliserSlotEDT20Min(configQuotidien.edtGrille20Min[groupe][jour][slot]);
    const idx = slotObj.matieres.indexOf(matiere);
    if (idx > -1) slotObj.matieres.splice(idx, 1);
    else slotObj.matieres.push(matiere);
    configQuotidien.edtGrille20Min[groupe][jour][slot] = slotObj;
    sauvegarderConfigQuotidien();
    afficherProgrammation();
}

function ajouterEvenementPeriode(per, dateISO, motif) {
    assurerStructureEDT20MinEtEvenements();
    const motifClean = (motif || '').trim() || 'Jour bloqué';
    progPeriodesData.evenementsPeriodes[per].push({ id: 'evt_' + Date.now(), dateISO: (dateISO || '').trim(), motif: motifClean });
    if (dateISO && !progPeriodesData.datesBloquees.some(b => b.dateISO === dateISO)) progPeriodesData.datesBloquees.push({ dateISO, motif: motifClean });
    sauvegarderProgPeriodes();
    afficherProgrammation();
}

function supprimerEvenementPeriode(per, idEvt) {
    assurerStructureEDT20MinEtEvenements();
    const cible = (progPeriodesData.evenementsPeriodes[per] || []).find(e => e.id === idEvt);
    progPeriodesData.evenementsPeriodes[per] = (progPeriodesData.evenementsPeriodes[per] || []).filter(e => e.id !== idEvt);
    if (cible?.dateISO) progPeriodesData.datesBloquees = progPeriodesData.datesBloquees.filter(b => b.dateISO !== cible.dateISO);
    sauvegarderProgPeriodes();
    afficherProgrammation();
}

function compterCreneauxDisponiblesPeriode(per, groupe) {
    assurerStructureEDT20MinEtEvenements();
    const sems = progPeriodesData.periodes[per]?.semaines || [];
    const evts = progPeriodesData.evenementsPeriodes[per] || [];
    const capaciteParMatiere = {};
    let joursActifs = 0;

    sems.forEach((sem, sIdx) => {
        JOURS_SEMAINE_PROF.forEach(jour => {
            const dateISO = getDateISODuCreneau(per, sIdx, jour);
            const bloque = Boolean(estDateBloquee(dateISO)) || evts.some(ev => dateISO && ev.dateISO === dateISO);
            if (bloque) return;
            joursActifs++;
            const grilleJour = configQuotidien.edtGrille20Min[groupe]?.[jour] || {};
            CRENEAUX_LECON_20MIN.forEach(cr => {
                const slotObj = normaliserSlotEDT20Min(grilleJour[cr.slot]);
                if (slotObj.niveauCible !== 'TOUS' && slotObj.niveauCible !== groupe) return;
                if (!slotObj.matieres.length) return;
                const part = 1 / slotObj.matieres.length;
                slotObj.matieres.forEach(m => { capaciteParMatiere[m] = (capaciteParMatiere[m] || 0) + part; });
            });
        });
    });
    return { joursActifs, capaciteParMatiere };
}

function remplirPlanSelonEDT20Min(per, semIdx, groupe) {
    assurerStructureEDT20MinEtEvenements();
    const evts = progPeriodesData.evenementsPeriodes[per] || [];
    const utilises = new Set();

    JOURS_SEMAINE_PROF.forEach(jour => {
        if (estCreneauVerrouille(per, semIdx, groupe, jour)) return;
        const dateISO = getDateISODuCreneau(per, semIdx, jour);
        if (Boolean(estDateBloquee(dateISO)) || evts.some(ev => dateISO && ev.dateISO === dateISO)) return;

        const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
        const grilleJour = configQuotidien.edtGrille20Min[groupe][jour];
        const leconsJour = [];

        CRENEAUX_LECON_20MIN.forEach(cr => {
            const slotObj = normaliserSlotEDT20Min(grilleJour[cr.slot]);
            if (!slotObj.matieres.length) return;
            const nivFiltre = slotObj.niveauCible === 'TOUS' ? groupe : slotObj.niveauCible;
            const match = baseDonnees.find(a =>
                a && estLeconProf(a) && !utilises.has(a.id) &&
                actCompatibleAvecGroupeClasse(a, nivFiltre) &&
                slotObj.matieres.some(m => normaliserTexteMatiere(a.matiere || '').includes(normaliserTexteMatiere(m)) || normaliserTexteMatiere(m).includes(normaliserTexteMatiere(a.matiere || '')))
            );
            if (match) { utilises.add(match.id); leconsJour.push(match.id); }
        });
        if (leconsJour.length) pj.lecon1Ids = leconsJour;
    });
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('⏱️ Semaine remplie selon l’EDT 20 min.', 'success');
}

function analyserDesequilibresEtPropositionsComblement(per, groupe, sequencesResume) {
    assurerStructureEDT20MinEtEvenements();
    const { joursActifs, capaciteParMatiere } = compterCreneauxDisponiblesPeriode(per, groupe);
    const prevuParMatiere = {};
    (sequencesResume || []).forEach(seq => {
        const pers = getPeriodesSequence(seq.matiere, seq.sq, seq.acts);
        if (!pers.includes(per)) return;
        const poids = pers.length > 1 ? (1 / pers.length) : 1;
        const cleMat = seq.matiere || 'Autre';
        prevuParMatiere[cleMat] = (prevuParMatiere[cleMat] || 0) + (seq.nbLecons * poids);
    });

    const surplus = [];
    const deficit = [];
    [...new Set([...Object.keys(capaciteParMatiere), ...Object.keys(prevuParMatiere)])].forEach(mat => {
        const diff = Math.round(prevuParMatiere[mat] || 0) - Math.round(capaciteParMatiere[mat] || 0);
        if (diff > 0) surplus.push({ mat, reste: diff });
        else if (diff < 0) deficit.push({ mat, places: Math.abs(diff) });
    });

    const sems = progPeriodesData.periodes[per]?.semaines || [];
    const evts = progPeriodesData.evenementsPeriodes[per] || [];
    const creneauxCandidats = [];
    sems.forEach((sem, sIdx) => {
        JOURS_SEMAINE_PROF.forEach(jour => {
            if (estCreneauVerrouille(per, sIdx, groupe, jour)) return;
            const dateISO = getDateISODuCreneau(per, sIdx, jour);
            if (Boolean(estDateBloquee(dateISO)) || evts.some(ev => dateISO && ev.dateISO === dateISO)) return;
            const grilleJour = configQuotidien.edtGrille20Min[groupe]?.[jour] || {};
            const pj = assurerPlanQuotidienExiste(per, sIdx, groupe, jour);
            CRENEAUX_LECON_20MIN.forEach((cr, cIdx) => {
                const slotObj = normaliserSlotEDT20Min(grilleJour[cr.slot]);
                if (!pj.lecon1Ids?.[cIdx] && slotObj.matieres.length) {
                    creneauxCandidats.push({ per, semIdx: sIdx, jour, slot: cr.slot, horaire: cr.horaire, matieresCibles: slotObj.matieres });
                }
            });
        });
    });

    const propositions = [];
    const utilisees = new Set();
    surplus.forEach(itemSurplus => {
        const pool = baseDonnees.filter(a => a && estLeconProf(a) && actCompatibleAvecGroupeClasse(a, groupe) && !utilisees.has(a.id) &&
            (normaliserTexteMatiere(a.matiere || '').includes(normaliserTexteMatiere(itemSurplus.mat)) || normaliserTexteMatiere(itemSurplus.mat).includes(normaliserTexteMatiere(a.matiere || ''))));
        for (let i = 0; i < Math.min(itemSurplus.reste, pool.length); i++) {
            const idxCr = creneauxCandidats.findIndex(cr => !cr.reserve && cr.matieresCibles.some(m => deficit.some(d => d.mat === m && d.places > 0)));
            if (idxCr === -1) break;
            const cr = creneauxCandidats[idxCr];
            cr.reserve = true;
            const matCible = cr.matieresCibles.find(m => deficit.some(d => d.mat === m && d.places > 0)) || cr.matieresCibles[0];
            const dObj = deficit.find(d => d.mat === matCible);
            if (dObj) dObj.places = Math.max(0, dObj.places - 1);
            const lecon = pool[i];
            utilisees.add(lecon.id);
            propositions.push({ per, semIdx: cr.semIdx, groupe, jour: cr.jour, slot: cr.slot, horaire: cr.horaire, matiereOrigineEDT: matCible, leconId: lecon.id, leconTitre: lecon.ressource, leconMatiere: lecon.matiere });
        }
    });

    const lignes = [...new Set([...Object.keys(capaciteParMatiere), ...Object.keys(prevuParMatiere)])].sort((a, b) => a.localeCompare(b, 'fr')).map(mat => {
        const cap = Math.round(capaciteParMatiere[mat] || 0);
        const prev = Math.round(prevuParMatiere[mat] || 0);
        const ecart = prev - cap;
        return { mat, cap, prev, statut: ecart > 0 ? 'Trop (+' + ecart + ')' : (ecart < 0 && prev > 0 ? 'Manque (' + ecart + ')' : 'OK'), couleur: ecart > 0 ? '#c0392b' : (ecart < 0 && prev > 0 ? '#b7791f' : '#1e6f50') };
    });

    return { joursActifs, lignes, propositions };
}

function appliquerPropositionComblementParIndex(idx) {
    const prop = dernieresPropositionsComblement[idx];
    if (!prop) return;
    const pj = assurerPlanQuotidienExiste(prop.per, prop.semIdx, prop.groupe, prop.jour);
    if (!pj.lecon1Ids.includes(prop.leconId)) pj.lecon1Ids.push(prop.leconId);
    if (!pj.comblementsEDT) pj.comblementsEDT = {};
    pj.comblementsEDT[prop.leconId] = { matiereOrigineEDT: prop.matiereOrigineEDT, horaire: prop.horaire };
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    afficherProgrammation();
    showToast('🔄 Comblement appliqué.', 'success');
}

function appliquerToutesPropositionsComblement() {
    dernieresPropositionsComblement.forEach((_, idx) => appliquerPropositionComblementParIndex(idx));
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS INTÉGRAL (PARTIE 3/4)
// ==========================================

function assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour) {
    assurerStructureConfigQuotidien();
    const cle = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + (groupeClasse || 'CM1-CM2') + '||' + (jour || 'Lundi');
    if (!configQuotidien.plans[cle]) {
        configQuotidien.plans[cle] = { estBloque: false, motifBloque: '', lecon1Ids: [], lecon2Ids: [], autonomie1Ids: [], autonomie2Ids: [], planIds: [], revisionId: null, revisionInfo: null, comblementsEDT: {} };
    }
    return configQuotidien.plans[cle];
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
    if (!zone && contProg?.parentElement) {
        zone = document.createElement('div');
        zone.id = 'zonePlansQuotidiensParNiveau';
        zone.className = 'card-panel';
        contProg.parentElement.insertBefore(zone, contProg.parentElement.firstChild);
    }
    if (!zone) return;

    assurerStructureConfigQuotidien();
    const per = progPeriodesData.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    const groupe = configQuotidien.groupeActif || 'CM1-CM2';
    const jour = configQuotidien.jourActif || 'Lundi';
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    const limPlanAffiche = getLimitePlanApresRecre(per, semIdx, groupe, 2);
    const qSem = configQuotidien.quotasLeconsSemaine[groupe];
    const rituelsJour = getRituelsDuJour(groupe, jour);

    const rendreListe = (ids, champ, isLec = false) => (!ids || !ids.length) ? '<small style="color:#64748b;">Aucun élément.</small>' : ids.map(idA => {
        const a = baseDonnees.find(b => b.id === idA);
        if (!a) return '';
        const infoComble = pj.comblementsEDT?.[a.id];
        const badgeComble = infoComble ? ' <span style="background:#fef3c7; color:#92400e; border:1px solid #f59e0b; border-radius:4px; padding:0 5px; font-size:10.5px;">Comblé (hors EDT : ' + escHTML(infoComble.matiereOrigineEDT) + ')</span>' : '';
        const ctrl = isLec ? '<select style="margin-left:4px; font-size:11px;" onchange="definirEtatLeconSeance(\''+per+'\','+semIdx+',\''+groupe+'\',\''+jour+'\',\''+a.id+'\',this.value)"><option value="en_cours" '+(getEtatLeconSeance(per,semIdx,groupe,jour,a.id)==='en_cours'?'selected':'')+'>⏳</option><option value="terminee" '+(getEtatLeconSeance(per,semIdx,groupe,jour,a.id)==='terminee'?'selected':'')+'>✅</option></select>' : '';
        return '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 6px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:4px; background:#fff;"><span><strong>' + escHTML(a.ressource) + '</strong>' + badgeComble + ctrl + '</span><button type="button" class="btn-remove" style="padding:1px 6px; font-size:11px;" onclick="retirerActivitePlanQuotidien(\''+per+'\','+semIdx+',\''+groupe+'\',\''+jour+'\',\''+champ+'\',\''+a.id+'\')">✖</button></div>';
    }).join('');

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h2 style="margin:0; color:#1b4f72;">🗓️ Plans Quotidiens — ' + escHTML(groupe) + ' (' + escHTML(per) + ' • S' + (semIdx + 1) + ' • ' + escHTML(jour) + ')</h2>' +
            '<div style="display:flex; gap:4px;">' + PERIODES_LISTE.map(p => '<button type="button" class="filter-btn '+(p===per?'active':'')+'" onclick="progPeriodesData.periodeActiveDash=\''+p+'\'; progPeriodesData.semaineIndexDash=0; sauvegarderProgPeriodes(); afficherInterfacePlansQuotidiens();">'+p+'</button>').join('') + '</div>' +
        '</div>' +
        '<div class="toolbar-row" style="margin-bottom:8px;">' +
            GROUPES_CLASSE.map(g => '<button type="button" class="filter-btn '+(g===groupe?'active':'')+'" onclick="configQuotidien.groupeActif=\''+g+'\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">👥 '+g+'</button>').join('') +
            JOURS_SEMAINE_PROF.map(j => '<button type="button" class="filter-btn '+(j===jour?'active':'')+'" onclick="configQuotidien.jourActif=\''+j+'\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">'+j+'</button>').join('') +
            '<button type="button" class="filter-btn" style="margin-left:auto;" onclick="toggleVerrouCreneau(\''+per+'\','+semIdx+',\''+groupe+'\',\''+jour+'\')">' + (estCreneauVerrouille(per,semIdx,groupe,jour) ? '🔒 Déverrouiller' : '📌 Verrouiller') + '</button>' +
        '</div>' +
        '<div style="background:#fef9e7; border:1px solid #f1c40f; border-radius:8px; padding:8px; margin-bottom:10px; font-size:12px;">' +
            '<strong>🌅 Rituels d’entrée (' + escHTML(jour) + ') :</strong> ' +
            (rituelsJour.map(r => '<span class="seq-tag-pill">' + escHTML(r.label) + ' <span class="comp-tag-remove" onclick="supprimerRituelEntree(\''+r.id+'\')">×</span></span>').join(' ') || '<em>Aucun</em>') +
            '<div style="display:flex; gap:6px; margin-top:6px; flex-wrap:wrap; align-items:center;">' +
                '<input type="text" id="inpNewRituelLabel" placeholder="Nouveau rituel (ex. Dictée muette)..." style="font-size:12px;" />' +
                JOURS_SEMAINE_PROF.map(j => '<label style="font-size:11.5px;"><input type="checkbox" class="cb-rituel-jour" value="'+j+'" checked> '+j+'</label>').join('') +
                '<button type="button" class="filter-btn" onclick="ajouterRituelEntree()">➕ Rituel</button>' +
            '</div>' +
        '</div>' +
        '<div style="background:#f8fafc; border:1px solid #d0d7de; border-radius:8px; padding:8px; margin-bottom:10px; font-size:12px; display:flex; flex-wrap:wrap; gap:10px; align-items:center;">' +
            '<strong>📚 Quotas / sem. :</strong>' +
            '<label>Maths <input type="number" min="0" max="8" value="'+(qSem.maths??2)+'" style="width:42px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'maths\',this.value)"/></label>' +
            '<label>Ortho <input type="number" min="0" max="8" value="'+(qSem.orthographe??1)+'" style="width:42px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'orthographe\',this.value)"/></label>' +
            '<label>Gram <input type="number" min="0" max="8" value="'+(qSem.grammaire??1)+'" style="width:42px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'grammaire\',this.value)"/></label>' +
            '<label>Conj <input type="number" min="0" max="8" value="'+(qSem.conjugaison??1)+'" style="width:42px;" onchange="definirQuotaLeconSemaine(\''+groupe+'\',\'conjugaison\',this.value)"/></label>' +
            '<button type="button" class="btn-action" onclick="remplirPlanSelonEDT20Min(\''+per+'\','+semIdx+',\''+groupe+'\')">⏱️ Remplir selon EDT 20 min</button>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:10px;">' +
            '<div class="dash-card" style="background:#f8fbff;"><h4 style="margin-top:0; color:#1b4f72;">👩‍🏫 Leçons (avant récré)</h4>' + rendreListe(pj.lecon1Ids, 'lecon1Ids', true) + '</div>' +
            '<div class="dash-card" style="background:#f4fbf7;"><h4 style="margin-top:0; color:#1e6f50;">🎲 Jeux, Anton &amp; Ateliers</h4>' + rendreListe(pj.autonomie1Ids, 'autonomie1Ids') + '</div>' +
            '<div class="dash-card" style="background:#fffdf7;"><h4 style="margin-top:0; color:#7d6608;">☕ Après récré : Plan (max ' + limPlanAffiche + ')</h4>' + rendreListe((pj.planIds||[]).slice(0, limPlanAffiche), 'planIds') + '</div>' +
        '</div>';
}

function normaliserPeriodesSequence(val) {
    if (Array.isArray(val)) return [...new Set(val.map(p => String(p || '').trim()).filter(p => PERIODES_LISTE.includes(p)))];
    if (typeof val === 'string' && val.trim()) return val.split(/[+,|/]/).map(p => p.trim()).filter(p => PERIODES_LISTE.includes(p));
    return [];
}

function getPeriodesSequence(matiere, sequence, actsDeLaSequence) {
    const cleSeq = 'SEQ||' + String(matiere || '').trim() + '||' + String(sequence || '').trim();
    if (programmations?.[cleSeq] !== undefined) {
        const pers = normaliserPeriodesSequence(programmations[cleSeq]);
        if (pers.length > 0) return pers;
    }
    const collectees = [];
    (actsDeLaSequence || []).forEach(a => {
        const fromAct = normaliserPeriodesSequence(a?.periode);
        if (fromAct.length) collectees.push(...fromAct);
        else if (programmations?.[a?.id]) collectees.push(...normaliserPeriodesSequence(programmations[a.id]));
    });
    return [...new Set(collectees)];
}

function getRangTriPeriodes(periodesArr) {
    if (!Array.isArray(periodesArr) || periodesArr.length === 0) return 0;
    const idx = PERIODES_LISTE.indexOf(periodesArr[0]);
    return idx === -1 ? 0 : idx + 1;
}

function formaterResumeCategoriesSequence(acts) {
    const compteurs = new Map();
    (acts || []).forEach(a => {
        if (!a || estLeconProf(a)) return;
        const brut = String(a.typeRes || 'exercices').trim();
        const norm = normaliserTexteMatiere(brut);
        const label = (!brut || norm === 'exercice' || norm === 'fichier' || norm === 'cahier') ? 'exercices' : (norm === 'anton' ? 'Anton' : (norm === 'atelier' ? 'ateliers' : (norm === 'jeu' ? 'jeux' : brut)));
        compteurs.set(label, (compteurs.get(label) || 0) + 1);
    });
    return compteurs.size ? Array.from(compteurs.entries()).sort((a,b) => b[1]-a[1]).map(([l,n]) => n+' '+l).join(', ') : 'aucune activité';
}

function togglePeriodeSequence(matiere, sequence, per) {
    const matNorm = String(matiere || '').trim();
    const seqNorm = String(sequence || '').trim();
    const cleSeq = 'SEQ||' + matNorm + '||' + seqNorm;
    const acts = baseDonnees.filter(a => a && String(a.matiere || '').trim() === matNorm && (seqNorm === 'Sans séquence' ? !String(a.sequence || '').trim() : activiteAppartientASequence(a, seqNorm)));

    let actuelles = getPeriodesSequence(matNorm, seqNorm, acts);
    if (per === 'Non_affecte') actuelles = [];
    else if (per === 'ANNEE') actuelles = [...PERIODES_LISTE];
    else if (actuelles.includes(per)) actuelles = actuelles.filter(p => p !== per);
    else actuelles = [...new Set([...actuelles, per])].sort((a,b) => PERIODES_LISTE.indexOf(a) - PERIODES_LISTE.indexOf(b));

    if (!actuelles.length) delete programmations[cleSeq];
    else programmations[cleSeq] = actuelles.join('+');

    const valeurAct = actuelles.join('+');
    acts.forEach(a => { a.periode = valeurAct; if (!actuelles.length) delete programmations[a.id]; else programmations[a.id] = actuelles[0]; });

    sauvegarderProgrammations();
    sauvegarderBase();
    afficherProgrammation();
    afficherBase();
}

function reglerNbFragmentsSequenceLecon(idAct, nbParts) {
    const act = baseDonnees.find(a => a.id === idAct);
    if (!act) return;
    const n = Math.max(1, Math.min(8, parseInt(nbParts) || 1));
    if (n === 1) delete act.nbFragmentsTotal; else act.nbFragmentsTotal = n;
    sauvegarderBase();
    afficherProgrammation();
}

function toggleAccordionSequenceProg(cle) {
    if (sequencesDeplieesProg.has(cle)) sequencesDeplieesProg.delete(cle); else sequencesDeplieesProg.add(cle);
    afficherProgrammation();
}

function afficherProgrammation() {
    afficherInterfacePlansQuotidiens();
    const cont = document.getElementById('contenuProgrammation');
    if (!cont) return;

    const niv = document.getElementById('selectNiveauProg')?.value || 'Tous';
    const matFiltre = document.getElementById('selectMatiereProg')?.value || 'Toutes';
    const perFiltre = document.getElementById('selectPeriodeProg')?.value || 'Toutes';
    const groupe = configQuotidien?.groupeActif || ((niv === 'CM1' || niv === 'CM2') ? 'CM1-CM2' : (niv === 'Tous' ? 'CM1-CM2' : niv));
    const perActive = progPeriodesData?.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData?.semaineIndexDash) || 0;

    const parMatiere = {};
    const sequencesResume = [];

    baseDonnees.forEach(a => {
        if (!a) return;
        const nivAct = String(a.niveau || '');
        if (niv !== 'Tous' && nivAct && !nivAct.toUpperCase().includes(niv.toUpperCase())) return;
        const mat = String(a.matiere || 'Sans matière').trim() || 'Sans matière';
        if (matFiltre !== 'Toutes' && mat !== matFiltre) return;
        const seqs = String(a.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
        (seqs.length ? seqs : ['Sans séquence']).forEach(sq => {
            if (!parMatiere[mat]) parMatiere[mat] = {};
            if (!parMatiere[mat][sq]) parMatiere[mat][sq] = [];
            parMatiere[mat][sq].push(a);
        });
    });

    let htmlSections = '';
    let totalSeq = 0;

    Object.keys(parMatiere).sort((a,b) => a.localeCompare(b, 'fr')).forEach(mat => {
        const lignes = Object.keys(parMatiere[mat]).map(sq => {
            const acts = parMatiere[mat][sq];
            const periodesSeq = getPeriodesSequence(mat, sq, acts);
            const groupesLecons = new Map();
            let nbActivites = 0;
            acts.forEach(a => {
                if (estLeconProf(a)) {
                    const racine = (a.ressource || a.sequence || a.id).replace(/\s*\(\d+\/\d+\)\s*$/, '').trim().toLowerCase();
                    groupesLecons.set(racine, Math.max(groupesLecons.get(racine) || 0, parseInt(a.nbFragmentsTotal) || 1));
                } else nbActivites++;
            });
            const nbLecons = Array.from(groupesLecons.values()).reduce((acc,n) => acc + n, 0);
            const item = { matiere: mat, sq, acts, periodesSeq, rang: getRangTriPeriodes(periodesSeq), nbLecons, nbActivites };
            sequencesResume.push(item);

            if (perFiltre !== 'Toutes') {
                if (perFiltre === 'Non_affecte' && periodesSeq.length > 0) return null;
                if (perFiltre !== 'Non_affecte' && !periodesSeq.includes(perFiltre)) return null;
            }
            if (filtreProgSpecial === 'cheval' && periodesSeq.length < 2) return null;
            if (filtreProgSpecial === 'incomplet' && nbLecons > 0 && nbActivites > 0) return null;
            return item;
        }).filter(Boolean).sort((a,b) => a.rang - b.rang || a.sq.localeCompare(b.sq, 'fr'));

        if (!lignes.length) return;
        totalSeq += lignes.length;

        const rowsHtml = lignes.map(item => {
            const cleAcc = mat + '||' + item.sq;
            const estOuvert = sequencesDeplieesProg.has(cleAcc);
            const boutons = PERIODES_LISTE.map(px => '<button type="button" class="prog-pill '+(item.periodesSeq.includes(px)?'active':'')+'" onclick="togglePeriodeSequence(\''+escJS(mat)+'\',\''+escJS(item.sq)+'\',\''+px+'\')">'+px+'</button>').join('') +
                '<button type="button" class="prog-pill '+(item.periodesSeq.length===5?'active':'')+'" onclick="togglePeriodeSequence(\''+escJS(mat)+'\',\''+escJS(item.sq)+'\',\'ANNEE\')">Année</button>' +
                '<button type="button" class="prog-pill '+(item.periodesSeq.length===0?'active':'')+'" onclick="togglePeriodeSequence(\''+escJS(mat)+'\',\''+escJS(item.sq)+'\',\'Non_affecte\')">Non affecté</button>';
            const badgeMulti = item.periodesSeq.length === 5 ? ' <span class="seq-tag-pill">Toute l\'année</span>' : (item.periodesSeq.length >= 2 ? ' <span class="seq-tag-pill">'+escHTML(item.periodesSeq.join(' + '))+'</span>' : '');
            let trDetail = '';
            if (estOuvert) {
                trDetail = '<tr style="background:#f8fafc;"><td colspan="3">' + item.acts.map(a => estLeconProf(a) ? '<div>👩‍🏫 '+escHTML(a.ressource)+' — Couper : <select onchange="reglerNbFragmentsSequenceLecon(\''+escJS(a.id)+'\',this.value)">'+[1,2,3,4,5,6].map(n=>'<option value="'+n+'" '+((parseInt(a.nbFragmentsTotal)||1)===n?'selected':'')+'>'+n+'x</option>').join('')+'</select></div>' : '<div>📌 '+escHTML(a.ressource)+' <em>('+escHTML(a.typeRes||'')+')</em></div>').join('') + '</td></tr>';
            }
            return '<tr><td><button type="button" class="filter-btn" style="padding:1px 6px; margin-right:6px;" onclick="toggleAccordionSequenceProg(\''+escJS(cleAcc)+'\')">'+(estOuvert?'▴':'▾')+'</button><strong>'+escHTML(item.sq)+'</strong>'+badgeMulti+'</td><td><div><strong>'+item.nbLecons+'</strong> leçon(s) • <strong>'+item.nbActivites+'</strong> activité(s)</div><small style="color:#475569;">'+escHTML(formaterResumeCategoriesSequence(item.acts))+'</small></td><td style="white-space:nowrap;">'+boutons+'</td></tr>' + trDetail;
        }).join('');

        htmlSections += '<div class="card-panel" style="margin-bottom:12px;"><h3 style="margin:0 0 8px; color:#1b4f72;">'+escHTML(mat)+'</h3><table class="table-classique"><thead><tr><th>Séquence</th><th>Volume prévu</th><th>Période(s)</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div>';
    });

    const diag = analyserDesequilibresEtPropositionsComblement(perActive, groupe, sequencesResume);
    dernieresPropositionsComblement = diag.propositions;

    const lignesEDT = JOURS_SEMAINE_PROF.map(jour => '<tr><td><strong>'+jour+'</strong></td>' + CRENEAUX_LECON_20MIN.map(cr => {
        const slotObj = normaliserSlotEDT20Min(configQuotidien.edtGrille20Min[groupe][jour][cr.slot]);
        const selNiv = '<select style="font-size:11px; margin-bottom:4px;" onchange="definirNiveauSlotEDT20Min(\''+escJS(groupe)+'\',\''+jour+'\',\''+cr.slot+'\',this.value)">' + NIVEAUX_CRENEAU_EDT.map(n => '<option value="'+n+'" '+(slotObj.niveauCible===n?'selected':'')+'>'+(n==='TOUS'?'Niv: Tous':'Niv: '+n)+'</option>').join('') + '</select>';
        const pills = MATIERES_SOUS_MATIERES_EDT.map(m => '<button type="button" class="prog-pill '+(slotObj.matieres.includes(m)?'active':'')+'" onclick="toggleMatiereEDT20Min(\''+escJS(groupe)+'\',\''+jour+'\',\''+cr.slot+'\',\''+escJS(m)+'\')">'+escHTML(m)+'</button>').join('');
        return '<td><div style="font-size:11px; font-weight:700;">'+cr.horaire+'</div>'+selNiv+'<div style="display:flex; flex-wrap:wrap; gap:2px;">'+pills+'</div></td>';
    }).join('') + '</tr>').join('');

    const evts = progPeriodesData.evenementsPeriodes[perActive] || [];
    const blocEDT = '<div class="card-panel" style="margin-bottom:12px;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;"><h3 style="margin:0; color:#1b4f72;">⏱️ EDT type (20 min dès 8h40) — '+escHTML(groupe)+'</h3><button type="button" class="btn-valid" onclick="remplirPlanSelonEDT20Min(\''+perActive+'\','+semIdx+',\''+escJS(groupe)+'\')">⚡ Remplir selon EDT</button></div>' +
        '<div style="overflow-x:auto;"><table class="table-classique"><thead><tr><th>Jour</th><th>8h40</th><th>9h00</th><th>9h20</th><th>9h40</th></tr></thead><tbody>'+lignesEDT+'</tbody></table></div>' +
        '<div style="margin-top:10px;"><strong>📊 Décompte '+perActive+' ('+diag.joursActifs+' j. actifs) :</strong> ' + diag.lignes.map(l => '<span class="seq-tag-pill" style="color:'+l.couleur+'; border-color:'+l.couleur+';">'+escHTML(l.mat)+' : '+l.prev+'/'+l.cap+' ('+l.statut+')</span>').join(' ') + '</div>' +
        (diag.propositions.length ? '<div style="margin-top:10px; padding:8px; background:#fffbeb; border:1px solid #f59e0b; border-radius:8px;"><strong>💡 Comblements proposés ('+diag.propositions.length+') :</strong> <button type="button" class="btn-action" style="padding:2px 8px; font-size:11px;" onclick="appliquerToutesPropositionsComblement()">⚡ Tout combler</button>' + diag.propositions.map((p,i) => '<div style="font-size:12px; margin-top:4px;">S'+(p.semIdx+1)+' • '+escHTML(p.jour)+' ('+escHTML(p.horaire)+') : créneau <strong>'+escHTML(p.matiereOrigineEDT)+'</strong> → <strong>'+escHTML(p.leconTitre)+'</strong> <button type="button" class="btn-valid" style="padding:1px 6px; font-size:11px;" onclick="appliquerPropositionComblementParIndex('+i+')">➕ Combler</button></div>').join('') + '</div>' : '') +
        '<div style="margin-top:10px;"><strong>🚫 Jours fériés / événements ('+perActive+') :</strong> <input type="date" id="inpEvtDate_'+perActive+'" /> <input type="text" id="inpEvtMotif_'+perActive+'" placeholder="Motif..." /> <button type="button" class="filter-btn" onclick="ajouterEvenementPeriode(\''+perActive+'\', document.getElementById(\'inpEvtDate_'+perActive+'\').value, document.getElementById(\'inpEvtMotif_'+perActive+'\').value)">➕ Bloquer</button> ' + evts.map(ev => '<span class="seq-tag-pill">'+escHTML(ev.dateISO)+' '+escHTML(ev.motif)+' <span class="comp-tag-remove" onclick="supprimerEvenementPeriode(\''+perActive+'\',\''+ev.id+'\')">×</span></span>').join(' ') + '</div>' +
    '</div>';

    const barreFiltres = '<div style="display:flex; gap:6px; margin-bottom:10px;">' +
        '<button type="button" class="filter-btn '+(filtreProgSpecial==='tous'?'active':'')+'" onclick="filtreProgSpecial=\'tous\'; afficherProgrammation();">Toutes</button>' +
        '<button type="button" class="filter-btn '+(filtreProgSpecial==='cheval'?'active':'')+'" onclick="filtreProgSpecial=\'cheval\'; afficherProgrammation();">Multi-périodes</button>' +
        '<button type="button" class="filter-btn '+(filtreProgSpecial==='incomplet'?'active':'')+'" onclick="filtreProgSpecial=\'incomplet\'; afficherProgrammation();">Incomplets</button>' +
    '</div>';

    cont.innerHTML = blocEDT + barreFiltres + '<p style="font-size:0.85rem; color:#475569;"><strong>'+totalSeq+'</strong> séquence(s) affichée(s).</p>' + (totalSeq ? htmlSections : '<div class="empty-state">Aucune séquence pour ce filtre.</div>');
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS INTÉGRAL (PARTIE 4/4)
// ==========================================

function genererHtmlFicheQuotidienneEleve(eleve, per, semIdx, jour) {
    assurerStructureEleve(eleve);
    const groupe = getGroupeClassePourNiveau(eleve.niveau);
    const nivParc = getNiveauParcoursEleve(eleve);
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    const idsPlan = (pj.planIds || []).slice(0, getLimitePlanApresRecre(per, semIdx, groupe, nivParc));
    const rituelsJour = getRituelsDuJour(groupe, jour);
    const actRev = pj.revisionId ? baseDonnees.find(b => b.id === pj.revisionId) : null;

    const rendre = ids => (!ids || !ids.length) ? '<div style="color:#94a3b8;">—</div>' : ids.map(idA => {
        const a = baseDonnees.find(b => b.id === idA);
        return a ? '<div>☐ <strong>' + escHTML(a.ressource) + '</strong> ' + getInfosActivitePourEleve(a, eleve).badgeLivre + '</div>' : '';
    }).join('');

    const blocRituels = rituelsJour.length ? '<div style="margin-bottom:4px; padding:3px 6px; background:#fef9e7; border:1px solid #f1c40f; border-radius:4px;"><strong style="color:#7d6608;">🌅 Rituels :</strong> ' + rituelsJour.map(r => '☐ ' + escHTML(r.label)).join(' &nbsp; ') + '</div>' : '';

    return '<div class="fiche-quotidienne-card" style="border:1.5px solid #1b4f72; border-radius:8px; padding:8px 10px; background:#fff; display:flex; flex-direction:column; justify-content:space-between; height:100%;">' +
        '<div>' +
            '<div style="display:flex; justify-content:space-between; border-bottom:1.5px solid #1b4f72; padding-bottom:4px; margin-bottom:5px;"><strong>' + escHTML(eleve.nom) + '</strong> <span>(' + escHTML(eleve.niveau) + ' • ' + getLabelParcoursNiveau(nivParc) + ')</span> <span>' + escHTML(jour) + '</span></div>' +
            blocRituels +
            '<div style="margin-bottom:4px;"><strong style="color:#1b4f72;">👩‍🏫 Leçons :</strong>' + rendre([...(pj.lecon1Ids||[]), ...(pj.lecon2Ids||[])]) + '</div>' +
            '<div style="margin-bottom:5px;"><strong style="color:#1e6f50;">🎲 Jeux, Anton &amp; Ateliers :</strong>' + rendre(pj.autonomie1Ids) + '</div>' +
            '<div style="margin:6px 0; padding:3px 8px; text-align:center; font-weight:700; font-size:0.82em; background:#f1f5f9; border-top:1px dashed #64748b; border-bottom:1px dashed #64748b; border-radius:4px;">☕ Récréation</div>' +
            '<div style="margin-bottom:4px;"><strong style="color:#7d6608;">✏️ Exercices en autonomie :</strong>' + rendre(idsPlan) + '</div>' +
            (actRev ? '<div><strong style="color:#5b21b6;">🔁 Réactivation :</strong><div>☐ ' + escHTML(actRev.ressource) + ' ' + getInfosActivitePourEleve(actRev, eleve).badgeLivre + '</div></div>' : '') +
        '</div>' +
        '<div style="border-top:1px dashed #cbd5e1; padding-top:3px; font-size:0.78em; color:#64748b; display:flex; justify-content:space-between;"><span>Bilan : 😊   😐</span><span>Signature :</span></div>' +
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
        html += '<div class="plan-eleve-page" style="display:grid; grid-template-columns:1fr 1fr; grid-template-rows:1fr 1fr; gap:6mm; height:278mm; font-size:' + (parseFloat(configImpression.taillePolice)||11) + 'pt;">' + presents.slice(i, i + 4).map(el => genererHtmlFicheQuotidienneEleve(el, per, semIdx, jour)).join('') + '</div>';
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

function getNiveauxCochesFormulaire(sel = '.cb-niveau-form') { return Array.from(document.querySelectorAll(sel + ':checked')).map(cb => cb.value); }
function gererCocheEstLeconSimple(c) { const s = document.getElementById('selectTypeRessource'); if (c && s) s.value = 'Leçon'; }
function ajouterTagSequenceSimple() { const i = document.getElementById('inputSequencePickerSimple'); if (i?.value.trim()) { tagsSeqSimpleTemp.push(i.value.trim()); i.value = ''; rendreTagsFormulaireSimple(); } }
function ajouterTagCompetenceSimple() { const i = document.getElementById('inputCompetencePickerSimple'); if (i?.value.trim()) { tagsCompSimpleTemp.push(i.value.trim()); i.value = ''; rendreTagsFormulaireSimple(); } }
function rendreTagsFormulaireSimple() {
    const zS = document.getElementById('tagsSequencesSimple');
    const zC = document.getElementById('tagsCompetencesSimple');
    if (zS) zS.innerHTML = tagsSeqSimpleTemp.map((t,i) => '<span class="seq-tag-pill">'+escHTML(t)+' <span class="comp-tag-remove" onclick="tagsSeqSimpleTemp.splice('+i+',1);rendreTagsFormulaireSimple();">×</span></span>').join('');
    if (zC) zC.innerHTML = tagsCompSimpleTemp.map((t,i) => '<span class="comp-tag-pill">'+escHTML(t)+' <span class="comp-tag-remove" onclick="tagsCompSimpleTemp.splice('+i+',1);rendreTagsFormulaireSimple();">×</span></span>').join('');
}
function enregistrerActiviteBase() {
    const ressource = (document.getElementById('inputRessource')?.value || '').trim();
    const competence = tagsCompSimpleTemp.join(' | ');
    if (!ressource && !competence) return showToast('Saisissez un intitulé.', 'error');
    baseDonnees.push({ id: 'act_' + Date.now(), matiere: (document.getElementById('inputMatiere')?.value || '').trim(), sequence: tagsSeqSimpleTemp.join(' | '), lecon: (document.getElementById('inputLecon')?.value || '').trim(), competence, ressource: ressource || competence, typeRes: document.getElementById('selectTypeRessource')?.value || 'Atelier', refNiv1: (document.getElementById('inputVarianteJaune')?.value || '').trim(), refNiv2: (document.getElementById('inputPageManuel')?.value || '').trim(), refNiv3: (document.getElementById('inputPageOrange')?.value || '').trim(), periode: document.getElementById('selectPeriodeForm')?.value || '', niveau: getNiveauxCochesFormulaire().join(', ') || 'CP', estLecon: Boolean(document.getElementById('cbEstLecon')?.checked) });
    sauvegarderBase(); postEditGlobal(); showToast('✅ Activité ajoutée !', 'success');
}
function annulerEditionBase() { idEditionBase = null; }
function supprimerActiviteBase(idAct) { baseDonnees = baseDonnees.filter(a => a.id !== idAct); sauvegarderBase(); postEditGlobal(); }
function filtrerBaseMatiere(v) { filtreMatiereBase = v || 'Toutes'; afficherBase(); }
function filtrerBaseSequence(v) { filtreSequenceBase = v || 'Toutes'; afficherBase(); }
function filtrerBaseType(v) { filtreTypeBase = v || 'Tous'; afficherBase(); }
function cocherToutBase(e) { document.querySelectorAll('.cb-row-base').forEach(cb => cb.checked = e); majBarreActionGroupeeBase(); }
function majBarreActionGroupeeBase() { const n = document.querySelectorAll('.cb-row-base:checked').length; const el = document.getElementById('nbAteliersCochesBase'); if (el) el.textContent = n; const b = document.getElementById('barreActionGroupeeBase'); if (b) b.style.display = n ? 'block' : 'none'; }
function supprimerSelectionGroupeeBase() { const ids = Array.from(document.querySelectorAll('.cb-row-base:checked')).map(c => c.value); baseDonnees = baseDonnees.filter(a => !ids.includes(a.id)); sauvegarderBase(); postEditGlobal(); }
function afficherBase() {
    const tbody = document.getElementById('tableBaseDonnees');
    if (!tbody) return;
    const rech = (document.getElementById('inputRechercheBase')?.value || '').trim().toLowerCase();
    const filtres = baseDonnees.filter(a => (filtreNiveauBase === 'Tous' || (a.niveau || '').includes(filtreNiveauBase)) && (filtreMatiereBase === 'Toutes' || (a.matiere || '') === filtreMatiereBase) && (filtreSequenceBase === 'Toutes' || activiteAppartientASequence(a, filtreSequenceBase)) && (filtreTypeBase === 'Tous' || (a.typeRes || '') === filtreTypeBase) && (!rech || JSON.stringify(a).toLowerCase().includes(rech)));
    const cpt = document.getElementById('compteurBaseAffichee');
    if (cpt) cpt.textContent = filtres.length;
    tbody.innerHTML = filtres.slice(0, 300).map(a => '<tr><td><input type="checkbox" class="cb-row-base" value="'+a.id+'" onchange="majBarreActionGroupeeBase()"/></td><td>'+escHTML(a.niveau||'')+'</td><td>'+escHTML(a.periode||programmations[a.id]||'')+'</td><td>'+escHTML(a.matiere||'')+'</td><td>'+escHTML(a.competence||'')+'</td><td><strong>'+escHTML(a.ressource||'')+'</strong></td><td>'+escHTML(a.typeRes||'')+'</td><td>'+escHTML(a.personnes||'')+'</td><td>'+escHTML(a.symbole||'')+'</td><td><button type="button" class="btn-remove" onclick="supprimerActiviteBase(\''+a.id+'\')">🗑️</button></td></tr>').join('');
}
function toggleAfficherArchives() { afficherArchivesDash = !afficherArchivesDash; rafraichirDashboard(); }
function viderArchives() { archivesEleves = []; sauvegarderArchives(); rafraichirDashboard(); }
function rafraichirDashboard() { const c = document.getElementById('dashboardContent'); if (c) c.innerHTML = '<div class="card-panel"><h3>👥 Élèves : '+eleves.length+' • 📚 Activités : '+baseDonnees.length+'</h3></div>'; }
function afficherChoixEtiquettes() {}
function lancerImpressionEtiquettes() { window.print(); }
function afficherMatrice() { const c = document.getElementById('conteneurMatrice'); if (c) c.innerHTML = '<div class="card-panel">📌 Repères actifs ('+baseDonnees.length+' activités).</div>'; }
function genererBilanEleve() {}
function exporterBilanEdulivret() {}
function exporterSauvegardeJSON() { const b = new Blob([JSON.stringify({ baseDonnees, eleves, archivesEleves, programmations, progPeriodesData, configQuotidien, configImpression, imagesParType }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'classe-unique-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); }
function restaurerSauvegarde() { document.getElementById('inputFichierJson')?.click(); }
function restaurerFichierJSON(ev) { const f = ev.target?.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = e => importerObjetSauvegarde(e.target.result); r.readAsText(f); }
function restaurerDepuisTexteColle() { importerObjetSauvegarde(document.getElementById('textareaJsonSecours')?.value || ''); }
function importerObjetSauvegarde(str) { try { const o = JSON.parse(str); if (Array.isArray(o.baseDonnees)) baseDonnees = o.baseDonnees; if (Array.isArray(o.eleves)) eleves = o.eleves; if (o.configQuotidien) configQuotidien = o.configQuotidien; postEditGlobal(); showToast('📥 Restauration OK', 'success'); } catch { showToast('❌ JSON invalide', 'error'); } }
function enregistrerSnapshotAuto() {}
function viderCacheApplication() { if ('caches' in window) caches.keys().then(ks => ks.forEach(k => caches.delete(k))); }
function appliquerThemeVisuel(theme) { document.body.classList.remove('theme-pastel', 'theme-doodles', 'theme-nature'); if (theme && theme !== 'classique') document.body.classList.add('theme-' + theme); localStorage.setItem(STORAGE_KEYS.THEME, theme || 'classique'); }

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

function majStatutFirebaseUI(texte, couleur = "#475569") { const el = document.getElementById("statutFirebase"); if (el) { el.textContent = texte; el.style.color = couleur; } }
function normaliserListeFirebase(val) {
    if (Array.isArray(val)) return val.filter(Boolean);
    if (val && typeof val === "object") return Object.keys(val).sort((a,b) => (isNaN(a)||isNaN(b)) ? String(a).localeCompare(String(b)) : Number(a)-Number(b)).map(k => val[k]).filter(Boolean);
    return [];
}
function trouverObjetDonneesClasse(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (raw.base !== undefined || raw.baseDonnees !== undefined || raw.eleves !== undefined || raw.configQuotidien !== undefined) return raw;
    for (const cle of Object.keys(raw)) {
        const sous = raw[cle];
        if (sous && typeof sous === "object" && (sous.base !== undefined || sous.baseDonnees !== undefined || sous.eleves !== undefined)) return sous;
    }
    return raw;
}
function appliquerDonneesRecuesFirebase(rawData) {
    const source = trouverObjetDonneesClasse(rawData);
    if (!source || typeof source !== "object") return false;
    let aChange = false;
    const rawBase = source.base !== undefined ? source.base : source.baseDonnees;
    if (rawBase !== undefined) { baseDonnees = normaliserListeFirebase(rawBase); sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees); aChange = true; }
    if (source.eleves !== undefined) { eleves = normaliserListeFirebase(source.eleves); eleves.forEach(assurerStructureEleve); sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves); aChange = true; }
    const rawArchives = source.archivesEleves !== undefined ? source.archivesEleves : source.archives;
    if (rawArchives !== undefined) { archivesEleves = normaliserListeFirebase(rawArchives); sauvegarderJSONLocal(STORAGE_KEYS.ARCHIVES, archivesEleves); aChange = true; }
    if (source.programmations && typeof source.programmations === "object") { programmations = source.programmations; sauvegarderJSONLocal(STORAGE_KEYS.PROG, programmations); aChange = true; }
    if (source.progPeriodesData && typeof source.progPeriodesData === "object") { progPeriodesData = source.progPeriodesData; assurerStructureProgPeriodes(); sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData); aChange = true; }
    if (source.configQuotidien && typeof source.configQuotidien === "object") { configQuotidien = source.configQuotidien; assurerStructureConfigQuotidien(); sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien); aChange = true; }
    if (source.printConfig && typeof source.printConfig === "object") { configImpression = { ...configImpression, ...source.printConfig }; sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression); aChange = true; }
    const rawImages = source.images || source.imagesParType;
    if (rawImages && typeof rawImages === "object") { imagesParType = { ...imagesParType, ...rawImages }; sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType); aChange = true; }
    if (typeof source.theme === "string" && source.theme) { appliquerThemeVisuel(source.theme); aChange = true; }
    if (aChange) postEditGlobal();
    return aChange;
}
function initialiserFirebaseClasse() {
    try {
        if (!window.firebase) return majStatutFirebaseUI("⚠️ SDK Firebase non chargé", "#c0392b");
        if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG_CLASSE);
        firebaseDbRef = firebase.database().ref(FIREBASE_CHEMIN_CLASSE);
        synchronisationFirebaseActive = true;
        chargerDepuisFirebase();
    } catch { majStatutFirebaseUI("⚠️ Erreur connexion Firebase", "#c0392b"); }
}
function pousserBranchesFirebase(branches = {}) {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    if (branches.base !== undefined && (!Array.isArray(branches.base) || branches.base.length === 0)) return majStatutFirebaseUI("⚠️ Envoi annulé (base vide)", "#d35400");
    firebaseDbRef.update({ updatedAt: new Date().toISOString(), ...branches })
        .then(() => majStatutFirebaseUI("☁️ Synchronisé (" + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ")", "#1e8449"))
        .catch(() => majStatutFirebaseUI("⚠️ Échec envoi Firebase", "#c0392b"));
}
function pousserVersFirebaseMaintenant() {
    if (!Array.isArray(baseDonnees) || baseDonnees.length === 0) return majStatutFirebaseUI("⚠️ Envoi annulé (base vide)", "#d35400");
    const elevesMap = {};
    eleves.forEach((e, i) => { elevesMap[e.id || ("eleve_" + i)] = e; });
    pousserBranchesFirebase({ base: baseDonnees, eleves: elevesMap, archives: archivesEleves, programmations, progPeriodesData, configQuotidien, printConfig: configImpression, images: imagesParType });
}
function chargerDepuisFirebase() {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    firebaseDbRef.once("value").then(snap => {
        const data = snap.val();
        if (!data) return majStatutFirebaseUI("☁️ Nœud classe_data vide", "#2980b9");
        if (appliquerDonneesRecuesFirebase(data)) majStatutFirebaseUI("☁️ Restauré : " + baseDonnees.length + " act., " + eleves.length + " élèves", "#1e8449");
    }).catch(err => majStatutFirebaseUI("⚠️ Lecture refusée : " + (err?.code || "réseau"), "#c0392b"));
}

function majSelectsEtDatalists() {
    const matieres = [...new Set(baseDonnees.map(a => a.matiere).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'fr'));
    const sequences = [...new Set(baseDonnees.flatMap(a => (a.sequence || '').split('|').map(s => s.trim())).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'fr'));
    const types = Object.keys(imagesParType || TYPES_DEFAUT);
    const selType = document.getElementById('selectTypeRessource');
    if (selType) selType.innerHTML = types.map(t => '<option value="'+escHTML(t)+'">'+(imagesParType[t]||'')+' '+escHTML(t)+'</option>').join('');
    ['selectFiltreMatiereBase', 'selectMatiereProg', 'selectMatiereEtiquettes'].forEach(id => {
        const s = document.getElementById(id);
        if (!s) return;
        const valPrec = s.value || 'Toutes';
        s.innerHTML = '<option value="Toutes">Toutes matières</option>' + matieres.map(m => '<option value="'+escHTML(m)+'">'+escHTML(m)+'</option>').join('');
        s.value = valPrec;
    });
    const sSeq = document.getElementById('selectFiltreSequenceBase');
    if (sSeq) sSeq.innerHTML = '<option value="Toutes">Toutes séquences</option>' + sequences.map(sq => '<option value="'+escHTML(sq)+'">'+escHTML(sq)+'</option>').join('');
    ['selectFiltreTypeBase', 'selectTypeEtiquettes'].forEach(id => {
        const s = document.getElementById(id);
        if (s) s.innerHTML = '<option value="Tous">Tous supports</option>' + types.map(t => '<option value="'+escHTML(t)+'">'+escHTML(t)+'</option>').join('');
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
    try {
        document.querySelectorAll('.modal-overlay').forEach(m => { m.style.display = 'none'; });
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.getElementById(idPage)?.classList.add('active');
        btn?.classList.add('active');
        if (idPage === 'pageProg') afficherProgrammation();
        if (idPage === 'pageImpression') rafraichirFicheImpression();
        if (idPage === 'pageDashboard') rafraichirDashboard();
        if (idPage === 'pageBase') afficherBase();
        if (idPage === 'pageMatrice') afficherMatrice();
    } catch (err) {
        console.error('Erreur changerOnglet :', err);
    }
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

    assurerStructureConfigQuotidien();
    eleves.forEach(assurerStructureEleve);
    appliquerThemeVisuel(localStorage.getItem(STORAGE_KEYS.THEME) || 'classique');

    postEditGlobal();
    setTimeout(initialiserFirebaseClasse, 250);
});
