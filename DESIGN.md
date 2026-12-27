---
name: Guess the Song
description: One quiet dark column where the only light is the sound you have earned and your next move.
colors:
  bg: "#161819"
  bg-panel: "#1e2021"
  bg-muted: "#27282a"
  bg-emphasized: "#303436"
  border: "#303436"
  border-emphasized: "#424548"
  fg: "#ececec"
  fg-soft: "#c9cdcf"
  fg-muted: "#939b9f"
  fg-subtle: "#696e72"
  inverted: "#ececec"
  inverted-fg: "#161819"
  green: "#55b725"
  green-hover: "#63d42b"
  green-fg: "#a1e580"
  green-muted: "#275511"
  green-subtle: "#142a09"
  red: "#c62121"
  red-fg: "#e97c7c"
  yellow: "#dac316"
  blue: "#5ea2d4"
  wave-off: "#424548"
  wave-on: "#ececec"
typography:
  display:
    fontFamily: "Clash Display, DM Sans, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 7.4vw, 4.5rem)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Clash Display, DM Sans, system-ui, sans-serif"
    fontSize: "clamp(2rem, 6vw, 2.75rem)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Clash Display, DM Sans, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 4vw, 1.875rem)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  control:
    fontFamily: "Clash Display, DM Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    letterSpacing: "0.01em"
  entry:
    fontFamily: "Clash Display, DM Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 500
    letterSpacing: "0.05em"
  body:
    fontFamily: "DM Sans, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Sans, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
  meta:
    fontFamily: "DM Sans, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
rounded:
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  full: "9999px"
spacing:
  hair: "4px"
  row-gap: "8px"
  sm: "12px"
  inset: "14px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "28px"
components:
  button-go:
    backgroundColor: "{colors.green}"
    textColor: "#ffffff"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "45px"
  button-go-hover:
    backgroundColor: "{colors.green-hover}"
  button-light:
    backgroundColor: "{colors.inverted}"
    textColor: "{colors.inverted-fg}"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "45px"
  button-light-hover:
    backgroundColor: "#ffffff"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.fg}"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "45px"
  button-ghost-hover:
    backgroundColor: "{colors.bg-muted}"
  button-danger:
    backgroundColor: "{colors.red}"
    textColor: "#ffffff"
    typography: "{typography.control}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "45px"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.fg-soft}"
    rounded: "{rounded.full}"
    size: "48px"
  icon-button-hover:
    backgroundColor: "{colors.bg-muted}"
    textColor: "{colors.fg}"
  tab-rail:
    backgroundColor: "{colors.bg-panel}"
    rounded: "{rounded.lg}"
    padding: "4px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.sm}"
    padding: "0 6px"
    height: "37px"
  tab-selected:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.fg-soft}"
  text-input:
    backgroundColor: "{colors.bg-muted}"
    textColor: "{colors.fg}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "45px"
  guess-input:
    backgroundColor: "{colors.bg-muted}"
    textColor: "{colors.fg}"
    typography: "{typography.entry}"
    rounded: "{rounded.sm}"
    padding: "0 14px 0 44px"
    height: "45px"
  guess-row:
    backgroundColor: "transparent"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "45px"
  guess-row-judged:
    backgroundColor: "{colors.bg-emphasized}"
  guess-row-right:
    backgroundColor: "{colors.green-subtle}"
  listening-bar:
    backgroundColor: "{colors.bg-muted}"
    rounded: "{rounded.sm}"
    height: "52px"
  play-key:
    backgroundColor: "{colors.green}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    size: "64px"
  play-key-hover:
    backgroundColor: "{colors.green-hover}"
  play-key-disabled:
    backgroundColor: "{colors.bg-emphasized}"
    textColor: "{colors.fg-subtle}"
  suggestion-panel:
    backgroundColor: "{colors.bg-panel}"
    rounded: "{rounded.lg}"
    padding: "4px"
  suggestion-active:
    backgroundColor: "{colors.bg-emphasized}"
    rounded: "{rounded.sm}"
    padding: "8px 10px"
  answer-card:
    backgroundColor: "{colors.bg-panel}"
    rounded: "{rounded.lg}"
    padding: "10px"
  recap-row:
    backgroundColor: "{colors.bg-panel}"
    rounded: "{rounded.sm}"
    padding: "6px 14px 6px 6px"
  result-tile:
    backgroundColor: "{colors.bg-emphasized}"
    rounded: "{rounded.sm}"
    size: "24px"
  dialog:
    backgroundColor: "{colors.bg-panel}"
    textColor: "{colors.fg}"
    rounded: "{rounded.xl}"
    padding: "28px 24px 22px"
  toast:
    backgroundColor: "{colors.inverted}"
    textColor: "{colors.inverted-fg}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
---

# Design System: Guess the Song

## Overview

**Creative North Star: "The Dark Listening Room"**

The game lives in one narrow centered column (704px max) on a near-black ground (bg). Surfaces are a short run of flat, faintly cool dark greys in the Chakra dark-palette manner: panel, muted, emphasized. Each step is a few points lighter than the last. Light is reserved. Off-white marks the sound you have unlocked and the neutral next move. Green marks what you can play and what you got right. Red, yellow and blue appear only when a guess is judged. There is no texture, gradient, illustration or ornament. On the game screen the only image is the waveform drawn from the real preview audio, and its bars light up as you earn them.

Density is compact and even. Guess rows, inputs and buttons all share one 45px height, which keeps the whole game screen above the fold. Header icon buttons are 48px circles and the play key is a 64px green circle. Corners are tight (4px on almost everything), and panels carry a 1px hairline. Type pairs Clash Display (500/600) for the wordmark, titles, button labels and song names with DM Sans for copy, labels, options and lists. Copy is short informal Italian, and controls name their action ("Salta", "Gioca · 10 brani", "Prossimo brano").

Motion runs on two curves. A long-tailed `ease-smooth` handles entrances, glides and reveals, and a plain `ease-out` handles presses, fades and wave lighting. Durations come from a fixed 150 / 200 / 300 / 400ms ladder. Reduced-motion preferences collapse all of it.

**Key Characteristics:**
- Near-black ground with tight grey tonal steps, plus 1px hairlines on panels and empty rows.
- Light is a reward: off-white means unlocked audio or the neutral action, and green means play or correct.
- A four-colour verdict code (red, yellow, blue, green) used only for judged guesses and their summaries.
- Clash Display for identity, actions and song names; DM Sans for everything you read around them.
- One 45px control height, 4px corners, circles only for icon buttons and the play key.

## Colors

A near-monochrome dark grey scale broken only by off-white light, one green, and a four-colour verdict code.

### Primary
- **Signal Green** (green): The only accent outside verdicts. Fills the play key, the start and replay buttons, the full-preview progress line, the load bar, the correct verdict mark and the text selection. Hover lifts it to **Green Hover** (green-hover), which is also the colour of waveform bars already heard during playback, the focus outline and the text caret. **Green Text** (green-fg) is the readable green for earned points on the reveal card. **Green Muted** (green-muted) and **Green Subtle** (green-subtle) are the outline and fill of a correctly guessed row.

### Secondary
- **Unlocked Off-White** (wave-on / inverted / fg): The colour of sound you have earned. Waveform bars inside the unlocked window take wave-on. The same off-white fills the neutral light key (Salta, Prossimo brano, Condividi, Continua), the help legend's key chip and the toast, all with **Inverted Ink** (inverted-fg) text. It is also the primary text colour.

### Tertiary (verdict code)
- **Verdict Red** (red): Wrong artist and wrong title, lost or skipped songs, the invalid-year border, and the destructive "Esci" button. **Red Text** (red-fg) is its readable form for inline errors and notes.
- **Verdict Yellow** (yellow): Right artist, wrong song. On results tiles it also marks a song won slowly.
- **Verdict Blue** (blue): Right title, other artist (half points).
- **Verdict Green** reuses green: guessed.

### Neutral
- **Ground** (bg): The page, the browser theme colour and the scrollbar track. Also the "lifted" colour of a selected tab inside its panel-coloured rail, the 4px cuts that split the listening bar into segments, and the inner legend card in the help dialog.
- **Panel** (bg-panel): Containers that hold content: tab rails, the suggestions list, the answer card, recap rows, dialogs.
- **Muted** (bg-muted): Fields and tracks: text inputs, the guess search, the listening bar, the load and full-preview tracks, image placeholders, and hover fill for icon and ghost buttons.
- **Emphasized** (bg-emphasized): Judged guess rows, the highlighted suggestion, unplayed result tiles, help-bar segments and the disabled play key.
- **Border** (border): The 1px hairline for empty guess rows, panels, dialogs, and the hover border on inputs.
- **Border Emphasized** (border-emphasized): The next row to fill, icon and ghost button outlines, focused inputs, link underlines, the scrollbar thumb, and the help card divider. It shares its value with **Wave Off** (wave-off), the colour of locked waveform bars.
- **Soft Text** (fg-soft): Icon button glyphs and the selected tab label.
- **Muted Text** (fg-muted): Secondary text: notes, ledes, field legends, artist lines, status and meta lines, inactive tab labels, the search icon.
- **Subtle Text** (fg-subtle): Placeholders, the status dot, struck-through overridden chips and the disabled play glyph. Never for text you need to read to play.

### Named Rules
**The Earned Light Rule.** Off-white and green are what the player has earned or can act on now. Locked audio stays wave-off and empty rows stay outlined. Never light something the player has not unlocked.

**The Verdict-Only Rule.** Red, yellow and blue mean judgement and nothing else: guess rows, result tiles, recap stripes and the help legend, plus red for the one destructive action, the invalid field and error text. They are never decoration, category colours or section accents.

**The Inverted Key Rule.** The neutral next move is an off-white (inverted) fill with ground-coloured (inverted-fg) text. It is never green; green is for starting and replaying a round.

## Typography

**Display Font:** Clash Display, weights 500 and 600 (with DM Sans, system-ui fallback)
**Body Font:** DM Sans, weights 400–600 (with system-ui, -apple-system, Segoe UI fallback)

**Character:** Clash Display is a sharp, condensed-leaning grotesque. At 600 with negative tracking it gives the wordmark and titles their voice, and at 500 it makes every action and every song name feel like part of the game. DM Sans is a quiet, low-contrast sans for copy, labels and lists.

### Hierarchy
- **Display** (Clash 600, clamp(2.5rem, 7.4vw, 4.5rem), 1, -0.025em): The wordmark only. On the game screen it shrinks to clamp(2rem, 5vw, 2.75rem). Under 620px it is clamp(1.9rem, 9vw, 2.6rem), or 1.75rem in game.
- **Headline** (Clash 600, clamp(2rem, 6vw, 2.75rem), 1.05, -0.015em, balanced wrap): The results rank line.
- **Title** (Clash 600, clamp(1.5rem, 4vw, 1.875rem), 1.15, -0.01em): The setup title. The same voice sets the loading title (1.5rem), the revealed song title (1.375rem), the final score figure (1.5rem) and dialog titles (500, 1.875rem).
- **Control** (Clash 500, 1rem, 0.01em): Button labels (1.125rem on the start button), the help legend key chip (0.8125rem). Song names in judged rows (1.0625rem) and the centered "Saltato" (1.125rem) use the same weight, as does the seconds marker label (1.125rem, line-height 1; 1rem on mobile).
- **Entry** (Clash 500, 1.125rem, 0.05em): Text typed into the guess search (1rem and 0.03em on mobile).
- **Body** (DM Sans 400, 1rem, 1.5): Running copy and the year input. Ledes are centered, fg-muted, 0.95rem, capped at 54ch.
- **Label** (DM Sans 500, 0.875rem): Field legends in fg-muted, tab and segment labels (0.85rem and 0.95rem), suggestion titles.
- **Meta** (DM Sans 400, 0.8125–0.875rem, fg-muted): Notes, status line, bar meta, artist lines, suggestion sub-lines, recap sub-lines. Row verdict tags are 0.75rem at 600 in the verdict colour.

### Named Rules
**The Two Voices Rule.** Clash Display (500 or 600, never lighter) is used for the wordmark, titles, button labels, song names as entered, guessed and revealed, the seconds marker, and score figures. DM Sans is used for everything you read around them: copy, legends, tab options, suggestion lists, notes and meta.

**The Tabular Score Rule.** Every number that changes during play (song count, score, worth, earned points, round-length options, final score, recap points) uses `font-variant-numeric: tabular-nums` and is emphasized at 600 in fg (green-fg for earned points) inside a fg-muted sentence.

## Layout

The app is one centered column, `max-width: 704px`, with a 16px side gutter (14px under 620px), at least 16px of top padding and 28px of bottom padding, both extended by safe-area insets. The header centers the wordmark with a 48px circular icon button pinned on each side: exit on the left (game screen only) and help on the right. It reserves `48px + 12px` of side padding so the wordmark never collides with them, and sits 20px above the content (14px on the game screen).

The game screen stacks top to bottom: a centered status line ("Brano n/N · points") in fg-muted with a 3px dot separator; six 45px guess rows with 8px gaps; a 40px marker row above the 52px listening bar; a 2px full-preview track and a right-aligned worth line; the 64px play key, centered with 8px above and 24px below; then the search input and Salta on a `1fr 112px` grid with an 8px gap. The reveal replaces that grid with the answer card and a full-width next button.

The setup screen is a centered title and lede, then two full-width tab rails (7 columns, 4 under 620px) 24px apart. Next comes a `1fr 1.4fr` row with the exact-year field and the 4-column round-length segment (16px gap, stacked under 620px), and finally a full-width start button 28px below.

The spacing rhythm is 4 / 8 / 12 / 14 / 16 / 20 / 24 / 28px. 4px is used inside rails and lists, 8px between rows and buttons, 12–14px for row internals and horizontal insets, and 20–28px between groups.

Breakpoints are tokens, not one-off overrides. Under 620px wide, icon buttons drop to 40px, rows to 42px, the row gap to 6px, the bar to 46px, and the Salta column to 92px. Under 740px tall, rows drop to 40px and the row gap to 6px, so the game stays above the fold on short screens.

## Elevation & Depth

Surfaces are flat. Depth comes from tone (bg, then panel, then muted, then emphasized) plus a 1px border hairline on anything that contains content. Shadows are dark and diffuse, and only appear on things that actually float (suggestions, dialogs, the toast) or on the selected tab sitting on its rail. The play key has no resting glow. While audio plays, a green ring pulses outward from it.

### Shadow Vocabulary
- **Tab lift** (`box-shadow: 0 1px 1px rgba(0, 0, 0, 0.64)`): A selected tab or segment, raised to the ground colour inside its panel-coloured rail.
- **Floating list** (`box-shadow: 0 16px 32px -12px rgba(0, 0, 0, 0.8)`): The suggestions panel.
- **Toast** (`box-shadow: 0 12px 28px -10px rgba(0, 0, 0, 0.8)`): The off-white toast.
- **Modal** (`box-shadow: 0 24px 64px -16px rgba(0, 0, 0, 0.85)`): Dialog sheets, over a `rgba(10, 11, 12, 0.7)` backdrop.
- **Play ring** (`box-shadow: 0 0 0 0 → 0 0 0 16px`, green at 0.45 → 0 alpha, 1.4s ease-out, infinite): The play key while audio is playing, and only then.

### Named Rules
**The Hairline Panel Rule.** Content containers (answer card, recap rows, suggestions, dialogs) sit on bg-panel with a 1px border hairline. Empty guess rows are hairline only. Once a row is judged, its line goes away and it fills bg-emphasized; a correct row becomes green-subtle with a green-muted line. Fields start with a transparent border that appears on hover (border) and on focus (border-emphasized).

**The Float-Only Shadow Rule.** A shadow means the element floats above the column or is the selected tab. Rows, cards and buttons resting in the column never cast one.

## Shapes

Corners are tight and mostly uniform. Almost everything is 4px (sm): buttons, inputs, guess rows, the listening bar, tabs, suggestion items, recap rows, cover thumbnails, result tiles and legend squares. Containers that group other things step up to 8px (lg): tab rails, the suggestions panel, the answer card and the toast. Dialogs and the inner help card are 12px (xl), and the large cover on the answer card is 6px (md). The smallest marks are 2px (xs): the 16px verdict square in a guess row and the 4px verdict stripe on a recap row. Full circles are reserved for the 48px icon buttons, the 64px play key and its 32px legend twin, the status dot, and the pill-shaped progress tracks. Verdict marks are rounded squares and stripes, never circles or icons. The seconds marker is a small downward triangle under its label.

## Components

### Buttons
Flat, compact and decisive. They press in rather than lift.
- **Shape:** Slightly rounded (4px), min-height 45px, 20px horizontal padding, 8px gap to an optional 18px stroked icon that slides 3px right on hover. The start button is 52px tall with a 1.125rem label; Salta is 45px with 12px padding and a 0.875rem label.
- **Go (primary):** Green with a white Clash 500 label. Only for starting or replaying a round. Hover goes to green-hover.
- **Light (neutral next move):** Off-white (inverted) with inverted-fg text. Used for Salta, Prossimo brano, Condividi and Continua. Hover goes to pure white.
- **Ghost:** Transparent with a border-emphasized outline and fg label. Hover fills bg-muted.
- **Danger:** Red with a white label, only for confirming an exit.
- **States:** Colour changes take 200ms. Pressing scales to 0.97 over 150ms ease-out. Disabled drops to 40% opacity. Focus everywhere is a 2px green-hover outline offset 2px.
- **Icon button:** A 48px circle (40px under 620px) with a 1px border-emphasized outline and a 20px fg-soft stroked icon. Hover fills bg-muted and brightens the icon to fg. Press scales to 0.94. A 36px square, borderless variant with a 4px radius and a 16px icon closes dialogs.
- **Link button:** fg-muted text at 0.875rem with a border-emphasized underline offset 4px, 40px tall. Used for secondary resets ("Azzera i filtri").

### Chips (tab rail)
- **Style:** A bg-panel rail (8px radius, 4px padding, 4px gaps) holding equal-width 37px options with 4px corners. Inactive labels are fg-muted DM Sans 500. Hover brightens the label to fg.
- **State:** The selected option lifts to the ground colour with fg-soft text and the tab-lift shadow. Decades and genres are multi-select (`aria-pressed`). When an exact year overrides the decade rail, its selected chips go flat, turn fg-subtle and are struck through. The round-length segment uses the same rail with single-select (`aria-checked`) options in tabular numerals.

### Inputs / Fields
- **Style:** bg-muted fill, transparent 1px border, 4px radius, 45px tall, 14px inset. The guess search adds a 20px fg-muted magnifier inset 13px (44px left padding) and sets its text in Clash Display. Placeholders are fg-subtle and the caret is green-hover.
- **Hover / Focus:** The border appears as border on hover and becomes border-emphasized on focus. There is no glow, and the search icon brightens to fg on focus.
- **Error:** The invalid year gets a red border, and the message appears in red-fg.

### Guess Rows (signature)
Six stacked 45px rows record each attempt.
- **Empty:** Transparent with a border hairline. The next row to fill gets a border-emphasized outline.
- **Judged:** The outline disappears and the row fills bg-emphasized. A 16px verdict square (2px radius) leads, then the song title (Clash 500) and artist (meta, fg-muted, hidden under 620px), both truncated. Artist-only and title-only verdicts add a short trailing tag in the verdict colour. A correct row becomes green-subtle with a green-muted outline. A skip shows a centered "Saltato" in Clash.
- **Motion:** New rows fade and settle from 0.985 scale (300ms ease-smooth). Wrong and artist-only rows then shake sideways once (400ms, 80ms delay), and a correct row pops to 1.015 (400ms, 60ms delay).

### Listening Bar (signature)
The real preview waveform is drawn inside a 52px bg-muted bar (46px on mobile, 4px corners) on a square-root time scale. 4px ground-coloured cuts mark the segment boundaries. Locked bars are wave-off and unlocked bars are wave-on, easing over 400ms. Bars already heard during playback switch to green-hover with no transition. The waveform enters by growing from 0.4 vertical scale. Above the bar, a Clash seconds label with a triangle pointer ("0,1 secondi") glides to the end of the unlocked window (400ms ease-smooth) and hugs the edges near the start and end. Below it, a 2px green line shows full-preview progress once the song is over, and a right-aligned meta line shows what the song is worth.

### Play Key
A 64px green circle with a 24px filled play glyph, optically nudged 1.5px right. It crossfades to a rounded stop glyph while playing, and while audio plays a green ring pulses outward. Hover goes to green-hover, press scales to 0.94, and disabled turns bg-emphasized with an fg-subtle glyph.

### Cards / Containers
- **Answer card:** bg-panel with a hairline, 8px radius, 10px padding, a 72px cover (6px radius), the song title in Clash 600, artist and year in fg-muted joined by " · ", and earned points in green-fg (fg-muted when lost or skipped). Rises 8px on entry.
- **Recap row:** bg-panel with a hairline, 4px radius, a 4px rounded verdict stripe on the left, a 40px cover, two-line text, and right-aligned tabular points in Clash.
- **Result tiles:** 24px squares with 4px corners in the verdict code, wrapped and centered with 6px gaps, popping in with a 40ms stagger.
- **Suggestions:** A bg-panel floating list with a hairline, 8px radius and 4px padding. It opens upward from the search field with the floating-list shadow. Items are highlighted in bg-emphasized, and already-tried songs drop to 45% opacity.
- **Dialog:** A bg-panel sheet with a hairline, 12px radius, centered Clash title and fg-muted lede, and an inner ground-coloured legend card (12px radius) that repeats the real game marks: mini play key, light key chip, verdict squares. Rises 10px from 0.97 scale on open.
- **Toast:** An off-white panel (8px radius) at the bottom center that slides up 12px over 300ms ease-smooth.

## Do's and Don'ts

### Do:
- **Do** keep every surface on the grey ladder (bg, bg-panel, bg-muted, bg-emphasized), and give content containers a 1px border hairline.
- **Do** keep rows, inputs and buttons on the shared 45px height, and use the --row-h, --control-h, --icon-btn and --play tokens rather than literal sizes.
- **Do** reserve green for play, start and replay actions, heard audio, and correct results.
- **Do** use the off-white light key for the neutral next move and off-white for unlocked waveform bars.
- **Do** mark verdicts with rounded squares, stripes or tiles in the four-colour code, always paired with a text label somewhere on the screen.
- **Do** set changing numbers in tabular figures at 600, bright inside a fg-muted sentence.
- **Do** time motion from the 150 / 200 / 300 / 400ms ladder with ease-smooth for entrances and glides and ease-out for presses and fades.

### Don't:
- **Don't** use red, yellow or blue for anything other than verdicts (plus red for the single destructive confirm, the invalid field and error text).
- **Don't** add gradients, textures, illustrations, decorative icons or extra imagery. The waveform and album art are the only pictures.
- **Don't** set copy, legends, tab options or suggestion lists in Clash Display, or use it below weight 500.
- **Don't** give resting rows, cards or buttons a shadow; shadows are for floating layers and the selected tab.
- **Don't** use fg-subtle for text that must be read to operate the game. It is for placeholders, overridden options and disabled glyphs.
- **Don't** put body-size white text on green beyond the existing Go label. White on green measures about 2.6:1.
