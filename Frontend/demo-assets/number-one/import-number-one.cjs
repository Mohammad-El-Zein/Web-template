// Spielt die NUMBER-ONE-Daten in eine MongoDB ein: Einstellungen, Kategorien, Gerichte, Bilder (Startbild, Ladenfoto, Gerichte).
// Aufruf (Ordner mit installiertem "mongodb"-Paket, siehe NODE_PATH):
//   MONGO_URI=mongodb://127.0.0.1:27017/numberone BACKEND_URL=http://localhost:8081 node import-number-one.cjs [--replace]
// Ohne --replace bricht das Skript ab, wenn schon Gerichte in der Datenbank sind.
// Fotos: foods/dish-NN.webp (freigestellt, transparenter Hintergrund), hero.webp, store.jpg
// Bestellungen, Benutzer, Reservierungen und Bewertungen werden nicht angefasst.
const fs = require("fs");
const path = require("path");
const { MongoClient, ObjectId, Binary } = require("mongodb");

const DIR = __dirname;
const { MONGO_URI, BACKEND_URL } = process.env;
const REPLACE = process.argv.includes("--replace");
if (!MONGO_URI || !BACKEND_URL) {
  console.error("MONGO_URI und BACKEND_URL setzen (BACKEND_URL = öffentliche Adresse des Backends, ohne /api).");
  process.exit(1);
}

const menu = JSON.parse(fs.readFileSync(path.join(DIR, "menu.json"), "utf8"));
const settings = JSON.parse(fs.readFileSync(path.join(DIR, "settings.json"), "utf8"));
const imageUrl = (id) => `${BACKEND_URL.replace(/\/$/, "")}/api/foods/images/${id}`;

async function main() {
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  const db = client.db();
  console.log("Datenbank:", db.databaseName);

  const existing = await db.collection("foods").countDocuments();
  if (existing > 0 && !REPLACE) {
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
  const photo = async (file) => (file && fs.existsSync(path.join(DIR, file))
    ? putImage(`numberone-${path.basename(file, path.extname(file))}`, file)
    : "");

  const heroUrl = await photo("hero.webp");
  const storeUrl = await photo("store.jpg");

  if (REPLACE) {
    await db.collection("categories").deleteMany({});
    await db.collection("foods").deleteMany({});
  }
  const categories = [];
  const foods = [];
  for (const [i, cat] of menu.entries()) {
    const _id = new ObjectId();
    const first = cat.items.find((x) => x.image);
    categories.push({ _id, name: cat.name, slug: cat.slug, imageUrl: first ? await photo(first.image) : "",
      sortOrder: i, active: true, _class: "in.MoProjekt.foodweb.entity.CategoryEntity" });
    for (const item of cat.items) {
      foods.push({ _id: new ObjectId(), name: item.name, description: item.description || {}, categoryId: _id.toHexString(),
        category: cat.name.de, price: item.price, imageUrl: await photo(item.image), _class: "in.MoProjekt.foodweb.entity.FoodEntity" });
    }
  }
  await db.collection("categories").insertMany(categories);
  await db.collection("foods").insertMany(foods);

  // Einstellungen (ein Dokument mit _id "main"); Rechtstexte bleiben leer, bis der Inhaber sie liefert
  const doc = {
    ...settings,
    _id: "main",
    logoUrl: "", faviconUrl: "", heroImageUrl: heroUrl, aboutImageUrl: storeUrl, aboutImages: storeUrl ? [storeUrl] : [],
    imprint: { de: "", en: "", ar: "" }, privacyPolicy: { de: "", en: "", ar: "" }, footerText: {},
    pizzaBuilder: null,
    updatedAt: new Date(),
    _class: "in.MoProjekt.foodweb.entity.SiteSettingsEntity",
  };
  await db.collection("site_settings").replaceOne({ _id: "main" }, doc, { upsert: true });

  console.log(`Fertig: ${categories.length} Kategorien, ${foods.length} Gerichte, Einstellungen.`);
  await client.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
