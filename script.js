// ==========================================
// CLASSE UNIQUE — SCRIPT.JS INTÉGRAL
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
    ARCHIVES: 'cu_archivesEleves_v3'
};

const PERIODES_LISTE = ['P1', 'P2', 'P3', 'P4', 'P5'];
const JOURS_SEMAINE_PROF = ['Lundi', 'Mardi', 'Jeudi', 'Vendredi'];
const GROUPES_CLASSE = ['CP', 'CE1', 'CE2', 'CM1-CM2'];
const PHASES_EDT_CLASSE = [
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
// UTILITAIRES
// ==========================================
const escHTML = s => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const escJS = s => String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '');

const normaliserTexteMatiere = v => (v || '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

function showToast(msg, type = 'info') {
    const c = document.getElementById('toast-container');
    if (!c) return;
    const d = document.createElement('div');
    d.className = 'toast ' + (type === 'success' ? 'success' : (type === 'error' ? 'error' : ''));
    d.textContent = msg;
    c.appendChild(d);
    setTimeout(() => {
        d.style.opacity = '0';
        setTimeout(() => d.remove(), 260);
    }, 3000);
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
function creerProgPeriodesDefaut() {
    const periodes = {};
    PERIODES_LISTE.forEach((p, i) => {
        periodes[p] = {
            nom: p,
            semaines: Array.from({ length: 7 }, (_, s) => ({ numero: s + 1, dateDebut: '' })),
            ordre: i + 1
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
    JOURS_SEMAINE_PROF.forEach(jour => {
        edt[jour] = {};
        GROUPES_CLASSE.forEach(groupe => {
            edt[jour][groupe] = [
                { id: groupe + '_' + jour + '_1', debut: '08h40', fin: '09h00', phase: 'lecon', matieres: [] },
                { id: groupe + '_' + jour + '_2', debut: '09h00', fin: '09h20', phase: 'autonomie', matieres: [] },
                { id: groupe + '_' + jour + '_3', debut: '10h40', fin: '11h20', phase: 'plan', matieres: [] },
                { id: groupe + '_' + jour + '_4', debut: '13h45', fin: '14h05', phase: 'reactivation', matieres: [] }
            ];
        });
    });
    return edt;
}

function creerConfigQuotidienDefaut() {
    const quotasParGroupe = {};
    const ordreLeconsParGroupe = {};
    GROUPES_CLASSE.forEach(g => {
        quotasParGroupe[g] = { autonomie1: 2, planNiv1: 2, planNiv2: 3, planNiv3: 4, inclureRevision: true };
        ordreLeconsParGroupe[g] = [];
    });
    return {
        jourActif: 'Lundi',
        groupeActif: 'CM1-CM2',
        plans: {},
        quotasParGroupe,
        quotasLeconsSemaine: {
            CP: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 0 },
            CE1: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1 },
            CE2: { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1 },
            'CM1-CM2': { maths: 2, orthographe: 1, grammaire: 1, conjugaison: 1 }
        },
        creneauxVerrouilles: {},
        ordreLeconsParGroupe,
        exercicesDejaPlaces: {},
        revisionsCfg: { maxRepropositionsAutonomie: 4 },
        limitesPlanApresRecre: { mode: 'periode', parPeriode: { P1: 3, P2: 3, P3: 3, P4: 3, P5: 3 }, parSemaine: {} },
        etatsLecons: {},
        leconsValidees: {},
        fragmentsLecons: {},
        rituelsEntree: [
            { id: 'rit_1', label: 'Dictée du jour', jours: ['Lundi', 'Mardi', 'Jeudi', 'Vendredi'], groupes: ['CE1', 'CE2', 'CM1-CM2'] },
            { id: 'rit_2', label: 'Phrase du jour', jours: ['Lundi', 'Jeudi'], groupes: ['CP', 'CE1', 'CE2', 'CM1-CM2'] },
            { id: 'rit_3', label: 'Problème du jour', jours: ['Mardi', 'Vendredi'], groupes: ['CP', 'CE1', 'CE2', 'CM1-CM2'] }
        ],
        edtParJourNiveau: creerEDTJourNiveauDefaut()
    };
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
    if (!configQuotidien.quotasLeconsSemaine) configQuotidien.quotasLeconsSemaine = def.quotasLeconsSemaine;
    if (!configQuotidien.creneauxVerrouilles) configQuotidien.creneauxVerrouilles = {};
    if (!configQuotidien.limitesPlanApresRecre) configQuotidien.limitesPlanApresRecre = def.limitesPlanApresRecre;
    if (!configQuotidien.etatsLecons) configQuotidien.etatsLecons = {};
    if (!configQuotidien.leconsValidees) configQuotidien.leconsValidees = {};
    if (!Array.isArray(configQuotidien.rituelsEntree) || !configQuotidien.rituelsEntree.length) {
        configQuotidien.rituelsEntree = def.rituelsEntree;
    }
    if (!configQuotidien.edtParJourNiveau || typeof configQuotidien.edtParJourNiveau !== 'object') {
        configQuotidien.edtParJourNiveau = creerEDTJourNiveauDefaut();
    }
    const edtDef = creerEDTJourNiveauDefaut();
    JOURS_SEMAINE_PROF.forEach(j => {
        if (!configQuotidien.edtParJourNiveau[j]) configQuotidien.edtParJourNiveau[j] = {};
        GROUPES_CLASSE.forEach(g => {
            if (!Array.isArray(configQuotidien.edtParJourNiveau[j][g])) {
                configQuotidien.edtParJourNiveau[j][g] = edtDef[j][g];
            }
        });
    });
}

function sauvegarderBase() {
    sauvegarderJSONLocal(STORAGE_KEYS.BASE, baseDonnees);
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ base: baseDonnees });
}
function sauvegarderEleves() {
    sauvegarderJSONLocal(STORAGE_KEYS.ELEVES, eleves);
    const m = {};
    eleves.forEach((e, i) => { m[e.id || ('el_' + i)] = e; });
    if (typeof pousserBranchesFirebase === 'function') pousserBranchesFirebase({ eleves: m });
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
// ÉLÈVES & FILTRAGE STRICT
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

const getNiveauParcoursEleve = e => [1, 2, 3].includes(parseInt(e?.parcoursNiveau)) ? parseInt(e.parcoursNiveau) : 2;
const getLabelParcoursNiveau = n => n === 1 ? '🟢 Niveau 1' : (n === 3 ? '🟠 Niveau 3' : '🟡 Niveau 2');
const getGroupeClassePourNiveau = n => (n === 'CM1' || n === 'CM2') ? 'CM1-CM2' : (GROUPES_CLASSE.includes(n) ? n : 'CP');

function getElevesTries(inc = false) {
    const o = { CP: 1, CE1: 2, CE2: 3, CM1: 4, CM2: 5 };
    return (inc ? [...eleves, ...archivesEleves] : [...eleves])
        .sort((a, b) => (o[a.niveau] || 99) - (o[b.niveau] || 99) || (a.nom || '').localeCompare(b.nom || '', 'fr'));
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

const estDateBloquee = d => d ? (progPeriodesData?.datesBloquees || []).find(b => b.dateISO === d) || null : null;

function estEleveAbsentCeJour(e, d, j, m = 'journee') {
    if (!e) return false;
    assurerStructureEleve(e);
    return Boolean((d && e.absencesPonctuelles.includes(d)) || (j && (e.absencesRecurrentes.includes(j) || (m && e.absencesRecurrentes.includes(j + '_' + m)))));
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

function creerEleve() {
    const n = (document.getElementById('nouvelEleveNom')?.value || '').trim();
    const niv = document.getElementById('nouvelEleveNiveau')?.value || 'CP';
    if (!n) return showToast('Prénom requis', 'error');
    const el = { id: 'el_' + Date.now(), nom: n, niveau: niv, parcoursNiveau: 2, absencesRecurrentes: [], absencesPonctuelles: [] };
    eleves.push(el);
    idEleveCourant = el.id;
    document.getElementById('nouvelEleveNom').value = '';
    sauvegarderEleves();
    majListeEleves();
    showToast('👤 Élève ajouté', 'success');
}

function supprimerEleve() {
    const i = eleves.findIndex(e => e.id === idEleveCourant);
    if (i === -1 || !confirm('Supprimer ' + eleves[i].nom + ' ?')) return;
    eleves.splice(i, 1);
    idEleveCourant = eleves[0]?.id || '';
    sauvegarderEleves();
    majListeEleves();
}

function majListeEleves() {
    const l = getElevesTries(false);
    const s = document.getElementById('selectEleveProfile');
    if (s) s.innerHTML = '<option value="">-- Élève --</option>' + l.map(e => '<option value="' + e.id + '" ' + (e.id === idEleveCourant ? 'selected' : '') + '>' + escHTML(e.nom) + ' (' + e.niveau + ')</option>').join('');
    const act = Boolean(idEleveCourant && l.some(e => e.id === idEleveCourant));
    const bE = document.getElementById('btnEditEleve');
    const bS = document.getElementById('btnSupprEleve');
    if (bE) bE.style.display = act ? 'inline-block' : 'none';
    if (bS) bS.style.display = act ? 'inline-block' : 'none';

    const si = document.getElementById('selectEleveImpression');
    if (si) {
        const v = si.value || 'TOUS_ELEVES';
        si.innerHTML = '<option value="TOUS_ELEVES">📚 TOUS</option>' +
            GROUPES_CLASSE.map(g => '<option value="GROUPE_' + g + '">👥 ' + g + '</option>').join('') +
            l.map(e => '<option value="' + e.id + '">👤 ' + escHTML(e.nom) + ' (' + e.niveau + ')</option>').join('');
        si.value = v;
    }
}

function ouvrirModalEditionEleve() {
    const el = eleves.find(e => e.id === idEleveCourant);
    if (!el) return;
    let m = document.getElementById('modalEl');
    if (!m) {
        m = document.createElement('div');
        m.id = 'modalEl';
        m.className = 'modal-overlay no-print';
        document.body.appendChild(m);
    }
    const n = getNiveauParcoursEleve(el);
    m.innerHTML = '<div class="modal-card" style="max-width:480px;"><h3>' + escHTML(el.nom) + '</h3>' +
        '<label>Classe <select id="edC">' + ['CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(c => '<option ' + (el.niveau === c ? 'selected' : '') + '>' + c + '</option>').join('') + '</select></label>' +
        '<div style="margin:10px 0;">' + [1, 2, 3].map(x => '<label style="margin-right:8px;"><input type="radio" name="edP" value="' + x + '" ' + (n === x ? 'checked' : '') + '> ' + getLabelParcoursNiveau(x) + '</label>').join('') + '</div>' +
        '<button class="btn-valid" onclick="sauvegarderEditionEleve(\'' + el.id + '\')">💾 OK</button> <button class="filter-btn" onclick="fermerModal(\'modalEl\')">Fermer</button></div>';
    m.style.display = 'flex';
}

function sauvegarderEditionEleve(id) {
    const el = eleves.find(e => e.id === id);
    if (!el) return;
    el.niveau = document.getElementById('edC').value;
    el.parcoursNiveau = parseInt(document.querySelector('input[name="edP"]:checked')?.value) || 2;
    sauvegarderEleves();
    fermerModal('modalEl');
    majListeEleves();
    rafraichirFicheImpression();
}

function ouvrirModalFinAnneePassage() {
    showToast('Archivage disponible dans Tableau de bord.', 'info');
}

// ==========================================
// RÈGLES MÉTIER, EDT PAR JOUR / NIVEAU / PHASE & COMBLEMENT
// ==========================================
const estLeconProf = a => Boolean(a && (a.estLecon || ['leçon', 'lecon'].includes((a.typeRes || '').trim().toLowerCase())));
const estSupportAutonomieEtRevisionAuto = a => Boolean(a && !estLeconProf(a) && ['jeu', 'anton', 'atelier'].some(k => normaliserTexteMatiere(a.typeRes || '').includes(k)));

function actCompatibleAvecGroupeClasse(a, g) {
    if (!a) return false;
    const n = (a.niveau || '').toUpperCase();
    if (!n || n === 'TOUS') return true;
    return g === 'CM1-CM2' ? (n.includes('CM1') || n.includes('CM2')) : n.includes(g.toUpperCase());
}

function activiteAppartientASequence(a, s) {
    if (!a || !s) return false;
    const c = s.trim().toLowerCase(), x = (a.sequence || '').trim().toLowerCase();
    return Boolean(x && (x.split('|').map(t => t.trim()).includes(c) || x === c));
}

function getInfosActivitePourEleve(a, e) {
    const n = getNiveauParcoursEleve(e);
    const ref = n === 1 ? (a.refNiv1 || a.refNiv2 || '') : (n === 3 ? (a.refNiv3 || a.refNiv2 || '') : (a.refNiv2 || ''));
    const st = n === 1 ? 'background:#e6f4ea;color:#1e6f50;' : (n === 3 ? 'background:#fdebd0;color:#9c640c;' : 'background:#fef9e7;color:#7d6608;');
    return { badgeLivre: ref ? '<span style="' + st + 'padding:1px 6px;border-radius:4px;font-size:11px;font-weight:bold;">' + escHTML(ref) + '</span>' : '' };
}

function getLimitePlanApresRecre(per, semIdx, g, niv) {
    const cfg = configQuotidien?.limitesPlanApresRecre;
    if (cfg?.mode === 'semaine') {
        const v = cfg.parSemaine?.[(per || 'P1') + '||' + (parseInt(semIdx) || 0)];
        if (v !== undefined) return Math.max(1, parseInt(v) || 3);
    }
    const vp = cfg?.parPeriode?.[per || 'P1'];
    if (vp !== undefined) return Math.max(1, parseInt(vp) || 3);
    return niv === 1 ? 2 : (niv === 3 ? 4 : 3);
}

function definirLimitePlanApresRecre(mode, per, semIdx, val) {
    configQuotidien.limitesPlanApresRecre.mode = mode === 'semaine' ? 'semaine' : 'periode';
    const nb = Math.max(1, Math.min(20, parseInt(val) || 3));
    if (mode === 'semaine') configQuotidien.limitesPlanApresRecre.parSemaine[(per || 'P1') + '||' + (parseInt(semIdx) || 0)] = nb;
    else configQuotidien.limitesPlanApresRecre.parPeriode[per || 'P1'] = nb;
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function getEtatLeconSeance(p, s, g, j, id) {
    const k = (p || 'P1') + '||' + (parseInt(s) || 0) + '||' + g + '||' + j + '||' + id;
    return configQuotidien?.etatsLecons?.[k] || (configQuotidien?.leconsValidees?.[k] ? 'terminee' : 'en_cours');
}

function definirEtatLeconSeance(p, s, g, j, id, et) {
    const k = (p || 'P1') + '||' + (parseInt(s) || 0) + '||' + g + '||' + j + '||' + id;
    configQuotidien.etatsLecons[k] = et;
    configQuotidien.leconsValidees[k] = et === 'terminee';
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

const estCreneauVerrouille = (p, s, g, j) => Boolean(configQuotidien?.creneauxVerrouilles?.[(p || 'P1') + '||' + (parseInt(s) || 0) + '||' + g + '||' + j]);

function toggleVerrouCreneau(p, s, g, j) {
    const k = (p || 'P1') + '||' + (parseInt(s) || 0) + '||' + g + '||' + j;
    configQuotidien.creneauxVerrouilles[k] = !configQuotidien.creneauxVerrouilles[k];
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

const getRituelsDuJour = (g, j) => (configQuotidien?.rituelsEntree || []).filter(r => (!r.jours || r.jours.includes(j)) && (!r.groupes || r.groupes.includes(g)));

function ajouterRituelEntree() {
    const l = (document.getElementById('inpNewRituelLabel')?.value || '').trim();
    if (!l) return;
    const js = Array.from(document.querySelectorAll('.cb-rituel-jour:checked')).map(c => c.value);
    configQuotidien.rituelsEntree.push({ id: 'rit_' + Date.now(), label: l, jours: js.length ? js : [...JOURS_SEMAINE_PROF], groupes: [...GROUPES_CLASSE] });
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

function supprimerRituelEntree(id) {
    configQuotidien.rituelsEntree = (configQuotidien.rituelsEntree || []).filter(r => r.id !== id);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    rafraichirFicheImpression();
}

// Gestion EDT par jour & niveau
function ajouterCreneauEDTJourNiveau(jour, groupe) {
    assurerStructureConfigEtPeriodes();
    const liste = configQuotidien.edtParJourNiveau[jour][groupe];
    const dernier = liste[liste.length - 1];
    liste.push({ id: 'slot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), debut: dernier?.fin || '08h40', fin: '09h00', phase: 'lecon', matieres: [] });
    sauvegarderConfigQuotidien();
    afficherProgrammation();
}

function supprimerCreneauEDTJourNiveau(jour, groupe, slotId) {
    assurerStructureConfigEtPeriodes();
    configQuotidien.edtParJourNiveau[jour][groupe] = (configQuotidien.edtParJourNiveau[jour][groupe] || []).filter(s => s.id !== slotId);
    sauvegarderConfigQuotidien();
    afficherProgrammation();
}

function majCreneauEDTJourNiveau(jour, groupe, slotId, champ, valeur) {
    assurerStructureConfigEtPeriodes();
    const slot = (configQuotidien.edtParJourNiveau[jour][groupe] || []).find(s => s.id === slotId);
    if (!slot) return;
    slot[champ] = valeur;
    sauvegarderConfigQuotidien();
}

function toggleMatiereCreneauEDT(jour, groupe, slotId, matiere) {
    assurerStructureConfigEtPeriodes();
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
    assurerStructureConfigEtPeriodes();
    const m = (motif || '').trim() || 'Jour bloqué';
    progPeriodesData.evenementsPeriodes[per].push({ id: 'evt_' + Date.now(), dateISO: dateISO || '', motif: m });
    if (dateISO && !progPeriodesData.datesBloquees.some(b => b.dateISO === dateISO)) progPeriodesData.datesBloquees.push({ dateISO, motif: m });
    sauvegarderProgPeriodes();
    afficherProgrammation();
}

function supprimerEvenementPeriode(per, id) {
    const ev = (progPeriodesData.evenementsPeriodes[per] || []).find(e => e.id === id);
    progPeriodesData.evenementsPeriodes[per] = (progPeriodesData.evenementsPeriodes[per] || []).filter(e => e.id !== id);
    if (ev?.dateISO) progPeriodesData.datesBloquees = progPeriodesData.datesBloquees.filter(b => b.dateISO !== ev.dateISO);
    sauvegarderProgPeriodes();
    afficherProgrammation();
}

function compterCapaciteLeconsEDTPeriode(per, groupe) {
    assurerStructureConfigEtPeriodes();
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
            slots.filter(s => s.phase === 'lecon' && Array.isArray(s.matieres) && s.matieres.length).forEach(s => {
                const part = 1 / s.matieres.length;
                s.matieres.forEach(m => { cap[m] = (cap[m] || 0) + part; });
            });
        });
    });
    return { joursActifs, capaciteParMatiere: cap };
}

function remplirPlanSelonEDTJourNiveau(per, semIdx, groupe) {
    assurerStructureConfigEtPeriodes();
    const evts = progPeriodesData.evenementsPeriodes[per] || [];
    const usedLecons = new Set();
    const usedExos = new Set();

    JOURS_SEMAINE_PROF.forEach(j => {
        if (estCreneauVerrouille(per, semIdx, groupe, j)) return;
        const d = getDateISODuCreneau(per, semIdx, j);
        if (estDateBloquee(d) || evts.some(e => d && e.dateISO === d)) return;

        const pj = assurerPlanQuotidienExiste(per, semIdx, groupe, j);
        const slots = configQuotidien.edtParJourNiveau?.[j]?.[groupe] || [];
        const lecons = [], auto = [], plan = [];
        let rev = null;

        slots.forEach(s => {
            const mats = (s.matieres || []).map(normaliserTexteMatiere);
            const matchMat = a => !mats.length || mats.some(m => normaliserTexteMatiere(a.matiere || '').includes(m) || m.includes(normaliserTexteMatiere(a.matiere || '')));

            if (s.phase === 'lecon') {
                const a = baseDonnees.find(x => x && estLeconProf(x) && !usedLecons.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedLecons.add(a.id); lecons.push(a.id); }
            } else if (s.phase === 'autonomie') {
                const a = baseDonnees.find(x => x && estSupportAutonomieEtRevisionAuto(x) && !usedExos.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedExos.add(a.id); auto.push(a.id); }
            } else if (s.phase === 'plan') {
                const a = baseDonnees.find(x => x && !estLeconProf(x) && !usedExos.has(x.id) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) { usedExos.add(a.id); plan.push(a.id); }
            } else if (s.phase === 'reactivation' && !rev) {
                const a = baseDonnees.find(x => x && !estLeconProf(x) && actCompatibleAvecGroupeClasse(x, groupe) && matchMat(x));
                if (a) rev = a.id;
            }
        });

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
            const slots = (configQuotidien.edtParJourNiveau?.[j]?.[g] || []).filter(s => s.phase === 'lecon' && s.matieres?.length);
            slots.forEach((s, idx) => {
                if (!pj.lecon1Ids?.[idx]) {
                    cand.push({ per, semIdx: sIdx, jour: j, horaire: s.debut + '-' + s.fin, matieresCibles: s.matieres });
                }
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
}

function appliquerToutesPropositionsComblement() {
    dernieresPropositionsComblement.forEach((_, i) => appliquerPropositionComblementParIndex(i));
}

// ==========================================
// PLANS QUOTIDIENS & PROGRAMMATION MULTI-PÉRIODES
// ==========================================
function assurerPlanQuotidienExiste(per, semIdx, g, j) {
    assurerStructureConfigEtPeriodes();
    const k = (per || 'P1') + '||' + (parseInt(semIdx) || 0) + '||' + g + '||' + j;
    if (!configQuotidien.plans[k]) configQuotidien.plans[k] = { lecon1Ids: [], autonomie1Ids: [], planIds: [], revisionId: null, comblementsEDT: {} };
    return configQuotidien.plans[k];
}

function retirerActivitePlanQuotidien(p, s, g, j, ch, id) {
    const pj = assurerPlanQuotidienExiste(p, s, g, j);
    pj[ch] = (pj[ch] || []).filter(x => x !== id);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function afficherInterfacePlansQuotidiens() {
    const zone = document.getElementById('zonePlansQuotidiensParNiveau');
    if (!zone) return;
    assurerStructureConfigEtPeriodes();
    const per = progPeriodesData.periodeActiveDash || 'P1', semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    const g = configQuotidien.groupeActif || 'CM1-CM2', j = configQuotidien.jourActif || 'Lundi';
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const lim = getLimitePlanApresRecre(per, semIdx, g, 2);
    const rits = getRituelsDuJour(g, j);
    const actRev = pj.revisionId ? baseDonnees.find(b => b.id === pj.revisionId) : null;

    const rendre = (ids, ch, isLec = false) => !ids?.length
        ? '<small style="color:#64748b;">Aucun élément.</small>'
        : ids.map(id => {
            const a = baseDonnees.find(b => b.id === id);
            if (!a) return '';
            const cb = pj.comblementsEDT?.[id] ? ' <span class="seq-tag-pill">Comblé (' + escHTML(pj.comblementsEDT[id].matiereOrigineEDT) + ')</span>' : '';
            const ctrl = isLec ? '<select onchange="definirEtatLeconSeance(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + id + '\',this.value)"><option value="en_cours" ' + (getEtatLeconSeance(per, semIdx, g, j, id) === 'en_cours' ? 'selected' : '') + '>⏳</option><option value="terminee" ' + (getEtatLeconSeance(per, semIdx, g, j, id) === 'terminee' ? 'selected' : '') + '>✅</option></select>' : '';
            return '<div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:4px;"><span><strong>' + escHTML(a.ressource) + '</strong>' + cb + ctrl + '</span><button class="btn-remove" style="padding:1px 6px;" onclick="retirerActivitePlanQuotidien(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\',\'' + ch + '\',\'' + id + '\')">✖</button></div>';
        }).join('');

    zone.innerHTML =
        '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;"><h2 style="margin:0;color:#1b4f72;">🗓️ Plans Quotidiens — ' + g + ' (' + per + ' S' + (semIdx + 1) + ' ' + j + ')</h2><div>' +
        PERIODES_LISTE.map(p => '<button class="filter-btn ' + (p === per ? 'active' : '') + '" onclick="progPeriodesData.periodeActiveDash=\'' + p + '\';progPeriodesData.semaineIndexDash=0;sauvegarderProgPeriodes();afficherInterfacePlansQuotidiens();">' + p + '</button>').join('') +
        '</div></div>' +
        '<div class="toolbar-row" style="margin-bottom:8px;">' +
        GROUPES_CLASSE.map(x => '<button class="filter-btn ' + (x === g ? 'active' : '') + '" onclick="configQuotidien.groupeActif=\'' + x + '\';sauvegarderConfigQuotidien();afficherInterfacePlansQuotidiens();">' + x + '</button>').join('') +
        JOURS_SEMAINE_PROF.map(x => '<button class="filter-btn ' + (x === j ? 'active' : '') + '" onclick="configQuotidien.jourActif=\'' + x + '\';sauvegarderConfigQuotidien();afficherInterfacePlansQuotidiens();">' + x + '</button>').join('') +
        '<button class="filter-btn" style="margin-left:auto;" onclick="toggleVerrouCreneau(\'' + per + '\',' + semIdx + ',\'' + g + '\',\'' + j + '\')">' + (estCreneauVerrouille(per, semIdx, g, j) ? '🔒 Déverrouiller' : '📌 Verrouiller') + '</button></div>' +
        '<div style="background:#fef9e7;border:1px solid #f1c40f;border-radius:8px;padding:8px;margin-bottom:10px;font-size:12px;"><strong>🌅 Rituels :</strong> ' +
        rits.map(r => '<span class="seq-tag-pill">' + escHTML(r.label) + ' <span class="comp-tag-remove" onclick="supprimerRituelEntree(\'' + r.id + '\')">×</span></span>').join(' ') +
        '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;"><input type="text" id="inpNewRituelLabel" placeholder="Nouveau rituel..." />' +
        JOURS_SEMAINE_PROF.map(x => '<label><input type="checkbox" class="cb-rituel-jour" value="' + x + '" checked> ' + x + '</label>').join('') +
        '<button class="filter-btn" onclick="ajouterRituelEntree()">➕ Rituel</button></div></div>' +
        '<div class="toolbar-row" style="margin-bottom:10px;"><button class="btn-action" onclick="remplirPlanSelonEDTJourNiveau(\'' + per + '\',' + semIdx + ',\'' + g + '\')">⏱️ Remplir selon EDT du jour</button></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">' +
        '<div class="dash-card"><h4>👩‍🏫 Leçons (avant récré)</h4>' + rendre(pj.lecon1Ids, 'lecon1Ids', true) + '</div>' +
        '<div class="dash-card"><h4>🎲 Jeux, Anton &amp; Ateliers</h4>' + rendre(pj.autonomie1Ids, 'autonomie1Ids') + '</div>' +
        '<div class="dash-card"><h4>☕ Après récré : Plan (max ' + lim + ')</h4>' + rendre((pj.planIds || []).slice(0, lim), 'planIds') + '</div>' +
        '<div class="dash-card"><h4>🔁 Réactivation</h4>' + (actRev ? escHTML(actRev.ressource) : '<small>Aucune</small>') + '</div></div>';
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
    const cont = document.getElementById('contenuProgrammation');
    if (!cont) return;
    assurerStructureConfigEtPeriodes();

    const niv = document.getElementById('selectNiveauProg')?.value || 'Tous';
    const matF = document.getElementById('selectMatiereProg')?.value || 'Toutes';
    const perF = document.getElementById('selectPeriodeProg')?.value || 'Toutes';
    const g = configQuotidien.groupeActif || 'CM1-CM2';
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

        html += '<div class="card-panel" style="margin-bottom:12px;"><h3>' + escHTML(m) + '</h3><table class="table-classique"><thead><tr><th>Séquence</th><th>Volume</th><th>Périodes</th></tr></thead><tbody>' +
            lignes.map(it => {
                const k = m + '||' + it.sq, open = sequencesDeplieesProg.has(k);
                const pills = PERIODES_LISTE.map(p => '<button class="prog-pill ' + (it.ps.includes(p) ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(it.sq) + '\',\'' + p + '\')">' + p + '</button>').join('') +
                    '<button class="prog-pill ' + (it.ps.length === 5 ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(it.sq) + '\',\'ANNEE\')">Année</button>' +
                    '<button class="prog-pill ' + (it.ps.length === 0 ? 'active' : '') + '" onclick="togglePeriodeSequence(\'' + escJS(m) + '\',\'' + escJS(it.sq) + '\',\'Non_affecte\')">Non affecté</button>';
                const det = open ? '<tr style="background:#f8fafc;"><td colspan="3">' + it.acts.map(a => estLeconProf(a) ? '<div>👩‍🏫 ' + escHTML(a.ressource) + ' <select onchange="reglerNbFragmentsSequenceLecon(\'' + escJS(a.id) + '\',this.value)">' + [1, 2, 3, 4, 5, 6].map(n => '<option value="' + n + '" ' + ((parseInt(a.nbFragmentsTotal) || 1) === n ? 'selected' : '') + '>' + n + 'x</option>').join('') + '</select></div>' : '<div>📌 ' + escHTML(a.ressource) + '</div>').join('') + '</td></tr>' : '';
                return '<tr><td><button class="filter-btn" style="padding:1px 6px;margin-right:6px;" onclick="toggleAccordionSequenceProg(\'' + escJS(k) + '\')">' + (open ? '▴' : '▾') + '</button><strong>' + escHTML(it.sq) + '</strong></td><td><strong>' + it.nbL + '</strong> lec • <strong>' + it.nbA + '</strong> act<br><small>' + escHTML(formaterResumeCategoriesSequence(it.acts)) + '</small></td><td style="white-space:nowrap;">' + pills + '</td></tr>' + det;
            }).join('') + '</tbody></table></div>';
    });

    const diag = analyserDesequilibresEtPropositionsComblement(perA, g, seqResume);
    dernieresPropositionsComblement = diag.propositions;
    const evts = progPeriodesData.evenementsPeriodes[perA] || [];

    const edtBloc = '<div class="card-panel" style="margin-bottom:12px;">' +
        '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;"><h3 style="margin:0;color:#1b4f72;">⏱️ Emploi du temps type par jour &amp; niveau (' + escHTML(configQuotidien.jourActif) + ')</h3><button class="btn-valid" onclick="remplirPlanSelonEDTJourNiveau(\'' + perA + '\',' + semIdx + ',\'' + g + '\')">⚡ Remplir selon EDT</button></div>' +
        GROUPES_CLASSE.map(grp => {
            const slots = configQuotidien.edtParJourNiveau[configQuotidien.jourActif][grp] || [];
            return '<div class="dash-card" style="margin-bottom:8px;">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><strong>👥 ' + grp + '</strong><button class="filter-btn" style="padding:2px 8px;" onclick="ajouterCreneauEDTJourNiveau(\'' + configQuotidien.jourActif + '\',\'' + grp + '\')">➕ Créneau</button></div>' +
                slots.map(s =>
                    '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px;border:1px solid #e2e8f0;border-radius:6px;margin-bottom:4px;background:#f8fafc;">' +
                    '<input type="text" value="' + escHTML(s.debut) + '" style="width:62px;" onchange="majCreneauEDTJourNiveau(\'' + configQuotidien.jourActif + '\',\'' + grp + '\',\'' + s.id + '\',\'debut\',this.value)" />' +
                    '<input type="text" value="' + escHTML(s.fin) + '" style="width:62px;" onchange="majCreneauEDTJourNiveau(\'' + configQuotidien.jourActif + '\',\'' + grp + '\',\'' + s.id + '\',\'fin\',this.value)" />' +
                    '<select onchange="majCreneauEDTJourNiveau(\'' + configQuotidien.jourActif + '\',\'' + grp + '\',\'' + s.id + '\',\'phase\',this.value)">' + PHASES_EDT_CLASSE.map(ph => '<option value="' + ph.key + '" ' + (s.phase === ph.key ? 'selected' : '') + '>' + ph.label + '</option>').join('') + '</select>' +
                    '<div style="display:flex;flex-wrap:wrap;gap:3px;flex:1;">' + matieresBase.map(m => '<button class="prog-pill ' + ((s.matieres || []).includes(m) ? 'active' : '') + '" onclick="toggleMatiereCreneauEDT(\'' + configQuotidien.jourActif + '\',\'' + grp + '\',\'' + s.id + '\',\'' + escJS(m) + '\')">' + escHTML(m) + '</button>').join('') + '</div>' +
                    '<button class="btn-remove" style="padding:2px 6px;" onclick="supprimerCreneauEDTJourNiveau(\'' + configQuotidien.jourActif + '\',\'' + grp + '\',\'' + s.id + '\')">🗑️</button></div>'
                ).join('') + '</div>';
        }).join('') +
        '<div style="margin-top:8px;"><strong>📊 Décompte ' + perA + ' (' + diag.joursActifs + ' j.) :</strong> ' + diag.lignes.map(l => '<span class="seq-tag-pill" style="color:' + l.couleur + ';border-color:' + l.couleur + ';">' + escHTML(l.mat) + ' : ' + l.prev + '/' + l.cap + ' (' + l.statut + ')</span>').join(' ') + '</div>' +
        (diag.propositions.length ? '<div style="margin-top:8px;padding:8px;background:#fffbeb;border:1px solid #f59e0b;border-radius:8px;"><strong>💡 Comblements :</strong> <button class="btn-action" style="padding:2px 8px;" onclick="appliquerToutesPropositionsComblement()">⚡ Tout combler</button>' + diag.propositions.map((p, i) => '<div style="font-size:12px;margin-top:4px;">S' + (p.semIdx + 1) + ' ' + p.jour + ' (' + p.horaire + ') : <strong>' + escHTML(p.matiereOrigineEDT) + '</strong> → <strong>' + escHTML(p.leconTitre) + '</strong> <button class="btn-valid" style="padding:1px 6px;" onclick="appliquerPropositionComblementParIndex(' + i + ')">➕ Combler</button></div>').join('') + '</div>' : '') +
        '<div style="margin-top:8px;"><strong>🚫 Jours fériés / événements (' + perA + ') :</strong> <input type="date" id="inpEvtDate_' + perA + '" /> <input type="text" id="inpEvtMotif_' + perA + '" placeholder="Motif..." /> <button class="filter-btn" onclick="ajouterEvenementPeriode(\'' + perA + '\',document.getElementById(\'inpEvtDate_' + perA + '\').value,document.getElementById(\'inpEvtMotif_' + perA + '\').value)">➕ Bloquer</button> ' + evts.map(ev => '<span class="seq-tag-pill">' + escHTML(ev.dateISO) + ' ' + escHTML(ev.motif) + ' <span class="comp-tag-remove" onclick="supprimerEvenementPeriode(\'' + perA + '\',\'' + ev.id + '\')">×</span></span>').join(' ') + '</div></div>';

    cont.innerHTML = edtBloc +
        '<div class="toolbar-row" style="margin-bottom:10px;"><button class="filter-btn ' + (filtreProgSpecial === 'tous' ? 'active' : '') + '" onclick="filtreProgSpecial=\'tous\';afficherProgrammation();">Toutes</button><button class="filter-btn ' + (filtreProgSpecial === 'cheval' ? 'active' : '') + '" onclick="filtreProgSpecial=\'cheval\';afficherProgrammation();">Multi-périodes</button><button class="filter-btn ' + (filtreProgSpecial === 'incomplet' ? 'active' : '') + '" onclick="filtreProgSpecial=\'incomplet\';afficherProgrammation();">Incomplets</button></div>' +
        '<p><strong>' + total + '</strong> séquence(s).</p>' + (total ? html : '<div class="empty-state">Aucune séquence.</div>');
}

// ==========================================
// IMPRESSION (4/A4, FILTRAGE STRICT, RÉCRÉATION AVANT EXERCICES)
// ==========================================
function genererHtmlFicheQuotidienneEleve(el, per, semIdx, j) {
    assurerStructureEleve(el);
    const g = getGroupeClassePourNiveau(el.niveau);
    const niv = getNiveauParcoursEleve(el);
    const pj = assurerPlanQuotidienExiste(per, semIdx, g, j);
    const lim = getLimitePlanApresRecre(per, semIdx, g, niv);
    const rits = getRituelsDuJour(g, j);

    const rendreStrict = (ids, maxItems = null) => {
        if (!Array.isArray(ids) || !ids.length) return '<div style="color:#94a3b8;">—</div>';
        let items = ids.map(id => baseDonnees.find(b => b.id === id)).filter(a => a && activiteCompatiblePourEleveStrict(a, el));
        if (maxItems !== null) items = items.slice(0, maxItems);
        if (!items.length) return '<div style="color:#94a3b8;">—</div>';
        return items.map(a => '<div>☐ <strong>' + escHTML(a.ressource) + '</strong> ' + getInfosActivitePourEleve(a, el).badgeLivre + '</div>').join('');
    };

    const actRev = pj.revisionId ? baseDonnees.find(b => b.id === pj.revisionId) : null;
    const revValide = actRev && activiteCompatiblePourEleveStrict(actRev, el) ? actRev : null;

    return '<div class="fiche-quotidienne-card" style="border:1.5px solid #1b4f72;border-radius:8px;padding:8px 10px;background:#fff;display:flex;flex-direction:column;justify-content:space-between;height:100%;">' +
        '<div>' +
            '<div style="display:flex;justify-content:space-between;border-bottom:1.5px solid #1b4f72;padding-bottom:4px;margin-bottom:5px;"><strong>' + escHTML(el.nom) + '</strong><span>(' + el.niveau + ' • ' + getLabelParcoursNiveau(niv) + ')</span><span>' + j + '</span></div>' +
            (rits.length ? '<div style="margin-bottom:4px;padding:3px 6px;background:#fef9e7;border:1px solid #f1c40f;border-radius:4px;"><strong>🌅 Rituels :</strong> ' + rits.map(r => '☐ ' + escHTML(r.label)).join(' ') + '</div>' : '') +
            '<div style="margin-bottom:4px;"><strong style="color:#1b4f72;">👩‍🏫 Leçons :</strong>' + rendreStrict(pj.lecon1Ids) + '</div>' +
            '<div style="margin-bottom:5px;"><strong style="color:#1e6f50;">🎲 Jeux, Anton &amp; Ateliers :</strong>' + rendreStrict(pj.autonomie1Ids) + '</div>' +
            '<div style="margin:6px 0;padding:3px 8px;text-align:center;font-weight:700;background:#f1f5f9;border-top:1px dashed #64748b;border-bottom:1px dashed #64748b;">☕ Récréation</div>' +
            '<div style="margin-bottom:4px;"><strong style="color:#7d6608;">✏️ Exercices en autonomie :</strong>' + rendreStrict(pj.planIds, lim) + '</div>' +
            (revValide ? '<div><strong style="color:#5b21b6;">🔁 Réactivation :</strong><div>☐ ' + escHTML(revValide.ressource) + ' ' + getInfosActivitePourEleve(revValide, el).badgeLivre + '</div></div>' : '') +
        '</div>' +
        '<div style="border-top:1px dashed #cbd5e1;padding-top:3px;font-size:.78em;color:#64748b;display:flex;justify-content:space-between;"><span>Bilan : 😊 😐</span><span>Signature :</span></div></div>';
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
        h += '<div class="plan-eleve-page" style="display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:6mm;height:278mm;font-size:' + (parseFloat(configImpression.taillePolice) || 11) + 'pt;">' +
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

// ==========================================
// BASE, DASHBOARD, SAUVEGARDE & FIREBASE
// ==========================================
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
    tb.innerHTML = fs.slice(0, 300).map(a => '<tr><td><input type="checkbox" class="cb-row-base" value="' + a.id + '" onchange="majBarreActionGroupeeBase()"/></td><td>' + escHTML(a.niveau || '') + '</td><td>' + escHTML(a.periode || programmations[a.id] || '') + '</td><td>' + escHTML(a.matiere || '') + '</td><td>' + escHTML(a.competence || '') + '</td><td><strong>' + escHTML(a.ressource || '') + '</strong></td><td>' + escHTML(a.typeRes || '') + '</td><td>' + escHTML(a.personnes || '') + '</td><td>' + escHTML(a.symbole || '') + '</td><td><button class="btn-remove" onclick="supprimerActiviteBase(\'' + a.id + '\')">🗑️</button></td></tr>').join('');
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
    if (s.progPeriodesData && typeof s.progPeriodesData === 'object') { progPeriodesData = s.progPeriodesData; assurerStructureConfigEtPeriodes(); sauvegarderJSONLocal(STORAGE_KEYS.PROG_PERIODES, progPeriodesData); ch = true; }
    if (s.configQuotidien && typeof s.configQuotidien === 'object') { configQuotidien = s.configQuotidien; assurerStructureConfigEtPeriodes(); sauvegarderJSONLocal(STORAGE_KEYS.CONFIG_QUOTIDIEN, configQuotidien); ch = true; }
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
    if (bn) bn.innerHTML = ['Tous', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(n => '<button class="filter-btn ' + (filtreNiveauBase === n ? 'active' : '') + '" onclick="filtreNiveauBase=\'' + n + '\';afficherBase();">' + n + '</button>').join('');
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
    assurerStructureConfigEtPeriodes();
    eleves.forEach(assurerStructureEleve);
    appliquerThemeVisuel(localStorage.getItem(STORAGE_KEYS.THEME) || 'classique');
    postEditGlobal();
    setTimeout(initialiserFirebaseClasse, 250);
});
