-- =============================================================================
--  Mikrofon-Halter für Claude  (macOS, Hammerspoon)
--
--  Das Mikrofon in Claude nimmt nur auf, solange die Maustaste gedrückt ist.
--  Dieses Skript hält die Maustaste für dich fest. Du kannst loslassen und
--  einfach weitersprechen.
--
--  START:   Maus auf das Mikrofon legen und ⌃⌥M drücken (Control+Option+M)
--           – oder mit der mittleren Maustaste auf das Mikrofon klicken.
--  STOPP:   Irgendwo hinklicken, mittlere Maustaste oder ⌃⌥M.
--           Das Skript lässt die Taste dann genau auf dem Mikrofon los,
--           Claude beendet die Aufnahme und fügt den Text ein.
--
--  Einbinden: Datei nach ~/.hammerspoon/ kopieren und in ~/.hammerspoon/init.lua
--             die Zeile   mikrofonHalter = require("mikrofon_halter")   eintragen.
-- =============================================================================

-- ----------------------------- Einstellungen ---------------------------------
local HOTKEY_MODS  = { "ctrl", "alt" }   -- ⌃⌥
local HOTKEY_KEY   = "m"                 -- … + M
local MIDDLE_CLICK = true                -- mittlere Maustaste startet ebenfalls
local CLAUDE_ONLY  = true                -- mittlere Maustaste nur in Claude abfangen
local MAX_MINUTES  = 10                  -- Sicherheit: danach automatisch loslassen
-- -----------------------------------------------------------------------------

local types = hs.eventtap.event.types
local props = hs.eventtap.event.properties
local MARK  = 0x4D4943                   -- markiert unsere eigenen Klicks

local M = {}
local locked      = false
local swallowUp   = false                -- Loslassen des Stopp-Klicks verschlucken
local micPos      = nil
local alertId     = nil
local safetyTimer = nil

local function postMouse(evType, pos)
  local ev = hs.eventtap.event.newMouseEvent(evType, pos)
  ev:setProperty(props.eventSourceUserData, MARK)
  ev:post()
end

local function isClaudeFront()
  if not CLAUDE_ONLY then return true end
  local app = hs.application.frontmostApplication()
  if app and app:name() == "Claude" then return true end
  local win = hs.window.focusedWindow()
  local title = win and win:title() or ""
  return title:find("Claude", 1, true) ~= nil
end

local function stop()
  if not locked then return end
  locked = false
  if safetyTimer then safetyTimer:stop(); safetyTimer = nil end
  local cur = hs.mouse.absolutePosition()
  hs.mouse.absolutePosition(micPos)          -- zurück aufs Mikrofon …
  postMouse(types.leftMouseUp, micPos)       -- … und dort loslassen
  hs.timer.doAfter(0.05, function() hs.mouse.absolutePosition(cur) end)
  if alertId then hs.alert.closeSpecific(alertId); alertId = nil end
end

local function start()
  if locked then return end
  micPos = hs.mouse.absolutePosition()
  postMouse(types.leftMouseDown, micPos)     -- Maustaste drücken und halten
  locked = true
  alertId = hs.alert.show(
    "●  Mikrofon wird gehalten  –  Klick oder ⌃⌥M zum Beenden",
    { fillColor = { red = 0.78, green = 0.16, blue = 0.16, alpha = 0.95 },
      strokeWidth = 0, radius = 8, textSize = 16, atScreenEdge = 1 },
    hs.screen.mainScreen(), true)            -- true = bleibt stehen
  if MAX_MINUTES > 0 then
    safetyTimer = hs.timer.doAfter(MAX_MINUTES * 60, stop)
  end
end

local function toggle()
  if locked then stop() else start() end
end

-- Klicks abfangen: Linksklick während der Aufnahme = Stopp,
-- mittlere Maustaste = Start/Stopp.
M.tap = hs.eventtap.new(
  { types.leftMouseDown, types.leftMouseUp, types.otherMouseDown, types.otherMouseUp },
  function(e)
    if e:getProperty(props.eventSourceUserData) == MARK then return false end
    local t = e:getType()

    if t == types.leftMouseDown and locked then
      swallowUp = true
      hs.timer.doAfter(0, stop)
      return true                            -- diesen Klick nicht weitergeben
    end
    if t == types.leftMouseUp and swallowUp then
      swallowUp = false
      return true
    end

    if MIDDLE_CLICK and e:getProperty(props.mouseEventButtonNumber) == 2 then
      if t == types.otherMouseDown and (locked or isClaudeFront()) then
        hs.timer.doAfter(0, toggle)
        return true
      end
      if t == types.otherMouseUp and (locked or isClaudeFront()) then
        return true
      end
    end

    return false
  end
)
M.tap:start()

M.hotkey = hs.hotkey.bind(HOTKEY_MODS, HOTKEY_KEY, toggle)

M.start, M.stop, M.toggle = start, stop, toggle

hs.alert.show("Mikrofon-Halter läuft – Maus aufs Mikrofon + ⌃⌥M")

return M
