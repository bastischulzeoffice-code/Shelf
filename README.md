# Shelf
Bücherregal mit Lesestand, Statistik und Erfolgen. Web-App für den iPhone-Homescreen, Cloudflare-Worker mit eigener Datenbank.

## Online stellen
1. Cloudflare-Dashboard > Workers & Pages > Create > Import a repository, `Shelf` wählen. Fehlt es in der Liste, dort über den Link zu GitHub den Zugriff auf das Repository erlauben.
2. Projektname `shelf`, Branch `main`, Build command leer lassen, Deploy command `npx wrangler deploy`.
3. Als Build-Variablen setzen: `IMPRESSUM_NAME`, `IMPRESSUM_ADRESSE` (Zeilen mit `|` trennen), `IMPRESSUM_EMAIL`.

Danach stellt jeder Push auf `main` die App neu online. Auf dem iPhone in Safari öffnen, Teilen > Zum Home-Bildschirm. Erst von dort aus gehen Benachrichtigungen: Kreis oben rechts > Benachrichtigungen > Einschalten.

## Mit Google anmelden
Aus, solange `GOOGLE_ID` in `wrangler.jsonc` leer ist. Einschalten:
1. https://console.cloud.google.com öffnen, neues Projekt `Shelf` anlegen.
2. „Google Auth Platform“ einrichten: App-Name `Shelf`, Zielgruppe „Extern“, eigene E-Mail als Kontakt. Unter „Zielgruppe“ auf „App veröffentlichen“ tippen, sonst können sich nur eingetragene Tester anmelden.
3. „Clients“ > „Client erstellen“ > „Webanwendung“. Bei „Autorisierte Weiterleitungs-URIs“ die Adresse der App ohne `/` am Ende eintragen, z. B. `https://shelf.example.workers.dev`.
4. Die Client-ID (endet auf `.apps.googleusercontent.com`) in `wrangler.jsonc` bei `GOOGLE_ID` eintragen. Sie ist öffentlich. Den Clientschlüssel braucht Shelf nicht, nirgends eintragen.

## Entwickeln
`npm install`, `npm test`, `npm start` (http://localhost:8787, lokale Datenbank).
