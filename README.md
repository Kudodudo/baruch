# Baruch

Baruch hört beim Predigen oder Vortragen mit, schlägt passende Bibelverse und eigene Folien vor und zeigt sie mit einem Klick auf dem zweiten Bildschirm. Die Spracherkennung (Whisper) läuft auf dem eigenen Rechner, es wird nichts in eine Cloud geschickt. Die Oberfläche und die Erkennung sind auf Deutsch.

![Baruch: oben die nächste Folie, unten das Bild beim Publikum, rechts die Versvorschläge](docs/screenshot.jpg)

## Herunterladen
Die fertigen Pakete stehen unter [Releases](../../releases/latest).

- **Mac** (`Baruch.zip`): Apple-Chip, macOS 15 oder neuer. Anleitung in `LIESMICH.txt` im Paket.
- **Windows** (`Baruch-Windows.zip`): auspacken, `Baruch starten.bat` doppelklicken. Beim ersten Start wird das Fehlende geladen. **Unter Windows noch nicht getestet**; bei Problemen hilft der beiliegende Prompt für Claude.

## Bibeltext
Mitgeliefert ist die Luther 1912 (gemeinfrei, von [eBible.org](https://ebible.org)). Wer die Elberfelder nutzen darf, legt `deuelbbk_vpl.zip` von eBible.org in den Ordner `app/bibel/`; sie erscheint dann in der Auswahl. Die Lizenzbedingungen des Herausgebers gelten.

## Selbst bauen
- Mac: `brew install whisper-cpp`, dann `bash mac/bauen.sh`
- Windows-Paket (am Mac): `sh windows/bauen.sh`

## Nutzung
Noch ohne offene Lizenz: Benutzen der Pakete ist willkommen, alle Rechte am Code und Design bleiben vorbehalten. Fremde Bestandteile: siehe [LIZENZEN.md](LIZENZEN.md).
