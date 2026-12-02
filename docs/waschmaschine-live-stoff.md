# Waschmaschine: Live-Stoff im Formwerk-V2-Schnitt

Lokaler Arbeitsstand auf `feat/waschmaschine-live-stoff` (Basis `bf8b2b1`). Route: `/ausprobieren/waschmaschine-3d/`. Die frühere 3D-Vorschau, die ursprüngliche Ausprobieren-Route, Lektionen, Zugang und Produktion werden nicht geändert. Kein Quiz, kein neuer Analytics-Pfad.

## Was das Bild zeigen soll

Beim Waschen heben die Rippen die Wäsche. Die Wäsche löst sich und fällt in den flachen Wasserspiegel zurück. Beim Schleudern liegt sie an der gelochten Trommelwand. Wasser tritt durch die Löcher in den festen Bottich. Die Pumpe führt es zum Ablauf; die Wäsche bleibt feucht. Fachliche Referenz: [Explain that Stuff: Washing machines](https://www.explainthatstuff.com/washingmachine.html), Abschnitte zu den Paddeln, der Innen-/Außentrommel und der Pumpe. Visuelle Referenz: vorhandenes Formwerk-V2-GLB und die Standbilder `public/waschmaschine-3d-assets/`. Gegenüber der bisherigen schrägen Schnittkamera lässt die etwas frontalere Kamera Innenwand, Rippen und Fallraum besser sehen. Die Außenkamera und das originale GLB bleiben erhalten. Waschen und Schleudern benutzen exakt dieselbe Schnittkamera.

## Modell und Grenzen

- Entscheidung nach einem kurzen tatsächlichen WASM-Probelauf: Gravitation, Kontakt mit Wand und bewegten Rippen, Anheben, freier Fall und Verformung funktionierten mit einem Stoffnetz. Im Modell arbeiten drei unbefestigte Rapier-Cloths (6×5, 5×4, 7×6) mit Gravitation und Kontakten in einem Schritt von 1/120 s. Anzeige aus `particlePositions()`, keine vorgegebene Fallanimation. Kollision mit einfachem geschlossenem Trommelvolumen aus Ring, Stirnflächen und mitbewegten Rippen statt Kontakt mit 640 Löchern. Ein Sicherheitsrand begrenzt etwaige numerische Durchdringungen. Der Wasch-Startzustand wird vor der Anzeige ohne Trommeldrehung mit Gravitation vorbereitet.
- Schleudern ist ein neues, **angehaltenes** Startbild, kein Hochlauf der Waschszene. Rapier simuliert die Stoffe in einem mitdrehenden Bezugssystem mit vereinfachter radialer Beschleunigung. Die sichtbare Drehzahl ist absichtlich reduziert; Hochlauf und Trägheitsübergänge sind nicht modelliert. Die Stoffe sind nicht fixiert. Der Wasserstand beim Waschen ist nicht an den Solver gekoppelt; das Eintauchen eines Stoffpunkts löst einen kleinen lokalen Spritzer/Kreis aus. Beim Schleudern trennt das Modell die Feuchte im Stoff, Wasser im Bottich und abgepumptes Wasser. Es zeigt beispielhaft einen Austritt an einem vorderen Loch; die blaue Bahn und das Pumpensymbol sind schematisch und bleiben ortsfest. Die Mengen sind keine Messwerte. Die Hinweise im Bedienfeld kennzeichnen die Vereinfachungen.
- Ein Klick auf „Drehen“ startet. „Pause“, Außensicht, Pagehide oder Reduced Motion stoppen ohne Nachlauf. „Ein Schritt“ rechnet je 30 feste Schritte und bleibt dann stehen. „Zurücksetzen“ stellt das Startbild des gewählten Modus wieder her. Ohne WebGL gibt es die Standbilder und die beiden Erklärschemata.
- Dimforge `@dimforge/rapier3d-compat` exakt **0.21.0**, Apache-2.0; keine CDN-Imports. Unabhängig berechnetes SHA-512 des npm-Tarballs stimmt mit npm und Lockfile überein: `sha512-tCl1HPGwOhn5aCQbgqWbOH+Nx/5fnr3IPAnzQuR7zIhC/raqi2yxC6LhvZqjdI2El5hQgY5RDAwDrAjAi2FdPA==`.

## Prüfungen und Artefakte

- `corepack pnpm test --maxWorkers=4`: 527 Tests grün. Der Wasch-Lasttest lässt alle drei Stoffe 28 Simulationssekunden laufen und prüft je Stoff Anheben, Verformen, Fall, Geometriegrenzen und Sprünge über feste Schritte; Schleudertest 5 Simulationssekunden. Wasser-Tests prüfen Aufprall, Transfer in den Bottich vor dem Ablauf, Mengenbilanz und Restfeuchte. Der Regressionstest fing Sprünge bei vollen Trommelumdrehungen: Der bei 2π gewickelte Winkel wechselte das Quaternion-Vorzeichen für Rapier; der Solver erhält seither einen kontinuierlichen Winkel. Kein Fallback auf vorgerenderte Stoffbewegung.
- `NEXT_TELEMETRY_DISABLED=1 corepack pnpm build`: statischer Export in `out/`. Reale Chrome-Prüfung bei 1366×900 gegen den Export: Maus, Tab/Enter/Leertaste, Autorepeat, Start/Pause, Schritt/Reset, Pagehide, Moduswechsel, Reduced Motion ab Einstieg und während des Laufs; bei 375 px auch ohne WebGL. Keine Drittserver-/Analytics-Anfragen, fehlende Assets oder Laufzeitausnahmen im QA-Lauf. Software-Rendering auf dem Host ist langsam; keine Aussage über Leistung auf Kyrills Gerät oder über Lernwirkung.
- Sichtprüfung in `qa/waschmaschine-live-stoff/geprueft/`: `02-waschen-start.png`, `waschen-05.png` (Anheben), `waschen-wasserkontakt.png`, `06-schleudern-wasserweg.png`, `04-waschen-pause.png` und `07-schleudern-stillstand.png`. Chronologischer Bewegungsnachweis in `frames/` (105 Chrome-Screencast-Frames, mit Wandzeitstempeln), `bewegung-waschen.png`, `bewegung-schleudern.png` und `bewegungscheck.mp4` (als kurzer Clip mit fester Framerate, nicht Echtzeitleistung).
- `build/Waschmaschine-3D-offline.html`: dieselbe interaktive Ansicht ohne BiB-Anmeldung und mit allen Dateien eingebettet. Per `file://` in Chrome mit abgeschaltetem Netz sowie separat ohne WebGL geprüft. Lizenzen in der HTML-Datei. SHA-256: `9526dde1f9c8454fbbb6e47a8869f3adccd15d155d66e31f431a9bf0dbc5d58a`.

```sh
# In diesem Worktree; zwei Terminals für die HTTP-Prüfung
python3 -m http.server --bind 127.0.0.1 --directory out 41873
WASHER_QA_STILLS=1 WASHER_QA_MOTION=1 node scripts/qa-washer-3d.mjs

node scripts/waschmaschine-3d/standalone.mjs
node scripts/qa-washer-offline.mjs
```

Kein Push, kein Deployment und kein öffentlicher Weblink.
