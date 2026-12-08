
package com.example.backend.repository;

import com.example.backend.entity.SuiviMarche;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SuiviMarcheRepository extends JpaRepository<SuiviMarche, Long> {

    Optional<SuiviMarche> findByContrat_IdContrat(Long idContrat);

    boolean existsByContrat_IdContrat(Long idContrat);

    List<SuiviMarche> findAllByOrderByDateCreationDesc();
}
