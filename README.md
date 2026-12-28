# Agent HUD

One screen for a fleet of agents: what each one is doing, what is waiting on you, and a switch that stops them all.

It is plain HTML, CSS and SVG with no build step and no dependencies. Open `index.html`.

It runs on sample data. The keys change what the page shows; they don't control real agents yet. See [Connect your agents](#connect-your-agents).

## How to read it

| On the wire | Means |
| --- | --- |
| Neon, with a light travelling along it | live |
| Amber, broken after the label | needs you |
| Red, broken after the label | failed |
| Grey, with the light frozen in place | paused |
| Dark grey, no light | stopped |

Neon is used for nothing else, and a white key is always one you're being asked to press.

Each light is a heartbeat. When it crosses the label on its wire, the label goes back to "0s ago".

An approval waits 10 seconds before its first step, so pressing Undo in that time means nothing was sent.

**Stop all** takes one press. Starting again is a separate key at the bottom of the screen, so a double tap can't undo a stop.

## Sizes

A phone shows one agent at a time, with tabs. Wider windows show two across from 680 px, three from 1020 px and four from 1280 px.

`index.html#support` opens on one agent, so four narrow windows can hold one each.

## Files

| File | Holds |
| --- | --- |
| `index.html` | the page, its SVG icons and the card templates |
| `hud.css` | the look and every animation |
| `hud.js` | states, keys and the shape of the wires; it never animates anything |
| `fleet.js` | the sample data, with each field explained |
| `fonts/` | Martian Mono, under the SIL Open Font License |

## Connect your agents

1. Fill `FLEET` from your own source before `hud.js` runs. `fleet.js` shows the shape. The page reads it once, when it loads.
2. In `hud.js`, every key goes through `act()`, and Stop all goes through the click handler on `kill`. Call your agents from those two places.

## If you change the motion

- Only the travelling lights use the main thread. Clocks, counters and heartbeats are strips of text moved by `transform`, so the compositor runs them alone.
- Never put a `filter` on something that moves. A moving `drop-shadow` cost about 30 times more to paint in testing, so each light is six layered strokes instead.
- `content-visibility` belongs on the lights layer only. Around whole columns, it stopped Chromium from running the text strips on the compositor.

Needs Chrome 111, Safari 16.4 or Firefox 121, or anything newer.
