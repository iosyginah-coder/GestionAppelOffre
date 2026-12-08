
"use client";

import { useState } from "react";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  LoaderCircle,
  X,
  Send,
  KeyRound,
  CheckCircle2,
  Mail,
} from "lucide-react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"
).replace(/\/$/, "");

async function lireReponse(response) {
  const texte = await response.text();

  if (!texte) return {};

  try {
    return JSON.parse(texte);
  } catch {
    return { message: texte };
  }
}

function obtenirMessage(data) {
  return String(
    data?.message ||
      data?.detail ||
      data?.error ||
      data?.title ||
      ""
  );
}

function estDemandeEnAttente(data, message, status) {
  const texte = message.toLowerCase();

  return (
    status === 409 ||
    data?.dejaEnAttente === true ||
    data?.demandeDejaEnAttente === true ||
    texte.includes("déjà en attente") ||
    texte.includes("deja en attente") ||
    texte.includes("existe déjà")
  );
}

export default function Home() {
  // CONNEXION
  const [matricule, setMatricule] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [afficherMotDePasse, setAfficherMotDePasse] = useState(false);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  // POPUP MOT DE PASSE OUBLIE
  const [popupOuvert, setPopupOuvert] = useState(false);

  const [typeRecherche, setTypeRecherche] = useState("MATRICULE");
  const [identifiantOubli, setIdentifiantOubli] = useState("");

  const [erreurOubli, setErreurOubli] = useState("");
  const [envoiOubli, setEnvoiOubli] = useState(false);
  const [demandeEnvoyee, setDemandeEnvoyee] = useState(false);
  const [messageOubli, setMessageOubli] = useState("");

  const [notificationEmailEchouee, setNotificationEmailEchouee] =
    useState(false);

  const [demandeDejaEnAttente, setDemandeDejaEnAttente] =
    useState(false);

  const reinitialiserEtatOubli = () => {
    setErreurOubli("");
    setMessageOubli("");
    setDemandeEnvoyee(false);
    setNotificationEmailEchouee(false);
    setDemandeDejaEnAttente(false);
  };

  const ouvrirPopup = () => {
    setTypeRecherche("MATRICULE");
    setIdentifiantOubli("");
    reinitialiserEtatOubli();
    setPopupOuvert(true);
  };

  const fermerPopup = () => {
    if (envoiOubli) return;

    setPopupOuvert(false);
    setIdentifiantOubli("");
    reinitialiserEtatOubli();
  };

  // CHANGEMENT DU MODE DE RECHERCHE
  const changerTypeRecherche = (type) => {
    setTypeRecherche(type);
    setIdentifiantOubli("");
    setErreurOubli("");
    setMessageOubli("");
  };

  // CONNEXION
  const handleConnexion = async (e) => {
    e.preventDefault();
    setErreur("");

    const matriculeVerifie = matricule.trim();

    if (!/^[0-9]{7}$/.test(matriculeVerifie)) {
      setErreur("Le matricule doit contenir exactement 7 chiffres.");
      return;
    }

    if (!motDePasse.trim()) {
      setErreur("Veuillez saisir votre mot de passe.");
      return;
    }

    setChargement(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          matricule: matriculeVerifie,
          motDePasse,
        }),
      });

      const data = await lireReponse(response);

      if (!response.ok) {
        throw new Error(
          obtenirMessage(data) ||
            (response.status === 401 || response.status === 403
              ? "Matricule ou mot de passe incorrect, ou accès non autorisé."
              : `Erreur du serveur (HTTP ${response.status}).`)
        );
      }

      const role = String(
        data?.role ||
          data?.utilisateur?.role ||
          data?.user?.role ||
          ""
      ).toUpperCase();

      const destinations = {
        ADMINISTRATEUR: "/dashboard/admin",
        RESPONSABLE_MARCHES: "/dashboard/responsable",
        EVALUATEUR: "/dashboard/evaluateur",
        SOUMISSIONNAIRE: "/dashboard/soumissionnaire",
      };

      if (!destinations[role]) {
        console.error("Réponse du backend :", data);

        throw new Error(
          "Le rôle est absent ou inconnu dans la réponse du backend."
        );
      }

      window.location.assign(destinations[role]);
    } catch (error) {
      console.error("Erreur de connexion :", error);

      if (error instanceof TypeError) {
        setErreur(
          "Impossible de joindre le backend. Vérifiez que Spring Boot fonctionne sur le port 8080 et que CORS autorise le frontend."
        );
      } else {
        setErreur(
          error.message ||
            "Une erreur est survenue pendant la connexion."
        );
      }
    } finally {
      setChargement(false);
    }
  };

  // DEMANDE DE REINITIALISATION
  const handleDemandeOubli = async (e) => {
    e.preventDefault();

    setErreurOubli("");
    setMessageOubli("");

    const identifiant = identifiantOubli.trim();

    if (!identifiant) {
      setErreurOubli(
        typeRecherche === "MATRICULE"
          ? "Veuillez saisir votre matricule."
          : "Veuillez saisir votre adresse e-mail."
      );
      return;
    }

    if (typeRecherche === "MATRICULE") {
      if (!/^[0-9]{7}$/.test(identifiant)) {
        setErreurOubli(
          "Le matricule doit contenir exactement 7 chiffres."
        );
        return;
      }
    } else {
      const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

      if (!regexEmail.test(identifiant)) {
        setErreurOubli(
          "Veuillez saisir une adresse e-mail valide."
        );
        return;
      }
    }

    setEnvoiOubli(true);

    try {
      const response = await fetch(
        `${API_URL}/api/auth/password-reset-requests`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            typeRecherche,
            identifiant:
              typeRecherche === "EMAIL"
                ? identifiant.toLowerCase()
                : identifiant,
          }),
        }
      );

      const data = await lireReponse(response);
      const message = obtenirMessage(data);

      // DEMANDE DEJA EN ATTENTE
      if (estDemandeEnAttente(data, message, response.status)) {
        setDemandeDejaEnAttente(true);

        setMessageOubli(
          message ||
            "Une demande de réinitialisation est déjà en attente. Veuillez patienter ou contacter l'administrateur."
        );

        setDemandeEnvoyee(true);
        return;
      }

      // ERREUR DE VALIDATION OU COMPTE INTROUVABLE
      if (
        response.status === 400 ||
        response.status === 404
      ) {
        setErreurOubli(
          message ||
            "Les informations saisies sont incorrectes. Vérifiez votre saisie."
        );
        return;
      }

      // AUTORISATION
      if (
        response.status === 401 ||
        response.status === 403
      ) {
        setErreurOubli(
          message ||
            "Le service de récupération n'est pas accessible. Contactez l'administrateur."
        );
        return;
      }

      // EMAIL NON ENVOYE MAIS DEMANDE ENREGISTREE
      if (
        data?.demandeEnregistree === true &&
        data?.emailEnvoye === false
      ) {
        setNotificationEmailEchouee(true);

        setMessageOubli(
          message ||
            "Votre demande a été enregistrée, mais l'e-mail n'a pas pu être envoyé. Veuillez contacter l'administrateur."
        );

        setDemandeEnvoyee(true);
        return;
      }

      // AUTRE ERREUR SERVEUR
      if (!response.ok) {
        throw new Error(
          message ||
            `Impossible de traiter votre demande (HTTP ${response.status}).`
        );
      }

      // REPONSE POSITIVE
      setMessageOubli(
        message ||
          "Si les informations correspondent à un compte, un lien de récupération sera envoyé à l'adresse e-mail enregistrée."
      );

      setDemandeEnvoyee(true);

    } catch (error) {
      console.error(
        "Erreur de demande de réinitialisation :",
        error
      );

      if (error instanceof TypeError) {
        setErreurOubli(
          "Impossible de joindre le backend. Vérifiez que Spring Boot fonctionne sur le port 8080 et que CORS autorise le frontend."
        );
      } else {
        setErreurOubli(
          error.message ||
            "Une erreur est survenue pendant l'envoi de la demande."
        );
      }
    } finally {
      setEnvoiOubli(false);
    }
  };

  const avertissement =
    notificationEmailEchouee || demandeDejaEnAttente;

  return (
    <main className="login-page">
      <section className="login-layout">

        {/* PANNEAU GAUCHE */}
        <div className="brand-panel">
          <div className="brand-content">

            <div className="brand-symbol">
              <ShieldCheck size={35} strokeWidth={1.8} />
            </div>

           

            <h1>
              Gestion Appel d’offre
              <br />
              et des marchés
            </h1>

            <div className="brand-divider" />

            <p className="company-name">
              Société du Port à Gestion Autonome de Toamasina
            </p>

          </div>
        </div>

        {/* PANNEAU CONNEXION */}
        <div className="form-panel">
          <div className="login-card">

            <div className="logo-container">
              <img
                src="/spat.png"
                alt="Logo SPAT"
                className="spat-logo"
              />
            </div>

            <div className="form-heading">
              <h2>Bienvenue</h2>
              <p>
                Connectez-vous à votre espace de travail
              </p>
            </div>

            {erreur && (
              <div className="error-message" role="alert">
                <AlertCircle size={19} />
                <span>{erreur}</span>
              </div>
            )}

            <form onSubmit={handleConnexion}>

              {/* MATRICULE */}
              <div className="input-group">
                <label htmlFor="matricule">Matricule</label>

                <div className="input-wrapper">
                  <UserRound className="input-icon" size={20} />

                  <input
                    id="matricule"
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    placeholder="Ex. : 1234567"
                    value={matricule}
                    onChange={(e) => {
                      setMatricule(
                        e.target.value.replace(/\D/g, "").slice(0, 7)
                      );
                      setErreur("");
                    }}
                    maxLength={7}
                    required
                  />
                </div>
              </div>

              {/* MOT DE PASSE */}
              <div className="input-group password-group">
                <label htmlFor="motDePasse">
                  Mot de passe
                </label>

                <div className="input-wrapper">
                  <LockKeyhole className="input-icon" size={20} />

                  <input
                    id="motDePasse"
                    type={afficherMotDePasse ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Saisissez votre mot de passe"
                    value={motDePasse}
                    onChange={(e) => {
                      setMotDePasse(e.target.value);
                      setErreur("");
                    }}
                    required
                  />

                  <button
                    type="button"
                    className="eye-button"
                    onClick={() =>
                      setAfficherMotDePasse((visible) => !visible)
                    }
                    aria-label={
                      afficherMotDePasse
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                    title={
                      afficherMotDePasse
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                  >
                    {afficherMotDePasse ? (
                      <EyeOff size={21} />
                    ) : (
                      <Eye size={21} />
                    )}
                  </button>
                </div>
              </div>

              {/* MOT DE PASSE OUBLIE */}
              <div className="forgot-row">
                <button
                  type="button"
                  className="forgot-button"
                  onClick={ouvrirPopup}
                >
                  Mot de passe oublié ?
                </button>
              </div>

              {/* BOUTON CONNEXION */}
              <button
                type="submit"
                className="login-button"
                disabled={chargement}
              >
                {chargement ? (
                  <>
                    <LoaderCircle
                      className="loading-icon"
                      size={20}
                    />
                    Connexion en cours...
                  </>
                ) : (
                  <>
                    Se connecter
                    <ArrowRight size={20} />
                  </>
                )}
              </button>

            </form>
          </div>
        </div>
      </section>

      {/* POPUP MOT DE PASSE OUBLIE */}
      {popupOuvert && (
        <div
          className="popup-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              fermerPopup();
            }
          }}
        >
          <section
            className="forgot-popup"
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-title"
          >

            <button
              type="button"
              className="popup-close"
              onClick={fermerPopup}
              aria-label="Fermer la fenêtre"
              title="Fermer"
              disabled={envoiOubli}
            >
              <X size={21} />
            </button>

            {!demandeEnvoyee ? (
              <>

                <div className="popup-icon">
                  <KeyRound size={29} />
                </div>

                <h2 id="forgot-title">
                  Mot de passe oublié ?
                </h2>

                <p className="popup-description">
                  Choisissez une méthode de récupération :
                  votre matricule professionnel ou votre
                  adresse e-mail enregistrée dans votre compte.
                </p>

                {/* CHOIX DE LA METHODE */}
                <div className="recovery-methods">

                  <button
                    type="button"
                    className={`recovery-method ${
                      typeRecherche === "MATRICULE" ? "active" : ""
                    }`}
                    onClick={() =>
                      changerTypeRecherche("MATRICULE")
                    }
                    disabled={envoiOubli}
                    aria-pressed={typeRecherche === "MATRICULE"}
                  >
                    <UserRound size={18} />
                    Matricule
                  </button>

                  <button
                    type="button"
                    className={`recovery-method ${
                      typeRecherche === "EMAIL" ? "active" : ""
                    }`}
                    onClick={() =>
                      changerTypeRecherche("EMAIL")
                    }
                    disabled={envoiOubli}
                    aria-pressed={typeRecherche === "EMAIL"}
                  >
                    <Mail size={18} />
                    Adresse e-mail
                  </button>

                </div>

                {erreurOubli && (
                  <div
                    className="error-message popup-error"
                    role="alert"
                  >
                    <AlertCircle size={18} />
                    <span>{erreurOubli}</span>
                  </div>
                )}

                <form onSubmit={handleDemandeOubli}>

                  {/* CHAMP MATRICULE */}
                  {typeRecherche === "MATRICULE" ? (
                    <div className="input-group">
                      <label htmlFor="identifiantOubli">
                        Votre matricule professionnel
                      </label>

                      <div className="input-wrapper">
                        <UserRound
                          className="input-icon"
                          size={20}
                        />

                        <input
                          id="identifiantOubli"
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder="Entrez vos 7 chiffres"
                          value={identifiantOubli}
                          onChange={(e) => {
                            setIdentifiantOubli(
                              e.target.value
                                .replace(/\D/g, "")
                                .slice(0, 7)
                            );
                            setErreurOubli("");
                            setMessageOubli("");
                          }}
                          maxLength={7}
                          autoFocus
                          required
                        />

                        <span className="input-counter">
                          {identifiantOubli.length}/7
                        </span>
                      </div>
                    </div>
                  ) : (

                    /* CHAMP EMAIL */
                    <div className="input-group">
                      <label htmlFor="identifiantOubli">
                        Votre adresse e-mail
                      </label>

                      <div className="input-wrapper">
                        <Mail
                          className="input-icon"
                          size={20}
                        />

                        <input
                          id="identifiantOubli"
                          type="email"
                          autoComplete="email"
                          placeholder="Ex. : utilisateur@gmail.com"
                          value={identifiantOubli}
                          onChange={(e) => {
                            setIdentifiantOubli(e.target.value);
                            setErreurOubli("");
                            setMessageOubli("");
                          }}
                          maxLength={150}
                          autoFocus
                          required
                        />
                      </div>
                    </div>
                  )}

                  {/* BOUTON ENVOI */}
                  <button
                    type="submit"
                    className="login-button popup-submit"
                    disabled={envoiOubli}
                  >
                    {envoiOubli ? (
                      <>
                        <LoaderCircle
                          className="loading-icon"
                          size={19}
                        />
                        Envoi en cours...
                      </>
                    ) : (
                      <>
                        <Send size={18} />
                        Envoyer le lien
                      </>
                    )}
                  </button>

                </form>

                <button
                  type="button"
                  className="popup-cancel"
                  onClick={fermerPopup}
                  disabled={envoiOubli}
                >
                  Retour à la connexion
                </button>

              </>
            ) : (

              /* RESULTAT DE LA DEMANDE */
              <div className="popup-success">

                <div
                  className="success-icon"
                  style={
                    avertissement
                      ? { color: "#b45309" }
                      : undefined
                  }
                >
                  {avertissement ? (
                    <AlertCircle size={35} />
                  ) : (
                    <CheckCircle2 size={35} />
                  )}
                </div>

                <h2 id="forgot-title">
                  {notificationEmailEchouee
                    ? "Demande enregistrée"
                    : demandeDejaEnAttente
                      ? "Demande déjà en attente"
                      : "Demande transmise"}
                </h2>

                <p
                  className="popup-description"
                  role="status"
                  style={
                    avertissement
                      ? { color: "#92400e" }
                      : undefined
                  }
                >
                  {messageOubli}
                </p>

                {notificationEmailEchouee && (
                  <p className="popup-description">
                    Votre demande est enregistrée, mais
                    l'e-mail n'a pas pu être envoyé.
                    Contactez l'administrateur.
                  </p>
                )}

                {demandeDejaEnAttente && (
                  <p className="popup-description">
                    Une demande existe déjà. Veuillez patienter
                    ou contacter l'administrateur.
                  </p>
                )}

                {!avertissement && (
                  <p className="popup-description">
                    Si les informations correspondent à votre compte,
                    consultez votre boîte de réception et vos
                    courriers indésirables pour retrouver le lien
                    de réinitialisation.
                  </p>
                )}

                <button
                  type="button"
                  className="login-button popup-submit"
                  onClick={fermerPopup}
                >
                  Retour à la connexion
                </button>

              </div>
            )}

          </section>
        </div>
      )}
    </main>
  );
}
