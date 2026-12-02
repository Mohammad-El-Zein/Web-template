package in.MoProjekt.foodweb.service;

import java.time.Duration;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.OutputConfig;

// Gemeinsamer Zugang zu Claude für alle KI-Funktionen (Chat, Übersetzungen, Kalorien).
// Ohne ANTHROPIC_API_KEY startet die App trotzdem, KI-Anfragen antworten dann mit 503.
@Component
public class ClaudeClient {

    private final AnthropicClient client;
    private final String model;

    public ClaudeClient(@Value("${anthropic.api-key}") String apiKey,
                        @Value("${ai.model}") String model) {
        this.client = apiKey == null || apiKey.isBlank() ? null
                : AnthropicOkHttpClient.builder()
                        .apiKey(apiKey)
                        // nicht minutenlang hängen, Fehler höchstens 2x wiederholen
                        .timeout(Duration.ofSeconds(30))
                        .maxRetries(2)
                        .build();
        this.model = model;
    }

    // Der eigentliche SDK-Client (z. B. für den Chat mit Verlauf und Prompt-Cache)
    public AnthropicClient client() {
        if (client == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI is not configured (ANTHROPIC_API_KEY missing)");
        }
        return client;
    }

    // Einfache Anfrage: eine Nutzernachricht rein, Text raus
    public String complete(String prompt, long maxTokens) {
        Message response = client().messages().create(MessageCreateParams.builder()
                .model(model)
                .maxTokens(maxTokens)
                .outputConfig(OutputConfig.builder().effort(OutputConfig.Effort.LOW).build())
                .addUserMessage(prompt)
                .build());

        String text = response.content().stream()
                .flatMap(block -> block.text().stream())
                .map(block -> block.text())
                .collect(Collectors.joining("\n"))
                .trim();
        if (text.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Empty AI reply");
        }
        return text;
    }
}
