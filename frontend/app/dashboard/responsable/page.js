"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, FileText, ChartNoAxesCombined, Bell, Search,
  Plus, Pencil, Trash2, Eye, LogOut, Menu, X, RefreshCw, CheckCircle2, Clock,
  AlertTriangle, AlertCircle, Ban, FileCheck, ClipboardList, CalendarDays, Sun, Moon,
  ChevronRight, Filter, ArrowUpRight, Building2, TrendingUp, Send, Download,
  Megaphone, Check, ImagePlus, Inbox, FileSignature, Settings, ShieldCheck, Save, Activity,
} from "lucide-react";

// Même design que la page admin : admin.css + compléments
import "../../css/admin.css";
import "../../css/responsable.css";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/$/, "");

const MENU = [
  { id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard, description: "Vue d'ensemble de votre activité sur les marchés." },
  { id: "appels", label: "Appels d'offres", icon: FileText, description: "Créez, publiez et suivez les appels d'offres du SPAT." },
  { id: "publication", label: "Publication", icon: Megaphone, description: "Vérifiez les brouillons puis publiez-les." },
  { id: "critereevaluation", label: "Critères d'évaluation", icon: ClipboardList, description: "Définir les critères d'évaluation des offres." },
  { id: "listetransmise", label: "Listes transmises", icon: Inbox, description: "Listes transmises par les évaluateurs." },
  { id: "contrat", label: "Contrats", icon: FileSignature, description: "Gestion des contrats des marchés attribués." },
  { id: "suivi", label: "Suivi des marchés", icon: Activity, description: "Suivez l'avancement de chaque marché, de la préparation à l'attribution." },
  { id: "rapports", label: "Rapports", icon: ChartNoAxesCombined, description: "Vue synthétique des activités des appels d'offres." },
];

// La référence est saisie manuellement par le responsable.
const EMPTY_FORM = {
  reference: "", objet: "", description: "", lieuExecution: "", dateLimiteDepot: "",
};

const PIECE_VIDE = { nomPiece: "", description: "", obligatoire: true };

const MAX_PHOTOS = 10;
const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 Mo

const STATUS_COLORS = {
  PUBLIE: "#0284c7",
  BROUILLON: "#d97706",
  CLOTURE: "#8b5cf6",
  ATTRIBUE: "#16a34a",
  ANNULE: "#dc2626",
};

const STATUS_TONES = {
  BROUILLON: "warning",
  PUBLIE: "info",
  CLOTURE: "purple",
  ATTRIBUE: "success",
  ANNULE: "danger",
};

const ACTIONS = {
  publier: {
    label: "Publier",
    message: "Appel d'offres publié avec succès.",
    text: "Il sera visible par les soumissionnaires et publié automatiquement sur la page Facebook du SPAT.",
  },
  cloturer: {
    label: "Clôturer",
    message: "Appel d'offres clôturé avec succès.",
    text: "Les dépôts d'offres ne seront plus acceptés.",
  },
  annuler: {
    label: "Annuler",
    message: "Appel d'offres annulé avec succès.",
    text: "Cette action met fin à la procédure.",
    danger: true,
  },
  attribuer: {
    label: "Attribuer",
    message: "Appel d'offres attribué avec succès.",
    text: "Le marché sera marqué comme attribué.",
  },
};

/* ---------- UTILITAIRES ---------- */

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDateHeure(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function getStatusLabel(status) {
  const labels = {
    BROUILLON: "Brouillon", PUBLIE: "Publié", CLOTURE: "Clôturé", ATTRIBUE: "Attribué", ANNULE: "Annulé",
  };
  return labels[(status || "").toUpperCase()] || status || "Inconnu";
}

const getDateInputValue = (value) => (value ? String(value).slice(0, 16) : "");

const estEnRetard = (a) =>
  a.statut === "PUBLIE" && a.dateLimiteDepot && new Date(a.dateLimiteDepot) < new Date();

const initiale = (nom) => String(nom || "?").trim().charAt(0).toUpperCase() || "?";

/* ---------- SUIVI DES MARCHÉS ---------- */

const ETAPES = [
  { id: "BROUILLON", label: "Préparation" },
  { id: "PUBLIE", label: "Publié" },
  { id: "CLOTURE", label: "Clôturé" },
  { id: "ATTRIBUE", label: "Attribué" },
];

const statutDe = (a) => String(a?.statut || "").toUpperCase();

const enRetardSuivi = (a) => {
  if (statutDe(a) !== "PUBLIE" || !a.dateLimiteDepot) return false;
  const d = new Date(a.dateLimiteDepot);
  return !Number.isNaN(d.getTime()) && d < new Date();
};

function echeance(a) {
  const s = statutDe(a);
  const d = a.dateLimiteDepot ? new Date(a.dateLimiteDepot) : null;
  const j = d && !Number.isNaN(d.getTime()) ? Math.ceil((d.getTime() - Date.now()) / 86400000) : null;

  if (s === "ATTRIBUE") return { tone: "success", label: "Marché attribué" };
  if (s === "ANNULE") return { tone: "danger", label: "Procédure annulée" };
  if (s === "CLOTURE") return { tone: "purple", label: "À attribuer" };
  if (s === "BROUILLON") return { tone: "warning", label: "À publier" };
  if (j === null) return { tone: "neutral", label: "Sans date limite" };
  if (j < 0) return { tone: "danger", label: `Dépassée de ${Math.abs(j)} j` };
  if (j === 0) return { tone: "warning", label: "Dernier jour" };
  if (j <= 7) return { tone: "warning", label: `${j} j restant(s)` };
  return { tone: "info", label: `${j} j restants` };
}

function prochaineEtape(a) {
  const s = statutDe(a);
  if (s === "BROUILLON") return "Publier l'appel d'offres";
  if (s === "PUBLIE") return enRetardSuivi(a) ? "Clôturer les dépôts" : "Attendre la date limite";
  if (s === "CLOTURE") return "Évaluer puis attribuer le marché";
  if (s === "ATTRIBUE") return "Établir le contrat";
  return "Aucune, procédure terminée";
}

function Progression({ appel, grand = false }) {
  const s = statutDe(appel);
  const annule = s === "ANNULE";
  const index = annule ? -1 : ETAPES.findIndex((e) => e.id === s);

  return (
    <div className={`spat-steps ${grand ? "spat-timeline-lg" : ""} ${annule ? "is-cancelled" : ""} ${enRetardSuivi(appel) ? "is-late" : ""}`}>
      {ETAPES.map((etape, i) => {
        const etat = i < index || (i === index && s === "ATTRIBUE") ? "done" : i === index ? "current" : "";
        return (
          <div className={`spat-step ${etat}`} key={etape.id}>
            <i>{etat === "done" && <Check size={11} />}</i>
            {etape.label}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- COMPOSANTS D'AFFICHAGE ---------- */

function StatusBadge({ statut, label, tone }) {
  const t = tone || STATUS_TONES[(statut || "").toUpperCase()] || "neutral";
  return <span className={`spat-badge spat-badge-${t}`}>{label || getStatusLabel(statut)}</span>;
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

/* ---------- VÉRIFICATIONS AVANT PUBLICATION ---------- */

function analyserBrouillon(appel, comp) {
  const c = comp || {};

  const refOk = Boolean(String(appel.reference || "").trim());
  const dateOk = Boolean(appel.dateLimiteDepot) && new Date(appel.dateLimiteDepot) > new Date();
  const piecesConnues = typeof c.pieces === "number";
  const piecesOk = piecesConnues && c.pieces > 0;

  const verifs = [
    [refOk, refOk ? "Référence renseignée" : "Référence manquante : modifiez le dossier"],
    [dateOk, dateOk ? "Date limite dans le futur" : "Date limite dépassée : modifiez le dossier"],
    [
      piecesOk,
      !piecesConnues
        ? "Pièces requises : vérification impossible"
        : piecesOk
          ? `${c.pieces} pièce(s) requise(s)`
          : "Aucune pièce requise : modifiez le dossier",
    ],
  ];

  return { verifs, pret: verifs.every(([ok]) => ok) };
}

/* ---------- GRAPHIQUES ---------- */

function DonutChart({ segments, total }) {
  const R = 72;
  const C = 2 * Math.PI * R;
  let cumul = 0;

  return (
    <svg viewBox="0 0 200 200" className="spat-donut" role="img" aria-label="Répartition par statut">
      <circle cx="100" cy="100" r={R} fill="none" style={{ stroke: "var(--line)" }} strokeWidth="26" />

      {total > 0 &&
        segments.map((s) => {
          if (!s.value) return null;
          const len = (s.value / total) * C;
          const el = (
            <circle
              key={s.key}
              cx="100"
              cy="100"
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth="26"
              strokeDasharray={`${Math.max(len - 2, 0)} ${C - Math.max(len - 2, 0)}`}
              strokeDashoffset={-cumul}
              transform="rotate(-90 100 100)"
            >
              <title>{`${s.label} : ${s.value}`}</title>
            </circle>
          );
          cumul += len;
          return el;
        })}

      <text x="100" y="98" textAnchor="middle" className="spat-donut-total">{total}</text>
      <text x="100" y="120" textAnchor="middle" className="spat-donut-sub">appels</text>
    </svg>
  );
}

function ColumnChart({ data }) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="spat-columns">
      {data.map((d) => (
        <div className="spat-column" key={d.key || d.label}>
          <span className="spat-column-value">{d.value}</span>
          <div className="spat-column-track">
            <div
              className="spat-column-bar"
              style={{ height: `${(d.value / max) * 100}%`, ...(d.color ? { background: d.color } : {}) }}
            />
          </div>
          <span className="spat-column-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

function BarList({ data, emptyText }) {
  const max = Math.max(...data.map((d) => d.value), 1);

  if (data.length === 0) return <p className="spat-muted">{emptyText}</p>;

  return (
    <div className="spat-barlist">
      {data.map((d) => (
        <div key={d.label}>
          <div className="spat-barrow-head">
            <span>{d.label}</span>
            <strong>{d.value}</strong>
          </div>
          <div className="spat-bar-track">
            <div
              className="spat-bar-fill"
              style={{ width: `${(d.value / max) * 100}%`, ...(d.color ? { background: d.color } : {}) }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function Legend({ segments, total }) {
  return (
    <div className="spat-legend">
      {segments.map((s) => (
        <div className="spat-legend-row" key={s.key}>
          <i style={{ background: s.color }} />
          {s.label}
          <strong>{s.value}</strong>
          <small>{total ? Math.round((s.value / total) * 100) : 0}%</small>
        </div>
      ))}
    </div>
  );
}

/* ---------- PAGE RESPONSABLE ---------- */

export default function ResponsablePage() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [appels, setAppels] = useState([]);
  const [completude, setCompletude] = useState({});

  const [piecesForm, setPiecesForm] = useState([{ ...PIECE_VIDE }]);
  const [photosForm, setPhotosForm] = useState([]);
  const fileInputRef = useRef(null);
  const [editReady, setEditReady] = useState(true);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [activeMenu, setActiveMenu] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [darkMode, setDarkMode] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);

  const [maintenant, setMaintenant] = useState(null);

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const [suiviSearch, setSuiviSearch] = useState("");
  const [suiviFiltre, setSuiviFiltre] = useState("");
  const [suiviSelected, setSuiviSelected] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedAppel, setSelectedAppel] = useState(null);
  const [detailData, setDetailData] = useState({ loading: false, pieces: [], error: "" });

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [confirmState, setConfirmState] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const currentMenu = MENU.find((m) => m.id === activeMenu);

  useEffect(() => {
    setMaintenant(new Date());
  }, []);

  /* ----- API ----- */

  const apiFetch = useCallback(async (path, options = {}) => {
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        // Pour un FormData, le navigateur définit lui-même le Content-Type (avec le boundary).
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(options.headers || {}),
      },
    });

    if (response.status === 401) {
      router.replace("/");
      throw new Error("Votre session a expiré. Veuillez vous reconnecter.");
    }

    const text = await response.text();
    let data = null;

    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (response.status === 403) {
      throw new Error(
        (data && typeof data === "object" && data.message) ||
        "Vous n'avez pas l'autorisation d'effectuer cette action."
      );
    }

    if (!response.ok) {
      throw new Error(
        typeof data === "object" && data
          ? data.message || data.detail || data.error || "Une erreur est survenue."
          : data || "Une erreur est survenue."
      );
    }

    return data;
  }, [router]);

  const chargerPieces = useCallback(async (idAppel) => {
    const data = await apiFetch(`/api/pieces-requises/appel-offre/${idAppel}`);
    return Array.isArray(data) ? data : [];
  }, [apiFetch]);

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

      const appelsData = await apiFetch("/api/appel-offres");
      const liste = Array.isArray(appelsData) ? appelsData : [];
      setAppels(liste);

      const brouillons = liste.filter((a) => a.statut === "BROUILLON");
      const comp = {};

      await Promise.all(
        brouillons.map(async (a) => {
          try {
            comp[a.idAppelOffre] = { pieces: (await chargerPieces(a.idAppelOffre)).length };
          } catch {
            comp[a.idAppelOffre] = { pieces: null };
          }
        })
      );

      setCompletude(comp);
    } catch (err) {
      console.error(err);
      setError(err.message || "Impossible de charger les données.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiFetch, router, chargerPieces]);

  useEffect(() => {
    chargerDonnees(true);
  }, [chargerDonnees]);

  /* ----- MENU DEMANDÉ PAR L'URL (?menu=appels|publication|rapports) ----- */

  useEffect(() => {
    const menu = new URLSearchParams(window.location.search).get("menu");
    if (menu && ["appels", "publication", "suivi", "rapports"].includes(menu)) setActiveMenu(menu);
  }, []);

  /* ----- THÈME ----- */

  useEffect(() => {
    try {
      setDarkMode(localStorage.getItem("spat-responsable-theme") === "dark");
    } catch {
      setDarkMode(false);
    }
    setThemeReady(true);
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    try {
      localStorage.setItem("spat-responsable-theme", darkMode ? "dark" : "light");
    } catch {
      // Le thème fonctionne aussi sans stockage local.
    }
  }, [darkMode, themeReady]);

  useEffect(() => {
    if (!successMessage) return;
    const t = setTimeout(() => setSuccessMessage(""), 4500);
    return () => clearTimeout(t);
  }, [successMessage]);

  /* ----- DONNÉES CALCULÉES ----- */

  const notifications = useMemo(
    () =>
      appels.filter(estEnRetard).map((a) => ({
        id: a.idAppelOffre,
        title: "Date limite dépassée",
        message: a.objet,
      })),
    [appels]
  );

  const stats = useMemo(() => {
    const count = (s) => appels.filter((a) => String(a.statut || "").toUpperCase() === s).length;

    return {
      total: appels.length,
      brouillons: count("BROUILLON"),
      publies: count("PUBLIE"),
      clotures: count("CLOTURE"),
      attribues: count("ATTRIBUE"),
      annules: count("ANNULE"),
      enRetard: appels.filter(estEnRetard).length,
    };
  }, [appels]);

  const segments = useMemo(() => [
    { key: "PUBLIE", label: "Publiés", value: stats.publies, color: STATUS_COLORS.PUBLIE },
    { key: "BROUILLON", label: "Brouillons", value: stats.brouillons, color: STATUS_COLORS.BROUILLON },
    { key: "CLOTURE", label: "Clôturés", value: stats.clotures, color: STATUS_COLORS.CLOTURE },
    { key: "ATTRIBUE", label: "Attribués", value: stats.attribues, color: STATUS_COLORS.ATTRIBUE },
    { key: "ANNULE", label: "Annulés", value: stats.annules, color: STATUS_COLORS.ANNULE },
  ], [stats]);

  const parMois = useMemo(() => {
    if (!maintenant) return [];

    const mois = [];

    for (let i = 5; i >= 0; i--) {
      const date = new Date(maintenant.getFullYear(), maintenant.getMonth() - i, 1);

      mois.push({
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        label: date.toLocaleDateString("fr-FR", { month: "short" }),
        value: 0,
      });
    }

    appels.forEach((a) => {
      if (!a.dateLimiteDepot) return;

      const date = new Date(a.dateLimiteDepot);
      if (Number.isNaN(date.getTime())) return;

      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const trouve = mois.find((m) => m.key === key);

      if (trouve) trouve.value += 1;
    });

    return mois;
  }, [appels, maintenant]);

  const parLieu = useMemo(() => {
    const map = {};

    appels.forEach((a) => {
      const n = (a.lieuExecution || "").trim() || "Non renseigné";
      map[n] = (map[n] || 0) + 1;
    });

    return Object.entries(map)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [appels]);

  const filteredAppels = useMemo(
    () =>
      appels.filter((a) => {
        const texte = [a.reference, a.objet, a.description, a.lieuExecution].join(" ").toLowerCase();

        return (
          (!search || texte.includes(search.toLowerCase())) &&
          (!filterStatus || a.statut === filterStatus)
        );
      }),
    [appels, search, filterStatus]
  );

  const derniersAppels = useMemo(
    () => [...appels].sort((a, b) => b.idAppelOffre - a.idAppelOffre).slice(0, 5),
    [appels]
  );

  const aPublier = useMemo(() => appels.filter((a) => a.statut === "BROUILLON"), [appels]);
  const dejaPublies = useMemo(() => appels.filter((a) => a.statut === "PUBLIE"), [appels]);

  const suiviStats = useMemo(() => ({
    enCours: appels.filter((a) => statutDe(a) === "PUBLIE" && !enRetardSuivi(a)).length,
    retard: appels.filter(enRetardSuivi).length,
    aAttribuer: appels.filter((a) => statutDe(a) === "CLOTURE").length,
    attribues: appels.filter((a) => statutDe(a) === "ATTRIBUE").length,
  }), [appels]);

  // Les marchés à traiter d'abord : en retard, publiés, clôturés, brouillons, attribués, annulés
  const suiviListe = useMemo(() => {
    const q = suiviSearch.trim().toLowerCase();

    const poids = (a) => {
      if (enRetardSuivi(a)) return 0;
      const s = statutDe(a);
      return { PUBLIE: 1, CLOTURE: 2, BROUILLON: 3, ATTRIBUE: 4 }[s] ?? 5;
    };

    return appels
      .filter((a) => {
        const texte = [a.reference, a.objet, a.lieuExecution].join(" ").toLowerCase();
        if (q && !texte.includes(q)) return false;
        if (!suiviFiltre) return true;
        if (suiviFiltre === "RETARD") return enRetardSuivi(a);
        return statutDe(a) === suiviFiltre;
      })
      .sort((a, b) => poids(a) - poids(b) || Number(b.idAppelOffre) - Number(a.idAppelOffre));
  }, [appels, suiviSearch, suiviFiltre]);

  /* ----- FORMULAIRE ----- */

  const modifierChamp = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const viderPhotos = (liste) => {
    liste.forEach((p) => URL.revokeObjectURL(p.preview));
    setPhotosForm([]);
  };

  const choisirPhotos = (e) => {
    const fichiers = Array.from(e.target.files || []);
    e.target.value = ""; // permet de re-sélectionner le même fichier

    const erreurs = [];
    const valides = [];

    for (const f of fichiers) {
      if (!f.type.startsWith("image/")) {
        erreurs.push(`« ${f.name} » n'est pas une image.`);
      } else if (f.size > MAX_PHOTO_SIZE) {
        erreurs.push(`« ${f.name} » dépasse 5 Mo.`);
      } else {
        valides.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file: f,
          preview: URL.createObjectURL(f),
        });
      }
    }

    const place = Math.max(MAX_PHOTOS - photosForm.length, 0);

    if (valides.length > place) {
      valides.slice(place).forEach((p) => URL.revokeObjectURL(p.preview));
      erreurs.push(`Maximum ${MAX_PHOTOS} photos par appel d'offres.`);
    }

    setPhotosForm((prev) => [...prev, ...valides.slice(0, place)]);
    setModalError(erreurs.join(" "));
  };

  const retirerPhoto = (id) => {
    setPhotosForm((prev) => {
      const cible = prev.find((p) => p.id === id);
      if (cible) URL.revokeObjectURL(cible.preview);
      return prev.filter((p) => p.id !== id);
    });
  };

  const ouvrirCreation = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPiecesForm([{ ...PIECE_VIDE }]);
    viderPhotos(photosForm);
    setEditReady(true);
    setModalError("");
    setModalOpen(true);
  };

  const ouvrirModification = async (appel) => {
    setEditingId(appel.idAppelOffre);

    setForm({
      reference: appel.reference || "",
      objet: appel.objet || "",
      description: appel.description || "",
      lieuExecution: appel.lieuExecution || "",
      dateLimiteDepot: getDateInputValue(appel.dateLimiteDepot),
    });

    setPiecesForm([{ ...PIECE_VIDE }]);
    viderPhotos(photosForm);
    setModalError("");
    setEditReady(false);
    setModalOpen(true);

    try {
      const pieces = await chargerPieces(appel.idAppelOffre);

      setPiecesForm(
        pieces.length
          ? pieces.map((p) => ({
              idPiece: p.idPiece,
              nomPiece: p.nomPiece || "",
              description: p.description || "",
              obligatoire: p.obligatoire !== false,
            }))
          : [{ ...PIECE_VIDE }]
      );

      setEditReady(true);
    } catch (err) {
      setModalError(
        "Impossible de charger les pièces existantes (" +
        err.message +
        "). Fermez la fenêtre puis réessayez : l'enregistrement est bloqué pour éviter de perdre des données."
      );
    }
  };

  const ajouterPieceForm = () => {
    setPiecesForm((p) => [...p, { ...PIECE_VIDE }]);
  };

  const modifierPieceForm = (index, champ, valeur) => {
    setPiecesForm((p) => p.map((piece, i) => (i === index ? { ...piece, [champ]: valeur } : piece)));
  };

  const supprimerPieceForm = (index) => {
    setPiecesForm((p) => (p.length === 1 ? [{ ...PIECE_VIDE }] : p.filter((_, i) => i !== index)));
  };

  const fermerModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setPiecesForm([{ ...PIECE_VIDE }]);
    viderPhotos(photosForm);
    setEditReady(true);
    setModalError("");
  };

  const enregistrerAppel = async (event) => {
    event.preventDefault();

    if (!editReady) return;

    if (!form.reference.trim()) {
      return setModalError("Veuillez renseigner la référence de l'appel d'offres.");
    }

    if (!form.objet.trim()) {
      return setModalError("Veuillez renseigner l'objet de l'appel d'offres.");
    }

    if (!form.dateLimiteDepot) {
      return setModalError("Veuillez renseigner la date limite de dépôt.");
    }

    if (new Date(form.dateLimiteDepot) <= new Date()) {
      return setModalError("La date limite de dépôt doit être dans le futur.");
    }

    const piecesValides = piecesForm.filter((p) => p.nomPiece.trim());

    if (piecesForm.length > 1 && piecesForm.some((p) => !p.nomPiece.trim())) {
      return setModalError("Veuillez compléter ou supprimer chaque pièce requise vide.");
    }

    setSaving(true);
    setModalError("");

    const reference = form.reference.trim();

    const payload = {
      reference,
      objet: form.objet.trim(),
      description: form.description.trim(),
      lieuExecution: form.lieuExecution.trim(),
      dateLimiteDepot:
        form.dateLimiteDepot.length === 16 ? form.dateLimiteDepot + ":00" : form.dateLimiteDepot,
    };

    let idAppel = editingId;
    let creation = false;

    try {
      if (editingId) {
        await apiFetch(`/api/appel-offres/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        const cree = await apiFetch("/api/appel-offres", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        idAppel = cree?.idAppelOffre;
        creation = true;
      }

      if (!idAppel) {
        throw new Error("Le serveur n'a pas retourné l'identifiant de l'appel d'offres.");
      }

      // Remplacer les pièces existantes par celles du formulaire
      const anciennesPieces = await chargerPieces(idAppel);

      for (const p of anciennesPieces) {
        await apiFetch(`/api/pieces-requises/${p.idPiece}`, { method: "DELETE" });
      }

      for (const piece of piecesValides) {
        await apiFetch(`/api/pieces-requises/appel-offre/${idAppel}`, {
          method: "POST",
          body: JSON.stringify({
            nomPiece: piece.nomPiece.trim(),
            description: piece.description?.trim() || null,
            obligatoire: !!piece.obligatoire,
          }),
        });
      }

      // Envoi des photos une par une (celles déjà envoyées sont retirées de la liste)
      for (const photo of photosForm) {
        const fd = new FormData();
        fd.append("file", photo.file);

        await apiFetch(`/api/appel-offres/${idAppel}/photos`, { method: "POST", body: fd });

        URL.revokeObjectURL(photo.preview);
        setPhotosForm((prev) => prev.filter((p) => p.id !== photo.id));
      }

      setSuccessMessage(
        editingId
          ? "Appel d'offres modifié avec succès."
          : `Appel d'offres ${reference} créé (statut Brouillon).`
      );

      setModalOpen(false);
      setForm(EMPTY_FORM);
      setPiecesForm([{ ...PIECE_VIDE }]);
      setEditingId(null);

      await chargerDonnees(false);
    } catch (err) {
      if (idAppel && creation) {
        setEditingId(idAppel);

        setModalError(
          `L'appel d'offres ${reference} a été créé en brouillon, mais la suite de l'enregistrement (pièces/photos) a échoué : ${err.message}. Cliquez de nouveau sur « Enregistrer » pour réessayer.`
        );

        chargerDonnees(false);
      } else {
        setModalError(err.message || "Une erreur est survenue pendant l'enregistrement.");
      }
    } finally {
      setSaving(false);
    }
  };

  /* ----- ACTIONS ----- */

  const demanderConfirmation = (config) => {
    setConfirmState(config);
  };

  const controlerPublication = async (appel) => {
    if (!String(appel.reference || "").trim()) {
      return "La référence est obligatoire : modifiez le dossier avant de publier.";
    }

    if (!appel.dateLimiteDepot || new Date(appel.dateLimiteDepot) <= new Date()) {
      return "La date limite de dépôt est dépassée : modifiez le dossier avant de publier.";
    }

    const pieces = await chargerPieces(appel.idAppelOffre);

    if (!pieces.length) {
      return "Ajoutez au moins une pièce requise avant de publier (bouton Modifier).";
    }

    return "";
  };

  const executerAction = async (appel, action) => {
    const cfg = ACTIONS[action];

    if (!cfg) return;

    if (action === "publier") {
      setError("");
      setBusyId(appel.idAppelOffre);

      try {
        const probleme = await controlerPublication(appel);

        if (probleme) {
          setError(probleme);
          return;
        }
      } catch (err) {
        setError("Vérification impossible : " + err.message);
        return;
      } finally {
        setBusyId(null);
      }
    }

    demanderConfirmation({
      title: `${cfg.label} cet appel d'offres ?`,
      message: `« ${appel.objet} ». ${cfg.text}`,
      confirmLabel: cfg.label,
      danger: cfg.danger,

      onConfirm: async () => {
        setError("");
        setBusyId(appel.idAppelOffre);

        try {
          const resultat = await apiFetch(
            `/api/appel-offres/${appel.idAppelOffre}/${action}`,
            { method: "PATCH" }
          );

          // Recharger d'abord : chargerDonnees() efface le message d'erreur.
          await chargerDonnees(false);

          if (action === "publier") {
            // Le backend publie automatiquement sur Facebook et renvoie le résultat.
            const fb = resultat?.facebook;

            if (fb?.success) {
              setSuccessMessage("Appel d'offres publié et diffusé sur Facebook.");
            } else {
              setSuccessMessage("Appel d'offres publié dans SPAT.");
              setError(
                "Publication Facebook non effectuée : " +
                (fb?.message || "réponse inattendue du serveur.") +
                " Utilisez le bouton « Facebook » de la carte pour réessayer."
              );
            }
          } else {
            setSuccessMessage(cfg.message);
          }
        } catch (err) {
          setError(err.message);
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const supprimerAppel = (appel) => {
    demanderConfirmation({
      title: "Supprimer totalement cet appel d'offres ?",
      message: `« ${appel.objet} » sera supprimé définitivement, avec ses offres déposées, notes, validations, contrats et fichiers. Cette action est irréversible.`,
      confirmLabel: "Supprimer définitivement",
      danger: true,

      onConfirm: async () => {
        setError("");
        setBusyId(appel.idAppelOffre);

        try {
          await apiFetch(`/api/appel-offres/${appel.idAppelOffre}`, { method: "DELETE" });

          await chargerDonnees(false);
          setSuccessMessage("Appel d'offres supprimé avec succès.");
        } catch (err) {
          setError(err.message);
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  // Re-publier (ou réessayer) un appel déjà publié sur la page Facebook
  const republierFacebook = (appel) => {
    demanderConfirmation({
      title: "Publier sur Facebook ?",
      message: `« ${appel.objet} » sera publié sur la page Facebook du SPAT (un nouveau post sera créé).`,
      confirmLabel: "Publier sur Facebook",

      onConfirm: async () => {
        setError("");
        setBusyId(appel.idAppelOffre);

        try {
          await apiFetch("/api/social/facebook/publish", {
            method: "POST",
            body: JSON.stringify({ idAppelOffre: appel.idAppelOffre }),
          });

          setSuccessMessage("Publication Facebook effectuée avec succès.");
        } catch (err) {
          setError(err.message);
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const afficherDetail = async (appel) => {
    setSelectedAppel(appel);
    setDetailOpen(true);
    setDetailData({ loading: true, pieces: [], error: "" });

    try {
      const pieces = await chargerPieces(appel.idAppelOffre);
      setDetailData({ loading: false, pieces, error: "" });
    } catch (err) {
      setDetailData({ loading: false, pieces: [], error: err.message });
    }
  };

  const deconnexion = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch (err) {
      console.error(err);
    } finally {
      router.replace("/");
    }
  };

  const exporterCSV = () => {
    const lignes = [
      ["Référence", "Objet", "Statut", "Date limite", "Lieu"],
      ...filteredAppels.map((a) => [
        a.reference || "",
        a.objet || "",
        getStatusLabel(a.statut),
        formatDate(a.dateLimiteDepot),
        a.lieuExecution || "",
      ]),
    ];

    const csv = lignes
      .map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "appels-offres-spat.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const exporterSuiviCSV = () => {
    const lignes = [
      ["Référence", "Objet", "Lieu", "Statut", "Publié le", "Date limite", "Échéance"],
      ...suiviListe.map((a) => [
        a.reference || "",
        a.objet || "",
        a.lieuExecution || "",
        getStatusLabel(a.statut),
        formatDate(a.datePublication),
        formatDate(a.dateLimiteDepot),
        echeance(a).label,
      ]),
    ];

    const csv = lignes.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "suivi-marches-spat.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const naviguer = (item) => {
    setSidebarOpen(false);
    setNotificationOpen(false);

    if (item.id === "critereevaluation") return router.push("/dashboard/responsable/critereevaluation");
    if (item.id === "listetransmise") return router.push("/dashboard/responsable/listetransmise");
    if (item.id === "contrat") return router.push("/dashboard/responsable/contrat");

    setActiveMenu(item.id);
  };

  const allerVers = (id) => {
    setActiveMenu(id);
    setNotificationOpen(false);
    setSidebarOpen(false);
  };

  /* ----- RENDU ----- */

  if (loading) {
    return (
      <div className="spat-loading">
        <RefreshCw size={24} className="spat-spin" />
        Chargement de votre espace SPAT...
      </div>
    );
  }

  const premierNom = user?.nomComplet?.split(" ")[0] || "Responsable";
  const nomComplet = user?.nomComplet || "Responsable";

  const renderActionsLigne = (appel) => (
    <div className="spat-row-actions">
      <button type="button" className="spat-icon-button spat-edit-button" title="Détails" onClick={() => afficherDetail(appel)}>
        <Eye size={16} />
      </button>

      {appel.statut === "BROUILLON" && (
        <>
          <button type="button" className="spat-icon-button spat-edit-button" title="Modifier" onClick={() => ouvrirModification(appel)}>
            <Pencil size={16} />
          </button>
          <button type="button" className="spat-icon-button spat-ok-button" title="Publier" onClick={() => executerAction(appel, "publier")}>
            <Send size={16} />
          </button>
        </>
      )}

      {appel.statut === "PUBLIE" && (
        <>
          <button type="button" className="spat-icon-button spat-ok-button" title="Clôturer" onClick={() => executerAction(appel, "cloturer")}>
            <CheckCircle2 size={16} />
          </button>
          <button type="button" className="spat-icon-button spat-delete-button" title="Annuler" onClick={() => executerAction(appel, "annuler")}>
            <Ban size={16} />
          </button>
        </>
      )}

      {appel.statut === "CLOTURE" && (
        <button type="button" className="spat-icon-button spat-ok-button" title="Attribuer" onClick={() => executerAction(appel, "attribuer")}>
          <FileCheck size={16} />
        </button>
      )}

      {/* Supprimer : disponible pour TOUS les statuts */}
      <button type="button" className="spat-icon-button spat-delete-button" title="Supprimer" onClick={() => supprimerAppel(appel)}>
        <Trash2 size={16} />
      </button>
    </div>
  );

  return (
    <div
      className={`spat-admin ${darkMode ? "spat-dark-mode" : ""}`}
      onClick={(event) => {
        if (!event.target.closest(".spat-settings-wrapper")) setSettingsOpen(false);
        if (!event.target.closest(".spat-notification-wrapper")) setNotificationOpen(false);
      }}
    >
      {sidebarOpen && (
        <button
          type="button"
          className="spat-sidebar-overlay"
          aria-label="Fermer le menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ===================== SIDEBAR ===================== */}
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
                className={`spat-nav-item ${activeMenu === item.id ? "spat-nav-active" : ""}`}
                onClick={() => naviguer(item)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.id === "publication" && aPublier.length > 0 && (
                  <span className="spat-nav-badge">{aPublier.length}</span>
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

      {/* ===================== PRINCIPAL ===================== */}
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
              <h1>{currentMenu?.label || "Tableau de bord"}</h1>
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
                {notifications.length > 0 && <span className="spat-notification-dot" />}
              </button>

              {notificationOpen && (
                <div className="spat-notification-panel">
                  <div className="spat-notification-heading">
                    <strong>Notifications ({notifications.length})</strong>
                    <button type="button" onClick={() => setNotificationOpen(false)} aria-label="Fermer">
                      <X size={16} />
                    </button>
                  </div>

                  {notifications.length === 0 ? (
                    <div className="spat-notification-empty">
                      <CheckCircle2 size={21} />
                      <p>Aucune nouvelle notification.</p>
                    </div>
                  ) : (
                    <div className="spat-notification-list">
                      {notifications.map((n) => (
                        <div className="spat-notification-item" key={n.id}>
                          <div className="spat-notification-icon">
                            <AlertTriangle size={18} />
                          </div>
                          <div className="spat-notification-body">
                            <strong>{n.title}</strong>
                            <p>{n.message}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    className="spat-notification-footer"
                    onClick={() => allerVers("suivi")}
                  >
                    Ouvrir le suivi des marchés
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

                  <button type="button" className="spat-settings-item spat-settings-logout" onClick={deconnexion}>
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
              <button type="button" onClick={() => setError("")}><X size={17} /></button>
            </div>
          )}

          {successMessage && (
            <div className="spat-alert spat-alert-success" role="status">
              <CheckCircle2 size={19} />
              <span>{successMessage}</span>
              <button type="button" onClick={() => setSuccessMessage("")}><X size={17} /></button>
            </div>
          )}

          <div className="spat-page-toolbar">
            <div>
              <h2>{currentMenu?.label || "Tableau de bord"}</h2>
              <p>{currentMenu?.description}</p>
            </div>
            <div className="spat-tools-right">
              {(activeMenu === "appels" || activeMenu === "publication") && (
                <button type="button" className="spat-button spat-button-primary" onClick={ouvrirCreation}>
                  <Plus size={18} /> Créer un appel
                </button>
              )}
              {activeMenu === "suivi" && (
                <button type="button" className="spat-button spat-button-secondary" onClick={exporterSuiviCSV}>
                  <Download size={16} /> Exporter
                </button>
              )}
              {activeMenu === "rapports" && (
                <button type="button" className="spat-button spat-button-secondary" onClick={exporterCSV}>
                  <Download size={16} /> Exporter les données
                </button>
              )}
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

          {/* ===================== TABLEAU DE BORD ===================== */}
          {activeMenu === "dashboard" && (
            <>
              <div className="spat-welcome">
                <div>
                  <span className="spat-welcome-label">ESPACE PROFESSIONNEL SPAT</span>
                  <h2>Bonjour, {premierNom} !</h2>
                  <p>
                    {aPublier.length > 0
                      ? `${aPublier.length} brouillon(s) attendent d'être publiés.`
                      : "Pilotez vos appels d'offres et assurez le suivi des marchés."}
                  </p>
                  <div className="spat-welcome-actions">
                    <button type="button" className="spat-button spat-button-light" onClick={ouvrirCreation}>
                      <Plus size={18} /> Nouvel appel d'offres
                    </button>
                    {aPublier.length > 0 && (
                      <button type="button" className="spat-button spat-button-glass" onClick={() => setActiveMenu("publication")}>
                        <Megaphone size={18} /> Aller à la publication
                      </button>
                    )}
                  </div>
                </div>
                <div className="spat-welcome-icon"><Building2 size={42} /></div>
              </div>

              <div className="spat-stats-grid spat-stats-auto">
                <StatCard icon={FileText} label="Total des appels d'offres" value={stats.total} detail="Tous les dossiers enregistrés" />
                <StatCard icon={Pencil} tone="warning" label="Brouillons" value={stats.brouillons} detail="Appels non encore publiés" />
                <StatCard icon={Send} tone="success" label="Appels publiés" value={stats.publies} detail="Offres actuellement ouvertes" />
                <StatCard icon={FileCheck} label="Appels clôturés" value={stats.clotures} detail="Dossiers clôturés" />
                <StatCard icon={AlertTriangle} tone="danger" label="Appels en retard" value={stats.enRetard} detail="Dates limites dépassées" />
              </div>

              <div className="spat-two">
                <section className="spat-panel">
                  <div className="spat-panel-heading">
                    <div>
                      <h3>État des appels d'offres</h3>
                      <p>Répartition des dossiers par statut.</p>
                    </div>
                  </div>
                  <div className="spat-chart-layout">
                    <DonutChart segments={segments} total={stats.total} />
                    <Legend segments={segments} total={stats.total} />
                  </div>
                </section>

                <section className="spat-panel">
                  <div className="spat-panel-heading">
                    <div>
                      <h3>Échéances par mois</h3>
                      <p>Dates limites de dépôt sur 6 mois.</p>
                    </div>
                  </div>
                  <ColumnChart data={parMois} />
                </section>
              </div>

              <div className="spat-two">
                <section className="spat-panel">
                  <div className="spat-panel-heading">
                    <div>
                      <h3>Appels par lieu</h3>
                      <p>Lieux d'exécution les plus fréquents.</p>
                    </div>
                  </div>
                  <BarList data={parLieu} emptyText="Aucune donnée disponible." />
                </section>

                <section className="spat-panel">
                  <div className="spat-panel-heading">
                    <div>
                      <h3>Résumé d'activité</h3>
                      <p>Indicateurs de performance.</p>
                    </div>
                  </div>
                  <div className="spat-overview-row">
                    <span>Marchés attribués</span>
                    <strong>{stats.attribues}</strong>
                  </div>
                  <div className="spat-overview-row">
                    <span>En attente de publication</span>
                    <strong>{stats.brouillons}</strong>
                  </div>
                  <div className="spat-overview-row">
                    <span>Dates dépassées</span>
                    <strong>{stats.enRetard}</strong>
                  </div>
                  <div style={{ marginTop: 16 }}>
                    <button type="button" className="spat-link-button" onClick={() => setActiveMenu("publication")}>
                      Gérer les publications <ArrowUpRight size={16} />
                    </button>
                  </div>
                </section>
              </div>

              <section className="spat-panel">
                <div className="spat-panel-heading">
                  <div>
                    <h3>Derniers appels d'offres</h3>
                    <p>Les cinq derniers dossiers enregistrés.</p>
                  </div>
                  <button type="button" className="spat-link-button" onClick={() => setActiveMenu("appels")}>
                    Voir tous <ChevronRight size={16} />
                  </button>
                </div>

                <div className="spat-table-wrapper">
                  <table className="spat-table">
                    <thead>
                      <tr>
                        <th>Référence</th>
                        <th>Objet</th>
                        <th>Statut</th>
                        <th>Date limite</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {derniersAppels.map((appel) => (
                        <tr key={appel.idAppelOffre}>
                          <td className="spat-mono spat-ref">{appel.reference || `AO-${appel.idAppelOffre}`}</td>
                          <td className="spat-name-cell">{appel.objet}</td>
                          <td><StatusBadge statut={appel.statut} /></td>
                          <td>{formatDate(appel.dateLimiteDepot)}</td>
                          <td>
                            <div className="spat-row-actions">
                              <button type="button" className="spat-icon-button spat-edit-button" title="Consulter" onClick={() => afficherDetail(appel)}>
                                <Eye size={16} />
                              </button>
                              <button
                                type="button"
                                className="spat-icon-button spat-edit-button"
                                title="Modifier"
                                disabled={appel.statut !== "BROUILLON"}
                                onClick={() => ouvrirModification(appel)}
                              >
                                <Pencil size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {derniersAppels.length === 0 && (
                        <tr>
                          <td colSpan="5">
                            <div className="spat-empty">
                              <FileText size={30} />
                              <strong>Aucun appel d'offres enregistré</strong>
                              <p>Créez votre premier appel d'offres pour le voir ici.</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* ===================== APPELS D'OFFRES ===================== */}
          {activeMenu === "appels" && (
            <section className="spat-panel">
              <div className="spat-panel-heading spat-panel-heading-wrap">
                <div>
                  <h3>Liste des appels d'offres</h3>
                  <p>{filteredAppels.length} dossier(s) trouvé(s)</p>
                </div>
              </div>

              <div className="spat-table-tools">
                <div className="spat-search">
                  <Search size={18} />
                  <input
                    type="search"
                    placeholder="Rechercher par référence, objet, lieu..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <div className="spat-tools-right">
                  <label className="spat-select">
                    <Filter size={17} />
                    <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                      <option value="">Tous les statuts</option>
                      <option value="BROUILLON">Brouillon</option>
                      <option value="PUBLIE">Publié</option>
                      <option value="CLOTURE">Clôturé</option>
                      <option value="ATTRIBUE">Attribué</option>
                      <option value="ANNULE">Annulé</option>
                    </select>
                  </label>

                  <button type="button" className="spat-button spat-button-secondary" onClick={exporterCSV}>
                    <Download size={16} /> Exporter
                  </button>
                </div>
              </div>

              <div className="spat-table-wrapper">
                <table className="spat-table">
                  <thead>
                    <tr>
                      <th>Référence</th>
                      <th>Objet</th>
                      <th>Date limite</th>
                      <th>Statut</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAppels.map((appel) => (
                      <tr key={appel.idAppelOffre}>
                        <td className="spat-mono spat-ref">{appel.reference || `AO-${appel.idAppelOffre}`}</td>
                        <td className="spat-cell-title">
                          <strong>{appel.objet}</strong>
                          <small>{appel.lieuExecution || "Lieu non renseigné"}</small>
                        </td>
                        <td>{formatDate(appel.dateLimiteDepot)}</td>
                        <td><StatusBadge statut={appel.statut} /></td>
                        <td>{renderActionsLigne(appel)}</td>
                      </tr>
                    ))}
                    {filteredAppels.length === 0 && (
                      <tr>
                        <td colSpan="5">
                          <div className="spat-empty">
                            <Search size={30} />
                            <strong>Aucun résultat trouvé</strong>
                            <p>Modifiez la recherche ou le filtre.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ===================== PUBLICATION ===================== */}
          {activeMenu === "publication" && (
            <>
              <div className="spat-kpi-row">
                <StatCard icon={Clock} tone="warning" label="À publier" value={aPublier.length} detail="Brouillons en attente" />
                <StatCard icon={Megaphone} label="Actuellement publiés" value={dejaPublies.length} detail="Ouverts aux soumissionnaires" />
                <StatCard icon={AlertTriangle} tone="danger" label="Échéance dépassée" value={stats.enRetard} detail="Appels à clôturer" />
              </div>

              <h3 className="spat-section-title">
                Brouillons à publier <span>{aPublier.length}</span>
              </h3>

              <div className="spat-pub-grid">
                {aPublier.map((appel) => {
                  const { verifs, pret } = analyserBrouillon(appel, completude[appel.idAppelOffre]);
                  const occupe = busyId === appel.idAppelOffre;

                  return (
                    <article className="spat-pub-card is-draft" key={appel.idAppelOffre}>
                      <div className="spat-pub-top">
                        <span className="spat-mono spat-ref">{appel.reference || `AO-${appel.idAppelOffre}`}</span>
                        <StatusBadge statut="BROUILLON" />
                      </div>

                      <h4>{appel.objet}</h4>

                      <div className="spat-pub-meta">
                        <div>
                          <span>Lieu</span>
                          <strong>{appel.lieuExecution || "Non renseigné"}</strong>
                        </div>
                        <div>
                          <span>Date limite</span>
                          <strong>{formatDateHeure(appel.dateLimiteDepot)}</strong>
                        </div>
                      </div>

                      <ul className="spat-checklist">
                        {verifs.map(([ok, texte]) => (
                          <li key={texte}>
                            {ok ? <Check size={16} className="ok" /> : <X size={16} className="ko" />}
                            {texte}
                          </li>
                        ))}
                      </ul>

                      <div className="spat-pub-actions">
                        <button
                          type="button"
                          className="spat-button spat-button-success"
                          disabled={!pret || occupe}
                          onClick={() => executerAction(appel, "publier")}
                          title={
                            !pret
                              ? "Complétez les informations obligatoires avant publication"
                              : "Publier cet appel d'offres (et sur Facebook)"
                          }
                        >
                          {occupe ? <RefreshCw size={16} className="spat-spin" /> : <Send size={16} />}
                          {occupe ? "Vérification..." : "Publier"}
                        </button>

                        <button type="button" className="spat-button spat-button-secondary" onClick={() => ouvrirModification(appel)} disabled={occupe}>
                          <Pencil size={16} /> Modifier
                        </button>

                        <button type="button" className="spat-button spat-button-secondary" onClick={() => afficherDetail(appel)}>
                          <Eye size={16} /> Aperçu
                        </button>
                      </div>
                    </article>
                  );
                })}

                {aPublier.length === 0 && (
                  <div className="spat-panel spat-empty" style={{ gridColumn: "1 / -1" }}>
                    <CheckCircle2 size={32} />
                    <strong>Aucun brouillon en attente</strong>
                    <p>Créez un appel d'offres pour le publier ici.</p>
                  </div>
                )}
              </div>

              <h3 className="spat-section-title">
                Appels publiés <span>{dejaPublies.length}</span>
              </h3>

              <div className="spat-pub-grid">
                {dejaPublies.map((appel) => (
                  <article className="spat-pub-card" key={appel.idAppelOffre}>
                    <div className="spat-pub-top">
                      <span className="spat-mono spat-ref">{appel.reference || `AO-${appel.idAppelOffre}`}</span>
                      {estEnRetard(appel)
                        ? <StatusBadge tone="danger" label="Échéance dépassée" />
                        : <StatusBadge statut="PUBLIE" />}
                    </div>

                    <h4>{appel.objet}</h4>

                    <div className="spat-pub-meta">
                      <div>
                        <span>Publié le</span>
                        <strong>{formatDate(appel.datePublication)}</strong>
                      </div>
                      <div>
                        <span>Date limite</span>
                        <strong>{formatDateHeure(appel.dateLimiteDepot)}</strong>
                      </div>
                      <div>
                        <span>Lieu</span>
                        <strong>{appel.lieuExecution || "Non renseigné"}</strong>
                      </div>
                    </div>

                    <div className="spat-pub-actions">
                      <button type="button" className="spat-button spat-button-secondary" onClick={() => afficherDetail(appel)}>
                        <Eye size={16} /> Détails
                      </button>

                      <button
                        type="button"
                        className="spat-button spat-button-secondary"
                        onClick={() => republierFacebook(appel)}
                        disabled={busyId === appel.idAppelOffre}
                        title="Publier (ou republier) sur la page Facebook"
                      >
                        <Send size={16} /> Facebook
                      </button>

                      <button type="button" className="spat-button spat-button-secondary" onClick={() => executerAction(appel, "cloturer")}>
                        <CheckCircle2 size={16} /> Clôturer
                      </button>

                      <button type="button" className="spat-button spat-button-outline-danger" onClick={() => executerAction(appel, "annuler")}>
                        <Ban size={16} /> Annuler
                      </button>
                    </div>
                  </article>
                ))}

                {dejaPublies.length === 0 && (
                  <div className="spat-panel spat-empty" style={{ gridColumn: "1 / -1" }}>
                    <Megaphone size={32} />
                    <strong>Aucun appel publié</strong>
                    <p>Les appels d'offres publiés apparaîtront ici.</p>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ===================== SUIVI DES MARCHÉS ===================== */}
          {activeMenu === "suivi" && (
            <>
              <div className="spat-stats-grid">
                <StatCard icon={Activity} label="Marchés en cours" value={suiviStats.enCours} detail="Publiés, dans les délais" />
                <StatCard icon={AlertTriangle} tone="danger" label="Échéance dépassée" value={suiviStats.retard} detail="À clôturer" />
                <StatCard icon={FileCheck} tone="warning" label="À attribuer" value={suiviStats.aAttribuer} detail="Dossiers clôturés" />
                <StatCard icon={CheckCircle2} tone="success" label="Marchés attribués" value={suiviStats.attribues} detail={`Sur ${stats.total} dossier(s)`} />
              </div>

              <section className="spat-panel">
                <div className="spat-panel-heading spat-panel-heading-wrap">
                  <div>
                    <h3>Avancement des marchés</h3>
                    <p>{suiviListe.length} marché(s) · les dossiers à traiter apparaissent en premier.</p>
                  </div>
                </div>

                <div className="spat-table-tools">
                  <div className="spat-search">
                    <Search size={18} />
                    <input
                      type="search"
                      placeholder="Rechercher par référence, objet, lieu..."
                      value={suiviSearch}
                      onChange={(e) => setSuiviSearch(e.target.value)}
                    />
                  </div>

                  <label className="spat-select">
                    <Filter size={17} />
                    <select value={suiviFiltre} onChange={(e) => setSuiviFiltre(e.target.value)}>
                      <option value="">Tous les marchés</option>
                      <option value="RETARD">Échéance dépassée</option>
                      <option value="BROUILLON">Brouillon</option>
                      <option value="PUBLIE">Publié</option>
                      <option value="CLOTURE">Clôturé</option>
                      <option value="ATTRIBUE">Attribué</option>
                      <option value="ANNULE">Annulé</option>
                    </select>
                  </label>
                </div>

                <div className="spat-table-wrapper">
                  <table className="spat-table">
                    <thead>
                      <tr>
                        <th>Référence</th>
                        <th>Marché</th>
                        <th>Progression</th>
                        <th>Échéance</th>
                        <th>Statut</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suiviListe.map((appel) => {
                        const s = statutDe(appel);
                        const e = echeance(appel);
                        const occupe = busyId === appel.idAppelOffre;

                        return (
                          <tr key={appel.idAppelOffre}>
                            <td className="spat-mono spat-ref">{appel.reference || `AO-${appel.idAppelOffre}`}</td>
                            <td className="spat-cell-title">
                              <strong>{appel.objet}</strong>
                              <small>{appel.lieuExecution || "Lieu non renseigné"}</small>
                            </td>
                            <td><Progression appel={appel} /></td>
                            <td>
                              <StatusBadge label={e.label} tone={e.tone} />
                              <div className="spat-muted" style={{ marginTop: 4, fontSize: 11.5 }}>
                                {formatDate(appel.dateLimiteDepot)}
                              </div>
                            </td>
                            <td><StatusBadge statut={appel.statut} /></td>
                            <td>
                              <div className="spat-row-actions">
                                <button type="button" className="spat-icon-button spat-edit-button" title="Voir le suivi" onClick={() => setSuiviSelected(appel)}>
                                  <Eye size={16} />
                                </button>
                                {s === "PUBLIE" && (
                                  <button type="button" className="spat-icon-button spat-ok-button" title="Clôturer" disabled={occupe} onClick={() => executerAction(appel, "cloturer")}>
                                    <Clock size={16} />
                                  </button>
                                )}
                                {s === "CLOTURE" && (
                                  <button type="button" className="spat-icon-button spat-ok-button" title="Attribuer" disabled={occupe} onClick={() => executerAction(appel, "attribuer")}>
                                    <FileCheck size={16} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {suiviListe.length === 0 && (
                        <tr>
                          <td colSpan="6">
                            <div className="spat-empty">
                              <Activity size={30} />
                              <strong>{appels.length === 0 ? "Aucun marché à suivre" : "Aucun résultat trouvé"}</strong>
                              <p>
                                {appels.length === 0
                                  ? "Les appels d'offres créés apparaîtront ici avec leur avancement."
                                  : "Modifiez la recherche ou le filtre."}
                              </p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* ===================== RAPPORTS ===================== */}
          {activeMenu === "rapports" && (
            <>
              <div className="spat-stats-grid">
                <StatCard icon={FileText} label="Total des appels" value={stats.total} detail="Tous statuts confondus" />
                <StatCard icon={CheckCircle2} tone="success" label="Marchés attribués" value={stats.attribues} detail="Décisions enregistrées" />
                <StatCard icon={FileCheck} label="Dossiers clôturés" value={stats.clotures} detail="Dépôts terminés" />
                <StatCard icon={AlertTriangle} tone="danger" label="Dossiers en retard" value={stats.enRetard} detail="Dates limites dépassées" />
              </div>

              <div className="spat-two">
                <section className="spat-panel">
                  <div className="spat-panel-heading">
                    <div>
                      <h3>Répartition par statut</h3>
                      <p>État actuel de tous les appels d'offres.</p>
                    </div>
                  </div>
                  <div className="spat-chart-layout">
                    <DonutChart segments={segments} total={stats.total} />
                    <Legend segments={segments} total={stats.total} />
                  </div>
                </section>

                <section className="spat-panel">
                  <div className="spat-panel-heading">
                    <div>
                      <h3>Échéances sur 6 mois</h3>
                      <p>Nombre de dates limites par mois.</p>
                    </div>
                  </div>
                  <ColumnChart data={parMois} />
                </section>
              </div>

              <section className="spat-panel">
                <div className="spat-panel-heading">
                  <div>
                    <h3>Rapport détaillé</h3>
                    <p>Part de chaque statut dans le total.</p>
                  </div>
                </div>
                <BarList
                  emptyText="Aucune donnée."
                  data={segments.map((s) => ({ label: s.label, value: s.value, color: s.color }))}
                />
              </section>
            </>
          )}

          <footer className="spat-footer">
            <span>© {maintenant ? maintenant.getFullYear() : ""} SPAT - Port de Toamasina</span>
            <span>Plateforme de gestion des appels d'offres</span>
          </footer>
        </section>
      </main>

      {/* ===================== MODALE CRÉATION / MODIFICATION ===================== */}
      {modalOpen && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fermerModal();
          }}
        >
          <section className="spat-modal spat-modal-lg" role="dialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">GESTION DES MARCHÉS</span>
                <h2>{editingId ? "Modifier l'appel d'offres" : "Nouvel appel d'offres"}</h2>
              </div>
              <button type="button" className="spat-icon-button" onClick={fermerModal} disabled={saving}>
                <X size={19} />
              </button>
            </div>

            {modalError && (
              <div className="spat-alert spat-alert-error" role="alert">
                <AlertCircle size={19} />
                <span>{modalError}</span>
              </div>
            )}

            <form className="spat-form" onSubmit={enregistrerAppel}>
              <div className="spat-form-grid">
                <label className="spat-full">
                  Référence 
                  <input
                    name="reference"
                    value={form.reference}
                    onChange={modifierChamp}
                    placeholder="Exemple : AO-2026-001"
                    maxLength={50}
                    required
                  />
                </label>

                <label className="spat-full">
                  Objet de l'appel d'offres 
                  <input
                    name="objet"
                    value={form.objet}
                    onChange={modifierChamp}
                    placeholder="Exemple : Fourniture de matériels informatiques"
                    maxLength={255}
                    required
                  />
                </label>

                <label className="spat-full">
                  Description
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={modifierChamp}
                    placeholder="Décrivez les besoins et les caractéristiques du marché..."
                    rows={4}
                  />
                </label>

                <label>
                  Date limite de dépôt 
                  <input
                    type="datetime-local"
                    name="dateLimiteDepot"
                    value={form.dateLimiteDepot}
                    onChange={modifierChamp}
                    required
                  />
                </label>

                <label>
                  Lieu d'exécution
                  <input
                    name="lieuExecution"
                    value={form.lieuExecution}
                    onChange={modifierChamp}
                    maxLength={255}
                    placeholder="Exemple : Port de Toamasina"
                  />
                </label>
              </div>

              {/* PIÈCES REQUISES */}
              <section className="spat-builder">
                <div className="spat-builder-heading">
                  <div>
                    <h3><ClipboardList size={19} /> Pièces requises pour le dépôt</h3>
                    <p>Le soumissionnaire devra joindre ces documents à son offre.</p>
                  </div>

                  <button type="button" className="spat-button spat-button-secondary spat-button-sm" onClick={ajouterPieceForm}>
                    <Plus size={16} /> Ajouter une pièce
                  </button>
                </div>

                <div className="spat-builder-list">
                  {piecesForm.map((piece, index) => (
                    <div className="spat-builder-item" key={`piece-${index}`}>
                      <div className="spat-builder-number">{index + 1}</div>

                      <div className="spat-builder-fields">
                        <label>
                          Nom de la pièce 
                          <input
                            value={piece.nomPiece}
                            onChange={(e) => modifierPieceForm(index, "nomPiece", e.target.value)}
                            placeholder="Ex. : Registre de commerce"
                            maxLength={150}
                          />
                        </label>

                        <label>
                          Description (facultatif)
                          <input
                            value={piece.description}
                            onChange={(e) => modifierPieceForm(index, "description", e.target.value)}
                            placeholder="Précision sur le document attendu"
                          />
                        </label>

                        <label className="spat-check">
                          <input
                            type="checkbox"
                            checked={!!piece.obligatoire}
                            onChange={(e) => modifierPieceForm(index, "obligatoire", e.target.checked)}
                          />
                          Document obligatoire
                        </label>
                      </div>

                      <button
                        type="button"
                        className="spat-icon-button spat-delete-button"
                        onClick={() => supprimerPieceForm(index)}
                        title="Supprimer cette pièce"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* PHOTOS */}
              <section className="spat-builder">
                <div className="spat-builder-heading">
                  <div>
                    <h3><ImagePlus size={19} /> Photos</h3>
                    <p>Choisissez des images depuis votre ordinateur (max {MAX_PHOTOS}, 5 Mo chacune).</p>
                  </div>

                  <button
                    type="button"
                    className="spat-button spat-button-secondary spat-button-sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={photosForm.length >= MAX_PHOTOS || saving}
                  >
                    <Plus size={16} /> Choisir des photos
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={choisirPhotos}
                  />
                </div>

                {photosForm.length === 0 ? (
                  <p className="spat-muted">Aucune photo sélectionnée.</p>
                ) : (
                  <div className="spat-photo-grid">
                    {photosForm.map((p) => (
                      <div className="spat-photo-item" key={p.id}>
                        <img src={p.preview} alt={p.file.name} />
                        <span className="spat-photo-name">{p.file.name}</span>
                        <button
                          type="button"
                          onClick={() => retirerPhoto(p.id)}
                          title="Retirer cette photo"
                          disabled={saving}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

             
              <div className="spat-modal-footer">
                <button type="button" className="spat-button spat-button-secondary" onClick={fermerModal} disabled={saving}>
                  Annuler
                </button>

                <button type="submit" className="spat-button spat-button-primary" disabled={saving || !editReady}>
                  {saving || (!editReady && !modalError)
                    ? <RefreshCw size={16} className="spat-spin" />
                    : <Save size={16} />}
                  {saving
                    ? "Enregistrement..."
                    : !editReady && !modalError
                      ? "Chargement..."
                      : editingId ? "Enregistrer les modifications" : "Créer l'appel d'offres"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ===================== MODALE DÉTAILS ===================== */}
      {detailOpen && selectedAppel && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailOpen(false);
          }}
        >
          <section className="spat-modal spat-modal-lg" role="dialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">DÉTAIL DU DOSSIER</span>
                <h2>{selectedAppel.objet}</h2>
                <p className="spat-muted">{selectedAppel.reference || `AO-${selectedAppel.idAppelOffre}`}</p>
              </div>
              <button type="button" className="spat-icon-button" onClick={() => setDetailOpen(false)}>
                <X size={19} />
              </button>
            </div>

            <StatusBadge statut={selectedAppel.statut} />

            <div className="spat-detail-grid">
              <div className="spat-detail-item">
                <span>Référence</span>
                <strong>{selectedAppel.reference || "—"}</strong>
              </div>
              <div className="spat-detail-item">
                <span>Date de publication</span>
                <strong>{formatDate(selectedAppel.datePublication)}</strong>
              </div>
              <div className="spat-detail-item">
                <span>Date limite de dépôt</span>
                <strong>{formatDateHeure(selectedAppel.dateLimiteDepot)}</strong>
              </div>
              <div className="spat-detail-item">
                <span>Lieu d'exécution</span>
                <strong>{selectedAppel.lieuExecution || "Non renseigné"}</strong>
              </div>
              <div className="spat-detail-item full">
                <span>Description</span>
                <p>{selectedAppel.description || "Aucune description disponible."}</p>
              </div>
            </div>

            <div className="spat-detail-block">
              <h4><ClipboardList size={17} /> Pièces requises</h4>

              {detailData.loading ? (
                <p className="spat-muted">Chargement...</p>
              ) : detailData.error ? (
                <p className="spat-muted">Impossible de charger : {detailData.error}</p>
              ) : detailData.pieces.length === 0 ? (
                <p className="spat-muted">Aucune pièce requise définie.</p>
              ) : (
                <ul className="spat-detail-list">
                  {detailData.pieces.map((p) => (
                    <li key={p.idPiece}>
                      <div>
                        {p.nomPiece}
                        {p.description && <small>{p.description}</small>}
                      </div>
                      <StatusBadge
                        tone={p.obligatoire === false ? "neutral" : "info"}
                        label={p.obligatoire === false ? "Facultatif" : "Obligatoire"}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="spat-modal-footer">
              <button type="button" className="spat-button spat-button-secondary" onClick={() => setDetailOpen(false)}>
                Fermer
              </button>

              {selectedAppel.statut === "BROUILLON" && (
                <>
                  <button
                    type="button"
                    className="spat-button spat-button-secondary"
                    onClick={() => {
                      setDetailOpen(false);
                      ouvrirModification(selectedAppel);
                    }}
                  >
                    <Pencil size={16} /> Modifier
                  </button>

                  <button
                    type="button"
                    className="spat-button spat-button-primary"
                    onClick={() => {
                      setDetailOpen(false);
                      executerAction(selectedAppel, "publier");
                    }}
                  >
                    <Send size={16} /> Publier
                  </button>
                </>
              )}

              <button
                type="button"
                className="spat-button spat-button-outline-danger"
                onClick={() => {
                  setDetailOpen(false);
                  supprimerAppel(selectedAppel);
                }}
              >
                <Trash2 size={16} /> Supprimer
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ===================== MODALE SUIVI ===================== */}
      {suiviSelected && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSuiviSelected(null);
          }}
        >
          <section className="spat-modal spat-modal-lg" role="dialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">SUIVI DU MARCHÉ</span>
                <h2>{suiviSelected.objet}</h2>
                <p className="spat-muted">{suiviSelected.reference || `AO-${suiviSelected.idAppelOffre}`}</p>
              </div>
              <button type="button" className="spat-icon-button" onClick={() => setSuiviSelected(null)}>
                <X size={19} />
              </button>
            </div>

            <div className="spat-pub-top" style={{ justifyContent: "flex-start" }}>
              <StatusBadge statut={suiviSelected.statut} />
              <StatusBadge label={echeance(suiviSelected).label} tone={echeance(suiviSelected).tone} />
            </div>

            <Progression appel={suiviSelected} grand />

            <div className="spat-detail-grid">
              <div className="spat-detail-item">
                <span>Date de publication</span>
                <strong>{formatDate(suiviSelected.datePublication)}</strong>
              </div>
              <div className="spat-detail-item">
                <span>Date limite de dépôt</span>
                <strong>{formatDateHeure(suiviSelected.dateLimiteDepot)}</strong>
              </div>
              <div className="spat-detail-item">
                <span>Lieu d'exécution</span>
                <strong>{suiviSelected.lieuExecution || "Non renseigné"}</strong>
              </div>
              <div className="spat-detail-item">
                <span>Prochaine étape</span>
                <strong>{prochaineEtape(suiviSelected)}</strong>
              </div>
              <div className="spat-detail-item full">
                <span>Description</span>
                <p>{suiviSelected.description || "Aucune description disponible."}</p>
              </div>
            </div>

            <div className="spat-modal-footer">
              <button type="button" className="spat-button spat-button-secondary" onClick={() => setSuiviSelected(null)}>
                Fermer
              </button>

              {statutDe(suiviSelected) === "CLOTURE" && (
                <button type="button" className="spat-button spat-button-secondary" onClick={() => router.push("/dashboard/responsable/listetransmise")}>
                  <Inbox size={16} /> Voir les listes transmises
                </button>
              )}

              {statutDe(suiviSelected) === "ATTRIBUE" && (
                <button type="button" className="spat-button spat-button-secondary" onClick={() => router.push("/dashboard/responsable/contrat")}>
                  <FileSignature size={16} /> Aller aux contrats
                </button>
              )}

              {statutDe(suiviSelected) === "PUBLIE" && (
                <button
                  type="button"
                  className="spat-button spat-button-primary"
                  onClick={() => {
                    const a = suiviSelected;
                    setSuiviSelected(null);
                    executerAction(a, "cloturer");
                  }}
                >
                  <Clock size={16} /> Clôturer
                </button>
              )}

              {statutDe(suiviSelected) === "CLOTURE" && (
                <button
                  type="button"
                  className="spat-button spat-button-primary"
                  onClick={() => {
                    const a = suiviSelected;
                    setSuiviSelected(null);
                    executerAction(a, "attribuer");
                  }}
                >
                  <FileCheck size={16} /> Attribuer
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ===================== CONFIRMATION ===================== */}
      {confirmState && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmState(null);
          }}
        >
          <section className="spat-modal spat-modal-sm" role="alertdialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">CONFIRMATION</span>
                <h2>{confirmState.title}</h2>
              </div>
            </div>

            <p className="spat-confirm-text">{confirmState.message}</p>

            <div className="spat-modal-footer">
              <button type="button" className="spat-button spat-button-secondary" onClick={() => setConfirmState(null)}>
                Retour
              </button>

              <button
                type="button"
                className={`spat-button ${confirmState.danger ? "spat-button-danger" : "spat-button-primary"}`}
                onClick={() => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  fn();
                }}
              >
                {confirmState.confirmLabel || "Confirmer"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
