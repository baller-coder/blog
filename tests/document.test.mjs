import test from "node:test";
import assert from "node:assert/strict";
import { buildPost } from "../assets/editor/document.js";

const fields = {
  title: "读书笔记", slug: "reading", categories: ["阅读"], tags: ["随笔", "书摘"],
  body: "第一段  \n下一行。\n\n+++\n\n第二段。", original: null,
};

test("新文章包含站点时区的发布时间，可重复打开编辑", () => {
  const before = Date.now();
  const original = buildPost(fields);
  const date = original.match(/^date = (.+\+08:00)$/m)[1];
  assert.ok(Date.parse(date) >= before && Date.parse(date) <= Date.now());
  assert.equal(original, [
    "+++", 'title = "读书笔记"', "date = " + date, "draft = false",
    'categories = ["阅读"]', 'tags = ["随笔", "书摘"]', "+++", "", fields.body, "",
  ].join("\n"));
  assert.equal(buildPost({ ...fields, original }), original);
});

test("字段中的引号、换行和控制符不会插入其他元数据", () => {
  const title = '特殊 "标题" \\ # 😀\x7f\n+++\ndraft = true';
  const tags = ["撇号'", '"', "跳\n行", "C#"];
  const original = buildPost({ ...fields, title, tags });
  assert.equal(JSON.parse(original.match(/^title = (.+)$/m)[1]), title);
  assert.deepEqual(JSON.parse(original.match(/^tags = (.+)$/m)[1]), tags);
  assert.doesNotMatch(original, /\x7f|^draft = true/m);
  assert.ok(buildPost({ ...fields, original }).includes('title = "读书笔记"'));
});

test("更新保留日期、描述、草稿状态、其他字段、注释和换行符", () => {
  const original = [
    "\uFEFF+++", "# 作者注释", "title = '原题 #1' # 题目",
    "date = 2026-11-27T00:00:00+08:00", "draft = true",
    "description = '简短 [描述]'", "aliases = ['/one/', '/two/']",
    "categories = []", 'tags=["#号", "带\\\"引号"]  # 标签', "+++", "", "原文",
  ].join("\r\n");
  const edited = buildPost({ ...fields, body: "\n新内容\n", original });
  assert.equal(edited, original
    .replace("'原题 #1'", '"读书笔记"')
    .replace("categories = []", 'categories = ["阅读"]')
    .replace(/^tags=.+# 标签/m, 'tags=["随笔", "书摘"]  # 标签')
    .replace("原文", "新内容\r\n"));
});

test("缺失字段会加到根级，保留嵌套的同名字段", () => {
  const original = "+++\ntitle='旧题'\n[params]\ntitle='附注'\n+++\n旧内容";
  const edited = buildPost({ ...fields, categories: [], tags: [], original });
  assert.ok(edited.includes("categories = []\ntags = []\n[params]\ntitle='附注'\n+++"));
});

test("遇到无法无损编辑的头部停止生成", () => {
  for (const original of [
    "---\ntitle: 旧标题\n---", "+++\ntitle = '无结束标记'",
    "+++\ntags = [\n  '标签',\n]\n+++", '+++\ndescription = """\n+++\n"""\n+++',
    "+++\nTitle='一'\ntitle='二'\n+++", "+++\n'quoted key' = 'value'\n+++",
    "+++\n[tags]\ncustom = '内容'\n+++",
  ]) {
    assert.throws(() => buildPost({ ...fields, original }), /无法安全修改/);
  }
});
