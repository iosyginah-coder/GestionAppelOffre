"use client";

/* EMPLACEMENT : app/dashboard/responsable/listetransmise/page.jsx */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, FileText, ChartNoAxesCombined, Megaphone, ClipboardList, Inbox, FileSignature,
  Activity, Bell, Settings, Menu, X, LogOut, Sun, Moon, ShieldCheck, CheckCircle2, AlertTriangle,
  AlertCircle, Search, RefreshCw, CalendarDays, ChevronDown, Filter, Download, Trophy, UserRound,
  Building2, Send, Clock,
} from "lucide-react";

import "../../../css/admin.css";
import "../../../css/responsable.css";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/$/, "");
const THEME_KEY = "spat-responsable-theme";
const TOTAL_POINTS = 20;
const PAGE_ACTIVE = "listetransmise";

/* Endpoints du ResponsableClassementController (backend) :
   - GET  /api/classements/responsable                       -> listes transmises par l'évaluateur
   - POST /api/classements/responsable/appel/{id}/publier    -> publier les retenus d'un appel */
const RECUS_URL = "/api/classements/responsable";
const publierUrl = (idAppel) => `${RECUS_URL}/appel/${idAppel}/publier`;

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

const STATUS_TONES = { BROUILLON: "warning", PUBLIE: "info", CLOTURE: "purple", ATTRIBUE: "success", ANNULE: "danger" };

const PAGE_CSS = `
.pg{--pg-card:#fff;--pg-line:#e3e9f3;--pg-text:#14213d;--pg-soft:#64748b;--pg-bg:#f5f8fd;--pg-track:#e8edf5;color:var(--pg-text)}
.spat-dark-mode .pg{--pg-card:#151d30;--pg-line:#26324a;--pg-text:#e8eefb;--pg-soft:#93a1bd;--pg-bg:#1b2540;--pg-track:#26324a}
.lt-group{margin-bottom:18px;overflow:hidden}
.lt-group-head{display:flex;align-items:flex-start;gap:14px;padding:18px;border-bottom:1px solid var(--pg-line);flex-wrap:wrap}
.lt-group-title{flex:1;min-width:220px}
.lt-group-title h3{margin:8px 0 6px;font-size:16px}
.lt-group-ref{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.lt-group-meta{display:flex;flex-wrap:wrap;gap:6px 16px;color:var(--pg-soft);font-size:12.5px}
.lt-group-meta span{display:inline-flex;align-items:center;gap:6px}
.lt-group-side{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.lt-count{padding:5px 11px;border-radius:30px;background:#e6efff;color:#1768e5;font-size:12.5px;font-weight:800}
.lt-expand{flex:none;width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--pg-line);border-radius:8px;background:var(--pg-card);color:var(--pg-text);cursor:pointer}
.lt-expand svg{transition:transform .2s;transform:rotate(-90deg)}
.lt-expand.open svg{transform:rotate(0deg)}
.lt-rank{display:inline-flex;align-items:center;justify-content:center;min-width:40px;padding:5px 10px;border-radius:30px;background:var(--pg-bg);border:1px solid var(--pg-line);font-weight:800;font-size:13px}
.lt-rank.top1{background:#fef3c7;border-color:#f5d97a;color:#b45309}
.lt-rank.top2{background:#e8edf5;border-color:#cbd5e1;color:#475569}
.lt-rank.top3{background:#ffedd5;border-color:#fdba74;color:#c2410c}
.lt-gauge{min-width:150px}
.lt-gauge-head{margin-bottom:6px;font-size:12.5px}
.lt-track{height:8px;background:var(--pg-track);border-radius:30px;overflow:hidden}
.lt-fill{height:100%;border-radius:30px;background:#1768e5;transition:width .25s}
`;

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
    throw new Error("Impossible de contacter le backend. Vérifiez que Spring Boot fonctionne sur le port 8080.");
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
    if (response.status === 401) message = "Votre session a expiré. Veuillez vous reconnecter.";
    else if (response.status === 403) message = data?.message || "Accès refusé. Seul le Responsable des marchés peut effectuer cette action.";
    else message = data?.message || data?.detail || data?.error || `Erreur serveur (${response.status}).`;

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

function versDate(value) {
  if (!value) return null;

  // Spring peut sérialiser une LocalDateTime sous forme de tableau [a, m, j, h, min, s]
  const date = Array.isArray(value)
    ? new Date(value[0], (value[1] || 1) - 1, value[2] || 1, value[3] || 0, value[4] || 0, value[5] || 0)
    : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const d = versDate(value);
  return d ? d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
}

function formatDateHeure(value) {
  const d = versDate(value);
  return d
    ? d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";
}

function nombreOuNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function formatNote(value) {
  const n = nombreOuNull(value);
  return n === null ? "—" : n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function libelleType(type) {
  const t = String(type || "").toUpperCase();
  if (!t) return "—";
  return t === "FOURNISSEUR" ? "Entreprise" : "Personne physique";
}

function libelleStatutAppel(statut) {
  const labels = { BROUILLON: "Brouillon", PUBLIE: "Publié", CLOTURE: "Clôturé", ATTRIBUE: "Attribué", ANNULE: "Annulé" };
  return labels[String(statut || "").toUpperCase()] || statut || "";
}

const initiale = (nom) => String(nom || "?").trim().charAt(0).toUpperCase() || "?";

function StatusBadge({ statut, label, tone }) {
  const t = tone || STATUS_TONES[(statut || "").toUpperCase()] || "neutral";
  return <span className={`spat-badge spat-badge-${t}`}>{label}</span>;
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

/* Transforme la réponse du backend en groupes prêts à afficher. */
function normaliserGroupes(data, appelsParId) {
  return extraireListe(data)
    .filter((g) => g && typeof g === "object")
    .map((g) => {
      const id = Number(g.idAppelOffre);
      const appel = appelsParId.get(id) || null;

      const soumissionnaires = (Array.isArray(g.soumissionnaires) ? g.soumissionnaires : [])
        .map((s) => ({
          idOffre: s.idOffre,
          nom: s.nom || (s.idOffre != null ? `Offre n° ${s.idOffre}` : "Soumissionnaire"),
          rang: nombreOuNull(s.rang),
          note: nombreOuNull(s.note),
          publie: String(s.decision || "").toUpperCase() === "PUBLIE",
          type: s.typeSoumissionnaire || "",
          dateTransmission: s.dateTransmission || null,
          evaluateur: s.evaluateur || "",
        }))
        .sort((a, b) => {
          const ra = a.rang ?? Number.MAX_SAFE_INTEGER;
          const rb = b.rang ?? Number.MAX_SAFE_INTEGER;
          if (ra !== rb) return ra - rb;
          return (b.note ?? -1) - (a.note ?? -1);
        });

      let derniere = null;
      let evaluateur = "";

      soumissionnaires.forEach((s) => {
        const d = versDate(s.dateTransmission);
        if (d && (!derniere || d > derniere)) derniere = d;
        if (!evaluateur && s.evaluateur) evaluateur = s.evaluateur;
      });

      const nbPublies = soumissionnaires.filter((s) => s.publie).length;

      return {
        id,
        reference: g.reference || appel?.reference || `AO-${id}`,
        objet: g.objet || appel?.objet || "Appel d'offres",
        lieu: appel?.lieuExecution || "",
        statutAppel: appel?.statut || "",
        dateLimite: appel?.dateLimiteDepot || null,
        soumissionnaires,
        nbPublies,
        // « publie » vaut true seulement si TOUS les retenus sont publiés
        publie: Boolean(g.publie) && soumissionnaires.length > 0,
        resteAPublier: soumissionnaires.length - nbPublies,
        derniereTransmission: derniere,
        evaluateur,
      };
    })
    .filter((g) => Number.isFinite(g.id))
    .sort((a, b) => {
      if (a.publie !== b.publie) return a.publie ? 1 : -1;
      return b.id - a.id;
    });
}

function telechargerCSV(groupe) {
  const lignes = [
    ["Référence", "Objet", "Rang", "Soumissionnaire", "Type", "Note /20", "État", "Date de transmission"],
    ...groupe.soumissionnaires.map((s) => [
      groupe.reference, groupe.objet, s.rang ?? "", s.nom,
      s.type ? libelleType(s.type) : "",
      s.note !== null ? formatNote(s.note) : "",
      s.publie ? "Publié" : "En attente de publication",
      s.dateTransmission ? formatDateHeure(s.dateTransmission) : "",
    ]),
  ];

  const csv = lignes.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");

  lien.href = url;
  lien.download = `liste-transmise-${String(groupe.reference).replace(/[^\w-]+/g, "_")}.csv`;
  document.body.appendChild(lien);
  lien.click();
  document.body.removeChild(lien);
  URL.revokeObjectURL(url);
}

/* =========================================================
   PAGE
========================================================= */

export default function ListeTransmisePage() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [appels, setAppels] = useState([]);
  const [brut, setBrut] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [publication, setPublication] = useState(null);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [filtreAppel, setFiltreAppel] = useState("");
  const [filtreEtat, setFiltreEtat] = useState("");
  const [fermes, setFermes] = useState({});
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

        const [recusData, appelsData] = await Promise.all([
          apiFetch(RECUS_URL),
          // Les détails des appels (lieu, statut, date limite) sont facultatifs
          apiFetch("/api/appel-offres").catch(() => []),
        ]);

        setBrut(extraireListe(recusData));
        setAppels(extraireListe(appelsData));
      } catch (err) {
        if (err?.status === 401) {
          router.replace("/");
          return;
        }
        setError(err.message || "Erreur lors du chargement des listes transmises.");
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
    const t = setTimeout(() => setSuccessMessage(""), 5000);
    return () => clearTimeout(t);
  }, [successMessage]);

  /* ---------- Données dérivées ---------- */

  const appelsParId = useMemo(() => {
    const map = new Map();
    appels.forEach((a) => {
      const id = Number(a?.idAppelOffre);
      if (Number.isFinite(id)) map.set(id, a);
    });
    return map;
  }, [appels]);

  const groupes = useMemo(() => normaliserGroupes(brut, appelsParId), [brut, appelsParId]);

  const groupesFiltres = useMemo(() => {
    const q = search.trim().toLowerCase();

    return groupes
      .filter((g) => !filtreAppel || String(g.id) === filtreAppel)
      .filter((g) => {
        if (filtreEtat === "attente") return !g.publie;
        if (filtreEtat === "publie") return g.publie;
        return true;
      })
      .map((g) => {
        if (!q) return g;

        // Si la recherche correspond à l'appel, on garde toute sa liste ;
        // sinon on ne garde que les soumissionnaires correspondants.
        if (`${g.reference} ${g.objet} ${g.lieu}`.toLowerCase().includes(q)) return g;

        const correspondants = g.soumissionnaires.filter((s) => s.nom.toLowerCase().includes(q));
        return correspondants.length > 0 ? { ...g, soumissionnaires: correspondants } : null;
      })
      .filter(Boolean);
  }, [groupes, search, filtreAppel, filtreEtat]);

  const stats = useMemo(() => {
    const total = groupes.reduce((n, g) => n + g.soumissionnaires.length, 0);
    const publies = groupes.filter((g) => g.publie).length;
    return { appels: groupes.length, soumissionnaires: total, enAttente: groupes.length - publies, publies };
  }, [groupes]);

  /* ---------- Publication d'un appel ---------- */

  const lancerPublication = async (g) => {
    setPublication(g.id);
    setError("");
    setSuccessMessage("");

    try {
      const res = await apiFetch(publierUrl(g.id), { method: "POST" });
      setSuccessMessage(res?.message || `Le résultat de ${g.reference} a été publié.`);
      await chargerDonnees(false);
    } catch (err) {
      if (err?.status === 401) {
        router.replace("/");
        return;
      }
      setError(err.message || "Publication impossible.");
    } finally {
      setPublication(null);
    }
  };

  const publierAppel = (g) => {
    if (publication !== null || g.publie) return;

    setConfirmState({
      title: "Publier le résultat ?",
      message: `${g.reference} : ${g.resteAPublier} soumissionnaire(s) retenu(s) par l'évaluateur seront publiés.`,
      confirmLabel: "Publier",
      onConfirm: () => lancerPublication(g),
    });
  };

  /* ---------- Navigation ---------- */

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

  /* ---------- Rendu ---------- */

  if (loading) {
    return (
      <div className="spat-loading">
        <RefreshCw size={24} className="spat-spin" />
        Chargement des listes transmises...
      </div>
    );
  }

  const nomComplet = user?.nomComplet || "Responsable";

  return (
    <div
      className={`spat-admin ${darkMode ? "spat-dark-mode" : ""}`}
      onClick={(event) => {
        if (!event.target.closest(".spat-settings-wrapper")) setSettingsOpen(false);
        if (!event.target.closest(".spat-notification-wrapper")) setNotificationOpen(false);
      }}
    >
      <style>{PAGE_CSS}</style>

      {sidebarOpen && (
        <button type="button" className="spat-sidebar-overlay" aria-label="Fermer le menu" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ===================== SIDEBAR ===================== */}
      <aside className={`spat-sidebar ${sidebarOpen ? "spat-sidebar-open" : ""}`}>
        <div className="spat-brand">
          <div className="spat-brand-logo"><img src="/spat.png" alt="Logo SPAT" /></div>
          <div className="spat-brand-text">
            <strong>SPAT</strong>
            <span>Port de Toamasina</span>
          </div>
          <button type="button" className="spat-mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Fermer">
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
                className={`spat-nav-item ${PAGE_ACTIVE === item.id ? "spat-nav-active" : ""}`}
                onClick={() => naviguer(item)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.id === "listetransmise" && stats.enAttente > 0 && (
                  <span className="spat-nav-badge">{stats.enAttente}</span>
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
            <button type="button" className="spat-mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu">
              <Menu size={22} />
            </button>
            <div>
              <div className="spat-breadcrumb">SPAT / Responsable</div>
              <h1>Listes transmises</h1>
            </div>
          </div>

          <div className="spat-navbar-right">
            <div className="spat-notification-wrapper">
              <button
                type="button"
                className="spat-notification-button"
                aria-label="Notifications"
                onClick={() => { setNotificationOpen((v) => !v); setSettingsOpen(false); }}
              >
                <Bell size={20} />
                {stats.enAttente > 0 && <span className="spat-notification-dot" />}
              </button>

              {notificationOpen && (
                <div className="spat-notification-panel">
                  <div className="spat-notification-heading">
                    <strong>Notifications ({stats.enAttente})</strong>
                    <button type="button" onClick={() => setNotificationOpen(false)} aria-label="Fermer"><X size={16} /></button>
                  </div>

                  {stats.enAttente === 0 ? (
                    <div className="spat-notification-empty">
                      <CheckCircle2 size={21} />
                      <p>Aucune nouvelle notification.</p>
                    </div>
                  ) : (
                    <div className="spat-notification-list">
                      <div className="spat-notification-item">
                        <div className="spat-notification-icon"><AlertTriangle size={18} /></div>
                        <div className="spat-notification-body">
                          <strong>Résultats à publier</strong>
                          <p>{stats.enAttente} liste(s) transmise(s) attendent votre décision.</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <button type="button" className="spat-notification-footer" onClick={() => setNotificationOpen(false)}>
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
                onClick={() => { setSettingsOpen((v) => !v); setNotificationOpen(false); }}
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
              <h2>Listes transmises par l'évaluateur</h2>
              <p>Pour chaque appel d'offres, retrouvez les soumissionnaires classés et retenus, puis publiez le résultat.</p>
            </div>
            <div className="spat-tools-right">
              <button type="button" className="spat-button spat-button-secondary" onClick={() => chargerDonnees(false)} disabled={refreshing}>
                <RefreshCw size={16} className={refreshing ? "spat-spin" : ""} /> Actualiser
              </button>
            </div>
          </div>

          <div className="pg">
            {/* STATISTIQUES */}
            <div className="spat-stats-grid">
              <StatCard icon={Inbox} label="Appels d'offres reçus" value={stats.appels} detail="Listes transmises par l'évaluateur" />
              <StatCard icon={Trophy} tone="success" label="Soumissionnaires retenus" value={stats.soumissionnaires} detail="Toutes listes confondues" />
              <StatCard icon={Clock} tone="warning" label="À publier" value={stats.enAttente} detail="En attente de votre décision" />
              <StatCard icon={CheckCircle2} label="Résultats publiés" value={stats.publies} detail="Appels dont la liste est publiée" />
            </div>

            {/* RECHERCHE + FILTRES */}
            <section className="spat-panel" style={{ marginBottom: 18 }}>
              <div className="spat-table-tools">
                <div className="spat-search">
                  <Search size={18} />
                  <input
                    type="search"
                    placeholder="Rechercher par référence, objet, soumissionnaire..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <div className="spat-tools-right">
                  <label className="spat-select">
                    <Filter size={17} />
                    <select value={filtreAppel} onChange={(e) => setFiltreAppel(e.target.value)}>
                      <option value="">Tous les appels d'offres</option>
                      {groupes.map((g) => (
                        <option key={g.id} value={String(g.id)}>{g.reference} — {g.objet}</option>
                      ))}
                    </select>
                  </label>

                  <label className="spat-select">
                    <Filter size={17} />
                    <select value={filtreEtat} onChange={(e) => setFiltreEtat(e.target.value)}>
                      <option value="">Tous les états</option>
                      <option value="attente">À publier</option>
                      <option value="publie">Publiés</option>
                    </select>
                  </label>
                </div>
              </div>
            </section>

            {/* LISTES PAR APPEL D'OFFRES */}
            {groupesFiltres.length === 0 ? (
              <section className="spat-panel">
                <div className="spat-empty">
                  <Inbox size={32} />
                  <strong>{groupes.length === 0 ? "Aucune liste transmise pour le moment" : "Aucun résultat trouvé"}</strong>
                  <p>
                    {groupes.length === 0
                      ? "Dès que l'évaluateur transmettra la sélection d'un appel d'offres, elle apparaîtra ici."
                      : "Modifiez votre recherche ou vos filtres."}
                  </p>
                </div>
              </section>
            ) : (
              groupesFiltres.map((g) => {
                const ouvert = !fermes[g.id];
                const enCours = publication === g.id;

                return (
                  <section className="spat-panel lt-group" key={g.id}>
                    <div className="lt-group-head">
                      <button
                        type="button"
                        className={`lt-expand ${ouvert ? "open" : ""}`}
                        onClick={() => setFermes((p) => ({ ...p, [g.id]: !p[g.id] }))}
                        title={ouvert ? "Masquer la liste" : "Afficher la liste"}
                      >
                        <ChevronDown size={17} />
                      </button>

                      <div className="lt-group-title">
                        <div className="lt-group-ref">
                          <span className="spat-mono spat-ref">{g.reference}</span>
                          {g.statutAppel && <StatusBadge statut={g.statutAppel} label={libelleStatutAppel(g.statutAppel)} />}
                          {g.publie
                            ? <StatusBadge tone="success" label="Résultat publié" />
                            : <StatusBadge tone="warning" label="À publier" />}
                        </div>

                        <h3>{g.objet}</h3>

                        <div className="lt-group-meta">
                          {g.lieu && <span><Building2 size={14} />{g.lieu}</span>}
                          {g.dateLimite && <span><CalendarDays size={14} />Limite : {formatDate(g.dateLimite)}</span>}
                          {g.derniereTransmission && <span><Send size={14} />Transmise le {formatDateHeure(g.derniereTransmission)}</span>}
                          {g.evaluateur && <span><UserRound size={14} />{g.evaluateur}</span>}
                        </div>
                      </div>

                      <div className="lt-group-side">
                        <span className="lt-count">{g.soumissionnaires.length} soumissionnaire(s)</span>

                        <button type="button" className="spat-button spat-button-secondary spat-button-sm" onClick={() => telechargerCSV(g)}>
                          <Download size={15} /> Exporter
                        </button>

                        {!g.publie && (
                          <button
                            type="button"
                            className="spat-button spat-button-primary spat-button-sm"
                            disabled={publication !== null}
                            onClick={() => publierAppel(g)}
                          >
                            {enCours ? <RefreshCw size={15} className="spat-spin" /> : <Megaphone size={15} />}
                            Publier le résultat
                          </button>
                        )}
                      </div>
                    </div>

                    {ouvert && (
                      <div className="spat-table-wrapper">
                        <table className="spat-table">
                          <thead>
                            <tr>
                              <th>Rang</th>
                              <th>Soumissionnaire</th>
                              <th>Type</th>
                              <th>Note pondérée</th>
                              <th>État</th>
                            </tr>
                          </thead>

                          <tbody>
                            {g.soumissionnaires.map((s) => {
                              const pourcentage = s.note !== null ? Math.max(0, Math.min(100, (s.note / TOTAL_POINTS) * 100)) : 0;
                              const top = s.rang >= 1 && s.rang <= 3 ? `top${s.rang}` : "";

                              return (
                                <tr key={`${g.id}-${s.idOffre ?? s.nom}`}>
                                  <td><span className={`lt-rank ${top}`}>{s.rang !== null ? s.rang : "—"}</span></td>

                                  <td className="spat-cell-title">
                                    <strong>{s.nom}</strong>
                                    {s.idOffre != null && <small>Offre n° {s.idOffre}</small>}
                                  </td>

                                  <td>{libelleType(s.type)}</td>

                                  <td>
                                    <div className="lt-gauge">
                                      <div className="lt-gauge-head">
                                        <strong>{s.note !== null ? `${formatNote(s.note)} / ${TOTAL_POINTS}` : "—"}</strong>
                                      </div>
                                      <div className="lt-track">
                                        <div className="lt-fill" style={{ width: `${pourcentage}%` }} />
                                      </div>
                                    </div>
                                  </td>

                                  <td>
                                    {s.publie
                                      ? <StatusBadge tone="success" label="Publié" />
                                      : <StatusBadge tone="warning" label="En attente" />}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </div>

          <footer className="spat-footer">
            <span>© {annee} SPAT - Port de Toamasina</span>
            <span>Plateforme de gestion des appels d'offres</span>
          </footer>
        </section>
      </main>

      {/* ===================== CONFIRMATION ===================== */}
      {confirmState && (
        <div className="spat-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmState(null); }}>
          <section className="spat-modal spat-modal-sm" role="alertdialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">CONFIRMATION</span>
                <h2>{confirmState.title}</h2>
              </div>
            </div>

            <p className="spat-confirm-text">{confirmState.message}</p>

            <div className="spat-modal-footer">
              <button type="button" className="spat-button spat-button-secondary" onClick={() => setConfirmState(null)}>Retour</button>
              <button
                type="button"
                className="spat-button spat-button-primary"
                onClick={() => { const fn = confirmState.onConfirm; setConfirmState(null); fn(); }}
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
