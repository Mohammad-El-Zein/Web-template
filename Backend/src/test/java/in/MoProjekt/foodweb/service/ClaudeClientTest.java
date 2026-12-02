package in.MoProjekt.foodweb.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class ClaudeClientTest {

    // ohne API-Key startet die App, KI-Anfragen antworten mit 503 (ohne Netzwerkzugriff)
    @Test
    void blankKeyGives503() {
        ClaudeClient claude = new ClaudeClient("  ", "claude-haiku-5-5");

        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> claude.complete("Hallo", 100));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatusCode());
        assertThrows(ResponseStatusException.class, claude::client);
    }

    @Test
    void missingKeyGives503() {
        ClaudeClient claude = new ClaudeClient(null, "claude-haiku-5-5");

        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> claude.complete("Hallo", 100));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatusCode());
    }
}
