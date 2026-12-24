---
name: uml-design
description: Design and draw UML diagrams (class, sequence, use case, state, activity, component, deployment) from an idea, a spec or existing code, as clean SVG/PNG images with editable PlantUML sources, then check that the diagrams agree with each other. Use whenever the user mentions UML, a class/sequence/use-case/state/activity diagram, PlantUML, or wants to model a domain, document an architecture, or turn Django models or TypeScript code into a diagram. En français - conception UML, diagramme de classes, de séquence, de cas d'utilisation, d'états, d'activité, de composants, de déploiement, modélisation, dossier de conception.
metadata:
  author: Hadhami Gharbi
---

# UML design

Turn a need or a codebase into UML diagrams that are correct, readable and consistent. Each diagram is a `.puml` text file (easy to edit and to version in Git) plus the drawn SVG and PNG.

Paths below are relative to this skill's folder. Work in the user's language: titles, notes and use cases follow it, and names taken from code stay exactly as they are in the code.

## Workflow

1. **Understand the subject.** From a description: list the actors, the things the system remembers, the rules, and what crosses the system's border. From code: read `references/from-code.md` first. Ask only when the answer changes the model (for example "can an order have several payments?"). Otherwise choose, and state the assumption in your reply.
2. **Choose the diagrams.** Take the fewest that answer the user's question, using the table below. If they name one, draw that one.
3. **Write the `.puml` files.** Read the matching section of `references/notation.md`, and start from the matching file in `assets/examples/`. In a project, save in `docs/uml/` unless diagrams already live elsewhere. One file per diagram, named after its subject: `order-states.puml`.
4. **Draw.** `node scripts/render.mjs docs/uml` writes an SVG and a PNG next to each source. Errors come with the file and line: fix and run again.
5. **Check the model.** `node scripts/lint.mjs docs/uml`, with all the diagrams of the system together, since most findings come from comparing them. Each finding is a question, not an order: fix the real ones and explain any you keep.
6. **Look at every PNG.** A diagram can be valid and still unreadable. See "Readable" below, fix, draw again.
7. **Deliver.** Show the images, name the source files, and list the assumptions and the open questions the modelling raised. Those questions are often the most useful result.

## Which diagram

| The question | Diagram |
| --- | --- |
| Who uses the system, and for what? | use case |
| What does the system know, and how is it linked? | class |
| Who calls whom, in what order, for one scenario? | sequence |
| What can happen to this one object over its life? | state |
| What are the steps of this process, who does each? | activity |
| Which software parts exist, how do they talk? | component |
| What runs on which machine? | deployment |

For a full design file, go in this order, because each step feeds the next: use case, domain classes, one sequence per important use case, a state diagram for each class whose status drives rules, then component and deployment. Operations found while drawing sequences go back into the class diagram.

Not everything needs UML. For a plain table schema, an org chart or a simple flow, say that a lighter drawing would do, and still draw UML if the user wants it.

## Readable

- One diagram, one idea. Beyond about 12 classes or 7 lifelines, split it.
- Show only what serves the idea: leave out ids, timestamps and getters unless they matter.
- Lines should not cross boxes or labels. Reorder the declarations first, then use direction hints (`-up->`, `-left->`), then `together { }`.
- Give the diagram a `title` saying what it shows, not "Class diagram".
- The house style (`assets/theme.puml`) is added when drawing, so keep colours out of the sources. To use another look, edit that file, put `!theme NAME` in the diagram, or pass `--no-theme`.

## Commands

```
node scripts/render.mjs <file|folder>... [--out DIR] [--svg-only] [--scale 2] [--no-theme] [--check]
node scripts/lint.mjs   <file|folder>...
python3 scripts/django_to_puml.py <project|models.py>... [--apps a,b] [--no-fields] [--no-methods] [-o FILE]
```

`render.mjs` needs Node 20 or later. It uses the official PlantUML engine in JavaScript: no Java, and diagrams never leave the machine. The first run downloads the engine from npm into `~/.cache/uml-design` (set `UML_DESIGN_CACHE` to move it). If npm is not reachable, deliver the `.puml` files and say that they were not drawn or checked visually. Files starting with `_` are treated as shared parts for `!include` and are not drawn.
