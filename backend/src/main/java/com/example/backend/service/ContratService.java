
package com.example.backend.service;

import com.example.backend.entity.Contrat;
import com.example.backend.entity.Offre;
import com.example.backend.entity.Utilisateur;
import com.example.backend.entity.ValidationAttribution;
import com.example.backend.repository.ContratRepository;
import com.example.backend.repository.OffreRepository;
import com.example.backend.repository.UtilisateurRepository;
import com.example.backend.repository.ValidationAttributionRepository;

import jakarta.transaction.Transactional;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ContratService {

    public static final String TYPE_FOURNISSEUR = "FOURNISSEUR";
    public static final String TYPE_PRESTATAIRE = "PRESTATAIRE";

    public static final String DUREE_DETERMINEE = "DETERMINEE";
    public static final String DUREE_INDETERMINEE = "INDETERMINEE";

    public static final String UNITE_JOUR = "JOUR";
    public static final String UNITE_MOIS = "MOIS";
    public static final String UNITE_ANNEE = "ANNEE";

    public static final String STATUT_BROUILLON = "BROUILLON";
    public static final String STATUT_SIGNE = "SIGNE";

    private static final Pattern RANG_NOTE =
            Pattern.compile("Rang (\\d+) - Note ([\\d.]+)");

    private final ContratRepository contratRepository;
    private final OffreRepository offreRepository;
    private final UtilisateurRepository utilisateurRepository;
    private final ValidationAttributionRepository validationRepository;

    public ContratService(
            ContratRepository contratRepository,
            OffreRepository offreRepository,
            UtilisateurRepository utilisateurRepository,
            ValidationAttributionRepository validationRepository
    ) {
        this.contratRepository = contratRepository;
        this.offreRepository = offreRepository;
        this.utilisateurRepository = utilisateurRepository;
        this.validationRepository = validationRepository;
    }

    // =====================================================
    // REQUETE DE CREATION ET MODIFICATION
    // =====================================================

    public static class ContratRequest {

        public String objet;

        public BigDecimal montant;

        // DETERMINEE ou INDETERMINEE
        // Utilisé uniquement pour PRESTATAIRE
        public String typeDuree;

        public Integer delaiValeur;

        // JOUR, MOIS ou ANNEE
        public String delaiUnite;

        public LocalDate dateDebut;

        public String lieuExecution;

        public String clauses;
    }

    // =====================================================
    // OUTILS
    // =====================================================

    private Utilisateur utilisateurConnecte() {

        Authentication auth =
                SecurityContextHolder.getContext().getAuthentication();

        if (auth == null
                || !auth.isAuthenticated()
                || auth.getName() == null
                || "anonymousUser".equals(auth.getName())) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Utilisateur non connecté."
            );
        }

        return utilisateurRepository.findByMatricule(auth.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Utilisateur introuvable."
                ));
    }

    private static String texte(String valeur) {

        if (valeur == null) {
            return null;
        }

        String t = valeur.trim();

        return t.isEmpty() ? null : t;
    }

    // =====================================================
    // NORMALISATION DES UNITES
    // =====================================================

    private static String normaliserUnite(String valeur) {

        String unite = valeur == null
                ? ""
                : valeur.trim()
                .toUpperCase(Locale.ROOT)
                .replace("É", "E")
                .replace("È", "E");

        if (unite.equals("JOUR") || unite.equals("JOURS")) {
            return UNITE_JOUR;
        }

        if (unite.equals("MOIS")) {
            return UNITE_MOIS;
        }

        if (unite.equals("ANNEE")
                || unite.equals("ANNEES")
                || unite.equals("AN")
                || unite.equals("ANS")) {

            return UNITE_ANNEE;
        }

        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Unité de délai invalide : choisissez jour, mois ou année."
        );
    }

    // =====================================================
    // NORMALISATION DU TYPE DE DUREE
    // =====================================================

    private static String normaliserTypeDuree(ContratRequest r) {

        if (r == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Données du contrat manquantes."
            );
        }

        String type = r.typeDuree == null
                ? ""
                : r.typeDuree.trim().toUpperCase(Locale.ROOT);

        // Accepter aussi quelques variantes envoyées par le frontend.
        type = type.replace("É", "E")
                .replace("È", "E")
                .replace(" ", "_");

        // Si le frontend n'envoie pas le type :
        // - délai absent et unité absente = durée indéterminée ;
        // - délai présent = durée déterminée.
        if (type.isEmpty()) {

            if (r.delaiValeur == null && texte(r.delaiUnite) == null) {
                return DUREE_INDETERMINEE;
            }

            return DUREE_DETERMINEE;
        }

        if (type.equals("INDETERMINE")
                || type.equals("DUREE_INDETERMINEE")) {
            type = DUREE_INDETERMINEE;
        }

        if (type.equals("DUREE_DETERMINEE")) {
            type = DUREE_DETERMINEE;
        }

        if (!DUREE_DETERMINEE.equals(type)
                && !DUREE_INDETERMINEE.equals(type)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Type de durée invalide. Choisissez DETERMINEE ou INDETERMINEE."
            );
        }

        return type;
    }

    // =====================================================
    // TYPE DU SOUMISSIONNAIRE
    // =====================================================

    private static String typeDe(Offre offre) {

        if (offre == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Offre introuvable."
            );
        }

        String type = offre.getTypeSoumissionnaire() == null
                ? ""
                : offre.getTypeSoumissionnaire()
                .trim()
                .toUpperCase(Locale.ROOT);

        if (!TYPE_FOURNISSEUR.equals(type)
                && !TYPE_PRESTATAIRE.equals(type)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Type de soumissionnaire invalide pour l'offre "
                            + offre.getIdOffre() + "."
            );
        }

        return type;
    }

    // =====================================================
    // CALCUL AUTOMATIQUE DE LA DATE DE FIN
    // =====================================================

    private LocalDate calculerDateFin(
            LocalDate dateDebut,
            Integer delaiValeur,
            String unite
    ) {

        if (dateDebut == null || delaiValeur == null || delaiValeur <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Informations insuffisantes pour calculer la date de fin."
            );
        }

        try {

            return switch (unite) {

                case UNITE_JOUR ->
                        dateDebut.plusDays(delaiValeur);

                case UNITE_MOIS ->
                        dateDebut.plusMonths(delaiValeur);

                case UNITE_ANNEE ->
                        dateDebut.plusYears(delaiValeur);

                default -> throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Unité de délai invalide."
                );
            };

        } catch (DateTimeException e) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Impossible de calculer la date de fin du contrat."
            );
        }
    }

    // =====================================================
    // VALIDATION DES DONNEES
    // =====================================================

    private void valider(
            ContratRequest r,
            String typeContrat
    ) {

        if (r == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Données du contrat manquantes."
            );
        }

        if (r.montant == null
                || r.montant.compareTo(BigDecimal.ZERO) <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le montant du contrat doit être supérieur à 0."
            );
        }

        if (r.montant.compareTo(
                new BigDecimal("9999999999999999.99")) > 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Montant trop élevé."
            );
        }

        // Validation PRESTATAIRE
        if (TYPE_PRESTATAIRE.equals(typeContrat)) {

            if (r.dateDebut == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "La date de début est obligatoire pour le prestataire."
                );
            }

            String typeDuree = normaliserTypeDuree(r);

            // Le délai est obligatoire uniquement si la durée est déterminée.
            if (DUREE_DETERMINEE.equals(typeDuree)) {
                validerDelai(r);
            }

            // INDETERMINEE :
            // aucun délai et aucune date de fin ne sont exigés.

        } else if (TYPE_FOURNISSEUR.equals(typeContrat)) {

            // FOURNISSEUR :
            // le délai reste obligatoire.
            validerDelai(r);

        } else {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Type de contrat invalide."
            );
        }

        if (texte(r.objet) != null && r.objet.trim().length() > 5000) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L'objet du contrat est trop long."
            );
        }

        if (texte(r.lieuExecution) != null
                && r.lieuExecution.trim().length() > 255) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le lieu d'exécution dépasse 255 caractères."
            );
        }
    }

    // =====================================================
    // VALIDATION DU DELAI
    // =====================================================

    private void validerDelai(ContratRequest r) {

        if (r.delaiValeur == null || r.delaiValeur <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Le délai d'exécution doit être supérieur à 0."
            );
        }

        String unite = normaliserUnite(r.delaiUnite);

        int max = switch (unite) {

            case UNITE_JOUR -> 36500;

            case UNITE_MOIS -> 1200;

            default -> 99;
        };

        if (r.delaiValeur > max) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Délai d'exécution trop élevé pour l'unité choisie."
            );
        }
    }

    // =====================================================
    // APPLICATION DES DONNEES AU CONTRAT
    // =====================================================

    private void appliquer(
            Contrat c,
            ContratRequest r,
            Offre offre
    ) {

        String type = typeDe(offre);

        String objet = texte(r.objet);

        if (objet == null) {
            objet = offre.getAppelOffre().getObjet();
        }

        c.setObjet(objet);

        c.setMontant(
                r.montant.setScale(2, RoundingMode.HALF_UP)
        );

        c.setDateDebut(r.dateDebut);

        c.setLieuExecution(texte(r.lieuExecution));

        c.setClauses(texte(r.clauses));

        if (TYPE_PRESTATAIRE.equals(type)) {

            String typeDuree = normaliserTypeDuree(r);

            c.setTypeDuree(typeDuree);

            if (DUREE_DETERMINEE.equals(typeDuree)) {

                String unite = normaliserUnite(r.delaiUnite);

                c.setDelaiValeur(r.delaiValeur);

                c.setDelaiUnite(unite);

                c.setDateFin(
                        calculerDateFin(
                                r.dateDebut,
                                r.delaiValeur,
                                unite
                        )
                );

            } else {

                // PRESTATAIRE : durée indéterminée.
                // Les valeurs doivent être NULL et non 0.

                c.setDelaiValeur(null);

                c.setDelaiUnite(null);

                c.setDateFin(null);
            }

        } else {

            // FOURNISSEUR : délai obligatoire.

            c.setTypeDuree(null);

            c.setDelaiValeur(r.delaiValeur);

            c.setDelaiUnite(normaliserUnite(r.delaiUnite));

            c.setDateFin(null);
        }
    }

    // =====================================================
    // CHARGEMENT DU CONTRAT
    // =====================================================

    private Contrat charger(Long id) {

        return contratRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Contrat introuvable."
                ));
    }

    // =====================================================
    // LECTURE DES CONTRATS
    // =====================================================

    @Transactional
    public List<Map<String, Object>> liste() {

        Map<Long, String> commentaires = new HashMap<>();

        for (ValidationAttribution v :
                validationRepository.findByNiveau(
                        ClassementService.NIVEAU_EVALUATEUR
                )) {

            if (v.getOffre() != null) {

                commentaires.put(
                        v.getOffre().getIdOffre(),
                        v.getCommentaire()
                );
            }
        }

        Map<Long, Contrat> contrats = new HashMap<>();

        for (Contrat c : contratRepository.findAll()) {

            if (c.getOffre() != null) {
                contrats.put(c.getOffre().getIdOffre(), c);
            }
        }

        Map<Long, Map<String, Object>> parAppel =
                new LinkedHashMap<>();

        Set<Long> dejaVus = new HashSet<>();

        for (ValidationAttribution v :
                validationRepository
                        .findByNiveauOrderByOffre_AppelOffre_IdAppelOffreAscIdValidationAsc(
                                ClassementService.NIVEAU_PUBLICATION
                        )) {

            Offre o = v.getOffre();

            if (o == null || !dejaVus.add(o.getIdOffre())) {
                continue;
            }

            if (o.getAppelOffre() == null) {
                continue;
            }

            Long idAppel = o.getAppelOffre().getIdAppelOffre();

            Map<String, Object> groupe =
                    parAppel.computeIfAbsent(idAppel, k -> {

                        Map<String, Object> m =
                                new LinkedHashMap<>();

                        m.put("idAppelOffre", idAppel);

                        m.put("reference",
                                o.getAppelOffre().getReference());

                        m.put("objet",
                                o.getAppelOffre().getObjet());

                        m.put("lieuExecution",
                                o.getAppelOffre().getLieuExecution());

                        m.put("fournisseurs",
                                new ArrayList<Map<String, Object>>());

                        m.put("prestataires",
                                new ArrayList<Map<String, Object>>());

                        return m;
                    });

            String type = typeDe(o);

            boolean fournisseur =
                    TYPE_FOURNISSEUR.equals(type);

            Integer rang = null;

            BigDecimal note = null;

            String commentaire =
                    commentaires.get(o.getIdOffre());

            Matcher matcher =
                    RANG_NOTE.matcher(
                            commentaire == null ? "" : commentaire
                    );

            if (matcher.find()) {

                rang = Integer.valueOf(matcher.group(1));

                note = new BigDecimal(matcher.group(2));
            }

            Map<String, Object> ligne =
                    new LinkedHashMap<>();

            ligne.put("idOffre", o.getIdOffre());

            ligne.put("accuseDeReception",
                    o.getAccuseDeReception());

            ligne.put("type", type);

            ligne.put("rang", rang);

            ligne.put("note", note);

            ligne.put("nom", fournisseur
                    ? o.getEntreprise()
                    : o.getNomSoumissionnaire());

            ligne.put("adresse", fournisseur
                    ? o.getAdresseEntreprise()
                    : o.getAdresseSoumissionnaire());

            ligne.put("nif",
                    fournisseur ? o.getNif() : null);

            ligne.put("stat",
                    fournisseur ? o.getStat() : null);

            ligne.put("email",
                    o.getEmailSoumissionnaire());

            ligne.put("telephone",
                    o.getTelephoneSoumissionnaire());

            Contrat c = contrats.get(o.getIdOffre());

            ligne.put("contrat",
                    c == null ? null : versMap(c));

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> cible =
                    (List<Map<String, Object>>) groupe.get(
                            fournisseur
                                    ? "fournisseurs"
                                    : "prestataires"
                    );

            cible.add(ligne);
        }

        // Tri par rang.
        for (Map<String, Object> groupe : parAppel.values()) {

            for (String cle :
                    List.of("fournisseurs", "prestataires")) {

                @SuppressWarnings("unchecked")
                List<Map<String, Object>> liste =
                        (List<Map<String, Object>>) groupe.get(cle);

                liste.sort(Comparator.comparing(
                        (Map<String, Object> x) ->
                                (Integer) x.get("rang"),
                        Comparator.nullsLast(
                                Comparator.naturalOrder()
                        )
                ));
            }
        }

        return new ArrayList<>(parAppel.values());
    }

    // =====================================================
    // CREATION DU CONTRAT
    // =====================================================

    @Transactional
    public Map<String, Object> creer(
            Long idOffre,
            ContratRequest req
    ) {

        Offre offre = offreRepository.findById(idOffre)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Offre introuvable."
                ));

        String type = typeDe(offre);

        valider(req, type);

        boolean publie =
                validationRepository
                        .existsByOffre_IdOffreInAndNiveau(
                                List.of(idOffre),
                                ClassementService.NIVEAU_PUBLICATION
                        );

        if (!publie) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Le résultat de ce soumissionnaire n'a pas encore été publié."
            );
        }

        if (contratRepository.existsByOffre_IdOffre(idOffre)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Un contrat existe déjà pour ce soumissionnaire."
            );
        }

        Contrat c = new Contrat();

        c.setOffre(offre);

        c.setTypeContrat(type);

        c.setStatut(STATUT_BROUILLON);

        c.setUtilisateur(utilisateurConnecte());

        c.setNumero(
                "TMP-" + UUID.randomUUID()
                        .toString()
                        .substring(0, 20)
        );

        appliquer(c, req, offre);

        c = contratRepository.saveAndFlush(c);

        String prefixe =
                TYPE_FOURNISSEUR.equals(c.getTypeContrat())
                        ? "F"
                        : "P";

        c.setNumero(
                String.format(
                        "CT-%s-%d-%04d",
                        prefixe,
                        LocalDate.now().getYear(),
                        c.getIdContrat()
                )
        );

        return versMap(contratRepository.save(c));
    }

    // =====================================================
    // MODIFICATION DU CONTRAT
    // =====================================================

    @Transactional
    public Map<String, Object> modifier(
            Long idContrat,
            ContratRequest req
    ) {

        Contrat c = charger(idContrat);

        if (STATUT_SIGNE.equals(c.getStatut())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Un contrat signé ne peut plus être modifié."
            );
        }

        String type = typeDe(c.getOffre());

        valider(req, type);

        appliquer(c, req, c.getOffre());

        return versMap(contratRepository.save(c));
    }

    // =====================================================
    // SIGNATURE DU CONTRAT
    // =====================================================

    @Transactional
    public Map<String, Object> signer(Long idContrat) {

        Contrat c = charger(idContrat);

        if (STATUT_SIGNE.equals(c.getStatut())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Contrat déjà signé."
            );
        }

        c.setStatut(STATUT_SIGNE);

        c.setDateSignature(LocalDate.now());

        return versMap(contratRepository.save(c));
    }

    // =====================================================
    // SUPPRESSION DU CONTRAT
    // =====================================================

    @Transactional
    public void supprimer(Long idContrat) {

        Contrat c = charger(idContrat);

        if (STATUT_SIGNE.equals(c.getStatut())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Un contrat signé ne peut pas être supprimé."
            );
        }

        contratRepository.delete(c);
    }

    // =====================================================
    // CONVERSION DU CONTRAT EN MAP
    // =====================================================

    private Map<String, Object> versMap(Contrat c) {

        Map<String, Object> m =
                new LinkedHashMap<>();

        m.put("idContrat", c.getIdContrat());

        m.put("numero", c.getNumero());

        m.put("type", c.getTypeContrat());

        m.put("typeContrat", c.getTypeContrat());

        m.put("typeDuree", c.getTypeDuree());

        m.put("statut", c.getStatut());

        m.put("objet", c.getObjet());

        m.put("montant", c.getMontant());

        m.put("delaiValeur", c.getDelaiValeur());

        m.put("delaiUnite", c.getDelaiUnite());

        m.put("dateDebut",
                c.getDateDebut() == null
                        ? null
                        : c.getDateDebut().toString());

        m.put("dateFin",
                c.getDateFin() == null
                        ? null
                        : c.getDateFin().toString());

        m.put("dateSignature",
                c.getDateSignature() == null
                        ? null
                        : c.getDateSignature().toString());

        m.put("lieuExecution", c.getLieuExecution());

        m.put("clauses", c.getClauses());

        m.put("dateCreation",
                c.getDateCreation() == null
                        ? null
                        : c.getDateCreation().toString());

        m.put("idOffre",
                c.getOffre() == null
                        ? null
                        : c.getOffre().getIdOffre());

        return m;
    }
}
