
package com.example.backend.controller;

import com.example.backend.service.SuiviMarcheService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/suivis-marches")
@PreAuthorize("hasRole('RESPONSABLE_MARCHES')")
public class SuiviMarcheController {

    private final SuiviMarcheService suiviService;

    public SuiviMarcheController(SuiviMarcheService suiviService) {
        this.suiviService = suiviService;
    }

    // Liste des suivis des marchés dont le contrat est signé
    @GetMapping
    public List<Map<String, Object>> liste() {
        return suiviService.liste();
    }

    // Détail d'un suivi
    @GetMapping("/{idSuivi}")
    public Map<String, Object> detail(@PathVariable Long idSuivi) {
        return suiviService.detail(idSuivi);
    }

    // Créer le suivi d'un contrat signé
    @PostMapping("/contrat/{idContrat}")
    public ResponseEntity<Map<String, Object>> creer(
            @PathVariable Long idContrat,
            @RequestBody SuiviMarcheService.SuiviRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(suiviService.creer(idContrat, request));
    }

    // Modifier l'avancement et les informations du suivi
    @PutMapping("/{idSuivi}")
    public Map<String, Object> modifier(
            @PathVariable Long idSuivi,
            @RequestBody SuiviMarcheService.SuiviRequest request
    ) {
        return suiviService.modifier(idSuivi, request);
    }

    // Clôturer le marché après les réceptions
    @PostMapping("/{idSuivi}/cloturer")
    public Map<String, Object> cloturer(@PathVariable Long idSuivi) {
        return suiviService.cloturer(idSuivi);
    }
}
