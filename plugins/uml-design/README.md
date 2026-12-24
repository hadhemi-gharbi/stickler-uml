# uml-design

Design and draw UML diagrams with Claude, then check that they agree with each other.

Created by [Hadhami Gharbi](https://hadhamigharbi.dev).

Ask in your own words: "draw the class diagram of this project", "design a booking app: use cases, classes and the booking sequence", or "check that the diagrams in docs/uml still match the code". Claude chooses the diagram, writes a PlantUML text file, draws it as SVG and PNG, and runs a checker with fifteen rules. The checker compares diagrams too: a call in a sequence diagram must exist as an operation in the class diagram.

It draws class, sequence, use case, state, activity, component and deployment diagrams, and can read Django models without running the project.

Setup: Node 20 or later to draw, Python 3 to read Django models. The first drawing downloads the official PlantUML engine from npm into `~/.cache/uml-design`. No Java, and no drawing server.
