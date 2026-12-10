# Mikrofon-Halter für Claude

Das Mikrofon in Claude nimmt nur auf, solange du die Maustaste gedrückt hältst.
Dieses kleine Programm hält die Taste für dich fest: **einmal drücken, loslassen,
weitersprechen. Ein Klick beendet die Aufnahme.** Der Text erscheint dann wie
gewohnt im Eingabefeld.

Es funktioniert mit der Claude-Desktop-App und mit claude.ai im Browser.

## Bedienung

| | Windows | Mac |
|---|---|---|
| **Aufnahme starten** | Mit dem **Mausrad** auf das Mikrofon klicken – oder Maus aufs Mikrofon legen und **F9** drücken | Mit der **mittleren Maustaste** auf das Mikrofon klicken – oder Maus aufs Mikrofon legen und **⌃⌥M** (Control+Option+M) drücken |
| **Aufnahme beenden** | Irgendwo **hinklicken**, Mausrad-Klick oder **F9** | Irgendwo **hinklicken**, mittlere Maustaste oder **⌃⌥M** |

Während der Aufnahme siehst du oben am Bildschirm einen **roten Balken**.
Beim Beenden lässt das Programm die Taste genau auf dem Mikrofon los, auch wenn
die Maus inzwischen woanders ist. Danach springt die Maus wieder zurück.

Tipp: Die Maus während der Aufnahme möglichst ruhig lassen.
Sicherheitshalber lässt das Programm nach 10 Minuten automatisch los.

## Einrichtung unter Windows

1. **AutoHotkey v2** installieren (kostenlos): <https://www.autohotkey.com> →
   „Download v2.0“.
2. `MikrofonHalter.ahk` aus diesem Ordner herunterladen und **doppelklicken**.
   Unten rechts in der Taskleiste erscheint ein grünes „H“. Mit Rechtsklick
   darauf gibt es eine Anleitung und „Exit“ zum Beenden.
3. Damit es bei jedem Windows-Start läuft (optional): `Win + R` drücken,
   `shell:startup` eingeben, Enter. In den Ordner, der sich öffnet, eine
   Verknüpfung zu `MikrofonHalter.ahk` legen.

## Einrichtung am Mac

1. **Hammerspoon** installieren (kostenlos): <https://www.hammerspoon.org>.
   Beim ersten Start den Zugriff unter *Systemeinstellungen → Datenschutz &
   Sicherheit → Bedienungshilfen* erlauben.
2. `mikrofon_halter.lua` in den Ordner `~/.hammerspoon/` kopieren.
3. In `~/.hammerspoon/init.lua` diese Zeile eintragen:

   ```lua
   mikrofonHalter = require("mikrofon_halter")
   ```

4. Im Hammerspoon-Menü (Hammer-Symbol oben) auf **„Reload Config“** klicken.

> Am Mac kann die Claude-Desktop-App das teils auch selbst: Unter
> *Einstellungen → Voice shortcut* lässt sich die Feststelltaste (Caps Lock)
> als Diktat-Taste einschalten: einmal drücken startet, nochmal drücken
> beendet. Das gilt für das Schnelleingabe-Fenster. Für das Mikrofon im
> normalen Chat-Fenster hilft dieses Programm.

## Einstellungen

Oben in jeder Datei stehen ein paar Einstellungen, die du ändern kannst:

- **Taste** zum Starten und Stoppen (Windows: `START_STOP_KEY`; Mac: `HOTKEY_MODS` und `HOTKEY_KEY`)
- **Mausrad-Klick** ein/aus (`MIDDLE_CLICK`)
- **Nur in Claude** (`CLAUDE_ONLY`): Steht es auf `false`, funktioniert der
  Mausrad-Klick in jedem Programm, das einen Gedrückt-halten-Knopf hat.
- **Sicherheits-Zeitlimit** in Minuten (`MAX_MINUTES`)

## Claude Code (Terminal)

In Claude Code gibt es das schon eingebaut: Mit `/voice tap` einschalten.
Danach startet ein Druck auf die Leertaste die Aufnahme und ein zweiter Druck
beendet sie.
