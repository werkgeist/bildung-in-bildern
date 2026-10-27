# Waschmaschine – Implementierung und Prüfnachweis

Route: `/ausprobieren/waschmaschine/` · statischer Export: `out/ausprobieren/waschmaschine/index.html`.
Branch: `feat/mitmach-waschmaschine`. Kein Commit, Push oder Deployment.

## Umsetzung

- Reines TypeScript-Modell, React-Bedienung und eigenständig gezeichnetes SVG. Keine übernommenen Colorfigures-Codezeilen; deshalb keine neue Drittanbieter-Code-Lizenz erforderlich.
- Ein Maschinenzustand für beide Perspektiven und drei frei wählbare Erklärabschnitte. Abschnittswahl setzt nichts zurück und startet nichts. Der Ablauf wartet nach dem Abpumpen des Spülwassers ausdrücklich auf „Schleudern starten“.
- „Beispiel laden“ und „Waschen erneut vorbereiten“ ersetzen den Zustand ausdrücklich, ohne Autostart. Reset erhält Perspektive, Erklärabschnitt und Bewegungseinstellung.
- Wäschekorb, identifizierbares gelbes T-Shirt/rote Socke, Waschmittelflasche und gefülltes Fach; statische Transportpfeile nach Einlegen/Zugeben. Innen: fester wasserdichter Behälter, gelochte Trommel, Mitnehmer, niedriger Wasserstand, Zulauf, Pumpe und Ablauf.
- Wassermengen sind relative Modellgrößen, keine Liter. Bilanz: zugeführt = abgepumpt + freies Wasser + Wasser in der Wäsche. Schleudern überträgt erst Wasser in den Behälter; ein eigener Pumpenschritt führt es ab. Restfeuchte bleibt.
- Zeit/Bewegung stark vereinfacht, ein Spülgang, keine Temperatur-/Drehzahlbehauptungen. Beim Schleudern bewusst ruhige Erklärbewegung statt realer Drehgeschwindigkeit. Abpumpen nach dem Schleuderschritt separat, um den Weg zu zeigen.
- Keine neue Telemetrie, Quizkopplung, Backendänderung oder Dependency. AuthGate, bestehende Nameingabe und Edge-Middleware unverändert.

## Test-first-Nachweis

Jeweils Tests angelegt/erweitert, RED tatsächlich ausgeführt, erst danach implementiert:

| Slice | Beobachtetes RED | GREEN |
|---|---|---|
| Vorbereitung und Türsperre | Modellimport fehlte | 1 Test bestanden |
| Waschen/Spülen mit Wasserbilanz | Zulauf blieb 0 | 2 Modelltests bestanden |
| Schleudern/Restfeuchte | Zustand blieb `ready-spin` statt `spin` | 3 Modelltests bestanden |
| Navigation, Presets, Einzelschritte | Abschnitt unverändert; Preset fehlte; Reduced Motion blieb `running` | 7 Modelltests bestanden |
| Echte Seitenroute, SVG und Controls | Seitenimport fehlte | 1 Seitentest bestanden |
| Uhr, Hidden-Tab/Pagehide und Reduced Motion | Wasser blieb 0; Reduced-Motion-Toggle nicht gesperrt | 4 Seitentests bestanden |
| Home-Einstieg | Link „Waschmaschine ausprobieren“ fehlte | Einstieg vorhanden |
| Manueller Start ohne laufende Uhr | `running` statt `paused` | 8 Modelltests + 5 Seitentests bestanden |

Zusätzlich: ungültige/endlose/negative dt, Zeitsprung-Pause, Bildratenvergleich, Reset, View-/Section-State-Erhalt, statische Zulauf-/Ablauf-/Schleuderspuren nach Einzelschritten, feuchte Endwäsche, Button-Fokus und Autorepeat-Unterdrückung. Ein Test-Mock-Leak von `matchMedia` wurde durch explizite Initialisierung vor jedem Seitentest beseitigt.

Final tatsächlich ausgeführt:

- `corepack pnpm test` → **34 Dateien, 508 Tests bestanden**.
- `corepack pnpm build` → **erfolgreich**, Next 16.2.1, TypeScript erfolgreich, Waschmaschinenroute statisch exportiert.
- `corepack pnpm exec eslint src/app/page.tsx src/app/ausprobieren/waschmaschine/page.tsx src/components/experiments/WashingMachineExperiment.tsx src/components/experiments/WashingMachineScene.tsx src/lib/experiments/washing-machine-model.ts src/__tests__/washing-machine-model.test.ts src/__tests__/WashingMachineExperiment.test.tsx` → Exit 0.
- `git diff --check` → Exit 0.
- Bestehender Hinweis von Vitest/Vite zu `vite-tsconfig-paths` bleibt unverändert; kein Testfehler.

## Browser-/Preview-Übergabe

Lokaler statischer HTTP-Abruf und Hydration mit bestehender Nameingabe erfolgreich. Echte Button-Klicks setzten Beladung, Fach, Ansicht, Programmstart und Pause/Türsperre. **Keine visuelle oder Live-Zeit-Abnahme behauptet:** Browser-Harness-Screenshots liefen in `Page.captureScreenshot` in einen Timeout; dessen Browser lieferte auch keine laufenden Animationsframes. Animationsfortschritt wurde in den Lifecycle-Tests mit kontrollierter Uhr nachgewiesen. Parent übernimmt unabhängige Playwright-Sichtprüfung und geschützte Preview-Veröffentlichung. Lokalen Testserver wieder beendet.

Empfohlener Browserpfad: `?dryrun=true`, bestehende Nameingabe ausfüllen, Vorbereitung bedienen, „Innen sehen“, Waschen starten. Alternativ Abschnitt 2 → Beispiel laden → starten. Nach Waschen/Spülen bei `ready-spin` stoppen; Abschnitt 3 auswählen und explizit Schleudern starten. Reduced Motion bzw. „Nur Einzelschritte“ separat testen.

### Automationshooks

- `data-testid="washer-app"`: `data-section` = 0/1/2; `data-state` = ready/running/paused.
- `data-testid="washer-scene"`: `data-stage`, `data-view`, `data-locked`, `data-water`, `data-retained`, `data-supplied`, `data-drained`.
- Phasen: `preparation`, `fill`, `wash`, `drain-wash`, `fill-rinse`, `rinse`, `drain-rinse`, `ready-spin`, `spin`, `drain-spin`, `finished`.
- Szenenteile: `laundry-basket` (`data-filled`), `detergent-bottle`, `detergent-tray` (`data-filled`), `outer-tub`, `inner-drum`, `drain-pump`, `tub-water`, `open-door`, `tumbling-laundry`, `pinned-laundry`, `damp-laundry`.
- Transport: `load-route`, `detergent-route`, `inlet-route`, `drain-route`, `extraction-route`. Wasserwege nur in Innenansicht und nach tatsächlichem Transport vorhanden. Pause/Ansichtswechsel erhalten die letzte Transportspur, Einstellungen/Reset/Presets löschen sie.
- Alle Bedienungen über native Buttons mit sichtbaren deutschen Namen; Navigation `1 Vorbereiten`, `2 Waschen & Spülen`, `3 Schleudern`.

## Unabhängige Browser-Abnahme durch Parent

- Echter Chrome gegen den statischen Export, Desktop 1366×900: tatsächliche Animationsframes nach Start bestätigt, Pause hält Modell stabil. Vollständiger Pfad `fill → wash → drain-wash → fill-rinse → rinse → drain-rinse → ready-spin`, anschließend expliziter Start und `spin → drain-spin → finished` über echte UI-Schritte ausgeführt.
- Bilanz am Ende: zugeführt ≈ 0.66, abgepumpt ≈ 0.60, Restwasser in Wäsche 0.06; Abweichung nur numerisches Rundungsrauschen. Endwäsche sichtbar feucht, Tür öffnet erst am Ende; Erklärungspause während Programm entriegelt nicht.
- Browser-Reduced-Motion emuliert: kein Zeitfortschritt ohne Schritt; tatsächlicher Enter-Tastendruck aktiviert „Ein Schritt“, Fokus bleibt erhalten, statischer Zulaufpfad sichtbar. 375px-Fallback ohne horizontalen Überlauf geprüft (Zielgerät bleibt Desktop).
- Visuell gefundene Beschriftungs-/Flaschenüberschneidung und Zulauf über Maschinendisplay behoben. Desktop kompakter, Pause/Ein Schritt nun unmittelbar über dem Bild und im sichtbaren Bereich (y≈255 bei 900px Höhe).
- Veralteter Vorbereitungshinweis nach Beladung durch einen tatsächlich fehlgeschlagenen Regressionstest nachgewiesen; zustandsabhängiger Hinweis implementiert, Test danach grün.
- Nach Parent-Korrekturen erneut: **509 Tests / 34 Dateien bestanden**, statischer Build erfolgreich, ESLint für geänderte TS/TSX und `git diff --check` Exit 0. Live-Zugang und unabhängiges Codereview noch gesondert vor Veröffentlichung prüfen.
- Detaildaten lokaler Browserrunde außerhalb des Repos: `~/.hermes/cache/scratch/washer-browser-local.json`.

## Fachliche Grundlage

- https://www.explainthatstuff.com/washingmachine.html – gelochte innere Trommel, feste äußere Wanne, Mitnehmer und Wäschebewegung, Pumpen, Programmabschnitte. Volltext vor Umsetzung geprüft; keine regionalen zwei Warm-/Kaltwasserventile als universell übernommen.
- Bosch WAP28481AU/WAP28482AU, https://media3.bosch-home.com/Documents/9001408066_B.pdf – Türsperre bei drehender Trommel/hohem Wasserstand, niedriger Wasserstand teilweise unter Fenster, Restfeuchte nach Schleudern. Vollständige PDF-Textprüfung durch Parent bestätigt (584–588, 827–829).
