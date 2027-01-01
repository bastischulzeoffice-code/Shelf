# Shelf
Büchersammlung: Regal, Lesestand, Statistik, Erfolge. Oberfläche und Antworten auf Deutsch. Aufbau wie Quitt.

- `public/core.js`: alle Regeln (Prüfen, Fortschritt, Serie, Punkte, Statistik), läuft im Browser und auf dem Server (getestet). Gespeichert wird nur, was `CLEAN` liefert. `done` = Tage, an denen ein Buch ausgelesen wurde, `''` = Datum unbekannt.
- Punkte, Level und Lesezeichen werden immer aus den Büchern und Lesetagen gerechnet, nie gespeichert. `set.seen` merkt sich nur, was schon gefeiert wurde.
- `public/app.js`: Oberfläche ohne Framework (`PAGES`, `SHEETS`, `ACT` für Tippen, `SUBMIT` für Formulare, `CHANGE` für Felder). Fremde Texte immer durch `esc`. Ändern nur über `put`, bei Büchern in `change`, damit gefeiert wird.
- Regalseite (Wunsch des Nutzers): oben Buchrücken, Finger auflegen lässt das Cover groß schweben und Ziehen wechselt das Buch, darunter ein Strich, das ausgewählte Buch, dann die Cover auf Regalbrettern. Kurzes Wischen muss weiter scrollen. Während des Haltens nicht neu zeichnen (`T.on`).
- Zweite Ansicht „Fotos“ (Wunsch des Nutzers, wählbar unter Konto > Darstellung, `set.view`): dichtes Coverraster wie in der Fotos-App, Halten und Ziehen zeigt groß, darunter ein schmales Rückenregal. Standard für alle ohne eigene Wahl ist `VIEW` in `core.js`. Der Nutzer will „Fotos“ zum Standard machen, falls es bei den anderen gut ankommt.
- Optik (Wunsch des Nutzers): verspielt wie eine Bücherei, dunkles Holz (`holz.webp`, `brett.webp`), Messing, kleine Dinge zwischen den Büchern (`DECOR`). Der Grund ist immer dunkel. Karten und Blätter überschreiben die Farben selbst (Regel mit `.card,.tile,.badge,dialog` in `style.css`): neue Flächen dort eintragen, sonst steht heller Text auf hellem Grund.
- Filter auf der Regalseite: Status `S.f` und Genre `S.g` wirken zusammen, in beiden Ansichten.
- Echte Buchrücken: Eine freie Quelle dafür gibt es nicht, nur für Cover. Deshalb fotografiert man den Rücken selbst (`ruecken.js`: vier Ecken, gerade gezogen). `back` = Bild wie bei eigenen Covern, `wide` = Breite in Prozent der Höhe.
- Shelf Wrapped (Wunsch des Nutzers, wie bei Spotify): Zahlen in `core.js` (`wrapped`), Seiten und Bild zum Teilen in `wrapped.js`. Seiten ohne passende Daten entfallen. Zu finden in der Statistik je Jahr, im Dezember und Januar auch unter „Lesen“.
- Unter „Lesen“ öffnet „Weitergelesen“ kein Blatt, sondern ein Eingabefeld in der Zeile (`S.step`, `quick`). Solange es offen ist, zeichnet der Abgleich die Seite nicht neu.
- Zeilen unter „Lesen“ sind genau so hoch wie das Cover (`.info`, 126 px). „Als Nächstes?“ würfelt ein Buch aus „Will ich lesen“ (`tip`, `dice`).
- Detailansicht (Wunsch des Nutzers): `buch.js` klappt ein Buch auf, danach schreibt sich alles mit `data-ink` selbst. Nur beim Aufschlagen, nicht nach `redo`. Ein Tipp aufs Buch überspringt. Schrift liegt lokal (`schrift.woff2`, OFL), nie von Google laden.
- `public/beispiele.json`: 50 Bestseller zum Ausprobieren (Konto > Daten). Kennung `beispiel01` bis `beispiel50`, daran erkennt `dropSamples` sie. `vor` = Tage seit dem Auslesen, `dauer` = Lesetage.
- `src/regal.mjs` (getestet): Abgleich. Das Gerät hält alles in `localStorage`, `out` sind offene Änderungen. Der letzte Schreiber gewinnt je Eintrag. Gelöschtes bleibt mit `gone` stehen.
- `src/suche.mjs` (getestet): Vorschläge ab zwei Buchstaben aus DNB (SRU) und Open Library, ohne Schlüssel. Google Books als Suche geht nicht ohne Schlüssel (Kontingent 0). Open Library ist oft langsam, deshalb `more: true` mit Teilergebnis. `alt` = weitere Ausgaben, falls das Cover fehlt.
- `src/cover.mjs` (getestet): holt jedes Cover einmal und behält es. Google schickt für fehlende Cover graue Platzhalter, erkannt am Hash (`GREY`). Tauchen im Regal graue Bilder auf, ist dort ein neuer Hash nötig. Eigene Fotos (`eig-`) sieht nur der Besitzer.
- `src/konto-core.mjs`, `public/konto.js`, `src/google.mjs`, `src/webpush.mjs`: aus Quitt. Runden, Salz und Cookie-Name nie ändern. Nie über die E-Mail von selbst mit einem Passwort-Konto verbinden.
- `src/melden.mjs` (getestet): Push per Zeitplan alle 15 Minuten (`tick`). Absenderschlüssel in `meta` nie neu erzeugen, sonst sind alle Geräte abgemeldet.
- Durable Object `Daten`: Klasse, Name `main` und EU-Bindung nie ändern, sonst sind alle Daten weg.
- Bei Änderungen an `public/` die Nummer in `sw.js` erhöhen. Ändert sich, welche Daten wohin gehen, muss der Datenschutztext in `scripts/build.mjs` mit.
- Das Repository ist öffentlich: keine Namen, Adressen oder Geheimnisse in den Code.
