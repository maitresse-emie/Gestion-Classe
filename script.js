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
let afficherArchivesDash = false;
let tagsSeqSimpleTemp = [];
let tagsCompSimpleTemp = [];

// ==========================================
// UTILITAIRES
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
    const c = document.getElementById('toast-container');
    if (!c) return;
    const d = document.createElement('div');
    d.className = 'toast ' + (type === 'success' ? 'success' : (type === 'error' ? 'error' : ''));
    d.textContent = msg;
    c.appendChild(d);
    setTimeout(() => {
        d.style.opacity = '0';
        d.style.transition = 'opacity 0.25s';
        setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 260);
    }, 3200);
}

function fermerModal(id) {
    const m = document.getElementById(id);
    if (m) m.style.display = 'none';
}

function chargerJSONLocal(k, d) {
    try {
        const r = localStorage.getItem(k);
        return r ? (JSON.parse(r) ?? d) : d;
    } catch {
        return d;
    }
}

function sauvegarderJSONLocal(k, v) {
    try {
        localStorage.setItem(k, JSON.stringify(v));
    } catch {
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
                normaliserSlotEDTJourNiveau({ id: g + '_' + j + '_0', debut: '08h40', fin: '08h55', phase: 'rituel', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: g + '_' + j + '_1', debut: '08h55', fin: '09h15', phase: 'lecon', matieres: [] }),
                normaliserSlotEDTJourNiveau({ id: g + '_' + j + '_2', debut: '09h15', fin: '09h45', phase: 'autonomie', matieres: [] }),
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
}

function assurerStructureConfigEtPeriodes() {
    if (!progPeriodesData || typeof progPeriodesData !== 'object') progPeriodesData = creerProgPeriodesDefaut();
    if (!progPeriodesData.periodes) progPeriodesData.periodes = creerProgPeriodesDefaut().periodes;
    if (!Array.isArray(progPeriodesData.datesBloquees)) progPeriodesData.datesBloquees = [];
    if (!progPeriodesData.evenementsPeriodes) progPeriodesData.evenementsPeriodes = { P1: [], P2: [], P3: [], P4: [], P5: [] };
    PERIODES_LISTE.forEach(p => {
        if (!progPeriodesData.periodes[p]) progPeriodesData.periodes[p] = { nom: p, semaines: [{ numero: 1, dateDebut: '' }] };
        if (!Array.isArray(progPeriodesData.evenementsPeriodes[p])) progPeriodesData.evenementsPeriodes[p] = [];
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
    if (!Array.isArray(configQuotidien.banqueRituels)) configQuotidien.banqueRituels = def.banqueRituels;
    if (!configQuotidien.edtParJourNiveau) configQuotidien.edtParJourNiveau = creerEDTJourNiveauDefaut();

    const edtDef = creerEDTJourNiveauDefaut();
    JOURS_SEMAINE_PROF.forEach(j => {
        if (!configQuotidien.edtParJourNiveau[j]) configQuotidien.edtParJourNiveau[j] = {};
        GROUPES_CLASSE.forEach(g => {
            configQuotidien.edtParJourNiveau[j][g] = Array.isArray(configQuotidien.edtParJourNiveau[j][g])
                ? configQuotidien.edtParJourNiveau[j][g].map(normaliserSlotEDTJourNiveau)
                : edtDef[j][g];
        });
    });
    assurerStructureRepartitionLecons();
}

function sauvegarderBase() {
    sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ base: baseDonnees });
}

function sauvegarderEleves() {
    sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
    const map = {};
    eleves.forEach((e, i) => { map[e.id || ('el_' + i)] = e; });
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ eleves: map });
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
    if (inp) configImpression.taillePolice = parseFloat(inp.value) || 11;
    sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_IMPRESSION, configImpression);
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ printConfig: configImpression });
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
    if (![1, 2, 3].includes(parseInt(e.parcoursNiveau))) e.parcoursNiveau = 2;
    e.absencesRecurrentes = Array.isArray(e.absencesRecurrentes) ? e.absencesRecurrentes : [];
    e.absencesPonctuelles = Array.isArray(e.absencesPonctuelles) ? e.absencesPonctuelles : [];
}

function getNiveauParcoursEleve(e) {
    const n = parseInt(e?.parcoursNiveau);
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
    const s = progPeriodesData?.periodes?.[per || 'P1']?.semaines?.[parseInt(semIdx) || 0];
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
            liste.map(e => '<option value="' + e.id + '" ' + (e.id === idEleveCourant ? 'selected' : '') + '>' + escHTML(e.nom) + ' (' + e.niveau + ' • ' + getLabelParcoursNiveau(getNiveauParcoursEleve(e)) + ')</option>').join('');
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
        selBilan.innerHTML = liste.map(e => '<option value="' + e.id + '" ' + (e.id === valB ? 'selected' : '') + '>' + escHTML(e.nom) + ' (' + e.niveau + ')</option>').join('');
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
                '<label>Prénom <input type="text" id="edN" value="' + escHTML(el.nom) + '" /></label>' +
                '<label>Classe <select id="edC">' + ['CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(c => '<option ' + (el.niveau === c ? 'selected' : '') + '>' + c + '</option>').join('') + '</select></label>' +
            '</div>' +
            '<div style="margin:12px 0;">' +
                '<strong style="display:block; margin-bottom:4px;">Parcours :</strong>' +
                [1, 2, 3].map(x => '<label style="margin-right:12px;"><input type="radio" name="edP" value="' + x + '" ' + (n === x ? 'checked' : '') + '> ' + getLabelParcoursNiveau(x) + '</label>').join('') +
            '</div>' +
            '<div style="margin:12px 0;">' +
                '<strong style="display:block; margin-bottom:4px;">Absences récurrentes :</strong>' +
                '<div style="display:grid; grid-template-columns:repeat(4,1fr); gap:6px; font-size:12px;">' +
                    joursAbs.map(j => '<label><input type="checkbox" class="cb-abs-rec" value="' + j.c + '" ' + (el.absencesRecurrentes.includes(j.c) ? 'checked' : '') + '> ' + j.l + '</label>').join('') +
                '</div>' +
            '</div>' +
            '<div class="toolbar-row">' +
                '<button type="button" class="btn-valid" onclick="sauvegarderEditionEleve(\'' + el.id + '\')">💾 Enregistrer</button>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalEl\')">Fermer</button>' +
            '</div>' +
        '</div>';
    m.style.display = 'flex';
}

function sauvegarderEditionEleve(id) {
    const el = eleves.find(e => e.id === id);
    if (!el) return;
    el.nom = (document.getElementById('edN')?.value || '').trim() || el.nom;
    el.niveau = document.getElementById('edC')?.value || el.niveau;
    el.parcoursNiveau = parseInt(document.querySelector('input[name="edP"]:checked')?.value) || 2;
    el.absencesRecurrentes = Array.from(document.querySelectorAll('.cb-abs-rec:checked')).map(c => c.value);
    sauvegarderEleves();
    fermerModal('modalEl');
    majListeEleves();
    afficherListeElevesParams();
    rafraichirFicheImpression();
    showToast('✅ Fiche élève mise à jour.', 'success');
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
    const maxIdx = Math.max(0, sems.length - 1);
    progPeriodesData.semaineIndexDash = Math.max(0, Math.min(maxIdx, parseInt(semIdx, 10) || 0));
    sauvegarderProgPeriodes();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function definirNbSemainesPeriode(per, nb) {
    assurerStructureConfigEtPeriodes();
    const pKey = PERIODES_LISTE.includes(per) ? per : 'P1';
    const total = Math.max(1, Math.min(12, parseInt(nb, 10) || 7));
    const existantes = getSemainesPeriode(pKey);
    const nouvelles = [];
    for (let i = 0; i < total; i++) {
        nouvelles.push(existantes[i] || { numero: i + 1, dateDebut: '' });
    }
    progPeriodesData.periodes[pKey].semaines = nouvelles;
    if ((parseInt(progPeriodesData.semaineIndexDash, 10) || 0) >= total) {
        progPeriodesData.semaineIndexDash = total - 1;
    }
    sauvegarderProgPeriodes();
    afficherInterfacePlansQuotidiens();
}

function majDateDebutSemaine(per, semIdx, dateISO) {
    assurerStructureConfigEtPeriodes();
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

function actCompatibleAvecGroupeClasse(a, groupe) {
    if (!a) return false;
    const n = (a.niveau || '').toUpperCase();
    if (!n || n === 'TOUS') return true;
    return groupe === 'CM1-CM2' ? (n.includes('CM1') || n.includes('CM2')) : n.includes(groupe.toUpperCase());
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

function activiteAppartientASequence(a, seqCible) {
    if (!a || !seqCible) return false;
    const c = seqCible.trim().toLowerCase();
    const x = (a.sequence || '').trim().toLowerCase();
    return Boolean(x && (x.split('|').map(t => t.trim()).includes(c) || x === c));
}

function getInfosActivitePourEleve(a, el) {
    const n = getNiveauParcoursEleve(el);
    const ref = n === 1 ? (a.refNiv1 || a.refNiv2 || '') : (n === 3 ? (a.refNiv3 || a.refNiv2 || '') : (a.refNiv2 || ''));
    const style = n === 1
        ? 'background:#e6f4ea; color:#1e6f50; border:1px solid #81c784;'
        : (n === 3 ? 'background:#fdebd0; color:#9c640c; border:1px solid #f39c12;' : 'background:#fef9e7; color:#7d6608; border:1px solid #f1c40f;');
    return {
        badgeLivre: ref ? '<span style="' + style + ' padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold;">' + escHTML(ref) + '</span>' : ''
    };
}

function getLimitePlanApresRecre(per, semIdx, groupe, nivParcours = 2) {
    const cfg = configQuotidien?.limitesPlanApresRecre;
    if (cfg?.mode === 'semaine') {
        const v = cfg.parSemaine?.[(per || 'P1') + '||' + (parseInt(semIdx) || 0)];
        if (v !== undefined) return Math.max(1, parseInt(v) || 3);
    }
    const vp = cfg?.parPeriode?.[per || 'P1'];
    if (vp !== undefined) return Math.max(1, parseInt(vp) || 3);
    return nivParcours === 1 ? 2 : (nivParcours === 3 ? 4 : 3);
}

// Compteur de répétitions
function getCompteurRepetition(groupe, idAct) {
    return parseInt(configQuotidien?.repetitionsPlan?.[groupe + '||' + idAct]) || 0;
}

function incrementerCompteurRepetition(groupe, idAct) {
    assurerStructureConfigEtPeriodes();
    const cle = groupe + '||' + idAct;
    configQuotidien.repetitionsPlan[cle] = (parseInt(configQuotidien.repetitionsPlan[cle]) || 0) + 1;
}

// États des leçons & évaluations différées (1 à 2 semaines)
function getEtatLeconSeance(per, semIdx, groupe, jour, idAct) {
    const k = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + groupe + '||' + jour + '||' + idAct;
    return configQuotidien?.etatsLecons?.[k] || (configQuotidien?.leconsValidees?.[k] ? 'terminee' : 'en_cours');
}

function definirEtatLeconSeance(per, semIdx, groupe, jour, idAct, nouvelEtat) {
    assurerStructureConfigEtPeriodes();
    const k = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + groupe + '||' + jour + '||' + idAct;
    configQuotidien.etatsLecons[k] = nouvelEtat;
    configQuotidien.leconsValidees[k] = (nouvelEtat === 'terminee');
    if (nouvelEtat === 'terminee') {
        configQuotidien.datesValidationLecons[k] = getDateISODuCreneau(per, semIdx, jour) || new Date().toISOString().slice(0, 10);
    }
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirDashboard();
}

function sequencePretePourEvaluation(sequence, groupe, dateCibleISO) {
    if (!sequence) return false;
    const leconsSeq = baseDonnees.filter(a =>
        a && estLeconProf(a) && actCompatibleAvecGroupeClasse(a, groupe) && activiteAppartientASequence(a, sequence)
    );
    if (!leconsSeq.length) return false;

    let derniereDateISO = '';
    const toutesFaites = leconsSeq.every(lec => {
        const cleMatch = Object.keys(configQuotidien?.leconsValidees || {}).find(
            k => k.endsWith('||' + lec.id) && k.includes('||' + groupe + '||') && configQuotidien.leconsValidees[k]
        );
        if (!cleMatch) return false;
        const dVal = configQuotidien.datesValidationLecons?.[cleMatch] || '';
        if (dVal && (!derniereDateISO || dVal > derniereDateISO)) derniereDateISO = dVal;
        return true;
    });

    if (!toutesFaites) return false;
    if (!dateCibleISO || !derniereDateISO) return true;

    const diffJours = (new Date(dateCibleISO + 'T00:00:00') - new Date(derniereDateISO + 'T00:00:00')) / 86400000;
    return diffJours >= 7 && diffJours <= 14;
}

// ==========================================
// RÉPARTITION MANUELLE DES LEÇONS (DRAG & DROP)
// ==========================================
function getSlotsLeconSemaineEDT(per, semIdx, groupe) {
    assurerStructureConfigEtPeriodes();
    const evts = progPeriodesData?.evenementsPeriodes?.[per] || [];
    const slotsSemaine = [];

    JOURS_SEMAINE_PROF.forEach(jour => {
        const dateISO = getDateISODuCreneau(per, semIdx, jour);
        if (estDateBloquee(dateISO) || evts.some(e => dateISO && e.dateISO === dateISO)) return;

        const slotsJour = configQuotidien?.edtParJourNiveau?.[jour]?.[groupe] || [];
        slotsJour.forEach((slot, idx) => {
            const phaseEff = getPhaseEffectiveSlotEDT(jour, groupe, slot, semIdx);
            if (phaseEff === 'lecon') {
                slotsSemaine.push({
                    cleSlot: 'S' + semIdx + '_' + jour + '_' + idx,
                    jour,
                    debut: slot.debut || '',
                    fin: slot.fin || '',
                    matieres: Array.isArray(slot.matieres) ? slot.matieres : []
                });
            }
        });
    });

    return slotsSemaine;
}

function getLeconsPrevuesPeriodeParMatiere(per, groupe, filtreNiv = 'Tous') {
    const map = new Map();
    const groupesSeq = new Map();

    baseDonnees.forEach(act => {
        if (!act || !estLeconProf(act)) return;
        if (filtreNiv !== 'Tous' && !activiteCompatiblePourEleveStrict(act, { niveau: filtreNiv })) return;
        if (filtreNiv === 'Tous' && !actCompatibleAvecGroupeClasse(act, groupe)) return;

        const mat = String(act.matiere || 'Sans matière').trim() || 'Sans matière';
        const seqs = String(act.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
        const sq = seqs[0] || 'Sans séquence';
        const ps = getPeriodesSequence(mat, sq, [act]);
        if (ps.length && !ps.includes(per)) return;

        const cle = mat + '||' + sq;
        if (!groupesSeq.has(cle)) {
            groupesSeq.set(cle, { matiere: mat, sequence: sq, lecons: [], exercices: [] });
        }
        groupesSeq.get(cle).lecons.push(act);
    });

    baseDonnees.forEach(act => {
        if (!act || estLeconProf(act) || estEvaluationAct(act)) return;
        if (!actCompatibleAvecGroupeClasse(act, groupe)) return;
        const mat = String(act.matiere || 'Sans matière').trim() || 'Sans matière';
        const seqs = String(act.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
        const sq = seqs[0] || 'Sans séquence';
        const cle = mat + '||' + sq;
        if (groupesSeq.has(cle)) groupesSeq.get(cle).exercices.push(act);
    });

    groupesSeq.forEach(bloc => {
        if (!map.has(bloc.matiere)) map.set(bloc.matiere, []);
        map.get(bloc.matiere).push(bloc);
    });

    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fr'));
}

function placerLeconDansSlotPeriode(per, groupe, cleSlot, idLecon) {
    assurerStructureRepartitionLecons();
    configQuotidien.repartitionLeconsPeriode[per] = configQuotidien.repartitionLeconsPeriode[per] || {};
    configQuotidien.repartitionLeconsPeriode[per][groupe] = configQuotidien.repartitionLeconsPeriode[per][groupe] || {};

    if (!idLecon) {
        delete configQuotidien.repartitionLeconsPeriode[per][groupe][cleSlot];
    } else {
        configQuotidien.repartitionLeconsPeriode[per][groupe][cleSlot] = idLecon;
    }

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

function repartirExercicesEtAteliersAuto(per, groupe) {
    assurerStructureRepartitionLecons();
    const sems = getSemainesPeriode(per);
    const mapRep = configQuotidien?.repartitionLeconsPeriode?.[per]?.[groupe] || {};
    const usedExos = new Set();

    sems.forEach((_, sIdx) => {
        const slotsSem = getSlotsLeconSemaineEDT(per, sIdx, groupe);
        JOURS_SEMAINE_PROF.forEach(jour => {
            const pj = assurerPlanQuotidienExiste(per, sIdx, groupe, jour);
            const leconsJour = slotsSem
                .filter(sl => sl.jour === jour)
                .map(sl => mapRep[sl.cleSlot])
                .filter(Boolean);

            pj.lecon1Ids = [...new Set(leconsJour)];

            const limPlan = getLimitePlanApresRecre(per, sIdx, groupe, 2);
            const exosCibles = [];
            const ateliersCibles = [];

            pj.lecon1Ids.forEach(idLec => {
                const lec = baseDonnees.find(b => b.id === idLec);
                if (!lec) return;
                const seqs = String(lec.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
                const pool = baseDonnees.filter(a =>
                    a && !estLeconProf(a) && !estEvaluationAct(a) &&
                    actCompatibleAvecGroupeClasse(a, groupe) &&
                    (!seqs.length || seqs.some(sq => activiteAppartientASequence(a, sq)))
                );

                pool.forEach(a => {
                    if (usedExos.has(a.id)) return;
                    if (estSupportAutonomie(a) && ateliersCibles.length < 2) {
                        ateliersCibles.push(a.id);
                        usedExos.add(a.id);
                        incrementerCompteurRepetition(groupe, a.id);
                    } else if (exosCibles.length < limPlan) {
                        exosCibles.push(a.id);
                        usedExos.add(a.id);
                        incrementerCompteurRepetition(groupe, a.id);
                    }
                });
            });

            if (ateliersCibles.length) pj.autonomie1Ids = ateliersCibles;
            if (exosCibles.length) pj.planIds = exosCibles;
        });
    });

    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('🧩 Exercices et ateliers répartis suite aux leçons (' + groupe + ').', 'success');
}

function ouvrirAjoutRapideAteliersSequence(matiere, sequence, groupe, periode) {
    changerOnglet('pageParams', document.querySelectorAll('.nav-btn')[3]);
    setSousOngletParams('base');
    if (document.getElementById('lotMatiere')) document.getElementById('lotMatiere').value = matiere || '';
    if (document.getElementById('lotSequence')) document.getElementById('lotSequence').value = sequence || '';
    if (document.getElementById('lotPeriode')) document.getElementById('lotPeriode').value = periode || '';
    document.querySelectorAll('.cb-niveau-lot').forEach(cb => {
        cb.checked = groupe === 'CM1-CM2' ? (cb.value === 'CM1' || cb.value === 'CM2') : (cb.value === groupe);
    });
    const zoneBase = document.getElementById('lotActivitesTexte');
    if (zoneBase) {
        zoneBase.placeholder = 'Ajoutez plusieurs ateliers/exercices pour « ' + sequence + ' » (1 par ligne)...';
        zoneBase.focus();
        zoneBase.scrollIntoView({ behavior: 'smooth' });
    }
}

// ==========================================
// BANQUE DE RITUELS
// ==========================================
function getRituelsTableauJourNiveau(groupe, jour) {
    return (configQuotidien?.banqueRituels || []).filter(r =>
        Array.isArray(r.groupes) && r.groupes.includes(groupe) &&
        Array.isArray(r.jours) && r.jours.includes(jour)
    );
}

function ajouterRituelBanque() {
    assurerStructureConfigEtPeriodes();
    const inp = document.getElementById('inpBanqueRituelLabel');
    const label = (inp?.value || '').trim();
    if (!label) return showToast('Saisissez le nom du rituel.', 'error');
    const groupes = Array.from(document.querySelectorAll('.cb-banque-rit-groupe:checked')).map(c => c.value);
    const jours = Array.from(document.querySelectorAll('.cb-banque-rit-jour:checked')).map(c => c.value);
    configQuotidien.banqueRituels.push({
        id: 'brit_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        label,
        groupes: groupes.length ? groupes : [...GROUPES_CLASSE],
        jours
    });
    if (inp) inp.value = '';
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
    showToast('🌅 Rituel ajouté.', 'success');
}

function supprimerRituelBanque(id) {
    configQuotidien.banqueRituels = (configQuotidien.banqueRituels || []).filter(r => r.id !== id);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function toggleJourRituelBanque(id, jour) {
    const r = (configQuotidien.banqueRituels || []).find(x => x.id === id);
    if (!r) return;
    const i = r.jours.indexOf(jour);
    if (i > -1) r.jours.splice(i, 1);
    else r.jours.push(jour);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function toggleGroupeRituelBanque(id, groupe) {
    const r = (configQuotidien.banqueRituels || []).find(x => x.id === id);
    if (!r) return;
    const i = r.groupes.indexOf(groupe);
    if (i > -1) r.groupes.splice(i, 1);
    else r.groupes.push(groupe);
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

function deplacerRituelBanque(id, dir) {
    const l = configQuotidien.banqueRituels || [];
    const i = l.findIndex(x => x.id === id);
    const cible = i + dir;
    if (i === -1 || cible < 0 || cible >= l.length) return;
    [l[i], l[cible]] = [l[cible], l[i]];
    sauvegarderConfigQuotidien();
    afficherTableauRituelsJourNiveau();
    rafraichirFicheImpression();
}

// ==========================================
// EDT PAR JOUR / NIVEAU / PHASE + ALTERNANCE "OU" + COPIE
// ==========================================
function getPhaseEffectiveSlotEDT(jour, groupe, slot, semIdx = 0) {
    const s = normaliserSlotEDTJourNiveau(slot);
    if (!s.alternanceOu) return s.phase;
    const horaire = s.debut + '-' + s.fin;
    const parite = (parseInt(semIdx) || 0) % 2;

    if (s.groupeMiroir && s.groupeMiroir !== 'AUTO') {
        const mir = (configQuotidien?.edtParJourNiveau?.[jour]?.[s.groupeMiroir] || []).find(
            x => (x.debut + '-' + x.fin) === horaire
        );
        if (mir && mir.phase === s.phase && parite === 1) return s.phaseAlt;
    }
    return parite === 1 ? s.phaseAlt : s.phase;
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

function copierCreneauxNiveauVersJour(jourSrc, groupe, jourDst, structureSeule = false) {
    if (!jourSrc || !jourDst || jourSrc === jourDst) return;
    configQuotidien.edtParJourNiveau[jourDst][groupe] = clonerSlotsEDT(configQuotidien.edtParJourNiveau[jourSrc][groupe], structureSeule);
    sauvegarderConfigQuotidien();
    afficherEdtParams();
    showToast('📋 Créneaux de ' + groupe + ' copiés vers ' + jourDst + '.', 'success');
}

function copierCreneauxNiveauVersNiveau(jour, grpSrc, grpDst, structureSeule = false) {
    if (!grpSrc || !grpDst || grpSrc === grpDst) return;
    configQuotidien.edtParJourNiveau[jour][grpDst] = clonerSlotsEDT(configQuotidien.edtParJourNiveau[jour][grpSrc], structureSeule);
    sauvegarderConfigQuotidien();
    afficherEdtParams();
    showToast('📋 Modèle ' + grpSrc + ' copié vers ' + grpDst + '.', 'success');
}

function copierJourneeEDTVersAutreJour(jourSrc, jourDst, structureSeule = false) {
    if (!jourSrc || !jourDst || jourSrc === jourDst) return;
    GROUPES_CLASSE.forEach(g => {
        configQuotidien.edtParJourNiveau[jourDst][g] = clonerSlotsEDT(configQuotidien.edtParJourNiveau[jourSrc][g], structureSeule);
    });
    sauvegarderConfigQuotidien();
    afficherEdtParams();
    showToast('📋 Journée ' + jourSrc + ' copiée vers ' + jourDst + '.', 'success');
}

function reinitialiserJourEDT(jour) {
    if (!confirm('Réinitialiser uniquement les créneaux de ' + jour + ' ?')) return;
    configQuotidien.edtParJourNiveau[jour] = creerEDTJourNiveauDefaut()[jour];
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function ajouterCreneauEDTJourNiveau(jour, groupe) {
    const liste = configQuotidien.edtParJourNiveau[jour][groupe];
    const dernier = liste[liste.length - 1];
    liste.push(normaliserSlotEDTJourNiveau({
        debut: dernier?.fin || '08h40',
        fin: '09h00',
        phase: 'lecon',
        matieres: []
    }));
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function supprimerCreneauEDTJourNiveau(jour, groupe, slotId) {
    configQuotidien.edtParJourNiveau[jour][groupe] = (configQuotidien.edtParJourNiveau[jour][groupe] || []).filter(s => s.id !== slotId);
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function majCreneauEDTJourNiveau(jour, groupe, slotId, champ, valeur) {
    const liste = configQuotidien.edtParJourNiveau?.[jour]?.[groupe];
    if (!Array.isArray(liste)) return;
    const idx = liste.findIndex(s => s.id === slotId);
    if (idx === -1) return;
    const copie = normaliserSlotEDTJourNiveau(liste[idx]);
    copie[champ] = valeur;
    liste[idx] = copie;
    sauvegarderConfigQuotidien();
}

function toggleMatiereCreneauEDT(jour, groupe, slotId, matiere) {
    const liste = configQuotidien.edtParJourNiveau?.[jour]?.[groupe];
    if (!Array.isArray(liste)) return;
    const idx = liste.findIndex(s => s.id === slotId);
    if (idx === -1) return;
    const copie = normaliserSlotEDTJourNiveau(liste[idx]);
    const k = copie.matieres.indexOf(matiere);
    if (k > -1) copie.matieres.splice(k, 1);
    else copie.matieres.push(matiere);
    liste[idx] = copie;
    sauvegarderConfigQuotidien();
    afficherEdtParams();
}

function remplirPlanSelonEDTJourNiveau(per, semIdx, groupe) {
    assurerStructureConfigEtPeriodes();
    const evts = progPeriodesData.evenementsPeriodes[per] || [];
    const usedLecons = new Set();
    const usedExos = new Set();

    JOURS_SEMAINE_PROF.forEach(j => {
        const d = getDateISODuCreneau(per, semIdx, j);
        if (estDateBloquee(d) || evts.some(e => d && e.dateISO === d)) return;

        const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, j);
        const slots = configQuotidien.edtParJourNiveau?.[j]?.[groupe] || [];
        const rituels = [], lecons = [], auto = [], plan = [];
        let rev = null;

        slots.forEach(s => {
            const ph = getPhaseEffectiveSlotEDT(j, groupe, s, semIdx);
            const mats = (s.matieres || []).map(normaliserTexteMatiere).filter(Boolean);
            const matchMat = a => !mats.length || mats.some(m =>
                normaliserTexteMatiere(a.matiere || '').includes(m) ||
                m.includes(normaliserTexteMatiere(a.matiere || ''))
            );

            if (ph === 'rituel') {
                const a = baseDonnees.find(x => x && !usedExos.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedExos.add(a.id); rituels.push(a.id); }
            } else if (ph === 'lecon') {
                const a = baseDonnees.find(x => x && estLeconProf(x) && !usedLecons.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedLecons.add(a.id); lecons.push(a.id); }
            } else if (ph === 'autonomie') {
                const a = baseDonnees.find(x => x && estSupportAutonomie(x) && !usedExos.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedExos.add(a.id); auto.push(a.id); incrementerCompteurRepetition(groupe, a.id); }
            } else if (ph === 'plan') {
                const evalDispo = baseDonnees.find(x =>
                    x && estEvaluationAct(x) && !usedExos.has(x.id) &&
                    actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x) &&
                    sequencePretePourEvaluation(x.sequence, groupe, d)
                );
                if (evalDispo) {
                    usedExos.add(evalDispo.id);
                    plan.push(evalDispo.id);
                } else {
                    const a = baseDonnees.find(x =>
                        x && !estLeconProf(x) && !estEvaluationAct(x) && !usedExos.has(x.id) &&
                        actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x)
                    );
                    if (a) { usedExos.add(a.id); plan.push(a.id); incrementerCompteurRepetition(groupe, a.id); }
                }
            } else if (ph === 'reactivation' && !rev) {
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

function multiplierActiviteDansPlan(per, semIdx, groupe, jour, champ, idAct) {
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    const act = baseDonnees.find(b => b.id === idAct);
    if (!act) return;
    if (estLeconProf(act) && getCompteurRepetition(groupe, idAct) >= 1) {
        return showToast('⚠️ Évitez de répéter une leçon plusieurs fois.', 'error');
    }
    pj[champ] = pj[champ] || [];
    pj[champ].push(idAct);
    incrementerCompteurRepetition(groupe, idAct);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast('🔁 Activité ajoutée (×' + getCompteurRepetition(groupe, idAct) + ').', 'success');
}
// ==========================================
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 3/4)
// ==========================================

function assurerPlanQuotidienExiste(per, semIdx, groupe, jour) {
    assurerStructureConfigEtPeriodes();
    const k = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + groupe + '||' + jour;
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

function analyserManquesEtPropositionsJour(per, semIdx, groupe, jour) {
    const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    const lim = getLimitePlanApresRecre(per, semIdx, groupe, 2);
    const manques = [];
    if (!(pj.lecon1Ids || []).length) manques.push({ type: 'lecon', label: 'Aucune leçon placée' });
    if (!(pj.autonomie1Ids || []).length) manques.push({ type: 'autonomie', label: 'Aucun jeu / Anton / atelier' });
    if ((pj.planIds || []).length < lim) manques.push({ type: 'plan', label: 'Plan de travail incomplet (' + (pj.planIds || []).length + '/' + lim + ')' });

    const candidats = baseDonnees
        .filter(a => a && !estLeconProf(a) && !estEvaluationAct(a) && actCompatibleAvecGroupeClasse(a, groupe))
        .slice(0, 3);

    return { manques, candidats };
}

function afficherInterfacePlansQuotidiens() {
    const zone = document.getElementById('zonePlansQuotidiensParNiveau');
    const zoneAlertes = document.getElementById('zoneAlertesManqueJour');
    if (!zone) return;
    assurerStructureConfigEtPeriodes();

    const per = progPeriodesData.periodeActiveDash || 'P1';
    const semainesPer = getSemainesPeriode(per);
    const semIdx = Math.max(0, Math.min(semainesPer.length - 1, parseInt(progPeriodesData.semaineIndexDash) || 0));
    const semCourante = semainesPer[semIdx] || semainesPer[0];
    const g = configQuotidien.groupeActif || 'CM1-CM2';
    const j = configQuotidien.jourActif || 'Lundi';
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const lim = getLimitePlanApresRecre(per, semIdx, g, 2);
    const rits = getRituelsTableauJourNiveau(g, j);
    const diag = analyserManquesEtPropositionsJour(per, semIdx, g, j);

    if (zoneAlertes) {
        zoneAlertes.innerHTML = diag.manques.length
            ? '<div class="alert-manque">' +
                '<strong>⚠️ Manques détectés (' + escHTML(g) + ' • ' + escHTML(per) + ' S' + (semIdx + 1) + ' • ' + escHTML(j) + ') :</strong> ' +
                diag.manques.map(m => m.label).join(' • ') +
                '<div class="toolbar-row" style="margin-top:8px;">' +
                    diag.candidats.map(c =>
                        '<button type="button" class="filter-btn" onclick="multiplierActiviteDansPlan(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'planIds\',\'' + c.id + '\')">🔁 Réutiliser « ' + escHTML(c.ressource) + ' » (×' + (getCompteurRepetition(g, c.id) + 1) + ')</button>'
                    ).join('') +
                    '<button type="button" class="btn-valid" onclick="changerOnglet(\'pageParams\', document.querySelectorAll(\'.nav-btn\')[3]); setSousOngletParams(\'base\');">➕ Créer une activité</button>' +
                '</div>' +
              '</div>'
            : '';
    }

    const barreSemainesHTML =
        '<div style="background:#f8fafc; border:1px solid var(--border); border-radius:8px; padding:8px 10px; margin-bottom:10px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">' +
                '<strong>📆 Semaines de ' + escHTML(per) + ' (' + semainesPer.length + ' sem.) :</strong>' +
                '<div style="display:flex; align-items:center; gap:8px; font-size:12px; flex-wrap:wrap;">' +
                    '<label>Nb sem. : <input type="number" min="1" max="12" value="' + semainesPer.length + '" style="width:54px;" onchange="definirNbSemainesPeriode(\'' + per + '\', this.value)" /></label>' +
                    '<label>Début S' + (semIdx + 1) + ' : <input type="date" value="' + escHTML(semCourante?.dateDebut || '') + '" onchange="majDateDebutSemaine(\'' + per + '\',' + semIdx + ', this.value)" /></label>' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; flex-wrap:wrap; gap:5px;">' +
                semainesPer.map((s, idx) => {
                    const etat = compterRemplissageSemaine(per, idx, g);
                    const dateLabel = s.dateDebut ? ' (' + s.dateDebut.slice(5) + ')' : '';
                    return '<button type="button" class="filter-btn ' + (idx === semIdx ? 'active' : '') + '" onclick="selectionnerSemaineDashboard(' + idx + ')">' +
                        'S' + (idx + 1) + dateLabel + ' <small>' + etat.joursComplets + '/' + etat.joursActifs + 'j</small>' +
                    '</button>';
                }).join('') +
            '</div>' +
        '</div>';

    const rendre = (ids, champ, isLec = false) => {
        if (!ids || !ids.length) return '<small style="color:#64748b;">Aucun élément.</small>';
        return ids.map(id => {
            const a = baseDonnees.find(b => b.id === id);
            if (!a) return '';
            const rep = getCompteurRepetition(g, id);
            const ctrl = isLec
                ? '<select style="margin-left:6px; font-size:11px;" onchange="definirEtatLeconSeance(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + id + '\', this.value)">' +
                    '<option value="en_cours" ' + (getEtatLeconSeance(per, semIdx, g, j, id) === 'en_cours' ? 'selected' : '') + '>⏳ En cours</option>' +
                    '<option value="terminee" ' + (getEtatLeconSeance(per, semIdx, g, j, id) === 'terminee' ? 'selected' : '') + '>✅ Faite</option>' +
                  '</select>'
                : '';
            return '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 7px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:5px; background:#fff;">' +
                '<span><strong>' + escHTML(a.ressource) + '</strong> <span class="badge-count">×' + rep + '</span>' + ctrl + '</span>' +
                '<span style="white-space:nowrap;">' +
                    '<button type="button" class="filter-btn" style="padding:1px 6px;" title="Multiplier" onclick="multiplierActiviteDansPlan(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + champ + '\',\'' + id + '\')">+1</button> ' +
                    '<button type="button" class="btn-remove" style="padding:1px 6px;" onclick="retirerActivitePlanQuotidien(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + champ + '\',\'' + id + '\')">✖</button>' +
                '</span>' +
            '</div>';
        }).join('');
    };

    const sSuivantes = semainesPer.slice(semIdx + 1, semIdx + 4);
    const anticipationHTML = sSuivantes.length
        ? '<div class="card-panel" style="margin-top:12px; box-shadow:none; background:#f8fafc;">' +
            '<h4 style="margin:0 0 8px;">🔭 Anticipation des semaines suivantes (' + escHTML(g) + ')</h4>' +
            '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:8px;">' +
                sSuivantes.map((s, offset) => {
                    const idxReel = semIdx + 1 + offset;
                    const etat = compterRemplissageSemaine(per, idxReel, g);
                    const apercuJours = JOURS_SEMAINE_PROF.map(jour => {
                        const pjS = assurerPlanQuotidienExiste(per, idxReel, g, jour);
                        return '<div style="font-size:11.5px; display:flex; justify-content:space-between;">' +
                            '<span>' + jour.slice(0, 3) + '</span>' +
                            '<span>' + (pjS.lecon1Ids || []).length + ' lec • ' + (pjS.planIds || []).length + ' plan</span>' +
                        '</div>';
                    }).join('');
                    return '<div class="dash-card" style="cursor:pointer;" onclick="selectionnerSemaineDashboard(' + idxReel + ')">' +
                        '<div style="display:flex; justify-content:space-between; margin-bottom:4px;">' +
                            '<strong>S' + (idxReel + 1) + '</strong>' +
                            '<span class="badge-count">' + etat.joursComplets + '/' + etat.joursActifs + 'j</span>' +
                        '</div>' +
                        (s.dateDebut ? '<div style="font-size:11px; color:#64748b; margin-bottom:4px;">Début : ' + escHTML(s.dateDebut) + '</div>' : '') +
                        apercuJours +
                    '</div>';
                }).join('') +
            '</div>' +
        '</div>'
        : '';

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h2 style="margin:0;">🗓️ Plan du jour — ' + escHTML(g) + ' (' + escHTML(per) + ' • S' + (semIdx + 1) + ' • ' + escHTML(j) + ')</h2>' +
            '<div style="display:flex; gap:4px; flex-wrap:wrap;">' +
                PERIODES_LISTE.map(p => '<button type="button" class="filter-btn ' + (p === per ? 'active' : '') + '" onclick="progPeriodesData.periodeActiveDash=\'' + p + '\'; progPeriodesData.semaineIndexDash=0; sauvegarderProgPeriodes(); afficherInterfacePlansQuotidiens();">' + p + '</button>').join('') +
            '</div>' +
        '</div>' +
        barreSemainesHTML +
        '<div class="toolbar-row" style="margin-bottom:10px;">' +
            GROUPES_CLASSE.map(x => '<button type="button" class="filter-btn ' + (x === g ? 'active' : '') + '" onclick="configQuotidien.groupeActif=\'' + x + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">👥 ' + x + '</button>').join('') +
            ' | ' +
            JOURS_SEMAINE_PROF.map(x => '<button type="button" class="filter-btn ' + (x === j ? 'active' : '') + '" onclick="configQuotidien.jourActif=\'' + x + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">' + x + '</button>').join('') +
            '<button type="button" class="btn-action" style="margin-left:auto;" onclick="remplirPlanSelonEDTJourNiveau(\'' + per + '\',' + semIdx + ',\'' + g + '\')">⚡ Remplir selon EDT</button>' +
        '</div>' +
        '<div style="background:#fef9e7; border:1px solid #f1c40f; border-radius:8px; padding:8px; margin-bottom:10px; font-size:12px;">' +
            '<strong>🌅 Rituels (' + escHTML(g) + ' • ' + escHTML(j) + ') :</strong> ' +
            (rits.length ? rits.map(r => '<span class="seq-tag-pill">' + escHTML(r.label) + '</span>').join(' ') : '<em>Aucun rituel configuré</em>') +
        '</div>' +
        '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:10px;">' +
            '<div class="dash-card"><h4 style="margin-top:0;">👩‍🏫 Leçons</h4>' + rendre(pj.lecon1Ids, 'lecon1Ids', true) + '</div>' +
            '<div class="dash-card"><h4 style="margin-top:0;">🎲 Jeux, Anton &amp; Ateliers</h4>' + rendre(pj.autonomie1Ids, 'autonomie1Ids') + '</div>' +
            '<div class="dash-card"><h4 style="margin-top:0;">☕ Plan de travail (max ' + lim + ')</h4>' + rendre((pj.planIds || []).slice(0, lim), 'planIds') + '</div>' +
        '</div>' +
        anticipationHTML;
}

// ==========================================
// PROGRAMMATION + TABLEAU PÉRIODE IMPRIMABLE + DRAG & DROP
// ==========================================
function setSousOngletProg(mode) {
    sousOngletProgActif = mode;
    ['periode', 'niveau', 'matrice'].forEach(m => {
        const b = document.getElementById('subProg' + m[0].toUpperCase() + m.slice(1));
        if (b) b.classList.toggle('active', m === mode);
    });
    afficherProgrammation();
}

function imprimerTableauProgrammationPeriode() {
    document.body.classList.add('print-prog-periode');
    window.print();
    setTimeout(() => document.body.classList.remove('print-prog-periode'), 400);
}

function rendreTableauPeriodeNiveauSemaines(per, filtreNiveau) {
    const sems = getSemainesPeriode(per);
    const niveauxCibles = filtreNiveau === 'Tous' ? GROUPES_CLASSE : [filtreNiveau];

    const lignes = niveauxCibles.map(grp => {
        const cols = sems.map((_, sIdx) => {
            const parMatSem = {};
            JOURS_SEMAINE_PROF.forEach(j => {
                const pj = assurerPlanQuotidienExiste(per, sIdx, grp, j);
                [...(pj.lecon1Ids || []), ...(pj.planIds || [])].forEach(id => {
                    const act = baseDonnees.find(b => b.id === id);
                    if (!act) return;
                    const m = (act.matiere || 'Autre').trim();
                    parMatSem[m] = parMatSem[m] || [];
                    if (!parMatSem[m].includes(act.ressource)) parMatSem[m].push(act.ressource);
                });
            });
            const contenu = Object.keys(parMatSem).length
                ? Object.entries(parMatSem).map(([m, items]) => '<div style="margin-bottom:4px;"><strong>' + escHTML(m) + ' :</strong> ' + escHTML(items.join(', ')) + '</div>').join('')
                : '<small style="color:#94a3b8;">—</small>';
            return '<td style="min-width:155px; font-size:11.5px;">' + contenu + '</td>';
        }).join('');
        return '<tr><td><strong>👥 ' + escHTML(grp) + '</strong></td>' + cols + '</tr>';
    }).join('');

    return '<div class="card-panel zone-impression-prog">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">' +
            '<h3 style="margin:0;">📋 Synthèse ' + escHTML(per) + ' — Par niveau &amp; par semaine</h3>' +
            '<button type="button" class="btn-valid no-print" onclick="imprimerTableauProgrammationPeriode()">🖨️ Imprimer cette programmation</button>' +
        '</div>' +
        '<div style="overflow-x:auto;">' +
            '<table class="table-classique">' +
                '<thead><tr><th>Niveau</th>' + sems.map((s, i) => '<th>S' + (i + 1) + (s.dateDebut ? '<br><small>' + escHTML(s.dateDebut.slice(5)) + '</small>' : '') + '</th>').join('') + '</tr></thead>' +
                '<tbody>' + lignes + '</tbody>' +
            '</table>' +
        '</div>' +
    '</div>';
}

function afficherAtelierRepartitionLecons(per = null, groupe = null) {
    const cont = document.getElementById('contenuProgrammation');
    if (!cont) return;
    assurerStructureRepartitionLecons();

    const pAct = per || progPeriodesData?.periodeActiveDash || 'P1';
    const gAct = groupe || configQuotidien?.groupeActif || 'CM1-CM2';
    const matParSeq = getLeconsPrevuesPeriodeParMatiere(pAct, gAct);
    const sems = getSemainesPeriode(pAct);
    const mapRep = configQuotidien?.repartitionLeconsPeriode?.[pAct]?.[gAct] || {};

    let zone = document.getElementById('zoneDragDropLecons');
    if (!zone) {
        zone = document.createElement('div');
        zone.id = 'zoneDragDropLecons';
        zone.className = 'card-panel';
        cont.prepend(zone);
    }

    const listeHTML = matParSeq.map(([matiere, blocs]) =>
        '<div class="dash-card" style="margin-bottom:8px;">' +
            '<strong>' + escHTML(matiere) + '</strong>' +
            blocs.map(bloc => {
                const manqueExos = bloc.exercices.length < 2;
                return '<div style="margin-top:6px; padding:6px; border:1px dashed var(--border); border-radius:8px; background:#f8fafc;">' +
                    '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">' +
                        '<span style="font-size:12px;"><strong>' + escHTML(bloc.sequence) + '</strong> <span class="badge-count">' + bloc.exercices.length + ' exo(s)</span></span>' +
                        '<button type="button" class="btn-valid" style="padding:2px 8px; font-size:11.5px;" onclick="ouvrirAjoutRapideAteliersSequence(\'' + escJS(matiere) + '\',\'' + escJS(bloc.sequence) + '\',\'' + escJS(gAct) + '\',\'' + escJS(pAct) + '\')">➕ Ateliers (' + (manqueExos ? 'manque !' : 'rapide') + ')</button>' +
                    '</div>' +
                    bloc.lecons.map(lec =>
                        '<div class="lec-draggable" draggable="true" ' +
                            'ondragstart="event.dataTransfer.setData(\'text/plain\', \'' + escJS(lec.id) + '\')" ' +
                            'onclick="window.__leconSelectionneeClick=\'' + escJS(lec.id) + '\'; showToast(\'Leçon sélectionnée : ' + escJS(lec.ressource) + '\',\'info\');">' +
                            '👩‍🏫 ' + escHTML(lec.ressource) +
                        '</div>'
                    ).join('') +
                '</div>';
            }).join('') +
        '</div>'
    ).join('');

    const tableauHTML =
        '<div style="overflow-x:auto;">' +
            '<table class="table-classique">' +
                '<thead><tr>' + sems.map((s, i) => '<th>S' + (i + 1) + '</th>').join('') + '</tr></thead>' +
                '<tbody><tr>' +
                    sems.map((_, sIdx) => {
                        const slots = getSlotsLeconSemaineEDT(pAct, sIdx, gAct);
                        if (!slots.length) return '<td style="color:#94a3b8; font-size:12px;">Aucun créneau leçon</td>';
                        return '<td>' + slots.map(sl => {
                            const idLec = mapRep[sl.cleSlot];
                            const lec = idLec ? baseDonnees.find(b => b.id === idLec) : null;
                            const matsLabel = sl.matieres.length ? sl.matieres.join(' / ') : 'Toutes matières';
                            return '<div class="slot-drop-lecon" ' +
                                'ondragover="event.preventDefault(); this.classList.add(\'drag-over\');" ' +
                                'ondragleave="this.classList.remove(\'drag-over\');" ' +
                                'ondrop="event.preventDefault(); this.classList.remove(\'drag-over\'); placerLeconDansSlotPeriode(\'' + pAct + '\',\'' + gAct + '\',\'' + sl.cleSlot + '\', event.dataTransfer.getData(\'text/plain\'));" ' +
                                'onclick="if(window.__leconSelectionneeClick){ placerLeconDansSlotPeriode(\'' + pAct + '\',\'' + gAct + '\',\'' + sl.cleSlot + '\', window.__leconSelectionneeClick); window.__leconSelectionneeClick=null; }">' +
                                '<div style="font-size:11px; color:#475569;"><strong>' + escHTML(sl.jour.slice(0, 3)) + '</strong> ' + escHTML(sl.debut) + ' • ' + escHTML(matsLabel) + '</div>' +
                                (lec
                                    ? '<div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-top:3px;"><strong>✅ ' + escHTML(lec.ressource) + '</strong><button type="button" class="btn-remove" style="padding:0 5px; font-size:10px;" onclick="event.stopPropagation(); placerLeconDansSlotPeriode(\'' + pAct + '\',\'' + gAct + '\',\'' + sl.cleSlot + '\', \'\');">×</button></div>'
                                    : '<div style="color:#94a3b8; font-size:11.5px; margin-top:2px;">Glisser une leçon ici</div>') +
                            '</div>';
                        }).join('') + '</td>';
                    }).join('') +
                '</tr></tbody>' +
            '</table>' +
        '</div>';

    zone.innerHTML =
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">' +
            '<h3 style="margin:0;">🧲 Répartition des leçons — ' + escHTML(gAct) + ' (' + escHTML(pAct) + ')</h3>' +
            '<div class="toolbar-row">' +
                GROUPES_CLASSE.map(g => '<button type="button" class="filter-btn ' + (g === gAct ? 'active' : '') + '" onclick="configQuotidien.groupeActif=\'' + g + '\'; sauvegarderConfigQuotidien(); afficherAtelierRepartitionLecons(\'' + pAct + '\',\'' + g + '\');">' + g + '</button>').join('') +
                '<button type="button" class="btn-action" onclick="repartirExercicesEtAteliersAuto(\'' + pAct + '\',\'' + gAct + '\')">🧩 Répartir exercices &amp; ateliers</button>' +
            '</div>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns:300px 1fr; gap:12px; align-items:start;">' +
            '<div>' + (listeHTML || '<div class="empty-state">Aucune leçon prévue.</div>') + '</div>' +
            '<div>' + tableauHTML + '</div>' +
        '</div>';
}

function getPeriodesSequence(matiere, seq, acts) {
    const k = 'SEQ||' + String(matiere || '').trim() + '||' + String(seq || '').trim();
    if (programmations?.[k] !== undefined) {
        const p = String(programmations[k]).split(/[+,|/]/).map(x => x.trim()).filter(x => PERIODES_LISTE.includes(x));
        if (p.length) return p;
    }
    const out = [];
    (acts || []).forEach(a => {
        if (a?.periode) out.push(...String(a.periode).split(/[+,|/]/).map(x => x.trim()).filter(x => PERIODES_LISTE.includes(x)));
    });
    return [...new Set(out)];
}

function togglePeriodeSequence(matiere, seq, per) {
    const mn = String(matiere || '').trim();
    const sn = String(seq || '').trim();
    const k = 'SEQ||' + mn + '||' + sn;
    const acts = baseDonnees.filter(a => a && String(a.matiere || '').trim() === mn && (sn === 'Sans séquence' ? !String(a.sequence || '').trim() : activiteAppartientASequence(a, sn)));
    let ps = getPeriodesSequence(mn, sn, acts);

    if (per === 'Non_affecte') ps = [];
    else if (per === 'ANNEE') ps = [...PERIODES_LISTE];
    else if (ps.includes(per)) ps = ps.filter(x => x !== per);
    else ps = [...new Set([...ps, per])].sort((a, b) => PERIODES_LISTE.indexOf(a) - PERIODES_LISTE.indexOf(b));

    if (!ps.length) delete programmations[k];
    else programmations[k] = ps.join('+');

    const val = ps.join('+');
    acts.forEach(a => { a.periode = val; });
    sauvegarderProgrammations();
    sauvegarderBase();
    afficherProgrammation();
    afficherBase();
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
        const m = String(a.matiere || 'Sans matière').trim() || 'Sans matière';
        if (matF !== 'Toutes' && m !== matF) return;
        const sqs = String(a.sequence || '').split('|').map(x => x.trim()).filter(Boolean);
        (sqs.length ? sqs : ['Sans séquence']).forEach(sq => {
            parMat[m] = parMat[m] || {};
            parMat[m][sq] = parMat[m][sq] || [];
            parMat[m][sq].push(a);
        });
    });

    let html = rendreTableauPeriodeNiveauSemaines(perA, niv);
    Object.keys(parMat).sort((a, b) => a.localeCompare(b, 'fr')).forEach(m => {
        const rows = Object.keys(parMat[m]).sort((a, b) => a.localeCompare(b, 'fr')).map(sq => {
            const acts = parMat[m][sq];
            const ps = getPeriodesSequence(m, sq, acts);
            if (perF !== 'Toutes' && (perF === 'Non_affecte' ? ps.length > 0 : !ps.includes(perF))) return '';
            const pills =
                PERIODES_LISTE.map(p => '<button type="button" class="prog-pill ' + (ps.includes(p) ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(sq) + '\',\'' + p + '\')">' + p + '</button>').join('') +
                '<button type="button" class="prog-pill ' + (ps.length === 5 ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(sq) + '\',\'ANNEE\')">Année</button>' +
                '<button type="button" class="prog-pill ' + (ps.length === 0 ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(sq) + '\',\'Non_affecte\')">Non affecté</button>';
            return '<tr><td><strong>' + escHTML(sq) + '</strong></td><td>' + acts.length + ' élém.</td><td style="white-space:nowrap;">' + pills + '</td></tr>';
        }).filter(Boolean).join('');

        if (rows) {
            html += '<div class="card-panel"><h3 style="margin-top:0;">' + escHTML(m) + '</h3><table class="table-classique"><thead><tr><th>Séquence</th><th>Volume</th><th>Période(s)</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
        }
    });

    cont.innerHTML = html || '<div class="empty-state">Aucune séquence pour ce filtre.</div>';
    afficherAtelierRepartitionLecons(perA, gA);
}

// ==========================================
// PARAMÈTRES : EDT, RITUELS & MOTIFS DE FOND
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
            '<span style="margin-left:auto; font-size:12px;">Jour actif : <strong>' + escHTML(jActif) + '</strong></span>' +
            '<button type="button" class="filter-btn" onclick="copierJourneeEDTVersAutreJour(\'' + jActif + '\',\'' + JOURS_SEMAINE_PROF[(JOURS_SEMAINE_PROF.indexOf(jActif) + 1) % 4] + '\', true)">📋 Copier structure jour suivant</button>' +
            '<button type="button" class="btn-remove" onclick="reinitialiserJourEDT(\'' + jActif + '\')">♻️ Reset ' + escHTML(jActif) + '</button>' +
        '</div>' +
        GROUPES_CLASSE.map(g => {
            const gSafe = g.replace(/[^a-zA-Z0-9]/g, '_');
            const slots = configQuotidien.edtParJourNiveau[jActif][g] || [];
            return '<div class="dash-card" style="margin-bottom:10px;">' +
                '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">' +
                    '<strong>👥 ' + escHTML(g) + ' (' + escHTML(jActif) + ')</strong>' +
                    '<div class="toolbar-row">' +
                        '<select id="selCopieNivJour_' + gSafe + '" style="font-size:11.5px;">' + JOURS_SEMAINE_PROF.filter(j => j !== jActif).map(j => '<option value="' + j + '">→ ' + j + '</option>').join('') + '</select>' +
                        '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="copierCreneauxNiveauVersJour(\'' + jActif + '\',\'' + g + '\', document.getElementById(\'selCopieNivJour_' + gSafe + '\').value, true)">📋 Struc. jour</button>' +
                        '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="copierCreneauxNiveauVersJour(\'' + jActif + '\',\'' + g + '\', document.getElementById(\'selCopieNivJour_' + gSafe + '\').value, false)">📋 Tout jour</button>' +
                        '<select id="selCopieNivGrp_' + gSafe + '" style="font-size:11.5px;">' + GROUPES_CLASSE.filter(x => x !== g).map(x => '<option value="' + x + '">→ ' + x + '</option>').join('') + '</select>' +
                        '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="copierCreneauxNiveauVersNiveau(\'' + jActif + '\',\'' + g + '\', document.getElementById(\'selCopieNivGrp_' + gSafe + '\').value, true)">📋 Struc. niv.</button>' +
                        '<button type="button" class="btn-valid" style="padding:2px 8px;" onclick="ajouterCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\')">➕ Créneau</button>' +
                    '</div>' +
                '</div>' +
                slots.map(s => {
                    const sn = normaliserSlotEDTJourNiveau(s);
                    return '<div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; padding:6px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:5px; background:#f8fafc;">' +
                        '<input type="text" style="width:62px;" value="' + escHTML(sn.debut) + '" onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'debut\', this.value)" />' +
                        '<input type="text" style="width:62px;" value="' + escHTML(sn.fin) + '" onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'fin\', this.value)" />' +
                        '<select onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'phase\', this.value); afficherEdtParams();">' +
                            PHASES_EDT_CLASSE.map(p => '<option value="' + p.key + '" ' + (sn.phase === p.key ? 'selected' : '') + '>' + p.label + '</option>').join('') +
                        '</select>' +
                        '<label style="font-size:12px;"><input type="checkbox" ' + (sn.alternanceOu ? 'checked' : '') + ' onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'alternanceOu\', this.checked); afficherEdtParams();" /> ou</label>' +
                        (sn.alternanceOu
                            ? '<select onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'phaseAlt\', this.value);">' +
                                PHASES_EDT_CLASSE.map(p => '<option value="' + p.key + '" ' + (sn.phaseAlt === p.key ? 'selected' : '') + '>' + p.label + '</option>').join('') +
                              '</select>' +
                              '<select onchange="majCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'groupeMiroir\', this.value);">' +
                                '<option value="AUTO" ' + (sn.groupeMiroir === 'AUTO' ? 'selected' : '') + '>vs Auto</option>' +
                                GROUPES_CLASSE.filter(x => x !== g).map(x => '<option value="' + x + '" ' + (sn.groupeMiroir === x ? 'selected' : '') + '>vs ' + x + '</option>').join('') +
                              '</select>'
                            : '') +
                        '<div style="display:flex; flex-wrap:wrap; gap:3px; flex:1; min-width:180px;">' +
                            mats.map(m => '<button type="button" class="prog-pill ' + (sn.matieres.includes(m) ? 'active' : '') + '" onclick="toggleMatiereCreneauEDT(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\',\'' + escJS(m) + '\')">' + escHTML(m) + '</button>').join('') +
                        '</div>' +
                        '<button type="button" class="btn-remove" style="padding:2px 6px;" onclick="supprimerCreneauEDTJourNiveau(\'' + jActif + '\',\'' + g + '\',\'' + sn.id + '\')">🗑️</button>' +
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
        '<h3 style="margin-top:0;">🌅 Banque de rituels (jours &amp; niveaux)</h3>' +
        '<div class="toolbar-row" style="margin-bottom:12px;">' +
            '<input type="text" id="inpBanqueRituelLabel" placeholder="Nouveau rituel…" style="flex:1; min-width:200px;" onkeydown="if(event.key===\'Enter\'){event.preventDefault(); ajouterRituelBanque();}" />' +
            '<span><strong>Niveaux :</strong> ' + GROUPES_CLASSE.map(g => '<label style="margin-right:5px;"><input type="checkbox" class="cb-banque-rit-groupe" value="' + g + '" checked> ' + g + '</label>').join('') + '</span>' +
            '<span><strong>Jours :</strong> ' + JOURS_SEMAINE_PROF.map(j => '<label style="margin-right:5px;"><input type="checkbox" class="cb-banque-rit-jour" value="' + j + '"> ' + j.slice(0, 3) + '</label>').join('') + '</span>' +
            '<button type="button" class="btn-valid" onclick="ajouterRituelBanque()">➕ Ajouter</button>' +
        '</div>' +
        '<table class="table-classique">' +
            '<thead><tr><th>Rituel</th><th>Niveaux</th><th>Jours</th><th>Ordre / Action</th></tr></thead>' +
            '<tbody>' +
                (banque.length
                    ? banque.map((r, i) =>
                        '<tr>' +
                            '<td><strong>' + escHTML(r.label) + '</strong></td>' +
                            '<td>' + GROUPES_CLASSE.map(g => '<button type="button" class="prog-pill ' + (r.groupes.includes(g) ? 'active' : '') + '" onclick="toggleGroupeRituelBanque(\'' + r.id + '\',\'' + g + '\')">' + g + '</button>').join('') + '</td>' +
                            '<td>' + JOURS_SEMAINE_PROF.map(j => '<button type="button" class="prog-pill ' + (r.jours.includes(j) ? 'active' : '') + '" onclick="toggleJourRituelBanque(\'' + r.id + '\',\'' + j + '\')">' + j.slice(0, 3) + '</button>').join('') + '</td>' +
                            '<td style="white-space:nowrap;">' +
                                '<button type="button" class="filter-btn" style="padding:2px 6px;" ' + (i === 0 ? 'disabled' : '') + ' onclick="deplacerRituelBanque(\'' + r.id + '\', -1)">↑</button> ' +
                                '<button type="button" class="filter-btn" style="padding:2px 6px;" ' + (i === banque.length - 1 ? 'disabled' : '') + ' onclick="deplacerRituelBanque(\'' + r.id + '\', 1)">↓</button> ' +
                                '<button type="button" class="btn-remove" style="padding:2px 6px;" onclick="supprimerRituelBanque(\'' + r.id + '\')">🗑️</button>' +
                            '</td>' +
                        '</tr>'
                    ).join('')
                    : '<tr><td colspan="4" style="text-align:center; color:#94a3b8;">Banque vide.</td></tr>') +
            '</tbody>' +
        '</table>';
}

function genererCanvasEmojisDataURI(emojis) {
    try {
        const canvas = document.createElement('canvas');
        canvas.width = 260;
        canvas.height = 260;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';
        ctx.font = '24px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        [[28, 48], [160, 62], [95, 138], [218, 165], [46, 224], [165, 226]].forEach(([x, y], idx) => {
            ctx.fillText(emojis[idx % emojis.length] || '✏️', x, y);
        });
        return canvas.toDataURL('image/png');
    } catch {
        return '';
    }
}

function appliquerModeMotif(mode) {
    const m = ['dessins', 'emojis', 'mixte', 'aucun'].includes(mode) ? mode : 'dessins';
    localStorage.setItem(STORAGE_KEYS.MOTIF, m);
    document.body.classList.remove('motif-dessins', 'motif-emojis', 'motif-mixte', 'motif-aucun');
    document.body.classList.add('motif-' + m);
    document.querySelectorAll('[data-motif]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-motif') === m);
    });
    const themeId = localStorage.getItem(STORAGE_KEYS.THEME) || 'classique';
    const themeObj = THEMES_SAISONNIERS.find(t => t.id === themeId) || THEMES_SAISONNIERS[0];
    const decor = document.getElementById('fondEmojisDecor');
    if (decor) {
        const uri = (m === 'emojis' || m === 'mixte') ? genererCanvasEmojisDataURI(themeObj.emojis) : '';
        decor.style.backgroundImage = uri ? 'url("' + uri + '")' : 'none';
    }
}

function afficherGrilleThemes() {
    const z = document.getElementById('grilleThemesSaisonniers');
    if (!z) return;
    const act = localStorage.getItem(STORAGE_KEYS.THEME) || 'classique';
    z.innerHTML = THEMES_SAISONNIERS.map(t =>
        '<button type="button" class="theme-card ' + (act === t.id ? 'active' : '') + '" onclick="appliquerThemeVisuel(\'' + t.id + '\')">' +
            '<strong>' + t.label + '</strong>' +
            '<div style="font-size:12px; color:#64748b; margin-top:4px;">' + t.desc + '</div>' +
            '<div style="font-size:14px; margin-top:6px;">' + t.emojis.join(' ') + '</div>' +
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
// CLASSE UNIQUE — SCRIPT.JS COMPLET (PARTIE 4/4)
// ==========================================

function genererHtmlFicheQuotidienneEleve(el, per, semIdx, j) {
    assurerStructureEleve(el);
    const g = getGroupeClassePourNiveau(el.niveau);
    const niv = getNiveauParcoursEleve(el);
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const lim = getLimitePlanApresRecre(per, semIdx, g, niv);
    const rits = getRituelsTableauJourNiveau(g, j);

    const rendreStrict = (ids, maxItems = null) => {
        if (!Array.isArray(ids) || !ids.length) return '<div style="color:#94a3b8;">—</div>';
        let items = ids
            .map(id => baseDonnees.find(b => b.id === id))
            .filter(a => a && activiteCompatiblePourEleveStrict(a, el));
        if (maxItems !== null) items = items.slice(0, maxItems);
        if (!items.length) return '<div style="color:#94a3b8;">—</div>';
        return items.map(a => {
            const rep = getCompteurRepetition(g, a.id);
            return '<div>☐ <strong>' + escHTML(a.ressource) + '</strong> ' + (rep > 1 ? '<em>(×' + rep + ')</em> ' : '') + getInfosActivitePourEleve(a, el).badgeLivre + '</div>';
        }).join('');
    };

    const actRev = pj.revisionId ? baseDonnees.find(b => b.id === pj.revisionId) : null;
    const revValide = actRev && activiteCompatiblePourEleveStrict(actRev, el) ? actRev : null;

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
            '<div style="margin:6px 0; padding:3px 8px; text-align:center; font-weight:700; font-size:0.82em; background:#f1f5f9; border-top:1px dashed #64748b; border-bottom:1px dashed #64748b; border-radius:4px;">☕ Récréation</div>' +
            '<div style="margin-bottom:4px;"><strong style="color:#7d6608;">✏️ Exercices &amp; Évaluations :</strong>' + rendreStrict(pj.planIds, lim) + '</div>' +
            (revValide ? '<div><strong style="color:#5b21b6;">🔁 Réactivation :</strong><div>☐ ' + escHTML(revValide.ressource) + ' ' + getInfosActivitePourEleve(revValide, el).badgeLivre + '</div></div>' : '') +
        '</div>' +
        '<div style="border-top:1px dashed #cbd5e1; padding-top:3px; font-size:0.78em; color:#64748b; display:flex; justify-content:space-between;">' +
            '<span>Bilan : 😊 &nbsp; 😐</span><span>Signature :</span>' +
        '</div>' +
    '</div>';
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
    if (sel.startsWith('GROUPE_')) pres = pres.filter(e => getGroupeClassePourNiveau(e.niveau) === sel.replace('GROUPE_', ''));
    else if (sel !== 'TOUS_ELEVES') pres = pres.filter(e => e.id === sel);

    if (!pres.length) {
        z.innerHTML = '<div class="empty-state">Aucun élève présent pour cette sélection.</div>';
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

function changementEleveImpression() { rafraichirFicheImpression(); }

function modifierTaillePoliceImpression(delta) {
    const inp = document.getElementById('printInputTaillePolice');
    if (!inp) return;
    inp.value = Math.max(6, Math.min(22, (parseFloat(inp.value) || 11) + delta));
    sauvegarderConfigImpression();
}

// ==========================================
// BASE DE DONNÉES (UNITAIRE + CRÉATION EN LOT)
// ==========================================
function getNiveauxCochesFormulaire(sel = '.cb-niveau-form') {
    return Array.from(document.querySelectorAll(sel + ':checked')).map(c => c.value);
}

function gererCocheEstLeconSimple(checked) {
    const s = document.getElementById('selectTypeRessource');
    if (checked && s) s.value = 'Leçon';
}

function ajouterTagSequenceSimple() {
    const i = document.getElementById('inputSequencePickerSimple');
    if (i?.value.trim()) { tagsSeqSimpleTemp.push(i.value.trim()); i.value = ''; rendreTagsFormulaireSimple(); }
}

function ajouterTagCompetenceSimple() {
    const i = document.getElementById('inputCompetencePickerSimple');
    if (i?.value.trim()) { tagsCompSimpleTemp.push(i.value.trim()); i.value = ''; rendreTagsFormulaireSimple(); }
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
    document.getElementById('inputLecon').value = a.lecon || '';
    document.getElementById('inputRessource').value = a.ressource || '';
    document.getElementById('selectTypeRessource').value = a.typeRes || 'Atelier';
    document.getElementById('selectPeriodeForm').value = a.periode || '';
    document.getElementById('inputVarianteJaune').value = a.refNiv1 || '';
    document.getElementById('inputPageManuel').value = a.refNiv2 || '';
    document.getElementById('inputPageOrange').value = a.refNiv3 || '';
    document.getElementById('cbEstLecon').checked = Boolean(a.estLecon);

    const nivs = (a.niveau || '').toUpperCase();
    document.querySelectorAll('.cb-niveau-form').forEach(cb => { cb.checked = nivs.includes(cb.value); });

    tagsSeqSimpleTemp = (a.sequence || '').split('|').map(s => s.trim()).filter(Boolean);
    tagsCompSimpleTemp = (a.competence || '').split('|').map(s => s.trim()).filter(Boolean);
    rendreTagsFormulaireSimple();

    const btnAnn = document.getElementById('btnAnnulerEditionBase');
    if (btnAnn) btnAnn.style.display = 'inline-block';
    document.getElementById('titreFormulaireBase')?.scrollIntoView({ behavior: 'smooth' });
}

function annulerEditionBase() {
    idEditionBase = null;
    const btnAnn = document.getElementById('btnAnnulerEditionBase');
    if (btnAnn) btnAnn.style.display = 'none';
    tagsSeqSimpleTemp = [];
    tagsCompSimpleTemp = [];
    rendreTagsFormulaireSimple();
}

function enregistrerActiviteBase() {
    const inpRes = document.getElementById('inputRessource');
    const r = (inpRes?.value || '').trim();
    const comp = tagsCompSimpleTemp.join(' | ');
    const seq = tagsSeqSimpleTemp.join(' | ') || (document.getElementById('inputSequencePickerSimple')?.value || '').trim();
    if (!r && !comp) return showToast('Saisissez au moins un intitulé d’activité.', 'error');

    const niveaux = getNiveauxCochesFormulaire('.cb-niveau-form');
    const obj = {
        id: idEditionBase || ('act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
        matiere: (document.getElementById('inputMatiere')?.value || '').trim(),
        sequence: seq,
        lecon: (document.getElementById('inputLecon')?.value || '').trim(),
        competence: comp,
        ressource: r || comp,
        typeRes: document.getElementById('selectTypeRessource')?.value || 'Atelier',
        refNiv1: (document.getElementById('inputVarianteJaune')?.value || '').trim(),
        refNiv2: (document.getElementById('inputPageManuel')?.value || '').trim(),
        refNiv3: (document.getElementById('inputPageOrange')?.value || '').trim(),
        periode: document.getElementById('selectPeriodeForm')?.value || '',
        niveau: (niveaux.length ? niveaux : ['CP']).join(', '),
        estLecon: Boolean(document.getElementById('cbEstLecon')?.checked)
    };

    if (idEditionBase) {
        const idx = baseDonnees.findIndex(x => x.id === idEditionBase);
        if (idx > -1) baseDonnees[idx] = obj;
        else baseDonnees.push(obj);
    } else {
        baseDonnees.push(obj);
    }

    if (inpRes) inpRes.value = '';
    annulerEditionBase();
    sauvegarderBase();
    postEditGlobal();
    showToast('✅ Activité enregistrée dans la base.', 'success');
}

function creerActivitesEnLot() {
    const matiere = (document.getElementById('lotMatiere')?.value || '').trim();
    const sequence = (document.getElementById('lotSequence')?.value || '').trim();
    const typeRes = document.getElementById('lotTypeRes')?.value || 'Atelier';
    const periode = document.getElementById('lotPeriode')?.value || '';
    const estLecon = Boolean(document.getElementById('cbLotEstLecon')?.checked);
    const niveaux = Array.from(document.querySelectorAll('.cb-niveau-lot:checked')).map(c => c.value);
    const lignes = (document.getElementById('lotActivitesTexte')?.value || '')
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean);

    if (!lignes.length) return showToast('Ajoutez au moins une ligne d’activité.', 'error');
    const nivStr = (niveaux.length ? niveaux : ['CP']).join(', ');

    const ajouts = lignes.map((ligne, idx) => {
        const parts = ligne.split('|').map(p => p.trim());
        const titre = parts[0] || ('Activité ' + (idx + 1));
        return {
            id: 'act_lot_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 5),
            matiere,
            sequence,
            lecon: '',
            competence: sequence,
            ressource: titre,
            typeRes: estLecon ? 'Leçon' : typeRes,
            refNiv1: parts[1] || '',
            refNiv2: parts[2] || '',
            refNiv3: parts[3] || '',
            periode,
            niveau: nivStr,
            estLecon
        };
    });

    baseDonnees.push(...ajouts);
    if (periode && sequence) {
        programmations['SEQ||' + matiere + '||' + sequence] = periode;
        sauvegarderProgrammations();
    }
    const ta = document.getElementById('lotActivitesTexte');
    if (ta) ta.value = '';
    sauvegarderBase();
    postEditGlobal();
    showToast('✅ ' + ajouts.length + ' activité(s) ajoutée(s) en lot.', 'success');
}

function supprimerActiviteBase(id) {
    baseDonnees = baseDonnees.filter(a => a.id !== id);
    sauvegarderBase();
    postEditGlobal();
}

function filtrerBaseMatiere(v) { filtreMatiereBase = v || 'Toutes'; afficherBase(); }
function filtrerBaseSequence(v) { filtreSequenceBase = v || 'Toutes'; afficherBase(); }
function filtrerBaseType(v) { filtreTypeBase = v || 'Tous'; afficherBase(); }
function cocherToutBase(checked) { document.querySelectorAll('.cb-row-base').forEach(c => { c.checked = checked; }); majBarreActionGroupeeBase(); }

function majBarreActionGroupeeBase() {
    const n = document.querySelectorAll('.cb-row-base:checked').length;
    const el = document.getElementById('nbAteliersCochesBase');
    const b = document.getElementById('barreActionGroupeeBase');
    if (el) el.textContent = n;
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
    const gActif = configQuotidien?.groupeActif || 'CM1-CM2';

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
            '<td><strong>' + escHTML(a.ressource || '') + '</strong></td>' +
            '<td>' + escHTML(a.typeRes || '') + '</td>' +
            '<td>×' + getCompteurRepetition(gActif, a.id) + '</td>' +
            '<td style="white-space:nowrap;">' +
                '<button type="button" class="filter-btn" style="padding:2px 6px;" onclick="editerActiviteBase(\'' + a.id + '\')">✏️</button> ' +
                '<button type="button" class="btn-remove" style="padding:2px 6px;" onclick="supprimerActiviteBase(\'' + a.id + '\')">🗑️</button>' +
            '</td>' +
        '</tr>'
    ).join('');
}

// ==========================================
// TABLEAU DE BORD, BILAN & SAUVEGARDE JSON
// ==========================================
function toggleAfficherArchives() { afficherArchivesDash = !afficherArchivesDash; rafraichirDashboard(); }
function viderArchives() { archivesEleves = []; sauvegarderArchives(); rafraichirDashboard(); }

function rafraichirDashboard() {
    afficherInterfacePlansQuotidiens();
    const c = document.getElementById('dashboardContent');
    if (!c) return;
    let html = '<div class="card-panel"><h3>👥 Élèves actifs : ' + eleves.length + ' • 📚 Activités : ' + baseDonnees.length + '</h3></div>';
    if (afficherArchivesDash && archivesEleves.length) {
        html += '<div class="card-panel"><h3>🎒 Archives (' + archivesEleves.length + ')</h3>' +
            archivesEleves.map(a => '<div style="margin-bottom:4px;">' + escHTML(a.nom) + ' (' + a.niveau + ') <button type="button" class="filter-btn" onclick="restaurerEleveArchive(\'' + a.id + '\')">♻️ Restaurer</button></div>').join('') +
        '</div>';
    }
    c.innerHTML = html;
}

function genererBilanEleve() {
    const id = document.getElementById('selectEleveBilan')?.value;
    const el = eleves.find(e => e.id === id);
    const z = document.getElementById('conteneurBilanEleve');
    if (!el || !z) return;
    z.innerHTML = '<div class="card-panel"><strong>' + escHTML(el.nom) + '</strong> (' + escHTML(el.niveau) + ' • ' + getLabelParcoursNiveau(getNiveauParcoursEleve(el)) + ')</div>';
}

function exporterBilanEdulivret() {
    const z = document.getElementById('conteneurBilanEleve');
    if (z) navigator.clipboard?.writeText(z.innerText || '');
    showToast('📋 Synthèse copiée.', 'success');
}

function exporterSauvegardeJSON() {
    const blob = new Blob([JSON.stringify({ baseDonnees, eleves, archivesEleves, programmations, progPeriodesData, configQuotidien, configImpression, imagesParType }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'classe-unique-' + new Date().toISOString().slice(0, 10) + '.json';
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
        if (Array.isArray(o.archivesEleves)) archivesEleves = o.archivesEleves;
        if (o.configQuotidien) configQuotidien = o.configQuotidien;
        assurerStructureConfigEtPeriodes();
        postEditGlobal();
        showToast('📥 Restauration réussie.', 'success');
    } catch {
        showToast('❌ Fichier JSON invalide.', 'error');
    }
}

function viderCacheApplication() {
    if ('caches' in window) caches.keys().then(ks => ks.forEach(k => caches.delete(k)));
    showToast('🧹 Cache PWA vidé.', 'info');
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

function majStatutFirebaseUI(txt, couleur = '#475569') {
    const el = document.getElementById('statutFirebase');
    if (el) { el.textContent = txt; el.style.color = couleur; }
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
    if (rb !== undefined) { baseDonnees = normaliserListeFirebase(rb); sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees); ch = true; }
    if (s.eleves !== undefined) { eleves = normaliserListeFirebase(s.eleves); eleves.forEach(assurerStructureEleve); sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves); ch = true; }
    const ra = s.archivesEleves !== undefined ? s.archivesEleves : s.archives;
    if (ra !== undefined) { archivesEleves = normaliserListeFirebase(ra); sauvegarderJSONLocal(STORAGE_KEYS.ARCHIVES, archivesEleves); ch = true; }
    if (s.programmations && typeof s.programmations === 'object') { programmations = s.programmations; sauvegarderJSONLocal(STORAGE_KEYS.PROG, programmations); ch = true; }
    if (s.progPeriodesData && typeof s.progPeriodesData === 'object') { progPeriodesData = s.progPeriodesData; assurerStructureConfigEtPeriodes(); sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData); ch = true; }

    if (s.configQuotidien && typeof s.configQuotidien === 'object') {
        const tLocal = Date.parse(configQuotidien?.updatedAt || 0) || 0;
        const tDist = Date.parse(s.configQuotidien?.updatedAt || 0) || 0;
        if (!configQuotidien || (tDist > 0 && tDist >= tLocal)) {
            configQuotidien = s.configQuotidien;
            assurerStructureConfigEtPeriodes();
            sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien);
            ch = true;
        }
    }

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
        .catch(() => majStatutFirebaseUI('⚠️ Échec Firebase (modifs locales conservées)', '#c0392b'));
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

// ==========================================
// NAVIGATION & INITIALISATION
// ==========================================
function majSelectsEtDatalists() {
    const mats = getMatieresReellesBase();
    const seqs = [...new Set(baseDonnees.flatMap(a => (a.sequence || '').split('|').map(s => s.trim())).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const types = Object.keys(imagesParType || TYPES_DEFAUT);

    ['selectTypeRessource', 'lotTypeRes'].forEach(id => {
        const st = document.getElementById(id);
        if (st) st.innerHTML = types.map(t => '<option value="' + escHTML(t) + '">' + (imagesParType[t] || '') + ' ' + escHTML(t) + '</option>').join('');
    });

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
    if (bn) bn.innerHTML = ['Tous', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(n => '<button type="button" class="filter-btn ' + (filtreNiveauBase === n ? 'active' : '') + '" onclick="filtreNiveauBase=\'' + n + '\'; afficherBase();">' + n + '</button>').join('');

    const dlM = document.getElementById('listeMatieresConnues');
    if (dlM) dlM.innerHTML = mats.map(m => '<option value="' + escHTML(m) + '"></option>').join('');
    const dlS = document.getElementById('listeSequencesConnues');
    if (dlS) dlS.innerHTML = seqs.map(q => '<option value="' + escHTML(q) + '"></option>').join('');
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
    if (mode === 'design') afficherGrilleThemes();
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
    rafraichirDashboard();
    rafraichirFicheImpression();
    genererBilanEleve();
}

function changerOnglet(idPage, btn) {
    try {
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
    assurerStructureConfigEtPeriodes();
    eleves.forEach(assurerStructureEleve);
    appliquerThemeVisuel(localStorage.getItem(STORAGE_KEYS.THEME) || 'classique');
    postEditGlobal();
    setTimeout(initialiserFirebaseClasse, 250);
});
