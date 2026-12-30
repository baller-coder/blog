import { buildPost } from "./document.js";

const utf8 = new TextEncoder();

export function isValidSlug(value) {
  return typeof value === "string" &&
    /^[\p{L}\p{N}][\p{L}\p{N}_-]{0,99}$/u.test(value) &&
    !/^index$/i.test(value) && utf8.encode(value).length <= 252;
}

export function validateBody(body) {
  if (/<!--|\{\{[<%]/.test(body)) {
    throw new Error("正文含有 HTML 注释或 Hugo 短代码。请移除这些标记，或在 GitHub 中编辑。");
  }
}

function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function readFile(file) {
  if (file?.type !== "file" || !file.sha || file.encoding !== "base64" || !file.content) {
    throw new Error("无法核对 GitHub 上的原文，请检查文章格式和大小。");
  }
  try {
    const bytes = Uint8Array.from(atob(file.content), c => c.charCodeAt(0));
    return new TextDecoder("utf-8", {fatal: true}).decode(bytes);
  } catch {
    throw new Error("GitHub 上的文章无法读取，请检查文件是否为 UTF-8。");
  }
}

// Hugo includes only this version identifier, never the private front matter.
export async function versionOf(text) {
  const bytes = utf8.encode(text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n"));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

const messages = {
  401: "GitHub 令牌无效或已过期，请重新输入。",
  403: "GitHub 拒绝访问，请检查仓库内容读写权限或稍后重试。",
  404: "找不到仓库、分支或原文，请确认地址和访问权限。",
  409: "提交冲突，请先核对 GitHub 上的最新版本。",
  422: "GitHub 未接受提交，请检查文件名是否重复和分支设置。",
  429: "请求过于频繁，请稍后重试。"
};

async function request(url, token, body) {
  let response;
  try {
    response = await fetch(url, {
      method: body ? "PUT" : "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        ...(body && {"Content-Type": "application/json"})
      },
      body: body && JSON.stringify(body),
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout?.(30000)
    });
  } catch {
    throw new Error("无法连接 GitHub，请检查网络和仓库的最新提交后重试。");
  }
  if (!response.ok) throw new Error(messages[response.status] || `GitHub 请求失败（${response.status}），请稍后重试。`);
  try {
    return await response.json();
  } catch {
    throw new Error("未收到完整的 GitHub 响应，请核对仓库的最新提交。");
  }
}

export async function publishPost({repo, branch, slug, token, post, version}) {
  if (typeof repo !== "string" || !/^[\w-]+\/(?!\.{1,2}$)[\w.-]+$/.test(repo) ||
      typeof branch !== "string" || !branch.trim()) {
    throw new Error("请检查 GitHub 仓库和分支设置。");
  }
  if (!isValidSlug(slug)) throw new Error("文章文件名无效，请更换文件名。");
  if (typeof token !== "string" || !/^\S+$/.test(token.trim())) throw new Error("请输入有效的 GitHub 令牌。");
  if (!post?.title?.trim() || !post?.body?.trim()) throw new Error("请先填写标题和正文。");
  validateBody(post.body);

  const url = `https://api.github.com/repos/${repo}/contents/content/posts/${encodeURIComponent(slug)}.md`;
  const update = version !== null;
  let original = null;
  const body = {
    message: `${update ? "更新" : "发布"}文章 ${slug}.md`,
    branch
  };
  // 新建不带 sha，GitHub 会拒绝覆盖同名文件。更新时还要防止部署版本已经过时。
  if (update) {
    if (!version) throw new Error("缺少原文，无法安全更新文章。");
    const file = await request(`${url}?ref=${encodeURIComponent(branch)}`, token.trim());
    original = readFile(file);
    if (await versionOf(original) !== version) {
      throw new Error("GitHub 上的原文已更改，请先核对最新版本再发布。");
    }
    body.sha = file.sha;
  }
  const source = buildPost({...post, original});
  const bytes = utf8.encode(source);
  if (bytes.length > 1024 * 1024) throw new Error("文章超过 1 MiB，无法在线发布。");
  body.content = toBase64(bytes);
  const result = await request(url, token.trim(), body);
  const sha = result?.commit?.sha;
  if (!/^[a-f0-9]{40,64}$/i.test(sha)) {
    throw new Error("无法确认提交结果，请核对 GitHub 上的最新提交。");
  }
  return {url: `https://github.com/${repo}/commit/${sha}`, version: await versionOf(source)};
}
