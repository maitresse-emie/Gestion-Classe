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
    MOTIF: 'cu_motifFond_v3',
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

const THEMES_SAISONNIERS = [
    { id: 'classique', label: '🎨 Classique', desc: 'Bleu ardoise & lignes cahier', emojis: ['✏️', '📘', '📐', '🏫'] },
    { id: 'pastel', label: '🌸 Pastels', desc: 'Douceur lavande & doodles', emojis: ['🌸', '☁️', '✨', '🖍️'] },
    { id: 'vibrant', label: '⚡ Vibrant', desc: 'Bleu vif & énergie', emojis: ['⚡', '🎯', '🧩', '🚀'] },
    { id: 'printemps', label: '🌿 Printemps', desc: 'Fleurs & bourgeons', emojis: ['🌿', '🌷', '🐝', '🌼'] },
    { id: 'ete', label: '☀️ Été', desc: 'Soleil & vagues', emojis: ['☀️', '🌊', '🏖️', '🍉'] },
    { id: 'automne', label: '🍂 Automne', desc: 'Feuilles & ambre', emojis: ['🍂', '🍁', '🌰', '🦉'] },
    { id: 'hiver', label: '❄️ Hiver', desc: 'Flocons & givre', emojis: ['❄️', '⛄', '🧤', '💙'] }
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
let sousOngletProgActif = 'periode';
let sousOngletParamsActif = 'eleves';
let sousOngletDashboardActif = 'repartition';
let afficherArchivesDash = false;
let afficherLeconsArchiveesAtelier = false;
let tagsSeqSimpleTemp = [];
let tagsCompSimpleTemp = [];

// ==========================================
// UTILITAIRES GÉNÉRAUX & LOGOS / DRIVE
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

function normaliserPeriodeToken(tok) {
    const t = String(tok || '').trim().toUpperCase();
    if (t === 'PERIODE 1' || t === 'P01') return 'P1';
    if (t === 'PERIODE 2' || t === 'P02') return 'P2';
    if (t === 'PERIODE 3' || t === 'P03') return 'P3';
    if (t === 'PERIODE 4' || t === 'P04') return 'P4';
    if (t === 'PERIODE 5' || t === 'P05') return 'P5';
    return t;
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
        setTimeout(() => {
            if (div.parentNode) {
                div.parentNode.removeChild(div);
            }
        }, 260);
    }, 3200);
}

function fermerModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
        modal.style.display = 'none';
    }
}

function chargerJSONLocal(cle, defaut) {
    try {
        const raw = localStorage.getItem(cle);
        if (!raw) return defaut;
        return JSON.parse(raw) ?? defaut;
    } catch (e) {
        return defaut;
    }
}

function sauvegarderJSONLocal(cle, valeur) {
    try {
        localStorage.setItem(cle, JSON.stringify(valeur));
    } catch (e) {
        showToast('⚠️ Stockage navigateur saturé.', 'error');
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

function extraireValeurLogo(val) {
    if (!val) return '';
    if (typeof val === 'string') return val.trim();
    if (typeof val === 'object') {
        const candidat = val.dataUrl || val.url || val.src || val.image || val.emoji || val.icone || val.icon || val.label || val.value || '';
        return typeof candidat === 'string' ? candidat.trim() : '';
    }
    return String(val).trim();
}

function convertirLienDriveEnImageDirecte(valeur) {
    const brut = extraireValeurLogo(valeur);
    if (!brut) return '';

    const matchFile = brut.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    const matchId = brut.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    const matchLh3 = brut.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
    const driveId = (matchFile && matchFile[1]) || (matchId && matchId[1]) || (matchLh3 && matchLh3[1]) || '';

    if (driveId) {
        return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(driveId) + '&sz=w256';
    }
    return brut;
}

function estSourceImage(val) {
    const s = convertirLienDriveEnImageDirecte(val);
    return /^data:image\//i.test(s) || /^https?:\/\//i.test(s) || /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(s);
}

function getTypesSupportsTries() {
    const source = (imagesParType && Object.keys(imagesParType).length) ? imagesParType : TYPES_DEFAUT;
    return Object.keys(source).sort((a, b) => {
        const cleanA = String(a || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
        const cleanB = String(b || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
        return cleanA.localeCompare(cleanB, 'fr', { sensitivity: 'base' });
    });
}

function construireOptionsTypesSupportsHTML(valeurSelectionnee = '') {
    const types = getTypesSupportsTries();
    return types.map(t => {
        const brut = imagesParType?.[t] ?? TYPES_DEFAUT[t] ?? '';
        const logo = convertirLienDriveEnImageDirecte(brut);
        const prefixe = (logo && !estSourceImage(logo)) ? (logo + ' ') : '';
        const sel = t === valeurSelectionnee ? ' selected' : '';
        return '<option value="' + escHTML(t) + '"' + sel + '>' + escHTML(prefixe + t) + '</option>';
    }).join('');
}

function rendreLogoTypeSupport(typeRes, taillePx = 16) {
    const key = String(typeRes || '').trim();
    const brut = imagesParType?.[key] ?? TYPES_DEFAUT[key] ?? '';
    const val = convertirLienDriveEnImageDirecte(brut);
    if (!val) return '';
    if (estSourceImage(val)) {
        return '<img src="' + escHTML(val) + '" alt="' + escHTML(key) + '" style="width:' + taillePx + 'px; height:' + taillePx + 'px; object-fit:contain; vertical-align:middle; margin-right:4px;" />';
    }
    return '<span style="margin-right:4px;">' + escHTML(val) + '</span>';
}

// ==========================================
// STRUCTURES PAR DÉFAUT & SAUVEGARDE HORODATÉE
// ==========================================
function normaliserSlotEDTJourNiveau(slot) {
    return {
        id: slot?.id || ('slot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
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
        periodes[p] = {
            nom: p,
            semaines: Array.from({ length: 7 }, (_, s) => ({ numero: s + 1, dateDebut: '' })),
            ordre: idx + 1
        };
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
    JOURS_SEMAINE_PROF.forEach(j => {
        edt[j] = {};
        GROUPES_CLASSE.forEach(g => {
            edt[j][g] = [
                normaliserSlotEDTJourNiveau({ id: g + '_' + j + '_0', debut: '08h40', fin: '09h00', phase: 'lecon', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: g + '_' + j + '_1', debut: '09h00', fin: '09h20', phase: 'rituel', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: g + '_' + j + '_2', debut: '09h20', fin: '09h50', phase: 'autonomie', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: g + '_' + j + '_3', debut: '10h40', fin: '11h20', phase: 'plan', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: g + '_' + j + '_4', debut: '13h45', fin: '14h05', phase: 'reactivation', matieres: [] })
            ];
        });
    });
    return edt;
}

function creerConfigQuotidienDefaut() {
    const quotasParGroupe = {};
    GROUPES_CLASSE.forEach(g => {
        quotasParGroupe[g] = { planNiv1: 2, planNiv2: 3, planNiv3: 4 };
    });
    return {
        updatedAt: new Date().toISOString(),
        jourActif: 'Lundi',
        groupeActif: 'CM1-CM2',
        plans: {},
        quotasParGroupe,
        creneauxVerrouilles: {},
        exercicesDejaPlaces: {},
        repetitionsPlan: {},
        repartitionLeconsPeriode: {},
        divisionsLeconsPeriode: {},
        exclusionsInfinis: {},
        exceptionsInfinis: {},
        leconsArchiveesAnnee: [],
        activitesManuellesVerrouillees: {},
        preparationChecklist: {},
        etiquettesAteliers: {},
        revisionsCfg: {
            maxRepropositionsAutonomie: 4,
            evalMinSemaines: 1,
            evalMaxSemaines: 2
        },
        limitesPlanApresRecre: {
            mode: 'periode',
            parPeriode: { P1: 3, P2: 3, P3: 3, P4: 3, P5: 3 },
            parSemaine: {}
        },
        limitesAutonomie: {
            mode: 'periode',
            parPeriode: { P1: 2, P2: 2, P3: 2, P4: 2, P5: 2 },
            parSemaine: {}
        },
        etatsLecons: {},
        leconsValidees: {},
        datesValidationLecons: {},
        banqueRituels: [
            { id: 'brit_1', label: 'Dictée du jour', groupes: ['CE1', 'CE2', 'CM1-CM2'], jours: ['Lundi', 'Mardi', 'Jeudi', 'Vendredi'] },
            { id: 'brit_2', label: 'Phrase du jour', groupes: ['CP', 'CE1', 'CE2', 'CM1-CM2'], jours: ['Lundi', 'Jeudi'] },
            { id: 'brit_3', label: 'Problème du jour', groupes: ['CP', 'CE1', 'CE2', 'CM1-CM2'], jours: ['Mardi', 'Vendredi'] }
        ],
        edtParJourNiveau: creerEDTJourNiveauDefaut()
    };
}

function assurerStructureRepartitionLecons() {
    if (!configQuotidien || typeof configQuotidien !== 'object') return;
    if (!configQuotidien.repartitionLeconsPeriode || typeof configQuotidien.repartitionLeconsPeriode !== 'object') {
        configQuotidien.repartitionLeconsPeriode = {};
    }
    if (!configQuotidien.divisionsLeconsPeriode || typeof configQuotidien.divisionsLeconsPeriode !== 'object') {
        configQuotidien.divisionsLeconsPeriode = {};
    }
}

function assurerStructureInfinis() {
    if (!configQuotidien || typeof configQuotidien !== 'object') return;
    if (!configQuotidien.exclusionsInfinis || typeof configQuotidien.exclusionsInfinis !== 'object') {
        configQuotidien.exclusionsInfinis = {};
    }
}

function assurerStructureExceptionsEtArchives() {
    if (!configQuotidien || typeof configQuotidien !== 'object') return;
    if (!configQuotidien.exceptionsInfinis || typeof configQuotidien.exceptionsInfinis !== 'object') {
        configQuotidien.exceptionsInfinis = {};
    }
    if (!Array.isArray(configQuotidien.leconsArchiveesAnnee)) {
        configQuotidien.leconsArchiveesAnnee = [];
    }
}

function assurerStructurePreparationEtManuels() {
    if (!configQuotidien || typeof configQuotidien !== 'object') return;
    if (!configQuotidien.activitesManuellesVerrouillees || typeof configQuotidien.activitesManuellesVerrouillees !== 'object') {
        configQuotidien.activitesManuellesVerrouillees = {};
    }
    if (!configQuotidien.preparationChecklist || typeof configQuotidien.preparationChecklist !== 'object') {
        configQuotidien.preparationChecklist = {};
    }
    if (!configQuotidien.etiquettesAteliers || typeof configQuotidien.etiquettesAteliers !== 'object') {
        configQuotidien.etiquettesAteliers = {};
    }
}

function assurerStructureConfigEtPeriodes() {
    if (!progPeriodesData || typeof progPeriodesData !== 'object') {
        progPeriodesData = creerProgPeriodesDefaut();
    }
    if (!progPeriodesData.periodes) {
        progPeriodesData.periodes = creerProgPeriodesDefaut().periodes;
    }
    if (!Array.isArray(progPeriodesData.datesBloquees)) {
        progPeriodesData.datesBloquees = [];
    }
    if (!progPeriodesData.evenementsPeriodes) {
        progPeriodesData.evenementsPeriodes = { P1: [], P2: [], P3: [], P4: [], P5: [] };
    }
    PERIODES_LISTE.forEach(p => {
        if (!progPeriodesData.periodes[p]) {
            progPeriodesData.periodes[p] = { nom: p, semaines: [{ numero: 1, dateDebut: '' }] };
        }
        if (!Array.isArray(progPeriodesData.evenementsPeriodes[p])) {
            progPeriodesData.evenementsPeriodes[p] = [];
        }
    });

    const def = creerConfigQuotidienDefaut();
    if (!configQuotidien || typeof configQuotidien !== 'object') configQuotidien = def;
    if (!configQuotidien.jourActif) configQuotidien.jourActif = 'Lundi';
    if (!configQuotidien.groupeActif) configQuotidien.groupeActif = 'CM1-CM2';
    if (!configQuotidien.plans) configQuotidien.plans = {};
    if (!configQuotidien.quotasParGroupe) configQuotidien.quotasParGroupe = def.quotasParGroupe;
    if (!configQuotidien.creneauxVerrouilles) configQuotidien.creneauxVerrouilles = {};
    if (!configQuotidien.exercicesDejaPlaces) configQuotidien.exercicesDejaPlaces = {};
    if (!configQuotidien.repetitionsPlan) configQuotidien.repetitionsPlan = {};
    if (!configQuotidien.etatsLecons) configQuotidien.etatsLecons = {};
    if (!configQuotidien.leconsValidees) configQuotidien.leconsValidees = {};
    if (!configQuotidien.datesValidationLecons) configQuotidien.datesValidationLecons = {};
    if (!configQuotidien.limitesPlanApresRecre) configQuotidien.limitesPlanApresRecre = def.limitesPlanApresRecre;
    if (!configQuotidien.limitesAutonomie) configQuotidien.limitesAutonomie = def.limitesAutonomie;
    if (!Array.isArray(configQuotidien.banqueRituels)) configQuotidien.banqueRituels = def.banqueRituels;
    if (!configQuotidien.edtParJourNiveau) configQuotidien.edtParJourNiveau = creerEDTJourNiveauDefaut();

    const edtDef = creerEDTJourNiveauDefaut();
    JOURS_SEMAINE_PROF.forEach(j => {
        if (!configQuotidien.edtParJourNiveau[j]) {
            configQuotidien.edtParJourNiveau[j] = {};
        }
        GROUPES_CLASSE.forEach(g => {
            if (Array.isArray(configQuotidien.edtParJourNiveau[j][g])) {
                configQuotidien.edtParJourNiveau[j][g] = configQuotidien.edtParJourNiveau[j][g].map(normaliserSlotEDTJourNiveau);
            } else {
                configQuotidien.edtParJourNiveau[j][g] = edtDef[j][g];
            }
        });
    });

    assurerStructureRepartitionLecons();
    assurerStructureInfinis();
    assurerStructureExceptionsEtArchives();
    assurerStructurePreparationEtManuels();
}

function sauvegarderBase() {
    sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ base: baseDonnees });
    }
}

function sauvegarderEleves() {
    sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
    const map = {};
    eleves.forEach((e, i) => {
        map[e.id || ('el_' + i)] = e;
    });
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ eleves: map });
    }
}

function sauvegarderArchives() {
    sauvegarderJSONLocal(STORAGE_KEYS.ARCHIVES, archivesEleves);
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ archives: archivesEleves });
    }
}

function sauvegarderProgrammations() {
    sauvegarderJSONLocal(STORAGE_KEYS.PROG, programmations);
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ programmations });
    }
}

function sauvegarderProgPeriodes() {
    sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData);
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ progPeriodesData });
    }
}

function sauvegarderConfigQuotidien() {
    if (configQuotidien && typeof configQuotidien === 'object') {
        configQuotidien.updatedAt = new Date().toISOString();
    }
    sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien);
    if (typeof pousserBranchesFirebase === 'function') {
        clearTimeout(window.__timerFirebaseEdt);
        window.__timerFirebaseEdt = setTimeout(() => {
            pousserBranchesFirebase({ configQuotidien });
        }, 400);
    }
}

function sauvegarderConfigImpression() {
    const inp = document.getElementById('printInputTaillePolice');
    if (inp) {
        configImpression.taillePolice = parseFloat(inp.value) || 11;
    }
    sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression);
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ printConfig: configImpression });
    }
    rafraichirFicheImpression();
}

// ==========================================
// ÉLÈVES, PARCOURS, ABSENCES & ARCHIVAGE
// ==========================================
function assurerStructureEleve(e) {
    if (!e || typeof e !== 'object') return;
    e.id = e.id || ('el_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5));
    e.nom = e.nom || 'Élève';
    e.niveau = e.niveau || 'CP';
    if (![1, 2, 3].includes(parseInt(e.parcoursNiveau, 10))) {
        e.parcoursNiveau = 2;
    }
    e.absencesRecurrentes = Array.isArray(e.absencesRecurrentes) ? e.absencesRecurrentes : [];
    e.absencesPonctuelles = Array.isArray(e.absencesPonctuelles) ? e.absencesPonctuelles : [];
}

function getNiveauParcoursEleve(e) {
    const n = parseInt(e?.parcoursNiveau, 10);
    return [1, 2, 3].includes(n) ? n : 2;
}

function getLabelParcoursNiveau(n) {
    if (n === 1) return '🟢 Niv. 1';
    if (n === 3) return '🟠 Niv. 3';
    return '🟡 Niv. 2';
}

function getGroupeClassePourNiveau(n) {
    if (n === 'CM1' || n === 'CM2') return 'CM1-CM2';
    return GROUPES_CLASSE.includes(n) ? n : 'CP';
}

function getElevesTries(inclureArchives = false) {
    const ordre = { CP: 1, CE1: 2, CE2: 3, CM1: 4, CM2: 5 };
    const liste = inclureArchives ? [...eleves, ...archivesEleves] : [...eleves];
    return liste.sort((a, b) => (ordre[a.niveau] || 99) - (ordre[b.niveau] || 99) || (a.nom || '').localeCompare(b.nom || '', 'fr'));
}

function getDateISODuCreneau(per, semIdx, jour) {
    const s = progPeriodesData?.periodes?.[per || 'P1']?.semaines?.[parseInt(semIdx, 10) || 0];
    if (!s?.dateDebut) return '';
    const d = new Date(s.dateDebut + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    const dec = { Lundi: 0, Mardi: 1, Mercredi: 2, Jeudi: 3, Vendredi: 4 };
    d.setDate(d.getDate() + (dec[jour] || 0));
    return d.toISOString().slice(0, 10);
}

function estDateBloquee(dateISO) {
    if (!dateISO) return null;
    return (progPeriodesData?.datesBloquees || []).find(b => b.dateISO === dateISO) || null;
}

function estEleveAbsentCeJour(el, dateISO, jour, moment = 'matin') {
    if (!el) return false;
    assurerStructureEleve(el);
    if (dateISO && el.absencesPonctuelles.includes(dateISO)) return true;
    if (jour) {
        if (el.absencesRecurrentes.includes(jour)) return true;
        if (moment && el.absencesRecurrentes.includes(jour + '_' + moment)) return true;
    }
    return false;
}

function creerEleve() {
    const inp = document.getElementById('nouvelEleveNom');
    const niv = document.getElementById('nouvelEleveNiveau')?.value || 'CP';
    const nom = (inp?.value || '').trim();
    if (!nom) return showToast('Saisissez un prénom.', 'error');
    const el = {
        id: 'el_' + Date.now() + '_' + Math.random().toString(36).slice(2, 4),
        nom,
        niveau: niv,
        parcoursNiveau: 2,
        absencesRecurrentes: [],
        absencesPonctuelles: []
    };
    eleves.push(el);
    idEleveCourant = el.id;
    if (inp) inp.value = '';
    sauvegarderEleves();
    majListeEleves();
    afficherListeElevesParams();
    showToast('👤 Élève ajouté : ' + nom, 'success');
}

function supprimerEleve() {
    const idx = eleves.findIndex(e => e.id === idEleveCourant);
    if (idx === -1) return;
    if (!confirm('Supprimer définitivement ' + eleves[idx].nom + ' ?')) return;
    eleves.splice(idx, 1);
    idEleveCourant = eleves[0]?.id || '';
    sauvegarderEleves();
    majListeEleves();
    afficherListeElevesParams();
    showToast('🗑️ Élève supprimé.', 'info');
}

function archiverEleve(idEl) {
    const idx = eleves.findIndex(e => e.id === idEl);
    if (idx === -1) return;
    const el = { ...eleves[idx], archiveDate: new Date().toISOString().slice(0, 10) };
    archivesEleves.push(el);
    eleves.splice(idx, 1);
    if (idEleveCourant === idEl) idEleveCourant = eleves[0]?.id || '';
    sauvegarderEleves();
    sauvegarderArchives();
    majListeEleves();
    afficherListeElevesParams();
    rafraichirDashboard();
    showToast('🎒 ' + el.nom + ' archivé.', 'info');
}

function restaurerEleveArchive(idEl) {
    const idx = archivesEleves.findIndex(e => e.id === idEl);
    if (idx === -1) return;
    const el = { ...archivesEleves[idx] };
    delete el.archiveDate;
    eleves.push(el);
    archivesEleves.splice(idx, 1);
    sauvegarderEleves();
    sauvegarderArchives();
    majListeEleves();
    afficherListeElevesParams();
    rafraichirDashboard();
    showToast('♻️ ' + el.nom + ' restauré.', 'success');
}

function majListeEleves() {
    const liste = getElevesTries(false);
    const sel = document.getElementById('selectEleveProfile');
    if (sel) {
        sel.innerHTML = '<option value="">-- Sélectionner un élève --</option>' +
            liste.map(e =>
                '<option value="' + e.id + '" ' + (e.id === idEleveCourant ? 'selected' : '') + '>' +
                    escHTML(e.nom) + ' (' + e.niveau + ' • ' + getLabelParcoursNiveau(getNiveauParcoursEleve(e)) + ')' +
                '</option>'
            ).join('');
    }
    const actif = Boolean(idEleveCourant && liste.some(e => e.id === idEleveCourant));
    const bE = document.getElementById('btnEditEleve');
    const bS = document.getElementById('btnSupprEleve');
    if (bE) bE.style.display = actif ? 'inline-block' : 'none';
    if (bS) bS.style.display = actif ? 'inline-block' : 'none';

    const selImp = document.getElementById('selectEleveImpression');
    if (selImp) {
        const valPrec = selImp.value || 'TOUS_ELEVES';
        selImp.innerHTML =
            '<option value="TOUS_ELEVES">📚 TOUS les élèves présents</option>' +
            GROUPES_CLASSE.map(g => '<option value="GROUPE_' + g + '">👥 Groupe ' + g + '</option>').join('') +
            liste.map(e => '<option value="' + e.id + '">👤 ' + escHTML(e.nom) + ' (' + e.niveau + ')</option>').join('');
        selImp.value = valPrec;
    }

    const selBilan = document.getElementById('selectEleveBilan');
    if (selBilan) {
        const valB = selBilan.value || idEleveCourant || (liste[0]?.id || '');
        selBilan.innerHTML = liste.map(e =>
            '<option value="' + e.id + '" ' + (e.id === valB ? 'selected' : '') + '>' + escHTML(e.nom) + ' (' + e.niveau + ')</option>'
        ).join('');
    }
}

function afficherListeElevesParams() {
    const z = document.getElementById('listeElevesParams');
    if (!z) return;
    const liste = getElevesTries(false);
    if (!liste.length) {
        z.innerHTML = '<div class="empty-state">Aucun élève actif. Ajoutez un élève ci-dessus.</div>';
        return;
    }
    z.innerHTML =
        '<table class="table-classique">' +
            '<thead><tr><th>Élève</th><th>Classe</th><th>Parcours</th><th>Absences récurrentes</th><th>Actions</th></tr></thead>' +
            '<tbody>' +
                liste.map(e =>
                    '<tr>' +
                        '<td><strong>' + escHTML(e.nom) + '</strong></td>' +
                        '<td>' + escHTML(e.niveau) + '</td>' +
                        '<td>' + getLabelParcoursNiveau(getNiveauParcoursEleve(e)) + '</td>' +
                        '<td><small>' + ((e.absencesRecurrentes || []).join(', ') || '—') + '</small></td>' +
                        '<td style="white-space:nowrap;">' +
                            '<button type="button" class="filter-btn" onclick="idEleveCourant=\'' + e.id + '\'; ouvrirModalEditionEleve();">✏️ Modifier</button> ' +
                            '<button type="button" class="filter-btn" onclick="archiverEleve(\'' + e.id + '\')">🎒 Archiver</button>' +
                        '</td>' +
                    '</tr>'
                ).join('') +
            '</tbody>' +
        '</table>';
}

function ouvrirModalEditionEleve() {
    const el = eleves.find(e => e.id === idEleveCourant);
    if (!el) return;
    assurerStructureEleve(el);

    let m = document.getElementById('modalEl');
    if (!m) {
        m = document.createElement('div');
        m.id = 'modalEl';
        m.className = 'modal-overlay no-print';
        document.body.appendChild(m);
    }
    const n = getNiveauParcoursEleve(el);
    const joursAbs = [
        { c: 'Lundi', l: 'Lundi' }, { c: 'Lundi_aprem', l: 'Lundi AM' },
        { c: 'Mardi', l: 'Mardi' }, { c: 'Mardi_aprem', l: 'Mardi AM' },
        { c: 'Jeudi', l: 'Jeudi' }, { c: 'Jeudi_aprem', l: 'Jeudi AM' },
        { c: 'Vendredi', l: 'Vendredi' }, { c: 'Vendredi_aprem', l: 'Vendredi AM' }
    ];

    m.innerHTML =
        '<div class="modal-card" style="max-width:560px;">' +
            '<h3 style="margin-top:0;">👤 Modifier : ' + escHTML(el.nom) + '</h3>' +
            '<div class="form-grid">' +
                '<label>Prénom <input id="edN" value="' + escHTML(el.nom) + '" /></label>' +
                '<label>Classe <select id="edC">' +
                    ['CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(c => '<option ' + (el.niveau === c ? 'selected' : '') + '>' + c + '</option>').join('') +
                '</select></label>' +
            '</div>' +
            '<div style="margin:12px 0;">' +
                [1, 2, 3].map(x =>
                    '<label style="margin-right:12px;"><input type="radio" name="edP" value="' + x + '" ' + (n === x ? 'checked' : '') + '> ' + getLabelParcoursNiveau(x) + '</label>'
                ).join('') +
            '</div>' +
            '<div style="display:grid; grid-template-columns:repeat(4,1fr); gap:6px; font-size:12px; margin-bottom:12px;">' +
                joursAbs.map(j =>
                    '<label><input type="checkbox" class="cb-abs-rec" value="' + j.c + '" ' + (el.absencesRecurrentes.includes(j.c) ? 'checked' : '') + '> ' + j.l + '</label>'
                ).join('') +
            '</div>' +
            '<button type="button" class="btn-valid" onclick="sauvegarderEditionEleve(\'' + el.id + '\')">💾 Enregistrer</button> ' +
            '<button type="button" class="filter-btn" onclick="fermerModal(\'modalEl\')">Fermer</button>' +
        '</div>';
    m.style.display = 'flex';
}

function sauvegarderEditionEleve(id) {
    const el = eleves.find(e => e.id === id);
    if (!el) return;
    el.nom = (document.getElementById('edN')?.value || '').trim() || el.nom;
    el.niveau = document.getElementById('edC')?.value || el.niveau;
    el.parcoursNiveau = parseInt(document.querySelector('input[name="edP"]:checked')?.value, 10) || 2;
    el.absencesRecurrentes = Array.from(document.querySelectorAll('.cb-abs-rec:checked')).map(c => c.value);
    sauvegarderEleves();
    fermerModal('modalEl');
    majListeEleves();
    afficherListeElevesParams();
    rafraichirFicheImpression();
}

function ouvrirModalFinAnneePassage() {
    if (!confirm('Archiver les CM2 et passer les autres élèves au niveau supérieur ?')) return;
    const suiv = { CP: 'CE1', CE1: 'CE2', CE2: 'CM1', CM1: 'CM2', CM2: 'ARCHIVE' };
    const actifs = [];
    eleves.forEach(e => {
        const cible = suiv[e.niveau] || e.niveau;
        if (cible === 'ARCHIVE') {
            archivesEleves.push({ ...e, archiveDate: new Date().toISOString().slice(0, 10) });
        } else {
            actifs.push({ ...e, niveau: cible, absencesPonctuelles: [] });
        }
    });
    eleves = actifs;
    sauvegarderEleves();
    sauvegarderArchives();
    majListeEleves();
    afficherListeElevesParams();
    rafraichirDashboard();
    showToast('🎓 Passage d’année effectué !', 'success');
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 2/4)
// ==========================================

function getSemainesPeriode(per) {
    assurerStructureConfigEtPeriodes();
    const sems = progPeriodesData?.periodes?.[per || 'P1']?.semaines;
    return Array.isArray(sems) && sems.length ? sems : [{ numero: 1, dateDebut: '' }];
}

function selectionnerSemaineDashboard(semIdx) {
    assurerStructureConfigEtPeriodes();
    const per = progPeriodesData.periodeActiveDash || 'P1';
    const sems = getSemainesPeriode(per);
    progPeriodesData.semaineIndexDash = Math.max(0, Math.min(sems.length - 1, parseInt(semIdx, 10) || 0));
    sauvegarderProgPeriodes();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function definirNbSemainesPeriode(per, nb) {
    assurerStructureConfigEtPeriodes();
    const pKey = PERIODES_LISTE.includes(per) ? per : 'P1';
    const total = Math.max(1, Math.min(12, parseInt(nb, 10) || 7));
    const existantes = getSemainesPeriode(pKey);
    progPeriodesData.periodes[pKey].semaines = Array.from({ length: total }, (_, i) =>
        existantes[i] || { numero: i + 1, dateDebut: '' }
    );
    if ((parseInt(progPeriodesData.semaineIndexDash, 10) || 0) >= total) {
        progPeriodesData.semaineIndexDash = total - 1;
    }
    sauvegarderProgPeriodes();
    afficherInterfacePlansQuotidiens();
}

function majDateDebutSemaine(per, semIdx, dateISO) {
    const sems = getSemainesPeriode(per);
    if (!sems[semIdx]) return;
    sems[semIdx].dateDebut = dateISO || '';
    sauvegarderProgPeriodes();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function compterRemplissageSemaine(per, semIdx, groupe) {
    const evts = progPeriodesData?.evenementsPeriodes?.[per] || [];
    let joursActifs = 0;
    let joursComplets = 0;
    JOURS_SEMAINE_PROF.forEach(j => {
        const d = getDateISODuCreneau(per, semIdx, j);
        if (estDateBloquee(d) || evts.some(e => d && e.dateISO === d)) return;
        joursActifs++;
        const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, j);
        const lim = getLimitePlanApresRecre(per, semIdx, groupe, 2);
        if ((pj.lecon1Ids || []).length > 0 && (pj.planIds || []).length >= lim) {
            joursComplets++;
        }
    });
    return { joursActifs, joursComplets };
}

function estLeconProf(a) {
    if (!a) return false;
    return Boolean(a.estLecon || ['leçon', 'lecon'].includes((a.typeRes || '').trim().toLowerCase()));
}

function estEvaluationAct(a) {
    if (!a) return false;
    return normaliserTexteMatiere(a.typeRes || '').includes('evalu');
}

function estSupportAutonomie(a) {
    if (!a || estLeconProf(a) || estEvaluationAct(a)) return false;
    const t = normaliserTexteMatiere(a.typeRes || '');
    return t.includes('jeu') || t.includes('anton') || t.includes('atelier');
}

function estActiviteInfinie(a) {
    return Boolean(a && a.estInfini);
}

function normaliserRegleInfini(act) {
    const r = act?.regleInfini || {};
    return {
        groupe: r.groupe || 'CP',
        jours: Array.isArray(r.jours) && r.jours.length ? r.jours : [...JOURS_SEMAINE_PROF],
        debut: r.debut || '08h40',
        fin: r.fin || '09h00',
        premierCreneauLeconUniquement: r.premierCreneauLeconUniquement !== false,
        touteAnnee: r.touteAnnee !== false
    };
}

function actCompatibleAvecGroupeClasse(a, g) {
    if (!a) return false;
    const n = (a.niveau || '').toUpperCase();
    if (!n || n === 'TOUS') return true;
    return g === 'CM1-CM2' ? (n.includes('CM1') || n.includes('CM2')) : n.includes(g.toUpperCase());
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

function activiteAppartientASequence(a, s) {
    if (!a || !s) return false;
    const c = s.trim().toLowerCase();
    const x = (a.sequence || '').trim().toLowerCase();
    return Boolean(x && (x.split('|').map(t => t.trim()).includes(c) || x === c));
}

function getInfosActivitePourEleve(a, el) {
    const n = getNiveauParcoursEleve(el);
    const ref = n === 1 ? (a.refNiv1 || a.refNiv2 || '') : (n === 3 ? (a.refNiv3 || a.refNiv2 || '') : (a.refNiv2 || ''));
    const st = n === 1
        ? 'background:#e6f4ea; color:#1e6f50; border:1px solid #81c784;'
        : (n === 3 ? 'background:#fdebd0; color:#9c640c; border:1px solid #f39c12;' : 'background:#fef9e7; color:#7d6608; border:1px solid #f1c40f;');
    return {
        badgeLivre: ref ? '<span style="' + st + ' padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold;">' + escHTML(ref) + '</span>' : ''
    };
}

function getLimitePlanApresRecre(per, semIdx, g, niv = 2) {
    const cfg = configQuotidien?.limitesPlanApresRecre;
    if (cfg?.mode === 'semaine') {
        const v = cfg.parSemaine?.[(per || 'P1') + '||' + (parseInt(semIdx, 10) || 0)];
        if (v !== undefined) return Math.max(1, parseInt(v, 10) || 3);
    }
    const vp = cfg?.parPeriode?.[per || 'P1'];
    if (vp !== undefined) return Math.max(1, parseInt(vp, 10) || 3);
    return niv === 1 ? 2 : (niv === 3 ? 4 : 3);
}

function getLimiteAutonomie(per, semIdx, g) {
    const cfg = configQuotidien?.limitesAutonomie;
    if (cfg?.mode === 'semaine') {
        const v = cfg.parSemaine?.[(per || 'P1') + '||' + (parseInt(semIdx, 10) || 0)];
        if (v !== undefined) return Math.max(1, parseInt(v, 10) || 2);
    }
    const vp = cfg?.parPeriode?.[per || 'P1'];
    if (vp !== undefined) return Math.max(1, parseInt(vp, 10) || 2);
    return 2;
}

// ==========================================
// QUOTAS RAPIDES & AJOUT MANUEL VERROUILLÉ
// ==========================================
function modifierQuotaPlanRapide(per, semIdx, groupe, deltaOuValeurAbsolue, estAbsolu) {
    assurerStructureConfigEtPeriodes();
    const cfg = configQuotidien.limitesPlanApresRecre;
    const courant = getLimitePlanApresRecre(per, semIdx, groupe, 2);
    const nouvelleLimite = estAbsolu
        ? Math.max(1, Math.min(10, parseInt(deltaOuValeurAbsolue, 10) || 3))
        : Math.max(1, Math.min(10, courant + (parseInt(deltaOuValeurAbsolue, 10) || 0)));

    if (cfg.mode === 'semaine') {
        cfg.parSemaine = cfg.parSemaine || {};
        cfg.parSemaine[(per || 'P1') + '||' + (parseInt(semIdx, 10) || 0)] = nouvelleLimite;
    } else {
        cfg.parPeriode = cfg.parPeriode || {};
        cfg.parPeriode[per || 'P1'] = nouvelleLimite;
    }

    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
    showToast('✏️ Quota du plan réglé sur ' + nouvelleLimite + ' activité(s).', 'success');
}

function modifierQuotaAutonomieRapide(per, semIdx, groupe, deltaOuValeurAbsolue, estAbsolu) {
    assurerStructureConfigEtPeriodes();
    const cfg = configQuotidien.limitesAutonomie;
    const courant = getLimiteAutonomie(per, semIdx, groupe);
    const nouvelleLimite = estAbsolu
        ? Math.max(1, Math.min(10, parseInt(deltaOuValeurAbsolue, 10) || 2))
        : Math.max(1, Math.min(10, courant + (parseInt(deltaOuValeurAbsolue, 10) || 0)));

    if (cfg.mode === 'semaine') {
        cfg.parSemaine = cfg.parSemaine || {};
        cfg.parSemaine[(per || 'P1') + '||' + (parseInt(semIdx, 10) || 0)] = nouvelleLimite;
    } else {
        cfg.parPeriode = cfg.parPeriode || {};
        cfg.parPeriode[per || 'P1'] = nouvelleLimite;
    }

    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
    showToast('🎲 Quota autonomie réglé sur ' + nouvelleLimite + ' activité(s).', 'success');
}

function togglePanneauAjoutRapide(prefix) {
    const panel = document.getElementById('panneauAjoutRapide_' + prefix);
    if (!panel) return;
    panel.classList.toggle('is-open');
}

function marquerActiviteManuelleVerrouillee(groupe, idAct, verrouillee) {
    assurerStructurePreparationEtManuels();
    const cle = (groupe || 'CM1-CM2') + '||' + idAct;
    if (verrouillee) {
        configQuotidien.activitesManuellesVerrouillees[cle] = true;
    } else {
        delete configQuotidien.activitesManuellesVerrouillees[cle];
    }
}

function estActiviteVerrouilleeManuellement(groupe, idAct) {
    assurerStructurePreparationEtManuels();
    return Boolean(configQuotidien.activitesManuellesVerrouillees[(groupe || 'CM1-CM2') + '||' + idAct]);
}

function autoriserRepropositionActivite(groupe, idAct) {
    marquerActiviteManuelleVerrouillee(groupe, idAct, false);
    delete configQuotidien.exercicesDejaPlaces[(groupe || 'CM1-CM2') + '||' + idAct];
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('🔁 Re-proposition autorisée pour cette activité.', 'info');
}

function getActivitesDisponiblesPourGroupe(groupe, matiereFiltre, sequenceFiltre) {
    return baseDonnees.filter(act => {
        if (!act || estLeconProf(act) || estEvaluationAct(act)) return false;
        if (!actCompatibleAvecGroupeClasse(act, groupe)) return false;
        const matAct = String(act.matiere || '').trim();
        if (matiereFiltre && matiereFiltre !== 'Toutes' && matAct !== matiereFiltre) return false;
        if (sequenceFiltre && sequenceFiltre !== 'Toutes' && !activiteAppartientASequence(act, sequenceFiltre)) return false;
        return true;
    });
}

function mettreAJourSelectsAjoutManuel(per, semIdx, groupe, champ) {
    const prefix = champ === 'autonomie1Ids' ? 'auto' : 'plan';
    const selMat = document.getElementById('manMat_' + prefix);
    const selSeq = document.getElementById('manSeq_' + prefix);
    const selAct = document.getElementById('manAct_' + prefix);
    if (!selMat || !selSeq || !selAct) return;

    const actsGroupe = getActivitesDisponiblesPourGroupe(groupe, 'Toutes', 'Toutes');
    const matieres = [...new Set(actsGroupe.map(a => String(a.matiere || '').trim()).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'fr'));
    const matCourante = selMat.value && matieres.includes(selMat.value) ? selMat.value : (matieres[0] || 'Toutes');

    selMat.innerHTML = '<option value="Toutes">Toutes matières</option>' +
        matieres.map(m => '<option value="' + escHTML(m) + '"' + (m === matCourante ? ' selected' : '') + '>' + escHTML(m) + '</option>').join('');

    const actsMat = getActivitesDisponiblesPourGroupe(groupe, matCourante, 'Toutes');
    const seqSet = new Set();
    actsMat.forEach(a => {
        String(a.sequence || '').split('|').map(s => s.trim()).filter(Boolean).forEach(s => seqSet.add(s));
    });
    const sequences = [...seqSet].sort((a, b) => a.localeCompare(b, 'fr'));
    const seqCourante = selSeq.value && sequences.includes(selSeq.value) ? selSeq.value : 'Toutes';

    selSeq.innerHTML = '<option value="Toutes">Toutes séquences</option>' +
        sequences.map(s => '<option value="' + escHTML(s) + '"' + (s === seqCourante ? ' selected' : '') + '>' + escHTML(s) + '</option>').join('');

    const actsFinales = getActivitesDisponiblesPourGroupe(groupe, matCourante, seqCourante)
        .sort((a, b) => String(a.ressource || '').localeCompare(String(b.ressource || ''), 'fr'));

    selAct.innerHTML = actsFinales.length
        ? actsFinales.map(a => '<option value="' + escHTML(a.id) + '">' + escHTML(a.ressource) + ' (' + escHTML(a.typeRes || 'Activité') + ')</option>').join('')
        : '<option value="">Aucune activité pour ce niveau</option>';
}

function ajouterActiviteManuelleDansPartie(per, semIdx, groupe, jour, champ) {
    assurerStructurePreparationEtManuels();
    const prefix = champ === 'autonomie1Ids' ? 'auto' : 'plan';
    const idAct = document.getElementById('manAct_' + prefix)?.value || '';
    if (!idAct) return showToast('Sélectionnez une activité valide pour ce niveau.', 'error');

    const act = baseDonnees.find(b => b.id === idAct);
    if (!act || !actCompatibleAvecGroupeClasse(act, groupe)) {
        return showToast('Cette activité ne correspond pas au niveau sélectionné.', 'error');
    }

    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    pj[champ] = Array.isArray(pj[champ]) ? pj[champ] : [];
    if (!pj[champ].includes(idAct)) {
        pj[champ].push(idAct);
    }

    marquerActiviteManuelleVerrouillee(groupe, idAct, true);
    configQuotidien.exercicesDejaPlaces[groupe + '||' + idAct] = true;
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('📌 Activité ajoutée (verrouillée contre la re-proposition auto).', 'success');
}

function construireBlocAjoutManuelHTML(per, semIdx, groupe, jour, champ, titre) {
    const prefix = champ === 'autonomie1Ids' ? 'auto' : 'plan';
    return '<div id="panneauAjoutRapide_' + prefix + '" class="panneau-ajout-rapide">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">' +
            '<strong style="font-size:12px;">➕ ' + escHTML(titre) + ' (' + escHTML(groupe) + ')</strong>' +
            '<button type="button" class="filter-btn" style="padding:1px 6px; font-size:11px;" onclick="togglePanneauAjoutRapide(\'' + prefix + '\')">✖</button>' +
        '</div>' +
        '<div style="display:flex; flex-direction:column; gap:6px;">' +
            '<select id="manMat_' + prefix + '" onchange="mettreAJourSelectsAjoutManuel(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + champ + '\')"></select>' +
            '<select id="manSeq_' + prefix + '" onchange="mettreAJourSelectsAjoutManuel(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + champ + '\')"></select>' +
            '<select id="manAct_' + prefix + '"></select>' +
            '<button type="button" class="btn-valid" style="padding:5px 8px; font-size:12px;" onclick="ajouterActiviteManuelleDansPartie(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + jour + '\',\'' + champ + '\')">Valider l’ajout</button>' +
        '</div>' +
    '</div>';
}

// ==========================================
// EXCEPTIONS FIL ROUGE & ARCHIVAGE / DÉCALAGE
// ==========================================
function estSlotInfiniExempte(per, groupe, cleSlot) {
    assurerStructureExceptionsEtArchives();
    return Boolean(configQuotidien.exceptionsInfinis?.[per]?.[groupe]?.[cleSlot]);
}

function marquerSlotInfiniExempte(per, groupe, cleSlot, exempte = true) {
    assurerStructureExceptionsEtArchives();
    configQuotidien.exceptionsInfinis[per] = configQuotidien.exceptionsInfinis[per] || {};
    configQuotidien.exceptionsInfinis[per][groupe] = configQuotidien.exceptionsInfinis[per][groupe] || {};
    if (exempte) {
        configQuotidien.exceptionsInfinis[per][groupe][cleSlot] = true;
    } else {
        delete configQuotidien.exceptionsInfinis[per][groupe][cleSlot];
    }
}

function estLeconArchiveeAnnee(idLecon) {
    assurerStructureExceptionsEtArchives();
    return configQuotidien.leconsArchiveesAnnee.includes(idLecon);
}

function archiverLeconPourAnnee(per, groupe, idLecon) {
    assurerStructureExceptionsEtArchives();
    if (!idLecon) return;
    if (!configQuotidien.leconsArchiveesAnnee.includes(idLecon)) {
        configQuotidien.leconsArchiveesAnnee.push(idLecon);
    }
    const mapRep = configQuotidien?.repartitionLeconsPeriode?.[per]?.[groupe] || {};
    Object.keys(mapRep).forEach(cleSlot => {
        if (decoderTokenLecon(mapRep[cleSlot]).idLecon === idLecon) {
            delete mapRep[cleSlot];
        }
    });
    sauvegarderConfigQuotidien();
    afficherAtelierRepartitionLecons(per, groupe);
    showToast('🗄️ Leçon archivée pour l’année.', 'info');
}

function restaurerLeconArchiveeAnnee(per, groupe, idLecon) {
    assurerStructureExceptionsEtArchives();
    configQuotidien.leconsArchiveesAnnee = (configQuotidien.leconsArchiveesAnnee || []).filter(id => id !== idLecon);
    sauvegarderConfigQuotidien();
    afficherAtelierRepartitionLecons(per, groupe);
    showToast('♻️ Leçon restaurée.', 'success');
}

function decalerLeconPeriodeSuivante(per, groupe, idLecon) {
    const idx = PERIODES_LISTE.indexOf(per);
    if (idx === -1 || idx >= PERIODES_LISTE.length - 1) {
        return showToast('Déjà sur la dernière période (P5).', 'error');
    }
    const perSuiv = PERIODES_LISTE[idx + 1];
    const act = baseDonnees.find(b => b.id === idLecon);
    if (!act) return;

    const mat = String(act.matiere || 'Sans matière').trim();
    const sq = (String(act.sequence || '').split('|').map(s => s.trim()).filter(Boolean))[0] || 'Sans séquence';
    const k = 'SEQ||' + mat + '||' + sq;
    const courantes = getPeriodesSequence(mat, sq, [act]).filter(p => p !== per);
    if (!courantes.includes(perSuiv)) courantes.push(perSuiv);
    courantes.sort((a, b) => PERIODES_LISTE.indexOf(a) - PERIODES_LISTE.indexOf(b));

    programmations[k] = courantes.join('+');
    act.periode = courantes.join('+');

    const mapRep = configQuotidien?.repartitionLeconsPeriode?.[per]?.[groupe] || {};
    Object.keys(mapRep).forEach(cleSlot => {
        if (decoderTokenLecon(mapRep[cleSlot]).idLecon === idLecon) {
            delete mapRep[cleSlot];
        }
    });

    sauvegarderProgrammations();
    sauvegarderBase();
    sauvegarderConfigQuotidien();
    afficherAtelierRepartitionLecons(per, groupe);
    showToast('⏭️ Leçon décalée vers ' + perSuiv + '.', 'success');
}

// ==========================================
// LEÇONS CONTINUES / INFINIES (EX. TAOKI)
// ==========================================
function eleveEstDispenseInfini(eleve, idAct) {
    if (!eleve || !idAct) return false;
    assurerStructureInfinis();
    return (configQuotidien.exclusionsInfinis[eleve.id] || []).includes(idAct);
}

function basculerDispenseInfiniEleve(idEleve, idAct) {
    assurerStructureInfinis();
    const l = configQuotidien.exclusionsInfinis[idEleve] || [];
    const idx = l.indexOf(idAct);
    if (idx > -1) l.splice(idx, 1);
    else l.push(idAct);
    configQuotidien.exclusionsInfinis[idEleve] = l;
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function creerLeconEtFichierInfinis(titreLecon, titreFichier, matiere = 'Lecture', niveaux = ['CP'], regleCustom = null) {
    const nomLec = (titreLecon || '').trim();
    if (!nomLec) return showToast('Saisissez le nom de la leçon infinie.', 'error');
    const idFichier = 'inf_fich_' + Date.now();
    const idLecon = 'inf_lec_' + (Date.now() + 1);
    const nivStr = (Array.isArray(niveaux) && niveaux.length ? niveaux : ['CP']).join(', ');
    const groupeCible = getGroupeClassePourNiveau(nivStr.split(',')[0].trim() || 'CP');

    if ((titreFichier || '').trim()) {
        baseDonnees.push({
            id: idFichier,
            matiere,
            sequence: 'Fil rouge infini',
            lecon: '',
            competence: titreFichier.trim(),
            ressource: titreFichier.trim(),
            typeRes: 'Fichier',
            periode: 'ANNEE',
            niveau: nivStr,
            estLecon: false,
            estInfini: true
        });
    }

    baseDonnees.push({
        id: idLecon,
        matiere,
        sequence: 'Fil rouge infini',
        lecon: 'INFINI',
        competence: nomLec,
        ressource: nomLec,
        typeRes: 'Leçon',
        periode: 'ANNEE',
        niveau: nivStr,
        estLecon: true,
        estInfini: true,
        fichierAssocieId: (titreFichier || '').trim() ? idFichier : '',
        regleInfini: normaliserRegleInfini({
            regleInfini: {
                groupe: regleCustom?.groupe || groupeCible,
                jours: regleCustom?.jours || [...JOURS_SEMAINE_PROF],
                debut: regleCustom?.debut || '08h40',
                fin: regleCustom?.fin || '09h00',
                premierCreneauLeconUniquement: regleCustom?.premierCreneauLeconUniquement !== false,
                touteAnnee: true
            }
        })
    });

    appliquerLeconsInfiniesSurAnnee(false);
    sauvegarderBase();
    postEditGlobal();
    showToast('♾️ Leçon continue « ' + nomLec + ' » créée et appliquée à l’année.', 'success');
}

function soumettreCreationInfiniUI() {
    const lec = document.getElementById('infiniTitreLecon')?.value || '';
    const fich = document.getElementById('infiniTitreFichier')?.value || '';
    const mat = document.getElementById('infiniMatiere')?.value || 'Lecture';
    const nivs = Array.from(document.querySelectorAll('.cb-niveau-infini:checked')).map(c => c.value);
    const jours = Array.from(document.querySelectorAll('.cb-infini-jour:checked')).map(c => c.value);
    const debut = document.getElementById('infiniDebut')?.value || '08h40';
    const fin = document.getElementById('infiniFin')?.value || '09h00';
    const premierSeul = document.getElementById('cbInfiniPremierCreneau')?.checked !== false;

    creerLeconEtFichierInfinis(lec, fich, mat, nivs, {
        groupe: getGroupeClassePourNiveau(nivs[0] || 'CP'),
        jours: jours.length ? jours : [...JOURS_SEMAINE_PROF],
        debut,
        fin,
        premierCreneauLeconUniquement: premierSeul,
        touteAnnee: true
    });
}

function appliquerLeconsInfiniesSurAnnee(notifier = true) {
    assurerStructureConfigEtPeriodes();
    assurerStructureExceptionsEtArchives();
    const leconsInf = baseDonnees.filter(a => a && estActiviteInfinie(a) && estLeconProf(a));
    if (!leconsInf.length) return;

    let placements = 0;
    leconsInf.forEach(lec => {
        const regle = normaliserRegleInfini(lec);
        const grp = regle.groupe;

        PERIODES_LISTE.forEach(per => {
            const sems = getSemainesPeriode(per);
            configQuotidien.repartitionLeconsPeriode[per] = configQuotidien.repartitionLeconsPeriode[per] || {};
            configQuotidien.repartitionLeconsPeriode[per][grp] = configQuotidien.repartitionLeconsPeriode[per][grp] || {};

            sems.forEach((_, sIdx) => {
                regle.jours.forEach(jour => {
                    const slotsJour = configQuotidien?.edtParJourNiveau?.[jour]?.[grp] || [];
                    const slotsLecon = slotsJour
                        .map((s, idx) => ({ s, idx, ph: getPhaseEffectiveSlotEDT(jour, grp, s, sIdx) }))
                        .filter(x => x.ph === 'lecon');

                    if (!slotsLecon.length) return;
                    const cible = regle.premierCreneauLeconUniquement
                        ? slotsLecon[0]
                        : (slotsLecon.find(x => x.s.debut === regle.debut) || slotsLecon[0]);

                    const cleSlot = 'S' + sIdx + '_' + jour + '_' + cible.idx;
                    if (estSlotInfiniExempte(per, grp, cleSlot)) return;
                    const existant = configQuotidien.repartitionLeconsPeriode[per][grp][cleSlot];
                    if (existant && decoderTokenLecon(existant).idLecon !== lec.id) return;

                    configQuotidien.repartitionLeconsPeriode[per][grp][cleSlot] = lec.id + '::1';
                    const pj = assurerPlanQuotidienExiste(per, sIdx, grp, jour);
                    pj.lecon1Ids = [...new Set([lec.id, ...(pj.lecon1Ids || [])])];
                    placements++;
                });
            });
        });
    });

    sauvegarderConfigQuotidien();
    if (notifier) {
        afficherAtelierRepartitionLecons();
        afficherInterfacePlansQuotidiens();
        showToast('♾️ ' + placements + ' créneau(x) continu(s) appliqués (exceptions conservées).', 'success');
    }
}

function rendreBandeauDispensesInfinis(groupe) {
    if (groupe !== 'CP') return '';
    const fichiers = baseDonnees.filter(a => a && estActiviteInfinie(a) && !estLeconProf(a) && actCompatibleAvecGroupeClasse(a, 'CP'));
    const elevesCP = getElevesTries(false).filter(e => e.niveau === 'CP');
    if (!fichiers.length || !elevesCP.length) return '';

    return fichiers.map(fich =>
        '<div style="background:#f0fdf4; border:1px solid #86efac; border-radius:8px; padding:8px; margin-bottom:10px; font-size:12px;">' +
            '<strong>♾️ Fichier « ' + escHTML(fich.ressource) + ' » — CP dispensés :</strong> ' +
            elevesCP.map(el =>
                '<label style="margin-right:8px; cursor:pointer;">' +
                    '<input type="checkbox" ' + (eleveEstDispenseInfini(el, fich.id) ? 'checked' : '') + ' onchange="basculerDispenseInfiniEleve(\'' + el.id + '\',\'' + escJS(fich.id) + '\')" /> ' +
                    escHTML(el.nom) +
                '</label>'
            ).join('') +
        '</div>'
    ).join('');
}

// ==========================================
// RÉPÉTITIONS, ÉTATS, ÉVALUATIONS & DIVISIONS
// ==========================================
function getCompteurRepetition(g, id) {
    return parseInt(configQuotidien?.repetitionsPlan?.[g + '||' + id], 10) || 0;
}

function incrementerCompteurRepetition(g, id) {
    assurerStructureConfigEtPeriodes();
    const k = g + '||' + id;
    configQuotidien.repetitionsPlan[k] = (parseInt(configQuotidien.repetitionsPlan[k], 10) || 0) + 1;
}

function getEtatLeconSeance(per, semIdx, g, j, id) {
    const k = (per || 'P1') + '||' + (parseInt(semIdx, 10) || 0) + '||' + g + '||' + j + '||' + id;
    return configQuotidien?.etatsLecons?.[k] || (configQuotidien?.leconsValidees?.[k] ? 'terminee' : 'en_cours');
}

function definirEtatLeconSeance(per, semIdx, g, j, id, et) {
    assurerStructureConfigEtPeriodes();
    const k = (per || 'P1') + '||' + (parseInt(semIdx, 10) || 0) + '||' + g + '||' + j + '||' + id;
    configQuotidien.etatsLecons[k] = et;
    configQuotidien.leconsValidees[k] = (et === 'terminee');
    if (et === 'terminee') {
        configQuotidien.datesValidationLecons[k] = getDateISODuCreneau(per, semIdx, j) || new Date().toISOString().slice(0, 10);
    }
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirDashboard();
}

function sequencePretePourEvaluation(sequence, groupe, dateCibleISO) {
    if (!sequence) return false;
    const lecs = baseDonnees.filter(a =>
        a && estLeconProf(a) && !estActiviteInfinie(a) &&
        actCompatibleAvecGroupeClasse(a, groupe) && activiteAppartientASequence(a, sequence)
    );
    if (!lecs.length) return false;
    let derniere = '';
    const ok = lecs.every(lec => {
        const cm = Object.keys(configQuotidien?.leconsValidees || {}).find(k =>
            k.endsWith('||' + lec.id) && k.includes('||' + groupe + '||') && configQuotidien.leconsValidees[k]
        );
        if (!cm) return false;
        const dVal = configQuotidien.datesValidationLecons?.[cm] || '';
        if (dVal && (!derniere || dVal > derniere)) derniere = dVal;
        return true;
    });
    if (!ok) return false;
    if (!dateCibleISO || !derniere) return true;
    const diff = (new Date(dateCibleISO + 'T00:00:00') - new Date(derniere + 'T00:00:00')) / 86400000;
    return diff >= 7 && diff <= 14;
}

function getPartsLeconPeriode(per, groupe, idLecon) {
    return Math.max(1, Math.min(4, parseInt(configQuotidien?.divisionsLeconsPeriode?.[per]?.[groupe]?.[idLecon], 10) || 1));
}

function diviserLeconEnDeuxFois(per, groupe, idLecon) {
    assurerStructureRepartitionLecons();
    configQuotidien.divisionsLeconsPeriode[per] = configQuotidien.divisionsLeconsPeriode[per] || {};
    configQuotidien.divisionsLeconsPeriode[per][groupe] = configQuotidien.divisionsLeconsPeriode[per][groupe] || {};
    const suivant = getPartsLeconPeriode(per, groupe, idLecon) >= 2 ? 1 : 2;
    configQuotidien.divisionsLeconsPeriode[per][groupe][idLecon] = suivant;
    sauvegarderConfigQuotidien();
    afficherAtelierRepartitionLecons(per, groupe);
    showToast(suivant === 2 ? '✂️ Leçon divisée en 2 fois (1/2 et 2/2).' : '↩️ Leçon remise en 1 bloc.', 'success');
}

function decoderTokenLecon(token) {
    if (!token) return { idLecon: '', partIdx: 1 };
    const [idLecon, p] = String(token).split('::');
    return { idLecon, partIdx: parseInt(p, 10) || 1 };
}

function getClasseCouleurMatiere(matieresSlot, lecon) {
    const raw = normaliserTexteMatiere(
        (lecon?.matiere || '') || (Array.isArray(matieresSlot) ? matieresSlot.join(' ') : '')
    );
    if (raw.includes('math') || raw.includes('calcul') || raw.includes('numer') || raw.includes('geom')) return 'mat-maths';
    if (raw.includes('franc') || raw.includes('gram') || raw.includes('conj') || raw.includes('ortho') || raw.includes('lect')) return 'mat-francais';
    if (raw.includes('scien') || raw.includes('vivant') || raw.includes('techno')) return 'mat-sciences';
    if (raw.includes('hist') || raw.includes('geo') || raw.includes('emc')) return 'mat-hg';
    return 'mat-default';
}

function getTokensPlacesPeriode(per, groupe) {
    const mapRep = configQuotidien?.repartitionLeconsPeriode?.[per]?.[groupe] || {};
    const places = new Map();
    Object.entries(mapRep).forEach(([k, v]) => {
        if (!v) return;
        if (!places.has(v)) places.set(v, []);
        places.get(v).push(k);
    });
    return places;
}

function construireOptionsSelectLeconsPeriode(per, groupe, tokenCourant, placesMap) {
    const matParSeq = getLeconsPrevuesPeriodeParMatiere(per, groupe);
    let html = '<option value="">— Choisir une leçon —</option>';
    matParSeq.forEach(([matiere, blocs]) => {
        blocs.forEach(bloc => {
            const options = [];
            bloc.lecons.forEach(lec => {
                if (estLeconArchiveeAnnee(lec.id) && decoderTokenLecon(tokenCourant).idLecon !== lec.id) return;
                if (estActiviteInfinie(lec)) {
                    const tok = lec.id + '::1';
                    options.push('<option value="' + escHTML(tok) + '"' + (tokenCourant === tok ? ' selected' : '') + '>♾️ ' + escHTML(lec.ressource) + '</option>');
                    return;
                }
                const nbParts = getPartsLeconPeriode(per, groupe, lec.id);
                for (let p = 1; p <= nbParts; p++) {
                    const tok = lec.id + '::' + p;
                    const placeAilleurs = placesMap.has(tok) && tokenCourant !== tok;
                    const label = lec.ressource + (nbParts > 1 ? ' (' + p + '/' + nbParts + ')' : '') + (placeAilleurs ? ' [déjà placée]' : '');
                    options.push('<option value="' + escHTML(tok) + '"' + (tokenCourant === tok ? ' selected' : '') + '>' + escHTML(label) + '</option>');
                }
            });
            if (options.length) {
                html += '<optgroup label="' + escHTML(matiere + ' — ' + bloc.sequence) + '">' + options.join('') + '</optgroup>';
            }
        });
    });
    return html;
}

function retirerTokenLeconPeriode(per, groupe, token) {
    const mapRep = configQuotidien?.repartitionLeconsPeriode?.[per]?.[groupe] || {};
    Object.keys(mapRep).forEach(k => {
        if (mapRep[k] === token) {
            const { idLecon } = decoderTokenLecon(token);
            const lec = baseDonnees.find(b => b.id === idLecon);
            if (estActiviteInfinie(lec)) marquerSlotInfiniExempte(per, groupe, k, true);
            delete mapRep[k];
        }
    });
    sauvegarderConfigQuotidien();
    afficherAtelierRepartitionLecons(per, groupe);
    afficherInterfacePlansQuotidiens();
}

function placerLeconDansSlotPeriode(per, groupe, cleSlot, tokenOrId, forcerDoublon = false) {
    assurerStructureRepartitionLecons();
    assurerStructureExceptionsEtArchives();
    configQuotidien.repartitionLeconsPeriode[per] = configQuotidien.repartitionLeconsPeriode[per] || {};
    configQuotidien.repartitionLeconsPeriode[per][groupe] = configQuotidien.repartitionLeconsPeriode[per][groupe] || {};
    const mapRep = configQuotidien.repartitionLeconsPeriode[per][groupe];
    const ancienToken = mapRep[cleSlot] || '';
    const ancienLec = ancienToken ? baseDonnees.find(b => b.id === decoderTokenLecon(ancienToken).idLecon) : null;

    if (!tokenOrId) {
        if (estActiviteInfinie(ancienLec)) marquerSlotInfiniExempte(per, groupe, cleSlot, true);
        delete mapRep[cleSlot];
        sauvegarderConfigQuotidien();
        afficherAtelierRepartitionLecons(per, groupe);
        afficherInterfacePlansQuotidiens();
        return;
    }

    const { idLecon, partIdx } = decoderTokenLecon(tokenOrId);
    const tokenNorm = idLecon + '::' + partIdx;
    const lecObj = baseDonnees.find(b => b.id === idLecon);
    const infini = estActiviteInfinie(lecObj);

    const dejaAilleurs = !infini && Object.entries(mapRep).some(([k, v]) => k !== cleSlot && v === tokenNorm);
    if (dejaAilleurs && !forcerDoublon && !confirm('Cette leçon (partie ' + partIdx + ') est déjà placée ailleurs. La dupliquer ?')) {
        afficherAtelierRepartitionLecons(per, groupe);
        return;
    }

    if (infini) {
        marquerSlotInfiniExempte(per, groupe, cleSlot, false);
    } else if (estActiviteInfinie(ancienLec)) {
        marquerSlotInfiniExempte(per, groupe, cleSlot, true);
    }

    mapRep[cleSlot] = tokenNorm;
    const parts = cleSlot.split('_');
    const semIdx = parseInt((parts[0] || 'S0').replace('S', ''), 10) || 0;
    const jour = parts[1] || 'Lundi';
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    if (idLecon && !(pj.lecon1Ids || []).includes(idLecon)) {
        pj.lecon1Ids = [...(pj.lecon1Ids || []), idLecon];
    }

    sauvegarderConfigQuotidien();
    afficherAtelierRepartitionLecons(per, groupe);
    afficherInterfacePlansQuotidiens();
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 3/4)
// ==========================================

function getRituelsTableauJourNiveau(g, j) {
    return (configQuotidien?.banqueRituels || []).filter(r => r.groupes.includes(g) && r.jours.includes(j));
}

function ajouterRituelBanque() {
    const inp = document.getElementById('inpBanqueRituelLabel');
    const label = (inp?.value || '').trim();
    if (!label) return showToast('Nom requis.', 'error');
    const groupes = Array.from(document.querySelectorAll('.cb-banque-rit-groupe:checked')).map(c => c.value);
    const jours = Array.from(document.querySelectorAll('.cb-banque-rit-jour:checked')).map(c => c.value);
    configQuotidien.banqueRituels.push({
        id: 'brit_' + Date.now(),
        label,
        groupes: groupes.length ? groupes : [...GROUPES_CLASSE],
        jours
    });
    if (inp) inp.value = '';
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function supprimerRituelBanque(id) {
    configQuotidien.banqueRituels = (configQuotidien.banqueRituels || []).filter(r => r.id !== id);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function toggleJourRituelBanque(id, j) {
    const r = (configQuotidien.banqueRituels || []).find(x => x.id === id);
    if (!r) return;
    const i = r.jours.indexOf(j);
    if (i > -1) r.jours.splice(i, 1);
    else r.jours.push(j);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function toggleGroupeRituelBanque(id, g) {
    const r = (configQuotidien.banqueRituels || []).find(x => x.id === id);
    if (!r) return;
    const i = r.groupes.indexOf(g);
    if (i > -1) r.groupes.splice(i, 1);
    else r.groupes.push(g);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function deplacerRituelBanque(id, dir) {
    const l = configQuotidien.banqueRituels || [];
    const i = l.findIndex(x => x.id === id);
    const c = i + dir;
    if (i === -1 || c < 0 || c >= l.length) return;
    [l[i], l[c]] = [l[c], l[i]];
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function getPhaseEffectiveSlotEDT(jour, groupe, slot, semIdx = 0) {
    const s = normaliserSlotEDTJourNiveau(slot);
    if (!s.alternanceOu) return s.phase;
    const hor = s.debut + '-' + s.fin;
    const par = (parseInt(semIdx, 10) || 0) % 2;
    if (s.groupeMiroir && s.groupeMiroir !== 'AUTO') {
        const mir = (configQuotidien?.edtParJourNiveau?.[jour]?.[s.groupeMiroir] || []).find(x => (x.debut + '-' + x.fin) === hor);
        if (mir && mir.phase === s.phase && par === 1) return s.phaseAlt;
    }
    return par === 1 ? s.phaseAlt : s.phase;
}

function getSlotsLeconSemaineEDT(per, semIdx, groupe) {
    assurerStructureConfigEtPeriodes();
    const evts = progPeriodesData?.evenementsPeriodes?.[per] || [];
    const res = [];
    JOURS_SEMAINE_PROF.forEach(jour => {
        const d = getDateISODuCreneau(per, semIdx, jour);
        if (estDateBloquee(d) || evts.some(e => d && e.dateISO === d)) return;
        (configQuotidien?.edtParJourNiveau?.[jour]?.[groupe] || []).forEach((slot, idx) => {
            if (getPhaseEffectiveSlotEDT(jour, groupe, slot, semIdx) === 'lecon') {
                res.push({
                    cleSlot: 'S' + semIdx + '_' + jour + '_' + idx,
                    jour,
                    debut: slot.debut || '',
                    fin: slot.fin || '',
                    matieres: Array.isArray(slot.matieres) ? slot.matieres : []
                });
            }
        });
    });
    return res;
}

function getLeconsPrevuesPeriodeParMatiere(per, groupe) {
    const perNorm = normaliserPeriodeToken(per || 'P1');
    const map = new Map();
    const gSeq = new Map();

    baseDonnees.forEach(act => {
        if (!act || !estLeconProf(act) || !actCompatibleAvecGroupeClasse(act, groupe)) return;
        const mat = String(act.matiere || 'Sans matière').trim() || 'Sans matière';
        const sq = (String(act.sequence || '').split('|').map(s => s.trim()).filter(Boolean))[0] || 'Sans séquence';
        const ps = getPeriodesSequence(mat, sq, [act]);
        const estAnnee = String(act.periode || '').toUpperCase().includes('ANNEE');
        const dansPeriode = ps.includes(perNorm) || estAnnee;
        if (!estActiviteInfinie(act) && !dansPeriode) return;

        const k = mat + '||' + sq;
        if (!gSeq.has(k)) {
            gSeq.set(k, { matiere: mat, sequence: sq, lecons: [], exercices: [] });
        }
        gSeq.get(k).lecons.push(act);
    });

    baseDonnees.forEach(act => {
        if (!act || estLeconProf(act) || estEvaluationAct(act) || !actCompatibleAvecGroupeClasse(act, groupe)) return;
        const mat = String(act.matiere || 'Sans matière').trim() || 'Sans matière';
        const sq = (String(act.sequence || '').split('|').map(s => s.trim()).filter(Boolean))[0] || 'Sans séquence';
        const k = mat + '||' + sq;
        if (gSeq.has(k)) gSeq.get(k).exercices.push(act);
    });

    gSeq.forEach(b => {
        if (!map.has(b.matiere)) map.set(b.matiere, []);
        map.get(b.matiere).push(b);
    });

    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fr'));
}

function clonerSlotsEDT(slots, struct = false) {
    return (slots || []).map(s => {
        const n = normaliserSlotEDTJourNiveau(s);
        return {
            ...n,
            id: 'slot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            matieres: struct ? [] : [...n.matieres]
        };
    });
}

function copierCreneauxNiveauVersJour(src, g, dst, struct = false) {
    if (src === dst) return;
    configQuotidien.edtParJourNiveau[dst][g] = clonerSlotsEDT(configQuotidien.edtParJourNiveau[src][g], struct);
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function copierCreneauxNiveauVersNiveau(j, src, dst, struct = false) {
    if (src === dst) return;
    configQuotidien.edtParJourNiveau[j][dst] = clonerSlotsEDT(configQuotidien.edtParJourNiveau[j][src], struct);
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function copierJourneeEDTVersAutreJour(src, dst, struct = false) {
    if (src === dst) return;
    GROUPES_CLASSE.forEach(g => {
        configQuotidien.edtParJourNiveau[dst][g] = clonerSlotsEDT(configQuotidien.edtParJourNiveau[src][g], struct);
    });
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function reinitialiserJourEDT(j) {
    if (!confirm('Réinitialiser ' + j + ' ?')) return;
    configQuotidien.edtParJourNiveau[j] = creerEDTJourNiveauDefaut()[j];
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function ajouterCreneauEDTJourNiveau(j, g) {
    const l = configQuotidien.edtParJourNiveau[j][g];
    l.push(normaliserSlotEDTJourNiveau({ debut: l[l.length - 1]?.fin || '08h40', fin: '09h00', phase: 'lecon', matieres: [] }));
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function supprimerCreneauEDTJourNiveau(j, g, id) {
    configQuotidien.edtParJourNiveau[j][g] = (configQuotidien.edtParJourNiveau[j][g] || []).filter(s => s.id !== id);
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function majCreneauEDTJourNiveau(j, g, id, ch, val) {
    const l = configQuotidien.edtParJourNiveau?.[j]?.[g];
    if (!Array.isArray(l)) return;
    const i = l.findIndex(s => s.id === id);
    if (i === -1) return;
    const c = normaliserSlotEDTJourNiveau(l[i]);
    c[ch] = val;
    l[i] = c;
    sauvegarderConfigQuotidien();
}

function toggleMatiereCreneauEDT(j, g, id, mat) {
    const l = configQuotidien.edtParJourNiveau?.[j]?.[g];
    if (!Array.isArray(l)) return;
    const i = l.findIndex(s => s.id === id);
    if (i === -1) return;
    const c = normaliserSlotEDTJourNiveau(l[i]);
    const k = c.matieres.indexOf(mat);
    if (k > -1) c.matieres.splice(k, 1);
    else c.matieres.push(mat);
    l[i] = c;
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function repartirExercicesEtAteliersAuto(per, groupe) {
    assurerStructureRepartitionLecons();
    assurerStructurePreparationEtManuels();
    const sems = getSemainesPeriode(per);
    const mapRep = configQuotidien?.repartitionLeconsPeriode?.[per]?.[groupe] || {};
    const used = new Set();

    sems.forEach((_, sIdx) => {
        const slots = getSlotsLeconSemaineEDT(per, sIdx, groupe);
        JOURS_SEMAINE_PROF.forEach(j => {
            const pj = assurerPlanQuotidienExiste(per, sIdx, groupe, j);
            const lecs = slots
                .filter(sl => sl.jour === j)
                .map(sl => decoderTokenLecon(mapRep[sl.cleSlot]).idLecon)
                .filter(Boolean);
            pj.lecon1Ids = [...new Set(lecs)];

            const lim = getLimitePlanApresRecre(per, sIdx, groupe, 2);
            const autos = [...(pj.autonomie1Ids || []).filter(id => estActiviteVerrouilleeManuellement(groupe, id))];
            const exos = [...(pj.planIds || []).filter(id => estActiviteVerrouilleeManuellement(groupe, id))];
            autos.forEach(id => used.add(id));
            exos.forEach(id => used.add(id));

            pj.lecon1Ids.forEach(idLec => {
                const lec = baseDonnees.find(b => b.id === idLec);
                if (!lec || estActiviteInfinie(lec)) return;
                const seqs = String(lec.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
                baseDonnees
                    .filter(a =>
                        a && !estLeconProf(a) && !estEvaluationAct(a) && !estActiviteInfinie(a) &&
                        !estActiviteVerrouilleeManuellement(groupe, a.id) &&
                        actCompatibleAvecGroupeClasse(a, groupe) &&
                        (!seqs.length || seqs.some(sq => activiteAppartientASequence(a, sq)))
                    )
                    .forEach(a => {
                        if (used.has(a.id)) return;
                        if (estSupportAutonomie(a) && autos.length < getLimiteAutonomie(per, sIdx, groupe)) {
                            autos.push(a.id);
                            used.add(a.id);
                            incrementerCompteurRepetition(groupe, a.id);
                        } else if (exos.length < lim) {
                            exos.push(a.id);
                            used.add(a.id);
                            incrementerCompteurRepetition(groupe, a.id);
                        }
                    });
            });

            pj.autonomie1Ids = autos;
            pj.planIds = exos;
        });
    });

    appliquerLeconsInfiniesSurAnnee(false);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('🧩 Exercices et ateliers répartis (ajouts manuels préservés).', 'success');
}

function ouvrirAjoutRapideAteliersSequence(mat, seq, g, p) {
    changerOnglet('pageParams', document.querySelectorAll('.nav-btn')[3]);
    setSousOngletParams('base');
    if (document.getElementById('lotMatiere')) document.getElementById('lotMatiere').value = mat || '';
    if (document.getElementById('lotSequence')) document.getElementById('lotSequence').value = seq || '';
    if (document.getElementById('lotPeriode')) document.getElementById('lotPeriode').value = p || '';
    document.querySelectorAll('.cb-niveau-lot').forEach(cb => {
        cb.checked = g === 'CM1-CM2' ? (cb.value === 'CM1' || cb.value === 'CM2') : (cb.value === g);
    });
    document.querySelector('#tbodyCreationLot .lot-col-nom')?.focus();
}

function remplirPlanSelonEDTJourNiveau(per, semIdx, g) {
    repartirExercicesEtAteliersAuto(per, g);
}

function assurerPlanQuotidienExiste(per, semIdx, groupe, jour) {
    assurerStructureConfigEtPeriodes();
    const k = (per || 'P1') + '||' + (parseInt(semIdx, 10) || 0) + '||' + groupe + '||' + jour;
    if (!configQuotidien.plans[k]) {
        configQuotidien.plans[k] = { rituelsIds: [], lecon1Ids: [], autonomie1Ids: [], planIds: [], revisionId: null };
    }
    return configQuotidien.plans[k];
}

function retirerActivitePlanQuotidien(per, semIdx, groupe, jour, champ, idAct) {
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    pj[champ] = (pj[champ] || []).filter(x => x !== idAct);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function multiplierActiviteDansPlan(per, semIdx, g, j, ch, id) {
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const a = baseDonnees.find(b => b.id === id);
    if (!a) return;
    if (estLeconProf(a) && !estActiviteInfinie(a) && getCompteurRepetition(g, id) >= 1) {
        return showToast('⚠️ Évitez de répéter une leçon.', 'error');
    }
    pj[ch] = pj[ch] || [];
    pj[ch].push(id);
    incrementerCompteurRepetition(g, id);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

// ==========================================
// SOUS-ONGLETS DE PRÉPARATION DU TABLEAU DE BORD
// ==========================================
function estItemPreparationCoche(cleContexte, categorie, idItem) {
    assurerStructurePreparationEtManuels();
    return Boolean(configQuotidien.preparationChecklist?.[cleContexte]?.[categorie]?.[idItem]);
}

function basculerItemPreparationCoche(cleContexte, categorie, idItem) {
    assurerStructurePreparationEtManuels();
    configQuotidien.preparationChecklist[cleContexte] = configQuotidien.preparationChecklist[cleContexte] || {};
    configQuotidien.preparationChecklist[cleContexte][categorie] = configQuotidien.preparationChecklist[cleContexte][categorie] || {};
    if (configQuotidien.preparationChecklist[cleContexte][categorie][idItem]) {
        delete configQuotidien.preparationChecklist[cleContexte][categorie][idItem];
    } else {
        configQuotidien.preparationChecklist[cleContexte][categorie][idItem] = true;
    }
    sauvegarderConfigQuotidien();
    rendreSousOngletDashboardPrep();
}

function extraireLienDirectActivite(act) {
    const t = String(act?.refNiv2 || act?.refNiv1 || act?.lecon || '').trim();
    return /^https?:\/\//i.test(t) ? t : 'https://my.anton.app/';
}

function collecterElementsSemaineDashboard(per, semIdx, groupe) {
    const sems = getSemainesPeriode(per);
    const antonMap = new Map();
    const ateliersMap = new Map();
    const fichesList = [];

    JOURS_SEMAINE_PROF.forEach(jour => {
        const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
        (pj.autonomie1Ids || []).forEach(id => {
            const act = baseDonnees.find(b => b.id === id);
            if (!act) return;
            if (normaliserTexteMatiere(act.typeRes || '').includes('anton')) {
                antonMap.set(act.id, { act, jour });
            } else {
                ateliersMap.set(act.id, { act, jour });
            }
        });
        (pj.planIds || []).forEach(id => {
            const act = baseDonnees.find(b => b.id === id);
            if (!act) return;
            const tn = normaliserTexteMatiere(act.typeRes || '');
            if (tn.includes('fiche') || tn.includes('evalu') || tn.includes('cahier')) {
                fichesList.push({ id: jour + '||' + act.id, act, jour });
            } else {
                ateliersMap.set(act.id, { act, jour });
            }
        });
        (pj.lecon1Ids || []).forEach(id => {
            const act = baseDonnees.find(b => b.id === id);
            if (act?.fichierAssocieId) {
                const fich = baseDonnees.find(b => b.id === act.fichierAssocieId);
                if (fich) fichesList.push({ id: jour + '||' + fich.id, act: fich, jour });
            }
        });
    });

    return {
        semaineLabel: 'S' + ((parseInt(semIdx, 10) || 0) + 1) + (sems[semIdx]?.dateDebut ? ' (' + sems[semIdx].dateDebut + ')' : ''),
        anton: [...antonMap.values()],
        ateliers: [...ateliersMap.values()],
        fiches: fichesList
    };
}

function rendreSousOngletDashboardPrep() {
    const zonePrep = document.getElementById('zoneSousOngletDashboardPrep');
    const zonePlans = document.getElementById('zonePlansQuotidiensParNiveau');
    if (!zonePrep || !zonePlans) return;

    if (sousOngletDashboardActif === 'repartition') {
        zonePrep.style.display = 'none';
        zonePlans.style.display = 'block';
        return;
    }

    zonePlans.style.display = 'none';
    zonePrep.style.display = 'block';

    const per = progPeriodesData?.periodeActiveDash || 'P1';
    const semIdx = Math.max(0, parseInt(progPeriodesData?.semaineIndexDash, 10) || 0);
    const groupe = configQuotidien?.groupeActif || 'CM1-CM2';
    const cleCtx = per + '||S' + semIdx + '||' + groupe;
    const data = collecterElementsSemaineDashboard(per, semIdx, groupe);

    if (sousOngletDashboardActif === 'anton') {
        zonePrep.innerHTML =
            '<h3>📱 Anton à préparer — ' + escHTML(groupe) + ' (' + per + ' ' + escHTML(data.semaineLabel) + ')</h3>' +
            (data.anton.length
                ? data.anton.map(item => {
                    const done = estItemPreparationCoche(cleCtx, 'anton', item.act.id);
                    return '<div class="prep-check-row ' + (done ? 'is-done' : '') + '">' +
                        '<label style="display:flex; align-items:center; gap:8px; cursor:pointer;">' +
                            '<input type="checkbox" ' + (done ? 'checked' : '') + ' onchange="basculerItemPreparationCoche(\'' + escJS(cleCtx) + '\',\'anton\',\'' + escJS(item.act.id) + '\')" />' +
                            '<span class="prep-label">' + rendreBadgeAtelierComplet(item.act, 15) + ' <small>(' + escHTML(item.jour) + ' • ' + escHTML(item.act.matiere || '') + ')</small></span>' +
                        '</label>' +
                        '<a class="filter-btn" href="' + escHTML(extraireLienDirectActivite(item.act)) + '" target="_blank" rel="noopener noreferrer">🔗 Ouvrir Anton</a>' +
                    '</div>';
                }).join('')
                : '<div class="empty-state">Aucune activité Anton prévue cette semaine.</div>');
        return;
    }

    if (sousOngletDashboardActif === 'ateliers') {
        zonePrep.innerHTML =
            '<h3>🧩 Ateliers à sortir pour la semaine — ' + escHTML(groupe) + ' (' + per + ' ' + escHTML(data.semaineLabel) + ')</h3>' +
            (data.ateliers.length
                ? data.ateliers.map(item => {
                    const done = estItemPreparationCoche(cleCtx, 'ateliers', item.act.id);
                    return '<div class="prep-check-row ' + (done ? 'is-done' : '') + '">' +
                        '<label style="display:flex; align-items:center; gap:8px; cursor:pointer;">' +
                            '<input type="checkbox" ' + (done ? 'checked' : '') + ' onchange="basculerItemPreparationCoche(\'' + escJS(cleCtx) + '\',\'ateliers\',\'' + escJS(item.act.id) + '\')" />' +
                            '<span class="prep-label">' + rendreBadgeAtelierComplet(item.act, 15) + ' <small>(' + escHTML(item.jour) + ' • ' + escHTML(item.act.typeRes || 'Atelier') + ')</small></span>' +
                        '</label>' +
                        '<span class="badge-count">' + escHTML(item.act.niveau || groupe) + '</span>' +
                    '</div>';
                }).join('')
                : '<div class="empty-state">Aucun atelier à sortir pour cette semaine.</div>');
        return;
    }

    zonePrep.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">' +
            '<h3 style="margin:0;">🖨️ Fiches &amp; évaluations à imprimer — ' + escHTML(groupe) + ' (' + per + ' ' + escHTML(data.semaineLabel) + ')</h3>' +
            '<button type="button" class="btn-valid" onclick="changerOnglet(\'pageImpression\', document.querySelectorAll(\'.nav-btn\')[2])">Aller à l’impression 4/A4</button>' +
        '</div>' +
        (data.fiches.length
            ? data.fiches.map(item => {
                const done = estItemPreparationCoche(cleCtx, 'fiches', item.id);
                return '<div class="prep-check-row ' + (done ? 'is-done' : '') + '">' +
                    '<label style="display:flex; align-items:center; gap:8px; cursor:pointer;">' +
                        '<input type="checkbox" ' + (done ? 'checked' : '') + ' onchange="basculerItemPreparationCoche(\'' + escJS(cleCtx) + '\',\'fiches\',\'' + escJS(item.id) + '\')" />' +
                        '<span class="prep-label">' + rendreBadgeAtelierComplet(item.act, 15) + ' <small>(' + escHTML(item.jour) + ' • ' + escHTML(item.act.typeRes || 'Fiche') + ')</small></span>' +
                    '</label>' +
                    '<span class="badge-count">' + escHTML(item.act.niveau || groupe) + '</span>' +
                '</div>';
            }).join('')
            : '<div class="empty-state">Aucune fiche à imprimer détectée pour cette semaine.</div>');
}

function setSousOngletDashboard(mode) {
    sousOngletDashboardActif = mode || 'repartition';
    document.querySelectorAll('[data-dashtab]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-dashtab') === sousOngletDashboardActif);
    });
    rendreSousOngletDashboardPrep();
}

function afficherInterfacePlansQuotidiens() {
    const zone = document.getElementById('zonePlansQuotidiensParNiveau');
    const zA = document.getElementById('zoneAlertesManqueJour');
    if (!zone) return;
    assurerStructureConfigEtPeriodes();

    const per = progPeriodesData.periodeActiveDash || 'P1';
    const sems = getSemainesPeriode(per);
    const semIdx = Math.max(0, Math.min(sems.length - 1, parseInt(progPeriodesData.semaineIndexDash, 10) || 0));
    const g = configQuotidien.groupeActif || 'CM1-CM2';
    const j = configQuotidien.jourActif || 'Lundi';
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const lim = getLimitePlanApresRecre(per, semIdx, g, 2);
    const limAuto = getLimiteAutonomie(per, semIdx, g);
    const rits = getRituelsTableauJourNiveau(g, j);

    const manques = [];
    if (!(pj.lecon1Ids || []).length) manques.push('Aucune leçon placée');
    if (!(pj.autonomie1Ids || []).length) manques.push('Aucun jeu / Anton / atelier');
    if ((pj.planIds || []).length < lim) manques.push('Plan incomplet (' + (pj.planIds || []).length + '/' + lim + ')');

    if (zA) {
        zA.innerHTML = manques.length
            ? '<div class="alert-manque"><strong>⚠️ Manques (' + escHTML(g) + ' • ' + per + ' S' + (semIdx + 1) + ' • ' + j + ') :</strong> ' + manques.join(' • ') + '</div>'
            : '';
    }

    const barreSemaines =
        '<div style="background:#f8fafc; border:1px solid var(--border); border-radius:8px; padding:8px 10px; margin-bottom:10px;">' +
            '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:6px;">' +
                '<strong>📆 Semaines ' + per + ' (' + sems.length + ')</strong>' +
                '<div style="font-size:12px;">' +
                    '<label>Nb <input type="number" min="1" max="12" value="' + sems.length + '" style="width:52px;" onchange="definirNbSemainesPeriode(\'' + per + '\',this.value)" /></label> ' +
                    '<label>Début S' + (semIdx + 1) + ' <input type="date" value="' + escHTML(sems[semIdx]?.dateDebut || '') + '" onchange="majDateDebutSemaine(\'' + per + '\',' + semIdx + ',this.value)" /></label>' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; flex-wrap:wrap; gap:5px;">' +
                sems.map((s, idx) => {
                    const e = compterRemplissageSemaine(per, idx, g);
                    return '<button type="button" class="filter-btn ' + (idx === semIdx ? 'active' : '') + '" onclick="selectionnerSemaineDashboard(' + idx + ')">' +
                        'S' + (idx + 1) + (s.dateDebut ? ' (' + s.dateDebut.slice(5) + ')' : '') + ' <small>' + e.joursComplets + '/' + e.joursActifs + 'j</small>' +
                    '</button>';
                }).join('') +
            '</div>' +
        '</div>';

    const rendre = (ids, ch, isLec = false) => {
        if (!ids?.length) return '<small style="color:#64748b;">Aucun élément.</small>';
        return ids.map(id => {
            const a = baseDonnees.find(b => b.id === id);
            if (!a) return '';
            const rep = getCompteurRepetition(g, id);
            const verrou = estActiviteVerrouilleeManuellement(g, id);
            const ctrl = isLec
                ? '<select style="margin-left:6px; font-size:11px;" onchange="definirEtatLeconSeance(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + id + '\',this.value)">' +
                    '<option value="en_cours" ' + (getEtatLeconSeance(per, semIdx, g, j, id) === 'en_cours' ? 'selected' : '') + '>⏳</option>' +
                    '<option value="terminee" ' + (getEtatLeconSeance(per, semIdx, g, j, id) === 'terminee' ? 'selected' : '') + '>✅</option>' +
                  '</select>'
                : '';
            return '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 7px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:4px; background:#fff;">' +
                '<span style="display:flex; align-items:center; flex-wrap:wrap; gap:4px;">' +
                    rendreBadgeAtelierComplet(a, 14) +
                    (estActiviteInfinie(a) ? ' <span class="lec-infini-badge">♾️</span>' : ' <span class="badge-count">×' + rep + '</span>') +
                    (verrou ? ' <span class="lec-part-badge" title="Ajout manuel verrouillé">📌</span>' : '') +
                    ctrl +
                '</span>' +
                '<span style="white-space:nowrap;">' +
                    (verrou ? '<button type="button" class="filter-btn" style="padding:1px 5px; font-size:10px;" title="Autoriser la re-proposition auto" onclick="autoriserRepropositionActivite(\'' + g + '\',\'' + escJS(id) + '\')">🔁</button> ' : '') +
                    '<button type="button" class="filter-btn" style="padding:1px 5px;" onclick="multiplierActiviteDansPlan(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + ch + '\',\'' + id + '\')">+1</button> ' +
                    '<button type="button" class="btn-remove" style="padding:1px 5px;" onclick="retirerActivitePlanQuotidien(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + ch + '\',\'' + id + '\')">✖</button>' +
                '</span>' +
            '</div>';
        }).join('');
    };

    const sSuiv = sems.slice(semIdx + 1, semIdx + 4);
    const ant = sSuiv.length
        ? '<div class="card-panel" style="margin-top:12px; box-shadow:none; background:#f8fafc;"><h4 style="margin:0 0 8px;">🔭 Anticipation (' + g + ')</h4><div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:8px;">' +
            sSuiv.map((s, o) => {
                const idx = semIdx + 1 + o;
                const e = compterRemplissageSemaine(per, idx, g);
                return '<div class="dash-card" style="cursor:pointer;" onclick="selectionnerSemaineDashboard(' + idx + ')"><strong>S' + (idx + 1) + '</strong> <span class="badge-count">' + e.joursComplets + '/' + e.joursActifs + 'j</span></div>';
            }).join('') +
          '</div></div>'
        : '';

    const autoCtrl =
        '<span class="quota-ctrl-inline">' +
            '<button type="button" class="filter-btn" style="padding:1px 6px;" onclick="modifierQuotaAutonomieRapide(\'' + per + '\',' + semIdx + ',\'' + g + '\',-1,false)">-</button>' +
            '<input type="number" min="1" max="10" value="' + limAuto + '" style="width:44px; text-align:center; padding:2px;" onchange="modifierQuotaAutonomieRapide(\'' + per + '\',' + semIdx + ',\'' + g + '\',this.value,true)" />' +
            '<button type="button" class="filter-btn" style="padding:1px 6px;" onclick="modifierQuotaAutonomieRapide(\'' + per + '\',' + semIdx + ',\'' + g + '\',1,false)">+</button>' +
            '<button type="button" class="btn-valid btn-plus-rapide" title="Ajouter une activité en autonomie" onclick="togglePanneauAjoutRapide(\'auto\')">+</button>' +
        '</span>';

    const quotaCtrl =
        '<span class="quota-ctrl-inline">' +
            '<button type="button" class="filter-btn" style="padding:1px 6px;" onclick="modifierQuotaPlanRapide(\'' + per + '\',' + semIdx + ',\'' + g + '\',-1,false)">-</button>' +
            '<input type="number" min="1" max="10" value="' + lim + '" style="width:44px; text-align:center; padding:2px;" onchange="modifierQuotaPlanRapide(\'' + per + '\',' + semIdx + ',\'' + g + '\',this.value,true)" />' +
            '<button type="button" class="filter-btn" style="padding:1px 6px;" onclick="modifierQuotaPlanRapide(\'' + per + '\',' + semIdx + ',\'' + g + '\',1,false)">+</button>' +
            '<button type="button" class="btn-valid btn-plus-rapide" title="Ajouter une activité au plan de travail" onclick="togglePanneauAjoutRapide(\'plan\')">+</button>' +
        '</span>';

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h2 style="margin:0;">🗓️ Plan du jour — ' + g + ' (' + per + ' • S' + (semIdx + 1) + ' • ' + j + ')</h2>' +
            '<div>' + PERIODES_LISTE.map(p => '<button type="button" class="filter-btn ' + (p === per ? 'active' : '') + '" onclick="progPeriodesData.periodeActiveDash=\'' + p + '\'; progPeriodesData.semaineIndexDash=0; sauvegarderProgPeriodes(); afficherInterfacePlansQuotidiens();">' + p + '</button>').join('') + '</div>' +
        '</div>' +
        barreSemaines +
        '<div class="toolbar-row" style="margin-bottom:10px;">' +
            GROUPES_CLASSE.map(x => '<button type="button" class="filter-btn ' + (x === g ? 'active' : '') + '" onclick="configQuotidien.groupeActif=\'' + x + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">👥 ' + x + '</button>').join('') +
            ' | ' +
            JOURS_SEMAINE_PROF.map(x => '<button type="button" class="filter-btn ' + (x === j ? 'active' : '') + '" onclick="configQuotidien.jourActif=\'' + x + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">' + x + '</button>').join('') +
            '<button type="button" class="btn-action" style="margin-left:auto;" onclick="repartirExercicesEtAteliersAuto(\'' + per + '\',\'' + g + '\')">⚡ Répartir auto</button>' +
        '</div>' +
        rendreBandeauDispensesInfinis(g) +
        '<div style="background:#fef9e7; border:1px solid #f1c40f; border-radius:8px; padding:8px; margin-bottom:10px; font-size:12px;">' +
            '<strong>🌅 Rituels :</strong> ' + (rits.map(r => '<span class="seq-tag-pill">' + escHTML(r.label) + '</span>').join(' ') || '<em>Aucun</em>') +
        '</div>' +
        '<div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:10px;">' +
            '<div class="dash-card"><h4 style="margin-top:0;">👩‍🏫 Leçons</h4>' + rendre(pj.lecon1Ids, 'lecon1Ids', true) + '</div>' +
            '<div class="dash-card"><div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;"><h4 style="margin:0;">🎲 Autonomie</h4>' + autoCtrl + '</div>' + construireBlocAjoutManuelHTML(per, semIdx, g, j, 'autonomie1Ids', 'Ajouter en autonomie') + rendre(pj.autonomie1Ids, 'autonomie1Ids') + '</div>' +
            '<div class="dash-card"><div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px;"><h4 style="margin:0;">☕ Plan</h4>' + quotaCtrl + '</div>' + construireBlocAjoutManuelHTML(per, semIdx, g, j, 'planIds', 'Ajouter au plan') + rendre(pj.planIds, 'planIds') + '</div>' +
        '</div>' +
        ant;

    mettreAJourSelectsAjoutManuel(per, semIdx, g, 'autonomie1Ids');
    mettreAJourSelectsAjoutManuel(per, semIdx, g, 'planIds');
    rendreSousOngletDashboardPrep();
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 4/4)
// ==========================================

function normaliserCouleurHexEtiquette(val) {
    const s = String(val || '').trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
    const map = {
        bleu: '#1d4ed8',
        jaune: '#b45309',
        vert: '#15803d',
        violet: '#7e22ce',
        orange: '#c2410c',
        rouge: '#b91c1c',
        rose: '#be185d',
        turquoise: '#0f766e'
    };
    const norm = normaliserTexteMatiere(s);
    return map[norm] || '';
}

function normaliserMapImagesTypes(rawMap) {
    const resultat = {};

    if (imagesParType && typeof imagesParType === 'object') {
        Object.keys(imagesParType).forEach(cle => {
            const nomType = String(cle || '').trim();
            if (!nomType) return;
            const valeurExtraite = extraireValeurLogo(imagesParType[cle]);
            if (valeurExtraite) {
                resultat[nomType] = convertirLienDriveEnImageDirecte(valeurExtraite);
            }
        });
    }

    if (rawMap && typeof rawMap === 'object') {
        Object.keys(rawMap).forEach(cle => {
            const nomType = String(cle || '').trim();
            if (!nomType) return;
            const valeurExtraite = extraireValeurLogo(rawMap[cle]);
            if (valeurExtraite) {
                resultat[nomType] = convertirLienDriveEnImageDirecte(valeurExtraite);
            }
        });
    }

    Object.keys(TYPES_DEFAUT).forEach(cle => {
        if (!Object.prototype.hasOwnProperty.call(resultat, cle)) {
            resultat[cle] = TYPES_DEFAUT[cle];
        }
    });

    return resultat;
}

function synchroniserTypesDepuisBaseEtStockage() {
    const ancienLocal = chargerJSONLocal('mesImagesTypes_Finale', null);
    if (ancienLocal && typeof ancienLocal === 'object') {
        Object.keys(ancienLocal).forEach(cle => {
            const nom = String(cle || '').trim();
            if (!nom) return;
            const val = extraireValeurLogo(ancienLocal[cle]);
            if (val && !Object.prototype.hasOwnProperty.call(imagesParType, nom)) {
                imagesParType[nom] = convertirLienDriveEnImageDirecte(val);
            }
        });
    }

    let ajouts = 0;
    (Array.isArray(baseDonnees) ? baseDonnees : []).forEach(act => {
        const typeNom = String(act?.typeRes || '').trim();
        if (!typeNom) return;

        const existeDeja = Object.keys(imagesParType).some(
            k => normaliserTexteMatiere(k) === normaliserTexteMatiere(typeNom)
        );
        if (existeDeja) return;

        const visuelAct = extraireValeurLogo(act?.visuel || act?.imageSpecifique || '');
        const visuelValide = (visuelAct && !visuelAct.startsWith('#'))
            ? convertirLienDriveEnImageDirecte(visuelAct)
            : (TYPES_DEFAUT[typeNom] || '📘');

        imagesParType[typeNom] = visuelValide;
        ajouts += 1;
    });

    imagesParType = normaliserMapImagesTypes(imagesParType);
    sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType);
    return ajouts;
}

function recupererNumerosEtCouleursEtiquettes() {
    assurerStructurePreparationEtManuels();
    if (!configQuotidien.etiquettesAteliers || typeof configQuotidien.etiquettesAteliers !== 'object') {
        configQuotidien.etiquettesAteliers = {};
    }
    const registre = configQuotidien.etiquettesAteliers;

    const anciennesSources = [
        chargerJSONLocal('cu_etiquettesAteliers_v1', null),
        chargerJSONLocal('etiquettesAteliers', null),
        chargerJSONLocal('couleursEtiquettes', null)
    ];

    anciennesSources.forEach(src => {
        if (!src || typeof src !== 'object') return;
        Object.keys(src).forEach(cle => {
            const entry = src[cle];
            if (!entry) return;
            if (typeof entry === 'string') {
                const hex = normaliserCouleurHexEtiquette(entry);
                if (hex) {
                    registre[cle] = { ...(registre[cle] || {}), couleur: hex };
                }
            } else if (typeof entry === 'object') {
                const num = String(entry.numero || entry.numeroAtelier || entry.num || '').trim();
                const coul = normaliserCouleurHexEtiquette(entry.couleur || entry.couleurEtiquette || entry.bg || entry.color || '');
                registre[cle] = {
                    numero: num || registre[cle]?.numero || '',
                    couleur: coul || registre[cle]?.couleur || ''
                };
            }
        });
    });

    (Array.isArray(baseDonnees) ? baseDonnees : []).forEach(act => {
        if (!act || typeof act !== 'object') return;
        const num = String(
            act.numeroAtelier || act.numAtelier || act.codeAtelier || act.numeroEtiquette || act.numero || ''
        ).trim() || (act.lecon && String(act.lecon).toUpperCase() !== 'INFINI' ? String(act.lecon).trim() : '');

        const coul = normaliserCouleurHexEtiquette(
            act.couleurEtiquette || act.couleurHex || act.couleur || act.etiquetteCouleur || ''
        );

        const cleAct = act.id ? ('ACT||' + act.id) : '';
        const cleNom = (act.matiere || '') + '||' + (act.niveau || '') + '||' + (act.ressource || '');

        if (num || coul) {
            if (cleAct) {
                registre[cleAct] = {
                    numero: num || registre[cleAct]?.numero || '',
                    couleur: coul || registre[cleAct]?.couleur || ''
                };
            }
            if (cleNom.trim() !== '||||') {
                registre[cleNom] = {
                    numero: num || registre[cleNom]?.numero || '',
                    couleur: coul || registre[cleNom]?.couleur || ''
                };
            }
        }
    });

    sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien);
}

function getEtiquetteAtelier(act) {
    if (!act || typeof act !== 'object') return { numero: '', couleur: '' };
    const reg = configQuotidien?.etiquettesAteliers || {};
    const cleAct = act.id ? ('ACT||' + act.id) : '';
    const cleNom = (act.matiere || '') + '||' + (act.niveau || '') + '||' + (act.ressource || '');
    const fromAct = cleAct ? reg[cleAct] : null;
    const fromNom = reg[cleNom];

    const numero = String(
        fromAct?.numero ||
        fromNom?.numero ||
        act.numeroAtelier ||
        act.numAtelier ||
        act.numero ||
        act.codeAtelier ||
        act.atelierNum ||
        (act.lecon && String(act.lecon).toUpperCase() !== 'INFINI' ? act.lecon : '') ||
        ''
    ).trim().replace(/^#+\s*/, '');

    const couleur = normaliserCouleurHexEtiquette(
        fromAct?.couleur ||
        fromNom?.couleur ||
        act.couleurEtiquette ||
        act.couleurHex ||
        act.couleur ||
        ''
    );

    return { numero, couleur };
}

function enregistrerEtiquetteAtelier(act, numero, couleur) {
    assurerStructurePreparationEtManuels();
    if (!configQuotidien.etiquettesAteliers || typeof configQuotidien.etiquettesAteliers !== 'object') {
        configQuotidien.etiquettesAteliers = {};
    }
    const reg = configQuotidien.etiquettesAteliers;
    const numClean = String(numero || '').trim().replace(/^#+\s*/, '');
    const coulClean = normaliserCouleurHexEtiquette(couleur);

    if (act?.id) {
        reg['ACT||' + act.id] = { numero: numClean, couleur: coulClean };
        act.numeroAtelier = numClean;
        if (coulClean) act.couleurEtiquette = coulClean;
    }
    sauvegarderConfigQuotidien();
}

function previsualiserTypeActivite() {
    const nom = (document.getElementById('typeActNom')?.value || 'Type').trim();
    const saisie = (document.getElementById('typeActImage')?.value || '').trim();
    const zone = document.getElementById('apercuTypeActivite');
    if (!zone) return;

    const urlOuEmoji = convertirLienDriveEnImageDirecte(saisie);
    if (!urlOuEmoji) {
        zone.innerHTML = 'Aperçu : <em>aucune image ni emoji</em>';
        return;
    }

    if (estSourceImage(urlOuEmoji)) {
        zone.innerHTML =
            '<div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">' +
                '<img src="' + escHTML(urlOuEmoji) + '" alt="' + escHTML(nom) + '" style="width:32px; height:32px; object-fit:contain; border:1px solid #cbd5e1; border-radius:6px; background:#fff;" ' +
                    'onerror="this.style.display=\'none\'; document.getElementById(\'errApercuDrive\').style.display=\'inline\';" />' +
                '<strong>' + escHTML(nom) + '</strong>' +
                '<span id="errApercuDrive" style="display:none; color:#c0392b; font-size:12px;">⚠️ Image bloquée (vérifier le partage Drive « Tous les utilisateurs disposant du lien »)</span>' +
            '</div>';
    } else {
        zone.innerHTML = 'Aperçu : <span style="font-size:20px;">' + escHTML(urlOuEmoji) + '</span> <strong>' + escHTML(nom) + '</strong>';
    }
}

function enregistrerTypeActivite() {
    const nom = (document.getElementById('typeActNom')?.value || '').trim();
    const saisie = (document.getElementById('typeActImage')?.value || '').trim();
    if (!nom) return showToast('Saisissez un nom de type.', 'error');
    if (!saisie) return showToast('Saisissez un emoji ou un lien image/Drive.', 'error');

    imagesParType = normaliserMapImagesTypes(imagesParType);
    imagesParType[nom] = convertirLienDriveEnImageDirecte(saisie);

    sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType);
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ images: imagesParType });
    }
    postEditGlobal();
    afficherGestionTypesActivites();
    showToast('✅ Type « ' + nom + ' » enregistré.', 'success');
}

function preparerEditionTypeActivite(nomType) {
    const inputNom = document.getElementById('typeActNom');
    const inputImg = document.getElementById('typeActImage');
    if (inputNom) inputNom.value = nomType;
    if (inputImg) inputImg.value = extraireValeurLogo(imagesParType?.[nomType] ?? TYPES_DEFAUT[nomType] ?? '');
    previsualiserTypeActivite();
}

function supprimerTypeActivite(nomType) {
    if (!nomType || !confirm('Supprimer le type « ' + nomType + ' » ?')) return;
    delete imagesParType[nomType];
    sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType);
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ images: imagesParType });
    }
    postEditGlobal();
    afficherGestionTypesActivites();
}

function reinitialiserTypesDefaut() {
    if (!confirm('Restaurer les types d\'activité par défaut ?')) return;
    imagesParType = { ...TYPES_DEFAUT };
    synchroniserTypesDepuisBaseEtStockage();
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ images: imagesParType });
    }
    postEditGlobal();
    afficherGestionTypesActivites();
}

function afficherGestionTypesActivites() {
    const zone = document.getElementById('zoneGestionTypesActivites');
    if (!zone) return;

    const types = getTypesSupportsTries();
    zone.innerHTML =
        '<table class="table-classique">' +
            '<thead><tr><th>Aperçu</th><th>Type</th><th>Source</th><th>Actions</th></tr></thead>' +
            '<tbody>' +
                types.map(t => {
                    const val = convertirLienDriveEnImageDirecte(imagesParType?.[t] ?? TYPES_DEFAUT[t] ?? '');
                    return '<tr>' +
                        '<td>' + rendreLogoTypeSupport(t, 24) + '</td>' +
                        '<td><strong>' + escHTML(t) + '</strong></td>' +
                        '<td><small style="word-break:break-all;">' + escHTML(val) + '</small></td>' +
                        '<td style="white-space:nowrap;">' +
                            '<button type="button" class="filter-btn" onclick="preparerEditionTypeActivite(\'' + escJS(t) + '\')">✏️</button> ' +
                            '<button type="button" class="btn-remove" onclick="supprimerTypeActivite(\'' + escJS(t) + '\')">🗑️</button>' +
                        '</td>' +
                    '</tr>';
                }).join('') +
            '</tbody>' +
        '</table>';
}

function assurerModalGestionType() {
    let modal = document.getElementById('modalGestionType');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'modalGestionType';
    modal.className = 'modal-overlay no-print';
    modal.innerHTML =
        '<div class="modal-card" style="max-width:520px;">' +
            '<h3 style="margin-top:0;">⚙️ Types d\'atelier / support</h3>' +
            '<div class="form-grid" style="margin-bottom:10px;">' +
                '<label>Type existant à modifier :' +
                    '<select id="modalTypeSelectExistant" onchange="chargerTypeDansModal(this.value)"></select>' +
                '</label>' +
                '<label>Nom du type :' +
                    '<input type="text" id="modalTypeNom" placeholder="Ex. Atelier, Anton, Fichier..." />' +
                '</label>' +
            '</div>' +
            '<label style="display:flex; flex-direction:column; gap:4px; font-size:0.84rem; font-weight:600; margin-bottom:10px;">Emoji, image locale ou lien Drive :' +
                '<input type="text" id="modalTypeImage" placeholder="🧩 ou https://drive.google.com/file/d/.../view" oninput="previsualiserModalType()" />' +
            '</label>' +
            '<div id="modalTypeApercu" style="padding:10px; border:1px solid var(--border); border-radius:8px; background:#f8fafc; margin-bottom:12px;"></div>' +
            '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">' +
                '<div style="display:flex; gap:8px;">' +
                    '<button type="button" class="btn-valid" onclick="validerModalType(false)">💾 Enregistrer</button>' +
                    '<button type="button" class="btn-action" onclick="validerModalType(true)">➕ Créer comme nouveau</button>' +
                '</div>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalGestionType\')">Fermer</button>' +
            '</div>' +
        '</div>';
    document.body.appendChild(modal);
    return modal;
}

function chargerTypeDansModal(nomType) {
    const sel = document.getElementById('modalTypeSelectExistant');
    const inpNom = document.getElementById('modalTypeNom');
    const inpImg = document.getElementById('modalTypeImage');
    const cible = nomType || (sel ? sel.value : '');
    if (sel && cible) sel.value = cible;
    if (inpNom) inpNom.value = cible || '';
    if (inpImg) inpImg.value = extraireValeurLogo(imagesParType?.[cible] ?? TYPES_DEFAUT[cible] ?? '');
    previsualiserModalType();
}

function previsualiserModalType() {
    const zone = document.getElementById('modalTypeApercu');
    if (!zone) return;
    const nom = (document.getElementById('modalTypeNom')?.value || 'Type').trim();
    const raw = (document.getElementById('modalTypeImage')?.value || '').trim();
    const converti = convertirLienDriveEnImageDirecte(raw);

    if (!converti) {
        zone.innerHTML = 'Aperçu : <em>aucun logo ni image</em>';
        return;
    }
    if (estSourceImage(converti)) {
        zone.innerHTML =
            '<div style="display:flex; align-items:center; gap:10px;">' +
                '<img src="' + escHTML(converti) + '" alt="' + escHTML(nom) + '" style="width:32px; height:32px; object-fit:contain; border:1px solid #cbd5e1; border-radius:6px; background:#fff;" ' +
                    'onerror="this.style.display=\'none\'; document.getElementById(\'modalTypeErr\').style.display=\'inline\';" />' +
                '<strong>' + escHTML(nom) + '</strong>' +
                '<span id="modalTypeErr" style="display:none; color:#c0392b; font-size:12px;">⚠️ Image inaccessible (vérifier le partage Drive)</span>' +
            '</div>';
    } else {
        zone.innerHTML = 'Aperçu : <span style="font-size:20px;">' + escHTML(converti) + '</span> <strong>' + escHTML(nom) + '</strong>';
    }
}

function ouvrirModalGestionType(idSelectSource) {
    const modal = assurerModalGestionType();
    modal.dataset.sourceSelect = idSelectSource || 'selectTypeRessource';

    const selectSource = document.getElementById(modal.dataset.sourceSelect);
    const typeInitial = selectSource?.value || getTypesSupportsTries()[0] || 'Atelier';

    const selEx = document.getElementById('modalTypeSelectExistant');
    if (selEx) {
        selEx.innerHTML = construireOptionsTypesSupportsHTML(typeInitial);
    }
    chargerTypeDansModal(typeInitial);
    modal.style.display = 'flex';
}

function validerModalType(forcerNouveau) {
    const modal = document.getElementById('modalGestionType');
    if (!modal) return;
    const ancienNom = document.getElementById('modalTypeSelectExistant')?.value || '';
    const nouveauNom = (document.getElementById('modalTypeNom')?.value || '').trim();
    const rawImg = (document.getElementById('modalTypeImage')?.value || '').trim();

    if (!nouveauNom) return showToast('Saisissez un nom de type.', 'error');
    if (!rawImg) return showToast('Saisissez un emoji ou un lien image.', 'error');

    imagesParType = normaliserMapImagesTypes(imagesParType);
    if (!forcerNouveau && ancienNom && ancienNom !== nouveauNom && Object.prototype.hasOwnProperty.call(imagesParType, ancienNom)) {
        delete imagesParType[ancienNom];
        baseDonnees.forEach(a => {
            if (a && a.typeRes === ancienNom) a.typeRes = nouveauNom;
        });
        sauvegarderBase();
    }

    imagesParType[nouveauNom] = convertirLienDriveEnImageDirecte(rawImg);
    sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType);
    if (typeof pousserBranchesFirebase === 'function') {
        pousserBranchesFirebase({ images: imagesParType });
    }

    const idSource = modal.dataset.sourceSelect;
    postEditGlobal();
    if (idSource) {
        const selSource = document.getElementById(idSource);
        if (selSource) selSource.value = nouveauNom;
    }
    afficherGestionTypesActivites();
    fermerModal('modalGestionType');
    showToast('✅ Type « ' + nouveauNom + ' » enregistré.', 'success');
}

function setSousOngletProg(mode) {
    sousOngletProgActif = mode;
    ['periode', 'niveau', 'matrice'].forEach(m => {
        document.getElementById('subProg' + m[0].toUpperCase() + m.slice(1))?.classList.toggle('active', m === mode);
    });
    afficherProgrammation();
}

function imprimerTableauProgrammationPeriode() {
    document.body.classList.add('print-prog-periode');
    window.print();
    setTimeout(() => document.body.classList.remove('print-prog-periode'), 400);
}

function getPeriodesSequence(m, s, acts) {
    const matNorm = String(m || '').trim();
    const seqNorm = String(s || '').trim();
    const k = 'SEQ||' + matNorm + '||' + seqNorm;

    if (programmations && Object.prototype.hasOwnProperty.call(programmations, k)) {
        const rawProg = String(programmations[k] || '').toUpperCase();
        if (rawProg.includes('ANNEE')) return [...PERIODES_LISTE];
        const p = rawProg
            .split(/[+,|/\s]+/)
            .map(normaliserPeriodeToken)
            .filter(x => PERIODES_LISTE.includes(x));
        return [...new Set(p)];
    }

    const out = [];
    (acts || []).forEach(a => {
        if (!a?.periode) return;
        const rawPer = String(a.periode).toUpperCase();
        if (rawPer.includes('ANNEE')) {
            out.push(...PERIODES_LISTE);
        } else {
            out.push(
                ...rawPer
                    .split(/[+,|/\s]+/)
                    .map(normaliserPeriodeToken)
                    .filter(x => PERIODES_LISTE.includes(x))
            );
        }
    });
    return [...new Set(out)];
}

function togglePeriodeSequence(m, s, per) {
    const mn = String(m || '').trim();
    const sn = String(s || '').trim();
    const k = 'SEQ||' + mn + '||' + sn;
    const acts = baseDonnees.filter(a => a && String(a.matiere || '').trim() === mn && (sn === 'Sans séquence' ? !String(a.sequence || '').trim() : activiteAppartientASequence(a, sn)));
    let ps = getPeriodesSequence(mn, sn, acts);
    if (per === 'Non_affecte') ps = [];
    else if (per === 'ANNEE') ps = [...PERIODES_LISTE];
    else if (ps.includes(per)) ps = ps.filter(x => x !== per);
    else ps = [...new Set([...ps, per])].sort((a, b) => PERIODES_LISTE.indexOf(a) - PERIODES_LISTE.indexOf(b));
    if (!ps.length) delete programmations[k];
    else programmations[k] = ps.join('+');
    acts.forEach(a => { a.periode = ps.join('+'); });
    sauvegarderProgrammations();
    sauvegarderBase();
    afficherProgrammation();
    afficherBase();
}

function mettreAJourSyntheseImprimable(per = null, filtreNiveau = null) {
    assurerStructureRepartitionLecons();
    const pAct = per || document.getElementById('selectPeriodeProg')?.value || progPeriodesData?.periodeActiveDash || 'P1';
    const perKey = PERIODES_LISTE.includes(pAct) ? pAct : 'P1';
    const nivKey = filtreNiveau || document.getElementById('selectNiveauProg')?.value || 'Tous';
    const sems = getSemainesPeriode(perKey);
    const groupes = nivKey === 'Tous' ? GROUPES_CLASSE : [nivKey];

    groupes.forEach(grp => {
        const mapRep = configQuotidien?.repartitionLeconsPeriode?.[perKey]?.[grp] || {};
        sems.forEach((_, sIdx) => {
            const slots = getSlotsLeconSemaineEDT(perKey, sIdx, grp);
            JOURS_SEMAINE_PROF.forEach(jour => {
                const pj = assurerPlanQuotidienExiste(perKey, sIdx, grp, jour);
                const ids = slots
                    .filter(sl => sl.jour === jour)
                    .map(sl => decoderTokenLecon(mapRep[sl.cleSlot]).idLecon)
                    .filter(Boolean);
                if (ids.length) pj.lecon1Ids = [...new Set(ids)];
            });
        });
    });

    sauvegarderConfigQuotidien();
    afficherProgrammation();
    showToast('🔄 Synthèse à imprimer mise à jour (' + perKey + ').', 'success');
}

function rendreTableauPeriodeNiveauSemaines(per, filtreNiveau) {
    const sems = getSemainesPeriode(per);
    const niveauxCibles = filtreNiveau === 'Tous' ? GROUPES_CLASSE : [filtreNiveau];
    const lignes = niveauxCibles.map(grp =>
        '<tr><td><strong>👥 ' + grp + '</strong></td>' +
        sems.map((_, sIdx) => {
            const parMat = {};
            JOURS_SEMAINE_PROF.forEach(j => {
                const pj = assurerPlanQuotidienExiste(per, sIdx, grp, j);
                [...(pj.lecon1Ids || []), ...(pj.planIds || [])].forEach(id => {
                    const a = baseDonnees.find(b => b.id === id);
                    if (!a) return;
                    const m = (a.matiere || 'Autre').trim();
                    parMat[m] = parMat[m] || [];
                    if (!parMat[m].includes(a.ressource)) parMat[m].push(a.ressource);
                });
            });
            const c = Object.keys(parMat).length
                ? Object.entries(parMat).map(([m, it]) => '<div style="margin-bottom:3px;"><strong>' + escHTML(m) + ' :</strong> ' + escHTML(it.join(', ')) + '</div>').join('')
                : '<small style="color:#94a3b8;">—</small>';
            return '<td style="min-width:150px; font-size:11.5px;">' + c + '</td>';
        }).join('') +
        '</tr>'
    ).join('');

    return '<div class="card-panel zone-impression-prog">' +
        '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:8px;">' +
            '<h3 style="margin:0;">📋 Synthèse ' + per + ' — Par niveau &amp; par semaine</h3>' +
            '<div class="toolbar-row no-print">' +
                '<button type="button" class="filter-btn" onclick="mettreAJourSyntheseImprimable(\'' + per + '\',\'' + filtreNiveau + '\')">🔄 Mettre à jour la synthèse</button>' +
                '<button type="button" class="btn-valid" onclick="imprimerTableauProgrammationPeriode()">🖨️ Imprimer</button>' +
            '</div>' +
        '</div>' +
        '<div style="overflow-x:auto;"><table class="table-classique"><thead><tr><th>Niveau</th>' + sems.map((_, i) => '<th>S' + (i + 1) + '</th>').join('') + '</tr></thead><tbody>' + lignes + '</tbody></table></div>' +
    '</div>';
}

function afficherAtelierRepartitionLecons(per = null, groupe = null) {
    const cont = document.getElementById('contenuProgrammation');
    if (!cont) return;
    assurerStructureRepartitionLecons();
    assurerStructureExceptionsEtArchives();
    const pAct = per || progPeriodesData?.periodeActiveDash || 'P1';
    const gAct = groupe || configQuotidien?.groupeActif || 'CM1-CM2';
    const matParSeq = getLeconsPrevuesPeriodeParMatiere(pAct, gAct);
    const sems = getSemainesPeriode(pAct);
    const mapRep = configQuotidien?.repartitionLeconsPeriode?.[pAct]?.[gAct] || {};
    const placesMap = getTokensPlacesPeriode(pAct, gAct);
    const nivClass = 'niv-' + String(gAct || 'CP').replace(/[^a-zA-Z0-9-]/g, '');

    let zone = document.getElementById('zoneDragDropLecons');
    if (!zone) {
        zone = document.createElement('div');
        zone.id = 'zoneDragDropLecons';
        zone.className = 'card-panel';
        cont.prepend(zone);
    }

    const listeHTML = matParSeq.map(([matiere, blocs]) =>
        '<div class="dash-card" style="margin-bottom:8px;"><strong>' + escHTML(matiere) + '</strong>' +
        blocs.map(bloc =>
            '<div style="margin-top:6px; padding:6px; border:1px dashed var(--border); border-radius:8px; background:#f8fafc;">' +
                '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">' +
                    '<span style="font-size:12px;"><strong>' + escHTML(bloc.sequence) + '</strong> <span class="badge-count">' + bloc.exercices.length + ' exo</span></span>' +
                    '<button type="button" class="btn-valid" style="padding:2px 8px; font-size:11px;" onclick="ouvrirAjoutRapideAteliersSequence(\'' + escJS(matiere) + '\',\'' + escJS(bloc.sequence) + '\',\'' + escJS(gAct) + '\',\'' + escJS(pAct) + '\')">➕ Ateliers</button>' +
                '</div>' +
                bloc.lecons.map(lec => {
                    const archivee = estLeconArchiveeAnnee(lec.id);
                    if (archivee && !afficherLeconsArchiveesAtelier) return '';
                    if (archivee) {
                        return '<div class="lec-draggable is-archived">🗄️ <span>' + escHTML(lec.ressource) + '</span> <button type="button" class="filter-btn" style="padding:1px 6px; font-size:10px;" onclick="restaurerLeconArchiveeAnnee(\'' + pAct + '\',\'' + gAct + '\',\'' + escJS(lec.id) + '\')">♻️ Restaurer</button></div>';
                    }
                    if (estActiviteInfinie(lec)) {
                        const tok = lec.id + '::1';
                        const r = normaliserRegleInfini(lec);
                        return '<div class="lec-draggable is-infini" draggable="true" ondragstart="event.dataTransfer.setData(\'text/plain\',\'' + escJS(tok) + '\')" onclick="window.__leconSelectionneeClick=\'' + escJS(tok) + '\'; showToast(\'♾️ ' + escJS(lec.ressource) + '\',\'info\');">♾️ <strong>' + escHTML(lec.ressource) + '</strong><span class="lec-infini-badge">Infini</span><div style="font-size:10.5px; color:#0369a1; margin-top:2px;">' + escHTML(r.groupe + ' • ' + r.jours.map(d => d.slice(0, 3)).join(', ') + ' • ' + r.debut + '-' + r.fin) + '</div></div>';
                    }
                    const nbParts = getPartsLeconPeriode(pAct, gAct, lec.id);
                    const out = [];
                    for (let p = 1; p <= nbParts; p++) {
                        const tok = lec.id + '::' + p;
                        const placed = placesMap.has(tok);
                        out.push(
                            '<div class="lec-draggable ' + (placed ? 'is-placed' : '') + '" draggable="true" ' +
                                'ondragstart="event.dataTransfer.setData(\'text/plain\',\'' + escJS(tok) + '\')" ' +
                                'onclick="window.__leconSelectionneeClick=\'' + escJS(tok) + '\'; showToast(\'Sélectionnée : ' + escJS(lec.ressource) + '\',\'info\');">' +
                                '<input type="checkbox" ' + (placed ? 'checked' : '') + ' onclick="event.stopPropagation();" onchange="if(!this.checked)retirerTokenLeconPeriode(\'' + pAct + '\',\'' + gAct + '\',\'' + escJS(tok) + '\');" style="margin-right:4px;" />' +
                                '👩‍🏫 ' + escHTML(lec.ressource) +
                                (nbParts > 1 ? '<span class="lec-part-badge">' + p + '/' + nbParts + '</span>' : '') +
                                (placed ? '<span class="lec-part-badge">Placée</span>' : '') +
                            '</div>'
                        );
                    }
                    return out.join('') +
                        '<div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:5px;">' +
                            '<button type="button" class="filter-btn" style="padding:1px 6px; font-size:10.5px;" onclick="diviserLeconEnDeuxFois(\'' + pAct + '\',\'' + gAct + '\',\'' + escJS(lec.id) + '\')">' + (nbParts >= 2 ? '↩️ 1 bloc' : '✂️ 2 fois') + '</button>' +
                            '<button type="button" class="filter-btn" style="padding:1px 6px; font-size:10.5px;" onclick="decalerLeconPeriodeSuivante(\'' + pAct + '\',\'' + gAct + '\',\'' + escJS(lec.id) + '\')">⏭️ P+1</button>' +
                            '<button type="button" class="filter-btn" style="padding:1px 6px; font-size:10.5px;" onclick="archiverLeconPourAnnee(\'' + pAct + '\',\'' + gAct + '\',\'' + escJS(lec.id) + '\')">🗄️ Archiver</button>' +
                        '</div>';
                }).join('') +
            '</div>'
        ).join('') + '</div>'
    ).join('');

    const tableauHTML =
        '<div style="overflow-x:auto;"><table class="table-classique"><thead><tr>' + sems.map((_, i) => '<th>S' + (i + 1) + '</th>').join('') + '</tr></thead><tbody><tr>' +
        sems.map((_, sIdx) => {
            const slots = getSlotsLeconSemaineEDT(pAct, sIdx, gAct);
            if (!slots.length) return '<td style="color:#94a3b8; font-size:12px;">Aucun créneau</td>';
            return '<td>' + slots.map(sl => {
                const tok = mapRep[sl.cleSlot] || '';
                const decoded = decoderTokenLecon(tok);
                const lec = decoded.idLecon ? baseDonnees.find(b => b.id === decoded.idLecon) : null;
                const estAssignée = Boolean(lec);
                const nbParts = lec && !estActiviteInfinie(lec) ? getPartsLeconPeriode(pAct, gAct, lec.id) : 1;
                const matClass = getClasseCouleurMatiere(sl.matieres, lec);
                const etatClass = estAssignée ? ' is-filled' : ' is-empty';
                const selectHTML =
                    '<select class="slot-select-lecon" onclick="event.stopPropagation();" onchange="placerLeconDansSlotPeriode(\'' + pAct + '\',\'' + gAct + '\',\'' + sl.cleSlot + '\',this.value);">' +
                        construireOptionsSelectLeconsPeriode(pAct, gAct, tok, placesMap) +
                    '</select>';
                return '<div class="slot-drop-lecon ' + matClass + ' ' + nivClass + etatClass + '" ' +
                    'ondragover="event.preventDefault(); this.classList.add(\'drag-over\');" ' +
                    'ondragleave="this.classList.remove(\'drag-over\');" ' +
                    'ondrop="event.preventDefault(); this.classList.remove(\'drag-over\'); this.classList.remove(\'is-empty\'); this.classList.add(\'is-filled\'); placerLeconDansSlotPeriode(\'' + pAct + '\',\'' + gAct + '\',\'' + sl.cleSlot + '\',event.dataTransfer.getData(\'text/plain\'));" ' +
                    'onclick="if(window.__leconSelectionneeClick){ placerLeconDansSlotPeriode(\'' + pAct + '\',\'' + gAct + '\',\'' + sl.cleSlot + '\',window.__leconSelectionneeClick); window.__leconSelectionneeClick=null; }">' +
                    '<div style="font-size:11px; color:#334155; margin-bottom:4px;"><strong>' + sl.jour.slice(0, 3) + '</strong> ' + escHTML(sl.debut) + ' • ' + escHTML(sl.matieres.length ? sl.matieres.join(' / ') : 'Toutes') + '</div>' +
                    selectHTML +
                    (lec
                        ? '<div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-top:4px; font-size:11.5px;">' +
                            '<strong>' + (estActiviteInfinie(lec) ? '♾️ ' : '✅ ') + escHTML(lec.ressource) + (nbParts > 1 ? ' (' + decoded.partIdx + '/' + nbParts + ')' : '') + '</strong>' +
                            '<button type="button" class="btn-remove" style="padding:0 5px; font-size:10px;" onclick="event.stopPropagation(); placerLeconDansSlotPeriode(\'' + pAct + '\',\'' + gAct + '\',\'' + sl.cleSlot + '\',\'\');">×</button>' +
                          '</div>'
                        : '') +
                '</div>';
            }).join('') + '</td>';
        }).join('') +
        '</tr></tbody></table></div>';

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h3 style="margin:0;">🧲 Répartition des leçons — ' + gAct + ' (' + pAct + ')</h3>' +
            '<div class="toolbar-row">' +
                GROUPES_CLASSE.map(g => '<button type="button" class="filter-btn ' + (g === gAct ? 'active' : '') + '" onclick="configQuotidien.groupeActif=\'' + g + '\'; sauvegarderConfigQuotidien(); afficherAtelierRepartitionLecons(\'' + pAct + '\',\'' + g + '\');">' + g + '</button>').join('') +
                '<button type="button" class="filter-btn ' + (afficherLeconsArchiveesAtelier ? 'active' : '') + '" onclick="afficherLeconsArchiveesAtelier=!afficherLeconsArchiveesAtelier; afficherAtelierRepartitionLecons(\'' + pAct + '\',\'' + gAct + '\');">🗄️ Archivées</button>' +
                '<button type="button" class="filter-btn" onclick="appliquerLeconsInfiniesSurAnnee(true)">♾️ Appliquer continus</button>' +
                '<button type="button" class="btn-action" onclick="repartirExercicesEtAteliersAuto(\'' + pAct + '\',\'' + gAct + '\')">🧩 Répartir exercices &amp; ateliers</button>' +
            '</div>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns:300px 1fr; gap:12px; align-items:start;">' +
            '<div style="position:sticky; top:64px; max-height:75vh; overflow-y:auto;">' + (listeHTML || '<div class="empty-state">Aucune leçon.</div>') + '</div>' +
            '<div>' + tableauHTML + '</div>' +
        '</div>';
}

function afficherProgrammation() {
    const cont = document.getElementById('contenuProgrammation');
    if (!cont) return;
    const niv = document.getElementById('selectNiveauProg')?.value || 'Tous';
    const matF = document.getElementById('selectMatiereProg')?.value || 'Toutes';
    const perF = document.getElementById('selectPeriodeProg')?.value || 'Toutes';
    const perA = perF !== 'Toutes' && perF !== 'Non_affecte' ? perF : (progPeriodesData?.periodeActiveDash || 'P1');
    const gA = configQuotidien?.groupeActif || 'CM1-CM2';

    const parMat = {};
    baseDonnees.forEach(a => {
        if (!a) return;
        if (niv !== 'Tous' && !String(a.niveau || '').toUpperCase().includes(niv.toUpperCase())) return;
        const m = String(a.matiere || 'Sans matière').trim();
        if (matF !== 'Toutes' && m !== matF) return;
        const sqs = String(a.sequence || '').split('|').map(x => x.trim()).filter(Boolean);
        (sqs.length ? sqs : ['Sans séquence']).forEach(sq => {
            parMat[m] = parMat[m] || {};
            parMat[m][sq] = parMat[m][sq] || [];
            parMat[m][sq].push(a);
        });
    });

    let html = rendreTableauPeriodeNiveauSemaines(perA, niv);
    Object.keys(parMat).sort().forEach(m => {
        const rows = Object.keys(parMat[m]).sort().map(sq => {
            const acts = parMat[m][sq];
            const ps = getPeriodesSequence(m, sq, acts);
            if (perF !== 'Toutes' && (perF === 'Non_affecte' ? ps.length > 0 : !ps.includes(perF))) return '';
            const pills =
                PERIODES_LISTE.map(p => '<button type="button" class="prog-pill ' + (ps.includes(p) ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(sq) + '\',\'' + p + '\')">' + p + '</button>').join('') +
                '<button type="button" class="prog-pill ' + (ps.length === 5 ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(sq) + '\',\'ANNEE\')">Année</button>';
            return '<tr><td><strong>' + escHTML(sq) + '</strong></td><td>' + acts.length + '</td><td style="white-space:nowrap;">' + pills + '</td></tr>';
        }).filter(Boolean).join('');
        if (rows) html += '<div class="card-panel"><h3>' + escHTML(m) + '</h3><table class="table-classique"><thead><tr><th>Séquence</th><th>Vol.</th><th>Période(s)</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    });

    cont.innerHTML = html;
    afficherAtelierRepartitionLecons(perA, gA);
}

// ==========================================
// PARAMÈTRES : EDT COMPLET, RITUELS & THÈMES
// ==========================================
function afficherEdtParams() {
    const z = document.getElementById('zoneEdtParams');
    if (!z) return;
    assurerStructureConfigEtPeriodes();
    const jActif = configQuotidien.jourActif || 'Lundi';
    const mats = getMatieresReellesBase();

    z.innerHTML =
        '<div class="toolbar-row" style="margin-bottom:10px;">' +
            JOURS_SEMAINE_PROF.map(j => '<button type="button" class="filter-btn ' + (j === jActif ? 'active' : '') + '" onclick="configQuotidien.jourActif=\'' + j + '\'; sauvegarderConfigQuotidien(); afficherEdtParams();">' + j + '</button>').join('') +
            '<button type="button" class="filter-btn" style="margin-left:auto;" onclick="copierJourneeEDTVersAutreJour(\'' + jActif + '\',\'' + JOURS_SEMAINE_PROF[(JOURS_SEMAINE_PROF.indexOf(jActif) + 1) % 4] + '\',true)">📋 Copier jour suivant</button>' +
            '<button type="button" class="btn-remove" onclick="reinitialiserJourEDT(\'' + jActif + '\')">♻️ Reset</button>' +
        '</div>' +
        GROUPES_CLASSE.map(g => {
            const gS = g.replace(/[^a-zA-Z0-9]/g, '_');
            const slots = configQuotidien.edtParJourNiveau[jActif][g] || [];
            return '<div class="dash-card" style="margin-bottom:10px;">' +
                '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-bottom:6px;">' +
                    '<strong>👥 ' + g + '</strong>' +
                    '<div class="toolbar-row">' +
                        '<select id="selCJ_' + gS + '">' + JOURS_SEMAINE_PROF.filter(j => j !== jActif).map(j => '<option value="' + j + '">→ ' + j + '</option>').join('') + '</select>' +
                        '<button type="button" class="filter-btn" onclick="copierCreneauxNiveauVersJour(\'' + jActif + '\',\'' + g + '\',document.getElementById(\'selCJ_' + gS + '\').value,true)">📋 Jour</button>' +
                        '<select id="selCG_' + gS + '">' + GROUPES_CLASSE.filter(x => x !== g).map(x => '<option value="' + x + '">→ ' + x + '</option>').join('') + '</select>' +
                        '<button type="button" class="filter-btn" onclick="copierCreneauxNiveauVersNiveau(\'' + jActif + '\',\'' + g + '\',document.getElementById(\'selCG_' + gS + '\').value,true)">📋 Niv.</button>' +
                        '<button type="button" class="btn-valid" onclick="ajouterCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\')">➕</button>' +
                    '</div>' +
                '</div>' +
                slots.map(s => {
                    const sn = normaliserSlotEDTJourNiveau(s);
                    return '<div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; padding:5px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:4px; background:#f8fafc;">' +
                        '<input style="width:60px;" value="' + escHTML(sn.debut) + '" onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'debut\',this.value)" />' +
                        '<input style="width:60px;" value="' + escHTML(sn.fin) + '" onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'fin\',this.value)" />' +
                        '<select onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'phase\',this.value); afficherEdtParams();">' +
                            PHASES_EDT_CLASSE.map(p => '<option value="' + p.key + '" ' + (sn.phase === p.key ? 'selected' : '') + '>' + p.label + '</option>').join('') +
                        '</select>' +
                        '<label style="font-size:12px;"><input type="checkbox" ' + (sn.alternanceOu ? 'checked' : '') + ' onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'alternanceOu\',this.checked); afficherEdtParams();" /> ou</label>' +
                        (sn.alternanceOu
                            ? '<select onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'phaseAlt\',this.value);">' + PHASES_EDT_CLASSE.map(p => '<option value="' + p.key + '" ' + (sn.phaseAlt === p.key ? 'selected' : '') + '>' + p.label + '</option>').join('') + '</select>' +
                              '<select onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'groupeMiroir\',this.value);"><option value="AUTO">vs Auto</option>' + GROUPES_CLASSE.filter(x => x !== g).map(x => '<option value="' + x + '" ' + (sn.groupeMiroir === x ? 'selected' : '') + '>vs ' + x + '</option>').join('') + '</select>'
                            : '') +
                        '<div style="display:flex; flex-wrap:wrap; gap:3px; flex:1;">' +
                            mats.map(m => '<button type="button" class="prog-pill ' + (sn.matieres.includes(m) ? 'active' : '') + '" onclick="toggleMatiereCreneauEDT(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'' + escJS(m) + '\')">' + escHTML(m) + '</button>').join('') +
                        '</div>' +
                        '<button type="button" class="btn-remove" onclick="supprimerCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\')">🗑️</button>' +
                    '</div>';
                }).join('') +
            '</div>';
        }).join('');
}

function afficherTableauRituelsJourNiveau() {
    const z = document.getElementById('zoneTableauRituels');
    if (!z) return;
    const banque = configQuotidien?.banqueRituels || [];
    z.innerHTML =
        '<h3>🌅 Banque de rituels</h3>' +
        '<div class="toolbar-row" style="margin-bottom:10px;">' +
            '<input id="inpBanqueRituelLabel" placeholder="Nouveau rituel…" style="flex:1; min-width:180px;" />' +
            GROUPES_CLASSE.map(g => '<label><input type="checkbox" class="cb-banque-rit-groupe" value="' + g + '" checked> ' + g + '</label>').join('') +
            JOURS_SEMAINE_PROF.map(j => '<label><input type="checkbox" class="cb-banque-rit-jour" value="' + j + '"> ' + j.slice(0, 3) + '</label>').join('') +
            '<button type="button" class="btn-valid" onclick="ajouterRituelBanque()">➕</button>' +
        '</div>' +
        '<table class="table-classique"><thead><tr><th>Rituel</th><th>Niveaux</th><th>Jours</th><th>Ordre</th></tr></thead><tbody>' +
        banque.map((r, i) =>
            '<tr><td><strong>' + escHTML(r.label) + '</strong></td>' +
            '<td>' + GROUPES_CLASSE.map(g => '<button type="button" class="prog-pill ' + (r.groupes.includes(g) ? 'active' : '') + '" onclick="toggleGroupeRituelBanque(\'' + r.id + '\',\'' + g + '\')">' + g + '</button>').join('') + '</td>' +
            '<td>' + JOURS_SEMAINE_PROF.map(j => '<button type="button" class="prog-pill ' + (r.jours.includes(j) ? 'active' : '') + '" onclick="toggleJourRituelBanque(\'' + r.id + '\',\'' + j + '\')">' + j.slice(0, 3) + '</button>').join('') + '</td>' +
            '<td><button type="button" class="filter-btn" ' + (i === 0 ? 'disabled' : '') + ' onclick="deplacerRituelBanque(\'' + r.id + '\',-1)">↑</button> ' +
            '<button type="button" class="filter-btn" ' + (i === banque.length - 1 ? 'disabled' : '') + ' onclick="deplacerRituelBanque(\'' + r.id + '\',1)">↓</button> ' +
            '<button type="button" class="btn-remove" onclick="supprimerRituelBanque(\'' + r.id + '\')">🗑️</button></td></tr>'
        ).join('') +
        '</tbody></table>';
}

function genererCanvasEmojisDataURI(emojis) {
    try {
        const c = document.createElement('canvas');
        c.width = 260;
        c.height = 260;
        const ctx = c.getContext('2d');
        ctx.font = '24px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        [[28, 48], [160, 62], [95, 138], [218, 165], [46, 224], [165, 226]].forEach(([x, y], i) => {
            ctx.fillText(emojis[i % emojis.length] || '✏️', x, y);
        });
        return c.toDataURL('image/png');
    } catch {
        return '';
    }
}

function appliquerModeMotif(mode) {
    const m = ['dessins', 'emojis', 'mixte', 'aucun'].includes(mode) ? mode : 'dessins';
    localStorage.setItem(STORAGE_KEYS.MOTIF, m);
    document.body.classList.remove('motif-dessins', 'motif-emojis', 'motif-mixte', 'motif-aucun');
    document.body.classList.add('motif-' + m);
    document.querySelectorAll('[data-motif]').forEach(b => b.classList.toggle('active', b.getAttribute('data-motif') === m));
    const th = THEMES_SAISONNIERS.find(t => t.id === (localStorage.getItem(STORAGE_KEYS.THEME) || 'classique')) || THEMES_SAISONNIERS[0];
    const decor = document.getElementById('fondEmojisDecor');
    if (decor) {
        const u = (m === 'emojis' || m === 'mixte') ? genererCanvasEmojisDataURI(th.emojis) : '';
        decor.style.backgroundImage = u ? 'url("' + u + '")' : 'none';
    }
}

function afficherGrilleThemes() {
    const z = document.getElementById('grilleThemesSaisonniers');
    if (!z) return;
    const act = localStorage.getItem(STORAGE_KEYS.THEME) || 'classique';
    z.innerHTML = THEMES_SAISONNIERS.map(t =>
        '<button type="button" class="theme-card ' + (act === t.id ? 'active' : '') + '" onclick="appliquerThemeVisuel(\'' + t.id + '\')">' +
            '<strong>' + t.label + '</strong>' +
            '<div style="font-size:12px; color:#64748b;">' + t.desc + '</div>' +
            '<div>' + t.emojis.join(' ') + '</div>' +
        '</button>'
    ).join('');
}

function appliquerThemeVisuel(t) {
    const theme = t || 'classique';
    const motif = localStorage.getItem(STORAGE_KEYS.MOTIF) || 'dessins';
    document.body.className = (theme === 'classique' ? '' : ('theme-' + theme)) + ' motif-' + motif;
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
    const sel = document.getElementById('selectThemeHeader');
    if (sel) sel.value = theme;
    appliquerModeMotif(motif);
    afficherGrilleThemes();
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ theme });
}

// ==========================================
// PASTILLES ATELIER (MATIÈRE x NIVEAU + ÉTIQUETTE + LOGO + N° + PAGE) & IMPRESSION 4/A4
// ==========================================
function extraireNumeroAtelier(act) {
    if (!act || typeof act !== 'object') return '';
    const etiq = getEtiquetteAtelier(act);
    if (etiq.numero) return etiq.numero;

    const texte = String(act.ressource || act.competence || '');
    const match = texte.match(/(?:atelier|n°|no|num|#)\s*[-:.]?\s*([a-z0-9]+)/i);
    return match && match[1] ? match[1].trim() : '';
}

function normaliserNiveauAtelier(act) {
    const raw = String(act?.niveau || '').toUpperCase();
    if (raw.includes('CM1') && raw.includes('CM2')) return 'CM1-CM2';
    if (raw.includes('CM1-CM2')) return 'CM1-CM2';
    if (raw.includes('CM2')) return 'CM2';
    if (raw.includes('CM1')) return 'CM1';
    if (raw.includes('CE2')) return 'CE2';
    if (raw.includes('CE1')) return 'CE1';
    if (raw.includes('CP')) return 'CP';
    return 'DEFAULT';
}

function getClasseCouleurAtelierMatiereNiveau(act) {
    const matClass = getClasseCouleurMatiere([act?.matiere || ''], act);
    const niv = normaliserNiveauAtelier(act);
    return matClass + ' niv-atelier-' + niv;
}

function rendreLogoMatiere(matiere, taillePx = 15) {
    const cible = normaliserTexteMatiere(matiere);
    if (!cible) return '';
    const cleTrouvee = Object.keys(imagesParType || {}).find(
        k => normaliserTexteMatiere(k) === cible
    );
    if (cleTrouvee) {
        return rendreLogoTypeSupport(cleTrouvee, taillePx);
    }
    if (cible.includes('math') || cible.includes('calcul') || cible.includes('numer') || cible.includes('geom')) {
        return '<span style="margin-right:2px;">📐</span>';
    }
    if (cible.includes('franc') || cible.includes('gram') || cible.includes('conj') || cible.includes('ortho') || cible.includes('lect')) {
        return '<span style="margin-right:2px;">📖</span>';
    }
    if (cible.includes('scien') || cible.includes('vivant') || cible.includes('techno')) {
        return '<span style="margin-right:2px;">🔬</span>';
    }
    if (cible.includes('hist') || cible.includes('geo') || cible.includes('emc')) {
        return '<span style="margin-right:2px;">🗺️</span>';
    }
    return '';
}

function rendreBadgeAtelierComplet(act, tailleLogoPx = 16) {
    if (!act) return '';
    const couleurClass = getClasseCouleurAtelierMatiereNiveau(act);
    const logoMatiereHTML = rendreLogoMatiere(act.matiere, tailleLogoPx);
    const logoSupportHTML = rendreLogoTypeSupport(act.typeRes, tailleLogoPx);
    const etiq = getEtiquetteAtelier(act);
    const numAtelier = extraireNumeroAtelier(act);
    const numHTML = numAtelier
        ? '<span class="atelier-chip-num">#' + escHTML(numAtelier) + '</span>'
        : '';

    const styleAttr = etiq.couleur
        ? ' style="background:' + escHTML(etiq.couleur) + '22; border-color:' + escHTML(etiq.couleur) + '; border-left:4px solid ' + escHTML(etiq.couleur) + ';"'
        : '';

    return '<span class="atelier-chip ' + couleurClass + '"' + styleAttr + '>' +
        logoMatiereHTML +
        logoSupportHTML +
        numHTML +
        '<span>' + escHTML(act.ressource || act.competence || 'Atelier') + '</span>' +
    '</span>';
}

function extrairePageExercicePourEleve(act, el) {
    if (!act || typeof act !== 'object') return '';
    const niv = getNiveauParcoursEleve(el);
    const candidats = niv === 1
        ? [act.refNiv1, act.varianteJaune, act.pageNiv1, act.refNiv2, act.pageManuel]
        : (niv === 3
            ? [act.refNiv3, act.pageOrange, act.refNiv2, act.pageManuel, act.refNiv1]
            : [act.refNiv2, act.pageManuel, act.refNiv1, act.refNiv3]);

    for (let i = 0; i < candidats.length; i += 1) {
        const val = String(candidats[i] ?? '').trim();
        if (val) return val;
    }
    return '';
}

function rendreBadgePageExercice(act, el) {
    const pageTxt = extrairePageExercicePourEleve(act, el);
    if (!pageTxt) return '';
    const label = /^p\.?\s*\d/i.test(pageTxt) ? pageTxt : ('p. ' + pageTxt);
    return '<span class="atelier-page-badge">' + escHTML(label) + '</span>';
}

function genererHtmlFicheQuotidienneEleve(el, per, semIdx, j) {
    assurerStructureEleve(el);
    const g = getGroupeClassePourNiveau(el.niveau);
    const niv = getNiveauParcoursEleve(el);
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const lim = getLimitePlanApresRecre(per, semIdx, g, niv);
    const rits = getRituelsTableauJourNiveau(g, j);

    const leconsPlaceesJour = (pj.lecon1Ids || []).map(id => baseDonnees.find(b => b.id === id)).filter(Boolean);
    const fichiersInfinisJour = leconsPlaceesJour
        .map(lec => lec.fichierAssocieId ? baseDonnees.find(b => b.id === lec.fichierAssocieId) : null)
        .filter(fich => fich && activiteCompatiblePourEleveStrict(fich, el) && !eleveEstDispenseInfini(el, fich.id));

    const rendreStrict = (ids, maxItems = null) => {
        if (!Array.isArray(ids) || !ids.length) return '<div style="color:#94a3b8;">—</div>';
        let items = ids
            .map(id => baseDonnees.find(b => b.id === id))
            .filter(a => a && activiteCompatiblePourEleveStrict(a, el));
        if (maxItems !== null) items = items.slice(0, maxItems);
        if (!items.length) return '<div style="color:#94a3b8;">—</div>';

        return items.map(a => {
            const rep = getCompteurRepetition(g, a.id);
            return '<div style="margin-bottom:3px; display:flex; align-items:center; flex-wrap:wrap; gap:4px;">' +
                '<span>☐</span>' +
                rendreBadgeAtelierComplet(a, 16) +
                rendreBadgePageExercice(a, el) +
                (!estActiviteInfinie(a) && rep > 1 ? ' <em>(×' + rep + ')</em>' : '') +
            '</div>';
        }).join('');
    };

    const htmlInfinis = fichiersInfinisJour
        .map(f =>
            '<div style="margin-bottom:3px; display:flex; align-items:center; flex-wrap:wrap; gap:4px;">' +
                '<span>☐</span>' +
                rendreBadgeAtelierComplet(f, 16) +
                rendreBadgePageExercice(f, el) +
                ' <span class="lec-infini-badge">♾️</span>' +
            '</div>'
        )
        .join('');

    return '<div class="fiche-quotidienne-card" style="border:1.5px solid #1b4f72; border-radius:8px; padding:8px 10px; background:#fff; display:flex; flex-direction:column; justify-content:space-between; height:100%;">' +
        '<div>' +
            '<div style="display:flex; justify-content:space-between; border-bottom:1.5px solid #1b4f72; padding-bottom:4px; margin-bottom:5px;">' +
                '<strong>' + escHTML(el.nom) + '</strong>' +
                '<span>(' + escHTML(el.niveau) + ' • ' + getLabelParcoursNiveau(niv) + ')</span>' +
                '<span>' + escHTML(j) + '</span>' +
            '</div>' +
            (rits.length
                ? '<div style="margin-bottom:4px; padding:3px 6px; background:#fef9e7; border:1px solid #f1c40f; border-radius:4px;"><strong>🌅 Rituels :</strong> ' + rits.map(r => '☐ ' + escHTML(r.label)).join(' &nbsp; ') + '</div>'
                : '') +
            '<div style="margin-bottom:4px;"><strong style="color:#1b4f72;">👩‍🏫 Leçons :</strong>' + rendreStrict(pj.lecon1Ids) + '</div>' +
            '<div style="margin-bottom:5px;"><strong style="color:#1e6f50;">🎲 Jeux, Anton &amp; Ateliers :</strong>' + rendreStrict(pj.autonomie1Ids) + '</div>' +
            '<div style="margin:6px 0; padding:3px 8px; text-align:center; font-weight:700; font-size:.82em; background:#f1f5f9; border-top:1px dashed #64748b; border-bottom:1px dashed #64748b; border-radius:4px;">☕ Récréation</div>' +
            '<div><strong style="color:#7d6608;">✏️ Exercices, Fichiers &amp; Évaluations :</strong>' + htmlInfinis + rendreStrict(pj.planIds, lim) + '</div>' +
        '</div>' +
        '<div style="border-top:1px dashed #cbd5e1; padding-top:3px; font-size:.78em; color:#64748b; display:flex; justify-content:space-between;"><span>Bilan : 😊 &nbsp; 😐</span><span>Signature :</span></div>' +
    '</div>';
}

function rafraichirFicheImpression() {
    const z = document.getElementById('zoneFichesImpression');
    if (!z) return;
    const per = progPeriodesData?.periodeActiveDash || 'P1';
    const semIdx = parseInt(progPeriodesData?.semaineIndexDash, 10) || 0;
    const j = configQuotidien?.jourActif || 'Lundi';
    const d = getDateISODuCreneau(per, semIdx, j);
    const sel = document.getElementById('selectEleveImpression')?.value || 'TOUS_ELEVES';

    let pres = getElevesTries(false).filter(e => !estEleveAbsentCeJour(e, d, j, 'matin'));
    if (sel.startsWith('GROUPE_')) pres = pres.filter(e => getGroupeClassePourNiveau(e.niveau) === sel.replace('GROUPE_', ''));
    else if (sel !== 'TOUS_ELEVES') pres = pres.filter(e => e.id === sel);

    if (!pres.length) {
        z.innerHTML = '<div class="empty-state">Aucun élève présent.</div>';
        return;
    }

    let html = '';
    for (let i = 0; i < pres.length; i += 4) {
        html += '<div class="plan-eleve-page" style="display:grid; grid-template-columns:1fr 1fr; grid-template-rows:1fr 1fr; gap:6mm; height:278mm; font-size:' + (parseFloat(configImpression.taillePolice) || 11) + 'pt;">' +
            pres.slice(i, i + 4).map(e => genererHtmlFicheQuotidienneEleve(e, per, semIdx, j)).join('') +
        '</div>';
    }
    z.innerHTML = html;
}

function changementEleveImpression() {
    rafraichirFicheImpression();
}

function modifierTaillePoliceImpression(d) {
    const i = document.getElementById('printInputTaillePolice');
    if (!i) return;
    i.value = Math.max(6, Math.min(22, (parseFloat(i.value) || 11) + d));
    sauvegarderConfigImpression();
}

function getNiveauxCochesFormulaire(sel = '.cb-niveau-form') {
    return Array.from(document.querySelectorAll(sel + ':checked')).map(c => c.value);
}

function gererCocheEstLeconSimple(c) {
    const s = document.getElementById('selectTypeRessource');
    if (c && s) s.value = 'Leçon';
}

function ajouterTagSequenceSimple() {
    const i = document.getElementById('inputSequencePickerSimple');
    if (i?.value.trim()) {
        tagsSeqSimpleTemp.push(i.value.trim());
        i.value = '';
        rendreTagsFormulaireSimple();
    }
}

function ajouterTagCompetenceSimple() {
    const i = document.getElementById('inputCompetencePickerSimple');
    if (i?.value.trim()) {
        tagsCompSimpleTemp.push(i.value.trim());
        i.value = '';
        rendreTagsFormulaireSimple();
    }
}

function rendreTagsFormulaireSimple() {
    const s = document.getElementById('tagsSequencesSimple');
    const c = document.getElementById('tagsCompetencesSimple');
    if (s) s.innerHTML = tagsSeqSimpleTemp.map((t, i) => '<span class="seq-tag-pill">' + escHTML(t) + ' <span class="comp-tag-remove" onclick="tagsSeqSimpleTemp.splice(' + i + ',1); rendreTagsFormulaireSimple();">×</span></span>').join('');
    if (c) c.innerHTML = tagsCompSimpleTemp.map((t, i) => '<span class="comp-tag-pill">' + escHTML(t) + ' <span class="comp-tag-remove" onclick="tagsCompSimpleTemp.splice(' + i + ',1); rendreTagsFormulaireSimple();">×</span></span>').join('');
}

function editerActiviteBase(id) {
    const a = baseDonnees.find(x => x.id === id);
    if (!a) return;
    idEditionBase = id;
    document.getElementById('inputMatiere').value = a.matiere || '';
    document.getElementById('inputLecon').value = extraireNumeroAtelier(a) || a.lecon || '';
    document.getElementById('inputRessource').value = a.ressource || '';
    document.getElementById('selectTypeRessource').value = a.typeRes || 'Atelier';
    document.getElementById('selectPeriodeForm').value = a.periode || '';
    document.getElementById('inputVarianteJaune').value = a.refNiv1 || '';
    document.getElementById('inputPageManuel').value = a.refNiv2 || '';
    document.getElementById('inputPageOrange').value = a.refNiv3 || '';
    document.getElementById('cbEstLecon').checked = Boolean(a.estLecon);
    const n = (a.niveau || '').toUpperCase();
    document.querySelectorAll('.cb-niveau-form').forEach(cb => { cb.checked = n.includes(cb.value); });
    tagsSeqSimpleTemp = (a.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
    tagsCompSimpleTemp = (a.competence || '').split('|').map(s => s.trim()).filter(Boolean);
    rendreTagsFormulaireSimple();
    const b = document.getElementById('btnAnnulerEditionBase');
    if (b) b.style.display = 'inline-block';
}

function annulerEditionBase() {
    idEditionBase = null;
    const b = document.getElementById('btnAnnulerEditionBase');
    if (b) b.style.display = 'none';
    tagsSeqSimpleTemp = [];
    tagsCompSimpleTemp = [];
    rendreTagsFormulaireSimple();
}

function enregistrerActiviteBase() {
    const inp = document.getElementById('inputRessource');
    const r = (inp?.value || '').trim();
    const comp = tagsCompSimpleTemp.join(' | ');
    const seq = tagsSeqSimpleTemp.join(' | ') || (document.getElementById('inputSequencePickerSimple')?.value || '').trim();
    if (!r && !comp) return showToast('Intitulé requis.', 'error');
    const nivs = getNiveauxCochesFormulaire('.cb-niveau-form');
    const codeOuNum = (document.getElementById('inputLecon')?.value || '').trim();
    const estLec = Boolean(document.getElementById('cbEstLecon')?.checked);
    const obj = {
        id: idEditionBase || ('act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5)),
        matiere: (document.getElementById('inputMatiere')?.value || '').trim(),
        sequence: seq,
        lecon: codeOuNum,
        numeroAtelier: estLec ? '' : codeOuNum,
        competence: comp,
        ressource: r || comp,
        typeRes: document.getElementById('selectTypeRessource')?.value || 'Atelier',
        refNiv1: (document.getElementById('inputVarianteJaune')?.value || '').trim(),
        refNiv2: (document.getElementById('inputPageManuel')?.value || '').trim(),
        refNiv3: (document.getElementById('inputPageOrange')?.value || '').trim(),
        periode: document.getElementById('selectPeriodeForm')?.value || '',
        niveau: (nivs.length ? nivs : ['CP']).join(', '),
        estLecon: estLec
    };
    if (idEditionBase) {
        const i = baseDonnees.findIndex(x => x.id === idEditionBase);
        if (i > -1) baseDonnees[i] = obj;
        else baseDonnees.push(obj);
    } else {
        baseDonnees.push(obj);
    }
    if (!estLec && codeOuNum) {
        enregistrerEtiquetteAtelier(obj, codeOuNum, '');
    }
    if (inp) inp.value = '';
    annulerEditionBase();
    sauvegarderBase();
    postEditGlobal();
    showToast('✅ Activité enregistrée.', 'success');
}

function ajouterLigneLotTableau(nbLignes = 1) {
    const tbody = document.getElementById('tbodyCreationLot');
    if (!tbody) return;
    const typeDefaut = document.getElementById('lotTypeRes')?.value || getTypesSupportsTries()[0] || 'Atelier';
    const total = Math.max(1, parseInt(nbLignes, 10) || 1);

    for (let i = 0; i < total; i++) {
        const tr = document.createElement('tr');
        tr.className = 'ligne-creation-lot';
        tr.innerHTML =
            '<td><input type="text" class="lot-col-num" placeholder="Ex. 12" style="width:100%;" /></td>' +
            '<td><input type="text" class="lot-col-nom" placeholder="Nom de l\'activité" style="width:100%;" /></td>' +
            '<td><input type="text" class="lot-col-n1" placeholder="Réf. Niv. 1" style="width:100%;" /></td>' +
            '<td><input type="text" class="lot-col-n2" placeholder="Réf. Niv. 2" style="width:100%;" /></td>' +
            '<td><input type="text" class="lot-col-n3" placeholder="Réf. Niv. 3" style="width:100%;" /></td>' +
            '<td><select class="lot-col-type" style="width:100%;">' + construireOptionsTypesSupportsHTML(typeDefaut) + '</select></td>' +
            '<td style="text-align:center;"><button type="button" class="btn-remove" style="padding:2px 6px;" onclick="supprimerLigneLotTableau(this)">✖</button></td>';
        tbody.appendChild(tr);
    }
}

function supprimerLigneLotTableau(btn) {
    const tr = btn?.closest('tr');
    if (tr && tr.parentNode) {
        tr.parentNode.removeChild(tr);
    }
    const tbody = document.getElementById('tbodyCreationLot');
    if (tbody && !tbody.querySelector('tr')) {
        ajouterLigneLotTableau(3);
    }
}

function creerActivitesEnLot() {
    const mat = (document.getElementById('lotMatiere')?.value || '').trim();
    const seq = (document.getElementById('lotSequence')?.value || '').trim();
    const per = document.getElementById('lotPeriode')?.value || '';
    const estLec = Boolean(document.getElementById('cbLotEstLecon')?.checked);
    const nivs = Array.from(document.querySelectorAll('.cb-niveau-lot:checked')).map(c => c.value);
    const lignesDOM = Array.from(document.querySelectorAll('#tbodyCreationLot tr.ligne-creation-lot'));

    const nouvelles = [];
    lignesDOM.forEach((tr, i) => {
        const nom = (tr.querySelector('.lot-col-nom')?.value || '').trim();
        if (!nom) return;

        const numAtelier = (tr.querySelector('.lot-col-num')?.value || '').trim();
        const refNiv1 = (tr.querySelector('.lot-col-n1')?.value || '').trim();
        const refNiv2 = (tr.querySelector('.lot-col-n2')?.value || '').trim();
        const refNiv3 = (tr.querySelector('.lot-col-n3')?.value || '').trim();
        const typeLigne = tr.querySelector('.lot-col-type')?.value || document.getElementById('lotTypeRes')?.value || 'Atelier';

        const actObj = {
            id: 'act_lot_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 5),
            matiere: mat,
            sequence: seq,
            lecon: numAtelier,
            numeroAtelier: estLec ? '' : numAtelier,
            competence: seq,
            ressource: nom,
            typeRes: estLec ? 'Leçon' : typeLigne,
            refNiv1: refNiv1,
            refNiv2: refNiv2,
            refNiv3: refNiv3,
            periode: per,
            niveau: (nivs.length ? nivs : ['CP']).join(', '),
            estLecon: estLec
        };
        if (!estLec && numAtelier) {
            enregistrerEtiquetteAtelier(actObj, numAtelier, '');
        }
        nouvelles.push(actObj);
    });

    if (!nouvelles.length) {
        return showToast('Remplissez au moins un nom d’activité dans le tableau.', 'error');
    }

    baseDonnees.push(...nouvelles);

    if (per && seq) {
        programmations['SEQ||' + mat + '||' + seq] = per;
        sauvegarderProgrammations();
    }

    const tbody = document.getElementById('tbodyCreationLot');
    if (tbody) {
        tbody.innerHTML = '';
        ajouterLigneLotTableau(3);
    }

    sauvegarderBase();
    postEditGlobal();
    showToast('✅ ' + nouvelles.length + ' activité(s) ajoutée(s).', 'success');
}

function supprimerActiviteBase(id) {
    baseDonnees = baseDonnees.filter(a => a.id !== id);
    sauvegarderBase();
    postEditGlobal();
}

function filtrerBaseMatiere(v) {
    filtreMatiereBase = v || 'Toutes';
    afficherBase();
}

function filtrerBaseSequence(v) {
    filtreSequenceBase = v || 'Toutes';
    afficherBase();
}

function filtrerBaseType(v) {
    filtreTypeBase = v || 'Tous';
    afficherBase();
}

function cocherToutBase(c) {
    document.querySelectorAll('.cb-row-base').forEach(x => { x.checked = c; });
    majBarreActionGroupeeBase();
}

function majBarreActionGroupeeBase() {
    const n = document.querySelectorAll('.cb-row-base:checked').length;
    const e = document.getElementById('nbAteliersCochesBase');
    const b = document.getElementById('barreActionGroupeeBase');
    if (e) e.textContent = n;
    if (b) b.style.display = n ? 'block' : 'none';
}

function supprimerSelectionGroupeeBase() {
    const ids = Array.from(document.querySelectorAll('.cb-row-base:checked')).map(c => c.value);
    baseDonnees = baseDonnees.filter(a => !ids.includes(a.id));
    sauvegarderBase();
    postEditGlobal();
}

function afficherBase() {
    const tb = document.getElementById('tableBaseDonnees');
    if (!tb) return;
    const r = (document.getElementById('inputRechercheBase')?.value || '').trim().toLowerCase();
    const g = configQuotidien?.groupeActif || 'CM1-CM2';
    const fs = baseDonnees.filter(a =>
        (filtreNiveauBase === 'Tous' || (a.niveau || '').includes(filtreNiveauBase)) &&
        (filtreMatiereBase === 'Toutes' || (a.matiere || '') === filtreMatiereBase) &&
        (filtreSequenceBase === 'Toutes' || activiteAppartientASequence(a, filtreSequenceBase)) &&
        (filtreTypeBase === 'Tous' || (a.typeRes || '') === filtreTypeBase) &&
        (!r || JSON.stringify(a).toLowerCase().includes(r))
    );
    const cpt = document.getElementById('compteurBaseAffichee');
    if (cpt) cpt.textContent = fs.length;
    tb.innerHTML = fs.slice(0, 300).map(a =>
        '<tr>' +
            '<td><input type="checkbox" class="cb-row-base" value="' + a.id + '" onchange="majBarreActionGroupeeBase()" /></td>' +
            '<td>' + escHTML(a.niveau || '') + '</td>' +
            '<td>' + escHTML(a.periode || programmations[a.id] || '') + '</td>' +
            '<td>' + escHTML(a.matiere || '') + '</td>' +
            '<td>' + escHTML(a.competence || '') + '</td>' +
            '<td>' + rendreBadgeAtelierComplet(a, 14) + (estActiviteInfinie(a) ? ' <span class="lec-infini-badge">♾️</span>' : '') + '</td>' +
            '<td>' + escHTML(a.typeRes || '') + '</td>' +
            '<td>×' + getCompteurRepetition(g, a.id) + '</td>' +
            '<td style="white-space:nowrap;">' +
                '<button type="button" class="filter-btn" style="padding:2px 6px;" onclick="editerActiviteBase(\'' + a.id + '\')">✏️</button> ' +
                '<button type="button" class="btn-remove" style="padding:2px 6px;" onclick="supprimerActiviteBase(\'' + a.id + '\')">🗑️</button>' +
            '</td>' +
        '</tr>'
    ).join('');
}

function toggleAfficherArchives() {
    afficherArchivesDash = !afficherArchivesDash;
    rafraichirDashboard();
}

function viderArchives() {
    archivesEleves = [];
    sauvegarderArchives();
    rafraichirDashboard();
}

function rafraichirDashboard() {
    afficherInterfacePlansQuotidiens();
    const btnArch = document.getElementById('btnToggleArchivesDash');
    if (btnArch) btnArch.textContent = afficherArchivesDash ? '🙈 Masquer archives' : '👁️ Voir archives';
    const c = document.getElementById('dashboardContent');
    if (!c) return;
    let h = '<div class="card-panel"><h3>👥 Élèves : ' + eleves.length + ' • 📚 Activités : ' + baseDonnees.length + '</h3></div>';
    if (afficherArchivesDash && archivesEleves.length) {
        h += '<div class="card-panel"><h3>🎒 Archives</h3>' +
            archivesEleves.map(a => '<div>' + escHTML(a.nom) + ' <button type="button" class="filter-btn" onclick="restaurerEleveArchive(\'' + a.id + '\')">♻️</button></div>').join('') +
        '</div>';
    }
    c.innerHTML = h;
}

function genererBilanEleve() {
    const el = eleves.find(e => e.id === document.getElementById('selectEleveBilan')?.value);
    const z = document.getElementById('conteneurBilanEleve');
    if (el && z) z.innerHTML = '<div class="card-panel"><strong>' + escHTML(el.nom) + '</strong> (' + el.niveau + ')</div>';
}

function exporterBilanEdulivret() {
    navigator.clipboard?.writeText(document.getElementById('conteneurBilanEleve')?.innerText || '');
    showToast('📋 Copié.', 'success');
}

function exporterSauvegardeJSON() {
    const b = new Blob([JSON.stringify({ baseDonnees, eleves, archivesEleves, programmations, progPeriodesData, configQuotidien, configImpression, imagesParType }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'classe-unique-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
}

function restaurerSauvegarde() {
    document.getElementById('inputFichierJson')?.click();
}

function restaurerFichierJSON(ev) {
    const f = ev.target?.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = e => importerObjetSauvegarde(e.target.result);
    r.readAsText(f);
}

function restaurerDepuisTexteColle() {
    importerObjetSauvegarde(document.getElementById('textareaJsonSecours')?.value || '');
}

function importerObjetSauvegarde(str) {
    try {
        const o = JSON.parse(str);
        const rawBase = Array.isArray(o.baseDonnees) ? o.baseDonnees : (Array.isArray(o.base) ? o.base : null);
        if (rawBase) baseDonnees = rawBase;
        if (Array.isArray(o.eleves)) eleves = o.eleves;
        if (Array.isArray(o.archivesEleves)) archivesEleves = o.archivesEleves;
        if (o.configQuotidien) configQuotidien = o.configQuotidien;
        if (o.programmations && typeof o.programmations === 'object') programmations = o.programmations;
        if (o.progPeriodesData && typeof o.progPeriodesData === 'object') progPeriodesData = o.progPeriodesData;
        const rawImgs = o.imagesParType || o.images || null;
        if (rawImgs && typeof rawImgs === 'object') {
            imagesParType = normaliserMapImagesTypes(rawImgs);
        }
        synchroniserTypesDepuisBaseEtStockage();
        recupererNumerosEtCouleursEtiquettes();
        assurerStructureConfigEtPeriodes();
        postEditGlobal();
        showToast('📥 Restauré.', 'success');
    } catch {
        showToast('❌ JSON invalide.', 'error');
    }
}

function viderCacheApplication() {
    if ('caches' in window) {
        caches.keys().then(ks => ks.forEach(k => caches.delete(k)));
    }
}

// ==========================================
// FIREBASE (classe_data + PROTECTION ANTI-ÉCRASEMENT)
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

let firebaseDbRef = null;
let synchronisationFirebaseActive = false;

function majStatutFirebaseUI(t, c = '#475569') {
    const e = document.getElementById('statutFirebase');
    if (e) {
        e.textContent = t;
        e.style.color = c;
    }
}

function normaliserListeFirebase(v) {
    if (Array.isArray(v)) return v.filter(Boolean);
    if (v && typeof v === 'object') {
        return Object.keys(v)
            .sort((a, b) => (isNaN(a) || isNaN(b)) ? String(a).localeCompare(String(b)) : Number(a) - Number(b))
            .map(k => v[k])
            .filter(Boolean);
    }
    return [];
}

function trouverObjetDonneesClasse(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.base !== undefined || raw.baseDonnees !== undefined || raw.eleves !== undefined || raw.configQuotidien !== undefined) return raw;
    for (const k of Object.keys(raw)) {
        const s = raw[k];
        if (s && typeof s === 'object' && (s.base !== undefined || s.baseDonnees !== undefined || s.eleves !== undefined)) return s;
    }
    return raw;
}

function appliquerDonneesRecuesFirebase(raw) {
    const s = trouverObjetDonneesClasse(raw);
    if (!s || typeof s !== 'object') return false;
    let ch = false;

    const rb = s.base !== undefined ? s.base : s.baseDonnees;
    if (rb !== undefined) {
        baseDonnees = normaliserListeFirebase(rb);
        sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
        ch = true;
    }
    if (s.eleves !== undefined) {
        eleves = normaliserListeFirebase(s.eleves);
        eleves.forEach(assurerStructureEleve);
        sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
        ch = true;
    }
    const ra = s.archivesEleves !== undefined ? s.archivesEleves : s.archives;
    if (ra !== undefined) {
        archivesEleves = normaliserListeFirebase(ra);
        sauvegarderJSONLocal(STORAGE_KEYS.ARCHIVES, archivesEleves);
        ch = true;
    }
    if (s.programmations && typeof s.programmations === 'object') {
        programmations = s.programmations;
        sauvegarderJSONLocal(STORAGE_KEYS.PROG, programmations);
        ch = true;
    }
    if (s.progPeriodesData && typeof s.progPeriodesData === 'object') {
        progPeriodesData = s.progPeriodesData;
        assurerStructureConfigEtPeriodes();
        sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData);
        ch = true;
    }
    if (s.configQuotidien && typeof s.configQuotidien === 'object') {
        const tL = Date.parse(configQuotidien?.updatedAt || 0) || 0;
        const tD = Date.parse(s.configQuotidien?.updatedAt || 0) || 0;
        if (!configQuotidien || (tD > 0 && tD >= tL)) {
            configQuotidien = s.configQuotidien;
            assurerStructureConfigEtPeriodes();
            sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien);
            ch = true;
        }
    }
    if (s.printConfig && typeof s.printConfig === 'object') {
        configImpression = { ...configImpression, ...s.printConfig };
        sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression);
        ch = true;
    }
    const ri = s.images || s.imagesParType;
    if (ri && typeof ri === 'object') {
        imagesParType = normaliserMapImagesTypes(ri);
        sauvegarderJSONLocal(STORAGE_KEYS.IMAGES_TYPES, imagesParType);
        ch = true;
    }
    synchroniserTypesDepuisBaseEtStockage();
    recupererNumerosEtCouleursEtiquettes();
    if (typeof s.theme === 'string' && s.theme) {
        appliquerThemeVisuel(s.theme);
        ch = true;
    }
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
    } catch {
        majStatutFirebaseUI('⚠️ Erreur Firebase', '#c0392b');
    }
}

function pousserBranchesFirebase(br = {}) {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    if (br.base !== undefined && (!Array.isArray(br.base) || !br.base.length)) {
        return majStatutFirebaseUI('⚠️ Envoi annulé (base vide)', '#d35400');
    }
    firebaseDbRef.update({ updatedAt: new Date().toISOString(), ...br })
        .then(() => majStatutFirebaseUI('☁️ Synchronisé (' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ')', '#1e8449'))
        .catch(() => majStatutFirebaseUI('⚠️ Échec Firebase', '#c0392b'));
}

function pousserVersFirebaseMaintenant() {
    if (!Array.isArray(baseDonnees) || !baseDonnees.length) return;
    const m = {};
    eleves.forEach((e, i) => { m[e.id || ('el_' + i)] = e; });
    pousserBranchesFirebase({
        base: baseDonnees,
        eleves: m,
        archives: archivesEleves,
        programmations,
        progPeriodesData,
        configQuotidien,
        printConfig: configImpression,
        images: imagesParType
    });
}

function chargerDepuisFirebase() {
    if (!synchronisationFirebaseActive || !firebaseDbRef) return;
    firebaseDbRef.once('value').then(snap => {
        const d = snap.val();
        if (d && appliquerDonneesRecuesFirebase(d)) {
            majStatutFirebaseUI('☁️ Restauré', '#1e8449');
        }
    }).catch(() => majStatutFirebaseUI('⚠️ Lecture refusée', '#c0392b'));
}

// ==========================================
// NAVIGATION & INITIALISATION
// ==========================================
function majSelectsEtDatalists() {
    const mats = getMatieresReellesBase();
    const seqs = [...new Set(baseDonnees.flatMap(a => (a.sequence || '').split('|').map(s => s.trim())).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const comps = [...new Set(baseDonnees.flatMap(a => (a.competence || '').split('|').map(s => s.trim())).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));

    ['selectTypeRessource', 'lotTypeRes'].forEach(id => {
        const s = document.getElementById(id);
        if (!s) return;
        const valPrec = s.value;
        s.innerHTML = construireOptionsTypesSupportsHTML(valPrec);
    });

    ['selectFiltreMatiereBase', 'selectMatiereProg'].forEach(id => {
        const s = document.getElementById(id);
        if (!s) return;
        const v = s.value || 'Toutes';
        s.innerHTML = '<option value="Toutes">Toutes matières</option>' + mats.map(m => '<option value="' + escHTML(m) + '">' + escHTML(m) + '</option>').join('');
        s.value = v;
    });

    const ss = document.getElementById('selectFiltreSequenceBase');
    if (ss) {
        ss.innerHTML = '<option value="Toutes">Toutes séquences</option>' + seqs.map(q => '<option value="' + escHTML(q) + '">' + escHTML(q) + '</option>').join('');
    }

    const sft = document.getElementById('selectFiltreTypeBase');
    if (sft) {
        const valPrec = sft.value || 'Tous';
        sft.innerHTML = '<option value="Tous">Tous supports</option>' + construireOptionsTypesSupportsHTML(valPrec);
        sft.value = valPrec;
    }

    const tbodyLot = document.getElementById('tbodyCreationLot');
    if (tbodyLot && !tbodyLot.querySelector('tr')) {
        ajouterLigneLotTableau(3);
    }

    const bn = document.getElementById('barreFiltresNiveauxBase');
    if (bn) {
        bn.innerHTML = ['Tous', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(n => '<button type="button" class="filter-btn ' + (filtreNiveauBase === n ? 'active' : '') + '" onclick="filtreNiveauBase=\'' + n + '\'; afficherBase();">' + n + '</button>').join('');
    }

    const dlM = document.getElementById('listeMatieresConnues');
    if (dlM) dlM.innerHTML = mats.map(m => '<option value="' + escHTML(m) + '"></option>').join('');
    const dlS = document.getElementById('listeSequencesConnues');
    if (dlS) dlS.innerHTML = seqs.map(q => '<option value="' + escHTML(q) + '"></option>').join('');
    const dlC = document.getElementById('listeCompetencesConnues');
    if (dlC) dlC.innerHTML = comps.map(q => '<option value="' + escHTML(q) + '"></option>').join('');
}

function setSousOngletParams(mode) {
    sousOngletParamsActif = mode;
    document.querySelectorAll('[data-subparam]').forEach(b => b.classList.toggle('active', b.getAttribute('data-subparam') === mode));
    document.querySelectorAll('.param-subpanel').forEach(p => p.classList.remove('active'));
    const map = { eleves: 'paramPanelEleves', edt: 'paramPanelEdt', rituels: 'paramPanelRituels', base: 'paramPanelBase', design: 'paramPanelDesign' };
    document.getElementById(map[mode])?.classList.add('active');
    if (mode === 'eleves') afficherListeElevesParams();
    if (mode === 'edt') afficherEdtParams();
    if (mode === 'rituels') afficherTableauRituelsJourNiveau();
    if (mode === 'base') afficherBase();
    if (mode === 'design') {
        afficherGrilleThemes();
        afficherGestionTypesActivites();
    }
}

function postEditGlobal() {
    sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
    majSelectsEtDatalists();
    majListeEleves();
    afficherListeElevesParams();
    afficherBase();
    afficherProgrammation();
    afficherEdtParams();
    afficherTableauRituelsJourNiveau();
    afficherGrilleThemes();
    afficherGestionTypesActivites();
    rafraichirDashboard();
    rafraichirFicheImpression();
    genererBilanEleve();
}

function changerOnglet(idPage, btn) {
    document.querySelectorAll('.modal-overlay').forEach(m => { m.style.display = 'none'; });
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(idPage)?.classList.add('active');
    btn?.classList.add('active');
    if (idPage === 'pageDashboard') rafraichirDashboard();
    if (idPage === 'pageProg') afficherProgrammation();
    if (idPage === 'pageImpression') rafraichirFicheImpression();
    if (idPage === 'pageParams') setSousOngletParams(sousOngletParamsActif);
    if (idPage === 'pageBilan') genererBilanEleve();
}

document.addEventListener('DOMContentLoaded', () => {
    baseDonnees = chargerJSONLocal(STORAGE_KEYS.BASE, []);
    eleves = chargerJSONLocal(STORAGE_KEYS.ELEVES, []);
    archivesEleves = chargerJSONLocal(STORAGE_KEYS.ARCHIVES, []);
    programmations = chargerJSONLocal(STORAGE_KEYS.PROG, {});
    progPeriodesData = chargerJSONLocal(STORAGE_KEYS.PROG_PERIODES, creerProgPeriodesDefaut());
    configQuotidien = chargerJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, creerConfigQuotidienDefaut());
    configImpression = chargerJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, { taillePolice: 11, printLeconsOnly: false });
    imagesParType = normaliserMapImagesTypes(chargerJSONLocal(STORAGE_KEYS.IMAGES_TYPES, { ...TYPES_DEFAUT }));
    assurerStructureConfigEtPeriodes();
    synchroniserTypesDepuisBaseEtStockage();
    recupererNumerosEtCouleursEtiquettes();
    eleves.forEach(assurerStructureEleve);
    appliquerThemeVisuel(localStorage.getItem(STORAGE_KEYS.THEME) || 'classique');
    postEditGlobal();
    setTimeout(initialiserFirebaseClasse, 250);
});
