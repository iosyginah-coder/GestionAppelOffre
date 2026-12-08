
package com.example.backend.service;

import com.example.backend.entity.Contrat;
import com.example.backend.entity.SuiviMarche;
import com.example.backend.repository.ContratRepository;
import com.example.backend.repository.SuiviMarcheRepository;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
public class SuiviMarcheService {

    private final SuiviMarcheRepository suiviRepository;
    private final ContratRepository contratRepository;

    public SuiviMarcheService(
            SuiviMarcheRepository suiviRepository,
            ContratRepository contratRepository
    ) {
        this.suiviRepository = suiviRepository;
        this.contratRepository = contratRepository;
    }

    public static class SuiviRequest {
        public LocalDate dateDemarrage;
        public LocalDate dateFinPrevue;
        public BigDecimal avancement;
        public String observations;
        public LocalDate dateReceptionProvisoire;
        public LocalDate dateReceptionDefinitive;
    }

    private Contrat chargerContrat(Long idContrat) {
        return contratRepository.findById(idContrat)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Contrat introuvable."
                ));
    }

    private SuiviMarche chargerSuivi(Long idSuivi) {
        return suiviRepository.findById(idSuivi)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Suivi du marché introuvable."
                ));
    }

    private void verifierContratSigne(Contrat contrat) {
        if (!"SIGNE".equalsIgnoreCase(contrat.getStatut())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Le suivi est possible uniquement pour un contrat signé."
            );
        }
    }

    private void valider(SuiviRequest request) {
        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Données du suivi manquantes."
            );
        }

        if (request.avancement == null
                || request.avancement.compareTo(BigDecimal.ZERO) < 0
                || request.avancement.compareTo(new BigDecimal("100")) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "L'avancement doit être compris entre 0 et 100."
            );
        }

        if (request.dateDemarrage != null
                && request.dateFinPrevue != null
                && request.dateFinPrevue.isBefore(request.dateDemarrage)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La date de fin prévue doit être après la date de démarrage."
            );
        }

        if (request.dateReceptionDefinitive != null
                && request.dateReceptionProvisoire == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La réception provisoire doit être enregistrée avant la réception définitive."
            );
        }

        if (request.dateReceptionProvisoire != null
                && request.dateDemarrage != null
                && request.dateReceptionProvisoire.isBefore(request.dateDemarrage)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La réception provisoire ne peut pas précéder le démarrage."
            );
        }

        if (request.dateReceptionDefinitive != null
                && request.dateReceptionProvisoire != null
                && request.dateReceptionDefinitive.isBefore(request.dateReceptionProvisoire)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La réception définitive ne peut pas précéder la réception provisoire."
            );
        }

        if (request.dateDemarrage == null
                && (request.dateReceptionProvisoire != null
                || request.dateReceptionDefinitive != null
                || request.avancement.compareTo(BigDecimal.ZERO) > 0)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Veuillez d'abord renseigner la date de démarrage."
            );
        }
    }

    private LocalDate calculerDateFin(Contrat contrat) {
        LocalDate debut = contrat.getDateDebut();

        if (debut == null || contrat.getDelaiValeur() == null) {
            return null;
        }

        return switch (contrat.getDelaiUnite()) {
            case "JOUR" -> debut.plusDays(contrat.getDelaiValeur());
            case "MOIS" -> debut.plusMonths(contrat.getDelaiValeur());
            case "ANNEE" -> debut.plusYears(contrat.getDelaiValeur());
            default -> null;
        };
    }

    private void appliquer(SuiviMarche suivi, SuiviRequest request) {
        suivi.setDateDemarrage(request.dateDemarrage);
        suivi.setDateFinPrevue(
                request.dateFinPrevue != null
                        ? request.dateFinPrevue
                        : calculerDateFin(suivi.getContrat())
        );

        suivi.setAvancement(request.avancement.setScale(2, java.math.RoundingMode.HALF_UP));
        suivi.setObservations(texte(request.observations));
        suivi.setDateReceptionProvisoire(request.dateReceptionProvisoire);
        suivi.setDateReceptionDefinitive(request.dateReceptionDefinitive);

        actualiserStatut(suivi);
    }

    private String texte(String valeur) {
        if (valeur == null || valeur.trim().isEmpty()) {
            return null;
        }
        return valeur.trim();
    }

    private void actualiserStatut(SuiviMarche suivi) {
        if ("CLOTURE".equals(suivi.getStatutExecution())) {
            return;
        }

        BigDecimal avancement = suivi.getAvancement() == null
                ? BigDecimal.ZERO : suivi.getAvancement();

        if (avancement.compareTo(new BigDecimal("100")) >= 0) {
            suivi.setStatutExecution("TERMINE");
        } else if (suivi.getDateDemarrage() == null) {
            suivi.setStatutExecution("NON_DEMARRE");
        } else if (suivi.getDateFinPrevue() != null
                && LocalDate.now().isAfter(suivi.getDateFinPrevue())) {
            suivi.setStatutExecution("EN_RETARD");
        } else {
            suivi.setStatutExecution("EN_COURS");
        }
    }

    @Transactional
    public Map<String, Object> creer(Long idContrat, SuiviRequest request) {
        Contrat contrat = chargerContrat(idContrat);
        verifierContratSigne(contrat);
        valider(request);

        if (suiviRepository.existsByContrat_IdContrat(idContrat)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Un suivi existe déjà pour ce contrat."
            );
        }

        SuiviMarche suivi = new SuiviMarche();
        suivi.setContrat(contrat);
        appliquer(suivi, request);

        return versMap(suiviRepository.save(suivi));
    }

    @Transactional
    public Map<String, Object> modifier(Long idSuivi, SuiviRequest request) {
        SuiviMarche suivi = chargerSuivi(idSuivi);
        verifierContratSigne(suivi.getContrat());
        valider(request);

        if ("CLOTURE".equals(suivi.getStatutExecution())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Un marché clôturé ne peut plus être modifié."
            );
        }

        appliquer(suivi, request);
        return versMap(suiviRepository.save(suivi));
    }

    @Transactional
    public List<Map<String, Object>> liste() {
        List<Map<String, Object>> resultat = new ArrayList<>();

        for (SuiviMarche suivi : suiviRepository.findAllByOrderByDateCreationDesc()) {
            actualiserStatut(suivi);
            suiviRepository.save(suivi);
            resultat.add(versMap(suivi));
        }

        return resultat;
    }

    @Transactional
    public Map<String, Object> detail(Long idSuivi) {
        SuiviMarche suivi = chargerSuivi(idSuivi);
        actualiserStatut(suivi);
        return versMap(suiviRepository.save(suivi));
    }

    @Transactional
    public Map<String, Object> cloturer(Long idSuivi) {
        SuiviMarche suivi = chargerSuivi(idSuivi);

        if (suivi.getAvancement() == null
                || suivi.getAvancement().compareTo(new BigDecimal("100")) < 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Le marché doit atteindre 100 % d'avancement avant sa clôture."
            );
        }

        if (suivi.getDateReceptionProvisoire() == null
                || suivi.getDateReceptionDefinitive() == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Les réceptions provisoire et définitive doivent être enregistrées avant la clôture."
            );
        }

        if ("CLOTURE".equals(suivi.getStatutExecution())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Ce marché est déjà clôturé."
            );
        }

        suivi.setStatutExecution("CLOTURE");
        suivi.setDateCloture(LocalDate.now());

        return versMap(suiviRepository.save(suivi));
    }

    private Map<String, Object> versMap(SuiviMarche suivi) {
        Contrat contrat = suivi.getContrat();

        Map<String, Object> map = new LinkedHashMap<>();

        map.put("idSuivi", suivi.getIdSuivi());
        map.put("idContrat", contrat.getIdContrat());
        map.put("numeroContrat", contrat.getNumero());
        map.put("statutContrat", contrat.getStatut());
        map.put("typeContrat", contrat.getTypeContrat());
        map.put("objet", contrat.getObjet());
        map.put("montant", contrat.getMontant());
        map.put("delaiValeur", contrat.getDelaiValeur());
        map.put("delaiUnite", contrat.getDelaiUnite());
        map.put("lieuExecution", contrat.getLieuExecution());
        map.put("dateSignature", contrat.getDateSignature());
        map.put("dateDemarrage", suivi.getDateDemarrage());
        map.put("dateFinPrevue", suivi.getDateFinPrevue());
        map.put("avancement", suivi.getAvancement());
        map.put("statutExecution", suivi.getStatutExecution());
        map.put("observations", suivi.getObservations());
        map.put("dateReceptionProvisoire", suivi.getDateReceptionProvisoire());
        map.put("dateReceptionDefinitive", suivi.getDateReceptionDefinitive());
        map.put("dateCloture", suivi.getDateCloture());
        map.put("dateCreation", suivi.getDateCreation());
        map.put("dateModification", suivi.getDateModification());

        if (contrat.getOffre() != null) {
            map.put("idOffre", contrat.getOffre().getIdOffre());
            map.put("typeSoumissionnaire",
                    contrat.getOffre().getTypeSoumissionnaire());

            if ("FOURNISSEUR".equalsIgnoreCase(contrat.getTypeContrat())) {
                map.put("nomSoumissionnaire",
                        contrat.getOffre().getEntreprise());
            } else {
                map.put("nomSoumissionnaire",
                        contrat.getOffre().getNomSoumissionnaire());
            }
        }

        return map;
    }
}
