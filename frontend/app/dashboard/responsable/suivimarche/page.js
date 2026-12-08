
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, FileText, ChartNoAxesCombined, Megaphone, ClipboardList,
  Inbox, FileSignature, Activity, Bell, Settings, Menu, X, LogOut, Sun, Moon,
  ShieldCheck, CheckCircle2, AlertTriangle, AlertCircle, FileCheck, Clock,
  Eye, Search, Filter, Download, RefreshCw, Check, Plus, Pencil, CalendarDays,
  Building2, UserRound, Percent, ClipboardCheck,
} from "lucide-react";

import "../../../css/admin.css";
import "../../../css/responsable.css";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/$/, "");
const THEME_KEY = "spat-responsable-theme";
const PAGE_ACTIVE = "suivi";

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

const STATUTS_EXECUTION = {
  A_CREER: { label: "Suivi à créer", tone: "warning" },
  NON_DEMARRE: { label: "Non démarré", tone: "neutral" },
  EN_COURS: { label: "En cours", tone: "info" },
  EN_RETARD: { label: "En retard", tone: "danger" },
  TERMINE: { label: "Terminé", tone: "success" },
  CLOTURE: { label: "Marché clôturé", tone: "purple" },
};

const FILTRES = [
  { value: "", label: "Tous les marchés" },
  { value: "A_CREER", label: "Suivi à créer" },
  { value: "NON_DEMARRE", label: "Non démarré" },
  { value: "EN_COURS", label: "En cours" },
  { value: "EN_RETARD", label: "En retard" },
  { value: "TERMINE", label: "Terminé" },
  { value: "CLOTURE", label: "Clôturé" },
];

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
      message = data?.message || "Accès refusé. Seul le Responsable des marchés peut effectuer cette action.";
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

function formatDate(value) {
  if (!value) return "—";

  const d = new Date(`${String(value).slice(0, 10)}T00:00:00`);

  if (Number.isNaN(d.getTime())) return "—";

  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDateHeure(value) {
  if (!value) return "—";

  const d = new Date(value);

  if (Number.isNaN(d.getTime())) return "—";

  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dateInput(value) {
  return value ? String(value).slice(0, 10) : "";
}

function initiale(nom) {
  return String(nom || "?").trim().charAt(0).toUpperCase() || "?";
}

function statutExecution(item) {
  if (!item?.idSuivi) return "A_CREER";
  return String(item.statutExecution || "NON_DEMARRE").toUpperCase();
}

function statutInfo(statut) {
  return STATUTS_EXECUTION[statut] || {
    label: statut || "Inconnu",
    tone: "neutral",
  };
}

function nomEntreprise(item) {
  return item?.nomSoumissionnaire || item?.nom || "Soumissionnaire non renseigné";
}

function calculerRetard(item) {
  if (!item?.dateFinPrevue) return false;

  const statut = statutExecution(item);

  if (["TERMINE", "CLOTURE", "A_CREER"].includes(statut)) return false;

  const fin = new Date(`${item.dateFinPrevue}T23:59:59`);

  return !Number.isNaN(fin.getTime()) && fin < new Date();
}

function avancementValeur(item) {
  const valeur = Number(item?.avancement ?? 0);
  return Math.min(100, Math.max(0, Number.isFinite(valeur) ? valeur : 0));
}

function formatMontant(value) {
  if (value === null || value === undefined || value === "") return "—";

  const montant = Number(value);

  if (!Number.isFinite(montant)) return String(value);

  return `${montant.toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Ar`;
}

/*
 * Les contrats sont renvoyés par /api/contrats/responsable.
 * La réponse est organisée en groupes :
 * [{ reference, objet, fournisseurs: [], prestataires: [] }]
 */
function extraireContratsSignes(data) {
  const groupes = extraireListe(data);
  const contrats = [];

  groupes.forEach((groupe) => {
    const lignes = [
      ...(Array.isArray(groupe.fournisseurs) ? groupe.fournisseurs : []),
      ...(Array.isArray(groupe.prestataires) ? groupe.prestataires : []),
    ];

    lignes.forEach((ligne) => {
      const contrat = ligne?.contrat;

      if (!contrat || String(contrat.statut).toUpperCase() !== "SIGNE") {
        return;
      }

      contrats.push({
        ...contrat,
        idContrat: contrat.idContrat,
        idOffre: ligne.idOffre,
        reference: groupe.reference || "",
        objet: contrat.objet || groupe.objet || "Marché sans objet",
        lieuExecution: contrat.lieuExecution || groupe.lieuExecution || "",
        nomSoumissionnaire: ligne.nom || "Soumissionnaire non renseigné",
        adresse: ligne.adresse || "",
        typeSoumissionnaire: ligne.type || contrat.type,
        email: ligne.email || "",
      });
    });
  });

  return contrats;
}

function fusionnerSuivisEtContrats(suivisData, contratsData) {
  const suivis = extraireListe(suivisData);
  const contrats = extraireContratsSignes(contratsData);

  const contratsParId = new Map(
    contrats.map((c) => [Number(c.idContrat), c])
  );

  const resultats = suivis.map((suivi) => {
    const contrat = contratsParId.get(Number(suivi.idContrat));

    return {
      ...(contrat || {}),
      ...suivi,
      reference: contrat?.reference || suivi.reference || "",
      nomSoumissionnaire:
        contrat?.nomSoumissionnaire ||
        suivi.nomSoumissionnaire ||
        "Soumissionnaire non renseigné",
      adresse: contrat?.adresse || "",
      email: contrat?.email || "",
      lieuExecution:
        suivi.lieuExecution || contrat?.lieuExecution || "",
    };
  });

  const idsAvecSuivi = new Set(
    suivis.map((s) => Number(s.idContrat))
  );

  contrats.forEach((contrat) => {
    if (!idsAvecSuivi.has(Number(contrat.idContrat))) {
      resultats.push({
        ...contrat,
        idSuivi: null,
        avancement: 0,
        statutExecution: "A_CREER",
        dateDemarrage: null,
        dateFinPrevue: null,
        dateReceptionProvisoire: null,
        dateReceptionDefinitive: null,
        dateCloture: null,
        observations: "",
      });
    }
  });

  return resultats;
}

function creerFormulaire(item = {}) {
  return {
    dateDemarrage: dateInput(item.dateDemarrage),
    dateFinPrevue: dateInput(item.dateFinPrevue),
    avancement: String(item.avancement ?? 0),
    observations: item.observations || "",
    dateReceptionProvisoire: dateInput(item.dateReceptionProvisoire),
    dateReceptionDefinitive: dateInput(item.dateReceptionDefinitive),
  };
}

/* =========================================================
   COMPOSANTS
========================================================= */

function StatusBadge({ statut, label, tone }) {
  const info = statutInfo(statut);
  const couleur = tone || info.tone;

  return (
    <span className={`spat-badge spat-badge-${couleur}`}>
      {label || info.label}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, detail, tone }) {
  return (
    <article className={`spat-stat-card ${tone ? `spat-tone-${tone}` : ""}`}>
      <div className="spat-stat-icon">
        <Icon size={22} />
      </div>
      <span className="spat-stat-label">{label}</span>
      <strong className="spat-stat-value">{value}</strong>
      <small className="spat-stat-detail">{detail}</small>
    </article>
  );
}

function BarreAvancement({ valeur }) {
  const progression = avancementValeur({ avancement: valeur });

  return (
    <div style={{ minWidth: 105 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 12,
          fontWeight: 700,
          marginBottom: 6,
        }}
      >
        <span>Avancement</span>
        <span>{progression.toFixed(0)} %</span>
      </div>

      <div
        style={{
          width: "100%",
          height: 8,
          borderRadius: 20,
          background: "var(--spat-border, #e5e7eb)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${progression}%`,
            height: "100%",
            borderRadius: 20,
            background: progression >= 100 ? "#16a34a" : "#2563eb",
            transition: "width .25s ease",
          }}
        />
      </div>
    </div>
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function SuiviMarchePage() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [marches, setMarches] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);

  const [annee, setAnnee] = useState("");
  const [search, setSearch] = useState("");
  const [filtre, setFiltre] = useState("");

  const [selected, setSelected] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState("create");
  const [form, setForm] = useState(creerFormulaire());
  const [confirmCloture, setConfirmCloture] = useState(null);

  /* ----- THÈME ----- */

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

  /* ----- CHARGEMENT DES DONNÉES ----- */

  const chargerDonnees = useCallback(
    async (initial = false) => {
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

        const [suivisData, contratsData] = await Promise.all([
          apiFetch("/api/suivis-marches"),
          apiFetch("/api/contrats/responsable"),
        ]);

        setMarches(
          fusionnerSuivisEtContrats(suivisData, contratsData)
        );
      } catch (err) {
        if (err?.status === 401) {
          router.replace("/");
          return;
        }

        setError(err.message || "Impossible de charger les suivis des marchés.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router]
  );

  useEffect(() => {
    chargerDonnees(true);
  }, [chargerDonnees]);

  useEffect(() => {
    if (!successMessage) return undefined;

    const timer = setTimeout(() => setSuccessMessage(""), 4500);

    return () => clearTimeout(timer);
  }, [successMessage]);

  /* ----- DONNÉES CALCULÉES ----- */

  const notifications = useMemo(() => {
    return marches.filter((m) => {
      return m.idSuivi && (
        statutExecution(m) === "EN_RETARD" ||
        calculerRetard(m)
      );
    });
  }, [marches]);

  const stats = useMemo(() => ({
    total: marches.length,
    aCreer: marches.filter((m) => !m.idSuivi).length,
    enCours: marches.filter((m) =>
      ["EN_COURS", "NON_DEMARRE"].includes(statutExecution(m))
    ).length,
    retard: marches.filter((m) =>
      statutExecution(m) === "EN_RETARD" || calculerRetard(m)
    ).length,
    termines: marches.filter((m) =>
      ["TERMINE", "CLOTURE"].includes(statutExecution(m))
    ).length,
  }), [marches]);

  const liste = useMemo(() => {
    const q = search.trim().toLowerCase();

    const poids = (m) => {
      const statut = statutExecution(m);

      return {
        EN_RETARD: 0,
        A_CREER: 1,
        EN_COURS: 2,
        NON_DEMARRE: 3,
        TERMINE: 4,
        CLOTURE: 5,
      }[statut] ?? 6;
    };

    return marches
      .filter((m) => {
        const texte = [
          m.reference,
          m.objet,
          m.lieuExecution,
          m.numeroContrat,
          m.nomSoumissionnaire,
        ].join(" ").toLowerCase();

        if (q && !texte.includes(q)) return false;

        if (!filtre) return true;

        return statutExecution(m) === filtre;
      })
      .sort((a, b) => {
        return poids(a) - poids(b) ||
          Number(b.idContrat || 0) - Number(a.idContrat || 0);
      });
  }, [marches, search, filtre]);

  /* ----- OUVERTURE DU FORMULAIRE ----- */

  const ouvrirCreation = (marche) => {
    setSelected(marche);
    setFormMode("create");
    setForm(creerFormulaire({
      dateDemarrage: marche.dateDebut || "",
      dateFinPrevue: "",
      avancement: 0,
    }));
    setError("");
    setFormOpen(true);
  };

  const ouvrirModification = (marche) => {
    setSelected(marche);
    setFormMode("edit");
    setForm(creerFormulaire(marche));
    setError("");
    setFormOpen(true);
  };

  const ouvrirDetail = (marche) => {
    setSelected(marche);
    setError("");
  };

  const fermerFormulaire = () => {
    if (busy) return;
    setFormOpen(false);
    setSelected(null);
  };

  const changerChamp = (champ, valeur) => {
    setForm((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }));
  };

  /* ----- ENREGISTREMENT DU SUIVI ----- */

  const enregistrerSuivi = async (event) => {
    event.preventDefault();

    if (!selected) return;

    setError("");

    const avancement = Number(form.avancement);

    if (!Number.isFinite(avancement) || avancement < 0 || avancement > 100) {
      setError("L'avancement doit être compris entre 0 et 100.");
      return;
    }

    if (avancement > 0 && !form.dateDemarrage) {
      setError("Veuillez renseigner la date de démarrage.");
      return;
    }

    if (
      form.dateDemarrage &&
      form.dateFinPrevue &&
      form.dateFinPrevue < form.dateDemarrage
    ) {
      setError("La date de fin prévue doit être après la date de démarrage.");
      return;
    }

    if (form.dateReceptionDefinitive && !form.dateReceptionProvisoire) {
      setError("La réception provisoire doit être enregistrée avant la réception définitive.");
      return;
    }

    const payload = {
      dateDemarrage: form.dateDemarrage || null,
      dateFinPrevue: form.dateFinPrevue || null,
      avancement,
      observations: form.observations.trim() || null,
      dateReceptionProvisoire: form.dateReceptionProvisoire || null,
      dateReceptionDefinitive: form.dateReceptionDefinitive || null,
    };

    setBusy(true);

    try {
      if (formMode === "create") {
        await apiFetch(
          `/api/suivis-marches/contrat/${selected.idContrat}`,
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        );

        setSuccessMessage("Le suivi du marché a été créé avec succès.");
      } else {
        await apiFetch(`/api/suivis-marches/${selected.idSuivi}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        setSuccessMessage("Le suivi du marché a été modifié avec succès.");
      }

      setFormOpen(false);
      setSelected(null);

      await chargerDonnees(false);
    } catch (err) {
      if (err?.status === 401) {
        router.replace("/");
        return;
      }

      setError(err.message || "Erreur lors de l'enregistrement du suivi.");
    } finally {
      setBusy(false);
    }
  };

  /* ----- CLÔTURE DU MARCHÉ ----- */

  const cloturerMarche = async () => {
    if (!confirmCloture?.idSuivi) return;

    setBusy(true);
    setError("");

    try {
      await apiFetch(
        `/api/suivis-marches/${confirmCloture.idSuivi}/cloturer`,
        { method: "POST" }
      );

      setConfirmCloture(null);
      setSelected(null);

      await chargerDonnees(false);

      setSuccessMessage("Le marché a été clôturé avec succès.");
    } catch (err) {
      if (err?.status === 401) {
        router.replace("/");
        return;
      }

      setError(err.message || "Impossible de clôturer ce marché.");
      setConfirmCloture(null);
    } finally {
      setBusy(false);
    }
  };

  /* ----- EXPORT CSV ----- */

  const exporterCSV = () => {
    const lignes = [
      [
        "Référence",
        "Numéro contrat",
        "Objet",
        "Soumissionnaire",
        "Montant",
        "Date démarrage",
        "Date fin prévue",
        "Avancement",
        "Statut",
        "Réception provisoire",
        "Réception définitive",
        "Date clôture",
      ],
      ...liste.map((m) => [
        m.reference || "",
        m.numeroContrat || "",
        m.objet || "",
        nomEntreprise(m),
        m.montant ?? "",
        m.dateDemarrage || "",
        m.dateFinPrevue || "",
        `${avancementValeur(m)} %`,
        statutInfo(statutExecution(m)).label,
        m.dateReceptionProvisoire || "",
        m.dateReceptionDefinitive || "",
        m.dateCloture || "",
      ]),
    ];

    const csv = lignes
      .map((ligne) =>
        ligne.map((cellule) =>
          `"${String(cellule).replace(/"/g, '""')}"`
        ).join(";")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");

    lien.href = url;
    lien.download = "suivi-execution-marches-spat.csv";

    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);

    URL.revokeObjectURL(url);
  };

  /* ----- NAVIGATION ET SESSION ----- */

  const naviguer = (item) => {
    setSidebarOpen(false);
    setNotificationOpen(false);

    if (item.id === PAGE_ACTIVE) return;

    router.push(item.href);
  };

  const deconnexion = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {}

    router.replace("/");
  };

  /* ----- CHARGEMENT ----- */

  if (loading) {
    return (
      <div className="spat-loading">
        <RefreshCw size={24} className="spat-spin" />
        Chargement du suivi des marchés...
      </div>
    );
  }

  const nomComplet = user?.nomComplet || "Responsable";

  /* =========================================================
     RENDU
  ========================================================= */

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
                className={`spat-nav-item ${
                  PAGE_ACTIVE === item.id ? "spat-nav-active" : ""
                }`}
                onClick={() => naviguer(item)}
              >
                <Icon size={19} />
                <span>{item.label}</span>

                {item.id === "suivi" && stats.retard > 0 && (
                  <span className="spat-nav-badge">{stats.retard}</span>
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
              <h1>Suivi des marchés</h1>
            </div>
          </div>

          <div className="spat-navbar-right">
            {/* Notifications */}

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
                {notifications.length > 0 && (
                  <span className="spat-notification-dot" />
                )}
              </button>

              {notificationOpen && (
                <div className="spat-notification-panel">
                  <div className="spat-notification-heading">
                    <strong>Notifications ({notifications.length})</strong>

                    <button
                      type="button"
                      onClick={() => setNotificationOpen(false)}
                      aria-label="Fermer"
                    >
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
                      {notifications.map((m) => (
                        <div className="spat-notification-item" key={m.idSuivi}>
                          <div className="spat-notification-icon">
                            <AlertTriangle size={18} />
                          </div>

                          <div className="spat-notification-body">
                            <strong>Retard d'exécution</strong>
                            <p>{m.objet}</p>
                            <small>
                              Échéance : {formatDate(m.dateFinPrevue)}
                            </small>
                          </div>
                        </div>
                      ))}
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

            {/* Paramètres */}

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

        {/* ===================== CONTENU ===================== */}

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

          {/* Barre de titre */}

          <div className="spat-page-toolbar">
            <div>
              <h2>Suivi de l'exécution des marchés</h2>
              <p>
                Suivez les contrats signés, l'avancement des travaux,
                les réceptions et la clôture des marchés.
              </p>
            </div>

            <div className="spat-tools-right">
              <button
                type="button"
                className="spat-button spat-button-secondary"
                onClick={exporterCSV}
              >
                <Download size={16} />
                Exporter
              </button>

              <button
                type="button"
                className="spat-button spat-button-secondary"
                onClick={() => chargerDonnees(false)}
                disabled={refreshing}
              >
                <RefreshCw
                  size={16}
                  className={refreshing ? "spat-spin" : ""}
                />
                Actualiser
              </button>
            </div>
          </div>

          {/* Statistiques */}

          <div className="spat-stats-grid">
            <StatCard
              icon={FileSignature}
              label="Contrats signés"
              value={stats.total}
              detail="Marchés concernés"
            />

            <StatCard
              icon={Clock}
              tone="warning"
              label="Suivis à créer"
              value={stats.aCreer}
              detail="Contrats sans suivi"
            />

            <StatCard
              icon={Activity}
              label="En cours"
              value={stats.enCours}
              detail="Exécution des marchés"
            />

            <StatCard
              icon={AlertTriangle}
              tone="danger"
              label="En retard"
              value={stats.retard}
              detail="Échéances dépassées"
            />

            <StatCard
              icon={CheckCircle2}
              tone="success"
              label="Terminés / clôturés"
              value={stats.termines}
              detail="Exécution terminée"
            />
          </div>

          {/* Tableau */}

          <section className="spat-panel">
            <div className="spat-panel-heading spat-panel-heading-wrap">
              <div>
                <h3>Liste des marchés à suivre</h3>
                <p>
                  {liste.length} marché(s) · Les retards et les suivis à créer
                  apparaissent en premier.
                </p>
              </div>
            </div>

            <div className="spat-table-tools">
              <div className="spat-search">
                <Search size={18} />

                <input
                  type="search"
                  placeholder="Rechercher par référence, contrat, objet, entreprise..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <label className="spat-select">
                <Filter size={17} />

                <select
                  value={filtre}
                  onChange={(e) => setFiltre(e.target.value)}
                >
                  {FILTRES.map((f) => (
                    <option value={f.value} key={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="spat-table-wrapper">
              <table className="spat-table">
                <thead>
                  <tr>
                    <th>Référence / Contrat</th>
                    <th>Marché / Bénéficiaire</th>
                    <th>Avancement</th>
                    <th>Date de fin prévue</th>
                    <th>Statut d'exécution</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {liste.map((marche) => {
                    const statut = statutExecution(marche);
                    const info = statutInfo(statut);
                    const retard = calculerRetard(marche);

                    return (
                      <tr key={marche.idContrat}>
                        <td>
                          <div className="spat-mono spat-ref">
                            {marche.reference || `AO-${marche.idOffre || "—"}`}
                          </div>

                          <small className="spat-muted">
                            {marche.numeroContrat || "Contrat signé"}
                          </small>
                        </td>

                        <td className="spat-cell-title">
                          <strong>{marche.objet}</strong>

                          <small>
                            {nomEntreprise(marche)}
                          </small>

                          <small>
                            {marche.lieuExecution || "Lieu non renseigné"}
                          </small>
                        </td>

                        <td>
                          <BarreAvancement valeur={marche.avancement} />
                        </td>

                        <td>
                          <strong>{formatDate(marche.dateFinPrevue)}</strong>

                          {retard && (
                            <div style={{ marginTop: 5 }}>
                              <StatusBadge
                                label="Échéance dépassée"
                                tone="danger"
                              />
                            </div>
                          )}
                        </td>

                        <td>
                          <StatusBadge
                            statut={statut}
                            label={info.label}
                            tone={info.tone}
                          />
                        </td>

                        <td>
                          <div className="spat-row-actions">
                            <button
                              type="button"
                              className="spat-icon-button spat-edit-button"
                              title="Voir les détails"
                              onClick={() => ouvrirDetail(marche)}
                            >
                              <Eye size={16} />
                            </button>

                            {!marche.idSuivi && (
                              <button
                                type="button"
                                className="spat-icon-button spat-ok-button"
                                title="Créer le suivi"
                                onClick={() => ouvrirCreation(marche)}
                              >
                                <Plus size={16} />
                              </button>
                            )}

                            {marche.idSuivi && statut !== "CLOTURE" && (
                              <button
                                type="button"
                                className="spat-icon-button spat-ok-button"
                                title="Modifier le suivi"
                                onClick={() => ouvrirModification(marche)}
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {liste.length === 0 && (
                    <tr>
                      <td colSpan="6">
                        <div className="spat-empty">
                          <Activity size={30} />

                          <strong>
                            {marches.length === 0
                              ? "Aucun contrat signé à suivre"
                              : "Aucun résultat trouvé"}
                          </strong>

                          <p>
                            {marches.length === 0
                              ? "Les contrats signés apparaîtront ici."
                              : "Modifiez votre recherche ou votre filtre."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <footer className="spat-footer">
            <span>© {annee} SPAT - Port de Toamasina</span>
            <span>Plateforme de gestion des appels d'offres</span>
          </footer>
        </section>
      </main>

      {/* =====================================================
          MODALE DÉTAIL DU MARCHÉ
      ===================================================== */}

      {selected && !formOpen && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <section className="spat-modal spat-modal-lg" role="dialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">SUIVI DU MARCHÉ</span>

                <h2>{selected.objet}</h2>

                <p className="spat-muted">
                  {selected.numeroContrat || "Contrat"} ·{" "}
                  {selected.reference || "Référence non renseignée"}
                </p>
              </div>

              <button
                type="button"
                className="spat-icon-button"
                onClick={() => setSelected(null)}
                aria-label="Fermer"
              >
                <X size={19} />
              </button>
            </div>

            <div
              className="spat-pub-top"
              style={{ justifyContent: "flex-start", flexWrap: "wrap" }}
            >
              <StatusBadge
                statut={statutExecution(selected)}
              />

              <StatusBadge
                label={
                  selected.statutContrat === "SIGNE"
                    ? "Contrat signé"
                    : "Contrat"
                }
                tone="success"
              />
            </div>

            <div style={{ margin: "20px 0" }}>
              <BarreAvancement valeur={selected.avancement} />
            </div>

            <div className="spat-detail-grid">
              <div className="spat-detail-item">
                <span>Numéro du contrat</span>
                <strong>{selected.numeroContrat || "—"}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Soumissionnaire retenu</span>
                <strong>{nomEntreprise(selected)}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Montant du contrat</span>
                <strong>{formatMontant(selected.montant)}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Date de signature</span>
                <strong>{formatDate(selected.dateSignature)}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Date de démarrage</span>
                <strong>{formatDate(selected.dateDemarrage)}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Date de fin prévue</span>
                <strong>{formatDate(selected.dateFinPrevue)}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Réception provisoire</span>
                <strong>{formatDate(selected.dateReceptionProvisoire)}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Réception définitive</span>
                <strong>{formatDate(selected.dateReceptionDefinitive)}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Date de clôture</span>
                <strong>{formatDate(selected.dateCloture)}</strong>
              </div>

              <div className="spat-detail-item">
                <span>Délai contractuel</span>
                <strong>
                  {selected.delaiValeur
                    ? `${selected.delaiValeur} ${selected.delaiUnite || "JOUR"}`
                    : "—"}
                </strong>
              </div>

              <div className="spat-detail-item full">
                <span>Lieu d'exécution</span>
                <strong>{selected.lieuExecution || "Non renseigné"}</strong>
              </div>

              <div className="spat-detail-item full">
                <span>Observations</span>
                <p>{selected.observations || "Aucune observation enregistrée."}</p>
              </div>
            </div>

            <div className="spat-modal-footer">
              <button
                type="button"
                className="spat-button spat-button-secondary"
                onClick={() => setSelected(null)}
              >
                Fermer
              </button>

              {!selected.idSuivi && (
                <button
                  type="button"
                  className="spat-button spat-button-primary"
                  onClick={() => ouvrirCreation(selected)}
                >
                  <Plus size={16} />
                  Créer le suivi
                </button>
              )}

              {selected.idSuivi && statutExecution(selected) !== "CLOTURE" && (
                <>
                  <button
                    type="button"
                    className="spat-button spat-button-secondary"
                    onClick={() => ouvrirModification(selected)}
                  >
                    <Pencil size={16} />
                    Modifier le suivi
                  </button>

                  <button
                    type="button"
                    className="spat-button spat-button-primary"
                    onClick={() => setConfirmCloture(selected)}
                  >
                    <CheckCircle2 size={16} />
                    Clôturer le marché
                  </button>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {/* =====================================================
          MODALE CRÉATION / MODIFICATION DU SUIVI
      ===================================================== */}

      {formOpen && selected && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fermerFormulaire();
          }}
        >
          <section className="spat-modal spat-modal-lg" role="dialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">
                  EXÉCUTION DU MARCHÉ
                </span>

                <h2>
                  {formMode === "create"
                    ? "Créer le suivi du marché"
                    : "Modifier le suivi du marché"}
                </h2>

                <p className="spat-muted">{selected.objet}</p>
              </div>

              <button
                type="button"
                className="spat-icon-button"
                onClick={fermerFormulaire}
                disabled={busy}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={enregistrerSuivi}>
              <div className="spat-detail-grid">
                <div className="spat-detail-item">
                  <span>Numéro du contrat</span>
                  <strong>{selected.numeroContrat || "—"}</strong>
                </div>

                <div className="spat-detail-item">
                  <span>Soumissionnaire</span>
                  <strong>{nomEntreprise(selected)}</strong>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 16,
                  marginTop: 22,
                }}
              >
                <label className="spat-form-field">
                  <span>
                    <CalendarDays size={15} /> Date de démarrage
                  </span>

                  <input
                    type="date"
                    value={form.dateDemarrage}
                    onChange={(e) => changerChamp("dateDemarrage", e.target.value)}
                  />
                </label>

                <label className="spat-form-field">
                  <span>
                    <CalendarDays size={15} /> Date de fin prévue
                  </span>

                  <input
                    type="date"
                    value={form.dateFinPrevue}
                    onChange={(e) => changerChamp("dateFinPrevue", e.target.value)}
                  />

                  <small>
                    Si cette date est laissée vide, le backend calcule
                    l'échéance à partir du délai contractuel et de la date
                    de début du contrat.
                  </small>
                </label>

                <label className="spat-form-field">
                  <span>
                    <Percent size={15} /> Avancement (%)
                  </span>

                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.avancement}
                    onChange={(e) => changerChamp("avancement", e.target.value)}
                    required
                  />
                </label>

                <label className="spat-form-field">
                  <span>
                    <ClipboardCheck size={15} /> Réception provisoire
                  </span>

                  <input
                    type="date"
                    value={form.dateReceptionProvisoire}
                    onChange={(e) =>
                      changerChamp("dateReceptionProvisoire", e.target.value)
                    }
                  />
                </label>

                <label className="spat-form-field">
                  <span>
                    <CheckCircle2 size={15} /> Réception définitive
                  </span>

                  <input
                    type="date"
                    value={form.dateReceptionDefinitive}
                    onChange={(e) =>
                      changerChamp("dateReceptionDefinitive", e.target.value)
                    }
                  />
                </label>
              </div>

              <label
                className="spat-form-field"
                style={{ display: "block", marginTop: 18 }}
              >
                <span>Observations sur l'exécution</span>

                <textarea
                  rows={4}
                  value={form.observations}
                  onChange={(e) => changerChamp("observations", e.target.value)}
                  placeholder="Saisir les remarques, les travaux réalisés, les difficultés rencontrées..."
                  style={{
                    width: "100%",
                    marginTop: 8,
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid var(--spat-border, #d1d5db)",
                    background: "var(--spat-card, #fff)",
                    color: "inherit",
                    resize: "vertical",
                    font: "inherit",
                  }}
                />
              </label>

              <div
                style={{
                  marginTop: 18,
                  padding: 13,
                  borderRadius: 9,
                  background: "var(--spat-soft-bg, rgba(37,99,235,.07))",
                  fontSize: 13,
                }}
              >
                <strong>Information :</strong> le statut d'exécution
                (non démarré, en cours, en retard ou terminé) est calculé
                automatiquement par le backend selon les dates et
                le pourcentage d'avancement.
              </div>

              <div className="spat-modal-footer">
                <button
                  type="button"
                  className="spat-button spat-button-secondary"
                  onClick={fermerFormulaire}
                  disabled={busy}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="spat-button spat-button-primary"
                  disabled={busy}
                >
                  {busy ? (
                    <>
                      <RefreshCw size={16} className="spat-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      {formMode === "create"
                        ? "Créer le suivi"
                        : "Enregistrer les modifications"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* =====================================================
          CONFIRMATION DE CLÔTURE
      ===================================================== */}

      {confirmCloture && (
        <div
          className="spat-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) {
              setConfirmCloture(null);
            }
          }}
        >
          <section className="spat-modal spat-modal-sm" role="alertdialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">CONFIRMATION</span>
                <h2>Clôturer ce marché ?</h2>
              </div>

              <button
                type="button"
                className="spat-icon-button"
                onClick={() => setConfirmCloture(null)}
                disabled={busy}
              >
                <X size={19} />
              </button>
            </div>

            <p className="spat-confirm-text">
              Vous allez clôturer le marché « {confirmCloture.objet} ».
              Cette action ne pourra plus être annulée depuis cette page.
            </p>

            <p className="spat-muted" style={{ fontSize: 13 }}>
              Vérifiez que l'avancement est à 100 % et que les réceptions
              provisoire et définitive ont bien été enregistrées.
            </p>

            <div className="spat-modal-footer">
              <button
                type="button"
                className="spat-button spat-button-secondary"
                onClick={() => setConfirmCloture(null)}
                disabled={busy}
              >
                Annuler
              </button>

              <button
                type="button"
                className="spat-button spat-button-primary"
                onClick={cloturerMarche}
                disabled={busy}
              >
                {busy ? (
                  <>
                    <RefreshCw size={16} className="spat-spin" />
                    Clôture...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    Confirmer la clôture
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
