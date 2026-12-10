package com.example.backend.repository;

import com.example.backend.entity.Utilisateur;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UtilisateurRepository
        extends JpaRepository<Utilisateur, Long> {

    Optional<Utilisateur> findByMatricule(String matricule);

    // NOUVEAU : recherche par e-mail (sans tenir compte des majuscules)
    Optional<Utilisateur> findByEmailIgnoreCase(String email);

    boolean existsByMatricule(String matricule);

    boolean existsByEmail(String email);
}
