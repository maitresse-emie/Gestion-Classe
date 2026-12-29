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
const PHASES_EDT_CLASSE = [
    { key: 'rituel', label: '🌅 Rituels' },
    { key: 'lecon', label: '👩‍🏫 Leçon' },
    { key: 'autonomie', label: '🎲 Autonomie' },
    { key: 'plan', label: '✏️ Plan de travail' },
    { key: 'reactivation', label: '🔁 Réactivation' }
];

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

function normaliserTexteMatiere(val) {
    return (val || '')
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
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

function getMatieresReellesBase() {
    const setMat = new Set(
        (Array.isArray(baseDonnees) ? baseDonnees : [])
            .map(a => String(a?.matiere || '').trim())
            .filter(Boolean)
    );
    return [...setMat].sort((a, b) => a.localeCompare(b, 'fr'));
}

// ==========================================
// STRUCTURES PAR DÉFAUT & SAUVEGARDE
// ==========================================
function normaliserSlotEDTJourNiveau(slot) {
    return {
        id: slot?.id || ('slot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5)),
        debut: slot?.debut || '08h40',
        fin: slot?.fin || '09h00',
        phase: slot?.phase || 'lecon',
        alternanceOu: Boolean(slot?.alternanceOu),
        phaseAlt: slot?.phaseAlt || 'autonomie',
        groupeMiroir: slot?.groupeMiroir || 'AUTO',
        matieres: Array.isArray(slot?.matieres) ? slot.matieres.filter(Boolean) : []
    };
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
        evenementsPeriodes: { P1: [], P2: [], P3: [], P4: [], P5: [] },
        periodes
    };
}

function creerEDTJourNiveauDefaut() {
    const edt = {};
    JOURS_SEMAINE_PROF.forEach(jour => {
        edt[jour] = {};
        GROUPES_CLASSE.forEach(groupe => {
            edt[jour][groupe] = [
                normaliserSlotEDTJourNiveau({ id: groupe + '_' + jour + '_0', debut: '08h40', fin: '08h55', phase: 'rituel', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: groupe + '_' + jour + '_1', debut: '08h55', fin: '09h15', phase: 'lecon', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: groupe + '_' + jour + '_2', debut: '09h15', fin: '09h45', phase: 'autonomie', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: groupe + '_' + jour + '_3', debut: '10h40', fin: '11h20', phase: 'plan', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: groupe + '_' + jour + '_4', debut: '13h45', fin: '14h05', phase: 'reactivation', matieres: [] })
            ];
        });
    });
    return edt;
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
        banqueRituels: [
            { id: 'brit_1', label: 'Dictée du jour', groupes: ['CE1', 'CE2', 'CM1-CM2'], jours: ['Lundi', 'Mardi', 'Jeudi', 'Vendredi'] },
            { id: 'brit_2', label: 'Phrase du jour', groupes: ['CP', 'CE1', 'CE2', 'CM1-CM2'], jours: ['Lundi', 'Jeudi'] },
            { id: 'brit_3', label: 'Problème du jour', groupes: ['CP', 'CE1', 'CE2', 'CM1-CM2'], jours: ['Mardi', 'Vendredi'] }
        ],
        edtParJourNiveau: creerEDTJourNiveauDefaut(),
        tempsJour: [
            { id: 't1', titre: '1. Rituels & Leçons', horaire: '08h40 - 10h00' },
            { id: 't2', titre: '2. Jeux, Anton & Ateliers', horaire: '10h00 - 10h20' },
            { id: 't3', titre: '3. Récréation', horaire: '10h20 - 10h40' },
            { id: 't4', titre: '4. Plan de travail (exercices)', horaire: '10h40 - 11h45' },
            { id: 't5', titre: '5. Réactivations espacées', horaire: '13h45 - 14h30' }
        ]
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

function assurerStructureEDTJourNiveau() {
    if (!configQuotidien || typeof configQuotidien !== 'object') return;
    if (!configQuotidien.edtParJourNiveau || typeof configQuotidien.edtParJourNiveau !== 'object') {
        configQuotidien.edtParJourNiveau = creerEDTJourNiveauDefaut();
    }
    const edtDef = creerEDTJourNiveauDefaut();
    JOURS_SEMAINE_PROF.forEach(jour => {
        if (!configQuotidien.edtParJourNiveau[jour]) configQuotidien.edtParJourNiveau[jour] = {};
        GROUPES_CLASSE.forEach(groupe => {
            if (!Array.isArray(configQuotidien.edtParJourNiveau[jour][groupe])) {
                configQuotidien.edtParJourNiveau[jour][groupe] = edtDef[jour][groupe];
            } else {
                configQuotidien.edtParJourNiveau[jour][groupe] = configQuotidien.edtParJourNiveau[jour][groupe].map(normaliserSlotEDTJourNiveau);
            }
        });
    });
}

function assurerStructureBanqueRituels() {
    if (!configQuotidien || typeof configQuotidien !== 'object') return;
    if (!Array.isArray(configQuotidien.banqueRituels)) {
        configQuotidien.banqueRituels = creerConfigQuotidienDefaut().banqueRituels;
    }
    configQuotidien.banqueRituels = configQuotidien.banqueRituels
        .filter(r => r && typeof r === 'object')
        .map(r => ({
            id: r.id || ('brit_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5)),
            label: String(r.label || r.texte || 'Rituel').trim(),
            groupes: Array.isArray(r.groupes) ? r.groupes.filter(g => GROUPES_CLASSE.includes(g)) : [...GROUPES_CLASSE],
            jours: Array.isArray(r.jours) ? r.jours.filter(j => JOURS_SEMAINE_PROF.includes(j)) : []
        }));
}

function assurerStructureConfigQuotidien() {
    const def = creerConfigQuotidienDefaut();
    if (!configQuotidien || typeof configQuotidien !== 'object') configQuotidien = def;
    if (!configQuotidien.jourActif) configQuotidien.jourActif = 'Lundi';
    if (!configQuotidien.groupeActif) configQuotidien.groupeActif = 'CM1-CM2';
    if (!configQuotidien.plans || typeof configQuotidien.plans !== 'object') configQuotidien.plans = {};
    if (!configQuotidien.quotasParGroupe || typeof configQuotidien.quotasParGroupe !== 'object') configQuotidien.quotasParGroupe = def.quotasParGroupe;
    if (!configQuotidien.quotasLeconsSemaine || typeof configQuotidien.quotasLeconsSemaine !== 'object') configQuotidien.quotasLeconsSemaine = def.quotasLeconsSemaine;
    if (!configQuotidien.creneauxVerrouilles || typeof configQuotidien.creneauxVerrouilles !== 'object') configQuotidien.creneauxVerrouilles = {};
    if (!configQuotidien.ordreLeconsParGroupe || typeof configQuotidien.ordreLeconsParGroupe !== 'object') configQuotidien.ordreLeconsParGroupe = def.ordreLeconsParGroupe;
    GROUPES_CLASSE.forEach(g => {
        if (!configQuotidien.quotasParGroupe[g]) configQuotidien.quotasParGroupe[g] = { ...def.quotasParGroupe[g] };
        if (!configQuotidien.quotasLeconsSemaine[g]) configQuotidien.quotasLeconsSemaine[g] = { ...def.quotasLeconsSemaine[g] };
        if (!Array.isArray(configQuotidien.ordreLeconsParGroupe[g])) configQuotidien.ordreLeconsParGroupe[g] = [];
    });
    if (!configQuotidien.exercicesDejaPlaces || typeof configQuotidien.exercicesDejaPlaces !== 'object') configQuotidien.exercicesDejaPlaces = {};
    if (!configQuotidien.revisionsCfg || typeof configQuotidien.revisionsCfg !== 'object') configQuotidien.revisionsCfg = def.revisionsCfg;
    if (configQuotidien.revisionsCfg.maxRepropositionsAutonomie === undefined) configQuotidien.revisionsCfg.maxRepropositionsAutonomie = 4;
    if (!Array.isArray(configQuotidien.tempsJour) || configQuotidien.tempsJour.length === 0) configQuotidien.tempsJour = def.tempsJour;
    assurerStructureLimitesEtLecons();
    assurerStructureFragmentationLecons();
    assurerStructureEDTJourNiveau();
    assurerStructureBanqueRituels();
}

function sauvegarderBase() {
    sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
    enregistrerSnapshotAuto();
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ base: baseDonnees });
}

function sauvegarderEleves() {
    sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
    const elevesMap = {};
    eleves.forEach((e, i) => { elevesMap[e.id || ('eleve_' + i)] = e; });
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ eleves: elevesMap });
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
    rafraichirFicheImpression();
}

// ==========================================
// ÉLÈVES, PARCOURS, ABSENCES & FIN D'ANNÉE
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
    rafraichirFicheImpression();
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
                '<label>Classe :<select id="edElClasse">' + ['CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(c => '<option value="' + c + '" ' + (el.niveau === c ? 'selected' : '') + '>' + c + '</option>').join('') + '</select></label>' +
            '</div>' +
            '<div style="background:#f8fafc; border:1px solid #d0d7de; border-radius:8px; padding:10px; margin:10px 0;">' +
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
    rafraichirFicheImpression();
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
                    '<td><select class="pass-parcours"><option value="1" ' + (parc === 1 ? 'selected' : '') + '>🟢 Niv. 1</option><option value="2" ' + (parc === 2 ? 'selected' : '') + '>🟡 Niv. 2</option><option value="3" ' + (parc === 3 ? 'selected' : '') + '>🟠 Niv. 3</option></select></td>' +
                    '<td><select class="pass-cible">' + ['CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(c => '<option value="' + c + '" ' + (cible === c ? 'selected' : '') + '>Passer en ' + c + '</option>').join('') + '<option value="ARCHIVE_6E" ' + (cible === 'ARCHIVE_6E' ? 'selected' : '') + '>🎒 Archiver</option></select></td></tr>';
            }).join('') +
            '</tbody></table>' +
            '<div style="display:flex; justify-content:space-between; gap:8px;"><button type="button" class="btn-valid" style="flex:1;" onclick="executerPassageFinAnnee()">✅ Valider</button><button type="button" class="filter-btn" onclick="fermerModal(\'modalFinAnneePassage\')">Annuler</button></div>' +
        '</div>';
    modal.style.display = 'flex';
}

function executerPassageFinAnnee() {
    if (!confirm('Confirmer le passage à l’année suivante ?')) return;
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
    showToast('🎓 Passage d’année effectué !', 'success');
}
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
    if (typeof entry === 'number') return entry;
    return parseInt(entry.nbPropositions) || 1;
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

function activiteCompatiblePourEleveStrict(act, eleve) {
    if (!act || !eleve) return false;
    const nivEl = String(eleve.niveau || '').trim().toUpperCase();
    const nivAct = String(act.niveau || '').trim().toUpperCase();
    if (!nivAct) return false;
    if (nivAct === 'TOUS') return true;
    const tokens = nivAct.split(/[,/|;\s]+/).map(t => t.trim()).filter(Boolean);
    if (tokens.includes(nivEl)) return true;
    if ((nivEl === 'CM1' || nivEl === 'CM2') && (nivAct.includes('CM1-CM2') || nivAct.includes('CM'))) return true;
    return false;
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
    return { inclus: true, detailPage, badgeLivre };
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

function getEtatLeconSeance(per, semIdx, groupeClasse, jour, idAct) {
    assurerStructureFragmentationLecons();
    const cle = getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct);
    if (configQuotidien.etatsLecons[cle]) return configQuotidien.etatsLecons[cle];
    if (configQuotidien.leconsValidees?.[cle]) return 'terminee';
    return 'en_cours';
}

function definirEtatLeconSeance(per, semIdx, groupeClasse, jour, idAct, nouvelEtat) {
    assurerStructureFragmentationLecons();
    const cle = getCleValidationLecon(per, semIdx, groupeClasse, jour, idAct);
    configQuotidien.etatsLecons[cle] = nouvelEtat;
    configQuotidien.leconsValidees[cle] = (nouvelEtat === 'terminee');
    if (nouvelEtat === 'non_finie') {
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
            baseDonnees.push({ ...(actOrig || {}), id: newId, ressource: titrePartie, estLecon: true, noteFragmentation: notes[i], nbFragmentsTotal: nbParts });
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

function toggleVerrouCreneau(per, semIdx, groupe, jour) {
    assurerStructureConfigQuotidien();
    const cle = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + groupe + '||' + jour;
    configQuotidien.creneauxVerrouilles[cle] = !configQuotidien.creneauxVerrouilles[cle];
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function estCreneauVerrouille(per, semIdx, groupe, jour) {
    assurerStructureConfigQuotidien();
    return Boolean(configQuotidien.creneauxVerrouilles[(per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + groupe + '||' + jour]);
}

// ==========================================
// BANQUE DE RITUELS
// ==========================================
function getRituelsTableauJourNiveau(groupe, jour) {
    assurerStructureBanqueRituels();
    return (configQuotidien.banqueRituels || []).filter(r => r.groupes.includes(groupe) && r.jours.includes(jour));
}

function ajouterRituelBanque() {
    assurerStructureBanqueRituels();
    const inp = document.getElementById('inpBanqueRituelLabel');
    const label = (inp?.value || '').trim();
    if (!label) return showToast('Saisissez le nom du rituel.', 'error');
    const groupes = Array.from(document.querySelectorAll('.cb-banque-rit-groupe:checked')).map(cb => cb.value);
    const jours = Array.from(document.querySelectorAll('.cb-banque-rit-jour:checked')).map(cb => cb.value);
    configQuotidien.banqueRituels.push({
        id: 'brit_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        label,
        groupes: groupes.length ? groupes : [...GROUPES_CLASSE],
        jours: jours.length ? jours : []
    });
    if (inp) inp.value = '';
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
    showToast('🌅 Rituel ajouté à la banque !', 'success');
}

function supprimerRituelBanque(idRit) {
    assurerStructureBanqueRituels();
    configQuotidien.banqueRituels = configQuotidien.banqueRituels.filter(r => r.id !== idRit);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
    showToast('🗑️ Rituel supprimé.', 'info');
}

function toggleJourRituelBanque(idRit, jour) {
    assurerStructureBanqueRituels();
    const rit = configQuotidien.banqueRituels.find(r => r.id === idRit);
    if (!rit) return;
    const idx = rit.jours.indexOf(jour);
    if (idx > -1) rit.jours.splice(idx, 1);
    else rit.jours.push(jour);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function toggleGroupeRituelBanque(idRit, groupe) {
    assurerStructureBanqueRituels();
    const rit = configQuotidien.banqueRituels.find(r => r.id === idRit);
    if (!rit) return;
    const idx = rit.groupes.indexOf(groupe);
    if (idx > -1) rit.groupes.splice(idx, 1);
    else rit.groupes.push(groupe);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function deplacerRituelBanque(idRit, direction) {
    assurerStructureBanqueRituels();
    const liste = configQuotidien.banqueRituels;
    const idx = liste.findIndex(r => r.id === idRit);
    if (idx === -1) return;
    const cible = idx + direction;
    if (cible < 0 || cible >= liste.length) return;
    const temp = liste[idx];
    liste[idx] = liste[cible];
    liste[cible] = temp;
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function copierRituelsJourVersAutre(jourSource, jourCible) {
    assurerStructureBanqueRituels();
    if (jourSource === jourCible) return;
    let modifies = 0;
    configQuotidien.banqueRituels.forEach(r => {
        if (r.jours.includes(jourSource) && !r.jours.includes(jourCible)) {
            r.jours.push(jourCible);
            modifies++;
        }
    });
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
    showToast('📋 ' + modifies + ' rituel(s) copié(s) vers ' + jourCible + '.', 'success');
}

// ==========================================
// EDT PAR JOUR / NIVEAU / PHASE + ALTERNANCE "OU" + COPIER-COLLER
// ==========================================
function getPhaseEffectiveSlotEDT(jour, groupe, slot, semIdx = 0) {
    const s = normaliserSlotEDTJourNiveau(slot);
    if (!s.alternanceOu) return s.phase;

    const cleHoraire = `${s.debut}-${s.fin}`;
    const pariteSemaine = (parseInt(semIdx, 10) || 0) % 2;

    if (s.groupeMiroir && s.groupeMiroir !== 'AUTO') {
        const slotsMiroir = configQuotidien?.edtParJourNiveau?.[jour]?.[s.groupeMiroir] || [];
        const miroir = slotsMiroir.find(x => `${x.debut}-${x.fin}` === cleHoraire);
        if (miroir) {
            if (miroir.phase === 'lecon' && s.phase === 'lecon') {
                return pariteSemaine === 0 ? s.phase : s.phaseAlt;
            }
            if (miroir.phase === s.phase) {
                return s.phaseAlt;
            }
        }
    }

    const autresMemes = GROUPES_CLASSE.filter(g => g !== groupe).some(g => {
        const slotsAutre = configQuotidien?.edtParJourNiveau?.[jour]?.[g] || [];
        return slotsAutre.some(x => `${x.debut}-${x.fin}` === cleHoraire && x.phase === s.phase);
    });

    if (autresMemes && pariteSemaine === 1) {
        return s.phaseAlt;
    }
    return s.phase;
}

function clonerSlotsEDT(slots, structureSeule = false) {
    return (Array.isArray(slots) ? slots : []).map(s => {
        const n = normaliserSlotEDTJourNiveau(s);
        return {
            ...n,
            id: 'slot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            matieres: structureSeule ? [] : [...(n.matieres || [])]
        };
    });
}

function copierCreneauxNiveauVersJour(jourSource, groupe, jourCible, structureSeule = false) {
    assurerStructureEDTJourNiveau();
    if (!jourSource || !jourCible || jourSource === jourCible) {
        return showToast('Choisissez un jour cible différent.', 'info');
    }
    const source = configQuotidien.edtParJourNiveau[jourSource]?.[groupe] || [];
    configQuotidien.edtParJourNiveau[jourCible][groupe] = clonerSlotsEDT(source, structureSeule);
    sauvegarderConfigQuotidien();
    afficherProgrammation();
    showToast('📋 Créneaux de ' + groupe + ' copiés de ' + jourSource + ' vers ' + jourCible + (structureSeule ? ' (structure seule).' : '.'), 'success');
}

function copierCreneauxNiveauVersNiveau(jour, groupeSource, groupeCible, structureSeule = false) {
    assurerStructureEDTJourNiveau();
    if (!groupeSource || !groupeCible || groupeSource === groupeCible) {
        return showToast('Choisissez un niveau cible différent.', 'info');
    }
    const source = configQuotidien.edtParJourNiveau[jour]?.[groupeSource] || [];
    configQuotidien.edtParJourNiveau[jour][groupeCible] = clonerSlotsEDT(source, structureSeule);
    sauvegarderConfigQuotidien();
    afficherProgrammation();
    showToast('📋 Modèle ' + groupeSource + ' copié vers ' + groupeCible + ' (' + jour + ')' + (structureSeule ? ' — structure seule.' : '.'), 'success');
}

function copierJourneeEDTVersAutreJour(jourSource, jourCible, structureSeule = false) {
    assurerStructureEDTJourNiveau();
    if (!jourSource || !jourCible || jourSource === jourCible) {
        return showToast('Choisissez un jour cible différent.', 'info');
    }
    GROUPES_CLASSE.forEach(g => {
        const source = configQuotidien.edtParJourNiveau[jourSource]?.[g] || [];
        configQuotidien.edtParJourNiveau[jourCible][g] = clonerSlotsEDT(source, structureSeule);
    });
    sauvegarderConfigQuotidien();
    afficherProgrammation();
    showToast('📋 Toute la journée de ' + jourSource + ' copiée vers ' + jourCible + (structureSeule ? ' (structure seule).' : '.'), 'success');
}

function ajouterCreneauEDTJourNiveau(jour, groupe) {
    assurerStructureEDTJourNiveau();
    const liste = configQuotidien.edtParJourNiveau[jour][groupe];
    const dernier = liste[liste.length - 1];
    liste.push(normaliserSlotEDTJourNiveau({
        debut: dernier?.fin || '08h40',
        fin: '09h00',
        phase: 'lecon',
        matieres: []
    }));
    sauvegarderConfigQuotidien();
    afficherProgrammation();
}

function supprimerCreneauEDTJourNiveau(jour, groupe, slotId) {
    assurerStructureEDTJourNiveau();
    configQuotidien.edtParJourNiveau[jour][groupe] = (configQuotidien.edtParJourNiveau[jour][groupe] || []).filter(s => s.id !== slotId);
    sauvegarderConfigQuotidien();
    afficherProgrammation();
}

function majCreneauEDTJourNiveau(jour, groupe, slotId, champ, valeur) {
    assurerStructureEDTJourNiveau();
    const slot = (configQuotidien.edtParJourNiveau[jour][groupe] || []).find(s => s.id === slotId);
    if (!slot) return;
    slot[champ] = valeur;
    sauvegarderConfigQuotidien();
}

function toggleMatiereCreneauEDT(jour, groupe, slotId, matiere) {
    assurerStructureEDTJourNiveau();
    const slot = (configQuotidien.edtParJourNiveau[jour][groupe] || []).find(s => s.id === slotId);
    if (!slot) return;
    slot.matieres = Array.isArray(slot.matieres) ? slot.matieres : [];
    const idx = slot.matieres.indexOf(matiere);
    if (idx > -1) slot.matieres.splice(idx, 1);
    else slot.matieres.push(matiere);
    sauvegarderConfigQuotidien();
    afficherProgrammation();
}

function ajouterEvenementPeriode(per, dateISO, motif) {
    assurerStructureProgPeriodes();
    const motifClean = (motif || '').trim() || 'Jour bloqué';
    progPeriodesData.evenementsPeriodes[per].push({ id: 'evt_' + Date.now(), dateISO: (dateISO || '').trim(), motif: motifClean });
    if (dateISO && !progPeriodesData.datesBloquees.some(b => b.dateISO === dateISO)) {
        progPeriodesData.datesBloquees.push({ dateISO, motif: motifClean });
    }
    sauvegarderProgPeriodes();
    afficherProgrammation();
}

function supprimerEvenementPeriode(per, idEvt) {
    assurerStructureProgPeriodes();
    const cible = (progPeriodesData.evenementsPeriodes[per] || []).find(e => e.id === idEvt);
    progPeriodesData.evenementsPeriodes[per] = (progPeriodesData.evenementsPeriodes[per] || []).filter(e => e.id !== idEvt);
    if (cible?.dateISO) progPeriodesData.datesBloquees = progPeriodesData.datesBloquees.filter(b => b.dateISO !== cible.dateISO);
    sauvegarderProgPeriodes();
    afficherProgrammation();
}

function compterCapaciteLeconsEDTPeriode(per, groupe) {
    assurerStructureProgPeriodes();
    assurerStructureEDTJourNiveau();
    const sems = progPeriodesData.periodes[per]?.semaines || [];
    const evts = progPeriodesData.evenementsPeriodes[per] || [];
    const cap = {};
    let joursActifs = 0;

    sems.forEach((_, sIdx) => {
        JOURS_SEMAINE_PROF.forEach(j => {
            const d = getDateISODuCreneau(per, sIdx, j);
            if (estDateBloquee(d) || evts.some(e => d && e.dateISO === d)) return;
            joursActifs++;
            const slots = configQuotidien.edtParJourNiveau?.[j]?.[groupe] || [];
            slots.forEach(s => {
                const phaseEff = getPhaseEffectiveSlotEDT(j, groupe, s, sIdx);
                if (phaseEff === 'lecon' && Array.isArray(s.matieres) && s.matieres.length) {
                    const part = 1 / s.matieres.length;
                    s.matieres.forEach(m => { cap[m] = (cap[m] || 0) + part; });
                }
            });
        });
    });
    return { joursActifs, capaciteParMatiere: cap };
}

function remplirPlanSelonEDTJourNiveau(per, semIdx, groupe) {
    assurerStructureEDTJourNiveau();
    const evts = progPeriodesData.evenementsPeriodes[per] || [];
    const usedLecons = new Set();
    const usedExos = new Set();

    JOURS_SEMAINE_PROF.forEach(j => {
        if (estCreneauVerrouille(per, semIdx, groupe, j)) return;
        const d = getDateISODuCreneau(per, semIdx, j);
        if (estDateBloquee(d) || evts.some(e => d && e.dateISO === d)) return;

        const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, j);
        const slots = configQuotidien.edtParJourNiveau?.[j]?.[groupe] || [];
        const rituels = [], lecons = [], auto = [], plan = [];
        let rev = null;

        slots.forEach(s => {
            const phaseEff = getPhaseEffectiveSlotEDT(j, groupe, s, semIdx);
            const mats = Array.isArray(s.matieres) ? s.matieres.map(normaliserTexteMatiere).filter(Boolean) : [];
            const matchMat = a => mats.length === 0 || mats.some(m =>
                normaliserTexteMatiere(a.matiere || '').includes(m) ||
                m.includes(normaliserTexteMatiere(a.matiere || ''))
            );

            if (phaseEff === 'rituel') {
                const a = baseDonnees.find(x => x && !usedExos.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedExos.add(a.id); rituels.push(a.id); }
            } else if (phaseEff === 'lecon') {
                const a = baseDonnees.find(x => x && estLeconProf(x) && !usedLecons.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedLecons.add(a.id); lecons.push(a.id); }
            } else if (phaseEff === 'autonomie') {
                const a = baseDonnees.find(x => x && estSupportAutonomieEtRevisionAuto(x) && !usedExos.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedExos.add(a.id); auto.push(a.id); }
            } else if (phaseEff === 'plan') {
                const a = baseDonnees.find(x => x && !estLeconProf(x) && !usedExos.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedExos.add(a.id); plan.push(a.id); }
            } else if (phaseEff === 'reactivation' && !rev) {
                const a = baseDonnees.find(x => x && !estLeconProf(x) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) rev = a.id;
            }
        });

        if (rituels.length) pj.rituelsIds = rituels;
        if (lecons.length) pj.lecon1Ids = lecons;
        if (auto.length) pj.autonomie1Ids = auto;
        if (plan.length) pj.planIds = plan;
        if (rev) pj.revisionId = rev;
    });

    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('⏱️ Plans remplis selon l’EDT (' + groupe + ').', 'success');
}

function analyserDesequilibresEtPropositionsComblement(per, g, seqs) {
    const { joursActifs, capaciteParMatiere } = compterCapaciteLeconsEDTPeriode(per, g);
    const prevu = {};
    (seqs || []).forEach(s => {
        const ps = getPeriodesSequence(s.matiere, s.sq, s.acts);
        if (!ps.includes(per)) return;
        const p = ps.length > 1 ? 1 / ps.length : 1;
        prevu[s.matiere || 'Autre'] = (prevu[s.matiere || 'Autre'] || 0) + s.nbLecons * p;
    });

    const surplus = [], deficit = [];
    [...new Set([...Object.keys(capaciteParMatiere), ...Object.keys(prevu)])].forEach(m => {
        const diff = Math.round(prevu[m] || 0) - Math.round(capaciteParMatiere[m] || 0);
        if (diff > 0) surplus.push({ mat: m, reste: diff });
        else if (diff < 0) deficit.push({ mat: m, places: Math.abs(diff) });
    });

    const sems = progPeriodesData.periodes[per]?.semaines || [];
    const evts = progPeriodesData.evenementsPeriodes[per] || [];
    const cand = [];
    sems.forEach((_, sIdx) => {
        JOURS_SEMAINE_PROF.forEach(j => {
            if (estCreneauVerrouille(per, sIdx, g, j)) return;
            const d = getDateISODuCreneau(per, sIdx, j);
            if (estDateBloquee(d) || evts.some(e => d && e.dateISO === d)) return;
            const pj = assurerPlanQuotidienExiste(per, sIdx, g, j);
            const slots = (configQuotidien.edtParJourNiveau?.[j]?.[g] || []).filter(s => getPhaseEffectiveSlotEDT(j, g, s, sIdx) === 'lecon' && s.matieres?.length);
            slots.forEach((s, idx) => {
                if (!pj.lecon1Ids?.[idx]) cand.push({ per, semIdx: sIdx, jour: j, horaire: s.debut + '-' + s.fin, matieresCibles: s.matieres });
            });
        });
    });

    const propositions = [], used = new Set();
    surplus.forEach(it => {
        const pool = baseDonnees.filter(a => a && estLeconProf(a) && actCompatibleAvecGroupeClasse(a, g) && !used.has(a.id) &&
            (normaliserTexteMatiere(a.matiere || '').includes(normaliserTexteMatiere(it.mat)) || normaliserTexteMatiere(it.mat).includes(normaliserTexteMatiere(a.matiere || ''))));
        for (let i = 0; i < Math.min(it.reste, pool.length); i++) {
            const idx = cand.findIndex(c => !c.reserve && c.matieresCibles.some(m => deficit.some(d => d.mat === m && d.places > 0)));
            if (idx === -1) break;
            const c = cand[idx];
            c.reserve = true;
            const mc = c.matieresCibles.find(m => deficit.some(d => d.mat === m && d.places > 0)) || c.matieresCibles[0];
            const dObj = deficit.find(d => d.mat === mc);
            if (dObj) dObj.places = Math.max(0, dObj.places - 1);
            const l = pool[i];
            used.add(l.id);
            propositions.push({ per, semIdx: c.semIdx, groupe: g, jour: c.jour, horaire: c.horaire, matiereOrigineEDT: mc, leconId: l.id, leconTitre: l.ressource });
        }
    });

    const lignes = [...new Set([...Object.keys(capaciteParMatiere), ...Object.keys(prevu)])]
        .sort((a, b) => a.localeCompare(b, 'fr'))
        .map(m => {
            const cap = Math.round(capaciteParMatiere[m] || 0), prev = Math.round(prevu[m] || 0), ec = prev - cap;
            return { mat: m, cap, prev, statut: ec > 0 ? 'Trop (+' + ec + ')' : (ec < 0 && prev > 0 ? 'Manque (' + ec + ')' : 'OK'), couleur: ec > 0 ? '#c0392b' : (ec < 0 && prev > 0 ? '#b7791f' : '#1e6f50') };
        });

    return { joursActifs, lignes, propositions };
}

function appliquerPropositionComblementParIndex(i) {
    const p = dernieresPropositionsComblement[i];
    if (!p) return;
    const pj = assurerPlanQuotidienExiste(p.per, p.semIdx, p.groupe, p.jour);
    if (!pj.lecon1Ids.includes(p.leconId)) pj.lecon1Ids.push(p.leconId);
    pj.comblementsEDT = pj.comblementsEDT || {};
    pj.comblementsEDT[p.leconId] = { matiereOrigineEDT: p.matiereOrigineEDT, horaire: p.horaire };
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    afficherProgrammation();
    showToast('🔄 Comblement appliqué.', 'success');
}

function appliquerToutesPropositionsComblement() {
    dernieresPropositionsComblement.forEach((_, i) => appliquerPropositionComblementParIndex(i));
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS INTÉGRAL (PARTIE 3/4)
// ==========================================

function assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour) {
    assurerStructureConfigQuotidien();
    const cle = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + (groupeClasse || 'CM1-CM2') + '||' + (jour || 'Lundi');
    if (!configQuotidien.plans[cle]) {
        configQuotidien.plans[cle] = {
            estBloque: false, motifBloque: '',
            rituelsIds: [], lecon1Ids: [], lecon2Ids: [], autonomie1Ids: [], autonomie2Ids: [], planIds: [],
            revisionId: null, revisionInfo: null, comblementsEDT: {}
        };
    }
    if (!Array.isArray(configQuotidien.plans[cle].rituelsIds)) configQuotidien.plans[cle].rituelsIds = [];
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
    const g = configQuotidien.groupeActif || 'CM1-CM2';
    const j = configQuotidien.jourActif || 'Lundi';
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const lim = getLimitePlanApresRecre(per, semIdx, g, 2);
    const rits = getRituelsTableauJourNiveau(g, j);
    const actRev = pj.revisionId ? baseDonnees.find(b => b.id === pj.revisionId) : null;

    const rendre = (ids, ch, isLec = false) => !ids?.length
        ? '<small style="color:#64748b;">Aucun élément.</small>'
        : ids.map(id => {
            const a = baseDonnees.find(b => b.id === id);
            if (!a) return '';
            const cb = pj.comblementsEDT?.[id] ? ' <span class="seq-tag-pill">Comblé (' + escHTML(pj.comblementsEDT[id].matiereOrigineEDT) + ')</span>' : '';
            const ctrl = isLec
                ? '<select style="margin-left:4px; font-size:11px;" onchange="definirEtatLeconSeance(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + id + '\',this.value)"><option value="en_cours" ' + (getEtatLeconSeance(per, semIdx, g, j, id) === 'en_cours' ? 'selected' : '') + '>⏳</option><option value="terminee" ' + (getEtatLeconSeance(per, semIdx, g, j, id) === 'terminee' ? 'selected' : '') + '>✅</option><option value="non_finie">✂️</option></select>'
                : '';
            return '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 6px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:4px; background:#fff;"><span><strong>' + escHTML(a.ressource) + '</strong>' + cb + ctrl + '</span><button type="button" class="btn-remove" style="padding:1px 6px; font-size:11px;" onclick="retirerActivitePlanQuotidien(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + ch + '\',\'' + id + '\')">✖</button></div>';
        }).join('');

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h2 style="margin:0; color:#1b4f72;">🗓️ Plans Quotidiens — ' + escHTML(g) + ' (' + escHTML(per) + ' • S' + (semIdx + 1) + ' • ' + escHTML(j) + ')</h2>' +
            '<div style="display:flex; gap:4px; flex-wrap:wrap;">' + PERIODES_LISTE.map(p => '<button type="button" class="filter-btn ' + (p === per ? 'active' : '') + '" onclick="progPeriodesData.periodeActiveDash=\'' + p + '\';progPeriodesData.semaineIndexDash=0;sauvegarderProgPeriodes();afficherInterfacePlansQuotidiens();">' + p + '</button>').join('') + '</div>' +
        '</div>' +
        '<div class="toolbar-row" style="margin-bottom:8px;">' +
            GROUPES_CLASSE.map(x => '<button type="button" class="filter-btn ' + (x === g ? 'active' : '') + '" onclick="configQuotidien.groupeActif=\'' + x + '\';sauvegarderConfigQuotidien();afficherInterfacePlansQuotidiens();">👥 ' + x + '</button>').join('') +
            '<span style="margin:0 6px;">|</span>' +
            JOURS_SEMAINE_PROF.map(x => '<button type="button" class="filter-btn ' + (x === j ? 'active' : '') + '" onclick="configQuotidien.jourActif=\'' + x + '\';sauvegarderConfigQuotidien();afficherInterfacePlansQuotidiens();">' + x + '</button>').join('') +
            '<button type="button" class="filter-btn" style="margin-left:auto;" onclick="toggleVerrouCreneau(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\')">' + (estCreneauVerrouille(per, semIdx, g, j) ? '🔒 Déverrouiller' : '📌 Verrouiller') + '</button>' +
        '</div>' +
        '<div style="background:#fef9e7; border:1px solid #f1c40f; border-radius:8px; padding:8px; margin-bottom:10px; font-size:12px;">' +
            '<strong>🌅 Rituels du jour (' + escHTML(g) + ' • ' + escHTML(j) + ') :</strong> ' +
            (rits.length ? rits.map(r => '<span class="seq-tag-pill">' + escHTML(r.label) + '</span>').join(' ') : '<em>Aucun rituel associé dans la banque</em>') +
        '</div>' +
        '<div class="toolbar-row" style="margin-bottom:10px;">' +
            '<button type="button" class="btn-action" onclick="remplirPlanSelonEDTJourNiveau(\'' + per + '\',' + semIdx + ',\'' + g + '\')">⏱️ Remplir selon EDT du jour</button>' +
            '<button type="button" class="filter-btn" onclick="reinitialiserCompteursAutonomiePeriode(\'' + g + '\')">🔄 Reset compteurs</button>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:10px;">' +
            '<div class="dash-card" style="background:#fffdf0;"><h4 style="margin-top:0; color:#7d6608;">🌅 Rituels (plan)</h4>' + rendre(pj.rituelsIds, 'rituelsIds') + '</div>' +
            '<div class="dash-card" style="background:#f8fbff;"><h4 style="margin-top:0; color:#1b4f72;">👩‍🏫 Leçons (avant récré)</h4>' + rendre(pj.lecon1Ids, 'lecon1Ids', true) + '</div>' +
            '<div class="dash-card" style="background:#f4fbf7;"><h4 style="margin-top:0; color:#1e6f50;">🎲 Jeux, Anton &amp; Ateliers</h4>' + rendre(pj.autonomie1Ids, 'autonomie1Ids') + '</div>' +
            '<div class="dash-card" style="background:#fffdf7;"><h4 style="margin-top:0; color:#7d6608;">☕ Après récré : Plan (max ' + lim + ')</h4>' + rendre((pj.planIds || []).slice(0, lim), 'planIds') + '</div>' +
            '<div class="dash-card" style="background:#f5f3ff;"><h4 style="margin-top:0; color:#5b21b6;">🔁 Réactivation</h4>' + (actRev ? escHTML(actRev.ressource) : '<small>Aucune</small>') + '</div>' +
        '</div>';
}

function afficherTableauRituelsJourNiveau() {
    let zone = document.getElementById('zoneTableauRituels');
    const contProg = document.getElementById('contenuProgrammation');
    if (!zone && contProg?.parentElement) {
        zone = document.createElement('div');
        zone.id = 'zoneTableauRituels';
        zone.className = 'card-panel';
        contProg.parentElement.insertBefore(zone, contProg);
    }
    if (!zone) return;

    assurerStructureBanqueRituels();
    const banque = configQuotidien.banqueRituels;

    const rowsBanque = banque.map((r, idx) => {
        const btnsJours = JOURS_SEMAINE_PROF.map(j => {
            const actif = r.jours.includes(j);
            return '<button type="button" class="prog-pill ' + (actif ? 'active' : '') + '" onclick="toggleJourRituelBanque(\'' + escJS(r.id) + '\',\'' + j + '\')">' + j.slice(0, 3) + '</button>';
        }).join('');

        const btnsGroupes = GROUPES_CLASSE.map(g => {
            const actif = r.groupes.includes(g);
            return '<button type="button" class="prog-pill ' + (actif ? 'active' : '') + '" onclick="toggleGroupeRituelBanque(\'' + escJS(r.id) + '\',\'' + g + '\')">' + g + '</button>';
        }).join('');

        const nbJours = r.jours.length;
        const badgeFreq = nbJours === 0
            ? '<small style="color:#c0392b;">Aucun jour</small>'
            : (nbJours === 1 ? '<small style="color:#64748b;">1 jour</small>' : '<small style="color:#1e6f50;">' + nbJours + ' jours</small>');

        return '<tr>' +
            '<td><strong>' + escHTML(r.label) + '</strong><br>' + badgeFreq + '</td>' +
            '<td style="white-space:nowrap;">' + btnsGroupes + '</td>' +
            '<td style="white-space:nowrap;">' + btnsJours + '</td>' +
            '<td style="white-space:nowrap;">' +
                '<button type="button" class="filter-btn" style="padding:2px 6px;" title="Monter" ' + (idx === 0 ? 'disabled' : '') + ' onclick="deplacerRituelBanque(\'' + escJS(r.id) + '\', -1)">↑</button> ' +
                '<button type="button" class="filter-btn" style="padding:2px 6px;" title="Descendre" ' + (idx === banque.length - 1 ? 'disabled' : '') + ' onclick="deplacerRituelBanque(\'' + escJS(r.id) + '\', 1)">↓</button> ' +
                '<button type="button" class="btn-remove" style="padding:2px 7px;" title="Supprimer" onclick="supprimerRituelBanque(\'' + escJS(r.id) + '\')">🗑️</button>' +
            '</td>' +
        '</tr>';
    }).join('');

    const rowsApercu = GROUPES_CLASSE.map(g => {
        const cells = JOURS_SEMAINE_PROF.map(j => {
            const liste = getRituelsTableauJourNiveau(g, j);
            if (!liste.length) return '<td style="color:#94a3b8; font-size:12px;">—</td>';
            return '<td>' + liste.map(r => '<div style="background:#fef9e7; border:1px solid #f1c40f; border-radius:5px; padding:2px 6px; margin-bottom:3px; font-size:12px;">' + escHTML(r.label) + '</div>').join('') + '</td>';
        }).join('');
        return '<tr><td style="white-space:nowrap;"><strong>👥 ' + escHTML(g) + '</strong></td>' + cells + '</tr>';
    }).join('');

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h3 style="margin:0; color:#1b4f72;">🌅 Banque de rituels &amp; Répartition par jour</h3>' +
            '<div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">' +
                '<small style="color:#64748b;">Copier :</small>' +
                '<select id="selCopieRitSrc" style="font-size:12px;">' + JOURS_SEMAINE_PROF.map(j => '<option value="' + j + '">' + j + '</option>').join('') + '</select>' +
                '<span>→</span>' +
                '<select id="selCopieRitDst" style="font-size:12px;">' + JOURS_SEMAINE_PROF.map((j, i) => '<option value="' + j + '" ' + (i === 2 ? 'selected' : '') + '>' + j + '</option>').join('') + '</select>' +
                '<button type="button" class="filter-btn" style="padding:3px 8px; font-size:12px;" onclick="copierRituelsJourVersAutre(document.getElementById(\'selCopieRitSrc\').value, document.getElementById(\'selCopieRitDst\').value)">📋 Copier</button>' +
            '</div>' +
        '</div>' +
        '<div style="background:#f8fafc; border:1px solid #d0d7de; border-radius:8px; padding:10px; margin-bottom:12px;">' +
            '<div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">' +
                '<input type="text" id="inpBanqueRituelLabel" placeholder="Nom du rituel (ex. Calcul mental, Lecture flash...)" style="flex:1; min-width:210px;" onkeydown="if(event.key===\'Enter\'){event.preventDefault(); ajouterRituelBanque();}" />' +
                '<span style="font-size:12px;"><strong>Niveaux :</strong> ' + GROUPES_CLASSE.map(g => '<label style="margin-right:5px;"><input type="checkbox" class="cb-banque-rit-groupe" value="' + g + '" checked> ' + g + '</label>').join('') + '</span>' +
                '<span style="font-size:12px;"><strong>Jours :</strong> ' + JOURS_SEMAINE_PROF.map(j => '<label style="margin-right:5px;"><input type="checkbox" class="cb-banque-rit-jour" value="' + j + '"> ' + j.slice(0, 3) + '</label>').join('') + '</span>' +
                '<button type="button" class="btn-valid" onclick="ajouterRituelBanque()">➕ Ajouter à la banque</button>' +
            '</div>' +
        '</div>' +
        '<div style="overflow-x:auto; margin-bottom:14px;">' +
            '<table class="table-classique">' +
                '<thead><tr><th>Rituel</th><th>Niveaux concernés</th><th>Jours associés (1 ou plusieurs)</th><th>Ordre / Action</th></tr></thead>' +
                '<tbody>' + (rowsBanque || '<tr><td colspan="4" style="color:#94a3b8; text-align:center;">Banque vide.</td></tr>') + '</tbody>' +
            '</table>' +
        '</div>' +
        '<h4 style="margin:0 0 6px; color:#1b4f72;">📅 Aperçu des rituels par niveau et par jour</h4>' +
        '<div style="overflow-x:auto;">' +
            '<table class="table-classique">' +
                '<thead><tr><th>Niveau</th>' + JOURS_SEMAINE_PROF.map(j => '<th>' + j + '</th>').join('') + '</tr></thead>' +
                '<tbody>' + rowsApercu + '</tbody>' +
            '</table>' +
        '</div>';
}

function normaliserPeriodesSequence(v) {
    if (Array.isArray(v)) return [...new Set(v.filter(p => PERIODES_LISTE.includes(p)))];
    if (typeof v === 'string' && v.trim()) return v.split(/[+,|/]/).map(s => s.trim()).filter(p => PERIODES_LISTE.includes(p));
    return [];
}

function getPeriodesSequence(m, s, acts) {
    const k = 'SEQ||' + String(m || '').trim() + '||' + String(s || '').trim();
    if (programmations?.[k] !== undefined) {
        const p = normaliserPeriodesSequence(programmations[k]);
        if (p.length) return p;
    }
    const out = [];
    (acts || []).forEach(a => {
        const p = normaliserPeriodesSequence(a?.periode);
        if (p.length) out.push(...p);
        else if (programmations?.[a?.id]) out.push(...normaliserPeriodesSequence(programmations[a.id]));
    });
    return [...new Set(out)];
}

function formaterResumeCategoriesSequence(acts) {
    const map = new Map();
    (acts || []).forEach(a => {
        if (!a || estLeconProf(a)) return;
        const n = normaliserTexteMatiere(a.typeRes || '');
        const l = n.includes('anton') ? 'Anton' : (n.includes('atelier') ? 'ateliers' : (n.includes('jeu') ? 'jeux' : 'exercices'));
        map.set(l, (map.get(l) || 0) + 1);
    });
    return map.size ? [...map.entries()].sort((a, b) => b[1] - a[1]).map(([l, n]) => n + ' ' + l).join(', ') : 'aucune activité';
}

function togglePeriodeSequence(m, s, per) {
    const mn = String(m || '').trim(), sn = String(s || '').trim(), k = 'SEQ||' + mn + '||' + sn;
    const acts = baseDonnees.filter(a => a && String(a.matiere || '').trim() === mn && (sn === 'Sans séquence' ? !String(a.sequence || '').trim() : activiteAppartientASequence(a, sn)));
    let ps = getPeriodesSequence(mn, sn, acts);
    if (per === 'Non_affecte') ps = [];
    else if (per === 'ANNEE') ps = [...PERIODES_LISTE];
    else if (ps.includes(per)) ps = ps.filter(x => x !== per);
    else ps = [...new Set([...ps, per])].sort((a, b) => PERIODES_LISTE.indexOf(a) - PERIODES_LISTE.indexOf(b));
    if (!ps.length) delete programmations[k];
    else programmations[k] = ps.join('+');
    const val = ps.join('+');
    acts.forEach(a => { a.periode = val; if (!ps.length) delete programmations[a.id]; else programmations[a.id] = ps[0]; });
    sauvegarderProgrammations();
    sauvegarderBase();
    afficherProgrammation();
    afficherBase();
}

function reglerNbFragmentsSequenceLecon(id, n) {
    const a = baseDonnees.find(x => x.id === id);
    if (!a) return;
    const v = Math.max(1, Math.min(8, parseInt(n) || 1));
    if (v === 1) delete a.nbFragmentsTotal;
    else a.nbFragmentsTotal = v;
    sauvegarderBase();
    afficherProgrammation();
}

function toggleAccordionSequenceProg(k) {
    if (sequencesDeplieesProg.has(k)) sequencesDeplieesProg.delete(k);
    else sequencesDeplieesProg.add(k);
    afficherProgrammation();
}

function afficherProgrammation() {
    afficherInterfacePlansQuotidiens();
    afficherTableauRituelsJourNiveau();
    const cont = document.getElementById('contenuProgrammation');
    if (!cont) return;
    assurerStructureConfigQuotidien();

    const niv = document.getElementById('selectNiveauProg')?.value || 'Tous';
    const matF = document.getElementById('selectMatiereProg')?.value || 'Toutes';
    const perF = document.getElementById('selectPeriodeProg')?.value || 'Toutes';
    const g = configQuotidien.groupeActif || 'CM1-CM2';
    const jActif = configQuotidien.jourActif || 'Lundi';
    const perA = progPeriodesData.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    const matieresBase = getMatieresReellesBase();

    const parMat = {}, seqResume = [];
    baseDonnees.forEach(a => {
        if (!a) return;
        if (niv !== 'Tous' && !String(a.niveau || '').toUpperCase().includes(niv.toUpperCase())) return;
        const m = String(a.matiere || 'Sans matière').trim() || 'Sans matière';
        if (matF !== 'Toutes' && m !== matF) return;
        const sqs = String(a.sequence || '').split('|').map(x => x.trim()).filter(Boolean);
        (sqs.length ? sqs : ['Sans séquence']).forEach(sq => {
            parMat[m] = parMat[m] || {};
            parMat[m][sq] = parMat[m][sq] || [];
            parMat[m][sq].push(a);
        });
    });

    let html = '', total = 0;
    Object.keys(parMat).sort((a, b) => a.localeCompare(b, 'fr')).forEach(m => {
        const lignes = Object.keys(parMat[m]).map(sq => {
            const acts = parMat[m][sq], ps = getPeriodesSequence(m, sq, acts), lecs = new Map();
            let nbA = 0;
            acts.forEach(a => {
                if (estLeconProf(a)) {
                    const r = (a.ressource || a.id).replace(/\s*\(\d+\/\d+\)\s*$/, '').trim().toLowerCase();
                    lecs.set(r, Math.max(lecs.get(r) || 0, parseInt(a.nbFragmentsTotal) || 1));
                } else nbA++;
            });
            const nbL = [...lecs.values()].reduce((x, y) => x + y, 0);
            const it = { matiere: m, sq, acts, ps, rang: ps.length ? PERIODES_LISTE.indexOf(ps[0]) + 1 : 0, nbL, nbA };
            seqResume.push(it);
            if (perF !== 'Toutes' && (perF === 'Non_affecte' ? ps.length > 0 : !ps.includes(perF))) return null;
            if (filtreProgSpecial === 'cheval' && ps.length < 2) return null;
            if (filtreProgSpecial === 'incomplet' && nbL > 0 && nbA > 0) return null;
            return it;
        }).filter(Boolean).sort((a, b) => a.rang - b.rang || a.sq.localeCompare(b.sq, 'fr'));
        if (!lignes.length) return;
        total += lignes.length;

        html += '<div class="card-panel" style="margin-bottom:12px;"><h3 style="margin:0 0 8px; color:#1b4f72;">' + escHTML(m) + '</h3><table class="table-classique"><thead><tr><th>Séquence</th><th>Volume prévu</th><th>Période(s)</th></tr></thead><tbody>' +
            lignes.map(it => {
                const k = m + '||' + it.sq, open = sequencesDeplieesProg.has(k);
                const pills = PERIODES_LISTE.map(p => '<button type="button" class="prog-pill ' + (it.ps.includes(p) ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(it.sq) + '\',\'' + p + '\')">' + p + '</button>').join('') +
                    '<button type="button" class="prog-pill ' + (it.ps.length === 5 ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(it.sq) + '\',\'ANNEE\')">Année</button>' +
                    '<button type="button" class="prog-pill ' + (it.ps.length === 0 ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(it.sq) + '\',\'Non_affecte\')">Non affecté</button>';
                const badgeMulti = it.ps.length === 5 ? ' <span class="seq-tag-pill">Toute l\'année</span>' : (it.ps.length >= 2 ? ' <span class="seq-tag-pill">' + escHTML(it.ps.join(' + ')) + '</span>' : '');
                const det = open ? '<tr style="background:#f8fafc;"><td colspan="3">' + it.acts.map(a => estLeconProf(a) ? '<div>👩‍🏫 ' + escHTML(a.ressource) + ' — Couper en <select onchange="reglerNbFragmentsSequenceLecon(\'' + escJS(a.id) + '\',this.value)">' + [1, 2, 3, 4, 5, 6].map(n => '<option value="' + n + '" ' + ((parseInt(a.nbFragmentsTotal) || 1) === n ? 'selected' : '') + '>' + n + 'x</option>').join('') + '</select></div>' : '<div>📌 ' + escHTML(a.ressource) + ' <em>(' + escHTML(a.typeRes || '') + ')</em></div>').join('') + '</td></tr>' : '';
                return '<tr><td><button type="button" class="filter-btn" style="padding:1px 6px; margin-right:6px;" onclick="toggleAccordionSequenceProg(\'' + escJS(k) + '\')">' + (open ? '▴' : '▾') + '</button><strong>' + escHTML(it.sq) + '</strong>' + badgeMulti + '</td><td><strong>' + it.nbL + '</strong> lec • <strong>' + it.nbA + '</strong> act<br><small style="color:#475569;">' + escHTML(formaterResumeCategoriesSequence(it.acts)) + '</small></td><td style="white-space:nowrap;">' + pills + '</td></tr>' + det;
            }).join('') + '</tbody></table></div>';
    });

    const diag = analyserDesequilibresEtPropositionsComblement(perA, g, seqResume);
    dernieresPropositionsComblement = diag.propositions;
    const evts = progPeriodesData.evenementsPeriodes[perA] || [];

    const barreCopieJournee =
        '<div style="background:#f0f7ff; border:1px solid #bfdbfe; border-radius:8px; padding:8px; margin-bottom:10px; display:flex; flex-wrap:wrap; gap:8px; align-items:center; font-size:12px;">' +
            '<strong>📋 Copier toute la journée :</strong>' +
            '<span>' + escHTML(jActif) + ' →</span>' +
            '<select id="selCopieJourEDTCible" style="font-size:12px;">' +
                JOURS_SEMAINE_PROF.filter(j => j !== jActif).map(j => '<option value="' + j + '">' + j + '</option>').join('') +
            '</select>' +
            '<label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer;">' +
                '<input type="checkbox" id="cbStructureSeuleJourEDT" checked /> Structure seule (sans les matières)' +
            '</label>' +
            '<button type="button" class="filter-btn" onclick="copierJourneeEDTVersAutreJour(\'' + jActif + '\', document.getElementById(\'selCopieJourEDTCible\').value, document.getElementById(\'cbStructureSeuleJourEDT\').checked)">📋 Copier cette journée</button>' +
        '</div>';

    const edtBloc = '<div class="card-panel" style="margin-bottom:12px;">' +
        '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:8px;"><h3 style="margin:0; color:#1b4f72;">⏱️ Emploi du temps type par jour &amp; niveau (' + escHTML(jActif) + ')</h3><button type="button" class="btn-valid" onclick="remplirPlanSelonEDTJourNiveau(\'' + perA + '\',' + semIdx + ',\'' + g + '\')">⚡ Remplir selon EDT</button></div>' +
        '<p style="font-size:12px; color:#64748b; margin-top:0;">Astuce : si aucune matière n’est sélectionnée sur un créneau, toutes les matières de votre base sont autorisées.</p>' +
        barreCopieJournee +
        GROUPES_CLASSE.map(grp => {
            const grpSafe = grp.replace(/[^a-zA-Z0-9]/g, '_');
            const slots = configQuotidien.edtParJourNiveau[jActif][grp] || [];
            return '<div class="dash-card" style="margin-bottom:8px;">' +
                '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">' +
                    '<strong>👥 ' + grp + '</strong>' +
                    '<div style="display:flex; flex-wrap:wrap; gap:4px; align-items:center; font-size:11.5px;">' +
                        '<select id="selCopieNivJour_' + grpSafe + '" style="font-size:11.5px;">' + JOURS_SEMAINE_PROF.filter(j => j !== jActif).map(j => '<option value="' + j + '">→ ' + j + '</option>').join('') + '</select>' +
                        '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="copierCreneauxNiveauVersJour(\'' + jActif + '\',\'' + grp + '\', document.getElementById(\'selCopieNivJour_' + grpSafe + '\').value, true)">📋 Struc. jour</button>' +
                        '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="copierCreneauxNiveauVersJour(\'' + jActif + '\',\'' + grp + '\', document.getElementById(\'selCopieNivJour_' + grpSafe + '\').value, false)">📋 Tout jour</button>' +
                        '<select id="selCopieNivGrp_' + grpSafe + '" style="font-size:11.5px; margin-left:4px;">' + GROUPES_CLASSE.filter(x => x !== grp).map(x => '<option value="' + x + '">→ ' + x + '</option>').join('') + '</select>' +
                        '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="copierCreneauxNiveauVersNiveau(\'' + jActif + '\',\'' + grp + '\', document.getElementById(\'selCopieNivGrp_' + grpSafe + '\').value, true)">📋 Struc. niv.</button>' +
                        '<button type="button" class="filter-btn" style="padding:2px 8px; margin-left:4px;" onclick="ajouterCreneauEDTJourNiveau(\'' + jActif + '\',\'' + grp + '\')">➕ Créneau</button>' +
                    '</div>' +
                '</div>' +
                slots.map(s => {
                    const sNorm = normaliserSlotEDTJourNiveau(s);
                    const phaseEff = getPhaseEffectiveSlotEDT(jActif, grp, sNorm, semIdx);
                    const uiOu =
                        '<label style="font-size:11.5px; display:inline-flex; align-items:center; gap:3px; cursor:pointer;">' +
                            '<input type="checkbox" ' + (sNorm.alternanceOu ? 'checked' : '') + ' onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + grp + '\',\'' + sNorm.id + '\',\'alternanceOu\',this.checked); afficherProgrammation();" /> ou' +
                        '</label>' +
                        (sNorm.alternanceOu
                            ? '<select style="font-size:11.5px;" onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + grp + '\',\'' + sNorm.id + '\',\'phaseAlt\',this.value); afficherProgrammation();">' +
                                PHASES_EDT_CLASSE.map(ph => '<option value="' + ph.key + '" ' + (sNorm.phaseAlt === ph.key ? 'selected' : '') + '>' + ph.label + '</option>').join('') +
                              '</select>' +
                              '<select style="font-size:11.5px;" onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + grp + '\',\'' + sNorm.id + '\',\'groupeMiroir\',this.value); afficherProgrammation();">' +
                                '<option value="AUTO" ' + (sNorm.groupeMiroir === 'AUTO' ? 'selected' : '') + '>vs Auto</option>' +
                                GROUPES_CLASSE.filter(x => x !== grp).map(x => '<option value="' + x + '" ' + (sNorm.groupeMiroir === x ? 'selected' : '') + '>vs ' + x + '</option>').join('') +
                              '</select>' +
                              '<span class="seq-tag-pill" style="font-size:10.5px;">S' + (semIdx + 1) + ' : ' + escHTML(phaseEff) + '</span>'
                            : '');

                    return '<div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; padding:6px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:4px; background:#f8fafc;">' +
                        '<input type="text" value="' + escHTML(sNorm.debut) + '" style="width:62px;" onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + grp + '\',\'' + sNorm.id + '\',\'debut\',this.value)" />' +
                        '<input type="text" value="' + escHTML(sNorm.fin) + '" style="width:62px;" onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + grp + '\',\'' + sNorm.id + '\',\'fin\',this.value)" />' +
                        '<select onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + grp + '\',\'' + sNorm.id + '\',\'phase\',this.value); afficherProgrammation();">' + PHASES_EDT_CLASSE.map(ph => '<option value="' + ph.key + '" ' + (sNorm.phase === ph.key ? 'selected' : '') + '>' + ph.label + '</option>').join('') + '</select>' +
                        uiOu +
                        '<div style="display:flex; flex-wrap:wrap; gap:3px; flex:1; min-width:200px;">' + matieresBase.map(m => '<button type="button" class="prog-pill ' + ((sNorm.matieres || []).includes(m) ? 'active' : '') + '" onclick="toggleMatiereCreneauEDT(\'' + jActif + '\',\'' + grp + '\',\'' + sNorm.id + '\',\'' + escJS(m) + '\')">' + escHTML(m) + '</button>').join('') + '</div>' +
                        '<button type="button" class="btn-remove" style="padding:2px 6px;" onclick="supprimerCreneauEDTJourNiveau(\'' + jActif + '\',\'' + grp + '\',\'' + sNorm.id + '\')">🗑️</button>' +
                    '</div>';
                }).join('') + '</div>';
        }).join('') +
        '<div style="margin-top:8px;"><strong>📊 Décompte ' + perA + ' (' + diag.joursActifs + ' j.) :</strong> ' + diag.lignes.map(l => '<span class="seq-tag-pill" style="color:' + l.couleur + '; border-color:' + l.couleur + ';">' + escHTML(l.mat) + ' : ' + l.prev + '/' + l.cap + ' (' + l.statut + ')</span>').join(' ') + '</div>' +
        (diag.propositions.length ? '<div style="margin-top:8px; padding:8px; background:#fffbeb; border:1px solid #f59e0b; border-radius:8px;"><strong>💡 Comblements proposés (' + diag.propositions.length + ') :</strong> <button type="button" class="btn-action" style="padding:2px 8px;" onclick="appliquerToutesPropositionsComblement()">⚡ Tout combler</button>' + diag.propositions.map((p, i) => '<div style="font-size:12px; margin-top:4px;">S' + (p.semIdx + 1) + ' ' + p.jour + ' (' + p.horaire + ') : <strong>' + escHTML(p.matiereOrigineEDT) + '</strong> → <strong>' + escHTML(p.leconTitre) + '</strong> <button type="button" class="btn-valid" style="padding:1px 6px;" onclick="appliquerPropositionComblementParIndex(' + i + ')">➕ Combler</button></div>').join('') + '</div>' : '') +
        '<div style="margin-top:8px;"><strong>🚫 Jours fériés / événements (' + perA + ') :</strong> <input type="date" id="inpEvtDate_' + perA + '" /> <input type="text" id="inpEvtMotif_' + perA + '" placeholder="Motif..." /> <button type="button" class="filter-btn" onclick="ajouterEvenementPeriode(\'' + perA + '\',document.getElementById(\'inpEvtDate_' + perA + '\').value,document.getElementById(\'inpEvtMotif_' + perA + '\').value)">➕ Bloquer</button> ' + evts.map(ev => '<span class="seq-tag-pill">' + escHTML(ev.dateISO) + ' ' + escHTML(ev.motif) + ' <span class="comp-tag-remove" onclick="supprimerEvenementPeriode(\'' + perA + '\',\'' + ev.id + '\')">×</span></span>').join(' ') + '</div>' +
    '</div>';

    cont.innerHTML = edtBloc +
        '<div class="toolbar-row" style="margin-bottom:10px;"><button type="button" class="filter-btn ' + (filtreProgSpecial === 'tous' ? 'active' : '') + '" onclick="filtreProgSpecial=\'tous\';afficherProgrammation();">Toutes</button><button type="button" class="filter-btn ' + (filtreProgSpecial === 'cheval' ? 'active' : '') + '" onclick="filtreProgSpecial=\'cheval\';afficherProgrammation();">Multi-périodes</button><button type="button" class="filter-btn ' + (filtreProgSpecial === 'incomplet' ? 'active' : '') + '" onclick="filtreProgSpecial=\'incomplet\';afficherProgrammation();">Incomplets</button></div>' +
        '<p><strong>' + total + '</strong> séquence(s).</p>' + (total ? html : '<div class="empty-state">Aucune séquence.</div>');
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS INTÉGRAL (PARTIE 4/4)
// ==========================================

function genererHtmlFicheQuotidienneEleve(el, per, semIdx, j) {
    assurerStructureEleve(el);
    const g = getGroupeClassePourNiveau(el.niveau);
    const niv = getNiveauParcoursEleve(el);
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const lim = getLimitePlanApresRecre(per, semIdx, g, niv);
    const ritsBanque = getRituelsTableauJourNiveau(g, j);

    const rendreStrict = (ids, maxItems = null) => {
        if (!Array.isArray(ids) || !ids.length) return '<div style="color:#94a3b8;">—</div>';
        let items = ids.map(id => baseDonnees.find(b => b.id === id)).filter(a => a && activiteCompatiblePourEleveStrict(a, el));
        if (maxItems !== null) items = items.slice(0, maxItems);
        if (!items.length) return '<div style="color:#94a3b8;">—</div>';
        return items.map(a => '<div>☐ <strong>' + escHTML(a.ressource) + '</strong> ' + getInfosActivitePourEleve(a, el).badgeLivre + '</div>').join('');
    };

    const rituelsPlan = (pj.rituelsIds || [])
        .map(id => baseDonnees.find(b => b.id === id))
        .filter(a => a && activiteCompatiblePourEleveStrict(a, el));

    const itemsRituelsHTML = [
        ...ritsBanque.map(r => '☐ ' + escHTML(r.label)),
        ...rituelsPlan.map(a => '☐ ' + escHTML(a.ressource) + ' ' + getInfosActivitePourEleve(a, el).badgeLivre)
    ];

    const actRev = pj.revisionId ? baseDonnees.find(b => b.id === pj.revisionId) : null;
    const revValide = actRev && activiteCompatiblePourEleveStrict(actRev, el) ? actRev : null;

    return '<div class="fiche-quotidienne-card" style="border:1.5px solid #1b4f72; border-radius:8px; padding:8px 10px; background:#fff; display:flex; flex-direction:column; justify-content:space-between; height:100%;">' +
        '<div>' +
            '<div style="display:flex; justify-content:space-between; border-bottom:1.5px solid #1b4f72; padding-bottom:4px; margin-bottom:5px;"><strong>' + escHTML(el.nom) + '</strong><span>(' + escHTML(el.niveau) + ' • ' + getLabelParcoursNiveau(niv) + ')</span><span>' + escHTML(j) + '</span></div>' +
            (itemsRituelsHTML.length ? '<div style="margin-bottom:4px; padding:3px 6px; background:#fef9e7; border:1px solid #f1c40f; border-radius:4px;"><strong>🌅 Rituels :</strong> ' + itemsRituelsHTML.join(' &nbsp; ') + '</div>' : '') +
            '<div style="margin-bottom:4px;"><strong style="color:#1b4f72;">👩‍🏫 Leçons :</strong>' + rendreStrict([...(pj.lecon1Ids || []), ...(pj.lecon2Ids || [])]) + '</div>' +
            '<div style="margin-bottom:5px;"><strong style="color:#1e6f50;">🎲 Jeux, Anton &amp; Ateliers :</strong>' + rendreStrict(pj.autonomie1Ids) + '</div>' +
            '<div style="margin:6px 0; padding:3px 8px; text-align:center; font-weight:700; font-size:0.82em; background:#f1f5f9; border-top:1px dashed #64748b; border-bottom:1px dashed #64748b; border-radius:4px;">☕ Récréation</div>' +
            '<div style="margin-bottom:4px;"><strong style="color:#7d6608;">✏️ Exercices en autonomie :</strong>' + rendreStrict(pj.planIds, lim) + '</div>' +
            (revValide ? '<div><strong style="color:#5b21b6;">🔁 Réactivation :</strong><div>☐ ' + escHTML(revValide.ressource) + ' ' + getInfosActivitePourEleve(revValide, el).badgeLivre + '</div></div>' : '') +
        '</div>' +
        '<div style="border-top:1px dashed #cbd5e1; padding-top:3px; font-size:0.78em; color:#64748b; display:flex; justify-content:space-between;"><span>Bilan : 😊   😐</span><span>Signature :</span></div></div>';
}

function rafraichirFicheImpression() {
    const z = document.getElementById('zoneFichesImpression');
    if (!z) return;
    const per = progPeriodesData?.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData?.semaineIndexDash) || 0;
    const j = configQuotidien?.jourActif || 'Lundi';
    const d = getDateISODuCreneau(per, semIdx, j);
    const sel = document.getElementById('selectEleveImpression')?.value || 'TOUS_ELEVES';
    let pres = getElevesTries(false).filter(e => !estEleveAbsentCeJour(e, d, j, 'matin'));
    if (sel.startsWith('GROUPE_')) {
        const grp = sel.replace('GROUPE_', '');
        pres = pres.filter(e => getGroupeClassePourNiveau(e.niveau) === grp);
    } else if (sel !== 'TOUS_ELEVES') {
        pres = pres.filter(e => e.id === sel);
    }
    if (!pres.length) {
        z.innerHTML = '<div class="empty-state">Aucun élève présent pour cette sélection.</div>';
        return;
    }
    let h = '';
    for (let i = 0; i < pres.length; i += 4) {
        h += '<div class="plan-eleve-page" style="display:grid; grid-template-columns:1fr 1fr; grid-template-rows:1fr 1fr; gap:6mm; height:278mm; font-size:' + (parseFloat(configImpression.taillePolice) || 11) + 'pt;">' +
            pres.slice(i, i + 4).map(e => genererHtmlFicheQuotidienneEleve(e, per, semIdx, j)).join('') + '</div>';
    }
    z.innerHTML = h;
}

function changementEleveImpression() { rafraichirFicheImpression(); }
function modifierTaillePoliceImpression(d) {
    const i = document.getElementById('printInputTaillePolice');
    if (!i) return;
    i.value = Math.max(6, Math.min(22, (parseFloat(i.value) || 11) + d));
    sauvegarderConfigImpression();
}

const getNiveauxCochesFormulaire = (s = '.cb-niveau-form') => Array.from(document.querySelectorAll(s + ':checked')).map(c => c.value);
function gererCocheEstLeconSimple(c) { const s = document.getElementById('selectTypeRessource'); if (c && s) s.value = 'Leçon'; }
function ajouterTagSequenceSimple() { const i = document.getElementById('inputSequencePickerSimple'); if (i?.value.trim()) { tagsSeqSimpleTemp.push(i.value.trim()); i.value = ''; rendreTagsFormulaireSimple(); } }
function ajouterTagCompetenceSimple() { const i = document.getElementById('inputCompetencePickerSimple'); if (i?.value.trim()) { tagsCompSimpleTemp.push(i.value.trim()); i.value = ''; rendreTagsFormulaireSimple(); } }
function rendreTagsFormulaireSimple() {
    const s = document.getElementById('tagsSequencesSimple'), c = document.getElementById('tagsCompetencesSimple');
    if (s) s.innerHTML = tagsSeqSimpleTemp.map((t, i) => '<span class="seq-tag-pill">' + escHTML(t) + ' <span class="comp-tag-remove" onclick="tagsSeqSimpleTemp.splice(' + i + ',1);rendreTagsFormulaireSimple();">×</span></span>').join('');
    if (c) c.innerHTML = tagsCompSimpleTemp.map((t, i) => '<span class="comp-tag-pill">' + escHTML(t) + ' <span class="comp-tag-remove" onclick="tagsCompSimpleTemp.splice(' + i + ',1);rendreTagsFormulaireSimple();">×</span></span>').join('');
}

function enregistrerActiviteBase() {
    const r = (document.getElementById('inputRessource')?.value || '').trim(), comp = tagsCompSimpleTemp.join(' | ');
    if (!r && !comp) return showToast('Intitulé requis', 'error');
    baseDonnees.push({
        id: 'act_' + Date.now(),
        matiere: (document.getElementById('inputMatiere')?.value || '').trim(),
        sequence: tagsSeqSimpleTemp.join(' | '),
        lecon: (document.getElementById('inputLecon')?.value || '').trim(),
        competence: comp,
        ressource: r || comp,
        typeRes: document.getElementById('selectTypeRessource')?.value || 'Atelier',
        refNiv1: (document.getElementById('inputVarianteJaune')?.value || '').trim(),
        refNiv2: (document.getElementById('inputPageManuel')?.value || '').trim(),
        refNiv3: (document.getElementById('inputPageOrange')?.value || '').trim(),
        periode: document.getElementById('selectPeriodeForm')?.value || '',
        niveau: getNiveauxCochesFormulaire().join(', ') || 'CP',
        estLecon: Boolean(document.getElementById('cbEstLecon')?.checked)
    });
    sauvegarderBase();
    postEditGlobal();
    showToast('✅ Activité ajoutée', 'success');
}

function annulerEditionBase() { idEditionBase = null; }
function supprimerActiviteBase(id) { baseDonnees = baseDonnees.filter(a => a.id !== id); sauvegarderBase(); postEditGlobal(); }
function filtrerBaseMatiere(v) { filtreMatiereBase = v || 'Toutes'; afficherBase(); }
function filtrerBaseSequence(v) { filtreSequenceBase = v || 'Toutes'; afficherBase(); }
function filtrerBaseType(v) { filtreTypeBase = v || 'Tous'; afficherBase(); }
function cocherToutBase(e) { document.querySelectorAll('.cb-row-base').forEach(c => { c.checked = e; }); majBarreActionGroupeeBase(); }
function majBarreActionGroupeeBase() { const n = document.querySelectorAll('.cb-row-base:checked').length; const el = document.getElementById('nbAteliersCochesBase'); if (el) el.textContent = n; const b = document.getElementById('barreActionGroupeeBase'); if (b) b.style.display = n ? 'block' : 'none'; }
function supprimerSelectionGroupeeBase() { const ids = Array.from(document.querySelectorAll('.cb-row-base:checked')).map(c => c.value); baseDonnees = baseDonnees.filter(a => !ids.includes(a.id)); sauvegarderBase(); postEditGlobal(); }

function afficherBase() {
    const tb = document.getElementById('tableBaseDonnees');
    if (!tb) return;
    const r = (document.getElementById('inputRechercheBase')?.value || '').trim().toLowerCase();
    const fs = baseDonnees.filter(a =>
        (filtreNiveauBase === 'Tous' || (a.niveau || '').includes(filtreNiveauBase)) &&
        (filtreMatiereBase === 'Toutes' || (a.matiere || '') === filtreMatiereBase) &&
        (filtreSequenceBase === 'Toutes' || activiteAppartientASequence(a, filtreSequenceBase)) &&
        (filtreTypeBase === 'Tous' || (a.typeRes || '') === filtreTypeBase) &&
        (!r || JSON.stringify(a).toLowerCase().includes(r))
    );
    const cpt = document.getElementById('compteurBaseAffichee');
    if (cpt) cpt.textContent = fs.length;
    tb.innerHTML = fs.slice(0, 300).map(a => '<tr><td><input type="checkbox" class="cb-row-base" value="' + a.id + '" onchange="majBarreActionGroupeeBase()"/></td><td>' + escHTML(a.niveau || '') + '</td><td>' + escHTML(a.periode || programmations[a.id] || '') + '</td><td>' + escHTML(a.matiere || '') + '</td><td>' + escHTML(a.competence || '') + '</td><td><strong>' + escHTML(a.ressource || '') + '</strong></td><td>' + escHTML(a.typeRes || '') + '</td><td>' + escHTML(a.personnes || '') + '</td><td>' + escHTML(a.symbole || '') + '</td><td><button type="button" class="btn-remove" onclick="supprimerActiviteBase(\'' + a.id + '\')">🗑️</button></td></tr>').join('');
}

function toggleAfficherArchives() { afficherArchivesDash = !afficherArchivesDash; rafraichirDashboard(); }
function viderArchives() { archivesEleves = []; sauvegarderArchives(); rafraichirDashboard(); }
function rafraichirDashboard() { const c = document.getElementById('dashboardContent'); if (c) c.innerHTML = '<div class="card-panel"><h3>👥 Élèves : ' + eleves.length + ' • 📚 Activités : ' + baseDonnees.length + '</h3></div>'; }
function afficherMatrice() { const c = document.getElementById('conteneurMatrice'); if (c) c.innerHTML = '<div class="card-panel">📌 Repères actifs (' + baseDonnees.length + ' activités).</div>'; }
function exporterSauvegardeJSON() { const b = new Blob([JSON.stringify({ baseDonnees, eleves, archivesEleves, programmations, progPeriodesData, configQuotidien, configImpression, imagesParType }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'classe-unique-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); }
function restaurerSauvegarde() { document.getElementById('inputFichierJson')?.click(); }
function restaurerFichierJSON(ev) { const f = ev.target?.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = e => importerObjetSauvegarde(e.target.result); r.readAsText(f); }
function restaurerDepuisTexteColle() { importerObjetSauvegarde(document.getElementById('textareaJsonSecours')?.value || ''); }
function importerObjetSauvegarde(str) { try { const o = JSON.parse(str); if (Array.isArray(o.baseDonnees)) baseDonnees = o.baseDonnees; if (Array.isArray(o.eleves)) eleves = o.eleves; if (o.configQuotidien) configQuotidien = o.configQuotidien; postEditGlobal(); showToast('📥 Restauration OK', 'success'); } catch { showToast('❌ JSON invalide', 'error'); } }
function enregistrerSnapshotAuto() {}
function viderCacheApplication() { if ('caches' in window) caches.keys().then(ks => ks.forEach(k => caches.delete(k))); }
function appliquerThemeVisuel(t) { document.body.classList.remove('theme-pastel', 'theme-doodles', 'theme-nature'); if (t && t !== 'classique') document.body.classList.add('theme-' + t); localStorage.setItem(STORAGE_KEYS.THEME, t || 'classique'); }

const FIREBASE_CONFIG_CLASSE = {
    apiKey: "AIzaSyBN-GsWg5HphzZf3cabo0PHPiRbVDo5j98",
    authDomain: "gestionclasse-cc401.firebaseapp.com",
    databaseURL: "https://gestionclasse-cc401-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "gestionclasse-cc401",
    storageBucket: "gestionclasse-cc401.firebasestorage.app",
    messagingSenderId: "830662649874",
    appId: "1:830662649874:web:94c6ab5928a492dfc150cb"
};

let firebaseDbRef = null, synchronisationFirebaseActive = false;

function majStatutFirebaseUI(t, c = '#475569') { const el = document.getElementById('statutFirebase'); if (el) { el.textContent = t; el.style.color = c; } }
function normaliserListeFirebase(v) { if (Array.isArray(v)) return v.filter(Boolean); if (v && typeof v === 'object') return Object.keys(v).sort((a, b) => (isNaN(a) || isNaN(b)) ? String(a).localeCompare(String(b)) : Number(a) - Number(b)).map(k => v[k]).filter(Boolean); return []; }
function trouverObjetDonneesClasse(raw) { if (!raw || typeof raw !== 'object') return null; if (raw.base !== undefined || raw.baseDonnees !== undefined || raw.eleves !== undefined || raw.configQuotidien !== undefined) return raw; for (const k of Object.keys(raw)) { const s = raw[k]; if (s && typeof s === 'object' && (s.base !== undefined || s.baseDonnees !== undefined || s.eleves !== undefined)) return s; } return raw; }

function appliquerDonneesRecuesFirebase(raw) {
    const s = trouverObjetDonneesClasse(raw);
    if (!s || typeof s !== 'object') return false;
    let ch = false;
    const rb = s.base !== undefined ? s.base : s.baseDonnees;
    if (rb !== undefined) { baseDonnees = normaliserListeFirebase(rb); sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees); ch = true; }
    if (s.eleves !== undefined) { eleves = normaliserListeFirebase(s.eleves); eleves.forEach(assurerStructureEleve); sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves); ch = true; }
    const ra = s.archivesEleves !== undefined ? s.archivesEleves : s.archives;
    if (ra !== undefined) { archivesEleves = normaliserListeFirebase(ra); sauvegarderJSONLocal(STORAGE_KEYS.ARCHIVES, archivesEleves); ch = true; }
    if (s.programmations && typeof s.programmations === 'object') { programmations = s.programmations; sauvegarderJSONLocal(STORAGE_KEYS.PROG, programmations); ch = true; }
    if (s.progPeriodesData && typeof s.progPeriodesData === 'object') { progPeriodesData = s.progPeriodesData; assurerStructureProgPeriodes(); sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData); ch = true; }
    if (s.configQuotidien && typeof s.configQuotidien === 'object') { configQuotidien = s.configQuotidien; assurerStructureConfigQuotidien(); sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien); ch = true; }
    if (s.printConfig && typeof s.printConfig === 'object') { configImpression = { ...configImpression, ...s.printConfig }; sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression); ch = true; }
    const ri = s.images || s.imagesParType;
    if (ri && typeof ri === 'object') { imagesParType = { ...imagesParType, ...ri }; sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType); ch = true; }
    if (typeof s.theme === 'string' && s.theme) { appliquerThemeVisuel(s.theme); ch = true; }
    if (ch) postEditGlobal();
    return ch;
}

function initialiserFirebaseClasse() {
    try {
        if (!window.firebase) return majStatutFirebaseUI('⚠️ SDK Firebase absent', '#c0392b');
        if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG_CLASSE);
        firebaseDbRef = firebase.database().ref('classe_data');
        synchronisationFirebaseActive = true;
        chargerDepuisFirebase();
    } catch { majStatutFirebaseUI('⚠️ Erreur Firebase', '#c0392b'); }
}

function pousserBranchesFirebase(br = {}) {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    if (br.base !== undefined && (!Array.isArray(br.base) || !br.base.length)) return majStatutFirebaseUI('⚠️ Envoi annulé (base vide)', '#d35400');
    firebaseDbRef.update({ updatedAt: new Date().toISOString(), ...br })
        .then(() => majStatutFirebaseUI('☁️ Synchronisé (' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ')', '#1e8449'))
        .catch(() => majStatutFirebaseUI('⚠️ Échec Firebase', '#c0392b'));
}

function pousserVersFirebaseMaintenant() {
    if (!Array.isArray(baseDonnees) || !baseDonnees.length) return majStatutFirebaseUI('⚠️ Envoi annulé (base vide)', '#d35400');
    const m = {};
    eleves.forEach((e, i) => { m[e.id || ('el_' + i)] = e; });
    pousserBranchesFirebase({ base: baseDonnees, eleves: m, archives: archivesEleves, programmations, progPeriodesData, configQuotidien, printConfig: configImpression, images: imagesParType });
}

function chargerDepuisFirebase() {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    firebaseDbRef.once('value').then(snap => {
        const d = snap.val();
        if (!d) return majStatutFirebaseUI('☁️ classe_data vide', '#2980b9');
        if (appliquerDonneesRecuesFirebase(d)) majStatutFirebaseUI('☁️ Restauré : ' + baseDonnees.length + ' act., ' + eleves.length + ' élèves', '#1e8449');
    }).catch(e => majStatutFirebaseUI('⚠️ Lecture refusée : ' + (e?.code || 'réseau'), '#c0392b'));
}

function majSelectsEtDatalists() {
    const mats = getMatieresReellesBase();
    const seqs = [...new Set(baseDonnees.flatMap(a => (a.sequence || '').split('|').map(s => s.trim())).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const types = Object.keys(imagesParType || TYPES_DEFAUT);
    const st = document.getElementById('selectTypeRessource');
    if (st) st.innerHTML = types.map(t => '<option value="' + escHTML(t) + '">' + (imagesParType[t] || '') + ' ' + escHTML(t) + '</option>').join('');
    ['selectFiltreMatiereBase', 'selectMatiereProg'].forEach(id => {
        const s = document.getElementById(id);
        if (!s) return;
        const v = s.value || 'Toutes';
        s.innerHTML = '<option value="Toutes">Toutes matières</option>' + mats.map(m => '<option value="' + escHTML(m) + '">' + escHTML(m) + '</option>').join('');
        s.value = v;
    });
    const ss = document.getElementById('selectFiltreSequenceBase');
    if (ss) ss.innerHTML = '<option value="Toutes">Toutes séquences</option>' + seqs.map(q => '<option value="' + escHTML(q) + '">' + escHTML(q) + '</option>').join('');
    const sft = document.getElementById('selectFiltreTypeBase');
    if (sft) sft.innerHTML = '<option value="Tous">Tous supports</option>' + types.map(t => '<option value="' + escHTML(t) + '">' + escHTML(t) + '</option>').join('');
    const bn = document.getElementById('barreFiltresNiveauxBase');
    if (bn) bn.innerHTML = ['Tous', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(n => '<button type="button" class="filter-btn ' + (filtreNiveauBase === n ? 'active' : '') + '" onclick="filtreNiveauBase=\'' + n + '\';afficherBase();">' + n + '</button>').join('');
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
    } catch (e) {
        console.error(e);
    }
}

document.addEventListener('DOMContentLoaded', () => {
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
