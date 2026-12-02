package in.MoProjekt.foodweb.service;

import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.ObjectMapper;

import in.MoProjekt.foodweb.io.NutritionRequest;
import in.MoProjekt.foodweb.io.NutritionResponse;

// KI-Kalorienschätzung mit Claude
@Service
public class NutritionService {

    private final ClaudeClient claude;
    private final ObjectMapper mapper = new ObjectMapper();

    public NutritionService(ClaudeClient claude) {
        this.claude = claude;
    }

    public NutritionResponse analyze(NutritionRequest req) throws Exception {

        String prompt = """
                Schätze die Kalorien und Makronährstoffe für folgendes Gericht.

                Gericht: %s
                Portionsgröße: %s Gramm

                Antworte ausschließlich im folgenden JSON:

                {
                  "calories": number,
                  "protein": number,
                  "carbs": number,
                  "fat": number
                }
                """.formatted(req.getFoodName(), req.getPortion());

        // ---- Anfrage an Claude senden (Antwort ist bereits getrimmt) ----
        String output = claude.complete(prompt, 1024);


        // Falls das AI-Modell Text um das JSON herum hat, extrahieren wir das JSON
        if (!output.startsWith("{")) {
            int start = output.indexOf("{");
            int end = output.lastIndexOf("}") + 1;
            if (start >= 0 && end > start) {
                output = output.substring(start, end);
            }
        }

        // JSON → NutritionResponse
        return mapper.readValue(output, NutritionResponse.class);
    }
}
