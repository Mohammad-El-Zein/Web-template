# 🍕 Pizzeria-Template – Bestell-Website für Pizzerien

<p align="center">
  <img src="https://img.shields.io/badge/React-Vite-61DAFB?style=for-the-badge&logo=react&logoColor=white" alt="React"/>
  <img src="https://img.shields.io/badge/Spring_Boot-3.x-6DB33F?style=for-the-badge&logo=spring-boot&logoColor=white" alt="Spring Boot"/>
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB"/>
  <img src="https://img.shields.io/badge/Stripe-Payments-008CDD?style=for-the-badge&logo=stripe&logoColor=white" alt="Stripe"/>
  <img src="https://img.shields.io/badge/Claude-AI-D97757?style=for-the-badge" alt="Claude"/>
</p>

<p align="center">
  <strong>Fertige Vorlage für Pizzerien und Imbisse: Bestell-Website, Admin-Panel und Backend – in Deutsch, Englisch und Arabisch.</strong>
</p>

Für jede neue Pizzeria wird diese Vorlage kopiert. Danach werden nur Daten, Fotos und Einstellungen ausgetauscht, nicht der Code. Als Beispiel ist **Pizzeria Gusto (Dortmund)** mit der kompletten Speisekarte enthalten.

---

## ✨ Funktionen

### 🖥️ Website (Frontend)
| Funktion | Beschreibung |
|---------|-------------|
| 🏠 Startseite | Startbild mit Restaurantname, beliebte Gerichte als Karussell, Kategorien, Über uns, Öffnungszeiten, Bewertungen |
| 🍕 Pizza-Baukasten | Eigene Pizza mit echten Zutatenfotos zusammenstellen, Preis wird live berechnet |
| 🍽️ Speisekarte | Alle Gerichte nach Kategorien, mit Fotos und Details |
| 🛒 Bestellung | Warenkorb, Lieferung oder Abholung, Zahlung mit Stripe |
| 🤖 KI-Nährwerte | Kalorien- und Nährwertschätzung mit Claude |
| 🌍 3 Sprachen | Deutsch, Englisch und Arabisch (mit Rechts-nach-links-Layout) |
| 📱 Responsive | Für Handy, Tablet und Desktop optimiert |

### 👨‍💼 Admin-Panel
| Funktion | Beschreibung |
|---------|-------------|
| 📊 Dashboard | Umsatz, Bestellungen und beliebteste Gerichte |
| 🍕 Gerichte & Kategorien | Anlegen, bearbeiten, löschen – in 3 Sprachen mit KI-Übersetzung |
| 🌐 Website | Name, Logo, Farben, Texte, Startbild, Öffnungszeiten, Kontakt, Pizza-Baukasten, Impressum |
| 📦 Bestellungen | Filtern, suchen und Status ändern |
| ⭐ Bewertungen | Kundenbewertungen für die Startseite pflegen |

Name und Logo im Admin-Panel kommen automatisch aus den Website-Einstellungen.

### ⚙️ Backend
Spring-Boot-REST-API mit JWT-Login, MongoDB, Stripe und Claude. Bilder werden in MongoDB gespeichert oder optional in Cloudflare R2.

---

## 🛠️ Tech Stack

```
Frontend & Admin:  React (Vite) • React Router • i18next • Swiper
Backend:           Java 17 • Spring Boot • Spring Security + JWT • MongoDB • Stripe • Claude API
Hosting:           Netlify (Frontend + Admin) • Railway (Backend) • MongoDB Atlas
```

---

## 📁 Projektstruktur

```
pizzeria-template/
├── Frontend/                 # Website für Kunden
│   ├── src/
│   └── demo-assets/gusto/    # Beispieldaten: Speisekarte, Einstellungen, Fotos, Import-Skript
├── Admin/                    # Admin-Panel
│   └── src/
└── Backend/                  # Spring-Boot-API
    └── src/main/resources/application.properties
```

---

## 🚀 Lokal starten

Du brauchst Node.js, Java 17 und eine MongoDB (lokal oder Atlas).

**1. Backend**: Lege die Datei `Backend/.env` an (sie wird nicht committet) und starte das Backend:

```properties
MONGO_URI=mongodb://127.0.0.1:27017/pizzeria
JWT_SECRET_KEY=<langer zufälliger Schlüssel>
ANTHROPIC_API_KEY=<Claude-API-Schlüssel>
ADMIN_EMAILS=<deine-admin-email>
BACKEND_URL=http://localhost:8080
FRONTEND_URL=http://localhost:5180
CORS_ALLOWED_ORIGINS=http://localhost:5180,http://localhost:5181
```

```bash
cd Backend
./mvnw spring-boot:run
```

**2. Website und Admin-Panel**: Kopiere jeweils `.env.example` nach `.env.local` und trage dort `VITE_API_URL=http://localhost:8080` ein. Beim Admin-Panel kommt zusätzlich `VITE_WEBSITE_URL=http://localhost:5180` dazu.

```bash
cd Frontend && npm install && npx vite --port 5180
cd Admin    && npm install && npx vite --port 5181
```

**3. Admin-Konto**: Registriere dich auf der Website mit einer E-Mail aus `ADMIN_EMAILS`. Danach kannst du dich damit im Admin-Panel anmelden.

---

## 🍕 Neue Pizzeria einrichten

1. Kopiere dieses Repo als neues Repo, zum Beispiel `pizzeria-<name>`.
2. Kopiere den Ordner `Frontend/demo-assets/gusto/` als Vorlage und passe die Dateien an:
   - `menu.json`: Kategorien und Gerichte in DE/EN/AR
   - `settings.json`: Name, Slogan, Kontakt, Öffnungszeiten, Farben
   - `logo.png`, `hero.jpg` und `storefront.jpg`, dazu die Fotos der Gerichte in `foods/`
3. Spiele die Daten in die Datenbank ein. Das Skript braucht das npm-Paket `mongodb`:
   ```bash
   MONGO_URI=... BACKEND_URL=https://<backend-adresse> node import-gusto.cjs
   ```
   Mit `--replace` werden bestehende Kategorien, Gerichte und Einstellungen ersetzt. Mit `--only-photos` werden nur die Fotos ausgetauscht.
4. Alles Weitere wie Texte, Preise und Öffnungszeiten änderst du danach direkt im Admin-Panel.

---

## ☁️ Deployment

**Railway (Backend)**, Root-Verzeichnis `Backend`. Diese Variablen setzen:

| Variable | Zweck |
|----------|-------|
| `MONGO_URI` | MongoDB-Atlas-Verbindung, inklusive Datenbankname |
| `JWT_SECRET_KEY` | Schlüssel für die Login-Tokens |
| `ANTHROPIC_API_KEY` | Claude für Nährwerte, Chat und Übersetzungen (optional: `AI_MODEL`, `CHAT_MODEL`) |
| `ADMIN_EMAILS` | Kommagetrennte E-Mails mit Admin-Rechten |
| `BACKEND_URL`, `FRONTEND_URL` | Öffentliche Adressen von Backend und Website |
| `CORS_ALLOWED_ORIGINS` | Adressen von Website und Admin-Panel |
| `RESTAURANT_SLUG` | Kurzname des Restaurants |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | Online-Zahlung |
| `NUTRITION_LIMIT_GLOBAL`, `NUTRITION_LIMIT_PER_IP` | Optional: Limits für KI-Anfragen |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` | Optional: Bilder in Cloudflare R2 statt MongoDB |

**Netlify (Website und Admin-Panel)**: Lege zwei Sites an, eine mit Base directory `Frontend`, eine mit `Admin`.

| Site | Einstellungen |
|------|---------------|
| Website | Build `npm run build`, Publish-Ordner `dist`, Variable `VITE_API_URL` |
| Admin-Panel | Build `npm run build`, Publish-Ordner `dist`, Variablen `VITE_API_URL` und `VITE_WEBSITE_URL` |

> ⚠️ Schlüssel und Passwörter gehören nur in `.env`-Dateien oder in die Variablen bei Railway und Netlify, niemals ins Repo.

---

## 📸 Bildnachweise

- Startbild: Unsplash License, siehe `Frontend/demo-assets/gusto/hero-QUELLE.txt`.
- Zutatenfotos: siehe `Frontend/demo-assets/gusto/toppings/QUELLEN.txt`. Einige Fotos stehen unter CC BY-SA. Für sie muss der Urheber auf der fertigen Website genannt werden, zum Beispiel im Impressum.
- Die Fotos der Gerichte im Beispiel gehören zur Speisekarte von Pizzeria Gusto. Für eine neue Pizzeria werden sie durch eigene Fotos des Restaurants ersetzt.

---

## 👨‍💻 Autor

**Mohammad El Zein**, Informatik-Student an der TU Dortmund · [GitHub](https://github.com/Mohammad-El-Zein)

## 📄 Lizenz

Privates Projekt. Nutzung nur nach Absprache.
