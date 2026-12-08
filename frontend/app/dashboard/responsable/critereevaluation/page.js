"use client";

/* EMPLACEMENT : app/dashboard/responsable/critereevaluation/page.jsx */

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, FileText, ChartNoAxesCombined, Megaphone, ClipboardList, Inbox, FileSignature,
  Activity, Bell, Settings, Menu, X, LogOut, Sun, Moon, ShieldCheck, CheckCircle2, AlertTriangle,
  AlertCircle, Search, Plus, Trash2, Save, RefreshCw, ChevronDown, Filter, Eye, Target,
} from "lucide-react";

import "../../../css/admin.css";
import "../../../css/responsable.css";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/$/, "");
const TOTAL_POINTS = 20;
const THEME_KEY = "spat-responsable-theme";
const PAGE_ACTIVE = "critereevaluation";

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

const FORM_VIDE = { nomCritere: "", description: "", ponderation: "" };

const PAGE_CSS = `
.pg{--pg-card:#fff;--pg-line:#e3e9f3;--pg-text:#14213d;--pg-soft:#64748b;--pg-bg:#f5f8fd;--pg-track:#e8edf5;color:var(--pg-text)}
.spat-dark-mode .pg{--pg-card:#151d30;--pg-line:#26324a;--pg-text:#e8eefb;--pg-soft:#93a1bd;--pg-bg:#1b2540;--pg-track:#26324a}
.cr-info{display:flex;align-items:flex-start;gap:12px;padding:15px;margin-bottom:18px;border-radius:12px;background:var(--pg-bg);border:1px solid var(--pg-line);font-size:13.5px;line-height:1.6}
.cr-info svg{flex:none;color:#1768e5}
.cr-chip{display:inline-flex;padding:4px 10px;border-radius:30px;font-size:12px;font-weight:700;margin-top:8px}
.cr-chip.ok{background:#dcfce7;color:#15803d}
.cr-chip.warn{background:#fef3c7;color:#b45309}
.cr-chip.todo{background:#fee2e2;color:#b91c1c}
.cr-gauge{min-width:150px}
.cr-gauge-head{display:flex;justify-content:space-between;gap:10px;margin-bottom:6px;font-size:12.5px}
.cr-gauge-head span{color:var(--pg-soft)}
.cr-track{height:8px;background:var(--pg-track);border-radius:30px;overflow:hidden}
.cr-fill{height:100%;border-radius:30px;transition:width .25s}
.cr-expand{width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--pg-line);border-radius:8px;background:var(--pg-card);color:var(--pg-text);cursor:pointer}
.cr-expand svg{transition:transform .2s}
.cr-expand.open svg{transform:rotate(180deg)}
.cr-detail{padding:18px!important;background:var(--pg-bg)}
.cr-section-title{display:flex;align-items:center;gap:8px;margin:18px 0 12px;font-size:15px}
.cr-section-title span{font-size:12px;padding:2px 9px;border-radius:30px;background:var(--pg-bg);border:1px solid var(--pg-line);color:var(--pg-soft)}
.cr-detail-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.cr-criterion{padding:15px;border:1px solid var(--pg-line);border-radius:12px;background:var(--pg-card)}
.cr-criterion-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.cr-criterion-name{display:flex;gap:10px;align-items:flex-start;min-width:0}
.cr-number{flex:none;width:27px;height:27px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:#1768e5;color:#fff;font-size:12px;font-weight:700}
.cr-criterion p{margin:5px 0 0;color:var(--pg-soft);font-size:12.5px;line-height:1.5}
.cr-points{flex:none;padding:4px 9px;border-radius:8px;background:#e6efff;color:#1768e5;font-weight:800;font-size:13px}
.cr-detail-footer{display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:15px;color:var(--pg-soft);font-size:13px}
.cr-detail-footer strong{color:var(--pg-text)}
.cr-empty{padding:17px;border:1px dashed var(--pg-line);border-radius:10px;background:var(--pg-card);color:var(--pg-soft);font-size:13px}
.cr-modal-appel{padding:14px;margin-bottom:16px;border:1px solid var(--pg-line);border-radius:12px;background:var(--pg-bg)}
.cr-modal-appel b{color:#1768e5;font-size:12px}
.cr-modal-appel h3{margin:5px 0;font-size:16px}
.cr-modal-appel span{color:var(--pg-soft);font-size:12px}
.cr-modal-total{margin-top:12px}
.cr-form-grid{display:grid;grid-template-columns:minmax(0,1fr) 180px;gap:14px}
.cr-form-grid .full{grid-column:1/-1}
.cr-form-grid small{display:block;margin-top:5px;color:var(--pg-soft);font-size:12px}
@media(max-width:720px){.cr-form-grid{grid-template-columns:1fr}}
`;

/* =========================================================
   FONCTIONS API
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
    else if (response.status === 403) message = "Accès refusé. Seul le Responsable des marchés peut effectuer cette action.";
    else message = data?.message || data?.detail || data?.error || `Erreur serveur (${response.status}).`;

    const erreur = new Error(message);
    erreur.status = response.status;
    throw erreur;
  }

  return data;
}

function extraireListe(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

const statutDe = (appel) => String(appel?.statut || "").toUpperCase();
const initiale = (nom) => String(nom || "?").trim().charAt(0).toUpperCase() || "?";

function idAppelDuCritere(critere) {
  return Number(critere?.idAppelOffre ?? critere?.appelOffre?.idAppelOffre ?? critere?.id_appel_offre);
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatPoints(value) {
  return Number(value || 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

const couleurJauge = (etat) => (etat === "ok" ? "#15803d" : etat === "warn" ? "#f59e0b" : "#cbd5e1");
const libelleEtat = { ok: "Grille complète", warn: "Grille incomplète", todo: "À définir" };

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

/* =========================================================
   PAGE PRINCIPALE
========================================================= */

export default function CritereEvaluationPage() {
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [appels, setAppels] = useState([]);
  const [liens, setLiens] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [filtre, setFiltre] = useState("");
  const [ouverts, setOuverts] = useState({});

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [annee, setAnnee] = useState("");

  const [appelModal, setAppelModal] = useState(null);
  const [form, setForm] = useState(FORM_VIDE);
  const [modalError, setModalError] = useState("");
  const [modalSuccess, setModalSuccess] = useState("");
  const [aSupprimer, setASupprimer] = useState(null);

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

  /* ----- CHARGEMENT ----- */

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

        const [appelsData, criteresData] = await Promise.all([
          apiFetch("/api/appel-offres"),
          apiFetch("/api/appel-offre-criteres"),
        ]);

        setAppels(extraireListe(appelsData));
        setLiens(extraireListe(criteresData));
      } catch (err) {
        if (err?.status === 401) {
          router.replace("/");
          return;
        }
        setError(err.message || "Erreur lors du chargement des données.");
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

  /* ----- DONNÉES CALCULÉES ----- */

  const appelsPublies = useMemo(
    () => appels.filter((a) => statutDe(a) === "PUBLIE").sort((a, b) => Number(b.idAppelOffre) - Number(a.idAppelOffre)),
    [appels]
  );

  const criteresParAppel = useMemo(() => {
    const resultat = new Map();

    liens.forEach((critere) => {
      const id = idAppelDuCritere(critere);
      if (!Number.isFinite(id)) return;
      if (!resultat.has(id)) resultat.set(id, []);
      resultat.get(id).push(critere);
    });

    return resultat;
  }, [liens]);

  const obtenirGrille = useCallback(
    (appel) => {
      const liste = criteresParAppel.get(Number(appel.idAppelOffre)) || [];
      const total = liste.reduce((somme, c) => somme + Number(c.ponderation || 0), 0);

      let etat = "todo";
      if (liste.length > 0) etat = Math.abs(total - TOTAL_POINTS) < 0.005 ? "ok" : "warn";

      return { liste, total, etat };
    },
    [criteresParAppel]
  );

  const stats = useMemo(() => {
    let completes = 0;
    let incompletes = 0;
    let sansCritere = 0;

    appelsPublies.forEach((appel) => {
      const grille = obtenirGrille(appel);
      if (grille.etat === "ok") completes++;
      else if (grille.etat === "warn") incompletes++;
      else sansCritere++;
    });

    return { total: appelsPublies.length, completes, incompletes, sansCritere };
  }, [appelsPublies, obtenirGrille]);

  const appelsFiltres = useMemo(() => {
    const q = search.trim().toLowerCase();

    return appelsPublies.filter((appel) => {
      const texte = [appel.reference, appel.objet, appel.lieuExecution].join(" ").toLowerCase();
      return (!q || texte.includes(q)) && (!filtre || obtenirGrille(appel).etat === filtre);
    });
  }, [appelsPublies, search, filtre, obtenirGrille]);

  /* ----- MODALE ----- */

  const ouvrirModal = (appel) => {
    setAppelModal(appel);
    setForm(FORM_VIDE);
    setModalError("");
    setModalSuccess("");
  };

  const fermerModal = () => {
    if (saving || deletingId) return;
    setAppelModal(null);
    setForm(FORM_VIDE);
    setModalError("");
    setModalSuccess("");
  };

  const grilleModal = appelModal ? obtenirGrille(appelModal) : { liste: [], total: 0, etat: "todo" };
  const pointsDisponibles = Math.max(0, TOTAL_POINTS - grilleModal.total);

  const modifierChamp = (champ, valeur) => setForm((previous) => ({ ...previous, [champ]: valeur }));

  const recharger = async () => setLiens(extraireListe(await apiFetch("/api/appel-offre-criteres")));

  /* ----- CRÉER UN CRITÈRE : POST /api/appel-offre-criteres/creer ----- */

  const enregistrerCritere = async (event) => {
    event.preventDefault();
    if (!appelModal || saving) return;

    setModalError("");
    setModalSuccess("");

    const nom = form.nomCritere.trim();
    const description = form.description.trim();
    const ponderation = Number(form.ponderation);

    if (!nom) return setModalError("Le nom du critère est obligatoire.");

    if (!Number.isFinite(ponderation) || ponderation <= 0 || ponderation > TOTAL_POINTS) {
      return setModalError("La pondération doit être supérieure à 0 et inférieure ou égale à 20.");
    }

    if (ponderation > pointsDisponibles + 0.0001) {
      return setModalError(`Il ne reste que ${formatPoints(pointsDisponibles)} point(s) disponible(s) pour cet appel d'offres.`);
    }

    setSaving(true);

    try {
      await apiFetch("/api/appel-offre-criteres/creer", {
        method: "POST",
        body: JSON.stringify({ idAppelOffre: Number(appelModal.idAppelOffre), nomCritere: nom, description, ponderation }),
      });

      await recharger();
      setForm(FORM_VIDE);
      setModalSuccess(`Le critère « ${nom} » a été enregistré avec succès.`);
      setSuccessMessage(`Critère « ${nom} » enregistré dans l'appel d'offres ${appelModal.reference || ""}.`);
      setOuverts((previous) => ({ ...previous, [Number(appelModal.idAppelOffre)]: true }));
    } catch (err) {
      if (err?.status === 401) return router.replace("/");
      setModalError(err.message || "Impossible d'enregistrer le critère.");
    } finally {
      setSaving(false);
    }
  };

  /* ----- SUPPRIMER UN CRITÈRE : DELETE /api/appel-offre-criteres/{id} ----- */

  const supprimerCritere = async (critere) => {
    setASupprimer(null);
    setModalError("");
    setModalSuccess("");
    setDeletingId(critere.idAppelOffreCritere);

    try {
      await apiFetch(`/api/appel-offre-criteres/${critere.idAppelOffreCritere}`, { method: "DELETE" });
      await recharger();
      setModalSuccess(`Le critère « ${critere.nomCritere} » a été supprimé.`);
      setSuccessMessage(`Critère « ${critere.nomCritere} » supprimé.`);
    } catch (err) {
      if (err?.status === 401) return router.replace("/");
      const msg = err.message || "Impossible de supprimer le critère.";
      setModalError(msg);
      setError(msg);
    } finally {
      setDeletingId(null);
    }
  };

  /* ----- NAVIGATION ----- */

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

  /* ----- RENDU ----- */

  if (loading) {
    return (
      <div className="spat-loading">
        <RefreshCw size={24} className="spat-spin" />
        Chargement des critères d'évaluation...
      </div>
    );
  }

  const nomComplet = user?.nomComplet || "Responsable";
  const aDefinir = stats.sansCritere + stats.incompletes;

  const carteCritere = (critere, index) => (
    <div className="cr-criterion" key={critere.idAppelOffreCritere}>
      <div className="cr-criterion-top">
        <div className="cr-criterion-name">
          <span className="cr-number">{index + 1}</span>
          <div>
            <strong>{critere.nomCritere || "Critère sans nom"}</strong>
            {(critere.descriptionCritere || critere.description) && <p>{critere.descriptionCritere || critere.description}</p>}
          </div>
        </div>
        <span className="cr-points">{formatPoints(critere.ponderation)} pts</span>
      </div>

      <div style={{ marginTop: 12 }}>
        <button
          type="button"
          className="spat-button spat-button-outline-danger spat-button-sm"
          disabled={saving || deletingId !== null}
          onClick={() => setASupprimer(critere)}
        >
          {deletingId === critere.idAppelOffreCritere ? <RefreshCw size={14} className="spat-spin" /> : <Trash2 size={14} />}
          Supprimer
        </button>
      </div>
    </div>
  );

  const jauge = (total, etat) => (
    <div className="cr-track">
      <div className="cr-fill" style={{ width: `${Math.min(100, (total / TOTAL_POINTS) * 100)}%`, background: couleurJauge(etat) }} />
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
                {item.id === "critereevaluation" && aDefinir > 0 && <span className="spat-nav-badge">{aDefinir}</span>}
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
              <h1>Critères d'évaluation</h1>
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
                {aDefinir > 0 && <span className="spat-notification-dot" />}
              </button>

              {notificationOpen && (
                <div className="spat-notification-panel">
                  <div className="spat-notification-heading">
                    <strong>Notifications ({aDefinir > 0 ? 1 : 0})</strong>
                    <button type="button" onClick={() => setNotificationOpen(false)} aria-label="Fermer"><X size={16} /></button>
                  </div>

                  {aDefinir === 0 ? (
                    <div className="spat-notification-empty">
                      <CheckCircle2 size={21} />
                      <p>Aucune nouvelle notification.</p>
                    </div>
                  ) : (
                    <div className="spat-notification-list">
                      <div className="spat-notification-item">
                        <div className="spat-notification-icon"><AlertTriangle size={18} /></div>
                        <div className="spat-notification-body">
                          <strong>Grilles à compléter</strong>
                          <p>{aDefinir} appel(s) publié(s) sans grille d'évaluation complète.</p>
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
              <h2>Grilles d'évaluation des appels publiés</h2>
              <p>Créez un ou plusieurs critères pour chaque appel d'offres publié. Le total doit être égal à 20 points.</p>
            </div>
            <div className="spat-tools-right">
              <button type="button" className="spat-button spat-button-secondary" onClick={() => chargerDonnees(false)} disabled={refreshing}>
                <RefreshCw size={16} className={refreshing ? "spat-spin" : ""} /> Actualiser
              </button>
            </div>
          </div>

          <div className="pg">
            <div className="cr-info">
              <Target size={21} />
              <div>
                <strong>Répartition des points sur 20</strong>
                <br />
                Exemple : CV = 9 points, Fiche technique = 10 points, Délai d'exécution = 1 point. Total = 20/20.
                <br />
                Seuls les appels d'offres ayant le statut PUBLIE peuvent recevoir des critères.
              </div>
            </div>

            <div className="spat-stats-grid">
              <StatCard icon={Megaphone} label="Appels publiés" value={stats.total} detail="Peuvent recevoir des critères" />
              <StatCard icon={CheckCircle2} tone="success" label="Grilles complètes" value={stats.completes} detail="Total égal à 20 points" />
              <StatCard icon={ClipboardList} tone="warning" label="Grilles incomplètes" value={stats.incompletes} detail="Total inférieur à 20 points" />
              <StatCard icon={AlertTriangle} tone="danger" label="Sans critère" value={stats.sansCritere} detail="Critères à créer" />
            </div>

            {/* TABLEAU DES APPELS PUBLIÉS */}
            <section className="spat-panel">
              <div className="spat-panel-heading spat-panel-heading-wrap">
                <div>
                  <h3>Appels d'offres publiés</h3>
                  <p>{appelsFiltres.length} appel(s) d'offres trouvé(s)</p>
                </div>
              </div>

              <div className="spat-table-tools">
                <div className="spat-search">
                  <Search size={18} />
                  <input type="search" placeholder="Rechercher par référence, objet, lieu..." value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>

                <label className="spat-select">
                  <Filter size={17} />
                  <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
                    <option value="">Toutes les grilles</option>
                    <option value="todo">À définir</option>
                    <option value="warn">Incomplètes</option>
                    <option value="ok">Complètes</option>
                  </select>
                </label>
              </div>

              <div className="spat-table-wrapper">
                <table className="spat-table">
                  <thead>
                    <tr>
                      <th style={{ width: 52 }}></th>
                      <th>Référence</th>
                      <th>Objet</th>
                      <th>Date limite</th>
                      <th>Grille d'évaluation</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {appelsFiltres.map((appel) => {
                      const id = Number(appel.idAppelOffre);
                      const grille = obtenirGrille(appel);
                      const ouvert = !!ouverts[id];

                      return (
                        <Fragment key={id}>
                          <tr>
                            <td>
                              <button
                                type="button"
                                className={`cr-expand ${ouvert ? "open" : ""}`}
                                onClick={() => setOuverts((p) => ({ ...p, [id]: !p[id] }))}
                                title="Afficher les critères"
                              >
                                <ChevronDown size={17} />
                              </button>
                            </td>

                            <td className="spat-mono spat-ref">{appel.reference || `AO-${id}`}</td>

                            <td className="spat-cell-title">
                              <strong>{appel.objet}</strong>
                              <small>{appel.lieuExecution || "Lieu non renseigné"}</small>
                            </td>

                            <td>{formatDate(appel.dateLimiteDepot)}</td>

                            <td>
                              <div className="cr-gauge">
                                <div className="cr-gauge-head">
                                  <strong>{formatPoints(grille.total)} / 20 pts</strong>
                                  <span>{grille.liste.length} critère(s)</span>
                                </div>
                                {jauge(grille.total, grille.etat)}
                                <span className={`cr-chip ${grille.etat}`}>{libelleEtat[grille.etat]}</span>
                              </div>
                            </td>

                            <td>
                              <div className="spat-row-actions">
                                <button
                                  type="button"
                                  className="spat-icon-button spat-edit-button"
                                  title="Afficher les critères"
                                  onClick={() => setOuverts((p) => ({ ...p, [id]: true }))}
                                >
                                  <Eye size={16} />
                                </button>

                                <button type="button" className="spat-button spat-button-primary spat-button-sm" onClick={() => ouvrirModal(appel)}>
                                  <Plus size={15} /> Ajouter un critère
                                </button>
                              </div>
                            </td>
                          </tr>

                          {ouvert && (
                            <tr>
                              <td colSpan="6" className="cr-detail">
                                <h4 className="cr-section-title" style={{ marginTop: 0 }}>
                                  <ClipboardList size={18} /> Critères de {appel.reference || `AO-${id}`}
                                </h4>

                                {grille.liste.length === 0 ? (
                                  <div className="cr-empty">
                                    Aucun critère enregistré pour cet appel d'offres. Cliquez sur « Ajouter un critère ».
                                  </div>
                                ) : (
                                  <>
                                    <div className="cr-detail-grid">{grille.liste.map(carteCritere)}</div>

                                    <div className="cr-detail-footer">
                                      <span>Les points sont répartis entre les critères de cet appel d'offres.</span>
                                      <strong>Total : {formatPoints(grille.total)} / 20 points</strong>
                                    </div>
                                  </>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}

                    {appelsFiltres.length === 0 && (
                      <tr>
                        <td colSpan="6">
                          <div className="spat-empty">
                            <Search size={30} />
                            <strong>{appelsPublies.length === 0 ? "Aucun appel d'offres publié" : "Aucun résultat trouvé"}</strong>
                            <p>{appelsPublies.length === 0 ? "Publiez d'abord un appel d'offres." : "Modifiez la recherche ou le filtre."}</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <footer className="spat-footer">
            <span>© {annee} SPAT - Port de Toamasina</span>
            <span>Plateforme de gestion des appels d'offres</span>
          </footer>
        </section>
      </main>

      {/* ===================== MODALE CRÉATION CRITÈRE ===================== */}
      {appelModal && (
        <div className="spat-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) fermerModal(); }}>
          <section className="spat-modal spat-modal-lg pg" role="dialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">GRILLE D'ÉVALUATION</span>
                <h2>Ajouter un critère d'évaluation</h2>
                <p className="spat-muted">Ajoutez les critères et répartissez les points sur un total de 20.</p>
              </div>
              <button type="button" className="spat-icon-button" onClick={fermerModal} disabled={saving || deletingId !== null}>
                <X size={19} />
              </button>
            </div>

            <div className="cr-modal-appel">
              <b>{appelModal.reference || `AO-${appelModal.idAppelOffre}`}</b>
              <h3>{appelModal.objet}</h3>
              <span>Date limite : {formatDate(appelModal.dateLimiteDepot)}</span>

              <div className="cr-modal-total">
                <div className="cr-gauge-head">
                  <strong>{formatPoints(grilleModal.total)} / 20 points utilisés</strong>
                  <span>{formatPoints(pointsDisponibles)} point(s) disponible(s)</span>
                </div>
                {jauge(grilleModal.total, grilleModal.etat)}
              </div>
            </div>

            {modalError && (
              <div className="spat-alert spat-alert-error" role="alert">
                <AlertCircle size={19} /><span>{modalError}</span>
              </div>
            )}

            {modalSuccess && (
              <div className="spat-alert spat-alert-success" role="status">
                <CheckCircle2 size={19} /><span>{modalSuccess}</span>
              </div>
            )}

            {pointsDisponibles > 0.005 ? (
              <form className="spat-form" onSubmit={enregistrerCritere}>
                <div className="cr-form-grid">
                  <label>
                    Nom du critère *
                    <input
                      type="text"
                      value={form.nomCritere}
                      onChange={(e) => modifierChamp("nomCritere", e.target.value)}
                      placeholder="Ex. CV, Fiche technique..."
                      maxLength={150}
                      required
                      disabled={saving}
                    />
                  </label>

                  <label>
                    Points attribués *
                    <input
                      type="number"
                      min="0.01"
                      max={pointsDisponibles}
                      step="0.01"
                      value={form.ponderation}
                      onChange={(e) => modifierChamp("ponderation", e.target.value)}
                      placeholder="Ex. 9"
                      required
                      disabled={saving}
                    />
                    <small>Maximum disponible : {formatPoints(pointsDisponibles)} points</small>
                  </label>

                  <label className="full">
                    Description du critère
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) => modifierChamp("description", e.target.value)}
                      placeholder="Description ou indications pour l'évaluateur..."
                      disabled={saving}
                    />
                  </label>
                </div>

                <div className="spat-modal-footer">
                  <button
                    type="button"
                    className="spat-button spat-button-secondary"
                    onClick={() => { setForm(FORM_VIDE); setModalError(""); setModalSuccess(""); }}
                    disabled={saving}
                  >
                    Effacer
                  </button>

                  <button type="submit" className="spat-button spat-button-primary" disabled={saving}>
                    {saving ? <RefreshCw size={16} className="spat-spin" /> : <Save size={16} />}
                    {saving ? "Enregistrement..." : "Enregistrer le critère"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="spat-alert spat-alert-success">
                <CheckCircle2 size={19} />
                <span>Le total de 20 points est atteint. La grille d'évaluation est complète.</span>
              </div>
            )}

            <h3 className="cr-section-title">
              <ClipboardList size={18} /> Critères enregistrés <span>{grilleModal.liste.length}</span>
            </h3>

            {grilleModal.liste.length === 0 ? (
              <div className="cr-empty">Aucun critère enregistré pour le moment.</div>
            ) : (
              <div className="cr-detail-grid">{grilleModal.liste.map(carteCritere)}</div>
            )}

            <div className="cr-detail-footer">
              <strong>Total : {formatPoints(grilleModal.total)} / 20 points</strong>
              <span>{grilleModal.etat === "ok" ? "Grille complète" : "Grille en cours de création"}</span>
            </div>

            <div className="spat-modal-footer">
              <button type="button" className="spat-button spat-button-primary" onClick={fermerModal} disabled={saving || deletingId !== null}>
                <CheckCircle2 size={18} /> Terminer
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ===================== CONFIRMATION SUPPRESSION ===================== */}
      {aSupprimer && (
        <div className="spat-modal-overlay" style={{ zIndex: 1200 }} onMouseDown={(e) => { if (e.target === e.currentTarget) setASupprimer(null); }}>
          <section className="spat-modal spat-modal-sm" role="alertdialog" aria-modal="true">
            <div className="spat-modal-heading">
              <div>
                <span className="spat-modal-kicker">CONFIRMATION</span>
                <h2>Supprimer ce critère ?</h2>
              </div>
            </div>

            <p className="spat-confirm-text">« {aSupprimer.nomCritere} » sera supprimé de la grille d'évaluation.</p>

            <div className="spat-modal-footer">
              <button type="button" className="spat-button spat-button-secondary" onClick={() => setASupprimer(null)}>Retour</button>
              <button type="button" className="spat-button spat-button-danger" onClick={() => supprimerCritere(aSupprimer)}>Supprimer</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
