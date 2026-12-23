---
name: Stickler
description: Your UML diagrams should agree with each other
colors:
  rose: "#f6c9d0"
  rose-pale: "#fdeef0"
  champagne: "#f6e6c4"
  gold: "#edb95a"
  aubergine: "#2a0f2b"
  night: "#1a081b"
  emerald: "#075c46"
  objection-red: "#cf1b3c"
  red-deep: "#9d0f2f"
  paper: "#fffdfb"
  plum: "#674561"
  mist: "#ecdce2"
  dash: "#b795ab"
typography:
  display: { fontFamily: "Gabarito, Hanken Grotesk, sans-serif", fontSize: "clamp(38px, 5vw, 64px)", fontWeight: 800, lineHeight: 1.04, letterSpacing: "-0.015em" }
  headline: { fontFamily: "Gabarito, Hanken Grotesk, sans-serif", fontSize: "clamp(32px, 4.4vw, 56px)", fontWeight: 800, lineHeight: 1.04 }
  title: { fontFamily: "Gabarito, Hanken Grotesk, sans-serif", fontSize: "22px", fontWeight: 700, lineHeight: 1.2 }
  body: { fontFamily: "Hanken Grotesk, sans-serif", fontSize: "17px", fontWeight: 400, lineHeight: 1.55 }
  code: { fontFamily: "Red Hat Mono, monospace", fontSize: "14px", lineHeight: 1.6 }
rounded:
  box: "8px"
  sheet: "14px"
  pill: "26px"
components:
  button-primary: { backgroundColor: "{colors.aubergine}", textColor: "{colors.paper}", rounded: "{rounded.pill}", height: "52px", padding: "0 24px" }
  button-primary-hover: { backgroundColor: "{colors.emerald}" }
  command: { backgroundColor: "{colors.aubergine}", textColor: "{colors.paper}", rounded: "{rounded.box}" }
---

# Design System: Stickler

The living version is `site/design.html`. Token values live in `:root` in `site/style.css`.

## Overview

**Creative North Star: "The Fussy Stick Figure"**

The site belongs to the UML actor, a stick figure who cannot stand a contradiction. Thick lines, soft corners and flat bands of colour all come from how he is drawn. The page shows the skill working before it explains it.

**Key Characteristics:** flat and warm, one mascot, real diagrams instead of illustrations, a dry sense of humour.

## Colors

### Primary
- **Powder rose** (`rose`): main ground and the selected choice.
- **Aubergine** (`aubergine`): text, lines, the workshop band, footer.

### Secondary
- **Champagne** (`champagne`): notes, second ground. **Gold** (`gold`): actions on dark grounds.
- **Emerald** (`emerald`): things that match, and keyboard focus.
- **Objection red** (`objection-red`): contradictions. On rose, use `red-deep`.

### Named Rules
**The Meaning Rule.** Green means "agrees" and red means "contradicts". Neither is used as decoration, and a word or an icon always repeats the meaning.

## Typography

Gabarito speaks for the mascot: headings and box names. Hanken Grotesk explains. Red Hat Mono is for code and line numbers only. Text measures stay under 66 characters.

## Layout

Full-width bands (56 to 120px of vertical padding), content up to 1240px. Two unequal columns on wide screens, one below 860px. Breakpoints: 1020, 860 and 620px. Below 1020px the navigation becomes a row that scrolls sideways.

## Elevation & Depth

No shadows. Depth comes from a 3px ink outline and from colour.

## Shapes

Sheets have 14px corners, small boxes 8px, controls are pills. The mascot's limbs have round ends.

## Components

- **Button**: aubergine pill, emerald on hover, shrinks to 97% when pressed. The ghost variant is outlined.
- **Choice**: outlined pill, filled when selected, with `aria-pressed`.
- **Language**: two flags, outlined when active, with a spoken label.
- **Back to top**: gold round button, shown after the first screen, above the walker.
- **Command**: ink bar with a Copy button that says "Copied", or selects the text if copying is refused.
- **Question**: native `details`, with a plus that folds into a minus.
- **UML box**: 2.5px outline; a matched operation turns green.
- **Mascot**: four moods (displeased, delighted, thinking, welcoming), moved by springs. His eyes follow the pointer.
- **Walker**: a small copy of him walks along the bottom of the window. His position is the reading progress.

### Motion

Every movement has a cause. Curves: `--ease` `cubic-bezier(.23,1,.32,1)` to enter, `--ease-move` `cubic-bezier(.77,0,.175,1)` to move.

- **Crumple** (paper): only for an objection that is dismissed. Undo plays it backwards.
- **Trace**: diagrams draw themselves from top to bottom in about a second. Not on keyboard selection.
- **Spring**: the mascot and the thread can be interrupted at any time.
- **Press**: scale to 0.97 in 160ms.
- **Ink**: the hover colour of a button spreads from the pointer (550ms).
- **Slide**: one marker moves between choices (420ms), in the menu, gallery, samples and flags.
- **Correct**: a rule draws its line, underlines the mistake in red, then ticks the correction. Once, when seen.
- **Write and deal**: code is written line by line, and install cards are dealt like sheets. Once, when seen.
- While typing, only new objections move.
- With `prefers-reduced-motion`, movement stops and short fades remain.

## Do's and Don'ts

### Do:
- **Do** fill whole bands with colour.
- **Do** keep text contrast at 4.5:1 or more, and touch targets at 44px on phones.
- **Do** show real output from the skill.

### Don't:
- **Don't** add shadows, gradients or glass effects.
- **Don't** put `objection-red` text on `rose`.
- **Don't** add motion without a cause, or a second paper material.
