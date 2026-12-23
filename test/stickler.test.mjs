import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { lint } from '../plugins/uml-design/skills/uml-design/scripts/lint-core.mjs';

const skill = 'plugins/uml-design/skills/uml-design';
const check = (text) => lint([{ file: 'x', text }]).findings.map((f) => `${f.line} ${f.msg}`);
const uml = (...l) => ['@startuml', ...l, '@enduml'].join('\n');
const has = (found, re) => assert.ok(found.some((f) => re.test(f)), `${re} not in ${JSON.stringify(found)}`);

test('the examples have no finding', () => {
  const dir = `${skill}/assets/examples`;
  assert.deepEqual(lint(readdirSync(dir).map((f) => ({ file: f, text: readFileSync(`${dir}/${f}`, 'utf8') }))).findings, []);
});
test('calls are compared with classes, inherited operations included', () => {
  const classes = uml('class A {', '+run()', '}', 'class B', 'A <|-- B');
  const calls = (op) => uml('participant ":B" as b', 'participant ":A" as a', `a -> b : ${op}()`);
  assert.deepEqual(check(`${classes}\n${calls('run')}`), []);
  has(check(`${classes}\n${calls('stop')}`), /^11 message stop\(\) is sent to B/);
  has(check(`${classes}\n${uml('participant ":Ghost" as g', 'g -> g : x()')}`), /class Ghost is in no class diagram/);
});
test('accented names', () => {
  has(check(`${uml('class Réservation {', '+créer()', '}')}\n${uml('participant ":Réservation" as r', 'participant X as x', 'x -> r : décaler()')}`), /décaler\(\) is sent to Réservation/);
});
test('class rules', () => {
  const f = check(uml('class A', 'class B', 'class C', 'A -- B', 'A "2" *-- "1" B'));
  has(f, /^4 class C has no relation/); has(f, /no multiplicity on either end/); has(f, /diamond end must be/);
  has(check(uml(...Array.from({ length: 16 }, (_, i) => `class K${i}`))), /16 classes in one diagram/);
});
test('use case rules', () => {
  const f = check(uml('actor U', 'usecase "A" as A', 'usecase "B" as B', 'usecase "C" as C', 'U -- A', 'A -- B : <<includes>>'));
  has(f, /dashed/); has(f, /no final s/); has(f, /arrow head/); has(f, /"C" is linked to no actor/);
});
test('state and activity rules', () => {
  const s = check(uml('state One', 'One --> Two', 'Two --> [*]'));
  has(s, /no initial state/); has(s, /state One can never be reached/);
  const a = check(uml(':a;', 'if (x) then', ':b;', 'endif'));
  has(a, /no start node/); has(a, /no final node/); has(a, /no guard/);
});
test('Django models become a class diagram', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dj-'));
  mkdirSync(join(dir, 'shop'));
  writeFileSync(join(dir, 'shop', 'models.py'), `from django.db import models
class Order(models.Model):
    products = models.ManyToManyField("Product", through="Line")
    parent = models.ForeignKey("self", null=True, on_delete=models.CASCADE)
class Product(models.Model):
    name = models.CharField(max_length=9)
class Line(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE)
    product = models.OneToOneField(Product, on_delete=models.CASCADE)
`);
  const out = execFileSync('python3', [`${skill}/scripts/django_to_puml.py`, dir], { encoding: 'utf8' });
  for (const l of ['Order "0..*" --> "0..1" Order : parent', 'Line "0..*" --> "1" Order : order', 'Line "0..1" --> "1" Product : product']) assert.ok(out.includes(l), l);
  assert.ok(!out.includes(': products'));
});
