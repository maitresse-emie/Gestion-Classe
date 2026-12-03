// ==========================================
// 1. SETUP, CONSTANTES, STOCKAGE HAUTE CAPACITÉ (INDEXEDDB 500 Mo+) & NOUVELLES STRUCTURES
// ==========================================
function escJS(str) { return (str || "").toString().replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, '&quot;'); }
function escHTML(str) { return (str || "").toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }

function ouvrirModal(id) { let m = document.getElementById(id); if (m) m.style.display = 'flex'; }
function fermerModal(id) { let m = document.getElementById(id); if (m) m.style.display = 'none'; }

const KEY_ATELIERS = 'mesAteliers_Finale';
const KEY_ELEVES = 'mesEleves_Finale';
const KEY_IMAGES = 'mesImagesTypes_Finale';
const KEY_ARCHIVES_TODO = 'dashboardArchives_Finale';
const KEY_PROG = 'mesProgrammations_Finale';
const KEY_THEME = 'monThemeVisuel_Finale';
const KEY_FIREBASE_CFG = 'maConfigFirebase_Finale';
const KEY_PRINT_CFG = 'maConfigImpression_Finale';
const KEY_SEQ_CUSTOM = 'mesSequencesCustom_Finale';
const KEY_LECONS_PROF = 'mesLeconsProf_Finale';
const KEY_PROG_HEBDO = 'maProgHebdoPeriodes_Finale';
const KEY_LOCAL_UPDATED_AT = 'monUpdatedAtLocal_Finale';
const KEY_SNAPSHOTS_SECOURS = 'mesSnapshotsSecours_Finale';
const KEY_CONFIG_QUOTIDIEN = 'maConfigQuotidienClasse_Finale';
const KEY_ARCHIVES_ANNEES = 'mesArchivesAnneesScolaires_Finale';

const COULEUR_FRANCAIS_CP_VERT_CLAIR = "#c8e6c9";
const COULEUR_FRANCAIS_CE_TURQUOISE = "#66c2a5";
const COULEUR_FRANCAIS_CM_BLEU_SOUTENU = "#6fa8dc";

const MATIERES_DEFAUT_LISTE = [
    "✅Français - Orthographe",
    "✏️Français - Écriture",
    "📚Français - Conjugaison",
    "🔤Français - Grammaire",
    "🧑‍🎓Français - Lexique",
    "🧑‍🎓Français - Vocabulaire",
    "🧮Mathématiques - Numération",
    "➗Mathématiques - Algèbre et Proportionnalité",
    "📏Mathématiques - Mesure",
    "🔷Mathématiques - Géométrie",
    "🤖Mathématiques - Programmation"
];

const PERIODES_LISTE = ['P1', 'P2', 'P3', 'P4', 'P5'];
const NIVEAUX_LISTE = ['CP', 'CE1', 'CE2', 'CM1', 'CM2'];
const GROUPES_CLASSE_QUOTIDIEN = ['CP', 'CE1', 'CE2', 'CM1-CM2'];
const JOURS_SEMAINE_PROF = ["Lundi", "Mardi", "Jeudi", "Vendredi"];

// Définition des 5 temps + récréation (réordonnables par niveau et par jour)
const BLOCS_TEMPS_CATALOGUE = {
    rituels: { code: 'rituels', label: 'Rituels', icone: '📓', bg: '#f0fdf4', color: '#065f46', horaire: '08h35' },
    lecon1: { code: 'lecon1', label: 'Leçon 1 avec la maîtresse', icone: '👩‍🏫', bg: '#eff6ff', color: '#1e3a8a', horaire: '09h00' },
    lecon2: { code: 'lecon2', label: 'Leçon 2 avec la maîtresse', icone: '👩‍🏫', bg: '#ffedd5', color: '#9a3412', horaire: '09h20' },
    autonomie1: { code: 'autonomie1', label: 'Autonomie 1 (Auto-correctifs)', icone: '🧩', bg: '#ecfdf5', color: '#115e59', horaire: '08h50' },
    autonomie2: { code: 'autonomie2', label: 'Autonomie 2 (Rapide / Évals)', icone: '📱', bg: '#f5f3ff', color: '#5b21b6', horaire: '09h40' },
    recreation: { code: 'recreation', label: 'RÉCRÉATION', icone: '☀️', bg: '#fef3c7', color: '#92400e', horaire: '09h55 – 10h10' },
    plan: { code: 'plan', label: 'Plan de travail (Cahier & Fichiers)', icone: '✏️', bg: '#fef9c3', color: '#713f12', horaire: '10h10' }
};

function creerTrameJourDefaut(groupe, jour) {
    if (groupe === 'CP') {
        if (jour === 'Mardi') return ['lecon1', 'rituels', 'autonomie1', 'recreation', 'plan'];
        return ['lecon1', 'rituels', 'autonomie1', 'lecon2', 'recreation', 'plan'];
    }
    if (groupe === 'CE1' || groupe === 'CE2') {
        return ['rituels', 'lecon1', 'autonomie1', 'recreation', 'plan'];
    }
    // CM1-CM2 par défaut (2 leçons le mardi, 1 leçon les autres jours)
    if (jour === 'Mardi') return ['rituels', 'autonomie1', 'lecon1', 'lecon2', 'recreation', 'plan'];
    return ['rituels', 'autonomie1', 'lecon1', 'autonomie2', 'recreation', 'plan'];
}

function creerConfigQuotidienDefaut() {
    let trames = {};
    let ordreLecons = {};
    let quotas = {};
    let rituelsDefaut = {};
    let joursFixesMatieres = {};

    GROUPES_CLASSE_QUOTIDIEN.forEach(g => {
        trames[g] = {};
        JOURS_SEMAINE_PROF.forEach(j => { trames[g][j] = creerTrameJourDefaut(g, j); });
        ordreLecons[g] = []; // Liste ordonnée de { id, titre, matiere, sequence, leconCode, jourFixe }
        quotas[g] = {
            autonomie1: 2,
            autonomie2: 1,
            planNiv1: 2,
            planNiv2: 3,
            planNiv3: 4,
            inclureRevision: true
        };
        rituelsDefaut[g] = {
            "Lundi": "QR Dictée bilan\nRituel phrase du jour",
            "Mardi": "Réparation dictée\nQR code découverte\nCopie des mots sur ardoise\nRituel phrase du jour",
            "Jeudi": "QR Dictée flash 1\nCorrection derrière le tableau\nRituel phrase du jour",
            "Vendredi": "QR Dictée flash 2 → Dictée négociée\nRituel phrase du jour"
        };
        joursFixesMatieres[g] = {
            "orthographe": "Mardi"
        };
    });

    return {
        anneeScolaire: "2026-2027",
        groupeActif: "CM1-CM2",
        jourActif: "Lundi",
        tramesParGroupe: trames,
        reglesTemps: {
            rituelsTypes: ["Rituel", "Dictée"],
            autonomieTypes: ["Atelier", "Jeu", "Anton", "Scratch", "Vidéo"],
            planTypes: ["Fichier", "Fichier jaune", "Cahier", "Fiche", "Manuel", ""]
        },
        revisionsCfg: {
            minSemaines: 1,
            maxSemaines: 10,
            jusquaFinAnnee: true,
            alternerMathsFrancais: true
        },
        ordreLeconsParGroupe: ordreLecons,
        quotasParGroupe: quotas,
        rituelsFixesParGroupe: rituelsDefaut,
        joursFixesMatieres: joursFixesMatieres,
        joursBloques: [], // [{ dateISO: "2026-12-18", motif: "Sortie scolaire" }]
        plansQuotidiens: {}, // cle "P1||0||CM1-CM2||Lundi" -> { rituels:[], lecon1:[], lecon2:[], autonomie1:[], autonomie2:[], plan:[], estBloque:false, motifBloque:"" }
        exercicesDejaPlaces: {}, // cle "CM1-CM2||idAct" -> { datePlacement, periode, semIdx, jour } (anti-reproposition)
        historiqueTampons: [] // pour varier les tampons régulièrement
    };
}

// LIBÉRATION IMMÉDIATE D'ESPACE : snapshots en mémoire vive + IndexedDB
let snapshotsMemoire = [];
try {
    let rawSnap = localStorage.getItem(KEY_SNAPSHOTS_SECOURS);
    if (rawSnap) {
        snapshotsMemoire = JSON.parse(rawSnap) || [];
        localStorage.removeItem(KEY_SNAPSHOTS_SECOURS);
    }
} catch (e) {
    localStorage.removeItem(KEY_SNAPSHOTS_SECOURS);
}

function setItemSafe(cle, valeurStr) {
    try {
        localStorage.setItem(cle, valeurStr);
        return true;
    } catch (err) {
        try {
            localStorage.removeItem(KEY_SNAPSHOTS_SECOURS);
            localStorage.removeItem(KEY_LECONS_PROF);
            localStorage.setItem(cle, valeurStr);
            return true;
        } catch (err2) {
            return false;
        }
    }
}

function compacterBasePourLocalStorage(liste) {
    if (!Array.isArray(liste)) return "[]";
    let compacte = liste.map(a => {
        if (!a) return null;
        let obj = { id: a.id, matiere: a.matiere, sequence: a.sequence, competence: a.competence, ressource: a.ressource, niveau: a.niveau };
        if (a.lecon) obj.lecon = a.lecon;
        if (a.typeRes) obj.typeRes = a.typeRes;
        if (a.symbole) obj.symbole = a.symbole;
        if (a.personnes) obj.personnes = a.personnes;
        if (a.pageManuel) obj.pageManuel = a.pageManuel;
        if (a.pageOrange) obj.pageOrange = a.pageOrange;
        if (a.varianteJaune) obj.varianteJaune = a.varianteJaune;
        if (a.refNiv1) obj.refNiv1 = a.refNiv1;
        if (a.refNiv2) obj.refNiv2 = a.refNiv2;
        if (a.refNiv3) obj.refNiv3 = a.refNiv3;
        if (a.pourTousNiveaux) obj.pourTousNiveaux = true;
        if (a.niveauCible) obj.niveauCible = a.niveauCible;
        if (a.tempsCible) obj.tempsCible = a.tempsCible;
        if (a.ordreExo !== undefined && a.ordreExo !== "") obj.ordreExo = a.ordreExo;
        if (a.pourRevision) obj.pourRevision = true;
        if (a.estTampon) obj.estTampon = true;
        if (a.recurrence) obj.recurrence = a.recurrence;
        if (a.pageProf) obj.pageProf = a.pageProf;
        if (a.lienExterne) obj.lienExterne = a.lienExterne;
        if (a.periode) obj.periode = a.periode;
        if (a.difficulte) obj.difficulte = a.difficulte;
        if (a.visuel && a.visuel !== "#ffffff") obj.visuel = a.visuel;
        if (a.imageSpecifique) obj.imageSpecifique = a.imageSpecifique;
        if (a.estEvaluation) obj.estEvaluation = true;
        if (a.estLecon) obj.estLecon = true;
        return obj;
    }).filter(Boolean);
    return JSON.stringify(compacte);
}

let dashboardExpanded = new Set();
let dashboardArchives = JSON.parse(localStorage.getItem(KEY_ARCHIVES_TODO)) || [];
let afficherArchivesMode = false;
let programmations = JSON.parse(localStorage.getItem(KEY_PROG)) || {};
let sequencesCustom = JSON.parse(localStorage.getItem(KEY_SEQ_CUSTOM)) || [];
let planningLeconsProf = JSON.parse(localStorage.getItem(KEY_LECONS_PROF)) || { semaineIndex: 0, semaines: [] };
let progPeriodesData = JSON.parse(localStorage.getItem(KEY_PROG_HEBDO)) || null;
let configQuotidien = JSON.parse(localStorage.getItem(KEY_CONFIG_QUOTIDIEN)) || creerConfigQuotidienDefaut();
let archivesAnnees = JSON.parse(localStorage.getItem(KEY_ARCHIVES_ANNEES)) || [];
let selectionGroupeeBase = new Set();
let competencesSelectionneesSimple = [];
let sequencesSelectionneesSimple = [];
let sequencesSelectionneesMulti = [];

let sousOngletProgActif = 'ANNUEL';
let niveauActifProgPeriode = 'CP';
let afficherSemaineSuivanteDash = false;

let printConfig = JSON.parse(localStorage.getItem(KEY_PRINT_CFG)) || {
    titre: "Plan de travail",
    consigne: "",
    meteo: "meteo",
    afficherCompteur: true,
    afficherSignature: true,
    afficherCommentaire: false,
    taillePolice: 11
};

let dateGlobaleDebutISO = "", dateGlobaleDebutFR = "", dateGlobaleFinFR = "";
let filtreEtoilesDispo = 0;
let modeSaisieMultipleActif = false;

let imagesParType = JSON.parse(localStorage.getItem(KEY_IMAGES));
if (!imagesParType || typeof imagesParType !== 'object') {
    imagesParType = {
        "Atelier": { img: "", emoji: "", remplacerNum: false, appliquerCouleur: true, isTablette: false },
        "Jeu": { img: "", emoji: "🎲", remplacerNum: false, appliquerCouleur: true, isTablette: false },
        "Fichier jaune": { img: "", emoji: "📒", remplacerNum: false, appliquerCouleur: false, isTablette: false },
        "Leçon": { img: "", emoji: "👩‍🏫", remplacerNum: true, appliquerCouleur: false, isTablette: false },
        "Vidéo": { img: "", emoji: "💻", remplacerNum: true, appliquerCouleur: false, isTablette: false },
        "Anton": { img: "", emoji: "📱", remplacerNum: true, appliquerCouleur: false, isTablette: true },
        "Scratch": { img: "", emoji: "🤖", remplacerNum: true, appliquerCouleur: false, isTablette: true }
    };
} else {
    if (!imagesParType["Fichier jaune"]) imagesParType["Fichier jaune"] = { img: "", emoji: "📒", remplacerNum: false, appliquerCouleur: false, isTablette: false };
    if (!imagesParType["Leçon"]) imagesParType["Leçon"] = { img: "", emoji: "👩‍🏫", remplacerNum: true, appliquerCouleur: false, isTablette: false };
    Object.keys(imagesParType).forEach(k => {
        if (typeof imagesParType[k] === 'object' && imagesParType[k] !== null) {
            if (imagesParType[k].isTablette === undefined) imagesParType[k].isTablette = (k.toLowerCase() === 'anton' || k.toLowerCase() === 'scratch');
            if (imagesParType[k].emoji === undefined) imagesParType[k].emoji = (k.toLowerCase() === 'jeu' ? '🎲' : '');
        }
    });
}

let baseDonnees = JSON.parse(localStorage.getItem(KEY_ATELIERS));
if (!baseDonnees || !Array.isArray(baseDonnees)) baseDonnees = [];

let eleves = JSON.parse(localStorage.getItem(KEY_ELEVES));
if (!eleves || typeof eleves !== 'object') eleves = {};

function assurerStructureConfigQuotidien() {
    let def = creerConfigQuotidienDefaut();
    if (!configQuotidien || typeof configQuotidien !== 'object') configQuotidien = def;
    if (!configQuotidien.anneeScolaire) configQuotidien.anneeScolaire = def.anneeScolaire;
    if (!GROUPES_CLASSE_QUOTIDIEN.includes(configQuotidien.groupeActif)) configQuotidien.groupeActif = 'CM1-CM2';
    if (!JOURS_SEMAINE_PROF.includes(configQuotidien.jourActif)) configQuotidien.jourActif = 'Lundi';
    if (!configQuotidien.tramesParGroupe) configQuotidien.tramesParGroupe = def.tramesParGroupe;
    if (!configQuotidien.reglesTemps) configQuotidien.reglesTemps = def.reglesTemps;
    if (!configQuotidien.revisionsCfg) configQuotidien.revisionsCfg = def.revisionsCfg;
    if (!configQuotidien.ordreLeconsParGroupe) configQuotidien.ordreLeconsParGroupe = def.ordreLeconsParGroupe;
    if (!configQuotidien.quotasParGroupe) configQuotidien.quotasParGroupe = def.quotasParGroupe;
    if (!configQuotidien.rituelsFixesParGroupe) configQuotidien.rituelsFixesParGroupe = def.rituelsFixesParGroupe;
    if (!configQuotidien.joursFixesMatieres) configQuotidien.joursFixesMatieres = def.joursFixesMatieres;
    if (!Array.isArray(configQuotidien.joursBloques)) configQuotidien.joursBloques = [];
    if (!configQuotidien.plansQuotidiens || typeof configQuotidien.plansQuotidiens !== 'object') configQuotidien.plansQuotidiens = {};
    if (!configQuotidien.exercicesDejaPlaces || typeof configQuotidien.exercicesDejaPlaces !== 'object') configQuotidien.exercicesDejaPlaces = {};
    if (!Array.isArray(configQuotidien.historiqueTampons)) configQuotidien.historiqueTampons = [];

    GROUPES_CLASSE_QUOTIDIEN.forEach(g => {
        if (!configQuotidien.tramesParGroupe[g]) configQuotidien.tramesParGroupe[g] = def.tramesParGroupe[g];
        JOURS_SEMAINE_PROF.forEach(j => {
            if (!Array.isArray(configQuotidien.tramesParGroupe[g][j])) {
                configQuotidien.tramesParGroupe[g][j] = creerTrameJourDefaut(g, j);
            }
        });
        if (!Array.isArray(configQuotidien.ordreLeconsParGroupe[g])) configQuotidien.ordreLeconsParGroupe[g] = [];
        if (!configQuotidien.quotasParGroupe[g]) configQuotidien.quotasParGroupe[g] = { ...def.quotasParGroupe[g] };
        if (!configQuotidien.rituelsFixesParGroupe[g]) configQuotidien.rituelsFixesParGroupe[g] = { ...def.rituelsFixesParGroupe[g] };
        if (!configQuotidien.joursFixesMatieres[g]) configQuotidien.joursFixesMatieres[g] = { ...def.joursFixesMatieres[g] };
    });
}
assurerStructureConfigQuotidien();

function sauvegarderConfigQuotidien() {
    assurerStructureConfigQuotidien();
    setItemSafe(KEY_CONFIG_QUOTIDIEN, JSON.stringify(configQuotidien));
    if (!verrouSyncInitialeEnCours) {
        marquerModificationLocale();
        declencherAutoSaveFirebase();
    }
}

function estLeconProf(act) {
    if (!act) return false;
    if (act.estLecon) return true;
    let t = (act.typeRes || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return t === "lecon" || t === "lecon explicite";
}

function genererBadgeLienAct(a, styleCustom = "") {
    if (!a || !a.lienExterne || !a.lienExterne.trim()) return "";
    let url = a.lienExterne.trim();
    let t = (a.typeRes || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    let label = "🔗 Lien ↗";
    let title = "Ouvrir le lien direct";

    if (estLeconProf(a)) {
        label = "📽️ PDF/PPT ↗";
        title = "Ouvrir le diaporama ou document de la leçon";
    } else if (t === "anton" || t.includes("anton")) {
        label = "🔗 Anton ↗";
        title = "Ouvrir sur Anton";
    } else if (t === "fiche" || t === "fiches" || (t.includes("fiche") && !t.includes("fichier jaune")) || t.includes("photocop")) {
        label = "📄 Fiche ↗";
        title = "Ouvrir la fiche pour l'imprimer rapidement";
    }

    let st = styleCustom || "background:#f5eef8; color:#6c3483; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; text-decoration:none; border:1px solid #d7bde2;";
    return ' <a href="' + escHTML(url) + '" target="_blank" rel="noopener noreferrer" style="' + st + '" title="' + escHTML(title) + '">' + label + '</a>';
}

function getEmojiMatiere(matiere, sequence = "") {
    let matRaw = (matiere || "").trim();
    if (matRaw.startsWith("🧑‍🎓")) return "🧑‍🎓";
    if (matRaw.startsWith("✅")) return "✅";
    if (matRaw.startsWith("✏️")) return "✏️";
    if (matRaw.startsWith("➗")) return "➗";
    if (matRaw.startsWith("📏")) return "📏";
    if (matRaw.startsWith("📚")) return "📚";
    if (matRaw.startsWith("🔤")) return "🔤";
    if (matRaw.startsWith("🔷")) return "🔷";
    if (matRaw.startsWith("🤖")) return "🤖";
    if (matRaw.startsWith("🧮")) return "🧮";

    let matchEmojiDebut = matRaw.match(/^([^\w\sÀ-ÿ]+)/u);
    if (matchEmojiDebut && matchEmojiDebut[1].trim()) return matchEmojiDebut[1].trim();

    let text = (matRaw + " " + (sequence || "")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (text.includes("orthographe")) return "✅";
    if (text.includes("ecriture")) return "✏️";
    if (text.includes("algebre") || text.includes("proportionnalite")) return "➗";
    if (text.includes("mesure")) return "📏";
    if (text.includes("conjugaison")) return "📚";
    if (text.includes("grammaire")) return "🔤";
    if (text.includes("geometrie")) return "🔷";
    if (text.includes("programmation") || text.includes("scratch")) return "🤖";
    if (text.includes("lexique") || text.includes("vocabulaire")) return "🧑‍🎓";
    if (text.includes("numeration") || text.includes("nombre") || text.includes("calcul") || text.includes("math")) return "🧮";
    if (text.includes("francais") || text.includes("lecture")) return "🔤";
    return "";
}

function getCouleurMatiereBandeau(matiere) {
    let m = (matiere || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (m.includes("francais") || m.includes("lecture") || m.includes("grammaire") || m.includes("orthographe") || m.includes("conjugaison") || m.includes("lexique") || m.includes("vocabulaire") || m.includes("ecriture") || m.includes("phonologie")) return { bg: "#1b4f72", text: "#ffffff", border: "#154360" };
    if (m.includes("math") || m.includes("numeration") || m.includes("calcul") || m.includes("geometrie") || m.includes("mesure") || m.includes("algebre") || m.includes("proportionnalite") || m.includes("programmation") || m.includes("probleme")) return { bg: "#c0392b", text: "#ffffff", border: "#922b21" };
    if (m.includes("art") || m.includes("musique") || m.includes("chant") || m.includes("poesie") || m.includes("plastique")) return { bg: "#795548", text: "#ffffff", border: "#5d4037" };
    if (m.includes("eps") || m.includes("sport") || m.includes("physique") || m.includes("motricite") || m.includes("natation")) return { bg: "#e67e22", text: "#ffffff", border: "#d35400" };
    if (m.includes("histoire") || m.includes("geographie") || m.includes("espace") || m.includes("temps")) return { bg: "#5dade2", text: "#ffffff", border: "#2e86c1" };
    if (m.includes("science") || m.includes("techno") || m.includes("vivant") || m.includes("matiere") || m.includes("monde")) return { bg: "#27ae60", text: "#ffffff", border: "#1e8449" };
    if (m.includes("anglais") || m.includes("langue") || m.includes("allemand") || m.includes("espagnol") || m.includes("lv")) return { bg: "#e84393", text: "#ffffff", border: "#c2185b" };
    if (m.includes("emc") || m.includes("moral") || m.includes("civique") || m.includes("citoyen")) return { bg: "#8e44ad", text: "#ffffff", border: "#6c3483" };
    return { bg: "#34495e", text: "#ffffff", border: "#2c3e50" };
}

function extraireListeCompetences(compStr) {
    if (!compStr) return [];
    if (Array.isArray(compStr)) return compStr.map(s => String(s).trim()).filter(Boolean);
    return compStr.toString().split(/[;|]+/).map(s => s.trim()).filter(Boolean);
}

function formaterAffichageCompetences(compStr) {
    let list = extraireListeCompetences(compStr);
    if (list.length <= 1) return escHTML(compStr || "");
    return list.map(c => '<span style="display:inline-block; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:6px; padding:1px 6px; margin:1px 2px; font-size:11.5px;">' + escHTML(c) + '</span>').join(' ');
}

function extraireListeSequences(seqStr) {
    if (!seqStr) return [];
    if (Array.isArray(seqStr)) return seqStr.map(s => String(s).trim()).filter(Boolean);
    return seqStr.toString().split(/[;|]+/).map(s => s.trim()).filter(Boolean);
}

function activiteAppartientASequence(act, nomSequence) {
    if (!act) return false;
    let cibles = extraireListeSequences(act.sequence).map(s => s.toLowerCase());
    let s = (nomSequence || "").trim().toLowerCase();
    if (!s) return cibles.length === 0;
    return cibles.includes(s);
}

function formaterAffichageSequences(seqStr) {
    let list = extraireListeSequences(seqStr);
    if (list.length === 0) return '<span style="color:#e67e22; font-weight:bold;">⚠️ Sans séquence</span>';
    if (list.length === 1) return escHTML(list[0]);
    return list.map(s => '<span style="display:inline-block; background:#fef9e7; color:#7d6608; border:1px solid #f5b041; border-radius:6px; padding:1px 6px; margin:1px 2px; font-size:11.5px; font-weight:600;">📑 ' + escHTML(s) + '</span>').join(' ');
}

function getCleProgSequence(matiere, sequence) {
    let mClean = (matiere || "").toString().trim().replace(/[.\x24#[\]\/]/g, "_");
    let sClean = (sequence || "").toString().trim().replace(/[.\x24#[\]\/]/g, "_");
    return "SEQ||" + mClean + "||" + sClean;
}

function extrairePeriodesArray(perRaw) {
    if (!perRaw) return [];
    if (Array.isArray(perRaw)) return PERIODES_LISTE.filter(p => perRaw.includes(p));
    let str = String(perRaw).toUpperCase();
    return PERIODES_LISTE.filter(p => str.includes(p));
}

function getPeriodesSequence(matiere, sequence) {
    if (!sequence || !sequence.trim()) return [];
    let cle = getCleProgSequence(matiere, sequence);
    let cleAncienne = "SEQ||" + (matiere || "").trim() + "||" + (sequence || "").trim();
    let valProg = programmations[cle] !== undefined ? programmations[cle] : programmations[cleAncienne];
    if (valProg !== undefined && valProg !== "") return extrairePeriodesArray(valProg);
    let setP = new Set();
    baseDonnees.forEach(a => {
        if (!a) return;
        if (matiere && (a.matiere || "").trim() !== (matiere || "").trim()) return;
        if (activiteAppartientASequence(a, sequence)) {
            let pAct = programmations[a.id] || a.periode || "";
            extrairePeriodesArray(pAct).forEach(p => setP.add(p));
        }
    });
    return PERIODES_LISTE.filter(p => setP.has(p));
}

function getPeriodesActivite(act) {
    if (!act) return [];
    let setP = new Set();
    extraireListeSequences(act.sequence).forEach(s => {
        getPeriodesSequence(act.matiere, s).forEach(p => setP.add(p));
    });
    if (setP.size === 0) {
        let pDirect = programmations[act.id] || act.periode || "";
        extrairePeriodesArray(pDirect).forEach(p => setP.add(p));
    }
    return PERIODES_LISTE.filter(p => setP.has(p));
}

function getPeriodesActiviteTexte(act) {
    let arr = getPeriodesActivite(act);
    if (arr.length === 5) return "P1 à P5";
    return arr.length > 0 ? arr.join(', ') : "-";
}

// ==========================================
// PARCOURS ÉLÈVES (NIVEAU 1 / NIVEAU 2 / NIVEAU 3) & RÈGLE D'ADAPTATION / EXCLUSION
// ==========================================
function estEleveCM(eleveOuNiveau) {
    let niv = typeof eleveOuNiveau === 'string' ? eleveOuNiveau : (eleveOuNiveau && eleveOuNiveau.niveau ? eleveOuNiveau.niveau : "");
    niv = niv.toUpperCase().trim();
    return (niv === "CM1" || niv === "CM2");
}

function getGroupeClasseEleve(eleve) {
    let n = (eleve && eleve.niveau ? eleve.niveau : "CP").toUpperCase().trim();
    if (n === "CM1" || n === "CM2") return "CM1-CM2";
    return n;
}

// Retourne 1 (Niveau 1 / Livret), 2 (Niveau 2 / Jaune / CM1) ou 3 (Niveau 3 / Orange / CM2)
function getNiveauParcoursEleve(eleve) {
    if (!eleve) return 2;
    if (eleve.parcoursNiveau === 1 || eleve.parcoursNiveau === 2 || eleve.parcoursNiveau === 3) {
        return eleve.parcoursNiveau;
    }
    // Compatibilité automatique avec les anciens profils (fichierJaune / jaune / orange)
    if (eleve.fichierJaune) return 1;
    if (eleve.parcours === 'orange') return 3;
    if (eleve.parcours === 'jaune') return 2;
    return (eleve.niveau || "").toUpperCase() === "CM2" ? 3 : 2;
}

function getLabelParcoursNiveau(numNiv) {
    if (numNiv === 1) return "📒 Niveau 1";
    if (numNiv === 3) return "🟠 Niveau 3";
    return "🟡 Niveau 2";
}

// Résout exactement la référence d'exercice pour un élève donné (ou retourne null si l'exercice doit être EXCLU pour lui)
function resoudreExercicePourEleve(act, eleve) {
    if (!act) return null;
    let nivEl = getNiveauParcoursEleve(eleve);

    // 1. Si l'activité est explicitement marquée "Pour tous les élèves, peu importe le niveau réel"
    if (act.pourTousNiveaux) {
        let ref = act.refNiv2 || act.pageManuel || act.refNiv1 || act.refNiv3 || "";
        return { inclus: true, texteRef: ref, etiquetteNiv: "Tous" };
    }

    // 2. Lecture des 3 variantes précises (ex: Niv 1 = ex 3 p15, Niv 2 = ex 3 p70, Niv 3 = ex 3 p71)
    let r1 = (act.refNiv1 !== undefined && act.refNiv1 !== "") ? act.refNiv1.trim() : (act.varianteJaune ? act.varianteJaune.trim() : "");
    let r2 = (act.refNiv2 !== undefined && act.refNiv2 !== "") ? act.refNiv2.trim() : (act.pageManuel ? act.pageManuel.trim() : "");
    let r3 = (act.refNiv3 !== undefined && act.refNiv3 !== "") ? act.refNiv3.trim() : (act.pageOrange ? act.pageOrange.trim() : "");
    let aVariantes = Boolean(r1 || r2 || r3);

    if (aVariantes) {
        if (nivEl === 1) {
            // RÈGLE STRICTE : si l'exercice n'a pas de Niveau 1 (ex: seulement Niveau 2 et 3, ou Niveau 3 seul) -> EXCLU pour les Niveau 1
            if (!r1) return { inclus: false, texteRef: "", etiquetteNiv: "" };
            return { inclus: true, texteRef: r1, etiquetteNiv: "Niv. 1" };
        }
        if (nivEl === 2) {
            // RÈGLE STRICTE : si l'exercice n'a que du Niveau 3 sans Niveau 2 -> EXCLU pour les Niveau 2
            if (!r2) return { inclus: false, texteRef: "", etiquetteNiv: "" };
            return { inclus: true, texteRef: r2, etiquetteNiv: "Niv. 2" };
        }
        if (nivEl === 3) {
            if (r3) return { inclus: true, texteRef: r3, etiquetteNiv: "Niv. 3" };
            if (r2) return { inclus: true, texteRef: r2, etiquetteNiv: "Niv. 2" };
            return { inclus: false, texteRef: "", etiquetteNiv: "" };
        }
    }

    // 3. Si pas de variantes de pages saisies, on vérifie le champ niveauCible ("tous", "1", "2", "3", "2-3")
    let cible = (act.niveauCible || "tous").toString().toLowerCase();
    if (cible === "tous" || cible === "") return { inclus: true, texteRef: "", etiquetteNiv: "Tous" };
    if (cible === "3" && nivEl < 3) return { inclus: false, texteRef: "", etiquetteNiv: "" };
    if (cible === "2-3" && nivEl < 2) return { inclus: false, texteRef: "", etiquetteNiv: "" };
    if (cible === "2" && nivEl !== 2) return { inclus: false, texteRef: "", etiquetteNiv: "" };
    if (cible === "1" && nivEl !== 1) return { inclus: false, texteRef: "", etiquetteNiv: "" };

    return { inclus: true, texteRef: "", etiquetteNiv: "Niv. " + nivEl };
}

function getInfosActivitePourEleve(act, eleve) {
    let resolu = resoudreExercicePourEleve(act, eleve);
    let nivEl = getNiveauParcoursEleve(eleve);
    let detailPage = (resolu && resolu.texteRef) ? resolu.texteRef : "";
    let badgeLivre = "";

    if (detailPage) {
        if (nivEl === 1) {
            badgeLivre = '<span style="background:#ffe599; color:#7c2d12; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #f1c40f;">📒 ' + escHTML(detailPage) + '</span>';
        } else if (nivEl === 3) {
            badgeLivre = '<span style="background:#fdebd0; color:#9c640c; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #f39c12;">🟠 ' + escHTML(detailPage) + '</span>';
        } else {
            badgeLivre = '<span style="background:#fef9e7; color:#7d6608; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold; border:1px solid #f1c40f;">🟡 ' + escHTML(detailPage) + '</span>';
        }
    }

    let coulAct = (act && act.visuel && act.visuel.startsWith('#')) ? act.visuel : "";
    return {
        inclus: resolu ? resolu.inclus : true,
        detailPage,
        badgeLivre,
        typeEffectif: (act && act.typeRes) ? act.typeRes : "",
        couleurForcee: coulAct
    };
}

function extraireNumeroAtelierPropre(symboleBrut, emojiType, emojiMat) {
    let s = (symboleBrut || "").trim();
    if (!s) return "";
    if (emojiType && s.startsWith(emojiType)) s = s.slice(emojiType.length).trim();
    if (emojiMat && s.startsWith(emojiMat)) s = s.slice(emojiMat.length).trim();
    const emojisConnus = ["🎲", "🧩", "📒", "💻", "📱", "🤖", "🧑‍🎓", "✅", "✏️", "➗", "📏", "📚", "🔤", "🔷", "🧮", "👩‍🏫"];
    let modifie = true;
    while (modifie) {
        modifie = false;
        for (let em of emojisConnus) {
            if (s.startsWith(em)) { s = s.slice(em.length).trim(); modifie = true; }
        }
    }
    return s;
}

function getRepereAtelierHtml(act, eleve, tailleMaxImg = 28) {
    let infos = getInfosActivitePourEleve(act, eleve);
    let typeKey = "";
    if (imagesParType) {
        for (let k in imagesParType) {
            if (k.trim().toLowerCase() === (infos.typeEffectif || "").trim().toLowerCase()) { typeKey = k; break; }
        }
    }
    let typeCfg = typeKey ? imagesParType[typeKey] : null;

    let imgUrl = "";
    if (act && act.imageSpecifique && act.imageSpecifique.trim() !== "") imgUrl = formaterLienImage(act.imageSpecifique);
    else if (typeCfg && typeCfg.img && typeCfg.img.trim() !== "") imgUrl = formaterLienImage(typeCfg.img);
    else if (act && act.visuel && (act.visuel.startsWith('http') || act.visuel.includes('drive.google'))) imgUrl = formaterLienImage(act.visuel);

    let emojiType = (typeCfg && typeCfg.emoji) ? typeCfg.emoji.trim() : "";
    if (!emojiType && typeKey.toLowerCase() === "jeu") emojiType = "🎲";
    if (!emojiType && estLeconProf(act)) emojiType = "👩‍🏫";

    let emojiMat = getEmojiMatiere(act ? act.matiere : "", act ? act.sequence : "");
    let symBrut = (act && act.symbole) ? act.symbole.trim() : "";
    let numPropre = extraireNumeroAtelierPropre(symBrut, emojiType, emojiMat);

    let remplacerNumParLogo = Boolean(typeCfg && typeCfg.remplacerNum);
    let bg = infos.couleurForcee;
    if (!bg || bg === "#ffffff") {
        bg = calculerCouleurAutomatique(act ? act.matiere : "", act ? act.niveau : "", infos.typeEffectif);
    }

    let codeTexteComplet = emojiType + emojiMat + numPropre;
    let html = "";
    if (imgUrl && !imgUrl.startsWith('#')) {
        let tagImg = '<img src="' + escHTML(imgUrl) + '" style="max-height:' + tailleMaxImg + 'px; max-width:52px; object-fit:contain; vertical-align:middle; display:inline-block;">';
        if (remplacerNumParLogo && !numPropre) {
            html = emojiMat ? '<strong style="vertical-align:middle; margin-right:3px;">' + escHTML(emojiMat) + '</strong>' + tagImg : tagImg;
        } else if (numPropre || symBrut || emojiMat) {
            html = tagImg + ' <strong style="vertical-align:middle;">' + escHTML(emojiMat + numPropre) + '</strong>';
        } else {
            html = tagImg;
        }
    } else if (numPropre || symBrut || emojiMat || emojiType) {
        html = '<strong style="font-size:' + Math.max(12, Math.round(tailleMaxImg * 0.6)) + 'px; letter-spacing:0.4px;">' + escHTML(codeTexteComplet) + '</strong>';
    }

    return { html, bg, typeEffectif: infos.typeEffectif, emojiType, emojiMat, numPropre, imgUrl, codeTexte: codeTexteComplet };
}

function calculerVendrediDepuisISO(dateISO) {
    if (!dateISO) return { debutFR: "", finFR: "", finISO: "", lundiSuivantISO: "" };
    const parts = dateISO.split('-').map(Number);
    if (parts.length !== 3) return { debutFR: "", finFR: "", finISO: "", lundiSuivantISO: "" };
    const dtDebut = new Date(parts[0], parts[1] - 1, parts[2]);
    const day = dtDebut.getDay();
    let diffVendredi = (5 - day + 7) % 7; if (diffVendredi === 0) diffVendredi = 7;
    const dtFin = new Date(dtDebut); dtFin.setDate(dtDebut.getDate() + diffVendredi);
    let diffLundiSuivant = (8 - day) % 7; if (diffLundiSuivant === 0) diffLundiSuivant = 7;
    const dtLundiSuiv = new Date(dtDebut); dtLundiSuiv.setDate(dtDebut.getDate() + diffLundiSuivant);
    const fmtFR = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
    const fmtISO = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return { debutFR: fmtFR(dtDebut), finFR: fmtFR(dtFin), finISO: fmtISO(dtFin), lundiSuivantISO: fmtISO(dtLundiSuiv) };
}

function obtenirDateISODuJourSemaine(lundiISO, jourNom) {
    if (!lundiISO) return "";
    const decalages = { "Lundi": 0, "Mardi": 1, "Jeudi": 3, "Vendredi": 4 };
    let dParts = lundiISO.split('-').map(Number);
    if (dParts.length !== 3) return "";
    let dt = new Date(dParts[0], dParts[1] - 1, dParts[2]);
    dt.setDate(dt.getDate() + (decalages[jourNom] || 0));
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
}

function formaterDateISOEnFR(dateISO) {
    if (!dateISO) return "";
    let p = dateISO.split('-');
    return p.length === 3 ? (p[2] + '/' + p[1]) : dateISO;
}

// ==========================================
// 2. COMPTE UTILISATEUR, STOCKAGE INDEXEDDB & SYNCHRO CLOUD ANTI-ÉCRASEMENT
// ==========================================
if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
}

const KEY_USER_ACCOUNT = 'monCompteUtilisateur_Finale';
const URL_FIREBASE_FIXE = "https://gestionclasse-cc401-default-rtdb.europe-west1.firebasedatabase.app";

let compteUtilisateur = JSON.parse(localStorage.getItem(KEY_USER_ACCOUNT)) || { id: "", passHash: "" };
let verrouSyncInitialeEnCours = true;
let timerFirebaseSave = null;
let sauvegardeFirebaseEnAttente = false;

function nettoyerIdentifiantCompte(idRaw) {
    return (idRaw || "").toString().trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9_-]/g, "_");
}

async function calculerHashMotDePasse(clair) {
    const msgBuffer = new TextEncoder().encode((clair || "").trim() + "_SelClasse2026");
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function marquerModificationLocale() {
    if (verrouSyncInitialeEnCours) return;
    setItemSafe(KEY_LOCAL_UPDATED_AT, new Date().toISOString());
    sauvegarderDansIndexedDB();
    enregistrerSnapshotSecoursAuto();
}

function sauvegarderEleves() {
    setItemSafe(KEY_ELEVES, JSON.stringify(eleves));
    if (!verrouSyncInitialeEnCours) { marquerModificationLocale(); declencherAutoSaveFirebase(); }
}

function sauvegarderBase() {
    setItemSafe(KEY_ATELIERS, compacterBasePourLocalStorage(baseDonnees));
    setItemSafe(KEY_SEQ_CUSTOM, JSON.stringify(sequencesCustom));
    if (!verrouSyncInitialeEnCours) { marquerModificationLocale(); declencherAutoSaveFirebase(); }
}

function sauvegarderProgrammations() {
    programmations = nettoyerObjetClesFirebase(programmations);
    setItemSafe(KEY_PROG, JSON.stringify(programmations));
    if (!verrouSyncInitialeEnCours) { marquerModificationLocale(); declencherAutoSaveFirebase(); }
}

function sauvegarderProgPeriodes() {
    if (typeof assurerStructureProgPeriodes === 'function') assurerStructureProgPeriodes();
    setItemSafe(KEY_PROG_HEBDO, JSON.stringify(progPeriodesData));
    if (!verrouSyncInitialeEnCours) { marquerModificationLocale(); declencherAutoSaveFirebase(); }
}

function ouvrirIndexedDB() {
    return new Promise((resolve) => {
        if (!window.indexedDB) return resolve(null);
        let req = indexedDB.open('GestionClasseSecoursDB', 1);
        req.onupgradeneeded = (e) => {
            let db = e.target.result;
            if (!db.objectStoreNames.contains('etat')) db.createObjectStore('etat');
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => resolve(null);
    });
}

async function sauvegarderDansIndexedDB() {
    try {
        let db = await ouvrirIndexedDB();
        if (!db) return;
        let tx = db.transaction('etat', 'readwrite');
        let store = tx.objectStore('etat');
        store.put(construirePayloadComplet(), 'derniere_sauvegarde');
        store.put(snapshotsMemoire, 'snapshots_secours');
    } catch (e) {}
}

async function verifierSecoursIndexedDBAuDemarrage() {
    return new Promise(async (resolve) => {
        try {
            localStorage.removeItem(KEY_SNAPSHOTS_SECOURS);
            let db = await ouvrirIndexedDB();
            if (!db) return resolve();
            let tx = db.transaction('etat', 'readonly');
            let store = tx.objectStore('etat');
            let reqSnap = store.get('snapshots_secours');
            reqSnap.onsuccess = () => {
                if (Array.isArray(reqSnap.result) && reqSnap.result.length > 0) {
                    snapshotsMemoire = reqSnap.result;
                    afficherListeSnapshotsSecoursUI();
                }
            };
            let req = store.get('derniere_sauvegarde');
            req.onsuccess = () => {
                let idbData = req.result;
                if (!idbData) return resolve();
                let rawLocalTs = localStorage.getItem(KEY_LOCAL_UPDATED_AT);
                let tsLocal = (rawLocalTs && !isNaN(Date.parse(rawLocalTs))) ? Date.parse(rawLocalTs) : 0;
                let tsIdb = (idbData.updatedAt && !isNaN(Date.parse(idbData.updatedAt))) ? Date.parse(idbData.updatedAt) : 0;
                if ((baseDonnees.length === 0 && Object.keys(eleves).length === 0) || tsIdb > tsLocal) {
                    importerDonneesUniversel(idbData, false, true);
                }
                resolve();
            };
            req.onerror = () => resolve();
        } catch (e) { resolve(); }
    });
}

let dernierSnapshotTimestamp = 0;
function enregistrerSnapshotSecoursAuto(forcer = false) {
    let now = Date.now();
    if (!forcer && (now - dernierSnapshotTimestamp < 15000)) return;
    if (baseDonnees.length === 0 && Object.keys(eleves).length === 0) return;
    dernierSnapshotTimestamp = now;
    try {
        let snap = {
            dateFR: new Date().toLocaleString('fr-FR'),
            nbBase: baseDonnees.length,
            nbEleves: Object.keys(eleves).length,
            nbPlansQuot: Object.keys(configQuotidien.plansQuotidiens || {}).length,
            payload: construirePayloadComplet()
        };
        if (snapshotsMemoire.length > 0 && snapshotsMemoire[0].nbBase === snap.nbBase && snapshotsMemoire[0].nbPlansQuot === snap.nbPlansQuot) {
            snapshotsMemoire[0] = snap;
        } else {
            snapshotsMemoire.unshift(snap);
        }
        if (snapshotsMemoire.length > 12) snapshotsMemoire.length = 12;
        sauvegarderDansIndexedDB();
        afficherListeSnapshotsSecoursUI();
    } catch (e) {}
}

function afficherListeSnapshotsSecoursUI() {
    let cont = document.getElementById('listeSnapshotsAutoContainer');
    if (!cont) return;
    if (!Array.isArray(snapshotsMemoire) || snapshotsMemoire.length === 0) {
        cont.innerHTML = '<em style="color:#7f8c8d; font-size:12.5px;">Aucune copie automatique enregistrée pour le moment.</em>';
        return;
    }
    cont.innerHTML = snapshotsMemoire.map((s, idx) =>
        '<div style="display:flex; justify-content:space-between; align-items:center; background:#fff; border:1px solid #cbd5e1; padding:6px 10px; border-radius:6px; font-size:12.5px; flex-wrap:wrap; gap:8px;">' +
            '<span>🕒 <strong>' + escHTML(s.dateFR) + '</strong> — <strong>' + s.nbBase + '</strong> élém., <strong>' + s.nbEleves + '</strong> élèves (' + (s.nbPlansQuot || 0) + ' journées)</span>' +
            '<div style="display:flex; gap:6px;">' +
                '<button type="button" class="btn-action" style="padding:3px 8px; font-size:11.5px;" onclick="restaurerSnapshotSecours(' + idx + ', true)">➕ Fusionner manquants</button>' +
                '<button type="button" class="filter-btn" style="padding:3px 8px; font-size:11.5px;" onclick="restaurerSnapshotSecours(' + idx + ', false)">↩️ Restaurer tout</button>' +
            '</div>' +
        '</div>'
    ).join('');
}

function restaurerSnapshotSecours(idx, modeFusion = true) {
    let snap = snapshotsMemoire[idx];
    if (!snap || !snap.payload) return;
    if (modeFusion) {
        let ajoutes = fusionnerTableauBaseSansPerte(snap.payload.base || []);
        sauvegarderBase(); rafraichirToutApresImport();
        showToast("✅ " + ajoutes + " élément(s) récupéré(s) !", "success");
    } else if (confirm("Restaurer intégralement la copie du " + snap.dateFR + " ?")) {
        verrouSyncInitialeEnCours = false;
        importerDonneesUniversel(snap.payload, false, false);
        sauvegarderVersFirebase(true);
    }
}

function signatureUniqueActivite(a) {
    if (!a) return "";
    return (a.niveau || "").trim().toUpperCase() + "||" + (a.matiere || "").trim().toLowerCase() + "||" + (a.sequence || "").trim().toLowerCase() + "||" + (a.lecon || "").trim().toLowerCase() + "||" + (a.ressource || "").trim().toLowerCase() + "||" + Boolean(a.estLecon);
}

function fusionnerTableauBaseSansPerte(tableauExterne) {
    if (!Array.isArray(tableauExterne)) return 0;
    let idsConnus = new Set(baseDonnees.map(b => b && b.id).filter(Boolean));
    let sigsConnues = new Set(baseDonnees.map(b => signatureUniqueActivite(b)).filter(Boolean));
    let nbAjoutes = 0;
    tableauExterne.forEach(item => {
        if (!item) return;
        let sig = signatureUniqueActivite(item);
        if (!idsConnus.has(item.id) && !sigsConnues.has(sig)) {
            baseDonnees.push(item); idsConnus.add(item.id); sigsConnues.add(sig); nbAjoutes++;
        }
    });
    return nbAjoutes;
}

function nettoyerArbrePourFirebase(val) {
    if (Array.isArray(val)) return val.map(v => nettoyerArbrePourFirebase(v));
    if (val && typeof val === 'object') {
        let propre = {};
        Object.keys(val).forEach(k => {
            let kSafe = k.toString().replace(/[.\x24#[\]\/]/g, "_") || "_vide_";
            propre[kSafe] = nettoyerArbrePourFirebase(val[k]);
        });
        return propre;
    }
    return val;
}

function construirePayloadComplet() {
    if (typeof assurerStructureProgPeriodes === 'function') assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();
    return {
        base: baseDonnees,
        eleves: eleves,
        images: imagesParType,
        archives: dashboardArchives,
        programmations: programmations,
        sequencesCustom: sequencesCustom,
        planningLeconsProf: planningLeconsProf,
        progPeriodesData: progPeriodesData,
        configQuotidien: configQuotidien,
        archivesAnnees: archivesAnnees,
        printConfig: printConfig,
        theme: localStorage.getItem(KEY_THEME) || 'pastel',
        compteId: nettoyerIdentifiantCompte(compteUtilisateur.id) || 'defaut',
        updatedAt: localStorage.getItem(KEY_LOCAL_UPDATED_AT) || new Date().toISOString()
    };
}

function parseSiString(val) {
    if (typeof val === 'string') { try { return JSON.parse(val); } catch (e) { return val; } }
    return val;
}

function importerDonneesUniversel(rawData, modeFusionSansPerte = false, depuisSyncCloud = false) {
    if (!rawData) { showToast("Aucune donnée trouvée.", "error"); return false; }
    let data = parseSiString(rawData);
    if (data.data && typeof data.data === 'object' && (data.data.base || data.data.eleves)) data = data.data;
    if (data.classe_data && typeof data.classe_data === 'object') data = data.classe_data;

    let nouvBase = parseSiString(data.base || data.ateliers || data.baseDonnees || data[KEY_ATELIERS] || (Array.isArray(data) ? data : null));
    let nouvEleves = parseSiString(data.eleves || data[KEY_ELEVES] || null);
    let nouvImages = parseSiString(data.images || data.imagesParType || data[KEY_IMAGES]);
    let nouvProg = parseSiString(data.programmations || data[KEY_PROG]);
    let nouvArchives = parseSiString(data.archives || data.dashboardArchives || data[KEY_ARCHIVES_TODO]);
    let nouvPrintCfg = parseSiString(data.printConfig || data[KEY_PRINT_CFG]);
    let nouvSeqCustom = parseSiString(data.sequencesCustom || data[KEY_SEQ_CUSTOM]);
    let nouvProgHebdo = parseSiString(data.progPeriodesData || data[KEY_PROG_HEBDO]);
    let nouvConfigQuot = parseSiString(data.configQuotidien || data[KEY_CONFIG_QUOTIDIEN]);
    let nouvArchAnnees = parseSiString(data.archivesAnnees || data[KEY_ARCHIVES_ANNEES]);

    if (!Array.isArray(nouvBase) && (!nouvEleves || typeof nouvEleves !== 'object') && !nouvProgHebdo && !nouvConfigQuot) {
        showToast("⚠️ Format non reconnu.", "error"); return false;
    }

    enregistrerSnapshotSecoursAuto(true);

    if (Array.isArray(nouvBase)) {
        if (modeFusionSansPerte && baseDonnees.length > 0) fusionnerTableauBaseSansPerte(nouvBase);
        else baseDonnees = nouvBase;
        setItemSafe(KEY_ATELIERS, compacterBasePourLocalStorage(baseDonnees));
    }
    if (nouvEleves && typeof nouvEleves === 'object') {
        eleves = modeFusionSansPerte ? { ...eleves, ...nouvEleves } : nouvEleves;
        setItemSafe(KEY_ELEVES, JSON.stringify(eleves));
    }
    if (nouvImages && typeof nouvImages === 'object') {
        imagesParType = { ...imagesParType, ...nouvImages };
        setItemSafe(KEY_IMAGES, JSON.stringify(imagesParType));
    }
    if (nouvProg && typeof nouvProg === 'object') {
        programmations = modeFusionSansPerte ? { ...programmations, ...nouvProg } : nouvProg;
        setItemSafe(KEY_PROG, JSON.stringify(programmations));
    }
    if (Array.isArray(nouvArchives)) {
        dashboardArchives = modeFusionSansPerte ? [...new Set([...dashboardArchives, ...nouvArchives])] : nouvArchives;
        setItemSafe(KEY_ARCHIVES_TODO, JSON.stringify(dashboardArchives));
    }
    if (nouvPrintCfg && typeof nouvPrintCfg === 'object') {
        printConfig = { ...printConfig, ...nouvPrintCfg };
        setItemSafe(KEY_PRINT_CFG, JSON.stringify(printConfig));
    }
    if (Array.isArray(nouvSeqCustom)) {
        sequencesCustom = [...new Set([...sequencesCustom, ...nouvSeqCustom])];
        setItemSafe(KEY_SEQ_CUSTOM, JSON.stringify(sequencesCustom));
    }
    if (nouvProgHebdo && typeof nouvProgHebdo === 'object') {
        progPeriodesData = nouvProgHebdo;
        if (typeof assurerStructureProgPeriodes === 'function') assurerStructureProgPeriodes();
        setItemSafe(KEY_PROG_HEBDO, JSON.stringify(progPeriodesData));
    }
    if (nouvConfigQuot && typeof nouvConfigQuot === 'object') {
        configQuotidien = nouvConfigQuot;
        assurerStructureConfigQuotidien();
        setItemSafe(KEY_CONFIG_QUOTIDIEN, JSON.stringify(configQuotidien));
    }
    if (Array.isArray(nouvArchAnnees)) {
        archivesAnnees = nouvArchAnnees;
        setItemSafe(KEY_ARCHIVES_ANNEES, JSON.stringify(archivesAnnees));
    }
    if (data.theme && !modeFusionSansPerte) appliquerThemeVisuel(data.theme);

    if (depuisSyncCloud && data.updatedAt) {
        setItemSafe(KEY_LOCAL_UPDATED_AT, data.updatedAt);
        sauvegarderDansIndexedDB();
    } else if (!verrouSyncInitialeEnCours) {
        marquerModificationLocale();
    }

    rafraichirToutApresImport();
    showToast("✅ Données chargées (" + baseDonnees.length + " élém., " + Object.keys(eleves).length + " élèves) !", "success");
    return true;
}

function migrerCouleurFrancaisCPVertClair() {
    let modifie = false;
    baseDonnees.forEach(a => {
        if (!a) return;
        let coulActuelle = (a.visuel || "").toLowerCase();
        if (coulActuelle === "#d5a6bd" || coulActuelle === "#b6d7a8" || coulActuelle === "#9fc5e8") {
            let nouvCoul = calculerCouleurAutomatique(a.matiere, a.niveau, a.typeRes);
            if (nouvCoul && nouvCoul !== "#ffffff" && nouvCoul.toLowerCase() !== coulActuelle) {
                a.visuel = nouvCoul; modifie = true;
            }
        }
    });
    if (modifie) setItemSafe(KEY_ATELIERS, compacterBasePourLocalStorage(baseDonnees));
}

function rafraichirToutApresImport() {
    if (typeof assurerStructureProgPeriodes === 'function') assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();
    migrerCouleurFrancaisCPVertClair();
    Object.values(eleves).forEach(e => assurerStructureEleve(e));
    trierBaseDonnees();
    majListeTypesSelect();
    initialiserSelectsFormulaire();
    majListeEleves();
    initNiveaux();
    initProgFilters();
    chargerConfigImpressionUI();
    afficherProgrammation();
    afficherBase();
    afficherChoixEtiquettes();
    majSelectCouleursRapides();
    calculTailleStockage();
    afficherListeSnapshotsSecoursUI();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    rafraichirDashboard();
    majBandeauCompteUI();
}

function restaurerFichierJSON(event) {
    let input = (event && event.target) ? event.target : document.getElementById('inputFichierJson');
    if (!input || !input.files || !input.files[0]) { showToast("Sélectionnez un fichier .json.", "error"); return; }
    let lecteur = new FileReader();
    lecteur.onload = function(e) {
        try {
            verrouSyncInitialeEnCours = false;
            if (importerDonneesUniversel(JSON.parse(e.target.result), false, false)) sauvegarderVersFirebase(true);
        } catch (err) { showToast("Erreur : JSON invalide.", "error"); }
        input.value = "";
    };
    lecteur.readAsText(input.files[0]);
}

function restaurerSauvegarde() {
    let input = document.getElementById('inputFichierJson');
    if (input && input.files && input.files[0]) restaurerFichierJSON({ target: input });
    else {
        let texte = document.getElementById('textareaJsonSecours');
        if (texte && texte.value.trim() !== "") restaurerDepuisTexteColle();
        else { if (input) input.click(); showToast("Sélectionnez votre fichier JSON.", "success"); }
    }
}
window.restaurerSauvegarde = restaurerSauvegarde;
window.restaurerFichierJSON = restaurerFichierJSON;

function restaurerDepuisTexteColle() {
    let zone = document.getElementById('textareaJsonSecours');
    if (!zone || !zone.value.trim()) { showToast("Collez votre JSON d'abord.", "error"); return; }
    try {
        let parsed = JSON.parse(zone.value.trim());
        verrouSyncInitialeEnCours = false;
        if (importerDonneesUniversel(parsed, false, false)) { zone.value = ""; sauvegarderVersFirebase(true); }
    } catch (err) { showToast("JSON invalide.", "error"); }
}

function exporterSauvegardeJSON() {
    const payload = construirePayloadComplet();
    payload.exportedAt = new Date().toISOString();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = "Sauvegarde_GestionClasse_" + (nettoyerIdentifiantCompte(compteUtilisateur.id) || "classe") + "_" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("💾 Sauvegarde téléchargée !", "success");
}

function viderCacheApplication() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(regs => { for (let r of regs) r.unregister(); });
    if ('caches' in window) caches.keys().then(keys => { for (let k of keys) caches.delete(k); });
    showToast("🧹 Cache purgé ! Rechargement...", "success");
    setTimeout(() => location.reload(true), 800);
}

function majBadgeSecuriteUI(texte, couleurBg, couleurTexte) {
    ['badgeSecuriteBase', 'badgeStatutSyncCompteTop'].forEach(id => {
        let b = document.getElementById(id);
        if (b) { b.innerText = texte; b.style.background = couleurBg; b.style.color = couleurTexte; }
    });
}

function initialiserBandeauCompteUI() {
    if (document.getElementById('bandeauCompteCloudTop')) return;
    let bar = document.createElement('div');
    bar.id = 'bandeauCompteCloudTop';
    bar.className = 'no-print';
    bar.style.cssText = 'background:#1b4f72; color:#fff; padding:6px 14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:12.5px; border-bottom:2px solid #154360;';
    document.body.insertBefore(bar, document.body.firstChild);

    let modal = document.createElement('div');
    modal.id = 'modalCompteCloudAuth';
    modal.className = 'modal-overlay no-print';
    modal.style.display = 'none';
    modal.innerHTML =
        '<div class="modal-card" style="max-width:480px;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">🔐 Connexion & Sauvegarde par Compte</h3>' +
            '<div style="display:flex; flex-direction:column; gap:10px; margin:14px 0;">' +
                '<label style="font-weight:bold; font-size:13px;">👤 Identifiant :<input type="text" id="inputAuthCompteId" placeholder="Ex: emie_st_avit" style="width:100%; padding:8px; margin-top:4px; font-size:14px; font-weight:bold;"></label>' +
                '<label style="font-weight:bold; font-size:13px;">🔑 Mot de passe :<input type="password" id="inputAuthComptePass" placeholder="Votre mot de passe..." style="width:100%; padding:8px; margin-top:4px; font-size:14px;"></label>' +
            '</div>' +
            '<div id="msgRetourAuthCompte" style="font-size:12.5px; font-weight:bold; margin-bottom:10px;"></div>' +
            '<div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">' +
                '<button type="button" class="btn-valid" style="flex:1; padding:8px 12px;" onclick="validerConnexionCompteCloud(\'auto\')">🔄 Connecter / Synchroniser</button>' +
                '<button type="button" class="btn-action" style="padding:8px 12px;" onclick="validerConnexionCompteCloud(\'pull\')">⬇️ Charger Cloud</button>' +
                '<button type="button" class="filter-btn" style="padding:8px 12px;" onclick="validerConnexionCompteCloud(\'push\')">⬆️ Envoyer cet ordi</button>' +
                '<button type="button" class="btn-remove" style="padding:8px 12px;" onclick="fermerModal(\'modalCompteCloudAuth\')">Fermer</button>' +
            '</div>' +
        '</div>';
    document.body.appendChild(modal);
    majBandeauCompteUI();
}

function majBandeauCompteUI() {
    let bar = document.getElementById('bandeauCompteCloudTop');
    if (!bar) return;
    let idPropre = nettoyerIdentifiantCompte(compteUtilisateur.id);
    let labelCompte = idPropre ? '🔐 Compte : <strong style="color:#ffe599;">' + escHTML(idPropre) + '</strong>' : '⚠️ <strong>Mode local</strong>';
    bar.innerHTML =
        '<div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">' +
            '<span>' + labelCompte + '</span>' +
            '<span id="badgeStatutSyncCompteTop" style="padding:2px 8px; border-radius:12px; font-size:11.5px; font-weight:bold; background:#e8f8f5; color:#117864;">🛡️ ' + baseDonnees.length + ' élém. • ' + Object.keys(eleves).length + ' élèves • Année ' + escHTML(configQuotidien.anneeScolaire) + '</span>' +
        '</div>' +
        '<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
            '<button type="button" class="filter-btn" style="padding:3px 9px; font-size:11.5px; background:#fef9e7; color:#7d6608; border-color:#f39c12; font-weight:bold;" onclick="ouvrirModalConnexionCompte()">🔐 Compte</button>' +
            '<button type="button" class="filter-btn" style="padding:3px 9px; font-size:11.5px; background:#fff; color:#1b4f72; font-weight:bold;" onclick="chargerDepuisFirebase(true)">⬇️ Cloud</button>' +
            '<button type="button" class="btn-valid" style="padding:3px 9px; font-size:11.5px;" onclick="sauvegarderVersFirebase(true)">⬆️ Sauvegarder</button>' +
        '</div>';
}

function ouvrirModalConnexionCompte() {
    initialiserBandeauCompteUI();
    let inpId = document.getElementById('inputAuthCompteId');
    let inpPass = document.getElementById('inputAuthComptePass');
    if (inpId) inpId.value = compteUtilisateur.id || "";
    if (inpPass) inpPass.value = "";
    ouvrirModal('modalCompteCloudAuth');
}

async function validerConnexionCompteCloud(modeAction = 'auto') {
    let idSaisi = nettoyerIdentifiantCompte(document.getElementById('inputAuthCompteId')?.value || "");
    let passClair = (document.getElementById('inputAuthComptePass')?.value || "").trim();
    let msg = document.getElementById('msgRetourAuthCompte');
    if (!idSaisi) { if (msg) msg.innerText = "⚠️ Identifiant requis."; return; }
    let passHash = passClair ? await calculerHashMotDePasse(passClair) : (compteUtilisateur.passHash || "");
    if (!passHash) { if (msg) msg.innerText = "⚠️ Mot de passe requis."; return; }

    try {
        let res = await fetch(URL_FIREBASE_FIXE + "/comptes/" + idSaisi + ".json", { cache: "no-store" });
        let cloudNode = res.ok ? await res.json() : null;
        if (cloudNode && cloudNode.auth && cloudNode.auth.passHash && cloudNode.auth.passHash !== passHash) {
            if (msg) msg.innerText = "❌ Mot de passe incorrect.";
            return;
        }
        compteUtilisateur = { id: idSaisi, passHash: passHash };
        setItemSafe(KEY_USER_ACCOUNT, JSON.stringify(compteUtilisateur));
        majBandeauCompteUI();
        let cloudData = (cloudNode && cloudNode.data) ? cloudNode.data : null;
        verrouSyncInitialeEnCours = false;
        if (!cloudData || modeAction === 'push') { marquerModificationLocale(); await sauvegarderVersFirebase(true); }
        else if (modeAction === 'pull') importerDonneesUniversel(cloudData, false, true);
        else await chargerDepuisFirebase(false);
        fermerModal('modalCompteCloudAuth');
    } catch (e) { if (msg) msg.innerText = "⚠️ Erreur : " + e.message; }
}

async function sauvegarderVersFirebase(forcerManuellement = false, keepaliveMode = false) {
    if (verrouSyncInitialeEnCours && !forcerManuellement) return;
    if (!forcerManuellement && baseDonnees.length === 0 && Object.keys(eleves).length === 0) return;
    sauvegardeFirebaseEnAttente = false;
    majBadgeSecuriteUI("⏳ Synchro Cloud...", "#fef9e7", "#7d6608");

    const rawPayload = construirePayloadComplet();
    const safePayload = nettoyerArbrePourFirebase(rawPayload);
    let idPropre = nettoyerIdentifiantCompte(compteUtilisateur.id);

    try {
        if (idPropre && compteUtilisateur.passHash) {
            await fetch(URL_FIREBASE_FIXE + "/comptes/" + idPropre + ".json", {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ auth: { id: idPropre, passHash: compteUtilisateur.passHash, updatedAt: rawPayload.updatedAt }, data: safePayload }),
                keepalive: keepaliveMode
            });
        }
        await fetch(URL_FIREBASE_FIXE + "/classe_data.json", {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(safePayload), keepalive: keepaliveMode
        });
        let heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        majBadgeSecuriteUI("🛡️ Sauvegardé (" + heure + ")", "#e8f8f5", "#117864");
        if (forcerManuellement) showToast("⬆️ Sauvegardé sur le Cloud !", "success");
    } catch (e) {
        majBadgeSecuriteUI("🛡️ Sauvegardé en local (IndexedDB)", "#fef9e7", "#d35400");
    }
}

async function chargerDepuisFirebase(forcerManuellement = false) {
    try {
        let idPropre = nettoyerIdentifiantCompte(compteUtilisateur.id);
        let data = null;
        if (idPropre && compteUtilisateur.passHash) {
            let resC = await fetch(URL_FIREBASE_FIXE + "/comptes/" + idPropre + ".json", { cache: "no-store" });
            if (resC.ok) {
                let nodeC = await resC.json();
                if (nodeC && nodeC.data) data = nodeC.data;
            }
        }
        if (!data) {
            let res = await fetch(URL_FIREBASE_FIXE + "/classe_data.json", { cache: "no-store" });
            if (res.ok) data = await res.json();
        }
        if (data && (Array.isArray(data.base) || data.eleves || data.configQuotidien)) {
            let tsCloud = (data.updatedAt && !isNaN(Date.parse(data.updatedAt))) ? Date.parse(data.updatedAt) : 0;
            let rawLocalTs = localStorage.getItem(KEY_LOCAL_UPDATED_AT);
            let tsLocal = (rawLocalTs && !isNaN(Date.parse(rawLocalTs))) ? Date.parse(rawLocalTs) : 0;
            if (forcerManuellement || (baseDonnees.length === 0 && Object.keys(eleves).length === 0) || tsCloud > tsLocal) {
                importerDonneesUniversel(data, false, true);
            }
        }
        verrouSyncInitialeEnCours = false;
    } catch (e) { verrouSyncInitialeEnCours = false; }
}

function declencherAutoSaveFirebase() {
    if (verrouSyncInitialeEnCours) return;
    sauvegardeFirebaseEnAttente = true;
    clearTimeout(timerFirebaseSave);
    timerFirebaseSave = setTimeout(() => sauvegarderVersFirebase(false, false), 400);
}

window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && sauvegardeFirebaseEnAttente && !verrouSyncInitialeEnCours) {
        clearTimeout(timerFirebaseSave); sauvegarderVersFirebase(false, true);
    }
});
window.addEventListener('beforeunload', () => {
    if (sauvegardeFirebaseEnAttente && !verrouSyncInitialeEnCours) {
        clearTimeout(timerFirebaseSave); sauvegarderVersFirebase(false, true);
    }
});

let connexionInitialeFirebaseFaite = false;
async function tenterConnexionAutoFirebase() {
    initialiserBandeauCompteUI();
    if (connexionInitialeFirebaseFaite) return;
    connexionInitialeFirebaseFaite = true;
    verrouSyncInitialeEnCours = true;
    await verifierSecoursIndexedDBAuDemarrage();
    await chargerDepuisFirebase(false);
}

// ==========================================
// 3. UTILITAIRES, COULEURS AUTO & NUMÉROTATION AUTO DES ATELIERS
// ==========================================
function nettoyerNomPourTri(str) { return (!str) ? "" : str.replace(/^[^a-zA-ZÀ-ÿ0-9]+/, "").trim().toLowerCase(); }
function formaterEtoiles(nb) { let n = parseInt(nb) || 0; return n <= 0 ? "" : '<span style="color:#f39c12; font-size:12px; margin-right:4px;">' + "⭐".repeat(n) + '</span>'; }

function trierBaseDonnees() {
    if (!Array.isArray(baseDonnees)) return;
    baseDonnees.sort((a, b) => {
        let matA = nettoyerNomPourTri(a.matiere), matB = nettoyerNomPourTri(b.matiere);
        if (matA !== matB) return matA.localeCompare(matB, 'fr');
        let sA = (a.sequence || "").trim(), sB = (b.sequence || "").trim();
        if (sA !== sB) return sA.localeCompare(sB, 'fr');
        let oA = parseInt(a.ordreExo) || 9999, oB = parseInt(b.ordreExo) || 9999;
        if (oA !== oB) return oA - oB;
        return (a.ressource || "").localeCompare(b.ressource || "", 'fr');
    });
}

function getNiveauxCochesFormulaire(classe = '.cb-niveau-form') {
    let res = [];
    document.querySelectorAll(classe + ':checked').forEach(cb => res.push(cb.value));
    return res;
}

function majSelectCouleursRapides(valeurForcee) {
    const select = document.getElementById('selectCouleurRapide'); if (!select) return;
    select.innerHTML =
        '<option value="">-- Couleur auto par matière/niveau --</option>' +
        '<option value="#ffe599">🟡 Jaune (Maths CP)</option>' +
        '<option value="#f6b26b">🟠 Orange (Maths CE)</option>' +
        '<option value="#ea9999">🔴 Rouge (Maths CM)</option>' +
        '<option value="' + COULEUR_FRANCAIS_CP_VERT_CLAIR + '">🟢 Vert clair (Français CP)</option>' +
        '<option value="' + COULEUR_FRANCAIS_CE_TURQUOISE + '">🌿 Vert jade / turquoise (Français CE1/CE2)</option>' +
        '<option value="' + COULEUR_FRANCAIS_CM_BLEU_SOUTENU + '">🔵 Bleu soutenu (Français CM1/CM2)</option>' +
        '<option value="#d5a6bd">🟣 Violet</option>' +
        '<option value="#ffffff">⚪ Blanc</option>';
    if (valeurForcee) select.value = valeurForcee;
}

function majListeTypesSelect() {
    const selectType = document.getElementById('selectTypeRessource');
    const selectTypeEtiq = document.getElementById('selectTypeEtiquettes');
    const bulkType = document.getElementById('bulkSelectType');
    let valActuelleSimple = selectType ? selectType.value : "";
    let html = '<option value="">-- Type --</option>';
    let htmlEtiq = '<option value="Tous">Tous les supports</option>';
    let htmlBulk = '<option value="">-- Changer Support --</option>';
    if (imagesParType) {
        Object.keys(imagesParType).forEach(t => {
            let em = (imagesParType[t] && imagesParType[t].emoji) ? imagesParType[t].emoji + " " : "";
            html += '<option value="' + escHTML(t) + '">' + escHTML(em + t) + '</option>';
            htmlEtiq += '<option value="' + escHTML(t) + '">' + escHTML(em + t) + '</option>';
            htmlBulk += '<option value="' + escHTML(t) + '">' + escHTML(em + t) + '</option>';
        });
    }
    if (selectType) { selectType.innerHTML = html; if (valActuelleSimple && imagesParType[valActuelleSimple]) selectType.value = valActuelleSimple; }
    if (selectTypeEtiq) selectTypeEtiq.innerHTML = htmlEtiq;
    if (bulkType) bulkType.innerHTML = htmlBulk;
}

let idEleveCourant = null, idEleveImpressionCourant = null;
let filtreCourantDB = 'Tous', filtreCourantMatiere = 'Toutes', filtreCourantSequenceDB = 'Toutes', filtreCourantTypeDB = 'Tous';
let idEnCoursEdition = null;

function getElevesTries(inclureArchives = false) {
    const ordreNiv = { "CP": 1, "CE1": 2, "CE2": 3, "CM1": 4, "CM2": 5 };
    return Object.values(eleves)
        .filter(e => e && (inclureArchives || !e.archive))
        .sort((a, b) => {
            let nivA = ordreNiv[(a.niveau || "CP").toUpperCase()] || 99, nivB = ordreNiv[(b.niveau || "CP").toUpperCase()] || 99;
            if (nivA !== nivB) return nivA - nivB;
            return (a.nom || "").localeCompare(b.nom || "", 'fr', { sensitivity: 'base' });
        });
}

function appliquerThemeVisuel(nomTheme) {
    document.body.classList.remove('theme-pastel', 'theme-doodles', 'theme-nature');
    if (nomTheme === 'pastel') document.body.classList.add('theme-pastel');
    if (nomTheme === 'doodles') document.body.classList.add('theme-doodles');
    if (nomTheme === 'nature') document.body.classList.add('theme-nature');
    setItemSafe(KEY_THEME, nomTheme || 'classique');
    document.querySelectorAll('.theme-card').forEach(c => c.classList.remove('active-theme'));
    let activeCard = document.getElementById('card_theme_' + (nomTheme || 'classique'));
    if (activeCard) activeCard.classList.add('active-theme');
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container'); if (!container) return;
    const toast = document.createElement('div'); toast.className = "toast " + type; toast.innerText = message;
    container.appendChild(toast); setTimeout(() => toast.remove(), 3400);
}

window.addEventListener('scroll', () => {
    const btn = document.getElementById('btnScrollTop'); if (!btn) return;
    btn.style.display = (document.body.scrollTop > 200 || document.documentElement.scrollTop > 200) ? "block" : "none";
});

function formaterLienImage(url) {
    if (!url) return ""; url = url.trim();
    let matchFileD = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/), matchOpenId = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    let fileId = matchFileD ? matchFileD[1] : (matchOpenId ? matchOpenId[1] : null);
    return fileId ? "https://lh3.googleusercontent.com/d/" + fileId : url;
}

function calculerCouleurAutomatique(matiere, niveauxStr, typeRes) {
    if (!matiere || !niveauxStr) return "#ffffff";
    let typeKey = "";
    if (imagesParType) { for (let k in imagesParType) { if (k.trim().toLowerCase() === (typeRes || "").trim().toLowerCase()) { typeKey = k; break; } } }
    if (typeKey && imagesParType[typeKey] && typeof imagesParType[typeKey] === 'object' && imagesParType[typeKey].appliquerCouleur === false) return "#ffffff";
    let mat = matiere.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), nivs = niveauxStr.toUpperCase();
    let ordreNivs = ["CP", "CE1", "CE2", "CM1", "CM2"], niveauPlusBas = "";
    for (let n of ordreNivs) { if (nivs.includes(n)) { niveauPlusBas = n; break; } }
    if (mat.includes('math') || mat.includes('numeration') || mat.includes('geometrie') || mat.includes('mesure') || mat.includes('algebre') || mat.includes('calcul') || mat.includes('proportionnalite') || mat.includes('programmation') || mat.includes('probleme')) {
        if (niveauPlusBas === 'CP') return "#ffe599";
        if (niveauPlusBas === 'CE1' || niveauPlusBas === 'CE2') return "#f6b26b";
        if (niveauPlusBas === 'CM1' || niveauPlusBas === 'CM2') return "#ea9999";
    } else if (mat.includes('francais') || mat.includes('grammaire') || mat.includes('orthographe') || mat.includes('conjugaison') || mat.includes('vocabulaire') || mat.includes('lexique') || mat.includes('ecriture') || mat.includes('lecture') || mat.includes('phonologie')) {
        if (niveauPlusBas === 'CP') return COULEUR_FRANCAIS_CP_VERT_CLAIR;
        if (niveauPlusBas === 'CE1' || niveauPlusBas === 'CE2') return COULEUR_FRANCAIS_CE_TURQUOISE;
        if (niveauPlusBas === 'CM1' || niveauPlusBas === 'CM2') return COULEUR_FRANCAIS_CM_BLEU_SOUTENU;
    }
    return "#ffffff";
}

function normaliserCouleurCompteurAtelier(coul) {
    let c = (coul || "").toString().trim().toLowerCase();
    return (c && c.startsWith('#')) ? c : "#ffffff";
}

function extraireLogoPourCompteurAtelier(matiere, sequence = "", symboleBrut = "") {
    let em = getEmojiMatiere(matiere, sequence);
    if (em) return em.trim();
    let s = (symboleBrut || "").toString().trim();
    let m = s.match(/^([^\d\s]+)/);
    return m ? m[1].trim() : "";
}

function calculerProchainSymboleAtelier(matiere, niveauxStr, typeRes, couleurForcee = "", numerosDejaPrisLot = new Set(), idExclu = null) {
    if (!typeRes || typeRes.trim().toLowerCase() !== "atelier") return "";
    let emojiCible = extraireLogoPourCompteurAtelier(matiere, "", "");
    let couleurCible = normaliserCouleurCompteurAtelier((couleurForcee && couleurForcee.startsWith('#')) ? couleurForcee : calculerCouleurAutomatique(matiere, niveauxStr, typeRes));
    let cleCompteur = couleurCible + "||" + emojiCible;
    let numerosOccupes = new Set();

    baseDonnees.forEach(a => {
        if (!a || a.id === idExclu) return;
        if ((a.typeRes || "").trim().toLowerCase() !== "atelier") return;
        let coulA = normaliserCouleurCompteurAtelier((a.visuel && a.visuel.startsWith('#')) ? a.visuel : calculerCouleurAutomatique(a.matiere, a.niveau, a.typeRes));
        let emojiA = extraireLogoPourCompteurAtelier(a.matiere, a.sequence, a.symbole);
        if (coulA === couleurCible && emojiA === emojiCible) {
            let numPropre = extraireNumeroAtelierPropre(a.symbole, "", emojiA);
            let matchInt = numPropre.match(/\d+/);
            if (matchInt) { let n = parseInt(matchInt[0], 10); if (!isNaN(n) && n > 0) numerosOccupes.add(n); }
        }
    });

    let candidat = 1;
    while (numerosOccupes.has(candidat) || numerosDejaPrisLot.has(cleCompteur + "||" + candidat)) candidat++;
    numerosDejaPrisLot.add(cleCompteur + "||" + candidat);
    return emojiCible + candidat;
}

function majSymboleAutoFormSimple(forcerRecalcul = false) {
    let inpSym = document.getElementById('inputSymbole');
    if (!inpSym) return;
    if (idEnCoursEdition && !forcerRecalcul && inpSym.value.trim() !== "") return;
    let typeR = document.getElementById('selectTypeRessource') ? document.getElementById('selectTypeRessource').value : "";
    if (typeR.trim().toLowerCase() !== "atelier") {
        if (inpSym.dataset.autoGenerated === "true") { inpSym.value = ""; inpSym.dataset.autoGenerated = "false"; }
        return;
    }
    if (!forcerRecalcul && inpSym.value.trim() !== "" && inpSym.dataset.autoGenerated !== "true") return;
    let mat = document.getElementById('inputMatiere') ? document.getElementById('inputMatiere').value : "";
    let nivs = getNiveauxCochesFormulaire('.cb-niveau-form').join(', ') || "CP";
    let selCoul = document.getElementById('selectCouleurRapide');
    let coul = (selCoul && selCoul.value) ? selCoul.value : calculerCouleurAutomatique(mat, nivs, typeR);
    inpSym.value = calculerProchainSymboleAtelier(mat, nivs, typeR, coul, new Set(), idEnCoursEdition);
    inpSym.dataset.autoGenerated = "true";
}

function majSymbolesAutoSaisieMultiple() {
    let tbody = document.getElementById('tbodySaisieMultiple'); if (!tbody) return;
    let nivArr = getNiveauxCochesFormulaire('.cb-niveau-multi');
    let niveauStr = nivArr.length > 0 ? nivArr.join(', ') : 'CP';
    let matiere = document.getElementById('multiMatiere') ? document.getElementById('multiMatiere').value.trim() : "";
    let numerosLot = new Set();
    let lignes = Array.from(tbody.querySelectorAll('.ligne-saisie-multi'));
    let emojiMat = extraireLogoPourCompteurAtelier(matiere, "", "");
    let coulDefaut = normaliserCouleurCompteurAtelier(calculerCouleurAutomatique(matiere, niveauStr, "Atelier"));
    let cleCompteur = coulDefaut + "||" + emojiMat;

    lignes.forEach(tr => {
        let selType = tr.querySelector('.m-type'), inpSym = tr.querySelector('.m-symbole');
        if (!selType || !inpSym) return;
        if (selType.value.trim().toLowerCase() === "atelier" && inpSym.value.trim() !== "" && inpSym.dataset.autoGenerated !== "true") {
            let m = extraireNumeroAtelierPropre(inpSym.value, "", emojiMat).match(/\d+/);
            if (m) numerosLot.add(cleCompteur + "||" + parseInt(m[0], 10));
        }
    });
    lignes.forEach(tr => {
        let selType = tr.querySelector('.m-type'), inpSym = tr.querySelector('.m-symbole');
        if (!selType || !inpSym) return;
        let tVal = selType.value.trim();
        if (tVal.toLowerCase() === "atelier") {
            if (inpSym.value.trim() === "" || inpSym.dataset.autoGenerated === "true") {
                inpSym.value = calculerProchainSymboleAtelier(matiere, niveauStr, tVal, coulDefaut, numerosLot, null);
                inpSym.dataset.autoGenerated = "true";
            }
        } else if (inpSym.dataset.autoGenerated === "true") {
            inpSym.value = ""; inpSym.dataset.autoGenerated = "false";
        }
    });
}

function majCouleurAutoFormSimple() {
    let selCoul = document.getElementById('selectCouleurRapide');
    let mat = document.getElementById('inputMatiere') ? document.getElementById('inputMatiere').value : "";
    let typeR = document.getElementById('selectTypeRessource') ? document.getElementById('selectTypeRessource').value : "";
    let nivs = getNiveauxCochesFormulaire('.cb-niveau-form').join(', ');
    if (!idEnCoursEdition && selCoul) selCoul.value = calculerCouleurAutomatique(mat, nivs, typeR);
    majSymboleAutoFormSimple(false);
}

function optimiserStockageMaintenant() {
    setItemSafe(KEY_ATELIERS, compacterBasePourLocalStorage(baseDonnees));
    sauvegarderDansIndexedDB(); calculTailleStockage();
    showToast("🧹 Mémoire optimisée et compactée !", "success");
}

function calculTailleStockage() {
    localStorage.removeItem(KEY_SNAPSHOTS_SECOURS);
    let _lsTotal = 0;
    for (let i = 0; i < localStorage.length; i++) {
        let k = localStorage.key(i); if (!k) continue;
        _lsTotal += ((localStorage.getItem(k) || "").length + k.length) * 2;
    }
    let megaBytesLS = (_lsTotal / (1024 * 1024)).toFixed(2);
    let pct = Math.min(100, (parseFloat(megaBytesLS) / 500) * 100);
    let texteSto = document.getElementById('texteStockage');
    if (texteSto) {
        texteSto.innerHTML = '🚀 <strong>Stockage Haute Capacité (IndexedDB + Cloud) :</strong> <strong>' + megaBytesLS + ' Mo</strong> / 500 Mo+ (' + baseDonnees.length + ' élém., ' + Object.keys(eleves).length + ' élèves) <button type="button" class="filter-btn" style="margin-left:8px; padding:2px 8px; font-size:11.5px;" onclick="optimiserStockageMaintenant()">⚡ Compacter</button>';
    }
    let jauge = document.getElementById('jaugeStockageFill');
    if (jauge) { jauge.style.width = Math.max(2, pct) + "%"; jauge.style.backgroundColor = "#27ae60"; }
}
// ==========================================
// 3B. STRUCTURE DES PÉRIODES, SEMAINES & GESTION DES JOURS BLOQUÉS (SORTIES SCOLAIRES)
// ==========================================
const GROUPES_NIVEAUX_PROF = ["CP", "CE1", "CE2", "CM1", "CM2"];
const OPTIONS_NIVEAUX_PROF_SELECT = ["CP", "CE1", "CE2", "CM1", "CM2", "CM1-CM2"];
const NB_SLOTS_PASSAGES_PROF = 5;

function nettoyerCleFirebase(str) {
    return (str || "").toString().trim().replace(/[.\x24#[\]\/]/g, "_");
}

function nettoyerObjetClesFirebase(obj) {
    if (!obj || typeof obj !== 'object') return {};
    let propre = {};
    Object.keys(obj).forEach(k => {
        let kClean = k.replace(/[.\x24#[\]\/]/g, "_");
        propre[kClean] = obj[k];
    });
    return propre;
}

function getPoleActivitePlan(act) {
    if (!act) return 'francais';
    let m = ((act.matiere || "") + " " + (act.sequence || "")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (m.includes("math") || m.includes("numeration") || m.includes("calcul") || m.includes("geometrie") || m.includes("mesure") || m.includes("algebre") || m.includes("proportionnalite") || m.includes("programmation") || m.includes("probleme") || m.includes("grandeur")) {
        return 'maths';
    }
    return 'francais';
}

function creerSemaineProgVide(indexSem = 0, dateDebutISO = "") {
    let calc = dateDebutISO ? calculerVendrediDepuisISO(dateDebutISO) : { debutFR: "", finFR: "" };
    let niveauxData = {};
    NIVEAUX_LISTE.forEach(niv => {
        niveauxData[niv] = {
            francais: {
                sequences: [],
                jours: {
                    "Lundi": { texte: "", lien: "", pageProf: "", fait: false },
                    "Mardi": { texte: "", lien: "", pageProf: "", fait: false },
                    "Jeudi": { texte: "", lien: "", pageProf: "", fait: false },
                    "Vendredi": { texte: "", lien: "", pageProf: "", fait: false }
                }
            },
            maths: {
                sequences: [],
                jours: {
                    "Lundi": { texte: "", lien: "", pageProf: "", fait: false },
                    "Mardi": { texte: "", lien: "", pageProf: "", fait: false },
                    "Jeudi": { texte: "", lien: "", pageProf: "", fait: false },
                    "Vendredi": { texte: "", lien: "", pageProf: "", fait: false }
                }
            }
        };
    });

    let ordrePassages = { francais: {}, maths: {} };
    ["francais", "maths"].forEach(pole => {
        JOURS_SEMAINE_PROF.forEach(j => { ordrePassages[pole][j] = [...GROUPES_NIVEAUX_PROF]; });
    });

    return {
        numero: indexSem + 1,
        dateDebutISO: dateDebutISO || "",
        dateDebut: calc.debutFR || "",
        dateFin: calc.finFR || "",
        niveaux: niveauxData,
        ordrePassages: ordrePassages
    };
}

function assurerStructureProgPeriodes() {
    if (!progPeriodesData || typeof progPeriodesData !== 'object') {
        progPeriodesData = { periodeActiveDash: 'P1', semaineIndexDash: 0, periodes: {} };
    }
    if (!PERIODES_LISTE.includes(progPeriodesData.periodeActiveDash)) progPeriodesData.periodeActiveDash = 'P1';
    if (!progPeriodesData.periodes || typeof progPeriodesData.periodes !== 'object') progPeriodesData.periodes = {};

    PERIODES_LISTE.forEach(per => {
        if (!progPeriodesData.periodes[per]) {
            progPeriodesData.periodes[per] = { nbSemaines: 7, dateDebutP_ISO: "", semaines: [] };
        }
        let pObj = progPeriodesData.periodes[per];
        let nbCible = Math.max(1, Math.min(15, parseInt(pObj.nbSemaines) || 7));
        pObj.nbSemaines = nbCible;
        if (pObj.semaines && typeof pObj.semaines === 'object' && !Array.isArray(pObj.semaines)) {
            pObj.semaines = Object.values(pObj.semaines);
        }
        if (!Array.isArray(pObj.semaines)) pObj.semaines = [];
        pObj.semaines = pObj.semaines.filter(Boolean);
        while (pObj.semaines.length < nbCible) {
            pObj.semaines.push(creerSemaineProgVide(pObj.semaines.length, ""));
        }
        pObj.semaines.forEach((sem, idx) => {
            sem.numero = idx + 1;
            if (!sem.niveaux) sem.niveaux = {};
            NIVEAUX_LISTE.forEach(niv => {
                if (!sem.niveaux[niv]) sem.niveaux[niv] = {};
                ["francais", "maths"].forEach(pole => {
                    if (!sem.niveaux[niv][pole]) sem.niveaux[niv][pole] = { sequences: [], jours: {} };
                    if (sem.niveaux[niv][pole].sequences && !Array.isArray(sem.niveaux[niv][pole].sequences)) {
                        sem.niveaux[niv][pole].sequences = Object.values(sem.niveaux[niv][pole].sequences);
                    }
                    if (!Array.isArray(sem.niveaux[niv][pole].sequences)) sem.niveaux[niv][pole].sequences = [];
                    sem.niveaux[niv][pole].sequences = sem.niveaux[niv][pole].sequences.filter(s => s && s.nom);
                    if (!sem.niveaux[niv][pole].jours) sem.niveaux[niv][pole].jours = {};
                    JOURS_SEMAINE_PROF.forEach(j => {
                        let c = sem.niveaux[niv][pole].jours[j];
                        if (!c || typeof c !== 'object') sem.niveaux[niv][pole].jours[j] = { texte: "", lien: "", pageProf: "", fait: false };
                        else {
                            if (c.texte === undefined) c.texte = "";
                            if (c.lien === undefined) c.lien = "";
                            if (c.pageProf === undefined) c.pageProf = "";
                            c.fait = Boolean(c.fait);
                        }
                    });
                });
            });
            if (!sem.ordrePassages) sem.ordrePassages = { francais: {}, maths: {} };
            ["francais", "maths"].forEach(pole => {
                if (!sem.ordrePassages[pole]) sem.ordrePassages[pole] = {};
                JOURS_SEMAINE_PROF.forEach(j => {
                    if (sem.ordrePassages[pole][j] && !Array.isArray(sem.ordrePassages[pole][j])) {
                        sem.ordrePassages[pole][j] = Object.values(sem.ordrePassages[pole][j]);
                    }
                    if (!Array.isArray(sem.ordrePassages[pole][j]) || sem.ordrePassages[pole][j].length < NB_SLOTS_PASSAGES_PROF) {
                        sem.ordrePassages[pole][j] = [...GROUPES_NIVEAUX_PROF];
                    }
                });
            });
        });
    });

    let pAct = progPeriodesData.periodes[progPeriodesData.periodeActiveDash];
    let idxDash = parseInt(progPeriodesData.semaineIndexDash);
    if (isNaN(idxDash) || idxDash < 0 || !pAct || !Array.isArray(pAct.semaines) || idxDash >= pAct.semaines.length) {
        progPeriodesData.semaineIndexDash = 0;
    } else {
        progPeriodesData.semaineIndexDash = idxDash;
    }
}

function recalculerDatesPeriode(per) {
    assurerStructureProgPeriodes();
    let pObj = progPeriodesData.periodes[per];
    if (!pObj || !pObj.dateDebutP_ISO) return;
    let couranteISO = pObj.dateDebutP_ISO;
    pObj.semaines.forEach(sem => {
        if (couranteISO) {
            let calc = calculerVendrediDepuisISO(couranteISO);
            sem.dateDebutISO = couranteISO;
            sem.dateDebut = calc.debutFR;
            sem.dateFin = calc.finFR;
            couranteISO = calc.lundiSuivantISO || "";
        }
    });
}

// ==========================================
// JOURS BLOQUÉS (SORTIES SCOLAIRES, FÉRIÉS) & RECALCUL AVEC RETOUR AU RYTHME FIXE
// ==========================================
function estDateBloquee(dateISO) {
    if (!dateISO) return null;
    return (configQuotidien.joursBloques || []).find(j => j && j.dateISO === dateISO) || null;
}

function getDateISODuCreneau(per, semIdx, jourNom) {
    assurerStructureProgPeriodes();
    let pObj = progPeriodesData.periodes[per];
    let sem = (pObj && pObj.semaines[semIdx]) ? pObj.semaines[semIdx] : null;
    if (!sem || !sem.dateDebutISO) return "";
    return obtenirDateISODuJourSemaine(sem.dateDebutISO, jourNom);
}

function ajouterJourBloque(dateISO, motif = "Sortie scolaire / Journée spéciale", recalculerAuto = true) {
    if (!dateISO) { showToast("Choisissez une date à bloquer.", "error"); return; }
    assurerStructureConfigQuotidien();
    let exist = configQuotidien.joursBloques.find(j => j.dateISO === dateISO);
    if (exist) {
        exist.motif = motif.trim() || "Journée bloquée";
    } else {
        configQuotidien.joursBloques.push({ dateISO: dateISO, motif: motif.trim() || "Sortie scolaire" });
        configQuotidien.joursBloques.sort((a, b) => a.dateISO.localeCompare(b.dateISO));
    }
    sauvegarderConfigQuotidien();
    if (recalculerAuto) {
        recalculerTousLesPlansApresBlocage();
    }
    showToast("🚫 Journée du " + formaterDateISOEnFR(dateISO) + " bloquée (" + motif + ") — planning recalculé !", "success");
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    if (typeof rafraichirDashboard === 'function') rafraichirDashboard();
}

function supprimerJourBloque(dateISO) {
    assurerStructureConfigQuotidien();
    configQuotidien.joursBloques = configQuotidien.joursBloques.filter(j => j.dateISO !== dateISO);
    sauvegarderConfigQuotidien();
    recalculerTousLesPlansApresBlocage();
    showToast("✅ Journée du " + formaterDateISOEnFR(dateISO) + " débloquée.", "success");
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    if (typeof rafraichirDashboard === 'function') rafraichirDashboard();
}

// Quand une date est bloquée, on recalcule les journées NON PASSÉES en respectant les jours fixes (ex: Orthographe le mardi)
function recalculerTousLesPlansApresBlocage() {
    assurerStructureConfigQuotidien();
    assurerStructureProgPeriodes();
    if (typeof regenererPlansQuotidiensDepuisOrdreLecons === 'function') {
        GROUPES_CLASSE_QUOTIDIEN.forEach(g => {
            if ((configQuotidien.ordreLeconsParGroupe[g] || []).length > 0) {
                regenererPlansQuotidiensDepuisOrdreLecons(g, true);
            }
        });
    }
}

// ==========================================
// 4. GESTION DES ÉLÈVES (NIVEAU 1 / 2 / 3, ABSENCES RÉCURRENTES, NOTES « À RETRAVAILLER », FIN D'ANNÉE)
// ==========================================
function assurerStructureEleve(e) {
    if (!e || typeof e !== 'object') return;
    if (!e.niveau) e.niveau = "CP";
    if (e.parcoursNiveau !== 1 && e.parcoursNiveau !== 2 && e.parcoursNiveau !== 3) {
        e.parcoursNiveau = getNiveauParcoursEleve(e);
    }
    if (!e.absences || typeof e.absences !== 'object') {
        e.absences = {
            apresMidis: false,      // ex: absent tous les après-midis
            joursFixes: [],         // ex: ["Jeudi"]
            unJourSurDeux: [],      // ex: [{ jour: "Lundi", dateRefISO: "2026-11-30" }]
            datesPonctuelles: []    // ex: ["2026-12-03"]
        };
    }
    if (!Array.isArray(e.absences.joursFixes)) e.absences.joursFixes = [];
    if (!Array.isArray(e.absences.unJourSurDeux)) e.absences.unJourSurDeux = [];
    if (!Array.isArray(e.absences.datesPonctuelles)) e.absences.datesPonctuelles = [];
    if (!Array.isArray(e.notesATravailler)) e.notesATravailler = []; // [{ id, dateFR, matiere, texte, resolu: false }]
    if (!e.bilanEvaluations) e.bilanEvaluations = {};
    if (e.archive === undefined) e.archive = false;
}

// Vérifie si un élève est absent un jour donné (en tenant compte des absences fixes, 1 jour sur 2, après-midi ou ponctuelles)
function estEleveAbsentCeJour(e, dateISO, jourNom, momentJournee = 'matin') {
    if (!e) return false;
    assurerStructureEleve(e);
    if (e.archive) return true;
    let abs = e.absences;

    // 1. Absence tous les après-midis
    if (momentJournee === 'aprem' && abs.apresMidis) return true;

    // 2. Absence ponctuelle sur cette date précise
    if (dateISO && abs.datesPonctuelles.includes(dateISO)) return true;

    // 3. Absence fixe un jour de la semaine (tous les lundis, etc.)
    if (jourNom && abs.joursFixes.includes(jourNom)) return true;

    // 4. Absence 1 jour sur 2 (ex: 1 lundi sur 2 depuis une date de référence)
    if (dateISO && jourNom && abs.unJourSurDeux.length > 0) {
        for (let regle of abs.unJourSurDeux) {
            if (regle.jour === jourNom && regle.dateRefISO) {
                let d1 = new Date(regle.dateRefISO + "T12:00:00");
                let d2 = new Date(dateISO + "T12:00:00");
                let diffSemaines = Math.round((d2 - d1) / (7 * 24 * 60 * 60 * 1000));
                if (diffSemaines >= 0 && diffSemaines % 2 === 0) return true;
            }
        }
    }
    return false;
}

function getResumeAbsencesEleve(e) {
    if (!e) return "";
    assurerStructureEleve(e);
    let parts = [];
    if (e.absences.apresMidis) parts.push("🌙 Abs. après-midis");
    if (e.absences.joursFixes.length > 0) parts.push("🚫 Tous les " + e.absences.joursFixes.join(', '));
    if (e.absences.unJourSurDeux.length > 0) {
        parts.push("🔁 1 " + e.absences.unJourSurDeux.map(r => r.jour).join('/') + " / 2");
    }
    return parts.join(' • ');
}

function majListeEleves() {
    const select = document.getElementById('selectEleveProfile');
    const selectImp = document.getElementById('selectEleveImpression');
    const selectBilan = document.getElementById('selectEleveBilan');

    let optHtml = '<option value="">-- Sélectionner un élève --</option>';
    let optImp = '<option value="TOUS_ELEVES">📚 TOUS les élèves présents</option>' +
        GROUPES_CLASSE_QUOTIDIEN.map(g => '<option value="GROUPE_' + g + '">📘 Groupe ' + g + '</option>').join('');
    let optBilan = '<option value="">-- Choisir un élève --</option>';

    getElevesTries(false).forEach(e => {
        assurerStructureEleve(e);
        let tagNiv = getLabelParcoursNiveau(getNiveauParcoursEleve(e));
        let label = "[" + e.niveau + "] " + e.nom + " — " + tagNiv;
        optHtml += '<option value="' + e.id + '">' + escHTML(label) + '</option>';
        optImp += '<option value="' + e.id + '">' + escHTML(label) + '</option>';
        optBilan += '<option value="' + e.id + '">' + escHTML(label) + '</option>';
    });

    if (select) select.innerHTML = optHtml;
    if (selectImp) selectImp.innerHTML = optImp;
    if (selectBilan) selectBilan.innerHTML = optBilan;

    let btnEdit = document.getElementById('btnEditEleve'), btnSuppr = document.getElementById('btnSupprEleve');
    if (idEleveCourant && eleves[idEleveCourant] && !eleves[idEleveCourant].archive) {
        if (select) select.value = idEleveCourant;
        if (btnEdit) btnEdit.style.display = "inline-block";
        if (btnSuppr) btnSuppr.style.display = "inline-block";
    } else {
        if (btnEdit) btnEdit.style.display = "none";
        if (btnSuppr) btnSuppr.style.display = "none";
    }
}

function majVisibiliteParcoursCreation() { /* Conservé pour compatibilité HTML */ }
function majVisibiliteParcoursEdition() { /* Conservé pour compatibilité HTML */ }

function creerEleve() {
    const nomInput = document.getElementById('nouvelEleveNom');
    const nivSelect = document.getElementById('nouvelEleveNiveau');
    if (!nomInput) return;
    const nom = nomInput.value.trim();
    if (!nom) { showToast("Indiquez le prénom de l'élève.", "error"); return; }
    const niveau = nivSelect ? nivSelect.value : "CP";
    const id = 'eleve_' + Date.now();
    let parcDefaut = (niveau === "CM2") ? 3 : 2;
    eleves[id] = {
        id: id,
        nom: nom,
        niveau: niveau,
        parcoursNiveau: parcDefaut,
        absences: { apresMidis: false, joursFixes: [], unJourSurDeux: [], datesPonctuelles: [] },
        notesATravailler: [],
        bilanEvaluations: {},
        archive: false
    };
    sauvegarderEleves();
    nomInput.value = '';
    majListeEleves();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    rafraichirDashboard();
    showToast("✅ Élève " + nom + " (" + niveau + " — " + getLabelParcoursNiveau(parcDefaut) + ") ajouté !", "success");
}

function ouvrirModalGestionEleveComplet(idEl) {
    let idCible = idEl || idEleveCourant;
    if (!idCible || !eleves[idCible]) { showToast("Sélectionnez d'abord un élève.", "error"); return; }
    let e = eleves[idCible];
    assurerStructureEleve(e);

    let modal = document.getElementById('modalConfigEleveComplet');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalConfigEleveComplet';
        modal.className = 'modal-overlay no-print';
        document.body.appendChild(modal);
    }

    let nivAct = getNiveauParcoursEleve(e);
    let abs = e.absences;
    let regleLun2 = abs.unJourSurDeux.find(r => r.jour === "Lundi") || { dateRefISO: "" };
    let regleMar2 = abs.unJourSurDeux.find(r => r.jour === "Mardi") || { dateRefISO: "" };
    let regleJeu2 = abs.unJourSurDeux.find(r => r.jour === "Jeudi") || { dateRefISO: "" };
    let regleVen2 = abs.unJourSurDeux.find(r => r.jour === "Vendredi") || { dateRefISO: "" };

    modal.innerHTML =
        '<div class="modal-card" style="max-width:560px; max-height:90vh; overflow-y:auto;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">👤 Fiche Élève : ' + escHTML(e.nom) + '</h3>' +
            '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">' +
                '<label style="font-size:12.5px; font-weight:bold;">Prénom :<input type="text" id="edElNom" value="' + escHTML(e.nom) + '" style="width:100%; margin-top:3px;"></label>' +
                '<label style="font-size:12.5px; font-weight:bold;">Classe :<select id="edElClasse" style="width:100%; margin-top:3px;">' +
                    NIVEAUX_LISTE.map(n => '<option value="' + n + '" ' + (e.niveau === n ? 'selected' : '') + '>' + n + '</option>').join('') +
                '</select></label>' +
            '</div>' +
            '<div style="background:#fef9e7; border:1px solid #f5b041; border-radius:8px; padding:10px; margin-bottom:12px;">' +
                '<strong style="font-size:13px; color:#7d6608;">🎯 Parcours réel de l\'élève (Adaptation automatique des exercices) :</strong>' +
                '<div style="display:flex; gap:10px; margin-top:6px; flex-wrap:wrap;">' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="1" ' + (nivAct === 1 ? 'checked' : '') + '> 📒 <strong>Niveau 1</strong> (Livret / allégé)</label>' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="2" ' + (nivAct === 2 ? 'checked' : '') + '> 🟡 <strong>Niveau 2</strong> (Moyen / Jaune)</label>' +
                    '<label style="cursor:pointer; font-size:13px;"><input type="radio" name="edElParcours" value="3" ' + (nivAct === 3 ? 'checked' : '') + '> 🟠 <strong>Niveau 3</strong> (Élevé / Orange)</label>' +
                '</div>' +
            '</div>' +
            '<div style="background:#f8fbff; border:1px solid #aed6f1; border-radius:8px; padding:10px; margin-bottom:12px;">' +
                '<strong style="font-size:13px; color:#1b4f72;">🗓️ Règles de présence / absences récurrentes :</strong>' +
                '<div style="margin-top:8px;">' +
                    '<label style="display:block; font-size:12.5px; margin-bottom:6px; cursor:pointer;">' +
                        '<input type="checkbox" id="edElAbsAprem" ' + (abs.apresMidis ? 'checked' : '') + '> 🌙 Absent(e) <strong>tous les après-midis</strong>' +
                    '</label>' +
                    '<div style="font-size:12.5px; margin-bottom:6px;">🚫 Absent(e) <strong>chaque semaine</strong> le : ' +
                        JOURS_SEMAINE_PROF.map(j => '<label style="margin-left:8px; cursor:pointer;"><input type="checkbox" class="edElAbsJourFixe" value="' + j + '" ' + (abs.joursFixes.includes(j) ? 'checked' : '') + '> ' + j + '</label>').join('') +
                    '</div>' +
                    '<div style="font-size:12px; margin-top:8px; padding-top:6px; border-top:1px dashed #aed6f1;">' +
                        '<strong>🔁 Absent(e) 1 semaine sur 2</strong> (indiquez une date où l\'élève est absent) :' +
                        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:4px;">' +
                            '<label>1 Lundi / 2 : <input type="date" id="edElAbs1Sur2_Lundi" value="' + escHTML(regleLun2.dateRefISO || '') + '" style="width:130px;"></label>' +
                            '<label>1 Mardi / 2 : <input type="date" id="edElAbs1Sur2_Mardi" value="' + escHTML(regleMar2.dateRefISO || '') + '" style="width:130px;"></label>' +
                            '<label>1 Jeudi / 2 : <input type="date" id="edElAbs1Sur2_Jeudi" value="' + escHTML(regleJeu2.dateRefISO || '') + '" style="width:130px;"></label>' +
                            '<label>1 Vendredi / 2 : <input type="date" id="edElAbs1Sur2_Vendredi" value="' + escHTML(regleVen2.dateRefISO || '') + '" style="width:130px;"></label>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">' +
                '<button type="button" class="btn-valid" style="flex:1;" onclick="validerModalConfigEleveComplet(\'' + e.id + '\')">💾 Enregistrer la fiche élève</button>' +
                '<button type="button" class="btn-remove" onclick="supprimerEleveParId(\'' + e.id + '\')">🗑️ Supprimer</button>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalConfigEleveComplet\')">Fermer</button>' +
            '</div>' +
        '</div>';
    modal.style.display = 'flex';
}

function ouvrirModalEditionEleve() { ouvrirModalGestionEleveComplet(idEleveCourant); }

function validerModalConfigEleveComplet(idEl) {
    let e = eleves[idEl]; if (!e) return;
    assurerStructureEleve(e);
    let nom = (document.getElementById('edElNom')?.value || "").trim();
    if (!nom) { showToast("Le prénom ne peut pas être vide.", "error"); return; }
    e.nom = nom;
    e.niveau = document.getElementById('edElClasse')?.value || e.niveau;
    let rad = document.querySelector('input[name="edElParcours"]:checked');
    e.parcoursNiveau = rad ? parseInt(rad.value) : 2;
    e.fichierJaune = (e.parcoursNiveau === 1);
    e.parcours = (e.parcoursNiveau === 3 ? 'orange' : 'jaune');

    e.absences.apresMidis = Boolean(document.getElementById('edElAbsAprem')?.checked);
    e.absences.joursFixes = Array.from(document.querySelectorAll('.edElAbsJourFixe:checked')).map(c => c.value);
    e.absences.unJourSurDeux = [];
    JOURS_SEMAINE_PROF.forEach(j => {
        let valDate = document.getElementById('edElAbs1Sur2_' + j)?.value || "";
        if (valDate) e.absences.unJourSurDeux.push({ jour: j, dateRefISO: valDate });
    });

    sauvegarderEleves();
    fermerModal('modalConfigEleveComplet');
    majListeEleves();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    if (typeof rafraichirFicheImpression === 'function') rafraichirFicheImpression();
    rafraichirDashboard();
    showToast("✅ Profil de " + e.nom + " enregistré !", "success");
}

function supprimerEleveParId(idEl) {
    if (!idEl || !eleves[idEl]) return;
    if (confirm("Supprimer définitivement " + eleves[idEl].nom + " ?")) {
        delete eleves[idEl];
        if (idEleveCourant === idEl) idEleveCourant = null;
        sauvegarderEleves();
        fermerModal('modalConfigEleveComplet');
        majListeEleves();
        if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
        rafraichirDashboard();
        showToast("Élève supprimé.", "success");
    }
}
function supprimerEleve() { supprimerEleveParId(idEleveCourant); }

function toggleAbsencePonctuelleEleve(idEl, dateISO) {
    let e = eleves[idEl]; if (!e || !dateISO) return;
    assurerStructureEleve(e);
    let idx = e.absences.datesPonctuelles.indexOf(dateISO);
    if (idx > -1) {
        e.absences.datesPonctuelles.splice(idx, 1);
        showToast("✅ " + e.nom + " marqué(e) présent(e) le " + formaterDateISOEnFR(dateISO) + ".", "success");
    } else {
        e.absences.datesPonctuelles.push(dateISO);
        showToast("🚫 " + e.nom + " marqué(e) absent(e) le " + formaterDateISOEnFR(dateISO) + ".", "success");
    }
    sauvegarderEleves();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    if (typeof rafraichirFicheImpression === 'function') rafraichirFicheImpression();
    rafraichirDashboard();
}

// ==========================================
// ESPACE DE NOTES PAR ÉLÈVE (« À RETRAVAILLER AVEC… »)
// ==========================================
function ajouterNoteEleve(idEl, matiere, texte) {
    let e = eleves[idEl]; if (!e) { showToast("Sélectionnez un élève.", "error"); return; }
    assurerStructureEleve(e);
    let txt = (texte || "").trim();
    if (!txt) { showToast("Écrivez ce qu'il faut retravailler avec " + e.nom + ".", "error"); return; }
    e.notesATravailler.unshift({
        id: 'note_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        dateFR: new Date().toLocaleDateString('fr-FR'),
        matiere: (matiere || "Général").trim(),
        texte: txt,
        resolu: false
    });
    sauvegarderEleves();
    rafraichirDashboard();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
    showToast("📝 Note enregistrée pour " + e.nom + " !", "success");
}

function toggleNoteEleveResolue(idEl, idNote) {
    let e = eleves[idEl]; if (!e) return;
    assurerStructureEleve(e);
    let n = e.notesATravailler.find(x => x.id === idNote);
    if (n) { n.resolu = !n.resolu; sauvegarderEleves(); rafraichirDashboard(); }
}

function supprimerNoteEleve(idEl, idNote) {
    let e = eleves[idEl]; if (!e) return;
    assurerStructureEleve(e);
    e.notesATravailler = e.notesATravailler.filter(x => x.id !== idNote);
    sauvegarderEleves();
    rafraichirDashboard();
}

function genererBlocNotesElevesHtml() {
    let listeEl = getElevesTries(false);
    let optsEl = '<option value="">-- Choisir un élève --</option>' +
        listeEl.map(e => '<option value="' + e.id + '">[' + escHTML(e.niveau) + '] ' + escHTML(e.nom) + ' (' + getLabelParcoursNiveau(getNiveauParcoursEleve(e)) + ')</option>').join('');

    let toutesNotesActives = [];
    listeEl.forEach(e => {
        assurerStructureEleve(e);
        (e.notesATravailler || []).forEach(n => {
            if (!n.resolu) toutesNotesActives.push({ eleve: e, note: n });
        });
    });

    let listeNotesHtml = toutesNotesActives.length === 0
        ? '<p style="color:#7f8c8d; font-size:12.5px; margin:6px 0;">Aucune note en cours. Sélectionnez un élève ci-dessus pour noter un point à retravailler.</p>'
        : '<div style="display:flex; flex-direction:column; gap:6px; max-height:260px; overflow-y:auto; margin-top:8px;">' +
            toutesNotesActives.map(it =>
                '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:#fff; border:1px solid #f5b041; border-left:4px solid #e67e22; padding:6px 10px; border-radius:6px; font-size:12.5px;">' +
                    '<div style="flex:1;">' +
                        '<strong style="color:#1b4f72;">[' + escHTML(it.eleve.niveau) + '] ' + escHTML(it.eleve.nom) + '</strong> ' +
                        '<span style="background:#fef9e7; color:#7d6608; padding:1px 6px; border-radius:4px; font-size:11px; font-weight:bold;">' + escHTML(it.note.matiere) + '</span> ' +
                        '<small style="color:#7f8c8d;">(' + escHTML(it.note.dateFR) + ')</small><br>' +
                        '<span>' + escHTML(it.note.texte) + '</span>' +
                    '</div>' +
                    '<div style="display:flex; gap:4px;">' +
                        '<button type="button" class="btn-valid" style="padding:3px 7px; font-size:11px;" title="Marquer comme retravaillé / acquis" onclick="toggleNoteEleveResolue(\'' + it.eleve.id + '\', \'' + it.note.id + '\')">✅</button>' +
                        '<button type="button" class="btn-remove" style="padding:3px 7px; font-size:11px;" title="Supprimer cette note" onclick="supprimerNoteEleve(\'' + it.eleve.id + '\', \'' + it.note.id + '\')">🗑️</button>' +
                    '</div>' +
                '</div>'
            ).join('') +
        '</div>';

    return '<div class="card-panel" style="border-left:5px solid #e67e22; background:#fffdf7;">' +
        '<h3 style="color:#d35400; margin-top:0; margin-bottom:8px;">📝 Espace de notes — À retravailler avec un élève</h3>' +
        '<div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
            '<select id="selectEleveNoteRapide" style="padding:6px; font-weight:bold; min-width:170px;">' + optsEl + '</select>' +
            '<select id="selectMatNoteRapide" style="padding:6px;">' +
                '<option value="Français">📘 Français</option>' +
                '<option value="Maths">📕 Maths</option>' +
                '<option value="Lecture">📖 Lecture</option>' +
                '<option value="Autonomie">🧩 Autonomie</option>' +
                '<option value="Général">⭐ Général</option>' +
            '</select>' +
            '<input type="text" id="inputTexteNoteRapide" placeholder="Ex: Revoir les fractions d\'une quantité, confusion b/d..." style="flex:1; min-width:220px; padding:6px;" onkeydown="if(event.key===\'Enter\'){event.preventDefault(); ajouterNoteEleve(document.getElementById(\'selectEleveNoteRapide\').value, document.getElementById(\'selectMatNoteRapide\').value, this.value);}">' +
            '<button type="button" class="btn-valid" style="padding:6px 12px;" onclick="ajouterNoteEleve(document.getElementById(\'selectEleveNoteRapide\').value, document.getElementById(\'selectMatNoteRapide\').value, document.getElementById(\'inputTexteNoteRapide\').value)">➕ Noter</button>' +
        '</div>' +
        listeNotesHtml +
    '</div>';
}

// ==========================================
// ARCHIVAGE DE FIN D'ANNÉE & PASSAGE DE NIVEAU SÉLECTIF (REDOUBLEMENTS & DÉPARTS EN 6E)
// ==========================================
function niveauSuivantDe(niv) {
    const map = { "CP": "CE1", "CE1": "CE2", "CE2": "CM1", "CM1": "CM2", "CM2": "SORTIE_6E" };
    return map[(niv || "CP").toUpperCase()] || "SORTIE_6E";
}

function ouvrirModalFinAnneePassage() {
    let modal = document.getElementById('modalFinAnneePassage');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalFinAnneePassage';
        modal.className = 'modal-overlay no-print';
        document.body.appendChild(modal);
    }

    let listeEl = getElevesTries(false);
    let anneeAct = configQuotidien.anneeScolaire || "2026-2027";
    let anneeSuivSuggestion = "2027-2028";
    let mAn = anneeAct.match(/(\d{4})-(\d{4})/);
    if (mAn) anneeSuivSuggestion = (parseInt(mAn[1]) + 1) + "-" + (parseInt(mAn[2]) + 1);

    let lignesHtml = listeEl.map(e => {
        assurerStructureEleve(e);
        let suiv = niveauSuivantDe(e.niveau);
        let parc = getNiveauParcoursEleve(e);
        return '<tr data-eleve-id="' + e.id + '">' +
            '<td><strong>' + escHTML(e.nom) + '</strong> <small style="color:#666;">(Actuel : ' + escHTML(e.niveau) + ')</small></td>' +
            '<td>' +
                '<select class="sel-action-passage" style="width:100%; padding:5px; font-weight:bold;">' +
                    (suiv !== "SORTIE_6E" ? '<option value="PASSER_' + suiv + '" selected>🎓 Passe en ' + suiv + '</option>' : '') +
                    '<option value="MAINTENIR_' + escHTML(e.niveau) + '">🔄 Maintien / Redoublement en ' + escHTML(e.niveau) + '</option>' +
                    '<option value="ARCHIVER_6E" ' + (suiv === "SORTIE_6E" ? 'selected' : '') + '>📦 Archiver (Départ en 6e / Changement d\'école)</option>' +
                    '<option value="SUPPRIMER">🗑️ Supprimer définitivement</option>' +
                '</select>' +
            '</td>' +
            '<td>' +
                '<select class="sel-parcours-passage" style="width:100%; padding:5px;">' +
                    '<option value="1" ' + (parc === 1 ? 'selected' : '') + '>📒 Niveau 1</option>' +
                    '<option value="2" ' + (parc === 2 ? 'selected' : '') + '>🟡 Niveau 2</option>' +
                    '<option value="3" ' + (parc === 3 ? 'selected' : '') + '>🟠 Niveau 3</option>' +
                '</select>' +
            '</td>' +
        '</tr>';
    }).join('');

    let archivesHtml = archivesAnnees.length > 0
        ? '<div style="margin-top:12px; padding-top:10px; border-top:1px dashed #ccc; font-size:12px;">' +
            '<strong>📚 Années déjà archivées (' + archivesAnnees.length + ') :</strong> ' +
            archivesAnnees.map((a, idx) => '<span class="comp-tag-pill" style="background:#f8fafc;">📦 ' + escHTML(a.annee) + ' (' + a.nbEleves + ' élèves) <button type="button" class="filter-btn" style="padding:1px 5px; font-size:10.5px;" onclick="telechargerArchiveAnnee(' + idx + ')">💾 JSON</button></span>').join(' ') +
          '</div>'
        : '';

    modal.innerHTML =
        '<div class="modal-card" style="max-width:720px; max-height:90vh; overflow-y:auto;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">🎓 Clôture d\'année scolaire & Passage de niveau</h3>' +
            '<p style="font-size:12.5px; color:#555; line-height:1.4;">Choisissez individuellement le devenir de chaque élève (passage au niveau supérieur, <strong>redoublement</strong>, <strong>archivage</strong> ou <strong>suppression</strong> des CM2 partant en 6e). Votre <strong>base d\'exercices, leçons et ordre des leçons</strong> sera 100 % conservée !</p>' +
            '<div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap; background:#f8fbff; padding:10px; border-radius:8px; margin-bottom:12px; border:1px solid #aed6f1;">' +
                '<label style="font-size:13px; font-weight:bold;">Année à archiver : <strong>' + escHTML(anneeAct) + '</strong></label>' +
                '<label style="font-size:13px; font-weight:bold;">Nouvelle année scolaire : <input type="text" id="inputNouvelleAnneeScolaire" value="' + escHTML(anneeSuivSuggestion) + '" style="width:110px; font-weight:bold;"></label>' +
                '<label style="font-size:12.5px; cursor:pointer;"><input type="checkbox" id="cbViderPlansPourNouvelleAnnee" checked> Remettre les plans quotidiens & mémoire « déjà faits » à zéro pour la rentrée</label>' +
            '</div>' +
            '<table class="table-classique"><thead><tr><th>Élève</th><th>Décision de fin d\'année</th><th>Parcours rentrée</th></tr></thead><tbody>' +
                (lignesHtml || '<tr><td colspan="3" style="text-align:center;">Aucun élève actif.</td></tr>') +
            '</tbody></table>' +
            archivesHtml +
            '<div style="display:flex; justify-content:space-between; gap:8px; margin-top:14px; flex-wrap:wrap;">' +
                '<button type="button" class="btn-valid" style="flex:1; padding:10px;" onclick="executerPassageEtArchivageAnnee()">📦 Archiver ' + escHTML(anneeAct) + ' & Appliquer les passages</button>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalFinAnneePassage\')">Annuler</button>' +
            '</div>' +
        '</div>';
    modal.style.display = 'flex';
}

function executerPassageEtArchivageAnnee() {
    let anneeArch = configQuotidien.anneeScolaire || "2026-2027";
    let nouvAnnee = (document.getElementById('inputNouvelleAnneeScolaire')?.value || "2027-2028").trim();
    let viderPlans = Boolean(document.getElementById('cbViderPlansPourNouvelleAnnee')?.checked);

    if (!confirm("Confirmer l'archivage de l'année " + anneeArch + " et le passage des élèves vers " + nouvAnnee + " ?\n\nUne sauvegarde JSON complète sera également enregistrée dans vos archives.")) return;

    // 1. Archive complète de l'année écoulée
    archivesAnnees.unshift({
        annee: anneeArch,
        dateArchivageFR: new Date().toLocaleDateString('fr-FR'),
        nbEleves: getElevesTries(false).length,
        elevesSnapshot: JSON.parse(JSON.stringify(eleves)),
        plansSnapshot: JSON.parse(JSON.stringify(configQuotidien.plansQuotidiens || {})),
        ordreLeconsSnapshot: JSON.parse(JSON.stringify(configQuotidien.ordreLeconsParGroupe || {}))
    });
    if (archivesAnnees.length > 6) archivesAnnees.length = 6;
    setItemSafe(KEY_ARCHIVES_ANNEES, JSON.stringify(archivesAnnees));

    // 2. Traitement individuel des élèves (passage, redoublement, archivage 6e ou suppression)
    let nbPasses = 0, nbMaintenus = 0, nbArchives = 0, nbSupprimes = 0;
    document.querySelectorAll('#modalFinAnneePassage tbody tr[data-eleve-id]').forEach(tr => {
        let idEl = tr.getAttribute('data-eleve-id');
        let action = tr.querySelector('.sel-action-passage')?.value || "";
        let nouvParc = parseInt(tr.querySelector('.sel-parcours-passage')?.value) || 2;
        let e = eleves[idEl];
        if (!e) return;

        if (action.startsWith('PASSER_')) {
            e.niveau = action.replace('PASSER_', '');
            e.parcoursNiveau = nouvParc;
            e.fichierJaune = (nouvParc === 1);
            e.parcours = (nouvParc === 3 ? 'orange' : 'jaune');
            e.absences.datesPonctuelles = [];
            nbPasses++;
        } else if (action.startsWith('MAINTENIR_')) {
            e.parcoursNiveau = nouvParc;
            e.absences.datesPonctuelles = [];
            nbMaintenus++;
        } else if (action === 'ARCHIVER_6E') {
            e.archive = true;
            e.anneeSortie = anneeArch;
            nbArchives++;
        } else if (action === 'SUPPRIMER') {
            delete eleves[idEl];
            nbSupprimes++;
        }
    });

    // 3. Mise à jour de la nouvelle année scolaire (en gardant la base + l'ordre des leçons prêt à copier/ajuster)
    configQuotidien.anneeScolaire = nouvAnnee;
    if (viderPlans) {
        configQuotidien.plansQuotidiens = {};
        configQuotidien.exercicesDejaPlaces = {};
        configQuotidien.joursBloques = [];
        configQuotidien.historiqueTampons = [];
    }

    sauvegarderEleves();
    sauvegarderConfigQuotidien();
    fermerModal('modalFinAnneePassage');
    rafraichirToutApresImport();
    showToast("🎓 Année " + anneeArch + " archivée ! " + nbPasses + " passage(s), " + nbMaintenus + " maintien(s), " + nbArchives + " archivé(s), " + nbSupprimes + " supprimé(s).", "success");
}

function telechargerArchiveAnnee(idx) {
    let arch = archivesAnnees[idx];
    if (!arch) return;
    const blob = new Blob([JSON.stringify(arch, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = "Archive_Annee_" + (arch.annee || "classe") + ".json";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
// ==========================================
// 5. PLANS QUOTIDIENS PAR NIVEAU (5 TEMPS MODULABLES), GÉNÉRATEUR ANNUEL + RÉVISIONS ESPACÉES & IMPRESSION 4 FICHES / A4
// ==========================================

function getClePlanQuotidien(per, semIdx, groupeClasse, jour) {
    return (per || "P1") + "||" + (parseInt(semIdx) || 0) + "||" + (groupeClasse || "CM1-CM2") + "||" + (jour || "Lundi");
}

function assurerPlanQuotidienExiste(per, semIdx, groupeClasse, jour) {
    assurerStructureConfigQuotidien();
    let cle = getClePlanQuotidien(per, semIdx, groupeClasse, jour);
    let dateISO = getDateISODuCreneau(per, semIdx, jour);
    let infoBloque = estDateBloquee(dateISO);

    if (!configQuotidien.plansQuotidiens[cle]) {
        configQuotidien.plansQuotidiens[cle] = {
            rituelsTexte: (configQuotidien.rituelsFixesParGroupe[groupeClasse] && configQuotidien.rituelsFixesParGroupe[groupeClasse][jour]) || "",
            lecon1Ids: [],
            lecon2Ids: [],
            autonomie1Ids: [],
            autonomie2Ids: [],
            planIds: [],
            revisionId: null,
            revisionInfo: null,
            estBloque: Boolean(infoBloque),
            motifBloque: infoBloque ? infoBloque.motif : ""
        };
    } else {
        let p = configQuotidien.plansQuotidiens[cle];
        if (infoBloque) {
            p.estBloque = true;
            p.motifBloque = infoBloque.motif;
        } else if (!p.motifBloque) {
            p.estBloque = false;
        }
    }
    return configQuotidien.plansQuotidiens[cle];
}

function actCompatibleAvecGroupeClasse(act, groupeClasse) {
    if (!act) return false;
    let nivAct = (act.niveau || "").toUpperCase();
    if (!nivAct || nivAct === "TOUS") return true;
    if (groupeClasse === "CM1-CM2") return nivAct.includes("CM1") || nivAct.includes("CM2");
    return nivAct.includes(groupeClasse.toUpperCase());
}

function getQuotaPlanPourNiveau(groupeClasse, nivParcours) {
    assurerStructureConfigQuotidien();
    let q = configQuotidien.quotasParGroupe[groupeClasse] || { planNiv1: 2, planNiv2: 3, planNiv3: 4 };
    if (nivParcours === 1) return Math.max(1, parseInt(q.planNiv1) || 2);
    if (nivParcours === 3) return Math.max(1, parseInt(q.planNiv3) || 4);
    return Math.max(1, parseInt(q.planNiv2) || 3);
}

// Sélectionne 1 activité tampon en évitant de répéter les plus récentes
function choisirActiviteTamponTournante(groupeClasse, nivParcours, idsDejaUtilises) {
    let candidats = baseDonnees.filter(a => {
        if (!a || estLeconProf(a) || !a.estTampon) return false;
        if (!actCompatibleAvecGroupeClasse(a, groupeClasse)) return false;
        if (idsDejaUtilises.has(a.id)) return false;
        let res = resoudreExercicePourEleve(a, { niveau: groupeClasse, parcoursNiveau: nivParcours });
        return res && res.inclus;
    });
    if (candidats.length === 0) {
        candidats = baseDonnees.filter(a => a && !estLeconProf(a) && a.estTampon && actCompatibleAvecGroupeClasse(a, groupeClasse));
    }
    if (candidats.length === 0) return null;

    let hist = configQuotidien.historiqueTampons || [];
    candidats.sort((a, b) => {
        let idxA = hist.lastIndexOf(a.id);
        let idxB = hist.lastIndexOf(b.id);
        return idxA - idxB; // Les moins récemment utilisés passent en premier
    });

    let choisi = candidats[0];
    configQuotidien.historiqueTampons.push(choisi.id);
    if (configQuotidien.historiqueTampons.length > 40) configQuotidien.historiqueTampons.shift();
    return choisi;
}

// Calcule 1 révision espacée (entre 1 et 10 semaines, ou jusqu'à la fin de l'année) en alternant Maths et Français
function calculerRevisionJour(groupeClasse, perIdx, semIdx, jourIdx, indexGlobalSeance) {
    assurerStructureConfigQuotidien();
    let cfg = configQuotidien.revisionsCfg || { minSemaines: 1, maxSemaines: 10, jusquaFinAnnee: true, alternerMathsFrancais: true };
    let minS = Math.max(1, parseInt(cfg.minSemaines) || 1);
    let maxS = cfg.jusquaFinAnnee ? 52 : Math.max(minS, parseInt(cfg.maxSemaines) || 10);

    let ordreLecons = configQuotidien.ordreLeconsParGroupe[groupeClasse] || [];
    if (ordreLecons.length === 0) return null;

    let veutMaths = cfg.alternerMathsFrancais ? (indexGlobalSeance % 2 === 1) : null;

    // On cherche une leçon déjà placée à une séance antérieure correspondant à un écart entre minS et maxS semaines (~4 séances/semaine)
    let candidates = [];
    for (let i = 0; i < ordreLecons.length; i++) {
        let lec = ordreLecons[i];
        if (!lec || lec.posSeance === undefined || lec.posSeance >= indexGlobalSeance) continue;
        let ecartSeances = indexGlobalSeance - lec.posSeance;
        let ecartSemaines = Math.max(1, Math.round(ecartSeances / 4));
        if (ecartSemaines < minS || ecartSemaines > maxS) continue;

        let estMath = (lec.matiere || "").toLowerCase().includes("math");
        if (veutMaths !== null && estMath !== veutMaths) continue;

        let exosAssocies = baseDonnees.filter(a => {
            if (!a || estLeconProf(a)) return false;
            if (!actCompatibleAvecGroupeClasse(a, groupeClasse)) return false;
            let codeL = (lec.leconCode || "").trim().toLowerCase();
            let seqL = (lec.sequence || "").trim().toLowerCase();
            let matchCode = codeL && ((a.lecon || "").trim().toLowerCase() === codeL || (a.ressource || "").toLowerCase().includes(codeL));
            let matchSeq = seqL && activiteAppartientASequence(a, lec.sequence);
            return matchCode || matchSeq;
        });

        if (exosAssocies.length > 0) {
            let exoRev = exosAssocies.find(x => x.pourRevision) || exosAssocies[exosAssocies.length - 1];
            candidates.push({ act: exoRev, ecartSemaines, titreLecon: lec.titre || lec.sequence || "" });
        }
    }

    if (candidates.length === 0) return null;
    // Espacement progressif : on pioche selon la progression de la séance
    let pick = candidates[indexGlobalSeance % candidates.length];
    return {
        idAct: pick.act.id,
        ecartSemaines: pick.ecartSemaines,
        label: "Révision (vu il y a " + pick.ecartSemaines + " sem.) : " + pick.act.ressource
    };
}

// Générateur annuel automatique à partir de l'ordre des leçons + révisions + quotas + tampons + jours fixes/bloqués
function regenererPlansQuotidiensDepuisOrdreLecons(groupeClasse, conserverDejaFaits = true) {
    assurerStructureConfigQuotidien();
    assurerStructureProgPeriodes();

    let ordreLecons = [...(configQuotidien.ordreLeconsParGroupe[groupeClasse] || [])];
    if (ordreLecons.length === 0) return;

    let idsDejaPlaces = conserverDejaFaits
        ? new Set(Object.keys(configQuotidien.exercicesDejaPlaces || {}).filter(k => k.startsWith(groupeClasse + "||")).map(k => k.split("||")[1]))
        : new Set();

    let quotas = configQuotidien.quotasParGroupe[groupeClasse] || { autonomie1: 2, autonomie2: 1, planNiv2: 3, inclureRevision: true };
    let joursFixes = configQuotidien.joursFixesMatieres[groupeClasse] || {};
    let idxLeconCourante = 0;
    let indexGlobalSeance = 0;

    PERIODES_LISTE.forEach((per, pIdx) => {
        let pObj = progPeriodesData.periodes[per];
        if (!pObj || !Array.isArray(pObj.semaines)) return;

        pObj.semaines.forEach((sem, sIdx) => {
            JOURS_SEMAINE_PROF.forEach((jour, jIdx) => {
                let dateISO = getDateISODuCreneau(per, sIdx, jour);
                let bloque = estDateBloquee(dateISO);
                let planJour = assurerPlanQuotidienExiste(per, sIdx, groupeClasse, jour);

                if (bloque) {
                    planJour.estBloque = true;
                    planJour.motifBloque = bloque.motif;
                    planJour.lecon1Ids = [];
                    planJour.lecon2Ids = [];
                    planJour.autonomie1Ids = [];
                    planJour.autonomie2Ids = [];
                    planJour.planIds = [];
                    planJour.revisionId = null;
                    planJour.revisionInfo = null;
                    return;
                }

                planJour.estBloque = false;
                planJour.motifBloque = "";

                if (idxLeconCourante >= ordreLecons.length) return;

                // Respect des jours fixes (ex: si une leçon est marquée "Mardi" et qu'on n'est pas mardi, on vérifie si elle doit attendre)
                let leconEnVue = ordreLecons[idxLeconCourante];
                if (leconEnVue && leconEnVue.jourFixe && leconEnVue.jourFixe !== jour) {
                    // Si une autre leçon sans jour fixe est disponible, on peut la placer ou attendre le bon jour
                    let autreIdx = ordreLecons.findIndex((item, k) => k > idxLeconCourante && (!item.jourFixe || item.jourFixe === jour));
                    if (autreIdx > -1) {
                        let tmp = ordreLecons[idxLeconCourante];
                        ordreLecons[idxLeconCourante] = ordreLecons[autreIdx];
                        ordreLecons[autreIdx] = tmp;
                        leconEnVue = ordreLecons[idxLeconCourante];
                    }
                }

                leconEnVue.posSeance = indexGlobalSeance;
                indexGlobalSeance++;
                idxLeconCourante++;

                // Recherche des ressources de la base liées à cette leçon (en respectant ordreExo)
                let liees = baseDonnees.filter(a => {
                    if (!a || !actCompatibleAvecGroupeClasse(a, groupeClasse)) return false;
                    let codeL = (leconEnVue.leconCode || "").trim().toLowerCase();
                    let seqL = (leconEnVue.sequence || "").trim().toLowerCase();
                    let titreL = (leconEnVue.titre || "").trim().toLowerCase();
                    let matchCode = codeL && ((a.lecon || "").trim().toLowerCase() === codeL || (a.ressource || "").toLowerCase().includes(codeL));
                    let matchSeq = seqL && activiteAppartientASequence(a, leconEnVue.sequence);
                    let matchTitre = titreL && (a.ressource || "").toLowerCase().includes(titreL);
                    return matchCode || matchSeq || matchTitre;
                }).sort((a, b) => (parseInt(a.ordreExo) || 999) - (parseInt(b.ordreExo) || 999));

                let leconsAct = liees.filter(a => estLeconProf(a) && !idsDejaPlaces.has(a.id));
                let exosNonPlaces = liees.filter(a => !estLeconProf(a) && !a.estTampon && !idsDejaPlaces.has(a.id));

                // Séparation auto-correctifs (autonomie) vs cahier/fichier (plan de travail)
                let autoCandidats = exosNonPlaces.filter(a => {
                    let t = (a.typeRes || "").toLowerCase();
                    return t.includes("jeu") || t.includes("atelier") || t.includes("anton") || t.includes("scratch") || a.estEvaluation;
                });
                let planCandidats = exosNonPlaces.filter(a => !autoCandidats.includes(a));
                if (planCandidats.length === 0) planCandidats = exosNonPlaces.filter(a => !planJour.autonomie1Ids.includes(a.id));

                let nbAutoCible = parseInt(quotas.autonomie1) || 2;
                let nbPlanCible = parseInt(quotas.planNiv3) || parseInt(quotas.planNiv2) || 3;

                let selLecons = leconsAct.slice(0, 1).map(x => x.id);
                let selAuto = autoCandidats.slice(0, nbAutoCible).map(x => x.id);
                let selPlan = planCandidats.slice(0, nbPlanCible).map(x => x.id);

                // Comblement automatique par activité tampon tournante si le quota demandé n'est pas atteint
                while (selPlan.length < nbPlanCible) {
                    let tampon = choisirActiviteTamponTournante(groupeClasse, 3, new Set([...selAuto, ...selPlan, ...idsDejaPlaces]));
                    if (!tampon) break;
                    selPlan.push(tampon.id);
                }

                planJour.lecon1Ids = selLecons;
                planJour.autonomie1Ids = selAuto;
                planJour.planIds = selPlan;

                // Révision espacée (1 par jour, alternance Maths / Français)
                if (quotas.inclureRevision !== false) {
                    let rev = calculerRevisionJour(groupeClasse, pIdx, sIdx, jIdx, indexGlobalSeance);
                    if (rev) {
                        planJour.revisionId = rev.idAct;
                        planJour.revisionInfo = rev;
                    }
                }

                // Mémorisation anti-reproposition des exercices placés
                [...selLecons, ...selAuto, ...selPlan].forEach(idA => {
                    let actObj = baseDonnees.find(b => b.id === idA);
                    if (actObj && !actObj.recurrence && !actObj.estTampon) {
                        idsDejaPlaces.add(idA);
                        configQuotidien.exercicesDejaPlaces[groupeClasse + "||" + idA] = {
                            dateFR: dateISO ? formaterDateISOEnFR(dateISO) : (per + " S" + (sIdx + 1) + " " + jour)
                        };
                    }
                });
            });
        });
    });

    sauvegarderConfigQuotidien();
}

// ==========================================
// INTERFACE DES PLANS QUOTIDIENS PAR NIVEAU (5 TEMPS RÉORDONNABLES + GÉNÉRATEUR + COPIER-COLLER LEÇONS)
// ==========================================
function deplacerBlocTrameQuotidien(groupe, jour, idxBloc, dir) {
    assurerStructureConfigQuotidien();
    let trame = configQuotidien.tramesParGroupe[groupe][jour];
    let nouvIdx = idxBloc + dir;
    if (nouvIdx < 0 || nouvIdx >= trame.length) return;
    let tmp = trame[idxBloc];
    trame[idxBloc] = trame[nouvIdx];
    trame[nouvIdx] = tmp;
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function ajouterBlocTrameQuotidien(groupe, jour, codeBloc) {
    if (!codeBloc || !BLOCS_TEMPS_CATALOGUE[codeBloc]) return;
    assurerStructureConfigQuotidien();
    configQuotidien.tramesParGroupe[groupe][jour].push(codeBloc);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function retirerBlocTrameQuotidien(groupe, jour, idxBloc) {
    assurerStructureConfigQuotidien();
    let trame = configQuotidien.tramesParGroupe[groupe][jour];
    if (trame.length <= 1) { showToast("Gardez au moins un bloc sur la journée.", "error"); return; }
    trame.splice(idxBloc, 1);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function ajouterActiviteAuBlocQuotidien(per, semIdx, groupe, jour, champListe, idAct) {
    if (!idAct) return;
    let pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    if (!Array.isArray(pj[champListe])) pj[champListe] = [];
    if (!pj[champListe].includes(idAct)) pj[champListe].push(idAct);
    let actObj = baseDonnees.find(b => b.id === idAct);
    if (actObj && !actObj.recurrence && !actObj.estTampon) {
        configQuotidien.exercicesDejaPlaces[groupe + "||" + idAct] = {
            dateFR: getDateISODuCreneau(per, semIdx, jour) ? formaterDateISOEnFR(getDateISODuCreneau(per, semIdx, jour)) : (per + " S" + (semIdx + 1))
        };
    }
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function retirerActiviteDuBlocQuotidien(per, semIdx, groupe, jour, champListe, idAct) {
    let pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    if (Array.isArray(pj[champListe])) {
        pj[champListe] = pj[champListe].filter(x => x !== idAct);
    }
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function ajouterLeconOrdreGroupe(groupe, titre, matiere, sequence, leconCode, jourFixe) {
    let t = (titre || "").trim();
    if (!t) { showToast("Indiquez le titre ou le code de la leçon.", "error"); return; }
    assurerStructureConfigQuotidien();
    configQuotidien.ordreLeconsParGroupe[groupe].push({
        id: 'lec_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        titre: t,
        matiere: (matiere || "").trim(),
        sequence: (sequence || "").trim(),
        leconCode: (leconCode || "").trim(),
        jourFixe: (jourFixe || "").trim()
    });
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function deplacerLeconOrdreGroupe(groupe, idx, dir) {
    assurerStructureConfigQuotidien();
    let arr = configQuotidien.ordreLeconsParGroupe[groupe];
    let nIdx = idx + dir;
    if (nIdx < 0 || nIdx >= arr.length) return;
    let tmp = arr[idx]; arr[idx] = arr[nIdx]; arr[nIdx] = tmp;
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function supprimerLeconOrdreGroupe(groupe, idx) {
    assurerStructureConfigQuotidien();
    configQuotidien.ordreLeconsParGroupe[groupe].splice(idx, 1);
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
}

function exporterOrdreLeconsTexte(groupe) {
    assurerStructureConfigQuotidien();
    let arr = configQuotidien.ordreLeconsParGroupe[groupe] || [];
    let lignes = arr.map(l => [l.titre || "", l.matiere || "", l.sequence || "", l.leconCode || "", l.jourFixe || ""].join(" | "));
    let ta = document.getElementById('taCopierCollerOrdreLecons');
    if (ta) {
        ta.value = lignes.join("\n");
        ta.select();
        navigator.clipboard?.writeText(ta.value).catch(() => {});
    }
    showToast("📋 Ordre des leçons (" + groupe + ") copié ! Vous pouvez le coller dans une autre année.", "success");
}

function importerOrdreLeconsTexte(groupe, texteBrut) {
    let txt = (texteBrut || "").trim();
    if (!txt) { showToast("Collez d'abord la liste des leçons.", "error"); return; }
    assurerStructureConfigQuotidien();
    let nouvArr = [];
    txt.split(/\r?\n/).forEach(ligne => {
        let s = ligne.trim();
        if (!s) return;
        let parts = s.split("|").map(p => p.trim());
        nouvArr.push({
            id: 'lec_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            titre: parts[0] || s,
            matiere: parts[1] || "",
            sequence: parts[2] || "",
            leconCode: parts[3] || "",
            jourFixe: parts[4] || ""
        });
    });
    configQuotidien.ordreLeconsParGroupe[groupe] = nouvArr;
    sauvegarderConfigQuotidien();
    afficherInterfacePlansQuotidiens();
    showToast("✅ " + nouvArr.length + " leçon(s) importée(s) pour " + groupe + " !", "success");
}

function afficherInterfacePlansQuotidiens() {
    let zone = document.getElementById('zonePlansQuotidiensParNiveau');
    if (!zone) return;
    assurerStructureConfigQuotidien();
    assurerStructureProgPeriodes();

    let groupe = configQuotidien.groupeActif || 'CM1-CM2';
    let jour = configQuotidien.jourActif || 'Lundi';
    let per = progPeriodesData.periodeActiveDash || 'P1';
    let semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;

    let trameJour = configQuotidien.tramesParGroupe[groupe][jour] || creerTrameJourDefaut(groupe, jour);
    let pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    let quotas = configQuotidien.quotasParGroupe[groupe];
    let revCfg = configQuotidien.revisionsCfg;
    let ordreLecons = configQuotidien.ordreLeconsParGroupe[groupe] || [];

    // Sélecteurs Groupe & Jour
    let btnsGroupes = GROUPES_CLASSE_QUOTIDIEN.map(g =>
        '<button type="button" class="filter-btn ' + (g === groupe ? 'active' : '') + '" style="font-size:13.5px; padding:6px 14px;" onclick="configQuotidien.groupeActif=\'' + g + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">🎓 ' + g + '</button>'
    ).join('');

    let btnsJours = JOURS_SEMAINE_PROF.map(j =>
        '<button type="button" class="filter-btn ' + (j === jour ? 'active' : '') + '" style="font-size:13px; padding:6px 12px;" onclick="configQuotidien.jourActif=\'' + j + '\'; sauvegarderConfigQuotidien(); afficherInterfacePlansQuotidiens();">' + j + '</button>'
    ).join('');

    // Options d'activités compatibles pour ajout manuel dans les blocs
    let actsCompatibles = baseDonnees.filter(a => a && actCompatibleAvecGroupeClasse(a, groupe));
    let optsLecons = '<option value="">+ Choisir une leçon...</option>' + actsCompatibles.filter(a => estLeconProf(a)).map(a => '<option value="' + a.id + '">👩‍🏫 ' + escHTML(a.ressource) + ' (' + escHTML(a.sequence) + ')</option>').join('');
    let optsAuto = '<option value="">+ Atelier / Jeu / Anton...</option>' + actsCompatibles.filter(a => !estLeconProf(a) && !a.estTampon).map(a => '<option value="' + a.id + '">🧩 ' + escHTML(a.ressource) + ' [' + escHTML(a.typeRes || '') + ']</option>').join('');
    let optsPlan = '<option value="">+ Exercice cahier / fichier...</option>' + actsCompatibles.filter(a => !estLeconProf(a)).map(a => '<option value="' + a.id + '">✏️ ' + escHTML(a.ressource) + ' (' + escHTML(a.sequence) + ')</option>').join('');

    // Rendu des blocs de la journée dans l'ordre défini par l'enseignant
    let blocsHtml = trameJour.map((codeBloc, idxBloc) => {
        let cat = BLOCS_TEMPS_CATALOGUE[codeBloc] || { code: codeBloc, label: codeBloc, icone: '📌', bg: '#f8fafc', color: '#1e293b', horaire: '' };
        let btnsOrdre = '<div style="display:flex; gap:3px; align-items:center;">' +
            (idxBloc > 0 ? '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="deplacerBlocTrameQuotidien(\'' + groupe + '\', \'' + jour + '\', ' + idxBloc + ', -1)">▲</button>' : '') +
            (idxBloc < trameJour.length - 1 ? '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:11px;" onclick="deplacerBlocTrameQuotidien(\'' + groupe + '\', \'' + jour + '\', ' + idxBloc + ', 1)">▼</button>' : '') +
            '<button type="button" class="btn-remove" style="padding:2px 6px; font-size:11px;" title="Retirer ce bloc de la journée" onclick="retirerBlocTrameQuotidien(\'' + groupe + '\', \'' + jour + '\', ' + idxBloc + ')">✖</button>' +
        '</div>';

        if (codeBloc === 'recreation') {
            return '<div style="background:' + cat.bg + '; color:' + cat.color + '; border:1px dashed #f59e0b; border-radius:8px; padding:8px 12px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; font-weight:bold;">' +
                '<span>' + cat.icone + ' ' + cat.label + ' <small>(' + cat.horaire + ')</small></span>' +
                btnsOrdre +
            '</div>';
        }

        let contenuInterieur = '';
        if (codeBloc === 'rituels') {
            contenuInterieur = '<textarea rows="3" placeholder="Dictée, phrase du jour, réparation dictée..." style="width:100%; font-size:12.5px; padding:6px;" onchange="let p=assurerPlanQuotidienExiste(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + jour + '\'); p.rituelsTexte=this.value; sauvegarderConfigQuotidien();">' + escHTML(pj.rituelsTexte || '') + '</textarea>';
        } else {
            let champCle = (codeBloc === 'lecon1') ? 'lecon1Ids' : ((codeBloc === 'lecon2') ? 'lecon2Ids' : ((codeBloc === 'autonomie1') ? 'autonomie1Ids' : ((codeBloc === 'autonomie2') ? 'autonomie2Ids' : 'planIds')));
            let optsSel = (codeBloc.startsWith('lecon')) ? optsLecons : (codeBloc.startsWith('autonomie') ? optsAuto : optsPlan);
            let idsActuels = pj[champCle] || [];

            let pillsHtml = idsActuels.map(idA => {
                let a = baseDonnees.find(b => b.id === idA);
                if (!a) return '';
                let tagNiv = a.pourTousNiveaux ? ' [Tous]' : '';
                return '<span class="comp-tag-pill" style="background:#fff; border-color:#cbd5e1;">' +
                    escHTML(a.ressource) + tagNiv +
                    ' <span class="comp-tag-remove" onclick="retirerActiviteDuBlocQuotidien(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + jour + '\',\'' + champCle + '\',\'' + a.id + '\')">✖</span>' +
                '</span>';
            }).join(' ');

            if (codeBloc === 'plan' && pj.revisionInfo) {
                pillsHtml += ' <span class="seq-tag-pill" style="background:#fef9e7; border-color:#f39c12; color:#7d6608;">🔁 ' + escHTML(pj.revisionInfo.label) + '</span>';
            }

            contenuInterieur =
                '<div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:6px;">' + (pillsHtml || '<em style="color:#7f8c8d; font-size:12px;">Aucune activité dans ce bloc.</em>') + '</div>' +
                '<select style="width:100%; padding:5px; font-size:12px;" onchange="if(this.value){ ajouterActiviteAuBlocQuotidien(\'' + per + '\',' + semIdx + ',\'' + groupe + '\',\'' + jour + '\',\'' + champCle + '\', this.value); this.value=\'\'; }">' + optsSel + '</select>';
        }

        return '<div style="background:' + cat.bg + '; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:10px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">' +
                '<strong style="color:' + cat.color + '; font-size:13.5px;">' + cat.icone + ' ' + cat.label + ' <small style="opacity:0.75;">(' + cat.horaire + ')</small></strong>' +
                btnsOrdre +
            '</div>' +
            contenuInterieur +
        '</div>';
    }).join('');

    // Jours bloqués (sorties scolaires)
    let joursBloquesHtml = (configQuotidien.joursBloques || []).map(jb =>
        '<span class="comp-tag-pill" style="background:#fdedec; border-color:#e74c3c; color:#922b21;">🚫 ' + escHTML(formaterDateISOEnFR(jb.dateISO)) + ' — ' + escHTML(jb.motif) + ' <span class="comp-tag-remove" onclick="supprimerJourBloque(\'' + jb.dateISO + '\')">✖</span></span>'
    ).join(' ');

    // Ordre des leçons de l'année pour le groupe
    let listeOrdreLeconsHtml = ordreLecons.length === 0
        ? '<p style="color:#7f8c8d; font-size:12px;">Aucune leçon dans la liste ordonnée de ' + groupe + '.</p>'
        : '<div style="max-height:210px; overflow-y:auto;">' + ordreLecons.map((lec, i) =>
            '<div style="display:flex; justify-content:space-between; align-items:center; padding:4px 8px; border-bottom:1px solid #e2e8f0; background:#fff; font-size:12px;">' +
                '<span><strong>' + (i + 1) + '.</strong> ' + escHTML(lec.titre) + (lec.leconCode ? ' <small style="color:#1b4f72;">[' + escHTML(lec.leconCode) + ']</small>' : '') + (lec.jourFixe ? ' <span style="background:#fef9e7; padding:1px 5px; border-radius:4px;">📅 ' + escHTML(lec.jourFixe) + '</span>' : '') + '</span>' +
                '<div style="display:flex; gap:3px;">' +
                    (i > 0 ? '<button type="button" class="filter-btn" style="padding:1px 5px; font-size:10px;" onclick="deplacerLeconOrdreGroupe(\'' + groupe + '\',' + i + ',-1)">▲</button>' : '') +
                    (i < ordreLecons.length - 1 ? '<button type="button" class="filter-btn" style="padding:1px 5px; font-size:10px;" onclick="deplacerLeconOrdreGroupe(\'' + groupe + '\',' + i + ',1)">▼</button>' : '') +
                    '<button type="button" class="btn-remove" style="padding:1px 5px; font-size:10px;" onclick="supprimerLeconOrdreGroupe(\'' + groupe + '\',' + i + ')">✖</button>' +
                '</div>' +
            '</div>'
        ).join('') + '</div>';

    zone.innerHTML =
        '<div class="card-panel" style="border-top:4px solid #1b4f72; margin-top:16px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">' +
                '<h3 style="margin:0; color:#1b4f72;">🗓️ Plans Quotidiens par Niveau (5 temps modulables & Génération annuelle)</h3>' +
                '<div style="display:flex; gap:6px; flex-wrap:wrap;">' + btnsGroupes + '</div>' +
            '</div>' +

            '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:#f8fafc; padding:10px; border-radius:8px; margin-bottom:14px;">' +
                '<div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">' +
                    '<strong style="font-size:12.5px;">Jour (' + per + ' S' + (semIdx + 1) + ') :</strong>' +
                    btnsJours +
                '</div>' +
                '<div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">' +
                    '<label style="font-size:12px;">+ Bloc :' +
                        '<select id="selAjoutBlocTrame" style="margin-left:4px; padding:4px;">' +
                            Object.values(BLOCS_TEMPS_CATALOGUE).map(b => '<option value="' + b.code + '">' + b.icone + ' ' + b.label + '</option>').join('') +
                        '</select>' +
                    '</label>' +
                    '<button type="button" class="btn-action" style="padding:4px 9px; font-size:12px;" onclick="ajouterBlocTrameQuotidien(\'' + groupe + '\', \'' + jour + '\', document.getElementById(\'selAjoutBlocTrame\').value)">➕ Ajouter</button>' +
                '</div>' +
            '</div>' +

            (pj.estBloque
                ? '<div style="background:#fdedec; border:2px solid #e74c3c; color:#922b21; padding:12px; border-radius:8px; margin-bottom:12px; font-weight:bold;">🚫 Journée bloquée (' + escHTML(pj.motifBloque || 'Sortie scolaire') + ') — Les séances ont été recalculées en respectant vos jours fixes.</div>'
                : blocsHtml) +

            '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:14px; margin-top:16px; padding-top:14px; border-top:2px solid #e2e8f0;">' +
                '<div style="background:#f8fbff; border:1px solid #aed6f1; border-radius:8px; padding:10px;">' +
                    '<h4 style="margin-top:0; color:#1b4f72;">⚡ Générateur annuel & Révisions espacées (' + groupe + ')</h4>' +
                    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:12px; margin-bottom:8px;">' +
                        '<label>Auto 1 (nb ex.) : <input type="number" min="0" max="8" value="' + (quotas.autonomie1 ?? 2) + '" onchange="configQuotidien.quotasParGroupe[\'' + groupe + '\'].autonomie1=parseInt(this.value)||0; sauvegarderConfigQuotidien();" style="width:52px;"></label>' +
                        '<label>Plan Niv. 1 (nb) : <input type="number" min="1" max="10" value="' + (quotas.planNiv1 ?? 2) + '" onchange="configQuotidien.quotasParGroupe[\'' + groupe + '\'].planNiv1=parseInt(this.value)||1; sauvegarderConfigQuotidien();" style="width:52px;"></label>' +
                        '<label>Plan Niv. 2 (nb) : <input type="number" min="1" max="10" value="' + (quotas.planNiv2 ?? 3) + '" onchange="configQuotidien.quotasParGroupe[\'' + groupe + '\'].planNiv2=parseInt(this.value)||1; sauvegarderConfigQuotidien();" style="width:52px;"></label>' +
                        '<label>Plan Niv. 3 (+bonus) : <input type="number" min="1" max="12" value="' + (quotas.planNiv3 ?? 4) + '" onchange="configQuotidien.quotasParGroupe[\'' + groupe + '\'].planNiv3=parseInt(this.value)||1; sauvegarderConfigQuotidien();" style="width:52px;"></label>' +
                    '</div>' +
                    '<div style="font-size:12px; margin-bottom:8px;">' +
                        '🔁 <strong>Révisions (1/jour, alternance Maths/Français) :</strong> de ' +
                        '<input type="number" min="1" max="10" value="' + (revCfg.minSemaines ?? 1) + '" onchange="configQuotidien.revisionsCfg.minSemaines=parseInt(this.value)||1; sauvegarderConfigQuotidien();" style="width:45px;"> à ' +
                        '<input type="number" min="1" max="20" value="' + (revCfg.maxSemaines ?? 10) + '" onchange="configQuotidien.revisionsCfg.maxSemaines=parseInt(this.value)||10; sauvegarderConfigQuotidien();" style="width:48px;"> sem. ' +
                        '<label style="margin-left:6px; cursor:pointer;"><input type="checkbox" ' + (revCfg.jusquaFinAnnee ? 'checked' : '') + ' onchange="configQuotidien.revisionsCfg.jusquaFinAnnee=this.checked; sauvegarderConfigQuotidien();"> Jusqu\'à fin d\'année</label>' +
                    '</div>' +
                    '<button type="button" class="btn-valid" style="width:100%; padding:8px;" onclick="regenererPlansQuotidiensDepuisOrdreLecons(\'' + groupe + '\', true); afficherInterfacePlansQuotidiens(); showToast(\'✅ Plans générés sur l\\\'année pour ' + groupe + ' !\', \'success\');">🚀 Générer les plans annuels (' + groupe + ')</button>' +
                '</div>' +

                '<div style="background:#fffdf7; border:1px solid #f5b041; border-radius:8px; padding:10px;">' +
                    '<h4 style="margin-top:0; color:#7d6608;">📚 Ordre des leçons de l\'année & Copier-Coller</h4>' +
                    '<div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:6px;">' +
                        '<input type="text" id="inpNewLecTitre" placeholder="Leçon (ex: N7 Fractions)" style="flex:1; min-width:120px; font-size:12px;">' +
                        '<input type="text" id="inpNewLecCode" placeholder="Code (N7)" style="width:65px; font-size:12px;">' +
                        '<select id="selNewLecJourFixe" style="font-size:12px;"><option value="">Jour libre</option><option value="Mardi">Mardi (ex: Ortho)</option><option value="Lundi">Lundi</option><option value="Jeudi">Jeudi</option><option value="Vendredi">Vendredi</option></select>' +
                        '<button type="button" class="btn-action" style="padding:3px 8px; font-size:12px;" onclick="ajouterLeconOrdreGroupe(\'' + groupe + '\', document.getElementById(\'inpNewLecTitre\').value, \'\', \'\', document.getElementById(\'inpNewLecCode\').value, document.getElementById(\'selNewLecJourFixe\').value); document.getElementById(\'inpNewLecTitre\').value=\'\'; document.getElementById(\'inpNewLecCode\').value=\'\';">➕</button>' +
                    '</div>' +
                    listeOrdreLeconsHtml +
                    '<textarea id="taCopierCollerOrdreLecons" rows="2" placeholder="Coller ici la liste d\'une autre année (Titre | Matière | Séquence | Code | JourFixe)..." style="width:100%; font-size:11px; margin-top:6px;"></textarea>' +
                    '<div style="display:flex; gap:6px; margin-top:4px;">' +
                        '<button type="button" class="filter-btn" style="font-size:11px; padding:3px 8px;" onclick="exporterOrdreLeconsTexte(\'' + groupe + '\')">📋 Copier l\'ordre</button>' +
                        '<button type="button" class="filter-btn" style="font-size:11px; padding:3px 8px;" onclick="importerOrdreLeconsTexte(\'' + groupe + '\', document.getElementById(\'taCopierCollerOrdreLecons\').value)">📥 Coller (nouvelle année)</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +

            '<div style="margin-top:14px; padding-top:12px; border-top:1px dashed #cbd5e1; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
                '<div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">' +
                    '<strong style="font-size:12.5px; color:#c0392b;">🚫 Bloquer une journée (sortie scolaire...) :</strong>' +
                    '<input type="date" id="inpDateBlocageSortie" style="font-size:12px;">' +
                    '<input type="text" id="inpMotifBlocageSortie" placeholder="Ex: Sortie musée" style="width:140px; font-size:12px;">' +
                    '<button type="button" class="btn-remove" style="padding:4px 9px; font-size:12px;" onclick="ajouterJourBloque(document.getElementById(\'inpDateBlocageSortie\').value, document.getElementById(\'inpMotifBlocageSortie\').value, true)">Bloquer & Recalculer</button>' +
                '</div>' +
                '<div style="display:flex; gap:4px; flex-wrap:wrap;">' + (joursBloquesHtml || '<small style="color:#7f8c8d;">Aucune journée bloquée.</small>') + '</div>' +
            '</div>' +
        '</div>';
}

// ==========================================
// IMPRESSION QUOTIDIENNE : 4 FICHES PAR PAGE A4, ADAPTÉES AU NIVEAU 1 / 2 / 3 + ABSENTS MASQUÉS
// ==========================================
function genererHtmlFicheQuotidienneEleve(eleve, per, semIdx, jour) {
    assurerStructureEleve(eleve);
    let groupe = getGroupeClasseEleve(eleve);
    let dateISO = getDateISODuCreneau(per, semIdx, jour);
    let pj = assurerPlanQuotidienExiste(per, semIdx, groupe, jour);
    let trame = (configQuotidien.tramesParGroupe[groupe] && configQuotidien.tramesParGroupe[groupe][jour]) || creerTrameJourDefaut(groupe, jour);
    let nivParc = getNiveauParcoursEleve(eleve);
    let quotaMaxPlan = getQuotaPlanPourNiveau(groupe, nivParc);
    let quotaMaxAuto = (configQuotidien.quotasParGroupe[groupe] && configQuotidien.quotasParGroupe[groupe].autonomie1) || 2;

    let dateAffiche = dateISO ? (jour + " " + formaterDateISOEnFR(dateISO)) : (jour + " (" + per + " S" + (semIdx + 1) + ")");
    let estAbsMatin = estEleveAbsentCeJour(eleve, dateISO, jour, 'matin');
    let estAbsAprem = estEleveAbsentCeJour(eleve, dateISO, jour, 'aprem');

    let lignesHtml = '';
    if (pj.estBloque) {
        lignesHtml = '<tr><td colspan="3" style="padding:10px; text-align:center; font-style:italic; color:#92400e;">🚫 ' + escHTML(pj.motifBloque || 'Journée sans plan de travail') + '</td></tr>';
    } else {
        trame.forEach(codeBloc => {
            let cat = BLOCS_TEMPS_CATALOGUE[codeBloc] || { label: codeBloc, icone: '📌', bg: '#f1f5f9', color: '#1e293b' };
            if (codeBloc === 'recreation') {
                lignesHtml += '<tr style="background:' + cat.bg + '; color:' + cat.color + '; font-weight:bold;"><td style="width:22px; text-align:center;">☀️</td><td colspan="2">' + escHTML(cat.label) + '</td></tr>';
                return;
            }
            if (estAbsAprem && codeBloc === 'plan') return;

            lignesHtml += '<tr style="background:' + cat.bg + '; color:' + cat.color + '; font-weight:bold;"><td style="width:22px; text-align:center;">' + cat.icone + '</td><td colspan="2">' + escHTML(cat.label) + '</td></tr>';

            if (codeBloc === 'rituels') {
                let rits = (pj.rituelsTexte || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
                rits.forEach(rTxt => {
                    lignesHtml += '<tr><td style="text-align:center;">📓</td><td>' + escHTML(rTxt) + '</td><td style="width:22px; text-align:center;">☐</td></tr>';
                });
                return;
            }

            let champCle = (codeBloc === 'lecon1') ? 'lecon1Ids' : ((codeBloc === 'lecon2') ? 'lecon2Ids' : ((codeBloc === 'autonomie1') ? 'autonomie1Ids' : ((codeBloc === 'autonomie2') ? 'autonomie2Ids' : 'planIds')));
            let idsBruts = [...(pj[champCle] || [])];
            if (codeBloc === 'plan' && pj.revisionId && !idsBruts.includes(pj.revisionId)) {
                idsBruts.push(pj.revisionId);
            }

            let maxAutorise = (codeBloc === 'plan') ? quotaMaxPlan : (codeBloc.startsWith('autonomie') ? quotaMaxAuto : 99);
            let ajoutesBloc = 0;

            idsBruts.forEach(idA => {
                if (ajoutesBloc >= maxAutorise) return;
                let act = baseDonnees.find(b => b.id === idA);
                if (!act) return;
                let res = resoudreExercicePourEleve(act, eleve);
                // Règle : si l'exercice est de Niveau 3 (ou supérieur) sans équivalent plus bas, l'élève de Niveau 1 ou 2 ne l'a pas
                if (res && !res.inclus) return;

                let rep = getRepereAtelierHtml(act, eleve, 18);
                let badgeRef = (res && res.texteRef) ? ' <strong>(' + escHTML(res.texteRef) + ')</strong>' : '';
                let badgeRev = (codeBloc === 'plan' && idA === pj.revisionId && pj.revisionInfo) ? ' <small style="color:#b7950b;">[Révision ' + pj.revisionInfo.ecartSemaines + ' sem.]</small>' : '';
                lignesHtml += '<tr>' +
                    '<td style="text-align:center; background:' + rep.bg + ';">' + (rep.codeTexte ? escHTML(rep.codeTexte) : '☐') + '</td>' +
                    '<td>' + escHTML(act.ressource) + badgeRef + badgeRev + '</td>' +
                    '<td style="width:22px; text-align:center;">☐</td>' +
                '</tr>';
                ajoutesBloc++;
            });
        });
    }

    let badgeAbs = estAbsMatin ? ' <span style="background:#fdebd0; color:#9c640c; padding:1px 5px; border-radius:4px; font-size:8pt;">Absent matin</span>' : (estAbsAprem ? ' <span style="background:#fef9e7; color:#7d6608; padding:1px 5px; border-radius:4px; font-size:8pt;">Absent après-midi</span>' : '');

    return '<div class="fiche-quotidienne-quart" style="border:1.5px solid #1b4f72; border-radius:6px; padding:5px; display:flex; flex-direction:column; justify-content:space-between; overflow:hidden; background:#fff;">' +
        '<div>' +
            '<div style="background:#1b4f72; color:#fff; padding:4px 8px; border-radius:4px; font-weight:bold; font-size:9.5pt; display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">' +
                '<span>' + escHTML(eleve.nom.toUpperCase()) + ' (' + escHTML(eleve.niveau) + ' • ' + escHTML(getLabelParcoursNiveau(nivParc)) + ')' + badgeAbs + '</span>' +
                '<span style="font-size:8.5pt;">' + escHTML(dateAffiche) + '</span>' +
            '</div>' +
            '<table class="table-classique" style="margin:0; font-size:8pt;"><tbody>' + lignesHtml + '</tbody></table>' +
        '</div>' +
    '</div>';
}

function rafraichirFicheImpression() {
    chargerConfigImpressionUI();
    const zone = document.getElementById('zoneFichesImpression');
    if (!zone) return;
    assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();

    let per = progPeriodesData.periodeActiveDash || 'P1';
    let semIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    let jour = configQuotidien.jourActif || 'Lundi';
    let dateISO = getDateISODuCreneau(per, semIdx, jour);

    // Filtre des élèves présents ce jour-là
    let selVal = document.getElementById('selectEleveImpression')?.value || 'TOUS_ELEVES';
    let candidats = getElevesTries(false).filter(e => {
        if (selVal.startsWith('GROUPE_')) {
            let gCib = selVal.replace('GROUPE_', '');
            return getGroupeClasseEleve(e) === gCib;
        }
        if (selVal !== 'TOUS_ELEVES' && eleves[selVal]) {
            return e.id === selVal;
        }
        return true;
    }).filter(e => !estEleveAbsentCeJour(e, dateISO, jour, 'matin'));

    if (candidats.length === 0) {
        zone.innerHTML = '<div class="empty-state"><p>Aucun élève présent à afficher pour ce jour.</p></div>';
        return;
    }

    // Mise en page 4 fiches quotidiennes par page A4 (grille 2x2)
    let pagesHtml = '';
    for (let i = 0; i < candidats.length; i += 4) {
        let quatre = candidats.slice(i, i + 4);
        let cells = '';
        for (let k = 0; k < 4; k++) {
            cells += quatre[k]
                ? genererHtmlFicheQuotidienneEleve(quatre[k], per, semIdx, jour)
                : '<div style="border:1px dashed #e2e8f0; border-radius:6px;"></div>';
        }
        pagesHtml += '<div class="plan-eleve-page" style="display:grid; grid-template-columns:1fr 1fr; grid-template-rows:1fr 1fr; gap:4mm; height:277mm; page-break-after:always; break-after:page;">' + cells + '</div>';
    }
    zone.innerHTML = pagesHtml;
}

function appliquerStyleTaillePoliceImpression(taillePx) {
    let basePx = Math.min(22, Math.max(6, parseFloat(taillePx) || 11));
    let styleEl = document.getElementById('styleDynamiquePoliceFiche');
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'styleDynamiquePoliceFiche';
        document.head.appendChild(styleEl);
    }
    styleEl.innerHTML = '#zoneFichesImpression .fiche-quotidienne-quart table td { font-size: ' + Math.max(7, basePx - 2.5) + 'px !important; padding: 2px 5px !important; }';
}

function modifierTaillePoliceImpression(delta, valeurDirecte = null) {
    let actuelle = parseFloat(printConfig.taillePolice) || 11;
    let nouvelle = (valeurDirecte !== null && valeurDirecte !== undefined) ? parseFloat(valeurDirecte) : Math.round((actuelle + delta) * 2) / 2;
    nouvelle = Math.min(22, Math.max(6, isNaN(nouvelle) ? 11 : nouvelle));
    printConfig.taillePolice = nouvelle;
    appliquerStyleTaillePoliceImpression(nouvelle);
    setItemSafe(KEY_PRINT_CFG, JSON.stringify(printConfig));
    rafraichirFicheImpression();
}

function chargerConfigImpressionUI() {
    let inpP = document.getElementById('printInputTaillePolice');
    if (inpP) inpP.value = parseFloat(printConfig.taillePolice) || 11;
    appliquerStyleTaillePoliceImpression(printConfig.taillePolice || 11);
}

function sauvegarderConfigImpression() {
    let inpPol = document.getElementById('printInputTaillePolice');
    printConfig.taillePolice = inpPol ? (parseFloat(inpPol.value) || 11) : (printConfig.taillePolice || 11);
    appliquerStyleTaillePoliceImpression(printConfig.taillePolice);
    setItemSafe(KEY_PRINT_CFG, JSON.stringify(printConfig));
    rafraichirFicheImpression();
}

function changementEleveImpression() { rafraichirFicheImpression(); }
function changerSemaineDepuisImpression() { rafraichirFicheImpression(); }
function appliquerDateImpression() { rafraichirFicheImpression(); }
// ==========================================
// 6. ONGLET 3 : TABLEAU DE BORD ALLÉGÉ (SANS VALIDATION ÉLÈVE, AVEC NOTES ÉLÈVES & SYNCHRO MINUTEUR)
// ==========================================
function toggleAfficherArchives() {
    afficherArchivesMode = !afficherArchivesMode;
    let btn = document.getElementById('btnToggleArchivesDash');
    if (btn) btn.innerText = afficherArchivesMode ? "🙈 Masquer les archives" : "👁️ Voir les archives";
    rafraichirDashboard();
}
function archiverItem(cle) {
    if (!dashboardArchives.includes(cle)) dashboardArchives.push(cle);
    setItemSafe(KEY_ARCHIVES_TODO, JSON.stringify(dashboardArchives));
    marquerModificationLocale(); declencherAutoSaveFirebase(); rafraichirDashboard();
}
function restaurerArchive(cle) {
    dashboardArchives = dashboardArchives.filter(k => k !== cle);
    setItemSafe(KEY_ARCHIVES_TODO, JSON.stringify(dashboardArchives));
    marquerModificationLocale(); declencherAutoSaveFirebase(); rafraichirDashboard();
}
function viderArchives() {
    if (confirm("Vider les archives ?")) {
        dashboardArchives = [];
        setItemSafe(KEY_ARCHIVES_TODO, JSON.stringify(dashboardArchives));
        marquerModificationLocale(); declencherAutoSaveFirebase(); rafraichirDashboard();
    }
}

function changerPeriodeDashboard(nouvPer) {
    assurerStructureProgPeriodes();
    progPeriodesData.periodeActiveDash = nouvPer;
    progPeriodesData.semaineIndexDash = 0;
    sauvegarderProgPeriodes();
    rafraichirDashboard();
}

function changerSemaineDashboard(nouvIdx) {
    assurerStructureProgPeriodes();
    progPeriodesData.semaineIndexDash = parseInt(nouvIdx) || 0;
    sauvegarderProgPeriodes();
    rafraichirDashboard();
}

function appliquerDateSemaineProf(dateISO) {
    assurerStructureProgPeriodes();
    let per = progPeriodesData.periodeActiveDash;
    let idx = progPeriodesData.semaineIndexDash;
    let pObj = progPeriodesData.periodes[per];
    if (!pObj || !pObj.semaines[idx]) return;
    if (idx === 0) { pObj.dateDebutP_ISO = dateISO || ""; recalculerDatesPeriode(per); }
    else {
        let calc = calculerVendrediDepuisISO(dateISO);
        pObj.semaines[idx].dateDebutISO = dateISO || "";
        pObj.semaines[idx].dateDebut = calc.debutFR;
        pObj.semaines[idx].dateFin = calc.finFR;
    }
    sauvegarderProgPeriodes();
    recalculerTousLesPlansApresBlocage();
    rafraichirDashboard();
}

function exporterOrdreLeconsPourMinuteur() {
    assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();
    let per = progPeriodesData.periodeActiveDash || 'P1';
    let sIdx = parseInt(progPeriodesData.semaineIndexDash) || 0;
    let sem = progPeriodesData.periodes[per]?.semaines[sIdx];
    let payloadMinuteur = {
        exportedAt: new Date().toISOString(),
        periode: per,
        semaine: sIdx + 1,
        dateDebutISO: sem ? sem.dateDebutISO : "",
        ordrePassages: sem ? sem.ordrePassages : {},
        plansQuotidiens: configQuotidien.plansQuotidiens
    };
    const blob = new Blob([JSON.stringify(payloadMinuteur, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = "Synchro_Minuteur_Lecons_" + per + "_S" + (sIdx + 1) + ".json";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("⏱️ Ordre des leçons exporté pour votre minuteur (" + per + " - S" + (sIdx + 1) + ") !", "success");
}

function imprimerPlanningLeconsProf() {
    document.body.classList.add('print-lecons-only');
    window.print();
    setTimeout(() => document.body.classList.remove('print-lecons-only'), 600);
}

function definirLienRapideDepuisDash(idAct) {
    let a = baseDonnees.find(b => b.id === idAct);
    if (!a) return;
    let t = (a.typeRes || "").trim().toLowerCase();
    let label = estLeconProf(a) ? "PDF / PowerPoint à projeter" : (t.includes("anton") ? "Anton" : (t.includes("fiche") ? "PDF de la fiche à imprimer" : "lien direct"));
    let url = prompt('Collez ici le lien direct (' + label + ') pour "' + a.ressource + '" :', a.lienExterne || "");
    if (url !== null) {
        a.lienExterne = url.trim();
        sauvegarderBase(); rafraichirDashboard(); afficherBase();
        showToast("🔗 Lien enregistré !", "success");
    }
}

function estActiviteTablette(act) {
    if (!act || !act.typeRes || estLeconProf(act)) return false;
    let tName = act.typeRes.trim().toLowerCase();
    for (let k in imagesParType) { if (k.trim().toLowerCase() === tName) return Boolean(imagesParType[k] && imagesParType[k].isTablette); }
    return false;
}

function estActiviteSupportAtelier(act) {
    if (!act || !act.typeRes || estLeconProf(act) || estActiviteTablette(act)) return false;
    let t = act.typeRes.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return t === "atelier" || t.includes("atelier") || t === "jeu" || t.includes("jeu");
}

function estActiviteSupportFiche(act) {
    if (!act || !act.typeRes || estLeconProf(act) || estActiviteTablette(act)) return false;
    let t = act.typeRes.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (t.includes("fichier jaune")) return false;
    return t === "fiche" || t === "fiches" || t.includes("fiche") || t.includes("photocop");
}

function basculerFicheTodoLot(idAct, idsElevesStr, toutArchiver) {
    let idsEl = (idsElevesStr || "").split(',').filter(Boolean);
    let cleGroupe = "fiche_" + idAct;
    if (toutArchiver) {
        if (!dashboardArchives.includes(cleGroupe)) dashboardArchives.push(cleGroupe);
        idsEl.forEach(idE => {
            let cleInd = "fiche_" + idAct + "_" + idE;
            if (!dashboardArchives.includes(cleInd)) dashboardArchives.push(cleInd);
        });
    } else {
        dashboardArchives = dashboardArchives.filter(k => k !== cleGroupe && !k.startsWith("fiche_" + idAct + "_"));
    }
    setItemSafe(KEY_ARCHIVES_TODO, JSON.stringify(dashboardArchives));
    marquerModificationLocale(); declencherAutoSaveFirebase(); rafraichirDashboard();
}

function rafraichirDashboard() {
    const cont = document.getElementById('dashboardContent'); if (!cont) return;
    assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();

    let perActive = progPeriodesData.periodeActiveDash;
    let semIdx = progPeriodesData.semaineIndexDash;
    let pObj = progPeriodesData.periodes[perActive];
    let semProf = pObj.semaines[semIdx];

    let optionsPeriodesHtml = PERIODES_LISTE.map(p => '<option value="' + p + '" ' + (p === perActive ? 'selected' : '') + '>📅 ' + p + '</option>').join('');
    let optionsSemProf = pObj.semaines.map((s, idx) => {
        let dTxt = (s.dateDebut && s.dateFin) ? " (du " + s.dateDebut + " au " + s.dateFin + ")" : "";
        return '<option value="' + idx + '" ' + (idx === semIdx ? 'selected' : '') + '>Semaine ' + (idx + 1) + dTxt + '</option>';
    }).join('');

    let titreDatesAffiche = (semProf.dateDebut && semProf.dateFin)
        ? perActive + " — Semaine " + (semIdx + 1) + " (du " + semProf.dateDebut + " au " + semProf.dateFin + ")"
        : perActive + " — Semaine " + (semIdx + 1);

    let blocSemaineHtml =
        '<div class="card-panel no-print" style="margin-bottom:18px; background:#f8fbff; border:2px solid #1b4f72;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
                '<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
                    '<h3 style="margin:0; color:#1b4f72;">🗓️ Semaine active :</h3>' +
                    '<select onchange="changerPeriodeDashboard(this.value)" style="font-weight:bold; padding:6px 10px; border-radius:6px; border:1px solid #d35400; background:#fef9e7; color:#a04000;">' + optionsPeriodesHtml + '</select>' +
                    '<select onchange="changerSemaineDashboard(this.value)" style="font-weight:bold; padding:6px 10px; border-radius:6px; border:1px solid #1b4f72;">' + optionsSemProf + '</select>' +
                '</div>' +
                '<div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">' +
                    '<label style="font-size:13px; font-weight:bold;">Lundi : <input type="date" value="' + escHTML(semProf.dateDebutISO || '') + '" onchange="appliquerDateSemaineProf(this.value)"></label>' +
                    '<span style="font-weight:bold; color:#1b4f72; font-size:13px;">' + (semProf.dateFin ? '➔ au Vendredi ' + escHTML(semProf.dateFin) : '') + '</span>' +
                '</div>' +
                '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                    '<button type="button" class="btn-action" style="background:#8e44ad !important; color:#fff !important;" onclick="exporterOrdreLeconsPourMinuteur()" title="Exporter l\'ordre des leçons pour synchroniser votre minuteur">⏱️ Synchro Minuteur</button>' +
                    '<button type="button" class="btn-valid" onclick="ouvrirModalFinAnneePassage()" title="Archiver l\'année et gérer le passage / redoublement / départ en 6e des élèves">🎓 Fin d\'année / Passage</button>' +
                '</div>' +
            '</div>' +
        '</div>';

    const listeEl = getElevesTries(false);
    let tachesTablettesMap = {}, tachesAteliersMap = {}, tachesFichesMap = {};

    // Collecte des préparations matérielles sur les plans quotidiens de la semaine sélectionnée (sans validation individuelle)
    JOURS_SEMAINE_PROF.forEach(jour => {
        let dateISO = getDateISODuCreneau(perActive, semIdx, jour);
        GROUPES_CLASSE_QUOTIDIEN.forEach(groupe => {
            let pj = assurerPlanQuotidienExiste(perActive, semIdx, groupe, jour);
            if (pj.estBloque) return;
            let idsJour = [...(pj.autonomie1Ids || []), ...(pj.autonomie2Ids || []), ...(pj.planIds || [])];
            if (pj.revisionId) idsJour.push(pj.revisionId);

            let elevesPresentsGroupe = listeEl.filter(e => getGroupeClasseEleve(e) === groupe && !estEleveAbsentCeJour(e, dateISO, jour, 'matin'));
            if (elevesPresentsGroupe.length === 0) return;

            idsJour.forEach(idAct => {
                let act = baseDonnees.find(b => b.id === idAct && !estLeconProf(b));
                if (!act) return;
                let concernes = elevesPresentsGroupe.filter(e => {
                    let res = resoudreExercicePourEleve(act, e);
                    return res && res.inclus;
                });
                if (concernes.length === 0) return;

                if (estActiviteTablette(act)) {
                    let cleTab = "tab_" + act.id;
                    if (!tachesTablettesMap[act.id]) tachesTablettesMap[act.id] = { act, elevesNoms: new Set(), cleTab, estArchTab: dashboardArchives.includes(cleTab) };
                    concernes.forEach(e => tachesTablettesMap[act.id].elevesNoms.add(e.nom + " (" + e.niveau + ")"));
                }
                if (estActiviteSupportAtelier(act)) {
                    let cleAt = "at_" + act.id;
                    if (!tachesAteliersMap[act.id]) tachesAteliersMap[act.id] = { act, elevesNoms: new Set(), cleAt, estArchAt: dashboardArchives.includes(cleAt) };
                    concernes.forEach(e => tachesAteliersMap[act.id].elevesNoms.add(e.nom + " (" + e.niveau + ")"));
                }
                if (estActiviteSupportFiche(act)) {
                    let cleFicheGroupe = "fiche_" + act.id;
                    if (!tachesFichesMap[act.id]) tachesFichesMap[act.id] = { act, elevesItems: [], cleFicheGroupe };
                    concernes.forEach(e => {
                        if (!tachesFichesMap[act.id].elevesItems.some(x => x.idEl === e.id)) {
                            let cleFicheEl = "fiche_" + act.id + "_" + e.id;
                            let estArchEl = dashboardArchives.includes(cleFicheGroupe) || dashboardArchives.includes(cleFicheEl);
                            tachesFichesMap[act.id].elevesItems.push({ idEl: e.id, nom: e.nom, niveau: e.niveau, cleFicheEl, estArchEl });
                        }
                    });
                }
            });
        });
    });

    let tabKeys = Object.keys(tachesTablettesMap).filter(k => afficherArchivesMode || !tachesTablettesMap[k].estArchTab);
    let atKeys = Object.keys(tachesAteliersMap).filter(k => afficherArchivesMode || !tachesAteliersMap[k].estArchAt);
    let ficheKeys = Object.keys(tachesFichesMap).filter(k => afficherArchivesMode || tachesFichesMap[k].elevesItems.some(el => !el.estArchEl));

    let html = blocSemaineHtml +
        '<div class="no-print-lecons" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:16px; margin-bottom:20px;">' +
            genererBlocNotesElevesHtml() +
            '<div class="card-panel" style="border-left:5px solid #8e44ad;"><h3 style="color:#6c3483; margin-top:0; margin-bottom:10px;">📱 Préparation Tablettes / Applis (S' + (semIdx + 1) + ')</h3>' +
                (tabKeys.length > 0 ? '<table class="table-classique"><thead><tr><th>Support</th><th>Activité & Lien</th><th>Élèves</th><th>Action</th></tr></thead><tbody>' + tabKeys.map(k => {
                    let item = tachesTablettesMap[k];
                    let btnLien = (item.act.lienExterne && item.act.lienExterne.trim() !== "")
                        ? '<a href="' + escHTML(item.act.lienExterne.trim()) + '" target="_blank" rel="noopener noreferrer" class="btn-action" style="display:inline-block; text-decoration:none; padding:2px 7px; font-size:11px; margin-top:3px; background:#8e44ad !important; color:#fff !important;">🔗 ' + ((item.act.typeRes || '').toLowerCase().includes('anton') ? 'Anton ↗' : 'Lien ↗') + '</a>'
                        : '<button type="button" class="filter-btn" style="padding:2px 6px; font-size:10.5px; margin-top:3px;" onclick="definirLienRapideDepuisDash(\'' + item.act.id + '\')">➕🔗 Lien</button>';
                    return '<tr><td><strong>' + escHTML(item.act.typeRes) + '</strong></td><td><strong>' + escHTML(item.act.ressource) + '</strong><br>' + btnLien + '</td><td><small>' + escHTML(Array.from(item.elevesNoms).join(', ')) + '</small></td><td style="text-align:center;"><button type="button" class="filter-btn" onclick="' + (item.estArchTab ? 'restaurerArchive(\'' + item.cleTab + '\')' : 'archiverItem(\'' + item.cleTab + '\')') + '">' + (item.estArchTab ? '↩️' : '☑️') + '</button></td></tr>';
                }).join('') + '</tbody></table>' : '<p style="color:#7f8c8d; font-size:12.5px;">Aucune activité tablette/appli à préparer.</p>') +
            '</div>' +
            '<div class="card-panel" style="border-left:5px solid #27ae60;"><h3 style="color:#1e8449; margin-top:0; margin-bottom:10px;">📦 Préparation Ateliers & Jeux — Bac (S' + (semIdx + 1) + ')</h3>' +
                (atKeys.length > 0 ? '<table class="table-classique"><thead><tr><th>Repère</th><th>Atelier / Jeu</th><th>Élèves</th><th>Action</th></tr></thead><tbody>' + atKeys.map(k => {
                    let item = tachesAteliersMap[k];
                    let repAt = getRepereAtelierHtml(item.act, null, 20);
                    return '<tr><td style="text-align:center; background:' + repAt.bg + ';">' + repAt.html + '</td><td><strong>' + escHTML(item.act.ressource) + '</strong></td><td><small>' + escHTML(Array.from(item.elevesNoms).join(', ')) + '</small></td><td style="text-align:center;"><button type="button" class="filter-btn" onclick="' + (item.estArchAt ? 'restaurerArchive(\'' + item.cleAt + '\')' : 'archiverItem(\'' + item.cleAt + '\')') + '">' + (item.estArchAt ? '↩️' : '☑️') + '</button></td></tr>';
                }).join('') + '</tbody></table>' : '<p style="color:#7f8c8d; font-size:12.5px;">Aucun atelier/jeu à préparer.</p>') +
            '</div>' +
            '<div class="card-panel" style="border-left:5px solid #2980b9;"><h3 style="color:#1b4f72; margin-top:0; margin-bottom:10px;">🖨️ Fiches à imprimer (S' + (semIdx + 1) + ')</h3>' +
                (ficheKeys.length > 0 ? '<table class="table-classique"><thead><tr><th>Nb</th><th>Fiche</th><th>Élèves</th><th>Action</th></tr></thead><tbody>' + ficheKeys.map(k => {
                    let item = tachesFichesMap[k];
                    let nbRest = item.elevesItems.filter(el => !el.estArchEl).length;
                    let idsStr = item.elevesItems.map(el => el.idEl).join(',');
                    let btnLienF = (item.act.lienExterne && item.act.lienExterne.trim() !== "")
                        ? ' <a href="' + escHTML(item.act.lienExterne.trim()) + '" target="_blank" rel="noopener noreferrer" style="font-size:11px; font-weight:bold; color:#2980b9;">🔗 Lien fiche ↗</a>'
                        : '';
                    return '<tr><td style="text-align:center;"><strong>' + nbRest + ' ex.</strong></td><td><strong>' + escHTML(item.act.ressource) + '</strong>' + btnLienF + '</td><td><small>' + escHTML(item.elevesItems.filter(x => !x.estArchEl).map(x => x.nom).join(', ')) + '</small></td><td style="text-align:center;"><button type="button" class="filter-btn" onclick="basculerFicheTodoLot(\'' + item.act.id + '\', \'' + idsStr + '\', true)">☑️ Tout fait</button></td></tr>';
                }).join('') + '</tbody></table>' : '<p style="color:#7f8c8d; font-size:12.5px;">Aucune fiche à photocopier.</p>') +
            '</div>' +
        '</div>' +
        '<div class="card-panel no-print-lecons">' +
            '<h3 style="margin-top:0; color:#1b4f72;">👥 Élèves — Parcours (Niveau 1 / 2 / 3), Absences & Notes</h3>' +
            '<div class="dashboard-grid">' +
                listeEl.map(e => {
                    assurerStructureEleve(e);
                    let nivParc = getNiveauParcoursEleve(e);
                    let resAbs = getResumeAbsencesEleve(e);
                    let nbNotes = (e.notesATravailler || []).filter(n => !n.resolu).length;
                    let dateJourActif = getDateISODuCreneau(perActive, semIdx, configQuotidien.jourActif || 'Lundi');
                    let absAujourdhui = estEleveAbsentCeJour(e, dateJourActif, configQuotidien.jourActif || 'Lundi', 'matin');
                    return '<div class="dash-card" style="' + (absAujourdhui ? 'opacity:0.65; background:#f8fafc;' : '') + '">' +
                        '<div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">' +
                            '<strong style="font-size:15px; color:#1b4f72;">[' + escHTML(e.niveau) + '] ' + escHTML(e.nom) + '</strong>' +
                            '<span style="background:#fef9e7; color:#7d6608; border:1px solid #f1c40f; padding:2px 7px; border-radius:6px; font-size:11.5px; font-weight:bold;">' + escHTML(getLabelParcoursNiveau(nivParc)) + '</span>' +
                        '</div>' +
                        (resAbs ? '<div style="font-size:11.5px; color:#9c640c; margin-top:5px;">' + escHTML(resAbs) + '</div>' : '') +
                        (nbNotes > 0 ? '<div style="font-size:12px; color:#d35400; font-weight:bold; margin-top:4px;">📝 ' + nbNotes + ' point(s) à retravailler</div>' : '') +
                        '<div style="display:flex; gap:5px; margin-top:8px; flex-wrap:wrap;">' +
                            '<button type="button" class="filter-btn" style="font-size:11.5px; padding:3px 8px;" onclick="ouvrirModalGestionEleveComplet(\'' + e.id + '\')">✏️ Niveau / Absences</button>' +
                            (dateJourActif ? '<button type="button" class="filter-btn" style="font-size:11.5px; padding:3px 8px;" onclick="toggleAbsencePonctuelleEleve(\'' + e.id + '\', \'' + dateJourActif + '\')">' + (absAujourdhui ? '✅ Présent' : '🚫 Absent ce jour') + '</button>' : '') +
                        '</div>' +
                    '</div>';
                }).join('') +
            '</div>' +
        '</div>';

    cont.innerHTML = html;
}

// ==========================================
// 7. ONGLET 4 : BASE DE DONNÉES (NIVEAUX 1 / 2 / 3 / TOUS, ORDRE EXO, RÉVISION, TAMPON, RÉCURRENCE, ÉDITION SÉQUENCE & SUPPRESSION EN LOT PAR TYPE)
// ==========================================
function renderTagsSequencesSimple() {
    let cont = document.getElementById('tagsSequencesSimple'), hidden = document.getElementById('inputSequence'), picker = document.getElementById('inputSequencePickerSimple');
    if (!cont || !hidden) return;
    cont.innerHTML = sequencesSelectionneesSimple.map((s, idx) => '<span class="seq-tag-pill">📑 ' + escHTML(s) + '<span class="comp-tag-remove" onclick="retirerTagSequenceSimple(' + idx + ')">✖</span></span>').join('');
    let txt = picker ? picker.value.trim() : "";
    let toutes = [...sequencesSelectionneesSimple];
    if (txt && !toutes.includes(txt)) toutes.push(txt);
    hidden.value = toutes.join(' ; ');
}
function ajouterTagSequenceSimple(valForcee) {
    let picker = document.getElementById('inputSequencePickerSimple');
    let val = (valForcee !== undefined ? valForcee : (picker ? picker.value : "")).trim();
    if (!val) return;
    extraireListeSequences(val).forEach(item => { if (!sequencesSelectionneesSimple.includes(item)) sequencesSelectionneesSimple.push(item); });
    if (picker) picker.value = "";
    renderTagsSequencesSimple();
}
function retirerTagSequenceSimple(idx) { sequencesSelectionneesSimple.splice(idx, 1); renderTagsSequencesSimple(); }

function renderTagsCompetencesSimple() {
    let cont = document.getElementById('tagsCompetencesSimple'), hidden = document.getElementById('inputCompetence'), picker = document.getElementById('inputCompetencePickerSimple');
    if (!cont || !hidden) return;
    cont.innerHTML = competencesSelectionneesSimple.map((c, idx) => '<span class="comp-tag-pill">🎯 ' + escHTML(c) + '<span class="comp-tag-remove" onclick="retirerTagCompetenceSimple(' + idx + ')">✖</span></span>').join('');
    let txt = picker ? picker.value.trim() : "";
    let toutes = [...competencesSelectionneesSimple];
    if (txt && !toutes.includes(txt)) toutes.push(txt);
    hidden.value = toutes.join(' ; ');
}
function ajouterTagCompetenceSimple(valForcee) {
    let picker = document.getElementById('inputCompetencePickerSimple');
    let val = (valForcee !== undefined ? valForcee : (picker ? picker.value : "")).trim();
    if (!val) return;
    extraireListeCompetences(val).forEach(item => { if (!competencesSelectionneesSimple.includes(item)) competencesSelectionneesSimple.push(item); });
    if (picker) picker.value = "";
    renderTagsCompetencesSimple();
}
function retirerTagCompetenceSimple(idx) { competencesSelectionneesSimple.splice(idx, 1); renderTagsCompetencesSimple(); }

function gererCocheEstLeconSimple(isChecked) {
    if (isChecked) {
        let cbEval = document.getElementById('cbEstEvaluation'); if (cbEval) cbEval.checked = false;
        let selType = document.getElementById('selectTypeRessource'); if (selType && !selType.value && imagesParType["Leçon"]) selType.value = "Leçon";
        let selDiff = document.getElementById('selectDifficulte'); if (selDiff && selDiff.value === "") selDiff.value = "0";
    }
}

function estCMSelectionneFormSimple() {
    let nivs = getNiveauxCochesFormulaire('.cb-niveau-form');
    return nivs.includes('CM1') || nivs.includes('CM2');
}

function verifierNiveauxCMFormSimple() {
    let inpOrange = document.getElementById('inputPageOrange');
    if (inpOrange) inpOrange.disabled = !estCMSelectionneFormSimple();
    majCouleurAutoFormSimple();
}

// Injecte dans le formulaire simple les champs : Niveau 1 / Niveau 2 / Niveau 3, "Pour tous niveaux", Ordre exo, Révision, Tampon et Récurrence
function injecterChampsAvancesFormulaireSimple() {
    let form = document.getElementById('blocSaisieSimpleBase');
    if (!form || document.getElementById('blocNiveaux123EtOptionsSimple')) return;

    let div = document.createElement('div');
    div.id = 'blocNiveaux123EtOptionsSimple';
    div.style.cssText = 'background:#f8fbff; border:1px solid #aed6f1; border-radius:8px; padding:10px; margin:10px 0;';
    div.innerHTML =
        '<div style="font-weight:bold; font-size:12.5px; color:#1b4f72; margin-bottom:6px;">🎯 Déclinaison Niveau 1 / Niveau 2 / Niveau 3 (laissez vide un niveau s\'il n\'a pas d\'exercice) :</div>' +
        '<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:8px; margin-bottom:8px;">' +
            '<label style="font-size:12px;">📒 <strong>Niveau 1</strong> (ex: ex 3 p15) :<input type="text" id="inputRefNiv1" placeholder="Ex: ex 3 p15" style="width:100%; margin-top:2px;"></label>' +
            '<label style="font-size:12px;">🟡 <strong>Niveau 2</strong> (ex: ex 3 p70) :<input type="text" id="inputRefNiv2" placeholder="Ex: ex 3 p70" style="width:100%; margin-top:2px;"></label>' +
            '<label style="font-size:12px;">🟠 <strong>Niveau 3</strong> (ex: ex 3 p71) :<input type="text" id="inputRefNiv3" placeholder="Ex: ex 3 p71" style="width:100%; margin-top:2px;"></label>' +
            '<label style="font-size:12px;">🔢 <strong>Ordre exo</strong> (1, 2, 3...) :<input type="number" id="inputOrdreExo" min="1" max="99" placeholder="Ex: 1" style="width:100%; margin-top:2px;"></label>' +
        '</div>' +
        '<div style="display:flex; gap:14px; flex-wrap:wrap; font-size:12px; align-items:center;">' +
            '<label style="cursor:pointer;"><input type="checkbox" id="cbPourTousNiveaux"> 🌐 <strong>Pour chaque élève (peu importe son niveau réel)</strong></label>' +
            '<label style="cursor:pointer;"><input type="checkbox" id="cbPourRevision"> 🔁 <strong>Proposable en révision espacée</strong></label>' +
            '<label style="cursor:pointer;"><input type="checkbox" id="cbEstTampon"> 🧩 <strong>Activité tampon (remplissage auto)</strong></label>' +
            '<label>🔄 Répétition : <select id="selectRecurrenceAct" style="padding:2px 6px;"><option value="">Aucune</option><option value="quotidien">Quotidien</option><option value="hebdomadaire">Hebdomadaire</option></select></label>' +
        '</div>';

    let btnSave = form.querySelector('button[onclick*="enregistrerActiviteBase"]');
    if (btnSave && btnSave.parentNode) btnSave.parentNode.insertBefore(div, btnSave);
    else form.appendChild(div);
}

function enregistrerActiviteBase() {
    injecterChampsAvancesFormulaireSimple();
    renderTagsSequencesSimple();
    renderTagsCompetencesSimple();

    let matiere = document.getElementById('inputMatiere').value.trim();
    let sequence = document.getElementById('inputSequence').value.trim();
    let lecon = document.getElementById('inputLecon').value.trim();
    let competence = document.getElementById('inputCompetence').value.trim();
    let ressource = document.getElementById('inputRessource').value.trim();
    let estLecon = document.getElementById('cbEstLecon') ? document.getElementById('cbEstLecon').checked : false;
    let typeRes = document.getElementById('selectTypeRessource').value || (estLecon ? "Leçon" : "");
    if ((typeRes || "").toLowerCase() === "leçon" || (typeRes || "").toLowerCase() === "lecon") estLecon = true;

    let symbole = document.getElementById('inputSymbole') ? document.getElementById('inputSymbole').value.trim() : "";
    let personnes = document.getElementById('inputPersonnes') ? document.getElementById('inputPersonnes').value.trim() : "";
    let pageManuel = document.getElementById('inputPageManuel').value.trim();
    let nivArr = getNiveauxCochesFormulaire('.cb-niveau-form');
    let niveauStr = nivArr.length > 0 ? nivArr.join(', ') : 'CP';
    let isCM = nivArr.includes('CM1') || nivArr.includes('CM2');
    let pageOrange = isCM && document.getElementById('inputPageOrange') ? document.getElementById('inputPageOrange').value.trim() : "";
    let varianteJaune = document.getElementById('inputVarianteJaune').value.trim();
    let pageProf = document.getElementById('inputPageProf') ? document.getElementById('inputPageProf').value.trim() : "";
    let periode = document.getElementById('selectPeriodeForm').value;
    let diffRaw = document.getElementById('selectDifficulte').value;
    let difficulte = parseInt(diffRaw) || 0;
    let couleur = document.getElementById('selectCouleurRapide').value || calculerCouleurAutomatique(matiere, niveauStr, typeRes);
    let imgAct = document.getElementById('inputImageAct').value.trim();
    if (!symbole && typeRes.trim().toLowerCase() === "atelier") {
        symbole = calculerProchainSymboleAtelier(matiere, niveauStr, typeRes, couleur, new Set(), idEnCoursEdition);
    }
    let lienExterne = document.getElementById('inputLienExterne') ? document.getElementById('inputLienExterne').value.trim() : "";
    let estEval = !estLecon && document.getElementById('cbEstEvaluation').checked;

    let refNiv1 = (document.getElementById('inputRefNiv1')?.value || "").trim() || varianteJaune;
    let refNiv2 = (document.getElementById('inputRefNiv2')?.value || "").trim() || pageManuel;
    let refNiv3 = (document.getElementById('inputRefNiv3')?.value || "").trim() || pageOrange;
    let ordreExo = document.getElementById('inputOrdreExo')?.value ? parseInt(document.getElementById('inputOrdreExo').value) : "";
    let pourTousNiveaux = Boolean(document.getElementById('cbPourTousNiveaux')?.checked);
    let pourRevision = Boolean(document.getElementById('cbPourRevision')?.checked);
    let estTampon = Boolean(document.getElementById('cbEstTampon')?.checked);
    let recurrence = document.getElementById('selectRecurrenceAct')?.value || "";

    if (idEnCoursEdition) {
        let act = baseDonnees.find(b => b.id === idEnCoursEdition);
        if (act) {
            Object.assign(act, {
                matiere, sequence, lecon, competence, ressource, typeRes, symbole, personnes,
                pageManuel: refNiv2 || pageManuel, pageOrange: refNiv3 || pageOrange, varianteJaune: refNiv1 || varianteJaune,
                refNiv1, refNiv2, refNiv3, ordreExo, pourTousNiveaux, pourRevision, estTampon, recurrence,
                pageProf, lienExterne, periode, difficulte, niveau: niveauStr, visuel: couleur,
                imageSpecifique: imgAct, estEvaluation: estEval, estLecon: estLecon
            });
            if (periode) programmations[act.id] = periode;
        }
        idEnCoursEdition = null;
        document.getElementById('btnAnnulerEditBase').style.display = 'none';
        document.getElementById('titreFormulaireBase').innerText = "➕ Ajouter ou modifier une activité / une leçon";
        showToast("✅ Élément modifié et sécurisé !", "success");
    } else {
        let newId = 'act_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
        baseDonnees.push({
            id: newId, matiere, sequence, lecon, competence, ressource, typeRes, symbole, personnes,
            pageManuel: refNiv2 || pageManuel, pageOrange: refNiv3 || pageOrange, varianteJaune: refNiv1 || varianteJaune,
            refNiv1, refNiv2, refNiv3, ordreExo, pourTousNiveaux, pourRevision, estTampon, recurrence,
            pageProf, lienExterne, periode, difficulte, niveau: niveauStr, visuel: couleur,
            imageSpecifique: imgAct, estEvaluation: estEval, estLecon: estLecon
        });
        if (periode) programmations[newId] = periode;
        showToast("✅ Nouvel élément enregistré !", "success");
    }

    extraireListeSequences(sequence).forEach(sq => {
        if (sq && !sequencesCustom.includes(sq)) sequencesCustom.push(sq);
        if (periode && matiere) programmations[getCleProgSequence(matiere, sq)] = periode;
    });

    sauvegarderProgrammations();
    postEditGlobal();
    enregistrerSnapshotSecoursAuto(true);
    rafraichirDashboard();
}

function editerActiviteBase(idAct) {
    injecterChampsAvancesFormulaireSimple();
    let a = baseDonnees.find(b => b.id === idAct); if (!a) return;
    idEnCoursEdition = idAct;
    document.getElementById('inputMatiere').value = a.matiere || '';
    sequencesSelectionneesSimple = extraireListeSequences(a.sequence);
    renderTagsSequencesSimple();
    document.getElementById('inputLecon').value = a.lecon || '';
    competencesSelectionneesSimple = extraireListeCompetences(a.competence);
    renderTagsCompetencesSimple();
    document.getElementById('inputRessource').value = a.ressource || '';
    document.getElementById('selectTypeRessource').value = a.typeRes || '';
    if (document.getElementById('inputSymbole')) {
        document.getElementById('inputSymbole').value = a.symbole || '';
        document.getElementById('inputSymbole').dataset.autoGenerated = 'false';
    }
    if (document.getElementById('inputPersonnes')) document.getElementById('inputPersonnes').value = a.personnes || '';
    if (document.getElementById('inputRefNiv1')) document.getElementById('inputRefNiv1').value = a.refNiv1 || a.varianteJaune || '';
    if (document.getElementById('inputRefNiv2')) document.getElementById('inputRefNiv2').value = a.refNiv2 || a.pageManuel || '';
    if (document.getElementById('inputRefNiv3')) document.getElementById('inputRefNiv3').value = a.refNiv3 || a.pageOrange || '';
    if (document.getElementById('inputOrdreExo')) document.getElementById('inputOrdreExo').value = a.ordreExo || '';
    if (document.getElementById('cbPourTousNiveaux')) document.getElementById('cbPourTousNiveaux').checked = Boolean(a.pourTousNiveaux);
    if (document.getElementById('cbPourRevision')) document.getElementById('cbPourRevision').checked = Boolean(a.pourRevision);
    if (document.getElementById('cbEstTampon')) document.getElementById('cbEstTampon').checked = Boolean(a.estTampon);
    if (document.getElementById('selectRecurrenceAct')) document.getElementById('selectRecurrenceAct').value = a.recurrence || '';
    if (document.getElementById('inputPageProf')) document.getElementById('inputPageProf').value = a.pageProf || '';
    if (document.getElementById('inputLienExterne')) document.getElementById('inputLienExterne').value = a.lienExterne || '';
    document.getElementById('selectPeriodeForm').value = programmations[a.id] || a.periode || '';
    document.getElementById('selectDifficulte').value = String(a.difficulte || 0);
    document.getElementById('selectCouleurRapide').value = (a.visuel && a.visuel.startsWith('#')) ? a.visuel : calculerCouleurAutomatique(a.matiere, a.niveau, a.typeRes);
    document.getElementById('inputImageAct').value = a.imageSpecifique || '';
    document.getElementById('cbEstEvaluation').checked = Boolean(a.estEvaluation);
    if (document.getElementById('cbEstLecon')) document.getElementById('cbEstLecon').checked = estLeconProf(a);
    document.querySelectorAll('.cb-niveau-form').forEach(cb => { cb.checked = (a.niveau || "").toUpperCase().includes(cb.value); });
    verifierNiveauxCMFormSimple();
    document.getElementById('titreFormulaireBase').innerText = "✏️ Modification de : " + a.ressource;
    document.getElementById('btnAnnulerEditBase').style.display = 'inline-block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function annulerEditionBase() {
    idEnCoursEdition = null;
    competencesSelectionneesSimple = [];
    sequencesSelectionneesSimple = [];
    renderTagsCompetencesSimple();
    renderTagsSequencesSimple();
    document.getElementById('titreFormulaireBase').innerText = "➕ Ajouter ou modifier une activité / une leçon";
    document.getElementById('btnAnnulerEditBase').style.display = 'none';
}

function supprimerActiviteBase(idAct) {
    if (confirm("Supprimer cet élément de la base de données ?")) {
        enregistrerSnapshotSecoursAuto(true);
        baseDonnees = baseDonnees.filter(b => b.id !== idAct);
        selectionGroupeeBase.delete(idAct);
        postEditGlobal();
        showToast("Élément supprimé.", "success");
    }
}

function toggleCheckActiviteBase(idAct, checked) {
    if (checked) selectionGroupeeBase.add(idAct); else selectionGroupeeBase.delete(idAct);
    majBarreActionGroupeeBase();
}

function cocherToutBase(checked) {
    document.querySelectorAll('.cb-select-base').forEach(cb => {
        cb.checked = checked;
        if (checked) selectionGroupeeBase.add(cb.value); else selectionGroupeeBase.delete(cb.value);
    });
    majBarreActionGroupeeBase();
}

function majBarreActionGroupeeBase() {
    let barre = document.getElementById('barreActionGroupeeBase'), cpt = document.getElementById('nbAteliersCochesBase');
    if (!barre || !cpt) return;
    cpt.innerText = selectionGroupeeBase.size;
    barre.style.display = selectionGroupeeBase.size > 0 ? 'block' : 'none';
}

// Édition complète de tous les exercices / ateliers d'une séquence en même temps
function ouvrirModalEditionSequenceComplete(nomSequence) {
    let seqCible = (nomSequence || (filtreCourantSequenceDB !== 'Toutes' && filtreCourantSequenceDB !== 'SANS_SEQUENCE' ? filtreCourantSequenceDB : '')).trim();
    if (!seqCible) {
        showToast("Sélectionnez d'abord une séquence dans le filtre « Séquence » ci-dessous.", "error");
        return;
    }

    let modal = document.getElementById('modalEditionSequenceComplete');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalEditionSequenceComplete';
        modal.className = 'modal-overlay no-print';
        document.body.appendChild(modal);
    }

    let itemsSeq = baseDonnees
        .filter(a => a && activiteAppartientASequence(a, seqCible))
        .sort((a, b) => (parseInt(a.ordreExo) || 999) - (parseInt(b.ordreExo) || 999));

    let rowsHtml = itemsSeq.map((a, idx) => {
        let ordreVal = a.ordreExo || (idx + 1);
        return '<tr data-act-id="' + a.id + '">' +
            '<td><input type="number" class="seq-edit-ordre" value="' + ordreVal + '" min="1" max="99" style="width:48px; text-align:center;"></td>' +
            '<td><strong>' + escHTML(a.ressource) + '</strong><br><small style="color:#666;">' + escHTML(a.typeRes || '') + ' • ' + escHTML(a.niveau || '') + '</small></td>' +
            '<td><input type="text" class="seq-edit-r1" value="' + escHTML(a.refNiv1 || a.varianteJaune || '') + '" placeholder="Niv. 1..." style="width:85px;"></td>' +
            '<td><input type="text" class="seq-edit-r2" value="' + escHTML(a.refNiv2 || a.pageManuel || '') + '" placeholder="Niv. 2..." style="width:85px;"></td>' +
            '<td><input type="text" class="seq-edit-r3" value="' + escHTML(a.refNiv3 || a.pageOrange || '') + '" placeholder="Niv. 3..." style="width:85px;"></td>' +
            '<td style="text-align:center;"><input type="checkbox" class="seq-edit-rev" ' + (a.pourRevision ? 'checked' : '') + ' title="Envoyer en révision espacée si besoin"></td>' +
        '</tr>';
    }).join('');

    modal.innerHTML =
        '<div class="modal-card" style="max-width:780px; max-height:90vh; overflow-y:auto;">' +
            '<h3 style="margin-top:0; color:#1b4f72;">📑 Modifier toute la séquence : ' + escHTML(seqCible) + ' (' + itemsSeq.length + ' éléments)</h3>' +
            '<p style="font-size:12px; color:#555;">Définissez l\'ordre des exercices (pour éviter de faire le dernier avant le premier), ajustez les références <strong>Niveau 1 / 2 / 3</strong> et cochez <strong>Révision</strong> pour les exercices à réactiver plus tard.</p>' +
            '<div style="display:flex; gap:10px; flex-wrap:wrap; background:#f8fafc; padding:8px; border-radius:6px; margin-bottom:10px; font-size:12px;">' +
                '<label>Nouvelle matière : <input type="text" id="seqLotMatiere" placeholder="Inchangée..." style="width:160px;"></label>' +
                '<label>Période : <select id="seqLotPeriode"><option value="">Inchangée</option><option value="P1">P1</option><option value="P2">P2</option><option value="P3">P3</option><option value="P4">P4</option><option value="P5">P5</option></select></label>' +
                '<label><input type="checkbox" id="seqLotTousNiv"> 🌐 Tous niveaux sur toute la séquence</label>' +
            '</div>' +
            '<table class="table-classique"><thead><tr><th>Ordre</th><th>Exercice / Atelier</th><th>📒 Niv. 1</th><th>🟡 Niv. 2</th><th>🟠 Niv. 3</th><th>🔁 Rév.</th></tr></thead><tbody>' + rowsHtml + '</tbody></table>' +
            '<div style="display:flex; justify-content:space-between; gap:8px; margin-top:12px;">' +
                '<button type="button" class="btn-valid" style="flex:1; padding:8px;" onclick="validerEditionSequenceComplete(\'' + escJS(seqCible) + '\')">💾 Enregistrer toute la séquence</button>' +
                '<button type="button" class="filter-btn" onclick="fermerModal(\'modalEditionSequenceComplete\')">Fermer</button>' +
            '</div>' +
        '</div>';
    modal.style.display = 'flex';
}

function validerEditionSequenceComplete(seqCible) {
    let nouvMat = (document.getElementById('seqLotMatiere')?.value || "").trim();
    let nouvPer = document.getElementById('seqLotPeriode')?.value || "";
    let tousNiv = Boolean(document.getElementById('seqLotTousNiv')?.checked);

    document.querySelectorAll('#modalEditionSequenceComplete tbody tr[data-act-id]').forEach(tr => {
        let idA = tr.getAttribute('data-act-id');
        let act = baseDonnees.find(b => b.id === idA);
        if (!act) return;
        act.ordreExo = parseInt(tr.querySelector('.seq-edit-ordre')?.value) || 1;
        let r1 = (tr.querySelector('.seq-edit-r1')?.value || "").trim();
        let r2 = (tr.querySelector('.seq-edit-r2')?.value || "").trim();
        let r3 = (tr.querySelector('.seq-edit-r3')?.value || "").trim();
        act.refNiv1 = r1; act.varianteJaune = r1;
        act.refNiv2 = r2; act.pageManuel = r2;
        act.refNiv3 = r3; act.pageOrange = r3;
        act.pourRevision = Boolean(tr.querySelector('.seq-edit-rev')?.checked);
        if (nouvMat) act.matiere = nouvMat;
        if (nouvPer) { act.periode = nouvPer; programmations[act.id] = nouvPer; }
        if (tousNiv) act.pourTousNiveaux = true;
    });

    fermerModal('modalEditionSequenceComplete');
    postEditGlobal();
    enregistrerSnapshotSecoursAuto(true);
    showToast("✅ Séquence « " + seqCible + " » mise à jour en lot !", "success");
}

function appliquerModificationGroupeeBase() {
    if (selectionGroupeeBase.size === 0) return;
    let nouvType = document.getElementById('bulkSelectType')?.value || "";
    let nouvMat = document.getElementById('bulkInputMatiere')?.value.trim() || "";
    let nouvSeq = document.getElementById('bulkInputSequence')?.value.trim() || "";
    let nouvPer = document.getElementById('bulkSelectPeriode')?.value || "";
    let nouvEt = document.getElementById('bulkSelectEtoiles')?.value ?? "";

    let count = 0;
    baseDonnees.forEach(a => {
        if (a && selectionGroupeeBase.has(a.id)) {
            if (nouvType) a.typeRes = nouvType;
            if (nouvMat) a.matiere = nouvMat;
            if (nouvSeq) a.sequence = nouvSeq;
            if (nouvPer === "VIDER") { a.periode = ""; delete programmations[a.id]; }
            else if (nouvPer) { a.periode = nouvPer; programmations[a.id] = nouvPer; }
            if (nouvEt !== "") a.difficulte = parseInt(nouvEt) || 0;
            a.visuel = calculerCouleurAutomatique(a.matiere, a.niveau, a.typeRes);
            count++;
        }
    });
    selectionGroupeeBase.clear();
    majBarreActionGroupeeBase();
    postEditGlobal();
    showToast("✅ " + count + " élément(s) modifié(s) en lot !", "success");
}

function supprimerSelectionGroupeeBase() {
    if (selectionGroupeeBase.size === 0) return;
    if (confirm("Supprimer définitivement les " + selectionGroupeeBase.size + " élément(s) coché(s) ?")) {
        enregistrerSnapshotSecoursAuto(true);
        baseDonnees = baseDonnees.filter(a => !selectionGroupeeBase.has(a.id));
        selectionGroupeeBase.clear();
        majBarreActionGroupeeBase();
        postEditGlobal();
        showToast("Éléments cochés supprimés.", "success");
    }
}

function initNiveaux() {
    const barre = document.getElementById('barreFiltresNiveauxBase');
    if (barre) barre.innerHTML = ['Tous', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'].map(n => '<button type="button" class="filter-btn ' + (filtreCourantDB === n ? 'active' : '') + '" onclick="filtrerBaseNiveau(\'' + n + '\')">' + n + '</button>').join('');
    const selMat = document.getElementById('selectFiltreMatiereBase');
    if (selMat) selMat.innerHTML = ['Toutes', ...new Set(baseDonnees.map(b => (b.matiere || "").trim()).filter(Boolean))].map(m => '<option value="' + escHTML(m) + '" ' + (filtreCourantMatiere === m ? 'selected' : '') + '>Matière : ' + escHTML(m) + '</option>').join('');
    const selSeq = document.getElementById('selectFiltreSequenceBase');
    if (selSeq) {
        let toutesSeqs = [];
        baseDonnees.forEach(b => extraireListeSequences(b.sequence).forEach(s => toutesSeqs.push(s)));
        let seqsDispo = [...new Set(toutesSeqs.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
        selSeq.innerHTML = '<option value="Toutes">Séquence : Toutes</option>' + seqsDispo.map(s => '<option value="' + escHTML(s) + '" ' + (filtreCourantSequenceDB === s ? 'selected' : '') + '>Séquence : ' + escHTML(s) + '</option>').join('');
        // Ajoute un bouton rapide "✏️ Modifier toute la séquence" juste à côté du sélecteur de séquence
        if (!document.getElementById('btnEditSeqCompleteBase') && selSeq.parentNode) {
            let btnS = document.createElement('button');
            btnS.type = 'button';
            btnS.id = 'btnEditSeqCompleteBase';
            btnS.className = 'btn-action';
            btnS.style.cssText = 'padding:4px 9px; font-size:12px;';
            btnS.innerHTML = '✏️ Modifier toute la séquence';
            btnS.onclick = function() { ouvrirModalEditionSequenceComplete(document.getElementById('selectFiltreSequenceBase')?.value); };
            selSeq.parentNode.insertBefore(btnS, selSeq.nextSibling);
        }
    }
    const selType = document.getElementById('selectFiltreTypeBase');
    if (selType) selType.innerHTML = ['Tous', ...Object.keys(imagesParType || {})].map(t => '<option value="' + escHTML(t) + '" ' + (filtreCourantTypeDB === t ? 'selected' : '') + '>Support : ' + escHTML(t) + '</option>').join('');
}

function filtrerBaseNiveau(n) { filtreCourantDB = n; initNiveaux(); afficherBase(); }
function filtrerBaseMatiere(m) { filtreCourantMatiere = m; filtreCourantSequenceDB = 'Toutes'; initNiveaux(); afficherBase(); }
function filtrerBaseSequence(s) { filtreCourantSequenceDB = s; afficherBase(); }
function filtrerBaseType(t) { filtreCourantTypeDB = t; afficherBase(); }

function afficherBase() {
    const tbody = document.getElementById('tableBaseDonnees'); if (!tbody) return;
    let q = (document.getElementById('inputRechercheBase') ? document.getElementById('inputRechercheBase').value : "").toLowerCase().trim();
    let liste = baseDonnees.filter(a => {
        if (!a) return false;
        if (filtreCourantDB !== 'Tous' && !(a.niveau || "").toUpperCase().includes(filtreCourantDB)) return false;
        if (filtreCourantMatiere !== 'Toutes' && (a.matiere || "").trim() !== filtreCourantMatiere) return false;
        if (filtreCourantSequenceDB !== 'Toutes' && !activiteAppartientASequence(a, filtreCourantSequenceDB)) return false;
        if (filtreCourantTypeDB !== 'Tous' && (a.typeRes || "").trim() !== filtreCourantTypeDB) return false;
        let texteComplet = ((a.matiere || '') + ' ' + (a.sequence || '') + ' ' + (a.lecon || '') + ' ' + (a.competence || '') + ' ' + (a.ressource || '') + ' ' + (a.symbole || '')).toLowerCase();
        if (q && !texteComplet.includes(q)) return false;
        return true;
    });

    let cpt = document.getElementById('compteurBaseAffichee'); if (cpt) cpt.innerText = liste.length;
    if (liste.length === 0) { tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; color:#7f8c8d; padding:20px;">Aucun élément trouvé.</td></tr>'; return; }

    tbody.innerHTML = liste.map(a => {
        let coul = getCouleurMatiereBandeau(a.matiere), per = getPeriodesActiviteTexte(a);
        let isLecon = estLeconProf(a);
        let badgeLien = genererBadgeLienAct(a) + ' ';
        let rep = getRepereAtelierHtml(a, null, 26);
        let badgesNiv123 = '';
        if (a.pourTousNiveaux) badgesNiv123 += '<span style="background:#e8f8f5; color:#117864; padding:1px 5px; border-radius:4px; font-size:10.5px;">🌐 Tous</span> ';
        if (a.refNiv1 || a.varianteJaune) badgesNiv123 += '<span style="background:#ffe599; color:#7c2d12; padding:1px 5px; border-radius:4px; font-size:10.5px;">📒 N1: ' + escHTML(a.refNiv1 || a.varianteJaune) + '</span> ';
        if (a.refNiv2 || a.pageManuel) badgesNiv123 += '<span style="background:#fef9e7; color:#7d6608; padding:1px 5px; border-radius:4px; font-size:10.5px;">🟡 N2: ' + escHTML(a.refNiv2 || a.pageManuel) + '</span> ';
        if (a.refNiv3 || a.pageOrange) badgesNiv123 += '<span style="background:#fdebd0; color:#9c640c; padding:1px 5px; border-radius:4px; font-size:10.5px;">🟠 N3: ' + escHTML(a.refNiv3 || a.pageOrange) + '</span> ';
        if (a.estTampon) badgesNiv123 += '<span style="background:#f1f5f9; color:#334155; padding:1px 5px; border-radius:4px; font-size:10.5px;">🧩 Tampon</span> ';
        if (a.recurrence) badgesNiv123 += '<span style="background:#f5eef8; color:#6c3483; padding:1px 5px; border-radius:4px; font-size:10.5px;">🔄 ' + escHTML(a.recurrence) + '</span> ';

        return '<tr>' +
            '<td style="text-align:center;"><input type="checkbox" class="cb-select-base" value="' + a.id + '" onchange="toggleCheckActiviteBase(\'' + a.id + '\', this.checked)"></td>' +
            '<td><strong>' + escHTML(a.niveau) + '</strong></td>' +
            '<td><span class="filter-btn" style="padding:2px 6px; font-size:11px;">' + escHTML(per) + '</span></td>' +
            '<td><span style="display:inline-block; padding:2px 7px; border-radius:4px; background:' + coul.bg + '; color:' + coul.text + '; font-size:11.5px; font-weight:bold;">' + escHTML(a.matiere) + '</span><br>' + formaterAffichageSequences(a.sequence) + '</td>' +
            '<td>' + formaterAffichageCompetences(a.competence) + '</td>' +
            '<td>' + (a.ordreExo ? '<strong>#' + a.ordreExo + '</strong> ' : '') + '<strong>' + escHTML(a.ressource) + '</strong> ' + badgeLien + '<br>' + badgesNiv123 + '</td>' +
            '<td>' + escHTML(a.typeRes || '') + '</td>' +
            '<td style="text-align:center;">' + escHTML(a.personnes || '') + '</td>' +
            '<td style="text-align:center; background:' + rep.bg + ';">' + rep.html + '</td>' +
            '<td><button type="button" class="filter-btn" onclick="editerActiviteBase(\'' + a.id + '\')">✏️</button> <button type="button" class="btn-remove" style="padding:4px 8px;" onclick="supprimerActiviteBase(\'' + a.id + '\')">🗑️</button></td>' +
        '</tr>';
    }).join('');
    majBarreActionGroupeeBase();
}

function ouvrirModalGestionTypes() { afficherListeTypesModal(); ouvrirModal('modalTypes'); }
function afficherListeTypesModal() {
    const cont = document.getElementById('listeTypesModalContainer'); if (!cont || !imagesParType) return;
    cont.innerHTML = Object.keys(imagesParType).map(k => {
        let t = imagesParType[k] || {};
        let nbAssoc = baseDonnees.filter(b => b && (b.typeRes || "").trim().toLowerCase() === k.trim().toLowerCase()).length;
        return '<div class="ligne-type-modal" data-key="' + escHTML(k) + '" style="display:flex; gap:8px; align-items:center; margin-bottom:8px; padding-bottom:6px; border-bottom:1px solid #eee; flex-wrap:wrap;">' +
            '<strong style="width:130px;">' + escHTML(k) + ' <small style="color:#64748b;">(' + nbAssoc + ')</small></strong>' +
            '<input type="text" class="t-emoji" value="' + escHTML(t.emoji || '') + '" placeholder="Émoji" style="width:65px; text-align:center;">' +
            '<input type="text" class="t-img" value="' + escHTML(t.img || '') + '" placeholder="URL image/logo..." style="flex:1; min-width:120px;">' +
            '<button type="button" class="btn-remove" style="padding:3px 7px;" onclick="supprimerTypeRessource(\'' + escJS(k) + '\')">🗑️</button>' +
        '</div>';
    }).join('');
}

function sauvegarderTousLesTypes() {
    document.querySelectorAll('.ligne-type-modal').forEach(div => {
        let k = div.getAttribute('data-key');
        if (k && imagesParType[k]) {
            imagesParType[k].emoji = (div.querySelector('.t-emoji')?.value || "").trim();
            imagesParType[k].img = (div.querySelector('.t-img')?.value || "").trim();
        }
    });
    setItemSafe(KEY_IMAGES, JSON.stringify(imagesParType));
    marquerModificationLocale(); declencherAutoSaveFirebase();
    majListeTypesSelect(); fermerModal('modalTypes'); afficherBase();
    showToast("✅ Types mis à jour !", "success");
}

// Suppression d'un type d'atelier + option de supprimer en lot TOUS les exercices/ateliers liés à ce type (ex: Jocatop)
function supprimerTypeRessource(nom) {
    let nbLies = baseDonnees.filter(b => b && (b.typeRes || "").trim().toLowerCase() === nom.trim().toLowerCase()).length;
    let msg = 'Supprimer le type "' + nom + '" ?';
    if (nbLies > 0) {
        msg += '\n\n⚠️ ' + nbLies + ' activité(s)/exercice(s) utilisent actuellement le type "' + nom + '" (par exemple : ' + baseDonnees.filter(b => b && (b.typeRes || "").trim().toLowerCase() === nom.trim().toLowerCase()).slice(0, 2).map(x => x.ressource).join(', ') + ').\n\nVoulez-vous AUSSI supprimer en lot ces ' + nbLies + ' exercice(s)/atelier(s) de votre base ?\n• OK = Supprimer le type ET les ' + nbLies + ' exercices associés\n• Annuler = Ne rien supprimer';
    } else if (!confirm(msg)) {
        return;
    }

    if (nbLies > 0 && !confirm(msg)) return;

    enregistrerSnapshotSecoursAuto(true);
    if (nbLies > 0) {
        baseDonnees = baseDonnees.filter(b => !b || (b.typeRes || "").trim().toLowerCase() !== nom.trim().toLowerCase());
        sauvegarderBase();
    }
    delete imagesParType[nom];
    setItemSafe(KEY_IMAGES, JSON.stringify(imagesParType));
    marquerModificationLocale(); declencherAutoSaveFirebase();
    majListeTypesSelect(); afficherListeTypesModal(); afficherBase();
    showToast("🗑️ Type « " + nom + " » supprimé" + (nbLies > 0 ? " ainsi que " + nbLies + " exercice(s) associé(s)" : "") + " !", "success");
}

function viderBase() {
    if (confirm("⚠️ Vider toute la base ? (Une sauvegarde automatique est conservée)")) {
        enregistrerSnapshotSecoursAuto(true);
        baseDonnees = [];
        postEditGlobal();
    }
}

function postEditGlobal() {
    trierBaseDonnees();
    sauvegarderBase();
    initialiserSelectsFormulaire();
    initNiveaux();
    afficherBase();
    if (typeof afficherInterfacePlansQuotidiens === 'function') afficherInterfacePlansQuotidiens();
}

function initialiserSelectsFormulaire() {
    let matieres = [...new Set([...MATIERES_DEFAUT_LISTE, ...baseDonnees.map(b => (b.matiere || "").trim()).filter(Boolean)])].sort((a, b) => nettoyerNomPourTri(a).localeCompare(nettoyerNomPourTri(b), 'fr'));
    let toutesSeqs = [...sequencesCustom];
    baseDonnees.forEach(b => extraireListeSequences(b.sequence).forEach(s => toutesSeqs.push(s)));
    let sequences = [...new Set(toutesSeqs.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    let toutesComps = [];
    baseDonnees.forEach(b => extraireListeCompetences(b.competence).forEach(c => toutesComps.push(c)));
    let competences = [...new Set(toutesComps)].sort((a, b) => a.localeCompare(b, 'fr'));

    let dlMat = document.getElementById('listeMatieresConnues'); if (dlMat) dlMat.innerHTML = matieres.map(m => '<option value="' + escHTML(m) + '">').join('');
    let dlSeq = document.getElementById('listeSequencesConnues'); if (dlSeq) dlSeq.innerHTML = sequences.map(s => '<option value="' + escHTML(s) + '">').join('');
    let dlComp = document.getElementById('listeCompetencesConnues'); if (dlComp) dlComp.innerHTML = competences.map(c => '<option value="' + escHTML(c) + '">').join('');
}
// ==========================================
// 8. ONGLET 5 : PROGRAMMATION ANNUELLE / PÉRIODES & ZONE DES PLANS QUOTIDIENS
// ==========================================
function getCleProgSequence(matiere, sequence) {
    return "SEQ||" + nettoyerCleFirebase(matiere) + "||" + nettoyerCleFirebase(sequence);
}

function extrairePeriodesArray(perRaw) {
    if (!perRaw) return [];
    if (Array.isArray(perRaw)) return PERIODES_LISTE.filter(p => perRaw.includes(p));
    let str = String(perRaw).toUpperCase();
    return PERIODES_LISTE.filter(p => str.includes(p));
}

function getPeriodesSequence(matiere, sequence) {
    if (!sequence || !sequence.trim()) return [];
    let cle = getCleProgSequence(matiere, sequence);
    let valProg = programmations[cle];
    if (valProg !== undefined && valProg !== "") return extrairePeriodesArray(valProg);
    let setP = new Set();
    baseDonnees.forEach(a => {
        if (!a) return;
        if (matiere && (a.matiere || "").trim() !== (matiere || "").trim()) return;
        if (activiteAppartientASequence(a, sequence)) {
            extrairePeriodesArray(programmations[a.id] || a.periode || "").forEach(p => setP.add(p));
        }
    });
    return PERIODES_LISTE.filter(p => setP.has(p));
}

function getPeriodesActivite(act) {
    if (!act) return [];
    let setP = new Set();
    extraireListeSequences(act.sequence).forEach(s => {
        getPeriodesSequence(act.matiere, s).forEach(p => setP.add(p));
    });
    if (setP.size === 0) extrairePeriodesArray(programmations[act.id] || act.periode || "").forEach(p => setP.add(p));
    return PERIODES_LISTE.filter(p => setP.has(p));
}

function getPeriodesActiviteTexte(act) {
    let arr = getPeriodesActivite(act);
    if (arr.length === 5) return "P1 à P5";
    return arr.length > 0 ? arr.join(', ') : "-";
}

function initProgFilters() {
    const selMat = document.getElementById('selectMatiereProg'); if (!selMat) return;
    let val = selMat.value || 'Toutes';
    selMat.innerHTML = ['Toutes', ...new Set(baseDonnees.map(b => (b.matiere || "").trim()).filter(Boolean))].map(m => '<option value="' + escHTML(m) + '">' + escHTML(m) + '</option>').join('');
    selMat.value = val;
}

function toggleProgSequence(matiere, sequence, per) {
    let actuelles = getPeriodesSequence(matiere, sequence);
    let nouvelles = [];
    if (per === 'TOUTES') nouvelles = (actuelles.length === PERIODES_LISTE.length) ? [] : [...PERIODES_LISTE];
    else nouvelles = actuelles.includes(per) ? actuelles.filter(p => p !== per) : PERIODES_LISTE.filter(p => actuelles.includes(p) || p === per);

    programmations[getCleProgSequence(matiere, sequence)] = nouvelles.join(', ');
    sauvegarderProgrammations();
    afficherProgrammation();
}

function assurerZonePlansQuotidiensDansPageProg() {
    let pageProg = document.getElementById('pageProg');
    if (!pageProg || document.getElementById('zonePlansQuotidiensParNiveau')) return;
    let div = document.createElement('div');
    div.id = 'zonePlansQuotidiensParNiveau';
    pageProg.appendChild(div);
}

function afficherProgrammation() {
    assurerZonePlansQuotidiensDansPageProg();
    afficherInterfacePlansQuotidiens();

    const cont = document.getElementById('contenuProgrammation'); if (!cont) return;
    let niv = document.getElementById('selectNiveauProg') ? document.getElementById('selectNiveauProg').value : 'Tous';
    let mat = document.getElementById('selectMatiereProg') ? document.getElementById('selectMatiereProg').value : 'Toutes';
    let perFiltre = document.getElementById('selectPeriodeProg') ? document.getElementById('selectPeriodeProg').value : 'Toutes';

    let groupesSeqMap = new Map();
    baseDonnees.forEach(a => {
        if (!a) return;
        if (niv !== 'Tous' && !(a.niveau || "").toUpperCase().includes(niv)) return;
        if (mat !== 'Toutes' && (a.matiere || "").trim() !== mat) return;
        extraireListeSequences(a.sequence).forEach(s => {
            let matClean = (a.matiere || "").trim();
            let cleGroupe = matClean + "||" + s;
            if (!groupesSeqMap.has(cleGroupe)) {
                groupesSeqMap.set(cleGroupe, { matiere: matClean, sequence: s, niveaux: new Set(), competences: new Set(), count: 0 });
            }
            let g = groupesSeqMap.get(cleGroupe);
            g.count++;
            (a.niveau || "").split(/[,/]+/).map(x => x.trim()).filter(Boolean).forEach(n => g.niveaux.add(n));
            extraireListeCompetences(a.competence).forEach(c => g.competences.add(c));
        });
    });

    let listeSeqs = Array.from(groupesSeqMap.values()).filter(g => {
        let pArr = getPeriodesSequence(g.matiere, g.sequence);
        if (perFiltre === 'Non_affecte') return pArr.length === 0;
        if (perFiltre !== 'Toutes') return pArr.includes(perFiltre);
        return true;
    }).sort((a, b) => nettoyerNomPourTri(a.matiere).localeCompare(nettoyerNomPourTri(b.matiere), 'fr') || a.sequence.localeCompare(b.sequence, 'fr'));

    if (listeSeqs.length === 0) {
        cont.innerHTML = '<div class="empty-state"><p>Aucune séquence trouvée pour ce filtre.</p></div>';
        return;
    }

    cont.innerHTML = '<table class="table-classique"><thead><tr><th>Niveau(x)</th><th>Matière</th><th>Séquence</th><th>Compétence(s)</th><th style="text-align:center;">Périodes</th></tr></thead><tbody>' +
        listeSeqs.map(g => {
            let pArr = getPeriodesSequence(g.matiere, g.sequence);
            let toutesCochees = pArr.length === PERIODES_LISTE.length;
            let coul = getCouleurMatiereBandeau(g.matiere);
            let btnsPeriodes = PERIODES_LISTE.map(per => '<button type="button" class="prog-pill ' + (pArr.includes(per) ? 'active' : '') + '" onclick="toggleProgSequence(\'' + escJS(g.matiere) + '\', \'' + escJS(g.sequence) + '\', \'' + per + '\')">' + per + '</button>').join('') +
                '<button type="button" class="prog-pill all-periods ' + (toutesCochees ? 'active' : '') + '" onclick="toggleProgSequence(\'' + escJS(g.matiere) + '\', \'' + escJS(g.sequence) + '\', \'TOUTES\')">🌟 Année</button>';
            return '<tr>' +
                '<td><strong>' + escHTML(Array.from(g.niveaux).join(', ')) + '</strong></td>' +
                '<td><span style="background:' + coul.bg + '; color:#fff; padding:2px 7px; border-radius:4px; font-size:11.5px; font-weight:bold;">' + escHTML(g.matiere) + '</span></td>' +
                '<td><strong>📑 ' + escHTML(g.sequence) + '</strong> <small>(' + g.count + ')</small></td>' +
                '<td>' + Array.from(g.competences).map(c => '<span style="background:#f1f5f9; border:1px solid #cbd5e1; border-radius:6px; padding:1px 6px; font-size:11px;">' + escHTML(c) + '</span>').join(' ') + '</td>' +
                '<td style="text-align:center;">' + btnsPeriodes + '</td>' +
            '</tr>';
        }).join('') + '</tbody></table>';
}

// ==========================================
// 8B. ÉTIQUETTES 3x8 (AVEC PLACEMENT SUR PLANCHE ENTAMÉE & CASES SAUTÉES), MATRICE & BILANS
// ==========================================
let panierEtiquettesIds = [];
let casesSauteesEtiquettes = new Set();
let indexDragEtiquette = null;

function initialiserStyleInteractifEtiquettes() {
    if (document.getElementById('styleInteractifPlancheEtiquettes')) return;
    let st = document.createElement('style');
    st.id = 'styleInteractifPlancheEtiquettes';
    st.innerHTML =
        '@media print {' +
        '  .etiquette-slot-vide { background: transparent !important; border: none !important; box-shadow: none !important; }' +
        '  .etiquette-slot-vide *, .etiq-overlay-actions { display: none !important; }' +
        '}' +
        '@media screen {' +
        '  .etiquette-item { position: relative; }' +
        '  .etiquette-item:hover .etiq-overlay-actions { opacity: 1 !important; }' +
        '  .etiquette-slot-vide { box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; user-select: none; padding: 4px; text-align: center; border-radius: 4px; }' +
        '  .etiquette-drag-over { outline: 2.5px dashed #8e44ad !important; }' +
        '}';
    document.head.appendChild(st);
}

function initialiserBarreFiltresEtiquettesAvancee() {
    initialiserStyleInteractifEtiquettes();
    let selMat = document.getElementById('selectMatiereEtiquettes'), selType = document.getElementById('selectTypeEtiquettes');
    if (!selMat || !selType) return;
    if (!document.getElementById('selectSequenceEtiquettes')) {
        let selSeq = document.createElement('select');
        selSeq.id = 'selectSequenceEtiquettes';
        selSeq.onchange = () => afficherResultatsRechercheEtiquettes();
        selMat.parentNode.insertBefore(selSeq, selType);
    }
    if (!document.getElementById('inputRechercheEtiquettes')) {
        let inpSearch = document.createElement('input');
        inpSearch.type = 'text'; inpSearch.id = 'inputRechercheEtiquettes';
        inpSearch.placeholder = '🔍 Rechercher un atelier...';
        inpSearch.oninput = () => afficherResultatsRechercheEtiquettes();
        selType.parentNode.insertBefore(inpSearch, selType.nextSibling);
    }
}

function getAteliersFiltresEtiquettes() {
    const niv = document.getElementById('selectNiveauEtiquettes')?.value || 'Tous';
    const mat = document.getElementById('selectMatiereEtiquettes')?.value || 'Toutes';
    const seq = document.getElementById('selectSequenceEtiquettes')?.value || 'Toutes';
    const typeF = document.getElementById('selectTypeEtiquettes')?.value || 'Tous';
    const q = (document.getElementById('inputRechercheEtiquettes')?.value || '').toLowerCase().trim();
    return baseDonnees.filter(a => {
        if (!a || estLeconProf(a)) return false;
        if (niv !== 'Tous' && !(a.niveau || "").toUpperCase().includes(niv)) return false;
        if (mat !== 'Toutes' && (a.matiere || "").trim() !== mat) return false;
        if (seq !== 'Toutes' && !activiteAppartientASequence(a, seq)) return false;
        if (typeF !== 'Tous' && (a.typeRes || "").trim() !== typeF) return false;
        if (q && !(((a.ressource || '') + ' ' + (a.sequence || '') + ' ' + (a.matiere || '')).toLowerCase().includes(q))) return false;
        return true;
    });
}

function afficherChoixEtiquettes() {
    initialiserBarreFiltresEtiquettesAvancee();
    const selMat = document.getElementById('selectMatiereEtiquettes');
    if (selMat) {
        let curMat = selMat.value || 'Toutes';
        let matsDispo = ['Toutes', ...new Set(baseDonnees.filter(b => b && !estLeconProf(b)).map(b => (b.matiere || "").trim()).filter(Boolean))];
        selMat.innerHTML = matsDispo.map(m => '<option value="' + escHTML(m) + '">' + (m === 'Toutes' ? 'Toutes les matières' : escHTML(m)) + '</option>').join('');
        if (matsDispo.includes(curMat)) selMat.value = curMat;
    }
    const selSeq = document.getElementById('selectSequenceEtiquettes');
    if (selSeq) {
        let curSeq = selSeq.value || 'Toutes';
        let seqs = [];
        baseDonnees.filter(b => b && !estLeconProf(b)).forEach(b => extraireListeSequences(b.sequence).forEach(s => seqs.push(s)));
        let seqsUnique = ['Toutes', ...new Set(seqs.filter(Boolean))].sort();
        selSeq.innerHTML = seqsUnique.map(s => '<option value="' + escHTML(s) + '">' + (s === 'Toutes' ? '📑 Toutes les séquences' : '📑 ' + escHTML(s)) + '</option>').join('');
        if (seqsUnique.includes(curSeq)) selSeq.value = curSeq;
    }
    afficherResultatsRechercheEtiquettes();
}

function toggleEtiquetteDansPanier(idAct) {
    let idx = panierEtiquettesIds.indexOf(idAct);
    if (idx > -1) panierEtiquettesIds.splice(idx, 1); else panierEtiquettesIds.push(idAct);
    afficherResultatsRechercheEtiquettes();
}
function retirerEtiquetteDuPanierIndex(idxPanier) {
    if (idxPanier >= 0 && idxPanier < panierEtiquettesIds.length) { panierEtiquettesIds.splice(idxPanier, 1); afficherResultatsRechercheEtiquettes(); }
}
function dupliquerEtiquetteDansPanier(idAct) { panierEtiquettesIds.push(idAct); afficherResultatsRechercheEtiquettes(); }
function viderPanierEtiquettes() { panierEtiquettesIds = []; afficherResultatsRechercheEtiquettes(); }
function cocherToutesEtiquettes(etat) {
    let listeFiltree = getAteliersFiltresEtiquettes();
    if (etat) listeFiltree.forEach(a => { if (!panierEtiquettesIds.includes(a.id)) panierEtiquettesIds.push(a.id); });
    else { let idsFiltres = new Set(listeFiltree.map(a => a.id)); panierEtiquettesIds = panierEtiquettesIds.filter(id => !idsFiltres.has(id)); }
    afficherResultatsRechercheEtiquettes();
}
function toggleCaseSauteeEtiquette(slotIdx) {
    if (casesSauteesEtiquettes.has(slotIdx)) casesSauteesEtiquettes.delete(slotIdx); else casesSauteesEtiquettes.add(slotIdx);
    afficherResultatsRechercheEtiquettes();
}
function definirPremiereCaseLibreEtiquettes(numCaseUnBased) {
    let n = Math.max(1, Math.min(200, parseInt(numCaseUnBased) || 1));
    casesSauteesEtiquettes.clear();
    for (let i = 0; i < n - 1; i++) casesSauteesEtiquettes.add(i);
    afficherResultatsRechercheEtiquettes();
}
function libererToutesCasesEtiquettes() { casesSauteesEtiquettes.clear(); afficherResultatsRechercheEtiquettes(); }
function demarrerDragEtiquette(ev, slotIdx) { indexDragEtiquette = slotIdx; if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move'; }
function survolerDropEtiquette(ev, el) { ev.preventDefault(); if (el) el.classList.add('etiquette-drag-over'); }
function quitterDropEtiquette(el) { if (el) el.classList.remove('etiquette-drag-over'); }
function deposerEtiquetteSurCase(ev, targetSlotIdx) {
    ev.preventDefault();
    document.querySelectorAll('.etiquette-drag-over').forEach(el => el.classList.remove('etiquette-drag-over'));
    if (indexDragEtiquette === null || indexDragEtiquette === targetSlotIdx) return;
    let mapping = construireGrillePlacementEtiquettes();
    let itemSrc = mapping.slots[indexDragEtiquette], itemDest = mapping.slots[targetSlotIdx];
    if (itemSrc && itemSrc.type === 'etiquette') {
        if (itemDest && itemDest.type === 'etiquette') {
            let tmp = panierEtiquettesIds[itemSrc.panierIdx];
            panierEtiquettesIds[itemSrc.panierIdx] = panierEtiquettesIds[itemDest.panierIdx];
            panierEtiquettesIds[itemDest.panierIdx] = tmp;
        } else {
            casesSauteesEtiquettes.add(indexDragEtiquette);
            casesSauteesEtiquettes.delete(targetSlotIdx);
        }
    }
    indexDragEtiquette = null;
    afficherResultatsRechercheEtiquettes();
}

function construireGrillePlacementEtiquettes() {
    let nbCols = parseInt(document.getElementById('etiqColsInput')?.value) || 3;
    let nbParPage = nbCols * 8;
    let maxSaute = casesSauteesEtiquettes.size > 0 ? Math.max(...Array.from(casesSauteesEtiquettes)) : -1;
    let slots = [], pIdx = 0, sIdx = 0;
    while (pIdx < panierEtiquettesIds.length || sIdx <= maxSaute || sIdx < nbParPage || (sIdx % nbParPage !== 0)) {
        if (casesSauteesEtiquettes.has(sIdx)) slots.push({ slotIdx: sIdx, type: 'saute' });
        else if (pIdx < panierEtiquettesIds.length) { slots.push({ slotIdx: sIdx, type: 'etiquette', idAct: panierEtiquettesIds[pIdx], panierIdx: pIdx }); pIdx++; }
        else slots.push({ slotIdx: sIdx, type: 'libre' });
        sIdx++;
        if (sIdx > 240) break;
    }
    return { slots, nbParPage, nbCols };
}

function afficherResultatsRechercheEtiquettes() {
    const cont = document.getElementById('listeChoixEtiquettes'); if (!cont) return;
    let liste = getAteliersFiltresEtiquettes(), nbSautees = casesSauteesEtiquettes.size;
    cont.innerHTML =
        '<div style="background:#fef9e7; border:2px solid #f39c12; border-radius:8px; padding:8px 12px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
            '<span style="font-size:12px; color:#7d6608;"><strong>🎯 Planche entamée :</strong> Cliquez sur les cases ci-dessous pour sauter celles déjà décollées.</span>' +
            '<div style="display:flex; gap:6px; align-items:center;">' +
                '<label style="font-size:12px; font-weight:bold;">Commencer case N° : <input type="number" min="1" max="100" value="' + (nbSautees + 1) + '" onchange="definirPremiereCaseLibreEtiquettes(this.value)" style="width:55px; text-align:center;"></label>' +
                (nbSautees > 0 ? '<button type="button" class="filter-btn" style="font-size:11px; padding:3px 8px;" onclick="libererToutesCasesEtiquettes()">🔄 Libérer (' + nbSautees + ')</button>' : '') +
            '</div>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(280px, 1fr)); gap:6px;">' +
            liste.map(a => {
                let rep = getRepereAtelierHtml(a, null, 16);
                let sel = panierEtiquettesIds.includes(a.id);
                return '<label style="display:flex; align-items:center; gap:6px; padding:5px 8px; border-radius:6px; background:' + (sel ? '#e8f8f5' : '#f8fafc') + '; border:' + (sel ? '2px solid #27ae60' : '1px solid #cbd5e1') + '; font-size:12px; cursor:pointer;">' +
                    '<input type="checkbox" ' + (sel ? 'checked' : '') + ' onchange="toggleEtiquetteDansPanier(\'' + a.id + '\')">' +
                    '<span><strong>[' + escHTML(a.niveau) + ']</strong> ' + (rep.codeTexte ? '<strong>' + escHTML(rep.codeTexte) + '</strong> — ' : '') + escHTML(a.ressource) + '</span>' +
                '</label>';
            }).join('') +
        '</div>';
    genererApercuEtiquettes();
}

function genererApercuEtiquettes() {
    initialiserStyleInteractifEtiquettes();
    const zone = document.getElementById('printEtiquettesContainer'); if (!zone) return;
    let wMm = parseFloat(document.getElementById('etiqLargeurInput')?.value) || 66;
    let hMm = parseFloat(document.getElementById('etiqHauteurInput')?.value) || 33.8;
    let fsPt = parseFloat(document.getElementById('etiqFontInput')?.value) || 10.5;
    let nbCols = parseInt(document.getElementById('etiqColsInput')?.value) || 3;
    let showBorder = document.getElementById('cbEtiqShowBorder') ? document.getElementById('cbEtiqShowBorder').checked : true;

    zone.style.gridTemplateColumns = "repeat(" + nbCols + ", " + wMm + "mm)";
    zone.style.gap = "0mm";

    let grille = construireGrillePlacementEtiquettes();
    zone.innerHTML = grille.slots.map(slot => {
        let numCase = slot.slotIdx + 1;
        if (slot.type === 'saute' || slot.type === 'libre') {
            let estS = (slot.type === 'saute');
            return '<div class="etiquette-item etiquette-slot-vide" onclick="toggleCaseSauteeEtiquette(' + slot.slotIdx + ')" ondragover="survolerDropEtiquette(event, this)" ondragleave="quitterDropEtiquette(this)" ondrop="deposerEtiquetteSurCase(event, ' + slot.slotIdx + ')" style="width:' + wMm + 'mm; height:' + hMm + 'mm; background:' + (estS ? '#fdedec' : '#fbfcfc') + '; border:1px dashed ' + (estS ? '#e74c3c' : '#cbd5e1') + '; color:' + (estS ? '#c0392b' : '#95a5a6') + ';">' +
                '<strong style="font-size:10.5px;">' + (estS ? '🚫 Case N° ' + numCase + ' sautée' : '⬜ Case N° ' + numCase + ' libre') + '</strong>' +
            '</div>';
        }
        let a = baseDonnees.find(b => b.id === slot.idAct); if (!a) return '';
        let coul = getCouleurMatiereBandeau(a.matiere), rep = getRepereAtelierHtml(a, null, Math.round(fsPt * 2));
        return '<div class="etiquette-item" draggable="true" ondragstart="demarrerDragEtiquette(event, ' + slot.slotIdx + ')" ondragover="survolerDropEtiquette(event, this)" ondragleave="quitterDropEtiquette(this)" ondrop="deposerEtiquetteSurCase(event, ' + slot.slotIdx + ')" style="width:' + wMm + 'mm; height:' + hMm + 'mm; background:' + rep.bg + ' !important; border:' + (showBorder ? '0.4mm solid ' + coul.bg : 'none') + '; font-size:' + fsPt + 'pt;">' +
            '<div class="etiq-overlay-actions no-print" style="opacity:0; position:absolute; top:2px; right:2px; display:flex; gap:2px; background:rgba(255,255,255,0.9); padding:1px 4px; border-radius:4px;">' +
                '<button type="button" onclick="event.stopPropagation(); toggleCaseSauteeEtiquette(' + slot.slotIdx + ')" style="border:none; background:#fef9e7; font-size:9.5px; cursor:pointer;">⏩</button>' +
                '<button type="button" onclick="event.stopPropagation(); retirerEtiquetteDuPanierIndex(' + slot.panierIdx + ')" style="border:none; background:#fdedec; font-size:9.5px; cursor:pointer;">✖</button>' +
            '</div>' +
            '<div style="background:' + coul.bg + ' !important; color:' + coul.text + ' !important; font-size:' + Math.max(7, fsPt - 2.5) + 'pt; font-weight:bold; padding:1px 5px; border-radius:3px; display:flex; justify-content:space-between;"><span>' + escHTML(a.matiere) + '</span><span>' + escHTML(a.niveau) + '</span></div>' +
            (rep.html ? '<div style="margin:1px 0;">' + rep.html + '</div>' : '') +
            '<div style="font-weight:bold; font-size:' + fsPt + 'pt;">' + escHTML(a.ressource) + '</div>' +
            '<div style="font-size:' + Math.max(6.5, fsPt - 2.5) + 'pt; color:#444;">' + escHTML(a.sequence || '') + '</div>' +
        '</div>';
    }).join('');
}

function lancerImpressionEtiquettes() {
    if (panierEtiquettesIds.length === 0) { showToast("⚠️ Sélectionnez au moins une étiquette.", "error"); return; }
    document.body.classList.remove('print-lecons-only');
    genererApercuEtiquettes();
    window.print();
}

function genererMatriceCompetences() {
    const cont = document.getElementById('conteneurMatrice'); if (!cont) return;
    let listeEl = getElevesTries(false);
    cont.innerHTML = '<div class="card-panel"><p>Le suivi est allégé sans validation individuelle par atelier : retrouvez vos points à retravailler dans l\'espace de notes par élève du Tableau de bord (' + listeEl.length + ' élèves actifs).</p></div>';
}

function genererBilanEleve() {
    const sel = document.getElementById('selectEleveBilan'), cont = document.getElementById('conteneurBilanEleve'); if (!sel || !cont) return;
    let idEl = sel.value || idEleveCourant;
    if (!idEl || !eleves[idEl]) { cont.innerHTML = '<div class="empty-state"><p>Sélectionnez un élève.</p></div>'; return; }
    let e = eleves[idEl]; assurerStructureEleve(e);
    let notesHtml = (e.notesATravailler || []).map(n =>
        '<li><strong>[' + escHTML(n.matiere) + ']</strong> ' + escHTML(n.texte) + ' <small>(' + escHTML(n.dateFR) + ')</small> ' + (n.resolu ? '✅' : '⏳') + '</li>'
    ).join('');
    cont.innerHTML = '<div class="card-panel"><h3>📋 Notes & suivi de ' + escHTML(e.nom) + ' (' + escHTML(e.niveau) + ' — ' + escHTML(getLabelParcoursNiveau(getNiveauParcoursEleve(e))) + ')</h3>' +
        '<ul>' + (notesHtml || '<li>Aucune note enregistrée.</li>') + '</ul></div>';
}

function exporterBilanEdulivret() {
    let idEl = document.getElementById('selectEleveBilan')?.value || idEleveCourant;
    if (!idEl || !eleves[idEl]) return;
    let e = eleves[idEl]; assurerStructureEleve(e);
    let lignes = ["SUIVI — " + e.nom.toUpperCase() + " (" + e.niveau + " - " + getLabelParcoursNiveau(getNiveauParcoursEleve(e)) + ")", ...(e.notesATravailler || []).map(n => "- [" + n.matiere + "] " + n.texte)];
    let zone = document.getElementById('zoneExportEdulivret'), ta = document.getElementById('textareaExportLSU');
    if (zone && ta) { zone.style.display = 'block'; ta.value = lignes.join('\n'); ta.select(); }
}

// ==========================================
// 9. NAVIGATION & INITIALISATION GLOBALE
// ==========================================
function changerOnglet(idPage, element) {
    document.body.classList.remove('print-lecons-only');
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    let targetPage = document.getElementById(idPage); if (targetPage) targetPage.classList.add('active'); if (element) element.classList.add('active');
    if (idPage === 'pageSuivi') { majListeEleves(); assurerZonePlansQuotidiensDansPageProg(); }
    if (idPage === 'pageImpression') { majListeEleves(); chargerConfigImpressionUI(); rafraichirFicheImpression(); }
    if (idPage === 'pageDashboard') { rafraichirDashboard(); }
    if (idPage === 'pageBase') { injecterChampsAvancesFormulaireSimple(); initNiveaux(); majSelectCouleursRapides(); verifierNiveauxCMFormSimple(); afficherBase(); }
    if (idPage === 'pageProg') { initProgFilters(); afficherProgrammation(); }
    if (idPage === 'pageEtiquettes') { afficherChoixEtiquettes(); }
    if (idPage === 'pageMatrice') { genererMatriceCompetences(); }
    if (idPage === 'pageBilan') { majListeEleves(); genererBilanEleve(); }
    if (idPage === 'pageSave') { calculTailleStockage(); afficherListeSnapshotsSecoursUI(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.addEventListener("DOMContentLoaded", function() {
    if (typeof assurerStructureProgPeriodes === 'function') assurerStructureProgPeriodes();
    assurerStructureConfigQuotidien();
    injecterChampsAvancesFormulaireSimple();
    assurerZonePlansQuotidiensDansPageProg();
    appliquerThemeVisuel(localStorage.getItem(KEY_THEME) || 'pastel');
    let inpMat = document.getElementById('inputMatiere');
    if (inpMat) inpMat.addEventListener('input', majCouleurAutoFormSimple);
    let selType = document.getElementById('selectTypeRessource');
    if (selType) selType.addEventListener('change', majCouleurAutoFormSimple);
    let selCoul = document.getElementById('selectCouleurRapide');
    if (selCoul) selCoul.addEventListener('change', () => majSymboleAutoFormSimple(false));
    let inpSym = document.getElementById('inputSymbole');
    if (inpSym) inpSym.addEventListener('input', function() {
        this.dataset.autoGenerated = (this.value.trim() === "" ? "true" : "false");
    });
    let inpMultiMat = document.getElementById('multiMatiere');
    if (inpMultiMat) inpMultiMat.addEventListener('input', majSymbolesAutoSaisieMultiple);
    verifierNiveauxCMFormSimple();
    renderTagsSequencesSimple();
    renderTagsCompetencesSimple();
    rafraichirToutApresImport();
    tenterConnexionAutoFirebase();
});
