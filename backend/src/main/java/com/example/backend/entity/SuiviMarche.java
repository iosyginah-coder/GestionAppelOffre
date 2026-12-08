
package com.example.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "suivi_marche",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_suivi_marche_contrat",
                        columnNames = "id_contrat"
                )
        }
)
public class SuiviMarche {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_suivi")
    private Long idSuivi;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_contrat", nullable = false, unique = true)
    private Contrat contrat;

    @Column(name = "date_demarrage")
    private LocalDate dateDemarrage;

    @Column(name = "date_fin_prevue")
    private LocalDate dateFinPrevue;

    @Column(name = "avancement", nullable = false, precision = 5, scale = 2)
    private BigDecimal avancement = BigDecimal.ZERO;

    // NON_DEMARRE, EN_COURS, EN_RETARD, TERMINE, CLOTURE
    @Column(name = "statut_execution", nullable = false, length = 30)
    private String statutExecution = "NON_DEMARRE";

    @Column(name = "observations", columnDefinition = "text")
    private String observations;

    @Column(name = "date_reception_provisoire")
    private LocalDate dateReceptionProvisoire;

    @Column(name = "date_reception_definitive")
    private LocalDate dateReceptionDefinitive;

    @Column(name = "date_cloture")
    private LocalDate dateCloture;

    @Column(name = "date_creation", nullable = false)
    private LocalDateTime dateCreation;

    @Column(name = "date_modification")
    private LocalDateTime dateModification;

    @PrePersist
    public void avantInsertion() {
        if (dateCreation == null) {
            dateCreation = LocalDateTime.now();
        }
        if (avancement == null) {
            avancement = BigDecimal.ZERO;
        }
        if (statutExecution == null) {
            statutExecution = "NON_DEMARRE";
        }
    }

    @PreUpdate
    public void avantModification() {
        dateModification = LocalDateTime.now();
    }

    public Long getIdSuivi() { return idSuivi; }
    public void setIdSuivi(Long idSuivi) { this.idSuivi = idSuivi; }

    public Contrat getContrat() { return contrat; }
    public void setContrat(Contrat contrat) { this.contrat = contrat; }

    public LocalDate getDateDemarrage() { return dateDemarrage; }
    public void setDateDemarrage(LocalDate dateDemarrage) { this.dateDemarrage = dateDemarrage; }

    public LocalDate getDateFinPrevue() { return dateFinPrevue; }
    public void setDateFinPrevue(LocalDate dateFinPrevue) { this.dateFinPrevue = dateFinPrevue; }

    public BigDecimal getAvancement() { return avancement; }
    public void setAvancement(BigDecimal avancement) { this.avancement = avancement; }

    public String getStatutExecution() { return statutExecution; }
    public void setStatutExecution(String statutExecution) { this.statutExecution = statutExecution; }

    public String getObservations() { return observations; }
    public void setObservations(String observations) { this.observations = observations; }

    public LocalDate getDateReceptionProvisoire() { return dateReceptionProvisoire; }
    public void setDateReceptionProvisoire(LocalDate dateReceptionProvisoire) {
        this.dateReceptionProvisoire = dateReceptionProvisoire;
    }

    public LocalDate getDateReceptionDefinitive() { return dateReceptionDefinitive; }
    public void setDateReceptionDefinitive(LocalDate dateReceptionDefinitive) {
        this.dateReceptionDefinitive = dateReceptionDefinitive;
    }

    public LocalDate getDateCloture() { return dateCloture; }
    public void setDateCloture(LocalDate dateCloture) { this.dateCloture = dateCloture; }

    public LocalDateTime getDateCreation() { return dateCreation; }
    public void setDateCreation(LocalDateTime dateCreation) { this.dateCreation = dateCreation; }

    public LocalDateTime getDateModification() { return dateModification; }
    public void setDateModification(LocalDateTime dateModification) {
        this.dateModification = dateModification;
    }
}
