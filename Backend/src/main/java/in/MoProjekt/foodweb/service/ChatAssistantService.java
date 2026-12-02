package in.MoProjekt.foodweb.service;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.anthropic.client.AnthropicClient;
import com.anthropic.models.messages.CacheControlEphemeral;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.TextBlockParam;

import in.MoProjekt.foodweb.entity.OrderEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.io.CategoryResponse;
import in.MoProjekt.foodweb.io.ChatRequest;
import in.MoProjekt.foodweb.io.FoodResponse;
import in.MoProjekt.foodweb.io.OrderItem;
import in.MoProjekt.foodweb.repository.OrderRepository;

// KI-Chatassistent: beantwortet Fragen zu Restaurant, Speisekarte und Bestellung mit Claude
@Service
public class ChatAssistantService {

    private static final Logger log = LoggerFactory.getLogger(ChatAssistantService.class);
    // Speisekarte & Co. höchstens alle 5 Minuten neu zusammenstellen (gleicher Text = Prompt-Cache greift)
    private static final long CONTEXT_TTL_MILLIS = 5 * 60 * 1000;
    private static final int POPULAR_COUNT = 8;
    private static final List<String> WEEKDAYS = List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY");
    private static final Map<String, String> LANGUAGE_NAMES = Map.of("de", "Deutsch", "en", "English", "ar", "العربية");

    private final ClaudeClient claude;
    private final String model;
    private final SiteSettingsService settingsService;
    private final FoodService foodService;
    private final CategoryService categoryService;
    private final OrderRepository orderRepository;

    private String cachedContext;
    private long cachedAt;

    public ChatAssistantService(ClaudeClient claude,
                                @Value("${chat.model}") String model,
                                SiteSettingsService settingsService,
                                FoodService foodService,
                                CategoryService categoryService,
                                OrderRepository orderRepository) {
        this.claude = claude;
        this.model = model;
        this.settingsService = settingsService;
        this.foodService = foodService;
        this.categoryService = categoryService;
        this.orderRepository = orderRepository;
    }

    public String reply(List<ChatRequest.Message> history, String lang) {
        // ohne ANTHROPIC_API_KEY -> 503
        AnthropicClient client = claude.client();

        MessageCreateParams.Builder params = MessageCreateParams.builder()
                .model(model)
                .maxTokens(2048L)
                .outputConfig(OutputConfig.builder().effort(OutputConfig.Effort.LOW).build())
                // Anweisungen + Speisekarte ändern sich selten -> im Cache, Sprache danach (klein, nicht gecacht)
                .systemOfTextBlockParams(List.of(
                        TextBlockParam.builder()
                                .text(context())
                                .cacheControl(CacheControlEphemeral.builder().build())
                                .build(),
                        TextBlockParam.builder()
                                .text("Sprache der Website: " + LANGUAGE_NAMES.getOrDefault(lang, "Deutsch")
                                        + ". Antworte in der Sprache, in der der Kunde schreibt.")
                                .build()));

        for (ChatRequest.Message message : history) {
            if ("assistant".equals(message.getRole())) {
                params.addAssistantMessage(message.getContent());
            } else {
                params.addUserMessage(message.getContent());
            }
        }

        Message response = client.messages().create(params.build());

        if (response.stopReason().filter(StopReason.REFUSAL::equals).isPresent()) {
            log.warn("Chat refusal: {}", response.stopDetails());
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Chat refused");
        }

        String text = response.content().stream()
                .flatMap(block -> block.text().stream())
                .map(block -> block.text())
                .collect(Collectors.joining("\n"))
                .trim();
        if (text.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Empty chat reply");
        }
        return text;
    }

    private synchronized String context() {
        long now = System.currentTimeMillis();
        if (cachedContext == null || now - cachedAt > CONTEXT_TTL_MILLIS) {
            cachedContext = buildContext();
            cachedAt = now;
        }
        return cachedContext;
    }

    private String buildContext() {
        SiteSettingsEntity s = settingsService.getSettings();
        List<FoodResponse> foods = foodService.readFoods("de");
        StringBuilder sb = new StringBuilder();

        sb.append("""
                Du bist der freundliche Chat-Assistent auf der Website des Restaurants "%s".
                Du hilfst Gästen bei Fragen zum Restaurant, zur Speisekarte und zur Online-Bestellung.

                Regeln:
                - Antworte kurz (meist 1–4 Sätze oder eine kurze Liste), freundlich und konkret.
                - Nenne nur Gerichte und Preise aus der Speisekarte unten. Erfinde nichts.
                - Kalorien und Nährwerte stehen nicht in der Karte: Wenn danach gefragt wird, gib eine grobe Schätzung
                  pro Portion und sag immer dazu, dass es ein unverbindlicher Richtwert ist.
                - Empfehlungen (beliebt, leicht/kalorienarm, eiweißreich für Sportler, vegetarisch, günstig) wählst du aus der Karte
                  und begründest sie in einem halben Satz.
                - Bestellen geht über die Website: Gerichte in den Warenkorb legen, dann zur Kasse; bezahlt wird online per Karte (Stripe).
                  Du selbst kannst keine Bestellungen aufnehmen, ändern oder stornieren.
                - Bei Allergien, Unverträglichkeiten oder Problemen mit einer Bestellung verweise auf das Telefon des Restaurants.
                - Fragen, die nichts mit dem Restaurant oder Essen zu tun haben, lehnst du höflich ab.
                - Schreibe Fließtext ohne Markdown-Überschriften; einfache Aufzählungen mit "-" sind ok.

                """.formatted(s.getRestaurantName()));

        sb.append("## Restaurant\n");
        line(sb, "Name", s.getRestaurantName());
        line(sb, "Slogan", german(s.getSlogan()));
        line(sb, "Über uns", german(s.getAboutText()));
        if (s.getContact() != null) {
            line(sb, "Adresse", s.getContact().getAddress());
            line(sb, "Telefon", s.getContact().getPhone());
            line(sb, "E-Mail", s.getContact().getEmail());
            line(sb, "WhatsApp", s.getContact().getWhatsapp());
        }

        if (s.getOpeningHours() != null && s.getOpeningHours().getDays() != null) {
            sb.append("\n## Öffnungszeiten (").append(s.getOpeningHours().getTimeZone()).append(")\n");
            for (String day : WEEKDAYS) {
                List<SiteSettingsEntity.TimeSlot> slots = s.getOpeningHours().getDays().get(day);
                String value = slots == null || slots.isEmpty() ? "geschlossen"
                        : slots.stream().map(t -> t.getOpen() + "–" + t.getClose()).collect(Collectors.joining(", "));
                sb.append("- ").append(day).append(": ").append(value).append('\n');
            }
        }

        if (s.getOrdering() != null) {
            SiteSettingsEntity.Ordering o = s.getOrdering();
            sb.append("\n## Bestellung\n");
            sb.append("- Lieferung: ").append(o.isDeliveryEnabled() ? "ja, Liefergebühr " + euro(o.getDeliveryFee()) : "nein").append('\n');
            sb.append("- Abholung: ").append(o.isPickupEnabled() ? "ja" : "nein").append('\n');
            if (o.getMinOrderAmount() > 0) {
                sb.append("- Mindestbestellwert: ").append(euro(o.getMinOrderAmount())).append('\n');
            }
            if (o.isOrdersOnlyDuringOpeningHours()) {
                sb.append("- Online-Bestellungen nur während der Öffnungszeiten\n");
            }
        }

        List<String> popular = popularDishes(foods);
        if (!popular.isEmpty()) {
            sb.append("\n## Am häufigsten bestellt (aus echten Bestellungen)\n");
            popular.forEach(name -> sb.append("- ").append(name).append('\n'));
        }

        sb.append("\n## Speisekarte\n");
        Map<String, List<FoodResponse>> byCategory = foods.stream()
                .collect(Collectors.groupingBy(f -> f.getCategoryId() == null ? "" : f.getCategoryId(), LinkedHashMap::new, Collectors.toList()));
        for (CategoryResponse category : categoryService.readActiveCategories("de")) {
            List<FoodResponse> items = byCategory.get(category.getId());
            if (items == null || items.isEmpty()) {
                continue;
            }
            sb.append("\n### ").append(german(category.getName())).append('\n');
            for (FoodResponse food : items) {
                sb.append("- ").append(text(food.getName())).append(" – ").append(euro(food.getPrice()));
                String description = text(food.getDescription());
                if (!description.isBlank()) {
                    sb.append(" (").append(description).append(')');
                }
                sb.append('\n');
            }
        }
        return sb.toString();
    }

    // Meistbestellte Gerichte aus bezahlten Bestellungen
    private List<String> popularDishes(List<FoodResponse> foods) {
        Map<String, String> names = new HashMap<>();
        foods.forEach(f -> names.put(f.getId(), text(f.getName())));
        Map<String, Integer> counts = new HashMap<>();
        for (OrderEntity order : orderRepository.findAll()) {
            if (!OrderStatus.PAYMENT_PAID.equals(order.getPaymentStatus()) || order.getOrderedItems() == null) {
                continue;
            }
            for (OrderItem item : order.getOrderedItems()) {
                if (item.getFoodId() != null && names.containsKey(item.getFoodId())) {
                    counts.merge(item.getFoodId(), Math.max(1, item.getQuantity()), Integer::sum);
                }
            }
        }
        return counts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(POPULAR_COUNT)
                .map(e -> names.get(e.getKey()))
                .toList();
    }

    private static void line(StringBuilder sb, String label, String value) {
        if (value != null && !value.isBlank()) {
            sb.append("- ").append(label).append(": ").append(value.replace('\n', ' ')).append('\n');
        }
    }

    private static String euro(double value) {
        return String.format(java.util.Locale.GERMANY, "%.2f €", value);
    }

    private static String german(Map<String, String> texts) {
        if (texts == null || texts.isEmpty()) {
            return "";
        }
        String de = texts.get("de");
        return de != null && !de.isBlank() ? de : texts.values().iterator().next();
    }

    // Name/Beschreibung kommen als Map (Sprache -> Text) oder als String
    @SuppressWarnings("unchecked")
    private static String text(Object value) {
        if (value instanceof Map<?, ?> map) {
            return german((Map<String, String>) map);
        }
        return value == null ? "" : value.toString();
    }
}
