// Summen des Warenkorbs; Liefergebühr und Mindestbestellwert kommen aus den Einstellungen.
// Abholung kostet keine Liefergebühr, der Mindestbestellwert gilt für die Zwischensumme.
export const calculateCartTotals = (cartItems, quantities, { deliveryFee = 0, minOrderAmount = 0, orderType = "DELIVERY" } = {}) => {

    const subtotal = cartItems.reduce((acc, food) => acc + food.price * quantities[food.id], 0);
    const shipping = subtotal === 0 || orderType === "PICKUP" ? 0.0 : deliveryFee;
    const total = subtotal + shipping ;
    // Rundung, damit 14.999999 nicht als "unter 15" zählt
    const missing = Math.max(0, Math.round((minOrderAmount - subtotal) * 100) / 100);
    const minReached = missing === 0;

    return {subtotal, shipping, total, minReached, missing};
}

// Selbst gebaute Pizza: Schlüssel "Gericht-ID~zutat1+zutat2" (Zutaten sortiert, wie im Backend)
export const pizzaKey = (baseId, toppingIds) =>
  toppingIds.length ? `${baseId}~${[...toppingIds].sort().join("+")}` : baseId;

// Warenkorb-Positionen aus den Mengen: normale Gerichte aus der Speisekarte,
// gebaute Pizzen als Grundpizza mit Zutaten im Namen und zusammengerechnetem Preis.
// Der Endpreis wird beim Bestellen im Backend noch einmal berechnet.
export const buildCartItems = (foodList, quantities, pizzaBuilder) => {
  const foods = new Map(foodList.map((food) => [food.id, food]));
  const toppings = new Map((pizzaBuilder?.toppings || []).map((topping) => [topping.id, topping]));
  return Object.keys(quantities)
    .filter((key) => quantities[key] > 0)
    .map((key) => {
      if (!key.includes("~")) return foods.get(key);
      const [baseId, list = ""] = key.split("~");
      const base = foods.get(baseId);
      const picked = list.split("+").map((id) => toppings.get(id));
      if (!base || picked.some((topping) => !topping)) return null;
      const name = {};
      for (const lang of new Set(["de", "en", "ar", ...Object.keys(base.name || {})])) {
        const baseName = base.name?.[lang] || base.name?.de || "";
        name[lang] = `${baseName} + ${picked.map((topping) => topping.name?.[lang] || topping.name?.de).join(", ")}`;
      }
      const price = Math.round((Number(base.price) + picked.reduce((sum, topping) => sum + Number(topping.price), 0)) * 100) / 100;
      return { ...base, id: key, baseId, name, description: {}, price, custom: true };
    })
    .filter(Boolean);
};
