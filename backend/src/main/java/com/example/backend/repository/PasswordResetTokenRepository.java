package com.example.backend.repository;

import com.example.backend.entity.PasswordResetToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Optional;

public interface PasswordResetTokenRepository
        extends JpaRepository<PasswordResetToken, Long> {

    Optional<PasswordResetToken> findByTokenHash(String tokenHash);

    void deleteAllByMatricule(String matricule);

    // NOUVEAU : empêche l'envoi répété d'e-mails (anti-spam)
    boolean existsByMatriculeAndDateCreationAfter(
            String matricule,
            LocalDateTime date
    );
}
