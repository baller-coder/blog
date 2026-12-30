import {test} from "node:test";
import assert from "node:assert/strict";
import {publishPost, versionOf} from "../assets/editor/publish.js";

const post = {
  repo: "baller-coder/blog", branch: "main", slug: "我的-note_2",
  token: "mock-token", version: null, post: {title: "笔记", categories: [], tags: [], body: "正文 📝\n"}
};
const fileURL = "https://api.github.com/repos/baller-coder/blog/contents/content/posts/" +
  encodeURIComponent(post.slug) + ".md";
const commit = {sha: "a".repeat(40)};
const original = "+++\ntitle = '笔记'\ndescription = '原摘要'\n+++\n\n原文\n";
const version = await versionOf(original);
const file = {
  type: "file", sha: "b".repeat(40), encoding: "base64",
  content: Buffer.from(original.replaceAll("\n", "\r\n")).toString("base64")
};

test("新建以 UTF-8 编码中文和长正文，且不覆盖同名文件", async t => {
  const article = {...post.post, body: post.post.body.repeat(500)};
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({commit}, {status: 201}));
  const result = await publishPost({...post, post: article});
  assert.equal(result.url, `https://github.com/${post.repo}/commit/${commit.sha}`);
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, fileURL);
  assert.equal(options.method, "PUT");
  assert.equal(options.headers.Authorization, "Bearer mock-token");
  assert.equal(options.redirect, "error");
  assert.equal(options.credentials, "omit");
  assert.ok(!options.body.includes(post.token));
  const body = JSON.parse(options.body);
  assert.equal(body.branch, "main");
  const source = Buffer.from(body.content, "base64").toString();
  assert.ok(source.endsWith(article.body));
  assert.equal(result.version, await versionOf(source));
  assert.ok(!("sha" in body));
});

test("更新核对原文时容忍 CRLF，并使用刚读取的 sha", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async (_, options) =>
    Response.json(options.method === "GET" ? file : {commit}));
  await publishPost({...post, branch: "blog/main", version});
  assert.equal(fetch.mock.callCount(), 2);
  const [get, put] = fetch.mock.calls.map(call => call.arguments);
  assert.equal(get[0], fileURL + "?ref=blog%2Fmain");
  assert.equal(get[1].cache, "no-store");
  assert.equal(put[0], fileURL);
  assert.equal(JSON.parse(put[1].body).sha, file.sha);
  assert.equal(JSON.parse(put[1].body).branch, "blog/main");
  const source = Buffer.from(JSON.parse(put[1].body).content, "base64").toString();
  assert.match(source, /description = '原摘要'/);
  assert.match(source, /正文 📝/);
});

test("远端已有新内容或原文缺失时不提交", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(file));
  await assert.rejects(publishPost({...post, version: version + "!"}), /原文已更改/);
  await assert.rejects(publishPost({...post, version: undefined}), /缺少原文/);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(fetch.mock.calls[0].arguments[1].method, "GET");
});

test("异常路径、空令牌、空内容和超大文章不发送请求", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({commit}));
  for (const invalid of [
    {repo: "foo/.."}, {repo: "x/y?redirect=p"}, {branch: ""}, {slug: "../file"},
    {slug: "index"}, {slug: "_index"}, {slug: "a%2Fb"}, {token: "  "}, {post: null},
    {post: {...post.post, body: "中".repeat(350000)}},
    {post: {...post.post, body: "{{< unknown >}}"}},
    {post: {...post.post, body: "<!-- private -->"}}
  ]) await assert.rejects(publishPost({...post, ...invalid}));
  assert.equal(fetch.mock.callCount(), 0);
});

test("GitHub 鉴权、冲突、网络错误提供中文提示，不回显凭据", async t => {
  let status;
  t.mock.method(globalThis, "fetch", async () => {
    if (!status) throw new Error(post.token);
    return new Response(post.token, {status});
  });
  for (const [code, message] of [
    [401, /令牌/], [403, /权限/], [404, /找不到/], [409, /冲突/], [422, /重复/], [0, /网络/]
  ]) {
    status = code;
    await assert.rejects(publishPost(post), error =>
      message.test(error.message) && !error.message.includes(post.token));
  }
});
