# From code to diagrams

The diagram shows what the code does, not what its names or comments promise. Read the code behind each box and arrow. When you infer something, say so.

## Django models: class diagram

```
python3 scripts/django_to_puml.py path/to/project -o docs/uml/models.puml
```

It reads the source without running it, and handles inheritance, abstract models, `through`, `settings.AUTH_USER_MODEL`, `TextChoices` and models split over several files. Then improve the draft:

- More than about 12 models: make one diagram per app with `--apps`. Use `--no-fields --no-methods` for an overview.
- A `ForeignKey` with `on_delete=CASCADE` is a composition only if the child means nothing without its parent (OrderLine yes, Comment to User no). The script always draws an association; choose case by case.
- Rules in `save()`, `clean()`, constraints or signals do not show: put the important ones in a `note`.
- Models made by a function or by a third-party package are missing, or drawn as `<<external>>`.

## Django REST endpoint: sequence diagram

Follow one request: URL, view or viewset action, permissions, serializer, service or model method, query, side effects (Celery task, Channels group, e-mail), response. Keep the lifelines that decide something and leave out the framework. Show the refusals (400, 403) in an `alt`.

## Angular / TypeScript

- Class diagram: use interfaces, classes and stores of the domain, not every component. `T[]` gives `0..*`, `field?: T` gives `0..1`, a required field gives `1`, a union of strings is an `enum`.
- Component diagram: applications and libraries, with their real dependencies (imports, `project.json` and path aliases in an Nx workspace).
- Sequence: user, component, store or service, API. Asynchronous results from WebSocket, SSE or `Subject` are `->>`.

## Status fields: state diagram

Search for every write to the field (`status =`, `.update(status=`, serializers, admin actions). Each write is a transition, and the `if` around it is its guard. Report what the search reveals: values never set, transitions nothing forbids, states with no way out.

## Deployment

Read `compose.yaml`, the Dockerfiles, the nginx configuration and the CI file. One service is one artifact, its published ports go on the links. Copy no secret.

## Updating existing diagrams

Compare the current `.puml` with the code and edit the lines that changed. Keep the author's layout hints and names, and list the differences you found.
