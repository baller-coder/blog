// TOML basic strings share JSON's escapes, but also require DEL to be escaped.
function quote(value) {
  if (typeof value !== "string" || /[\uD800-\uDFFF]/u.test(value)) {
    throw new Error("文章字段含有无效字符，请检查标题、分类和标签。");
  }
  return JSON.stringify(value).replace(/\x7f/g, "\\u007f");
}

function list(values) {
  if (!Array.isArray(values)) throw new Error("分类和标签必须是列表。");
  return "[" + values.map(quote).join(", ") + "]";
}

function unsupported() {
  throw new Error("无法安全修改这篇文章的头部，请在 GitHub 中编辑或改用单行 TOML 字段。");
}

// Skip quoted strings before looking for a trailing comment. Reject multiline
// values even on unrelated fields so their contents cannot look like keys.
function commentSuffix(value) {
  let depth = 0;
  let end = value.length;
  for (const part of value.matchAll(/"""|'''|"(?:\\.|[^"\\])*"|'[^']*'|[\[\]{}#'"]/gs)) {
    const token = part[0];
    if (token === "#") {
      end = part.index;
      break;
    }
    if (token === "[" || token === "{") depth++;
    else if (token === "]" || token === "}") depth--;
    else if (token.length === 1 || token === '"""' || token === "'''") unsupported();
  }
  const content = value.slice(0, end).trimEnd();
  if (depth || !content) unsupported();
  return value.slice(content.length);
}

function updateHeader(original, fields) {
  const lines = original.split(/\r?\n/);
  const end = lines.findIndex((line, i) => i > 0 && /^\+\+\+[ \t]*$/.test(line));
  if (!/^\uFEFF?\+\+\+[ \t]*$/.test(lines[0]) || end < 1) unsupported();

  let rootEnd = end;
  const changed = new Set();
  for (let i = 1; i < end; i++) {
    if (/^\s*(#|$)/.test(lines[i])) continue;
    const table = /^\s*\[{1,2}\s*([\w-]+)(?:\s*\.\s*[\w-]+)*\s*\]{1,2}\s*(?:#.*)?$/.exec(lines[i]);
    if (table) {
      if (Object.hasOwn(fields, table[1].toLowerCase())) unsupported();
      rootEnd = Math.min(rootEnd, i);
      continue;
    }
    const match = /^([ \t]*([\w-]+)[ \t]*=[ \t]*)(.+)$/s.exec(lines[i]);
    if (!match) unsupported();
    const [, prefix, key, value] = match;
    const suffix = commentSuffix(value);
    const name = key.toLowerCase();
    if (i >= rootEnd || !Object.hasOwn(fields, name)) continue;
    if (changed.has(name)) unsupported();
    lines[i] = prefix + fields[name] + suffix;
    changed.add(name);
  }
  const missing = Object.keys(fields).filter(key => !changed.has(key));
  return [
    ...lines.slice(0, rootEnd),
    ...missing.map(key => key + " = " + fields[key]),
    ...lines.slice(rootEnd, end + 1),
  ];
}

export function buildPost({ title, categories, tags, body, original }) {
  if (original !== null && typeof original !== "string") unsupported();
  if (typeof body !== "string") throw new Error("文章正文应为 Markdown 文本。");
  const fields = { title: quote(title), categories: list(categories), tags: list(tags) };
  const header = original === null ? [
    "+++",
    "title = " + fields.title,
    // Use the same calendar day as the site's Asia/Shanghai setting.
    "date = " + new Date(Date.now() + 8 * 3600000).toISOString().replace("Z", "+08:00"),
    "draft = false",
    "categories = " + fields.categories,
    "tags = " + fields.tags,
    "+++",
  ] : updateHeader(original, fields);

  const newline = original?.includes("\r\n") ? "\r\n" : "\n";
  const text = body.replace(/\r\n?/g, "\n");
  if (!text.startsWith("\n")) header.push("");
  const source = [...header, text].join("\n");
  return (source.endsWith("\n") ? source : source + "\n").replace(/\n/g, newline);
}
