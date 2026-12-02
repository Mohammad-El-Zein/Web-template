package in.MoProjekt.foodweb.service;

import java.util.Map;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;

// KI-Übersetzungen mit Claude (Name stammt noch aus der OpenAI-Zeit, damit die Aufrufer gleich bleiben)
@Service
@RequiredArgsConstructor
public class OpenAITranslationService {

    // Sprachcodes, die die Website unterstützt
    public static final Map<String, String> LANGUAGES = Map.of(
            "de", "German",
            "en", "English",
            "ar", "Arabic");

    private static final long MAX_TOKENS = 1024;

    private final ClaudeClient claude;

    public String translate(String text, String targetLang) {

        String prompt = """
            Translate the following food name/description into %s.
            Make it natural, short, and suitable for a restaurant menu.
            Keep emojis or remove them if needed.
            Answer with the translated text only, without quotes or explanations.

            TEXT:
            %s
        """.formatted(targetLang, text);

        return claude.complete(prompt, MAX_TOKENS);
    }

    // Allgemeiner Text (z. B. Bewertungen) mit bekannter Ausgangssprache: inhaltlich treu, nicht kürzen
    public String translate(String text, String sourceLang, String targetLang) {

        String prompt = """
            Translate the following text from %s into %s.
            Keep the meaning, tone and length; do not shorten, summarize or add anything.
            Answer with the translated text only, without quotes or explanations.

            TEXT:
            %s
        """.formatted(sourceLang, targetLang, text);

        return claude.complete(prompt, MAX_TOKENS);
    }
}
