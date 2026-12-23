# Notation

Correct UML in PlantUML syntax, and the mistakes to avoid. Read only the section you need.

Contents: [Class](#class) - [Sequence](#sequence) - [Use case](#use-case) - [State](#state) - [Activity](#activity) - [Component](#component) - [Deployment](#deployment) - [Syntax traps](#syntax-traps)

## Class

| Meaning | Syntax | Test |
| --- | --- | --- |
| Association | `A "1" -- "0..*" B : places >` | A keeps a link to B |
| Navigable one way | `A "0..*" --> "1" B` | only A knows B |
| Composition | `Whole "1" *-- "1..*" Part` | delete the whole and the parts go too |
| Aggregation | `Whole "0..1" o-- "0..*" Part` | parts live on their own; when unsure, use a plain association |
| Generalization | `Parent <\|-- Child` | "a Child is a Parent" is always true |
| Realization | `Interface <\|.. Class` | |
| Dependency | `A ..> B` | A uses B in passing (parameter, enum) |

- Multiplicity is read at the far end: `Customer "1" -- "0..*" Order` means one customer has many orders. Put one on both ends of each association.
- A link with its own data (quantity, role, date) is a class: `Order - OrderLine - Product`. PlantUML also has `(A, B) .. LinkClass`.
- Do not write the link twice: with an association to Customer, leave out the attribute `customer : Customer`.
- In a domain model keep business words and leave out controllers, serializers and foreign keys. A design model may show them.
- Members: `- private`, `# protected`, `+ public`, `name : Type`, `/ derived`, `{static}`, `{abstract}`. Use `abstract class`, `interface`, `enum`.

## Sequence

One scenario per diagram, at one level of detail.

- Lifelines: `participant ":Order" as o` (an object of class Order), `actor`, `boundary`, `control`, `database`. The `:Class` form lets `lint.mjs` compare the messages with the class diagram.
- `a -> b : op(args)` synchronous call, `a ->> b : event` asynchronous, `b --> a : result` return.
- A call names an operation of the receiver. If the receiver has no such operation, the class diagram is missing something.
- `activate` / `deactivate`, creation with `create x` just before the first message, end of life with `destroy x`.
- Fragments: `alt / else`, `opt`, `loop`, `par / else`, `break`, `ref over a, b : Other diagram`, closed by `end`. With more than two levels of nesting, use a `ref`.

## Use case

- A use case is a goal of the actor, a verb with an object: "Pay an order". "Click on Pay" is a step and "Database" is not an actor.
- Actors stay outside the system's `rectangle`. An outside system that takes part is an actor too, marked `<<system>>`.
- `Base ..> Included : <<include>>`: the base always runs it. `Extension ..> Base : <<extend>>`: runs only in some cases. The two arrows point in opposite directions, and mixing them up is the classic mistake.
- Do not chain use cases to show order: that is an activity diagram.
- `left to right direction` usually gives the best layout.

## State

- One class, one life. State names are conditions ("Paid"), not actions ("Pay").
- `[*] --> Draft`, `Draft --> Paid : event [guard] / action`, `Paid --> [*]`.
- Every state can be reached, and every state that is not final has a way out.
- Two transitions on the same event from one state need guards that exclude each other.
- Composite: `state Draft { [*] --> Editing }`. Parallel regions are separated by `--`. Inside: `Paid : entry / sendReceipt()`.
- Add `hide empty description` for simple boxes.
- The values of the status enum in the class diagram should match the states.

## Activity

- `start`, `:Do this;` (the semicolon is required), `stop`. `end` also ends the flow.
- `if (Question?) then (yes)` ... `else (no)` ... `endif`; `switch / case`; `while (More?) is (yes)` ... `endwhile (no)`; `repeat` ... `repeat while (Again?) is (yes) not (no)`.
- Parallel: `fork`, `fork again`, `end fork`.
- Swimlanes: `|Customer|` before the steps they do. Keep the branches of an `if` in one lane when you can: a branch that changes lane tends to draw lines across other steps.

## Component

- `component "REST API" as api`, `database`, `queue`, `cloud`, grouped in `package`.
- Label each link with how it talks: `HTTPS`, `WebSocket`, `SQL`, `ROS2 topic`.
- Arrows go from the one that depends to the one it depends on.
- Provided interface: `interface "Payments" as p` then `p -- api`. Several of these soon crowd the layout, so a label on the arrow is often clearer.

## Deployment

- `node "app-server" <<Linux VM>> { artifact "django-api" as api }`. Nodes are machines or environments, artifacts are what is installed there.
- Label links with protocol and port. Do not put passwords, tokens or public IP addresses in a diagram.

## Syntax traps

- A name with spaces or accents needs quotes and an alias: `class "Commande client" as Commande`.
- An alias that equals a keyword (`end`, `state`, `note`, `class`) breaks parsing.
- Line break in a label: `\n`. Comment: `'` at the start of the line.
- Class and component elements in one diagram need `allowmixing`. It is usually a sign that the diagram mixes two ideas.
- `!include` reads local files below the folder where the command is started. Web includes and the icon libraries (AWS, C4) are not available in this engine.
