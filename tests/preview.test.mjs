import assert from "node:assert/strict";
import test from "node:test";
import { renderPreview } from "../assets/editor/preview.js";

test("previews Chinese blog prose, lists, quotes and literal code", () => {
  const html = renderPreview([
    "## 调试笔记", "", "> **观察** 与 *猜测*，记录 `CSV`。",
    "", "- 一", "- 二", "", "1. 三", "", "```js", "a < b && c", "```",
  ].join("\n"));
  for (const markup of ["<h2>调试笔记</h2>", "<blockquote>", "<strong>观察</strong>",
    "<em>猜测</em>", "<code>CSV</code>", "<ul>", "<li>一</li>", "<ol>",
    '<pre><code class="language-js">a &lt; b &amp;&amp; c']) {
    assert.ok(html.includes(markup), markup);
  }
});

test("safe links keep the editor open without leaking its URL to the destination", () => {
  for (const url of ["/posts/", "../about/", "#topic", "https://example.org", "mailto:me@example.org"]) {
    const html = renderPreview(`[链接](${url})`);
    assert.ok(html.includes(`href="${url}"`));
    assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  }
});

test("rejects active and local file links, even with character references", () => {
  for (const url of ["javascript:alert(1)", "JaVaScRiPt&colon;alert(1)", "vbscript:foo",
    "data:image/png;base64,AA", "data:text/html;base64,AA", "file:///some/file", "blob:https://example.org/test"]) {
    assert.doesNotMatch(renderPreview(`[链接](${url})`), /<a\b/, url);
  }
});

test("HTML and image captions are text, and image URLs are never fetched", () => {
  const html = renderPreview([
    "<script>alert(1)</script>", "", "<img src=x onerror=alert(1)>",
    "", "![**云** <svg onload=alert(1)>](https://image.example/test.png)", "", "![](/image.jpg)",
  ].join("\n"));
  assert.doesNotMatch(html, /<(?:script|svg|img)\b|image\.example|image\.jpg/i);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /〔图片 · 云 &lt;svg/);
  assert.match(html, /〔图片〕/);
});
