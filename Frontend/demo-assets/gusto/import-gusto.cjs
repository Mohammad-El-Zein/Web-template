// Spielt die Pizzeria-Gusto-Daten in eine MongoDB ein: Einstellungen, Kategorien, Gerichte, Bilder (Logo, Startbild, Zutaten).
// Aufruf (Ordner mit installiertem "mongodb"-Paket, siehe NODE_PATH):
//   MONGO_URI=mongodb://127.0.0.1:27017/gusto BACKEND_URL=http://localhost:8080 node import-gusto.cjs [--replace | --only-photos]
// Ohne --replace bricht das Skript ab, wenn schon Gerichte in der Datenbank sind.
// --only-photos: nur die Fotos der vorhandenen Gerichte/Kategorien austauschen (Name + Kategorie müssen passen), sonst nichts ändern.
// Gericht-Fotos: foods/<kategorie-slug>-<nr>.webp (bereinigt, ohne "Beispielfoto"); fehlt eine Datei, wird das Wolt-Foto verlinkt.
// Bestellungen, Benutzer und Bewertungen werden nicht angefasst.
const fs = require("fs");
const path = require("path");
const { MongoClient, ObjectId, Binary } = require("mongodb");

const DIR = __dirname;
const { MONGO_URI, BACKEND_URL } = process.env;
const REPLACE = process.argv.includes("--replace");
const ONLY_PHOTOS = process.argv.includes("--only-photos");
if (!MONGO_URI || !BACKEND_URL) {
  console.error("MONGO_URI und BACKEND_URL setzen (BACKEND_URL = öffentliche Adresse des Backends, ohne /api).");
  process.exit(1);
}

const menu = JSON.parse(fs.readFileSync(path.join(DIR, "menu.json"), "utf8"));
const settings = JSON.parse(fs.readFileSync(path.join(DIR, "settings.json"), "utf8"));
const proxied = (url, w) => (url ? `${url.split("?")[0]}?w=${w}` : "");
const imageUrl = (id) => `${BACKEND_URL.replace(/\/$/, "")}/api/foods/images/${id}`;

// Zutaten für den Pizza-Baukasten (id = Dateiname des Fotos in toppings/)
const TOPPINGS = [
  ["salami", "Salami", "Salami", "سلامي", 1.5, "salami"],
  ["schinken", "Schinken", "Ham", "جامبون", 1.5, "ham"],
  ["champignons", "Champignons", "Mushrooms", "فطر", 1, "mushroom"],
  ["oliven", "Oliven", "Olives", "زيتون", 1, "olive"],
  ["paprika", "Paprika", "Bell peppers", "فلفل حلو", 1, "pepper"],
  ["zwiebeln", "Zwiebeln", "Onions", "بصل", 1, "onion"],
  ["mais", "Mais", "Corn", "ذرة", 1, "corn"],
  ["tomaten", "Tomaten", "Tomatoes", "طماطم", 1, "tomato"],
  ["peperoni", "Peperoni", "Hot peppers", "فلفل حار", 1, "chili"],
  ["ananas", "Ananas", "Pineapple", "أناناس", 1.5, "pineapple"],
  ["thunfisch", "Thunfisch", "Tuna", "تونة", 2, "tuna"],
  ["extra-kaese", "Extra Käse", "Extra cheese", "جبنة إضافية", 1.5, "cheese"],
  ["sucuk", "Sucuk", "Sucuk", "سجق", 1.5, "sucuk"],
  ["jalapenos", "Jalapeños", "Jalapeños", "هالبينو", 1, "jalapeno"],
  ["rucola", "Rucola", "Rocket", "جرجير", 1, "spinach"],
  ["basilikum", "Basilikum", "Basil", "ريحان", 0.5, "basil"],
];

async function main() {
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  const db = client.db();
  console.log("Datenbank:", db.databaseName);

  const existing = await db.collection("foods").countDocuments();
  if (existing > 0 && !REPLACE && !ONLY_PHOTOS) {
    console.error(`Es sind schon ${existing} Gerichte da. Mit --replace werden Kategorien, Gerichte und Einstellungen ersetzt.`);
    process.exit(1);
  }

  // Bilder in food_images (ausgeliefert über GET /api/foods/images/{id})
  const images = db.collection("food_images");
  const putImage = async (id, file) => {
    const type = file.endsWith(".png") ? "image/png" : file.endsWith(".webp") ? "image/webp" : "image/jpeg";
    await images.replaceOne({ _id: id },
      { _id: id, contentType: type, data: new Binary(fs.readFileSync(path.join(DIR, file))), _class: "in.MoProjekt.foodweb.entity.FoodImageEntity" },
      { upsert: true });
    return imageUrl(id);
  };
  // Bereinigtes Foto eines Gerichts hochladen, sonst Wolt-Link
  const foodPhoto = async (cat, j, width) => {
    const key = `${cat.slug}-${j}`;
    if (fs.existsSync(path.join(DIR, "foods", key + ".webp"))) return putImage(`gusto-food-${key}`, `foods/${key}.webp`);
    return proxied(cat.items[j].sourceImage, width);
  };

  if (ONLY_PHOTOS) {
    let foodsDone = 0, catsDone = 0;
    for (const cat of menu) {
      const dbCat = await db.collection("categories").findOne({ slug: cat.slug });
      const first = cat.items.findIndex((x) => x.sourceImage);
      if (dbCat && first >= 0) { await db.collection("categories").updateOne({ _id: dbCat._id }, { $set: { imageUrl: await foodPhoto(cat, first, 480) } }); catsDone++; }
      for (const [j, item] of cat.items.entries()) {
        if (!item.sourceImage) continue;
        const filter = { "name.de": item.name.de, ...(dbCat ? { categoryId: dbCat._id.toHexString() } : {}) };
        const r = await db.collection("foods").updateMany(filter, { $set: { imageUrl: await foodPhoto(cat, j, 720) } });
        foodsDone += r.modifiedCount;
      }
    }
    console.log(`Fotos ausgetauscht: ${foodsDone} Gerichte, ${catsDone} Kategorien.`);
    await client.close();
    return;
  }

  const logoUrl = await putImage("gusto-logo", "logo.png");
  const heroUrl = await putImage("gusto-hero", "hero.jpg");
  const storeUrl = await putImage("gusto-storefront", "storefront.jpg");
  const toppingUrls = {};
  for (const [id] of TOPPINGS) toppingUrls[id] = await putImage(`gusto-topping-${id}`, `toppings/${id}.png`);

  // Kategorien und Gerichte
  if (REPLACE) {
    await db.collection("categories").deleteMany({});
    await db.collection("foods").deleteMany({});
  }
  const categories = [];
  const foods = [];
  for (const [i, cat] of menu.entries()) {
    const _id = new ObjectId();
    const first = cat.items.findIndex((x) => x.sourceImage);
    categories.push({ _id, name: cat.name, slug: cat.slug, imageUrl: first >= 0 ? await foodPhoto(cat, first, 480) : "",
      sortOrder: i, active: true, _class: "in.MoProjekt.foodweb.entity.CategoryEntity" });
    for (const [j, item] of cat.items.entries()) {
      foods.push({ _id: new ObjectId(), name: item.name, description: item.description || {}, categoryId: _id.toHexString(),
        category: cat.name.de, price: item.price, imageUrl: item.sourceImage ? await foodPhoto(cat, j, 720) : "", _class: "in.MoProjekt.foodweb.entity.FoodEntity" });
    }
  }
  await db.collection("categories").insertMany(categories);
  await db.collection("foods").insertMany(foods);

  // Einstellungen (ein Dokument mit _id "main")
  const base = foods.find((f) => f.name.de === "Pizza Margherita");
  const doc = {
    ...settings,
    _id: "main",
    logoUrl, faviconUrl: "", heroImageUrl: heroUrl, aboutImageUrl: storeUrl, aboutImages: [storeUrl],
    imprint: { de: "", en: "", ar: "" }, privacyPolicy: { de: "", en: "", ar: "" }, footerText: {},
    pizzaBuilder: {
      enabled: Boolean(base), baseFoodId: base ? base._id.toHexString() : null, maxToppings: 8,
      // Spring Data speichert das Feld "id" eingebetteter Objekte als "_id"
      toppings: TOPPINGS.map(([id, de, en, ar, price, look]) => ({ _id: id, name: { de, en, ar }, price, look, imageUrl: toppingUrls[id], active: true })),
    },
    updatedAt: new Date(),
    _class: "in.MoProjekt.foodweb.entity.SiteSettingsEntity",
  };
  await db.collection("site_settings").replaceOne({ _id: "main" }, doc, { upsert: true });

  console.log(`Fertig: ${categories.length} Kategorien, ${foods.length} Gerichte, ${3 + TOPPINGS.length} Bilder, Einstellungen.`);
  await client.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
