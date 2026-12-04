#!/usr/bin/env node
/**
 * 从 proto/arch/v1/*.proto 自动派生 Draft 2020-12 JSON Schema。
 * 以 Proto 为唯一真理源，避免重复手写结构定义。
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const OUT_DIR = resolve(ROOT, "schemas");

const raw = execFileSync("npx", ["buf", "build", "-o", "-#format=json"], {
  cwd: ROOT,
  encoding: "utf8",
  maxBuffer: 16 * 1024 * 1024,
});
const descriptorSet = JSON.parse(raw);

const messages = new Map();
const enums = new Map();
const comments = new Map();

for (const file of descriptorSet.file ?? []) {
  const pkg = file.package ? `.${file.package}` : "";
  const fileComments = new Map();
  for (const loc of file.sourceCodeInfo?.location ?? []) {
    const text = (loc.leadingComments || loc.trailingComments || "").trim();
    if (text && loc.path) fileComments.set(loc.path.join(","), cleanComment(text));
  }
  (file.messageType ?? []).forEach((msg, i) => {
    const fullName = `${pkg}.${msg.name}`;
    messages.set(fullName, msg);
    const desc = fileComments.get(`4,${i}`);
    if (desc) comments.set(fullName, desc);
    (msg.field ?? []).forEach((field, j) => {
      const fDesc = fileComments.get(`4,${i},2,${j}`);
      if (fDesc) comments.set(`${fullName}.${field.name}`, fDesc);
    });
  });
  (file.enumType ?? []).forEach((en, i) => {
    const fullName = `${pkg}.${en.name}`;
    enums.set(fullName, en);
    const desc = fileComments.get(`5,${i}`);
    if (desc) comments.set(fullName, desc);
  });
}

function cleanComment(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" ");
}

function scalarSchema(type) {
  switch (type) {
    case "TYPE_STRING":
      return { type: "string" };
    case "TYPE_BOOL":
      return { type: "boolean" };
    case "TYPE_UINT32":
    case "TYPE_INT32":
    case "TYPE_SINT32":
      return { type: "integer", minimum: type === "TYPE_UINT32" ? 0 : undefined };
    case "TYPE_FLOAT":
    case "TYPE_DOUBLE":
      return { type: "number" };
    default:
      return { type: "string" };
  }
}

function buildSchema(rootFullName, title) {
  const defs = {};
  const visited = new Set();

  function refName(fullName) {
    return fullName.slice(fullName.lastIndexOf(".") + 1);
  }

  function ensureType(fullName) {
    const name = refName(fullName);
    if (visited.has(fullName)) return { $ref: `#/$defs/${name}` };
    visited.add(fullName);

    if (enums.has(fullName)) {
      const en = enums.get(fullName);
      const values = (en.value ?? []).map((v) => v.name);
      defs[name] = {
        type: "string",
        enum: values,
        ...(comments.has(fullName) ? { description: comments.get(fullName) } : {}),
      };
      return { $ref: `#/$defs/${name}` };
    }

    if (messages.has(fullName)) {
      defs[name] = buildMessageObject(fullName);
      return { $ref: `#/$defs/${name}` };
    }

    return { type: "object" };
  }

  function buildMessageObject(fullName) {
    const msg = messages.get(fullName);
    const properties = {};
    for (const field of msg.field ?? []) {
      const key = field.jsonName || field.name;
      let itemSchema;
      if (field.type === "TYPE_MESSAGE" || field.type === "TYPE_ENUM") {
        itemSchema = ensureType(field.typeName);
      } else {
        itemSchema = scalarSchema(field.type);
      }
      const fieldDesc = comments.get(`${fullName}.${field.name}`);
      const schema =
        field.label === "LABEL_REPEATED" ? { type: "array", items: itemSchema } : { ...itemSchema };
      if (fieldDesc) schema.description = fieldDesc;
      properties[key] = schema;
    }
    return {
      type: "object",
      additionalProperties: false,
      ...(comments.has(fullName) ? { description: comments.get(fullName) } : {}),
      properties,
    };
  }

  const rootObj = buildMessageObject(rootFullName);
  rootObj.properties = {
    $schema: { type: "string", description: "可选的 JSON Schema 引用地址。" },
    ...rootObj.properties,
  };
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title,
    ...rootObj,
    ...(Object.keys(defs).length ? { $defs: defs } : {}),
  };
}

mkdirSync(OUT_DIR, { recursive: true });
const TARGETS = [
  [".arch.v1.Diagram", "diagram.schema.json", "arch.v1.Diagram"],
  [".arch.v1.Explainer", "explainer.schema.json", "arch.v1.Explainer"],
  [".arch.v1.Migration", "migration.schema.json", "arch.v1.Migration"],
];

for (const [fullName, filename, title] of TARGETS) {
  const schema = buildSchema(fullName, title);
  writeFileSync(resolve(OUT_DIR, filename), `${JSON.stringify(schema, null, 2)}\n`, "utf8");
}
console.log(`Generated ${TARGETS.length} JSON schemas in schemas/`);
