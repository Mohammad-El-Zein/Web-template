package in.MoProjekt.foodweb.service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.entity.FoodEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.PizzaBuilder;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity.Topping;
import in.MoProjekt.foodweb.repository.FoodRepository;
import lombok.AllArgsConstructor;

// Selbst belegte Pizza: Schlüssel "<baseFoodId>~<toppingId>+<toppingId>..." (Toppings alphabetisch, ohne Doppelte)
@Service
@AllArgsConstructor
public class PizzaBuilderService {

    public static final String BASE_SEPARATOR = "~";
    public static final String TOPPING_SEPARATOR = "+";

    private final SiteSettingsService siteSettingsService;
    private final FoodRepository foodRepository;

    // Ergebnis: Stückpreis, deutscher Name und Grundpizza (für Beschreibung, Kategorie, Bild)
    public record CustomPizza(String key, FoodEntity base, double price, String name) {
    }

    public boolean isCustom(String key) {
        return key != null && key.contains(BASE_SEPARATOR);
    }

    // Prüft den Schlüssel gegen die aktuellen Einstellungen, Preis kommt vom Server
    public CustomPizza resolve(String key) {
        if (!isCustom(key)) {
            throw invalid();
        }
        PizzaBuilder builder = siteSettingsService.getSettings().getPizzaBuilder();
        if (builder == null || !builder.isEnabled() || builder.getToppings() == null) {
            throw invalid();
        }
        int split = key.indexOf(BASE_SEPARATOR);
        String baseId = key.substring(0, split);
        String toppingPart = key.substring(split + 1);
        if (baseId.isEmpty() || !baseId.equals(builder.getBaseFoodId()) || toppingPart.isEmpty()) {
            throw invalid();
        }
        // -1: leere Teile (z. B. "a++b" oder "a+") nicht verschlucken
        List<String> ids = Arrays.asList(toppingPart.split("\\" + TOPPING_SEPARATOR, -1));
        if (ids.size() > builder.getMaxToppings() || !ids.equals(ids.stream().distinct().sorted().toList())) {
            throw invalid();
        }
        Map<String, Topping> available = builder.getToppings().stream()
                .filter(t -> t != null && t.isActive() && t.getId() != null)
                .collect(Collectors.toMap(Topping::getId, t -> t, (a, b) -> a));
        List<Topping> chosen = new ArrayList<>();
        for (String id : ids) {
            Topping topping = available.get(id);
            if (topping == null) {
                throw invalid();
            }
            chosen.add(topping);
        }
        FoodEntity base = foodRepository.findById(baseId).orElseThrow(this::invalid);

        double price = base.getPrice();
        for (Topping topping : chosen) {
            price += topping.getPrice();
        }
        price = Math.round(price * 100) / 100.0;
        String name = germanText(base.getName()) + " + "
                + chosen.stream().map(t -> germanText(t.getName())).collect(Collectors.joining(", "));
        return new CustomPizza(key, base, price, name);
    }

    // Wie OrderServiceImpl.germanText
    static String germanText(Object value) {
        if (value instanceof Map<?, ?> map) {
            Object de = map.get("de");
            if (de != null) return de.toString();
            return map.values().stream().findFirst().map(Object::toString).orElse("");
        }
        return value != null ? value.toString() : "";
    }

    private ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid pizza");
    }
}
