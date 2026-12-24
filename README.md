# Stickler UML

**Your UML diagrams should agree with each other.**

Stickler is a free skill for Claude. It designs and draws UML diagrams from an idea or from your code, then compares them and reports where they contradict each other.

Created by [Hadhami Gharbi](https://hadhamigharbi.dev).

![Two diagrams that disagree, and a stick figure who noticed](site/og.png)

```
shop.puml:23: message refund() is sent to Order, but Order has no operation refund() (shop.puml:6)
```

Try it in the browser: https://stickler-uml.froisse.workers.dev

## Install

**Claude Code**

```
/plugin marketplace add https://stickler-uml.froisse.workers.dev/marketplace.json
/plugin install uml-design@stickler-uml
```

**Claude app**: download `uml-design.zip` from the website, then upload it in your skills settings.

**Other agents**: `npx skills add https://stickler-uml.froisse.workers.dev`

Then ask: "Draw the class diagram of this project".

## What it does

- Draws seven diagrams: class, sequence, use case, state, activity, component, deployment.
- Checks fifteen rules, inside each diagram and between them.
- Reads Django models without running the project. For Angular and TypeScript, Claude follows a reading guide.
- Writes PlantUML text files with SVG and PNG images. The official PlantUML engine runs locally in Node 20 or later: no Java, no drawing server.

## Use the tools without Claude

```
cd plugins/uml-design/skills/uml-design
node scripts/render.mjs docs/uml          # draw
node scripts/lint.mjs docs/uml            # check
python3 scripts/django_to_puml.py myproject -o docs/uml/models.puml
```

`lint.mjs` has no dependency and exits with code 1 when it finds something, so it fits in CI.

## Work on the website

```
npm install
npm test
npm run build     # site and install files, in dist/
npm run draw      # redraw the example diagrams
```

The site runs the skill's own checker (`lint-core.mjs`), so both always behave the same. To publish elsewhere, set `SITE_URL` when building.

The paper animation comes from [Crumple](https://crumple.froisse.workers.dev), in `site/paper/`. The visual rules are in `DESIGN.md`.

## Licence

MIT. Diagrams are drawn by [PlantUML](https://plantuml.com) (`@plantuml/core`, MIT). Fonts: Gabarito, Hanken Grotesk, Red Hat Mono and Inter, under the SIL Open Font License.
