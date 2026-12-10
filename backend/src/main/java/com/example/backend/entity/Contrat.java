
package com.example.backend.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Locale;

@Entity
@Table(name = "contrat")
public class Contrat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_contrat")
    private Long idContrat;

    @Column(name = "numero", nullable = false, unique = true, length = 30)
    private String numero;

    // FOURNISSEUR ou PRESTATAIRE
    @Column(name = "type_contrat", nullable = false, length = 20)
    private String typeContrat;

    @Column(name = "objet", nullable = false, columnDefinition = "text")
    private String objet;

    @Column(name = "montant", nullable = false, precision = 18, scale = 2)
    private BigDecimal montant;

    // DETERMINEE ou INDETERMINEE
    @Column(name = "type_duree", length = 20)
    private String typeDuree;

    // Obligatoire pour une durée déterminée.
    // NULL pour une durée indéterminée.
    @Column(name = "delai_valeur")
    private Integer delaiValeur;

    // JOUR, MOIS ou ANNEE
    // NULL pour une durée indéterminée.
    @Column(name = "delai_unite", length = 10)
    private String delaiUnite;

    @Column(name = "date_debut")
    private LocalDate dateDebut;

    // NULL pour une durée indéterminée.
    @Column(name = "date_fin")
    private LocalDate dateFin;

    @Column(name = "date_signature")
    private LocalDate dateSignature;

    @Column(name = "lieu_execution", length = 255)
    private String lieuExecution;

    @Column(name = "clauses", columnDefinition = "text")
    private String clauses;

    // BROUILLON ou SIGNE
    @Column(name = "statut", nullable = false, length = 20)
    private String statut = "BROUILLON";

    @Column(name = "date_creation", nullable = false)
    private LocalDateTime dateCreation;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_offre", nullable = false, unique = true)
    private Offre offre;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_utilisateur")
    private Utilisateur utilisateur;

    // =====================================================
    // AVANT INSERTION
    // =====================================================

    @PrePersist
    protected void avantInsertion() {
        if (dateCreation == null) {
            dateCreation = LocalDateTime.now();
        }

        if (statut == null || statut.isBlank()) {
            statut = "BROUILLON";
        }

        normaliserDuree();
    }

    // =====================================================
    // AVANT MODIFICATION
    // =====================================================

    @PreUpdate
    protected void avantModification() {
        normaliserDuree();
    }

    // =====================================================
    // NORMALISATION DE LA DUREE
    // =====================================================

    private void normaliserDuree() {

        if (typeContrat == null) {
            throw new IllegalStateException(
                    "Le type de contrat est obligatoire."
            );
        }

        String type = typeContrat.trim().toUpperCase(Locale.ROOT);

        if ("PRESTATAIRE".equals(type)) {

            // Ne pas remplacer automatiquement une durée absente
            // par DETERMINEE : la valeur doit être explicite.
            if (typeDuree == null || typeDuree.isBlank()) {
                throw new IllegalStateException(
                        "Veuillez sélectionner le type de durée du contrat prestataire."
                );
            }

            typeDuree = typeDuree.trim()
                    .toUpperCase(Locale.ROOT)
                    .replace("É", "E")
                    .replace("È", "E");

            if ("INDETERMINEE".equals(typeDuree)) {

                // Durée indéterminée : les champs de délai
                // et la date de fin doivent rester NULL.
                delaiValeur = null;
                delaiUnite = null;
                dateFin = null;

            } else if ("DETERMINEE".equals(typeDuree)) {

                if (delaiValeur == null || delaiValeur <= 0) {
                    throw new IllegalStateException(
                            "Le délai doit être supérieur à 0 pour une durée déterminée."
                    );
                }

                if (delaiUnite == null || delaiUnite.isBlank()) {
                    throw new IllegalStateException(
                            "L'unité du délai est obligatoire pour une durée déterminée."
                    );
                }

                delaiUnite = delaiUnite.trim()
                        .toUpperCase(Locale.ROOT);

                if (!delaiUnite.equals("JOUR")
                        && !delaiUnite.equals("MOIS")
                        && !delaiUnite.equals("ANNEE")) {

                    throw new IllegalStateException(
                            "L'unité doit être JOUR, MOIS ou ANNEE."
                    );
                }

            } else {
                throw new IllegalStateException(
                        "Type de durée invalide. Choisissez DETERMINEE ou INDETERMINEE."
                );
            }

        } else if ("FOURNISSEUR".equals(type)) {

            // Le fournisseur doit toujours avoir un délai.
            typeDuree = null;

            if (delaiValeur == null || delaiValeur <= 0) {
                throw new IllegalStateException(
                        "Le délai du fournisseur doit être supérieur à 0."
                );
            }

            if (delaiUnite == null || delaiUnite.isBlank()) {
                throw new IllegalStateException(
                        "L'unité du délai du fournisseur est obligatoire."
                );
            }

            delaiUnite = delaiUnite.trim()
                    .toUpperCase(Locale.ROOT);

            if (!delaiUnite.equals("JOUR")
                    && !delaiUnite.equals("MOIS")
                    && !delaiUnite.equals("ANNEE")) {

                throw new IllegalStateException(
                        "L'unité doit être JOUR, MOIS ou ANNEE."
                );
            }

            dateFin = null;

        } else {
            throw new IllegalStateException(
                    "Type de contrat invalide."
            );
        }
    }

    // =====================================================
    // GETTERS ET SETTERS
    // =====================================================

    public Long getIdContrat() {
        return idContrat;
    }

    public void setIdContrat(Long idContrat) {
        this.idContrat = idContrat;
    }

    public String getNumero() {
        return numero;
    }

    public void setNumero(String numero) {
        this.numero = numero;
    }

    public String getTypeContrat() {
        return typeContrat;
    }

    public void setTypeContrat(String typeContrat) {
        this.typeContrat = typeContrat;
    }

    public String getObjet() {
        return objet;
    }

    public void setObjet(String objet) {
        this.objet = objet;
    }

    public BigDecimal getMontant() {
        return montant;
    }

    public void setMontant(BigDecimal montant) {
        this.montant = montant;
    }

    public String getTypeDuree() {
        return typeDuree;
    }

    public void setTypeDuree(String typeDuree) {
        this.typeDuree = typeDuree;
    }

    public Integer getDelaiValeur() {
        return delaiValeur;
    }

    public void setDelaiValeur(Integer delaiValeur) {
        this.delaiValeur = delaiValeur;
    }

    public String getDelaiUnite() {
        return delaiUnite;
    }

    public void setDelaiUnite(String delaiUnite) {
        this.delaiUnite = delaiUnite;
    }

    public LocalDate getDateDebut() {
        return dateDebut;
    }

    public void setDateDebut(LocalDate dateDebut) {
        this.dateDebut = dateDebut;
    }

    public LocalDate getDateFin() {
        return dateFin;
    }

    public void setDateFin(LocalDate dateFin) {
        this.dateFin = dateFin;
    }

    public LocalDate getDateSignature() {
        return dateSignature;
    }

    public void setDateSignature(LocalDate dateSignature) {
        this.dateSignature = dateSignature;
    }

    public String getLieuExecution() {
        return lieuExecution;
    }

    public void setLieuExecution(String lieuExecution) {
        this.lieuExecution = lieuExecution;
    }

    public String getClauses() {
        return clauses;
    }

    public void setClauses(String clauses) {
        this.clauses = clauses;
    }

    public String getStatut() {
        return statut;
    }

    public void setStatut(String statut) {
        this.statut = statut;
    }

    public LocalDateTime getDateCreation() {
        return dateCreation;
    }

    public void setDateCreation(LocalDateTime dateCreation) {
        this.dateCreation = dateCreation;
    }

    public Offre getOffre() {
        return offre;
    }

    public void setOffre(Offre offre) {
        this.offre = offre;
    }

    public Utilisateur getUtilisateur() {
        return utilisateur;
    }

    public void setUtilisateur(Utilisateur utilisateur) {
        this.utilisateur = utilisateur;
    }
}
