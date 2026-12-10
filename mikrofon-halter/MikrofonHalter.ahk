; =============================================================================
;  Mikrofon-Halter für Claude  (Windows, AutoHotkey v2)
;
;  Das Mikrofon in Claude nimmt nur auf, solange die Maustaste gedrückt ist.
;  Dieses Skript hält die Maustaste für dich fest. Du kannst loslassen und
;  einfach weitersprechen.
;
;  START:   Mit dem Mausrad (mittlere Maustaste) auf das Mikrofon klicken
;           – oder Maus auf das Mikrofon legen und F9 drücken.
;  STOPP:   Irgendwo hinklicken, Mausrad-Klick oder F9.
;           Das Skript lässt die Taste dann genau auf dem Mikrofon los,
;           Claude beendet die Aufnahme und fügt den Text ein.
;
;  Während der Aufnahme ist oben am Bildschirm ein roter Balken zu sehen.
; =============================================================================

#Requires AutoHotkey v2.0
#SingleInstance Force
Persistent

; ----------------------------- Einstellungen ---------------------------------
START_STOP_KEY := "F9"   ; Taste zum Starten/Stoppen (Maus vorher aufs Mikrofon)
MIDDLE_CLICK   := true   ; Mausrad-Klick auf das Mikrofon startet die Aufnahme
CLAUDE_ONLY    := true   ; Mausrad-Klick nur in Claude abfangen (App oder Browser-Tab)
MAX_MINUTES    := 10     ; Sicherheit: nach so vielen Minuten automatisch loslassen
; -----------------------------------------------------------------------------

CoordMode "Mouse", "Screen"

locked  := false   ; hält das Skript gerade die Maustaste fest?
micX    := 0       ; wo das Mikrofon ist (Bildschirmkoordinaten)
micY    := 0
overlay := ""

Hotkey START_STOP_KEY, ToggleLock
OnExit ReleaseOnExit

A_IconTip := "Mikrofon-Halter für Claude"
A_TrayMenu.Insert("1&", "Anleitung", ShowHelp)
A_TrayMenu.Insert("2&")
TrayTip "Maus aufs Mikrofon + " START_STOP_KEY " (oder Mausrad-Klick aufs Mikrofon).", "Mikrofon-Halter läuft"

; ---------------------------- Hotkeys ----------------------------------------

; Mausrad-Klick: startet über Claude, stoppt überall.
#HotIf MIDDLE_CLICK && (locked || IsClaudeUnderMouse())
MButton::ToggleLock()
#HotIf

; Linksklick während der Aufnahme: Aufnahme beenden statt normal zu klicken.
#HotIf locked
LButton::StopLock()
#HotIf

; ---------------------------- Funktionen -------------------------------------

ToggleLock(*) {
    if locked
        StopLock()
    else
        StartLock()
}

StartLock() {
    global locked, micX, micY
    if locked
        return
    MouseGetPos &micX, &micY
    Click "Down"                      ; Maustaste auf dem Mikrofon drücken …
    locked := true                    ; … und gedrückt lassen
    ShowOverlay()
    if MAX_MINUTES > 0
        SetTimer StopLock, -MAX_MINUTES * 60000
}

StopLock(*) {
    global locked
    if !locked
        return
    locked := false
    SetTimer StopLock, 0
    MouseGetPos &curX, &curY
    MouseMove micX, micY, 0           ; zurück aufs Mikrofon …
    Click "Up"                        ; … und dort loslassen → Aufnahme endet
    Sleep 30
    MouseMove curX, curY, 0           ; Maus wieder dahin, wo sie war
    HideOverlay()
}

IsClaudeUnderMouse() {
    if !CLAUDE_ONLY
        return true
    try {
        MouseGetPos , , &hwnd
        exe   := WinGetProcessName(hwnd)
        title := WinGetTitle(hwnd)
    } catch {
        return false
    }
    return (exe = "claude.exe") || InStr(title, "Claude")
}

ShowOverlay() {
    global overlay
    if !overlay {
        overlay := Gui("+AlwaysOnTop -Caption +ToolWindow +E0x20")  ; klick-durchlässig
        overlay.BackColor := "C62828"
        overlay.MarginX := 16
        overlay.MarginY := 8
        overlay.SetFont("s11 bold cWhite", "Segoe UI")
        overlay.AddText(, "●  Mikrofon wird gehalten  –  Klick oder " START_STOP_KEY " zum Beenden")
    }
    overlay.Show("NoActivate AutoSize xCenter y12")
    WinSetTransparent 235, overlay
}

HideOverlay() {
    if overlay
        overlay.Hide()
}

ReleaseOnExit(*) {
    StopLock()   ; niemals mit festgehaltener Maustaste beenden
}

ShowHelp(*) {
    text := "START:  Mit dem Mausrad auf das Mikrofon in Claude klicken`n"
          . "            – oder Maus aufs Mikrofon legen und " START_STOP_KEY " drücken.`n`n"
          . "Jetzt loslassen und sprechen. Oben erscheint ein roter Balken.`n`n"
          . "STOPP:  Irgendwo hinklicken, Mausrad-Klick oder " START_STOP_KEY ".`n"
          . "            Der Text erscheint dann wie gewohnt im Eingabefeld.`n`n"
          . "Tipp: Die Maus während der Aufnahme möglichst nicht bewegen.`n"
          . "Nach " MAX_MINUTES " Minuten wird automatisch losgelassen."
    MsgBox text, "Mikrofon-Halter für Claude", "Iconi"
}
