"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, FileText, ChartNoAxesCombined, Megaphone,
  ClipboardList, Inbox, FileSignature, Activity, Bell, Settings,
  Menu, X, LogOut, Sun, Moon, ShieldCheck, CheckCircle2,
  AlertTriangle, AlertCircle, RefreshCw, Filter, Building2,
  UserRound, Plus, Pencil, Eye, Printer, PenLine, Trash2,
  Trophy, Mail, Phone, MapPin,
} from "lucide-react";

import "../../../css/admin.css";
import "../../../css/responsable.css";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"
).replace(/\/$/, "");

const THEME_KEY = "spat-responsable-theme";
const CONTRATS_URL = "/api/contrats";
const LISTE_URL = `${CONTRATS_URL}/responsable`;

const MENU = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard, href: "/dashboard/responsable" },
  { id: "appels", label: "Appels d'offres", icon: FileText, href: "/dashboard/responsable?menu=appels" },
  { id: "publication", label: "Publication", icon: Megaphone, href: "/dashboard/responsable?menu=publication" },
  { id: "critereevaluation", label: "Critères d'évaluation", icon: ClipboardList, href: "/dashboard/responsable/critereevaluation" },
  { id: "listetransmise", label: "Listes transmises", icon: Inbox, href: "/dashboard/responsable/listetransmise" },
  { id: "contrat", label: "Contrats", icon: FileSignature, href: "/dashboard/responsable/contrat" },
  { id: "suivi", label: "Suivi des marchés", icon: Activity, href: "/dashboard/responsable/suivimarche" },
  { id: "rapports", label: "Rapports", icon: ChartNoAxesCombined, href: "/dashboard/responsable?menu=rapports" },
];

const TYPES = {
  FOURNISSEUR: {
    cle: "fournisseurs",
    titre: "Contrat Fournisseur",
    sousTitre: "Fourniture de biens — entreprises",
    partie: "Fournisseur",
    vide: "Aucun fournisseur retenu pour cet appel d'offres.",
  },
  PRESTATAIRE: {
    cle: "prestataires",
    titre: "Contrat Prestataire",
    sousTitre: "Prestation de services — personnes physiques",
    partie: "Prestataire",
    vide: "Aucun prestataire retenu pour cet appel d'offres.",
  },
};

const FORM_VIDE = {
  objet: "",
  montant: "",
  typeDuree: "DETERMINEE",
  delaiValeur: "",
  delaiUnite: "JOUR",
  dateDebut: "",
  lieuExecution: "",
  clauses: "",
};

/* =========================================================
   API
========================================================= */

async function apiFetch(endpoint, options = {}) {
  let response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      "Impossible de contacter le backend. Vérifiez que Spring Boot fonctionne sur le port 8080."
    );
  }

  const raw = response.status === 204 ? "" : await response.text();
  let data = null;

  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = { message: raw };
    }
  }

  if (!response.ok) {
    let message;

    if (response.status === 401) {
      message = "Votre session a expiré. Veuillez vous reconnecter.";
    } else if (response.status === 403) {
      message = "Accès refusé. Seul le Responsable des marchés peut effectuer cette action.";
    } else {
      message =
        data?.message ||
        data?.detail ||
        data?.error ||
        `Erreur serveur (${response.status}).`;
    }

    const erreur = new Error(message);
    erreur.status = response.status;
    throw erreur;
  }

  return data;
}

/* =========================================================
   UTILITAIRES
========================================================= */

function extraireListe(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function nombreOuNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function versDateLocale(value) {
  if (!value) return null;

  if (Array.isArray(value)) {
    return new Date(value[0], (value[1] || 1) - 1, value[2] || 1);
  }

  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  const date = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = versDateLocale(value);

  return date
    ? date.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "—";
}

function formatDateLongue(value) {
  const date = versDateLocale(value);

  return date
    ? date.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "…………………";
}

function formatNote(value) {
  const n = nombreOuNull(value);

  return n === null
    ? "—"
    : n.toLocaleString("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
}

function formatDelai(d) {
  const type = String(d?.type || d?.typeContrat || "").toUpperCase();
  const typeDuree = String(d?.typeDuree || "").toUpperCase();

  if (type === "PRESTATAIRE" && typeDuree === "INDETERMINEE") {
    return "Durée indéterminée";
  }

  const v = Number(d?.delaiValeur) || 0;
  if (v <= 0) return "—";

  const unite = String(d?.delaiUnite || "JOUR").toUpperCase();

  if (unite === "MOIS") return `${v} mois`;
  if (unite === "ANNEE") return `${v} ${v > 1 ? "ans" : "an"}`;

  return `${v} ${v > 1 ? "jours" : "jour"}`;
}

function formatMontant(value) {
  const n = nombreOuNull(value);
  if (n === null) return "—";

  return `${n.toLocaleString("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} Ar`;
}

function echapper(texte) {
  return String(texte ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const initiale = (nom) =>
  String(nom || "?").trim().charAt(0).toUpperCase() || "?";

function StatusBadge({ tone = "neutral", label }) {
  return <span className={`spat-badge spat-badge-${tone}`}>{label}</span>;
}

function StatCard({ icon: Icon, label, value, detail, tone }) {
  return (
    <article className={`spat-stat-card ${tone ? `spat-tone-${tone}` : ""}`}>
      <div className="spat-stat-icon"><Icon size={22} /></div>
      <span className="spat-stat-label">{label}</span>
      <strong className="spat-stat-value">{value}</strong>
      <small className="spat-stat-detail">{detail}</small>
    </article>
  );
}

function normaliserLigne(s) {
  return {
    idOffre: s.idOffre,
    accuse: s.accuseDeReception || "",
    type: String(s.type || "").toUpperCase(),
    nom: s.nom || `Offre n° ${s.idOffre}`,
    adresse: s.adresse || "",
    nif: s.nif || "",
    stat: s.stat || "",
    email: s.email || "",
    telephone: s.telephone || "",
    rang: nombreOuNull(s.rang),
    note: nombreOuNull(s.note),
    contrat: s.contrat || null,
  };
}

function normaliserGroupes(data) {
  return extraireListe(data)
    .filter((g) => g && typeof g === "object")
    .map((g) => ({
      id: Number(g.idAppelOffre),
      reference: g.reference || `AO-${g.idAppelOffre}`,
      objet: g.objet || "Appel d'offres",
      lieu: g.lieuExecution || "",
      fournisseurs: (Array.isArray(g.fournisseurs) ? g.fournisseurs : []).map(normaliserLigne),
      prestataires: (Array.isArray(g.prestataires) ? g.prestataires : []).map(normaliserLigne),
    }))
    .filter((g) => Number.isFinite(g.id))
    .sort((a, b) => b.id - a.id);
}

/* =========================================================
   DOCUMENT DU CONTRAT
========================================================= */

function descriptionPartie(ligne, type) {
  const morceaux = [ligne.nom];

  if (type === "FOURNISSEUR") {
    if (ligne.adresse) morceaux.push(`entreprise dont le siège est situé à ${ligne.adresse}`);
    if (ligne.nif) morceaux.push(`NIF n° ${ligne.nif}`);
    if (ligne.stat) morceaux.push(`STAT n° ${ligne.stat}`);
  } else if (ligne.adresse) {
    morceaux.push(`demeurant à ${ligne.adresse}`);
  }

  return morceaux.join(", ");
}

function construireContrat({ type, ligne, contrat, groupe, responsable }) {
  const fournisseur = type === "FOURNISSEUR";
  const prestataireIndetermine =
    !fournisseur &&
    String(contrat.typeDuree || "").toUpperCase() === "INDETERMINEE";

  const nomPartie = fournisseur ? "le Fournisseur" : "le Prestataire";
  const montant = formatMontant(contrat.montant);
  const delai = formatDelai({ ...contrat, type });

  const lieu =
    contrat.lieuExecution ||
    groupe.lieu ||
    "le lieu indiqué par la SPAT";

  const debut = contrat.dateDebut
    ? `à compter du ${formatDateLongue(contrat.dateDebut)}`
    : "à compter de la notification du présent contrat";

  let descriptionDelai;

  if (fournisseur) {
    descriptionDelai = `dans un délai de ${delai}, ${debut}`;
  } else if (prestataireIndetermine) {
    descriptionDelai = `pour une durée indéterminée, ${debut}, sans date de fin fixée`;
  } else {
    descriptionDelai = `pour une durée de ${delai}, ${debut}${
      contrat.dateFin ? ` et jusqu'au ${formatDateLongue(contrat.dateFin)}` : ""
    }`;
  }

  const articles = fournisseur
    ? [
        {
          titre: "Objet du contrat",
          texte: `Le présent contrat a pour objet la fourniture suivante : ${contrat.objet}. Il est conclu à la suite de l'appel d'offres ${groupe.reference} dont l'offre du Fournisseur a été retenue.`,
        },
        {
          titre: "Documents contractuels",
          texte: `Font partie du contrat : le dossier d'appel d'offres ${groupe.reference}, l'offre technique et financière du Fournisseur (accusé de réception ${ligne.accuse || "—"}) et le présent contrat. En cas de contradiction, le présent contrat prévaut.`,
        },
        {
          titre: "Prix et modalités de paiement",
          texte: `Le montant du marché est fixé à ${montant}. Le paiement intervient après livraison complète et réception des fournitures par la SPAT, sur présentation d'une facture conforme.`,
        },
        {
          titre: "Délai et lieu de livraison",
          texte: `Le Fournisseur s'engage à livrer les fournitures dans un délai de ${delai}, ${debut}, à l'adresse suivante : ${lieu}.`,
        },
        {
          titre: "Conformité et garantie",
          texte: "Les fournitures doivent être neuves, conformes aux spécifications de l'offre retenue et exemptes de vice. La SPAT peut refuser toute fourniture non conforme ; le Fournisseur la remplace à ses frais dans les meilleurs délais.",
        },
        {
          titre: "Pénalités de retard",
          texte: "En cas de retard de livraison imputable au Fournisseur, une pénalité d'un millième (1/1000) du montant du marché est appliquée par jour de retard, dans la limite de 10 % de ce montant.",
        },
        {
          titre: "Résiliation",
          texte: "La SPAT peut résilier le contrat, après mise en demeure restée sans effet pendant quinze (15) jours, en cas de manquement grave du Fournisseur à ses obligations.",
        },
        {
          titre: "Litiges",
          texte: "Les parties recherchent un règlement amiable. À défaut, les tribunaux compétents de Toamasina sont seuls compétents.",
        },
      ]
    : [
        {
          titre: "Objet du contrat",
          texte: `Le présent contrat a pour objet la prestation de services suivante : ${contrat.objet}. Il est conclu à la suite de l'appel d'offres ${groupe.reference} dont l'offre du Prestataire a été retenue.`,
        },
        {
          titre: "Documents contractuels",
          texte: `Font partie du contrat : le dossier d'appel d'offres ${groupe.reference}, l'offre du Prestataire (accusé de réception ${ligne.accuse || "—"}) et le présent contrat. En cas de contradiction, le présent contrat prévaut.`,
        },
        {
          titre: "Rémunération et modalités de paiement",
          texte: `La rémunération du Prestataire est fixée à ${montant}. Elle est versée après exécution de la prestation et constat du service fait par la SPAT, sur présentation d'une facture ou d'une note d'honoraires.`,
        },
        {
          titre: "Durée et lieu d'exécution",
          texte: `Le Prestataire exécute la prestation ${descriptionDelai}, à l'adresse suivante : ${lieu}.`,
        },
        {
          titre: "Obligations du Prestataire",
          texte: "Le Prestataire exécute personnellement la mission avec diligence et professionnalisme, rend compte de son avancement à la SPAT et respecte la confidentialité des informations dont il a connaissance. Il ne peut sous-traiter la prestation sans l'accord écrit de la SPAT.",
        },
        {
          titre: "Indépendance",
          texte: "Le Prestataire exerce sa mission en toute indépendance : le présent contrat ne crée aucun lien de subordination ni contrat de travail avec la SPAT.",
        },
        {
          titre: "Pénalités de retard",
          texte: "En cas de retard d'exécution imputable au Prestataire, une pénalité d'un millième (1/1000) du montant du contrat est appliquée par jour de retard, dans la limite de 10 % de ce montant.",
        },
        {
          titre: "Résiliation",
          texte: "La SPAT peut résilier le contrat, après mise en demeure restée sans effet pendant quinze (15) jours, en cas de manquement grave du Prestataire à ses obligations.",
        },
        {
          titre: "Litiges",
          texte: "Les parties recherchent un règlement amiable. À défaut, les tribunaux compétents de Toamasina sont seuls compétents.",
        },
      ];

  if (contrat.clauses) {
    articles.push({
      titre: "Clauses particulières",
      texte: contrat.clauses,
    });
  }

  return {
    titre: fournisseur ? "CONTRAT DE FOURNITURE" : "CONTRAT DE PRESTATION DE SERVICES",
    numero: contrat.numero,
    partieSpat: `La Société du Port à gestion Autonome de Toamasina (SPAT), représentée par ${
      responsable || "le Responsable des marchés"
    }, Responsable des marchés, ci-après dénommée « la SPAT »,`,
    partieAutre: `${descriptionPartie(ligne, type)}, ci-après dénommé « ${nomPartie} ».`,
    articles,
    signataireSpat: responsable || "Le Responsable des marchés",
    signataireAutre: ligne.nom,
    nomPartie,
    dateFait: contrat.dateSignature
      ? formatDateLongue(contrat.dateSignature)
      : "…………………",
    signe: contrat.statut === "SIGNE",
  };
}

/* =========================================================
   STYLES
========================================================= */

const DOC_CSS = `
.ct-doc{font-family:"Times New Roman",Georgia,serif;color:#111;background:#fff;line-height:1.55;font-size:14px;padding:36px 44px}
.ct-doc h1{text-align:center;font-size:20px;letter-spacing:.04em;margin:0 0 4px}
.ct-doc .ct-doc-num{text-align:center;font-size:13px;margin-bottom:22px;color:#444}
.ct-doc .ct-doc-sous{font-weight:700;text-transform:uppercase;margin:18px 0 6px}
.ct-doc p{margin:0 0 8px;text-align:justify}
.ct-doc h3{font-size:14px;margin:14px 0 4px}
.ct-doc .ct-doc-sign{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:34px;text-align:center}
.ct-doc .ct-doc-sign strong{display:block;margin-bottom:60px}
.ct-doc .ct-doc-cachet{display:inline-block;border:2px solid #15803d;color:#15803d;padding:2px 10px;border-radius:4px;font-weight:700;font-size:12px;margin-bottom:10px}
@media print{body{margin:0}.ct-doc{padding:20mm}}
`;

const PAGE_CSS = `
.pg{--pg-card:#fff;--pg-line:#e3e9f3;--pg-text:#14213d;--pg-soft:#64748b;--pg-bg:#f5f8fd;color:var(--pg-text)}
.spat-dark-mode .pg{--pg-card:#151d30;--pg-line:#26324a;--pg-text:#e8eefb;--pg-soft:#93a1bd;--pg-bg:#1b2540}
.ct-toolbar{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:4px 0 18px;color:var(--pg-soft)}
.ct-toolbar select{min-width:280px;max-width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--pg-line);background:var(--pg-card);color:var(--pg-text);font-size:14px}
.ct-appel-info{background:var(--pg-card);border:1px solid var(--pg-line);border-radius:16px;padding:14px 18px;margin-bottom:18px}
.ct-appel-info strong{display:block;font-size:15px}
.ct-appel-info span{color:var(--pg-soft);font-size:13px}
.ct-split{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}
@media(max-width:1000px){.ct-split{grid-template-columns:1fr}}
.ct-col{--ct-accent:#2563eb;--ct-accent-bg:#eff6ff;background:var(--pg-card);border:1px solid var(--pg-line);border-radius:18px;overflow:hidden}
.ct-col-p{--ct-accent:#ea580c;--ct-accent-bg:#fff7ed}
.spat-dark-mode .ct-col{--ct-accent:#60a5fa;--ct-accent-bg:#172554}
.spat-dark-mode .ct-col-p{--ct-accent:#fb923c;--ct-accent-bg:#431407}
.ct-col-head{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid var(--pg-line);background:var(--ct-accent-bg)}
.ct-col-ico{width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--pg-card);color:var(--ct-accent)}
.ct-col-head h3{margin:0;font-size:16px}
.ct-col-head p{margin:2px 0 0;font-size:12.5px;color:var(--pg-soft)}
.ct-col-count{margin-left:auto;font-weight:700;font-size:13px;border-radius:999px;padding:4px 12px;background:var(--pg-card)}
.ct-col-body{padding:14px;display:flex;flex-direction:column;gap:12px}
.ct-empty{padding:26px 10px;text-align:center;color:var(--pg-soft);font-size:14px}
.ct-card{border:1px solid var(--pg-line);border-radius:14px;padding:14px;background:var(--pg-bg)}
.ct-card-top{display:flex;gap:10px;align-items:flex-start}
.ct-rang{flex:none;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:700;background:var(--pg-card);border:1px solid var(--pg-line)}
.ct-card h4{margin:0;font-size:15px}
.ct-note{margin-left:auto;font-size:12.5px;color:var(--pg-soft);white-space:nowrap}
.ct-infos{display:grid;gap:4px;margin:10px 0 0;font-size:13px;color:var(--pg-soft)}
.ct-infos div{display:flex;gap:6px;align-items:center}
.ct-contrat-box{margin-top:12px;padding-top:12px;border-top:1px dashed var(--pg-line)}
.ct-contrat-line{display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:13px;margin-bottom:10px}
.ct-actions{display:flex;gap:8px;flex-wrap:wrap}
.ct-delai{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ct-select{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid var(--pg-line);background:var(--pg-card);color:var(--pg-text);font:inherit}
.ct-info-duree{display:block;margin-top:8px;padding:10px 12px;border-radius:10px;background:var(--ct-accent-bg);color:var(--pg-text);font-size:13px;line-height:1.5}
.ct-paper{background:#e5e7eb;padding:14px;border-radius:12px;max-height:65vh;overflow:auto}
${DOC_CSS}
`;

/* =========================================================
   PAGE PRINCIPALE
========================================================= */

export default function ContratsPage() {
  const router = useRouter();
  const documentRef = useRef(null);

  const [user, setUser] = useState(null);
  const [brut, setBrut] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [occupe, setOccupe] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [modalError, setModalError] = useState("");
  const [appelId, setAppelId] = useState("");
  const [formulaire, setFormulaire] = useState(null);
  const [champs, setChamps] = useState(FORM_VIDE);
  const [apercu, setApercu] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [annee, setAnnee] = useState("");

  /* ---------- Thème ---------- */

  useEffect(() => {
    setAnnee(new Date().getFullYear());

    try {
      setDarkMode(localStorage.getItem(THEME_KEY) === "dark");
    } catch {
      setDarkMode(false);
    }

    setThemeReady(true);
  }, []);

  useEffect(() => {
    if (!themeReady) return;

    try {
      localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light");
    } catch {}
  }, [darkMode, themeReady]);

  /* ---------- Chargement ---------- */

  const chargerDonnees = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);

    setError("");

    try {
      const session = await apiFetch("/api/auth/session");

      if (session?.role !== "RESPONSABLE_MARCHES") {
        router.replace("/");
        return;
      }

      setUser(session);
      setBrut(extraireListe(await apiFetch(LISTE_URL)));
    } catch (err) {
      if (err?.status === 401) {
        router.replace("/");
        return;
      }

      setError(err.message || "Erreur lors du chargement des contrats.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  useEffect(() => {
    chargerDonnees(true);
  }, [chargerDonnees]);

  useEffect(() => {
    if (!successMessage) return undefined;
    const t = setTimeout(() => setSuccessMessage(""), 5000);
    return () => clearTimeout(t);
  }, [successMessage]);

  /* ---------- Données dérivées ---------- */

  const groupes = useMemo(() => normaliserGroupes(brut), [brut]);

  const groupe = useMemo(
    () => groupes.find((g) => String(g.id) === String(appelId)) || groupes[0] || null,
    [groupes, appelId]
  );

  const stats = useMemo(() => {
    let fournisseurs = 0;
    let prestataires = 0;
    let signes = 0;
    let sansContrat = 0;

    groupes.forEach((g) => {
      fournisseurs += g.fournisseurs.length;
      prestataires += g.prestataires.length;

      [...g.fournisseurs, ...g.prestataires].forEach((l) => {
        if (!l.contrat) sansContrat += 1;
        else if (l.contrat.statut === "SIGNE") signes += 1;
      });
    });

    return { fournisseurs, prestataires, signes, sansContrat };
  }, [groupes]);

  /* ---------- Gestion des erreurs ---------- */

  const gererErreur = (err, defaut) => {
    if (err?.status === 401) {
      router.replace("/");
      return;
    }
    setError(err.message || defaut);
  };

  /* ---------- Formulaire ---------- */

  const ouvrirFormulaire = (ligne) => {
    const c = ligne.contrat;
    const estPrestataire = ligne.type === "PRESTATAIRE";

    setChamps(
      c
        ? {
            objet: c.objet || "",
            montant: c.montant ?? "",
            typeDuree: String(c.typeDuree || "DETERMINEE").toUpperCase(),
            delaiValeur: c.delaiValeur ?? "",
            delaiUnite: c.delaiUnite || "JOUR",
            dateDebut: c.dateDebut || "",
            lieuExecution: c.lieuExecution || "",
            clauses: c.clauses || "",
          }
        : {
            ...FORM_VIDE,
            typeDuree: estPrestataire ? "DETERMINEE" : "DETERMINEE",
            objet: groupe?.objet || "",
            lieuExecution: groupe?.lieu || "",
          }
    );

    setError("");
    setModalError("");
    setFormulaire({ ligne, contrat: c });
  };

  const changerChamp = (nom) => (e) => {
    const valeur = e.target.value;

    setChamps((prev) => ({
      ...prev,
      [nom]: valeur,
      ...(nom === "typeDuree" && valeur === "INDETERMINEE"
        ? { delaiValeur: "", delaiUnite: "" }
        : {}),
      ...(nom === "typeDuree" && valeur === "DETERMINEE"
        ? { delaiValeur: "", delaiUnite: "JOUR" }
        : {}),
    }));
  };

  /* =========================================================
     ENREGISTREMENT CORRIGÉ
     - Prestataire indéterminé : délai et unité = null.
     - Prestataire déterminé : délai obligatoire.
     - Fournisseur : délai obligatoire.
  ========================================================= */

  const enregistrer = async (e) => {
    e.preventDefault();

    if (!formulaire || occupe) return;

    const { ligne, contrat } = formulaire;

    const estPrestataire = ligne.type === "PRESTATAIRE";
    const estFournisseur = ligne.type === "FOURNISSEUR";

    if (!estPrestataire && !estFournisseur) {
      setModalError("Le type de soumissionnaire est invalide.");
      return;
    }

    const typeDuree = estPrestataire
      ? String(champs.typeDuree || "").trim().toUpperCase()
      : null;

    const estIndeterminee =
      estPrestataire && typeDuree === "INDETERMINEE";

    const estDeterminee =
      estFournisseur ||
      (estPrestataire && typeDuree === "DETERMINEE");

    const montant = nombreOuNull(champs.montant);

    // Ne jamais convertir une durée vide en 0 pour une durée indéterminée.
    const delai = estDeterminee
      ? nombreOuNull(champs.delaiValeur)
      : null;

    const unite = estDeterminee
      ? String(champs.delaiUnite || "").trim().toUpperCase()
      : null;

    if (montant === null || montant <= 0) {
      setModalError("Saisissez un montant supérieur à 0.");
      return;
    }

    if (!String(champs.objet || "").trim()) {
      setModalError("Veuillez renseigner l'objet du contrat.");
      return;
    }

    if (estPrestataire && !champs.dateDebut) {
      setModalError("Veuillez renseigner la date de début du contrat.");
      return;
    }

    if (
      estPrestataire &&
      !["DETERMINEE", "INDETERMINEE"].includes(typeDuree)
    ) {
      setModalError("Veuillez choisir un type de durée valide.");
      return;
    }

    if (estDeterminee && (!Number.isInteger(delai) || delai <= 0)) {
      setModalError("Saisissez un délai d'exécution entier supérieur à 0.");
      return;
    }

    if (
      estDeterminee &&
      !["JOUR", "MOIS", "ANNEE"].includes(unite)
    ) {
      setModalError("Veuillez choisir une unité de durée valide.");
      return;
    }

    /*
      IMPORTANT :
      Pour une durée indéterminée, les trois valeurs ci-dessous
      sont envoyées explicitement à null.
    */
    const donnees = {
      objet: String(champs.objet || "").trim(),
      montant,
      typeDuree: estPrestataire ? typeDuree : null,
      delaiValeur: estIndeterminee ? null : delai,
      delaiUnite: estIndeterminee ? null : unite,
      dateDebut: champs.dateDebut || null,
      lieuExecution: String(champs.lieuExecution || "").trim(),
      clauses: String(champs.clauses || "").trim(),
    };

    setOccupe(`form-${ligne.idOffre}`);
    setModalError("");

    try {
      await apiFetch(
        contrat
          ? `${CONTRATS_URL}/${contrat.idContrat}`
          : `${CONTRATS_URL}/offre/${ligne.idOffre}`,
        {
          method: contrat ? "PUT" : "POST",
          body: JSON.stringify(donnees),
        }
      );

      setFormulaire(null);

      setSuccessMessage(
        contrat
          ? "Le contrat a été modifié."
          : `Le contrat de ${ligne.nom} a été établi.`
      );

      await chargerDonnees(false);
    } catch (err) {
      if (err?.status === 401) {
        router.replace("/");
        return;
      }

      setModalError(err.message || "Enregistrement impossible.");
    } finally {
      setOccupe("");
    }
  };

  /* ---------- Signature ---------- */

  const lancerSignature = async (ligne) => {
    setOccupe(`signer-${ligne.idOffre}`);
    setError("");

    try {
      await apiFetch(
        `${CONTRATS_URL}/${ligne.contrat.idContrat}/signer`,
        { method: "POST" }
      );

      setSuccessMessage(`Le contrat ${ligne.contrat.numero} a été signé.`);
      await chargerDonnees(false);
    } catch (err) {
      gererErreur(err, "Signature impossible.");
    } finally {
      setOccupe("");
    }
  };

  /* ---------- Suppression ---------- */

  const lancerSuppression = async (ligne) => {
    setOccupe(`suppr-${ligne.idOffre}`);
    setError("");

    try {
      await apiFetch(
        `${CONTRATS_URL}/${ligne.contrat.idContrat}`,
        { method: "DELETE" }
      );

      setSuccessMessage("Le contrat a été supprimé.");
      await chargerDonnees(false);
    } catch (err) {
      gererErreur(err, "Suppression impossible.");
    } finally {
      setOccupe("");
    }
  };

  const signer = (ligne) => {
    if (occupe) return;

    setConfirmState({
      title: "Signer ce contrat ?",
      message: `Contrat ${ligne.contrat.numero} avec ${ligne.nom}. Après signature, le contrat ne pourra plus être modifié ni supprimé.`,
      confirmLabel: "Signer",
      onConfirm: () => lancerSignature(ligne),
    });
  };

  const supprimer = (ligne) => {
    if (occupe) return;

    setConfirmState({
      title: "Supprimer ce contrat ?",
      message: `Le contrat ${ligne.contrat.numero} (brouillon) sera supprimé.`,
      confirmLabel: "Supprimer",
      danger: true,
      onConfirm: () => lancerSuppression(ligne),
    });
  };

  /* ---------- Impression ---------- */

  const imprimer = () => {
    if (!documentRef.current || !apercu) return;

    const fenetre = window.open("", "_blank", "width=900,height=1100");

    if (!fenetre) {
      setError("Autorisez les fenêtres pop-up pour imprimer le contrat.");
      return;
    }

    fenetre.document.write(
      `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${echapper(
        apercu.contrat.numero
      )}</title><style>${DOC_CSS}</style></head><body>${
        documentRef.current.outerHTML
      }</body></html>`
    );

    fenetre.document.close();
    fenetre.focus();

    setTimeout(() => fenetre.print(), 300);
  };

  /* ---------- Navigation ---------- */

  const naviguer = (item) => {
    setSidebarOpen(false);
    setNotificationOpen(false);

    if (item.id === "contrat") return;
    router.push(item.href);
  };

  const deconnexion = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {}

    router.replace("/");
  };

  /* ---------- Colonne fournisseurs / prestataires ---------- */

  const renderColonne = (type) => {
    const def = TYPES[type];
    const fournisseur = type === "FOURNISSEUR";
    const Icone = fournisseur ? Building2 : UserRound;
    const lignes = groupe ? groupe[def.cle] : [];

    return (
      <section className={`ct-col ${fournisseur ? "ct-col-f" : "ct-col-p"}`}>
        <div className="ct-col-head">
          <div className="ct-col-ico"><Icone size={22} /></div>

          <div>
            <h3>{def.titre}</h3>
            <p>{def.sousTitre}</p>
          </div>

          <span className="ct-col-count">{lignes.length}</span>
        </div>

        <div className="ct-col-body">
          {lignes.length === 0 && (
            <div className="ct-empty">{def.vide}</div>
          )}

          {lignes.map((ligne) => {
            const c = ligne.contrat;
            const signe = c?.statut === "SIGNE";
            const enCours = occupe.endsWith(`-${ligne.idOffre}`);

            return (
              <article className="ct-card" key={ligne.idOffre}>
                <div className="ct-card-top">
                  <div className="ct-rang">
                    {ligne.rang !== null ? ligne.rang : <Trophy size={16} />}
                  </div>

                  <div><h4>{ligne.nom}</h4></div>

                  <span className="ct-note">
                    Note : {formatNote(ligne.note)} / 20
                  </span>
                </div>

                <div className="ct-infos">
                  {fournisseur && (ligne.nif || ligne.stat) && (
                    <div>
                      <FileText size={14} />
                      {[
                        ligne.nif && `NIF ${ligne.nif}`,
                        ligne.stat && `STAT ${ligne.stat}`,
                      ].filter(Boolean).join(" • ")}
                    </div>
                  )}

                  {ligne.adresse && (
                    <div><MapPin size={14} />{ligne.adresse}</div>
                  )}

                  {ligne.email && (
                    <div><Mail size={14} />{ligne.email}</div>
                  )}

                  {ligne.telephone && (
                    <div><Phone size={14} />{ligne.telephone}</div>
                  )}
                </div>

                <div className="ct-contrat-box">
                  {!c && (
                    <>
                      <div className="ct-contrat-line">
                        <StatusBadge tone="danger" label="Aucun contrat" />
                      </div>

                      <div className="ct-actions">
                        <button
                          type="button"
                          className="spat-button spat-button-primary spat-button-sm"
                          onClick={() => ouvrirFormulaire(ligne)}
                          disabled={Boolean(occupe)}
                        >
                          <Plus size={15} />
                          Établir le contrat
                        </button>
                      </div>
                    </>
                  )}

                  {c && (
                    <>
                      <div className="ct-contrat-line">
                        <strong>{c.numero}</strong>

                        <StatusBadge
                          tone={signe ? "success" : "warning"}
                          label={
                            signe
                              ? `Signé le ${formatDate(c.dateSignature)}`
                              : "Brouillon"
                          }
                        />

                        <span>
                          {formatMontant(c.montant)} •{" "}
                          {formatDelai({ ...c, type: ligne.type })}
                          {ligne.type === "PRESTATAIRE" &&
                            String(c.typeDuree).toUpperCase() === "DETERMINEE" &&
                            c.dateFin && (
                              <> • Fin : {formatDate(c.dateFin)}</>
                            )}
                        </span>
                      </div>

                      <div className="ct-actions">
                        <button
                          type="button"
                          className="spat-button spat-button-secondary spat-button-sm"
                          onClick={() => setApercu({ ligne, contrat: c })}
                        >
                          <Eye size={15} />
                          Aperçu
                        </button>

                        {!signe && (
                          <>
                            <button
                              type="button"
                              className="spat-button spat-button-secondary spat-button-sm"
                              onClick={() => ouvrirFormulaire(ligne)}
                              disabled={enCours}
                            >
                              <Pencil size={15} />
                              Modifier
                            </button>

                            <button
                              type="button"
                              className="spat-button spat-button-success spat-button-sm"
                              onClick={() => signer(ligne)}
                              disabled={Boolean(occupe)}
                            >
                              <PenLine size={15} />
                              Signer
                            </button>

                            <button
                              type="button"
                              className="spat-button spat-button-outline-danger spat-button-sm"
                              onClick={() => supprimer(ligne)}
                              disabled={Boolean(occupe)}
                            >
                              <Trash2 size={15} />
                              Supprimer
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  };

  /* ---------- Chargement initial ---------- */

  if (loading) {
    return (
      <div className="spat-loading">
        <RefreshCw size={24} className="spat-spin" />
        Chargement des contrats...
      </div>
    );
  }

  const nomComplet = user?.nomComplet || "Responsable";

  const documentContrat = apercu
    ? construireContrat({
        type: apercu.ligne.type,
        ligne: apercu.ligne,
        contrat: apercu.contrat,
        groupe: groupe || { reference: "", lieu: "" },
        responsable: user?.nomComplet,
      })
    : null;

  const estPrestataireFormulaire =
    formulaire?.ligne?.type === "PRESTATAIRE";

  const dureePrestataireDeterminee =
    estPrestataireFormulaire &&
    String(champs.typeDuree || "").toUpperCase() === "DETERMINEE";

  const dureePrestataireIndeterminee =
    estPrestataireFormulaire &&
    String(champs.typeDuree || "").toUpperCase() === "INDETERMINEE";

  return (
    <div
      className={`spat-admin ${darkMode ? "spat-dark-mode" : ""}`}
      onClick={(event) => {
        if (!event.target.closest(".spat-settings-wrapper")) {
          setSettingsOpen(false);
        }

        if (!event.target.closest(".spat-notification-wrapper")) {
          setNotificationOpen(false);
        }
      }}
    >
      <style>{PAGE_CSS}</style>

      {sidebarOpen && (
        <button
          type="button"
          className="spat-sidebar-overlay"
          aria-label="Fermer le menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside className={`spat-sidebar ${sidebarOpen ? "spat-sidebar-open" : ""}`}>
        <div className="spat-brand">
          <div className="spat-brand-logo">
            <img src="/spat.png" alt="Logo SPAT" />
          </div>

          <div className="spat-brand-text">
            <strong>SPAT</strong>
            <span>Port de Toamasina</span>
          </div>

          <button
            type="button"
            className="spat-mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fermer"
          >
            <X size={21} />
          </button>
        </div>

        <div className="spat-sidebar-caption">MENU PRINCIPAL</div>

        <nav className="spat-nav">
          {MENU.map((item) => {
            const Icon = item.icon;

            return (
              <button
                type="button"
                key={item.id}
                className={`spat-nav-item ${item.id === "contrat" ? "spat-nav-active" : ""}`}
                onClick={() => naviguer(item)}
              >
                <Icon size={19} />
                <span>{item.label}</span>

                {item.id === "contrat" && stats.sansContrat > 0 && (
                  <span className="spat-nav-badge">{stats.sansContrat}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="spat-sidebar-bottom">
          <div className="spat-sidebar-help">
            <ShieldCheck size={22} />
            <div>
              <strong>Espace sécurisé</strong>
              <span>Responsable des marchés</span>
            </div>
          </div>
        </div>
      </aside>

      {/* CONTENU PRINCIPAL */}

      <main className="spat-main">
        <header className="spat-navbar">
          <div className="spat-navbar-left">
            <button
              type="button"
              className="spat-mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Ouvrir le menu"
            >
              <Menu size={22} />
            </button>

            <div>
              <div className="spat-breadcrumb">SPAT / Responsable</div>
              <h1>Contrats</h1>
            </div>
          </div>

          <div className="spat-navbar-right">
            <div className="spat-notification-wrapper">
              <button
                type="button"
                className="spat-notification-button"
                aria-label="Notifications"
                onClick={() => {
                  setNotificationOpen((v) => !v);
                  setSettingsOpen(false);
                }}
              >
                <Bell size={20} />
                {stats.sansContrat > 0 && (
                  <span className="spat-notification-dot" />
                )}
              </button>

              {notificationOpen && (
                <div className="spat-notification-panel">
                  <div className="spat-notification-heading">
                    <strong>
                      Notifications ({stats.sansContrat > 0 ? 1 : 0})
                    </strong>

                    <button
                      type="button"
                      onClick={() => setNotificationOpen(false)}
                      aria-label="Fermer"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {stats.sansContrat === 0 ? (
                    <div className="spat-notification-empty">
                      <CheckCircle2 size={21} />
                      <p>Aucune nouvelle notification.</p>
                    </div>
                  ) : (
                    <div className="spat-notification-list">
                      <div className="spat-notification-item">
                        <div className="spat-notification-icon">
                          <AlertTriangle size={18} />
                        </div>

                        <div className="spat-notification-body">
                          <strong>Contrats à établir</strong>
                          <p>
                            {stats.sansContrat} soumissionnaire(s) retenu(s) sans contrat.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    className="spat-notification-footer"
                    onClick={() => setNotificationOpen(false)}
                  >
                    Fermer
                  </button>
                </div>
              )}
            </div>

            <div className="spat-settings-wrapper">
              <button
                type="button"
                className="spat-settings-button"
                aria-label="Paramètres"
                onClick={() => {
                  setSettingsOpen((v) => !v);
                  setNotificationOpen(false);
                }}
              >
                <Settings size={20} />
              </button>

              {settingsOpen && (
                <div className="spat-settings-menu">
                  <div className="spat-settings-title">
                    <div className="spat-avatar">{initiale(nomComplet)}</div>

                    <div>
                      <strong>{nomComplet}</strong>
                      <span>Responsable des marchés</span>
                    </div>
                  </div>

                  <div className="spat-settings-divider" />

                  <button
                    type="button"
                    className="spat-settings-item spat-theme-toggle"
                    role="switch"
                    aria-checked={darkMode}
                    aria-label="Activer ou désactiver le mode sombre"
                    onClick={() => setDarkMode((v) => !v)}
                  >
                    {darkMode ? <Moon size={18} /> : <Sun size={18} />}
                    <span>Mode sombre</span>

                    <span className={`spat-switch ${darkMode ? "spat-switch-on" : ""}`}>
                      <span className="spat-switch-thumb" />
                    </span>
                  </button>

                  <div className="spat-settings-divider" />

                  <button
                    type="button"
                    className="spat-settings-item spat-settings-logout"
                    onClick={deconnexion}
                  >
                    <LogOut size={18} />
                    <span>Déconnexion</span>
                  </button>
                </div>
              )}
            </div>

            <div className="spat-profile">
              <div className="spat-avatar">{initiale(nomComplet)}</div>

              <div className="spat-profile-info">
                <strong>{nomComplet}</strong>
                <span>Responsable des marchés</span>
              </div>
            </div>
          </div>
        </header>

        <section className="spat-content">
          {error && (
            <div className="spat-alert spat-alert-error" role="alert">
              <AlertCircle size={19} />
              <span>{error}</span>
              <button type="button" onClick={() => setError("")}>
                <X size={17} />
              </button>
            </div>
          )}

          {successMessage && (
            <div className="spat-alert spat-alert-success" role="status">
              <CheckCircle2 size={19} />
              <span>{successMessage}</span>
              <button type="button" onClick={() => setSuccessMessage("")}>
                <X size={17} />
              </button>
            </div>
          )}

          <div className="spat-page-toolbar">
            <div>
              <h2>Contrats des soumissionnaires retenus</h2>
              <p>
                Établissez, signez et imprimez le contrat de chaque soumissionnaire
                publié : fournisseurs à gauche, prestataires à droite.
              </p>
            </div>

            <div className="spat-tools-right">
              <button
                type="button"
                className="spat-button spat-button-secondary"
                onClick={() => chargerDonnees(false)}
                disabled={refreshing}
              >
                <RefreshCw size={16} className={refreshing ? "spat-spin" : ""} />
                Actualiser
              </button>
            </div>
          </div>

          <div className="pg">
            <div className="spat-stats-grid">
              <StatCard
                icon={Building2}
                label="Fournisseurs retenus"
                value={stats.fournisseurs}
                detail="Contrats de fourniture"
              />

              <StatCard
                icon={UserRound}
                tone="warning"
                label="Prestataires retenus"
                value={stats.prestataires}
                detail="Contrats de prestation"
              />

              <StatCard
                icon={FileSignature}
                tone="danger"
                label="Contrats à établir"
                value={stats.sansContrat}
                detail="Soumissionnaires sans contrat"
              />

              <StatCard
                icon={CheckCircle2}
                tone="success"
                label="Contrats signés"
                value={stats.signes}
                detail="Tous appels confondus"
              />
            </div>

            {groupes.length === 0 ? (
              <section className="spat-panel">
                <div className="spat-empty">
                  <FileSignature size={32} />
                  <strong>Aucun résultat publié pour le moment</strong>
                  <p>
                    Publiez d'abord le résultat d'un appel d'offres dans « Listes transmises ».
                  </p>
                </div>
              </section>
            ) : (
              <>
                <div className="ct-toolbar">
                  <Filter size={17} />

                  <select
                    value={groupe ? String(groupe.id) : ""}
                    onChange={(e) => setAppelId(e.target.value)}
                  >
                    {groupes.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.reference} — {g.objet}
                      </option>
                    ))}
                  </select>
                </div>

                {groupe && (
                  <div className="ct-appel-info">
                    <strong>{groupe.reference} — {groupe.objet}</strong>
                    <span>
                      {groupe.lieu ? `Lieu d'exécution : ${groupe.lieu} • ` : ""}
                      {groupe.fournisseurs.length} fournisseur(s) •{" "}
                      {groupe.prestataires.length} prestataire(s)
                    </span>
                  </div>
                )}

                <div className="ct-split">
                  {renderColonne("FOURNISSEUR")}
                  {renderColonne("PRESTATAIRE")}
                </div>
              </>
            )}
          </div>

          <footer className="spat-footer">
            <span>© {annee} SPAT - Port de Toamasina</span>
            <span>Plateforme de gestion des appels d'offres</span>
          </footer>
        </section>
      </main>

      {/* FORMULAIRE DU CONTRAT */}

      {formulaire && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !occupe) {
              setFormulaire(null);
            }
          }}
        >
          <section
            className="spat-modal spat-modal-lg pg"
            role="dialog"
            aria-modal="true"
          >
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">CONTRAT</span>

                <h2>
                  {formulaire.contrat ? "Modifier" : "Établir"} le{" "}
                  {TYPES[formulaire.ligne.type]?.titre?.toLowerCase() || "contrat"}
                </h2>

                <p className="spat-muted">
                  {formulaire.ligne.nom} — {TYPES[formulaire.ligne.type]?.partie}
                </p>
              </div>

              <button
                type="button"
                className="spat-icon-button"
                onClick={() => setFormulaire(null)}
                disabled={Boolean(occupe)}
              >
                <X size={19} />
              </button>
            </div>

            {modalError && (
              <div className="spat-alert spat-alert-error" role="alert">
                <AlertCircle size={19} />
                <span>{modalError}</span>
              </div>
            )}

            <form className="spat-form" onSubmit={enregistrer}>
              <div className="spat-form-grid">
                <label className="spat-full">
                  Objet du contrat
                  <input
                    value={champs.objet}
                    onChange={changerChamp("objet")}
                    placeholder="Par défaut : objet de l'appel d'offres"
                    required
                  />
                </label>

                <label>
                  Montant (Ar)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={champs.montant}
                    onChange={changerChamp("montant")}
                  />
                </label>

                {estPrestataireFormulaire && (
                  <label>
                    Type de durée
                    <select
                      className="ct-select"
                      value={champs.typeDuree}
                      onChange={changerChamp("typeDuree")}
                      required
                    >
                      <option value="DETERMINEE">Durée déterminée</option>
                      <option value="INDETERMINEE">Durée indéterminée</option>
                    </select>
                  </label>
                )}

                <label>
                  Date de début
                  <input
                    type="date"
                    value={champs.dateDebut}
                    onChange={changerChamp("dateDebut")}
                    required={estPrestataireFormulaire}
                  />
                </label>

                {(!estPrestataireFormulaire || dureePrestataireDeterminee) && (
                  <div className="spat-full">
                    <label style={{ display: "block", marginBottom: 6 }}>
                      {estPrestataireFormulaire
                        ? "Durée du contrat"
                        : "Délai d'exécution"}
                    </label>

                    <div className="ct-delai">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        placeholder="Durée"
                        value={champs.delaiValeur}
                        onChange={changerChamp("delaiValeur")}
                      />

                      <select
                        className="ct-select"
                        aria-label="Unité du délai"
                        value={champs.delaiUnite}
                        onChange={changerChamp("delaiUnite")}
                        required
                      >
                        <option value="JOUR">Jour(s)</option>
                        <option value="MOIS">Mois</option>
                        <option value="ANNEE">Année(s)</option>
                      </select>
                    </div>
                  </div>
                )}

                {dureePrestataireIndeterminee && (
                  <div className="spat-full">
                    <div className="ct-info-duree">
                      <strong>Durée indéterminée</strong>
                      <p>
                        Le contrat commence à la date indiquée ci-dessus.
                        Aucune durée d'exécution ni date de fin ne sera fixée.
                      </p>
                    </div>
                  </div>
                )}

                <label className="spat-full">
                  Lieu d'exécution / livraison
                  <input
                    value={champs.lieuExecution}
                    onChange={changerChamp("lieuExecution")}
                  />
                </label>

                <label className="spat-full">
                  Clauses particulières
                  <textarea
                    rows={4}
                    value={champs.clauses}
                    onChange={changerChamp("clauses")}
                    placeholder="Facultatif"
                  />
                </label>
              </div>

              <div className="spat-modal-footer">
                <button
                  type="button"
                  className="spat-button spat-button-secondary"
                  onClick={() => setFormulaire(null)}
                  disabled={Boolean(occupe)}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="spat-button spat-button-primary"
                  disabled={Boolean(occupe)}
                >
                  {occupe ? (
                    <RefreshCw size={16} className="spat-spin" />
                  ) : (
                    <FileSignature size={16} />
                  )}

                  {occupe ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* APERÇU / IMPRESSION */}

      {apercu && documentContrat && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setApercu(null);
          }}
        >
          <section
            className="spat-modal spat-modal-lg pg"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: 860 }}
          >
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">APERÇU</span>
                <h2>{apercu.contrat.numero}</h2>
              </div>

              <div className="spat-tools-right">
                <button
                  type="button"
                  className="spat-button spat-button-secondary spat-button-sm"
                  onClick={imprimer}
                >
                  <Printer size={15} />
                  Imprimer
                </button>

                <button
                  type="button"
                  className="spat-icon-button"
                  onClick={() => setApercu(null)}
                >
                  <X size={19} />
                </button>
              </div>
            </div>

            <div className="ct-paper">
              <div className="ct-doc" ref={documentRef}>
                <h1>{documentContrat.titre}</h1>

                <div className="ct-doc-num">
                  N° {documentContrat.numero}
                </div>

                <div className="ct-doc-sous">Entre les soussignés</div>

                <p>{documentContrat.partieSpat}</p>
                <p>et</p>
                <p>{documentContrat.partieAutre}</p>
                <p>Il a été convenu et arrêté ce qui suit :</p>

                {documentContrat.articles.map((a, i) => (
                  <div key={`${a.titre}-${i}`}>
                    <h3>Article {i + 1} — {a.titre}</h3>
                    <p>{a.texte}</p>
                  </div>
                ))}

                <p style={{ marginTop: 18 }}>
                  Fait à Toamasina, le {documentContrat.dateFait}, en deux
                  exemplaires originaux.
                </p>

                <div className="ct-doc-sign">
                  <div>
                    {documentContrat.signe && (
                      <span className="ct-doc-cachet">SIGNÉ</span>
                    )}
                    <strong>Pour la SPAT</strong>
                    {documentContrat.signataireSpat}
                  </div>

                  <div>
                    {documentContrat.signe && (
                      <span className="ct-doc-cachet">SIGNÉ</span>
                    )}
                    <strong>Pour {documentContrat.nomPartie}</strong>
                    {documentContrat.signataireAutre}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* CONFIRMATION */}

      {confirmState && (
        <div
          className="spat-modal-overlay"
          style={{ zIndex: 1200 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmState(null);
          }}
        >
          <section
            className="spat-modal spat-modal-sm"
            role="alertdialog"
            aria-modal="true"
          >
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">CONFIRMATION</span>
                <h2>{confirmState.title}</h2>
              </div>
            </div>

            <p className="spat-confirm-text">{confirmState.message}</p>

            <div className="spat-modal-footer">
              <button
                type="button"
                className="spat-button spat-button-secondary"
                onClick={() => setConfirmState(null)}
              >
                Retour
              </button>

              <button
                type="button"
                className={`spat-button ${
                  confirmState.danger
                    ? "spat-button-danger"
                    : "spat-button-primary"
                }`}
                onClick={() => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  fn();
                }}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}