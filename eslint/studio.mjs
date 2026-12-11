/* The studio's own lint rules: the parts of its design that a linter can
   hold it to. eslint.config.mjs says which files each applies to;
   lib/lint-rules.test.ts shows each one catching what it is for. */

import path from "node:path"

/** The file being linted, relative to the project, with forward slashes. */
const relative = (context) => path.relative(context.cwd, context.filename).split(path.sep).join("/")

const isDirective = (statement, text) =>
  statement?.type === "ExpressionStatement" && (statement.directive === text || statement.expression?.value === text)

const isFunction = (node) =>
  node?.type === "FunctionDeclaration" || node?.type === "FunctionExpression" || node?.type === "ArrowFunctionExpression"

/** Whether `name(...)` is called anywhere under `node`. */
function calls(node, names) {
  if (!node || typeof node.type !== "string") return false
  if (node.type === "CallExpression" && node.callee.type === "Identifier" && names.has(node.callee.name)) return true
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent") continue
    if (Array.isArray(value) ? value.some((child) => calls(child, names)) : calls(value, names)) return true
  }
  return false
}

/* A Server Action is a public endpoint: anyone can call it with anything,
   signed in or not, and the proxy only gates pages. So each one finds out
   who is calling before it does anything else. */
const serverActionAssertsUser = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      first:
        "A Server Action can be called by anyone, and the proxy only gates pages: make `await assertUser()` (lib/auth.ts) its first statement.",
      unseen: "Export a Server Action where it is defined, as an async function, so this rule can see that it calls assertUser().",
    },
  },
  create(context) {
    const startsWithAssertUser = (fn) => {
      if (!fn.async || fn.body.type !== "BlockStatement") return false
      const first = fn.body.body.find((statement) => !isDirective(statement, "use server"))
      const value =
        first?.type === "VariableDeclaration"
          ? first.declarations[0]?.init
          : first?.type === "ExpressionStatement"
            ? first.expression
            : null
      return value?.type === "AwaitExpression" && calls(value, new Set(["assertUser"]))
    }
    const check = (fn, at = fn) => {
      if (!startsWithAssertUser(fn)) context.report({ node: at, messageId: "first" })
    }

    let wholeFile = false
    return {
      Program(node) {
        wholeFile = isDirective(node.body[0], "use server")
      },
      // A function that is an action on its own, inside any file.
      ":function"(node) {
        if (!wholeFile && node.body.type === "BlockStatement" && isDirective(node.body.body[0], "use server")) check(node)
      },
      ExportNamedDeclaration(node) {
        if (!wholeFile || node.exportKind === "type") return
        const declared = node.declaration
        if (!declared) return context.report({ node, messageId: "unseen" })
        if (declared.type === "FunctionDeclaration") return check(declared, declared.id)
        if (declared.type !== "VariableDeclaration") return
        for (const { id, init } of declared.declarations) {
          if (isFunction(init)) check(init, id)
          else context.report({ node: id, messageId: "unseen" })
        }
      },
      ExportDefaultDeclaration(node) {
        if (!wholeFile) return
        if (isFunction(node.declaration)) check(node.declaration)
        else context.report({ node, messageId: "unseen" })
      },
    }
  },
}

const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
const WHO = new Set(["withUser", "getCurrentUser", "assertUser"])

/* The proxy does not gate /api, so a Route Handler that does not ask who is
   calling is open to the world. The few that are meant to be are switched
   off by name in eslint.config.mjs, with the reason beside them. */
const routeIdentifiesCaller = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      open: "The proxy does not gate /api: {{method}} must find out who is calling (withUser from lib/api.ts, or getCurrentUser / assertUser from lib/auth.ts). If it is meant to be public, say so in eslint.config.mjs.",
      unseen: "Export {{method}} as a function defined here, so this rule can see that it finds out who is calling.",
    },
  },
  create(context) {
    const check = (method, fn, at) => {
      if (!isFunction(fn)) return context.report({ node: at, messageId: "unseen", data: { method } })
      if (!calls(fn.body, WHO)) context.report({ node: at, messageId: "open", data: { method } })
    }
    return {
      ExportNamedDeclaration(node) {
        const declared = node.declaration
        if (!declared) {
          for (const specifier of node.specifiers) {
            const method = specifier.exported.name
            if (METHODS.has(method)) context.report({ node: specifier, messageId: "unseen", data: { method } })
          }
          return
        }
        if (declared.type === "FunctionDeclaration" && METHODS.has(declared.id.name)) return check(declared.id.name, declared, declared.id)
        if (declared.type !== "VariableDeclaration") return
        for (const { id, init } of declared.declarations) {
          if (id.type === "Identifier" && METHODS.has(id.name)) check(id.name, init, id)
        }
      },
    }
  },
}

/* Which modules may be imported where. Each boundary is one row:

     from     a pattern the imported module's name must match
     names    only these imported names count (default: any)
     onlyIn   the files that may import it; everywhere else is an error
     notIn    or the reverse: the files that may not
     types    true when `import type` is always allowed
     message  what to do instead

   Files are matched as patterns against the path from the project root. */
const importBoundaries = {
  meta: {
    type: "problem",
    schema: [
      {
        type: "array",
        items: {
          type: "object",
          required: ["from", "message"],
          additionalProperties: false,
          properties: {
            from: { type: "string" },
            names: { type: "array", items: { type: "string" } },
            onlyIn: { type: "array", items: { type: "string" } },
            notIn: { type: "array", items: { type: "string" } },
            types: { type: "boolean" },
            message: { type: "string" },
          },
        },
      },
    ],
    messages: { crossed: "{{message}}" },
  },
  create(context) {
    const file = relative(context)
    const matches = (patterns) => patterns.some((pattern) => new RegExp(pattern).test(file))
    const rows = (context.options[0] ?? [])
      .filter((row) => (row.onlyIn ? !matches(row.onlyIn) : row.notIn ? matches(row.notIn) : true))
      .map((row) => ({ ...row, from: new RegExp(row.from) }))
    if (rows.length === 0) return {}

    const check = (node, source, names, typeOnly) => {
      if (typeof source !== "string") return
      for (const row of rows) {
        if (!row.from.test(source)) continue
        if (row.types && typeOnly) continue
        // `names` is null when everything is taken (import *, a bare import, import()).
        if (row.names && names && !names.some((name) => row.names.includes(name))) continue
        context.report({ node, messageId: "crossed", data: { message: row.message } })
      }
    }
    const imported = (specifier) => specifier.imported?.name ?? specifier.imported?.value

    return {
      ImportDeclaration(node) {
        const named = node.specifiers.filter((specifier) => specifier.type === "ImportSpecifier")
        const all = named.length !== node.specifiers.length || node.specifiers.length === 0
        const typeOnly = node.importKind === "type" || (!all && named.every((specifier) => specifier.importKind === "type"))
        check(
          node,
          node.source.value,
          all ? null : named.filter((specifier) => specifier.importKind !== "type" || node.importKind === "type").map(imported),
          typeOnly,
        )
      },
      ImportExpression(node) {
        check(node, node.source.value, null, false)
      },
      ExportNamedDeclaration(node) {
        if (node.source)
          check(
            node,
            node.source.value,
            node.specifiers.map((specifier) => specifier.local.name ?? specifier.local.value),
            node.exportKind === "type",
          )
      },
      ExportAllDeclaration(node) {
        check(node, node.source.value, null, node.exportKind === "type")
      },
    }
  },
}

const studio = {
  rules: {
    "server-action-asserts-user": serverActionAssertsUser,
    "route-identifies-caller": routeIdentifiesCaller,
    "import-boundaries": importBoundaries,
  },
}

export default studio
