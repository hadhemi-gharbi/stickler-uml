#!/usr/bin/env python3
"""Draw a class diagram from Django models, without running the project.

Usage: django_to_puml.py PATH... [--apps shop,billing] [--no-fields] [--no-methods] [-o FILE]

Reads the source with `ast` only: nothing is imported or executed, so no settings,
database or installed Django is needed.
"""
import argparse
import ast
import re
import sys
from pathlib import Path

SKIP = {"migrations", "node_modules", "venv", ".venv", "env", "site-packages", "tests", "__pycache__", ".git"}
REL = {"ForeignKey", "OneToOneField", "ManyToManyField", "ParentalKey"}
TYPES = {
    "CharField": "String", "TextField": "String", "SlugField": "String", "EmailField": "String",
    "URLField": "String", "GenericIPAddressField": "String", "FileField": "File", "ImageField": "Image",
    "FilePathField": "String", "IntegerField": "Integer", "BigIntegerField": "Integer",
    "SmallIntegerField": "Integer", "PositiveIntegerField": "Integer", "PositiveSmallIntegerField": "Integer",
    "PositiveBigIntegerField": "Integer", "AutoField": "Integer", "BigAutoField": "Integer",
    "FloatField": "Float", "DecimalField": "Decimal", "BooleanField": "Boolean", "DateField": "Date",
    "DateTimeField": "DateTime", "TimeField": "Time", "DurationField": "Duration", "UUIDField": "UUID",
    "JSONField": "JSON", "BinaryField": "Bytes",
}


def dotted(node):
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return f"{dotted(node.value)}.{node.attr}"
    if isinstance(node, ast.Subscript):
        return dotted(node.value)
    return ""


def last(node):
    return dotted(node).rsplit(".", 1)[-1]


def kwarg(call, name):
    return next((k.value for k in call.keywords if k.arg == name), None)


def is_true(node):
    return isinstance(node, ast.Constant) and node.value is True


def files(paths):
    for p in map(Path, paths):
        if p.is_file():
            yield p
        elif p.is_dir():
            for f in sorted(p.rglob("*.py")):
                parts = f.relative_to(p).parts
                if SKIP.isdisjoint(parts) and (f.name == "models.py" or "models" in parts[:-1]):
                    yield f
        else:
            sys.exit(f"Not found: {p}")


def app_of(f):
    parent = f.resolve().parent
    while parent.name == "models":
        parent = parent.parent
    return parent.name


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--apps", help="comma-separated app names to keep")
    ap.add_argument("--no-fields", action="store_true")
    ap.add_argument("--no-methods", action="store_true")
    ap.add_argument("-o", "--output")
    a = ap.parse_args()
    keep = set(a.apps.split(",")) if a.apps else None

    nodes = []
    auth_user = None
    for f in files(a.paths):
        app = app_of(f)
        try:
            tree = ast.parse(f.read_text(encoding="utf-8"))
        except (SyntaxError, UnicodeDecodeError) as e:
            print(f"Skipped {f}: {e}", file=sys.stderr)
            continue
        nodes += [(app, n) for n in tree.body if isinstance(n, ast.ClassDef)]

    # A class is a model if it extends models.Model, a known Django base, or another model found here.
    base = {"Model", "AbstractUser", "AbstractBaseUser", "PermissionsMixin", "MPTTModel", "TimeStampedModel", "PolymorphicModel"}
    known = set()
    while True:
        new = {(app, n.name) for app, n in nodes
               if any(last(b) in base or any(k[1] == last(b) for k in known) for b in n.bases)} - known
        if not new:
            break
        known |= new
    models = {}
    for app, n in nodes:
        if (app, n.name) in known and (keep is None or app in keep):
            models[(app, n.name)] = n
            if any(last(b) in {"AbstractUser", "AbstractBaseUser"} for b in n.bases):
                auth_user = (app, n.name)
    if not models:
        sys.exit("No Django model found. Give the project folder or a models.py file.")

    counts = {}
    for _, name in models:
        counts[name] = counts.get(name, 0) + 1

    def ident(key):  # two apps may each have a model with the same name
        return f"{key[0]}_{key[1]}" if counts.get(key[1], 0) > 1 else key[1]

    external = set()

    def resolve(node, app, me):
        """Name of the target of a relation. Unknown targets are drawn as <<external>>."""
        ref = node.value if isinstance(node, ast.Constant) and isinstance(node.value, str) else dotted(node)
        if ref == "self":
            return ident(me)
        if ref.endswith("AUTH_USER_MODEL") or ref == "get_user_model":
            if auth_user:
                return ident(auth_user)
            external.add("User")
            return "User"
        head, _, name = ref.rpartition(".")
        if (head, name) in models:
            return ident((head, name))
        if (app, name) in models:
            return ident((app, name))
        found = [k for k in models if k[1] == name]
        if len(found) == 1:
            return ident(found[0])
        name = re.sub(r"\W", "_", name) or "Unknown"
        external.add(name)
        return name

    apps, rels, enums = {}, [], []
    for key, n in models.items():
        app, name = key
        me = ident(key)
        attrs, meths, abstract = [], [], False
        for b in n.bases:
            hit = [k for k in models if k[1] == last(b)]
            if hit:
                parent = next((k for k in hit if k[0] == app), hit[0])
                rels.append(f"{ident(parent)} <|-- {me}")
        for s in n.body:
            if isinstance(s, ast.ClassDef):
                if s.name == "Meta":
                    abstract = any(isinstance(x, ast.Assign) and last(x.targets[0]) == "abstract" and is_true(x.value) for x in s.body)
                elif any(last(b) in {"TextChoices", "IntegerChoices", "Choices", "Enum", "StrEnum"} for b in s.bases):
                    vals = [last(x.targets[0]) for x in s.body if isinstance(x, ast.Assign)]
                    enums.append((app, f"{me}_{s.name}", f"{name}.{s.name}", vals))
                    rels.append(f"{me} ..> {me}_{s.name}")
            elif isinstance(s, (ast.Assign, ast.AnnAssign)) and isinstance(s.value, ast.Call):
                field = last(s.targets[0] if isinstance(s, ast.Assign) else s.target)
                kind = last(s.value.func)
                if kind in REL:
                    target = s.value.args[0] if s.value.args else kwarg(s.value, "to")
                    if target is None:
                        continue
                    to = resolve(target, app, key)
                    opt = "0..1" if is_true(kwarg(s.value, "null")) else "1"
                    if kind == "ManyToManyField":
                        if kwarg(s.value, "through") is None:  # a through model already shows both links
                            rels.append(f'{me} "0..*" --> "0..*" {to} : {field}')
                    elif kind == "OneToOneField":
                        rels.append(f'{me} "0..1" --> "{opt}" {to} : {field}')
                    else:
                        unique = is_true(kwarg(s.value, "unique"))
                        rels.append(f'{me} "{"0..1" if unique else "0..*"}" --> "{opt}" {to} : {field}')
                elif kind.endswith("Field"):
                    null = " [0..1]" if is_true(kwarg(s.value, "null")) else ""
                    attrs.append(f"  + {field} : {TYPES.get(kind, kind[:-5])}{null}")
            elif isinstance(s, (ast.FunctionDef, ast.AsyncFunctionDef)):
                if s.name.startswith("_") or s.name in {"save", "delete", "clean", "full_clean", "get_absolute_url"}:
                    continue
                ret = ast.unparse(s.returns).strip("'\"") if s.returns else ""
                ret = f" : {ret}" if ret and ret != "None" else ""
                if any(last(d) in {"property", "cached_property"} for d in s.decorator_list):
                    attrs.append(f"  + / {s.name}{ret}")  # "/" = derived attribute in UML
                else:
                    args = ", ".join(x.arg for x in s.args.args if x.arg not in {"self", "cls"})
                    static = "{static} " if any(last(d) in {"staticmethod", "classmethod"} for d in s.decorator_list) else ""
                    meths.append(f"  + {static}{s.name}({args}){ret}")
        body = ([] if a.no_fields else attrs) + ([] if a.no_methods else meths)
        label = f'"{name}" as {me}' if me != name else name
        head = f"{'abstract ' if abstract else ''}class {label}"
        apps.setdefault(app, []).append(f"{head} {{\n" + "\n".join(body) + "\n}" if body else head)
    for app, eid, label, vals in enums:
        apps.setdefault(app, []).append(f'enum "{label}" as {eid} {{\n  ' + "\n  ".join(vals) + "\n}")

    out = ["@startuml", "title Models: " + ", ".join(sorted(apps)), ""]
    for app, items in sorted(apps.items()):
        block = "\n".join(items)
        if len(apps) > 1:
            block = f'package "{app}" {{\n' + "\n".join("  " + l if l else l for l in block.split("\n")) + "\n}"
        out += [block, ""]
    out += [f"class {x} <<external>>" for x in sorted(external)]
    out += [""] + list(dict.fromkeys(rels)) + ["@enduml", ""]
    text = "\n".join(out)
    if a.output:
        Path(a.output).parent.mkdir(parents=True, exist_ok=True)
        Path(a.output).write_text(text, encoding="utf-8")
        print(f"{a.output}: {len(models)} models, {len(rels)} relations")
    else:
        print(text)


if __name__ == "__main__":
    main()
