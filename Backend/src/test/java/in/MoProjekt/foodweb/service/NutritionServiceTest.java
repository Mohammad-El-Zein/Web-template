package in.MoProjekt.foodweb.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.io.NutritionRequest;
import in.MoProjekt.foodweb.io.NutritionResponse;

@ExtendWith(MockitoExtension.class)
class NutritionServiceTest {

    @Mock private ClaudeClient claude;
    @InjectMocks private NutritionService service;

    @Test
    void parsesPlainJson() throws Exception {
        when(claude.complete(contains("Pizza Margherita"), anyLong()))
                .thenReturn("{\"calories\": 800, \"protein\": 30, \"carbs\": 95.5, \"fat\": 28}");

        NutritionResponse r = service.analyze(new NutritionRequest("Pizza Margherita", 350));

        assertEquals(800, r.getCalories());
        assertEquals(30, r.getProtein());
        assertEquals(95.5, r.getCarbs());
        assertEquals(28, r.getFat());
    }

    // Text oder Markdown-Codeblock um das JSON herum wird abgeschnitten
    @Test
    void extractsJsonFromSurroundingText() throws Exception {
        when(claude.complete(contains("350 Gramm"), anyLong()))
                .thenReturn("Hier die Schätzung:\n```json\n{\"calories\": 500, \"protein\": 20, \"carbs\": 60, \"fat\": 15}\n```");

        NutritionResponse r = service.analyze(new NutritionRequest("Salat", 350));

        assertEquals(500, r.getCalories());
        assertEquals(15, r.getFat());
    }

    @Test
    void passesThrough503WhenNotConfigured() {
        when(claude.complete(contains("Salat"), anyLong()))
                .thenThrow(new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE));

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.analyze(new NutritionRequest("Salat", 200)));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatusCode());
    }
}
