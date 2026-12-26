// names_kit.mjs — which names a source file uses without declaring them, what
// it imports and what it exports, for the check's area `names`. The files are
// read and never run, so it does for those that need a browser as well.
//
// It is started as a process of its own, by readNames() in names.mjs, handed
// [{ file, text }] as JSON on its input, and prints one entry a file:
//   { file, error }                    it does not parse, or
//   { file, free: [{ name, line }],    used, and declared nowhere it can be seen
//     imports: [{ from, name, line }], name: null for the file as a whole
//     exports: [name], stars: [from] } stars: `export * from`
//
// The parser is acorn, which is inside Node itself (its console uses it), so
// there is nothing to install; `node --expose-internals` is what lets a script
// load it, and why this is a process of its own. As it is a real parser, a name
// in a comment, a string or a shader, or after a dot, is never taken for one
// that is used.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { parse } = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');

const isNode = (v) => v !== null && typeof v === 'object' && typeof v.type === 'string';

function read({ file, text }) {
  const tree = parse(text, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true });
  const used = [], imports = [], exports = [], stars = [];
  const line = (n) => n.loc.start.line;
  const named = (n) => (n.type === 'Literal' ? n.value : n.name);     // export { a as 'b' }
  // A scope is the names declared in it; `whole` is one a `var` stops at.
  const open = (up, whole = false) => ({ names: new Set(), up, whole });
  const wholeOf = (scope) => { while (!scope.whole) scope = scope.up; return scope; };

  // Every name a pattern declares, into a set. What else is in it (a default,
  // a computed key) is found by visiting it like anything else.
  function declare(p, names) {
    if (!p) return;
    if (p.type === 'Identifier') names.add(p.name);
    else if (p.type === 'ObjectPattern') for (const q of p.properties) declare(q.type === 'Property' ? q.value : q, names);
    else if (p.type === 'ArrayPattern') for (const q of p.elements) declare(q, names);
    else declare(p.type === 'AssignmentPattern' ? p.left : p.argument, names);
  }

  const each = (list, scope) => { for (const n of list) visit(n, scope); };
  function inside(n, scope) {
    for (const v of Object.values(n)) {
      if (Array.isArray(v)) { for (const w of v) if (isNode(w)) visit(w, scope); } else if (isNode(v)) visit(v, scope);
    }
  }

  function theFunction(n, scope) {
    if (n.type === 'FunctionDeclaration' && n.id) scope.names.add(n.id.name);
    const own = open(scope, true);
    if (n.type !== 'ArrowFunctionExpression') own.names.add('arguments');
    if (n.type === 'FunctionExpression' && n.id) own.names.add(n.id.name);
    for (const p of n.params) { declare(p, own.names); visit(p, own); }
    visit(n.body, own);
  }

  function theClass(n, scope) {
    if (n.type === 'ClassDeclaration' && n.id) scope.names.add(n.id.name);
    const own = open(scope);
    if (n.id) own.names.add(n.id.name);
    visit(n.superClass, own);
    visit(n.body, own);
  }

  function visit(n, scope) {
    if (!n) return;
    switch (n.type) {
      case 'Identifier': used.push({ name: n.name, line: line(n), scope }); return;
      // Names that are not uses: after a dot, a key, a label, `import.meta`.
      case 'MemberExpression': visit(n.object, scope); if (n.computed) visit(n.property, scope); return;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition':
        if (n.computed) visit(n.key, scope);
        visit(n.value, scope);
        return;
      case 'LabeledStatement': visit(n.body, scope); return;
      case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': return;
      // What declares.
      case 'VariableDeclaration':
        for (const d of n.declarations) declare(d.id, (n.kind === 'var' ? wholeOf(scope) : scope).names);
        inside(n, scope);
        return;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': theFunction(n, scope); return;
      case 'ClassDeclaration': case 'ClassExpression': theClass(n, scope); return;
      case 'CatchClause': { const own = open(scope); declare(n.param, own.names); inside(n, own); return; }
      case 'BlockStatement': case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': inside(n, open(scope)); return;
      case 'StaticBlock': inside(n, open(scope, true)); return;
      case 'SwitchStatement': visit(n.discriminant, scope); { const own = open(scope); each(n.cases, own); } return;
      // The ways between files.
      case 'ImportDeclaration':
        imports.push({ from: n.source.value, name: null, line: line(n) });
        for (const s of n.specifiers) {
          scope.names.add(s.local.name);
          if (s.type === 'ImportSpecifier') imports.push({ from: n.source.value, name: named(s.imported), line: line(s) });
          if (s.type === 'ImportDefaultSpecifier') imports.push({ from: n.source.value, name: 'default', line: line(s) });
        }
        return;
      case 'ImportExpression':
        if (n.source.type === 'Literal') imports.push({ from: n.source.value, name: null, line: line(n) });
        inside(n, scope);
        return;
      case 'ExportNamedDeclaration':
        if (n.source) imports.push({ from: n.source.value, name: null, line: line(n) });
        for (const s of n.specifiers) {
          exports.push(named(s.exported));
          if (n.source) imports.push({ from: n.source.value, name: named(s.local), line: line(s) });
          else visit(s.local, scope);
        }
        if (n.declaration) {
          const made = new Set();
          for (const d of n.declaration.declarations || [n.declaration]) declare(d.id, made);
          exports.push(...made);
          visit(n.declaration, scope);
        }
        return;
      case 'ExportDefaultDeclaration': exports.push('default'); visit(n.declaration, scope); return;
      case 'ExportAllDeclaration':
        imports.push({ from: n.source.value, name: null, line: line(n) });
        if (n.exported) exports.push(named(n.exported)); else stars.push(n.source.value);
        return;
      default: inside(n, scope);
    }
  }

  // Looked up only once everything is declared: a function may use what stands
  // further down.
  const top = open(null, true);
  each(tree.body, top);
  const free = new Map();
  for (const { name, line: at, scope } of used) {
    let s = scope;
    while (s && !s.names.has(name)) s = s.up;
    if (!s && !free.has(name)) free.set(name, { name, line: at });
  }
  return { file, free: [...free.values()], imports, exports, stars };
}

const out = JSON.parse(readFileSync(0, 'utf8')).map((f) => {
  try { return read(f); } catch (e) { return { file: f.file, error: e.message }; }
});
process.stdout.write(JSON.stringify(out));
