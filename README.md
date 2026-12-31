# Altgrund · The Reservoir

Das Spiel läuft als statische Website mit WebGL 2. Alle Laufzeitdateien liegen im Repository. Mit `python3 -m http.server 8186 --bind 127.0.0.1` lokal starten und [Altgrund öffnen](http://127.0.0.1:8186/). Für Änderungen an den JavaScript-Quellen [den Entwicklungsmodus öffnen](http://127.0.0.1:8186/?source=1).

## Grafik

Über **Esc** oder die Pausentaste auf dem Touchscreen lässt sich die Grafik ändern. **F3** zeigt die aktuelle Ausgabeauflösung, Bildzeiten, Zeichenaufrufe und Dreiecke. Die Messung der GPU-Zeit hängt von der Browserunterstützung ab.

| Profil | Verhalten |
| --- | --- |
| Automatisch | Beginnt mit einem einfachen Szenenbild. Bei anhaltend kurzen Bildzeiten erhöht sich die Qualität in Stufen. Nach einer Überlastung wartet die Automatik mindestens 18 Sekunden vor dem nächsten Aufstieg. |
| Leistung | Reduziert die Auflösung dynamisch, spart Mehrfachabtastung, Umgebungsverdeckung und Bloom und nutzt weniger Regen. Der Link [Schnellstart](http://127.0.0.1:8186/?start=quick) wählt dieses Profil einmalig. |
| Details | Bis zu 3,2 Millionen Bildpunkte, zweifache Kantenglättung und Umgebungsverdeckung in voller Auflösung. |
| Ultra | Bis zu 3840 × 2160 Bildpunkte, 4096er Mondschatten, zusätzliche Spiegelkamera für das Wasser, feinere Umgebungsverdeckung und bis zu 3600 Regentropfen. Bei hohen Auflösungen sinkt die Mehrfachabtastung, um Grafikspeicher zu sparen. |

Die Automatik begrenzt Touchgeräte und schwächere Rechner auf eine mittlere Stufe mit maximal 1,2 Millionen Pixeln. Bei aktivem Datensparmodus, sehr langsamer Verbindung oder höchstens 2 GB gemeldetem Arbeitsspeicher bleibt sie in der sparsamen Stufe. Details und Ultra lassen sich manuell wählen. Auflösung und Effekte wechseln beim Fortsetzen. Die Auswahl der Texturen und Modelle sowie die Zahl der lokalen Lichtquellen bleiben bis zum Neuladen erhalten.

## Aufbau

- `js/main.js` verbindet die Ladeanzeige mit Welt, Grafik und Sitzung. Beim Erstbesuch laden nur das Werk, ein Texturatlas, ein kleines Panorama und eine HDR-Lichtkarte vor dem ersten Bild. Ein Spielstand im Tal lädt seine unmittelbare Umgebung mit.
- `js/mobileAssets.js`, `js/startTextures.js` und `js/streamQueue.js` steuern das Nachladen. Getrennte Warteschlangen für Bilder und Modelle verhindern, dass ein glTF-Parser seine eigenen Bilder blockiert. Die kompakte Geometrie der Gebäude funktioniert auch mit Originaltexturen. Ohne DecompressionStream wird das zusammenhängende Originalmodell verwendet.
- `js/skyline.js` zeichnet bis zum Austausch pro Straßenabschnitt eine vereinfachte Fernansicht. Im sparsamen Modus bleiben entfernte Abschnitte vereinfacht, bis die Spielfigur näher kommt oder hineinzoomt.
- `js/graphics.js`, `js/governor.js` und `js/quality.js` regeln Renderziele, Schatten und Qualitätsstufen. `js/lakeMirror.js` zeichnet für Ultra die gespiegelte Umgebung höchstens 30-mal pro Spielsekunde und gibt den Bildspeicher beim Verlassen der Stufe frei.
- `js/gameLoop.js` parkt die Spielschleife bei Dialogen und versteckten Tabs. `js/session.js` koordiniert Bewegung, Interaktion, Welt und Fotoaufnahme. Karte und Protokoll sind in `js/mapController.js` und `js/journalView.js` getrennt.
- Die vorhandenen Speicherformate für Position, Handlung, Fotos und Einstellungen bleiben erhalten.

## Bauen und prüfen

Mit Node.js 22 oder neuer im Projektverzeichnis ausführen.

```sh
npm ci
npm run build
npm test
npx playwright-core install chromium
npm run test:browser
```

Der Build erzeugt aus der vorhandenen HDR-Datei eine kleine Startlichtkarte, bündelt die Anwendung und aktualisiert die Modulnamen in `index.html`. Die Website benötigt keine npm-Installation. Für eine Veröffentlichung die aktualisierte HTML-Datei, die Bundles und die Assets zusammen ausliefern.

Der Browsertest öffnet für jeden Lauf einen leeren Chromium-Kontext und einen lokalen Testserver. Er prüft Desktop, Touch mit Drehung, Karte, Journal, Grafikwechsel und einen Spielstand im Tal mit Ultra. Für Bildschirmaufnahmen `SHOTS` auf ein lokales Verzeichnis setzen. Die Zeitmarken `altgrund:assets-ready` und `altgrund:first-frame` trennen das Laden vom ersten Renderaufruf. Der zweite Wert misst die Übergabe an WebGL. Die tatsächliche Anzeige auf dem Bildschirm kann später erfolgen.

## Messwerte

Beim lokalen Test mit Chromium und dem gebündelten Einstieg betrug die Summe der Antwortgrößen vor dem ersten Bild rund **1,15 MB** für sieben Ressourcen. Ausgangspunkt war Revision `45c6498` mit rund **39,24 MB** im Desktopprofil und **1,24 bis 1,33 MB** bei emuliertem Touch. Die Messung nutzt Resource Timing ohne das HTML-Dokument, ohne HTTP-Kompression und ohne die späteren Downloads. Das Budget im Browsertest beträgt 1,2 MB.

In einem Vergleich am Werk nach dem Nachladen mit 390 × 844 CSS-Pixeln, dreifacher Pixeldichte und gemeldeten 2 GB Arbeitsspeicher sank die Zahl der Zeichenaufrufe von 83 auf 52 und die der Dreiecke von etwa 288.000 auf 231.000. Beide Läufe erreichten rund 60 Bilder pro Sekunde. Die Emulation verändert Browsermerkmale und Fenstergröße. GPU, Arbeitsspeicher und Temperaturverhalten entsprechen weiterhin dem Testrechner.
