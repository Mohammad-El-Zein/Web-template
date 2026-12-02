package in.MoProjekt.foodweb.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.lenient;

import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.entity.FoodEntity;
import in.MoProjekt.foodweb.entity.SiteSettingsEntity;
import in.MoProjekt.foodweb.repository.FoodRepository;

@ExtendWith(MockitoExtension.class)
class PizzaBuilderServiceTest {

    @Mock private SiteSettingsService siteSettingsService;
    @Mock private FoodRepository foodRepository;
    @InjectMocks private PizzaBuilderService service;

    private SiteSettingsEntity.PizzaBuilder builder;
    private FoodEntity base;

    @BeforeEach
    void setUp() {
        // Standard-Toppings: salami 1.50, champignons 1.00, ..., thunfisch 2.00
        builder = SiteSettingsDefaults.pizzaBuilder();
        builder.setEnabled(true);
        builder.setBaseFoodId("p1");
        builder.setMaxToppings(3);
        base = FoodEntity.builder().id("p1").name(Map.of("de", "Pizza Margherita", "en", "Margherita"))
                .description(Map.of("de", "Tomate, Mozzarella")).price(8.50).category("Pizza").build();
        lenient().when(siteSettingsService.getSettings())
                .thenAnswer(inv -> SiteSettingsEntity.builder().pizzaBuilder(builder).build());
        lenient().when(foodRepository.findById("p1")).thenReturn(Optional.of(base));
    }

    private void assertInvalid(String key) {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.resolve(key));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void customKeysContainTilde() {
        assertTrue(service.isCustom("p1~salami"));
        assertFalse(service.isCustom("p1"));
        assertFalse(service.isCustom(null));
    }

    @Test
    void priceAndNameAreCalculated() {
        PizzaBuilderService.CustomPizza pizza = service.resolve("p1~champignons+salami");

        assertEquals(11.00, pizza.price(), 0.0001);
        assertEquals("Pizza Margherita + Champignons, Salami", pizza.name());
        assertEquals("p1~champignons+salami", pizza.key());
        assertSame(base, pizza.base());
    }

    @Test
    void invalidKeysAreRejected() {
        assertInvalid("p1~");
        assertInvalid("~salami");
        assertInvalid("p2~salami");
        assertInvalid("p1~salami+champignons");
        assertInvalid("p1~salami+salami");
        assertInvalid("p1~salami+");
        assertInvalid("p1~gibts-nicht");
        assertInvalid("p1~ananas+mais+oliven+salami");
    }

    @Test
    void inactiveToppingIsRejected() {
        builder.getToppings().stream().filter(t -> t.getId().equals("salami")).findFirst().get().setActive(false);
        assertInvalid("p1~salami");
    }

    @Test
    void disabledBuilderRejectsEverything() {
        builder.setEnabled(false);
        assertInvalid("p1~salami");
    }

    @Test
    void missingBaseFoodIsRejected() {
        lenient().when(foodRepository.findById("p1")).thenReturn(Optional.empty());
        assertInvalid("p1~salami");
    }
}
