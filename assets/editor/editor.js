import { renderPreview } from "./preview.js";
import { isValidSlug, publishPost, validateBody } from "./publish.js";

const $ = id => document.getElementById(id);
const { repo, branch } = document.querySelector(".editor").dataset;
const form = $("article-form");
const posts = $("posts");
const body = $("body");
const dialog = $("publish-dialog");
const bench = document.querySelector(".workbench");
const narrow = matchMedia("(max-width: 50rem)");
const inputs = ["title", "categories", "tags", "slug", "body"];
let slug = new URLSearchParams(location.search).get("post") || "";
let suggested = "";
let version = null;
let saved = true;
let ready = false;
let autosave, redraw;

function message(text = "", error = false, url, label) {
  const box = $("message");
  box.textContent = text;
  box.hidden = !text;
  box.classList.toggle("error", error);
  if (url) {
    const link = document.createElement("a");
    link.href = url;
    link.textContent = label;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    box.append(" ", link);
  }
}

function setView(view) {
  bench.dataset.view = view;
  for (const button of document.querySelectorAll(".views button")) {
    button.setAttribute("aria-pressed", button.dataset.view === view);
  }
  for (const button of document.querySelectorAll(".formats button")) {
    button.disabled = view === "preview";
  }
  if (view !== "write") preview();
}

function preview() {
  $("preview").innerHTML = renderPreview(body.value);
}

function update() {
  const title = $("title").value.trim().toLowerCase();
  if (!slug) {
    suggested = title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60).replace(/^-|-$/g, "");
    $("slug").placeholder = suggested || "根据标题生成";
  }
  $("count").textContent = Array.from(body.value.replace(/\s/g, "")).length + " 字";
  clearTimeout(redraw);
  if (bench.dataset.view !== "write") redraw = setTimeout(preview, 120);
}

function draftKey() {
  return ["blog-draft", repo, branch, slug || "_new"].join(":");
}

function saveDraft() {
  clearTimeout(autosave);
  if (!ready) return;
  const data = Object.fromEntries(inputs.map(id => [id, $(id).value]));
  try {
    localStorage.setItem(draftKey(), JSON.stringify({data, version}));
    saved = true;
    $("discard").hidden = false;
    $("draft-status").textContent = "草稿已保存到本机 · " + new Date().toLocaleTimeString("zh-CN");
  } catch {
    $("draft-status").textContent = "无法保存草稿，请先复制正文备份";
  }
}

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(draftKey()));
  } catch {
    $("draft-status").textContent = "无法读取本机草稿";
    return null;
  }
}

function loadValues(values) {
  for (const id of inputs) {
    const value = values[id] ?? "";
    $(id).value = Array.isArray(value) ? value.join("，") : value;
  }
}

function enableEditing() {
  $("mode").textContent = slug ? "编辑文章" : "写文章";
  $("publish").textContent = slug ? "发布修改" : "发布文章";
  $("slug").readOnly = Boolean(slug);
  $("fields").disabled = $("publish").disabled = $("save").disabled = false;
  ready = true;
  update();
}

async function init() {
  $("save").disabled = true;
  setView(narrow.matches ? "write" : "split");
  posts.value = slug;
  const option = posts.selectedOptions[0];
  if (slug && !option) {
    message("未在当前站点找到这篇文章，请检查网址或等待部署完成。", true);
    return;
  }
  if (slug) {
    const path = option.dataset.path.replaceAll("\\", "/").split("/").map(encodeURIComponent).join("/");
    const edit = "https://github.com/" + repo + "/edit/" + encodeURIComponent(branch) + "/content/" + path;
    if (!option.dataset.src || !isValidSlug(slug)) {
      message("这篇文章使用了特殊格式，请直接在仓库中编辑。", true, edit, "前往 GitHub ↗");
      return;
    }
    try {
      const res = await fetch(option.dataset.src);
      if (!res.ok) throw new Error();
      const data = await res.json();
      version = data.version;
      loadValues({...data, slug, body: data.body.replace(/^\r?\n/, "")});
    } catch {
      message("无法加载文章，请刷新页面重试。", true, edit, "前往 GitHub ↗");
      return;
    }
  }
  const draft = readDraft();
  if (draft?.data) {
    $("discard").hidden = false;
    if (draft.version !== version) {
      message("草稿对应的原文已经更新。请先复制需要保留的内容，再放弃旧草稿并合并修改。", true);
      version = draft.version;
    }
    loadValues(draft.data);
    $("draft-status").textContent = "已恢复本机草稿";
  }
  enableEditing();
}

function change() {
  saved = false;
  message();
  update();
  $("draft-status").textContent = "正在保存…";
  clearTimeout(autosave);
  autosave = setTimeout(saveDraft, 500);
}

form.addEventListener("input", change);
$("save").onclick = saveDraft;
$("discard").onclick = () => {
  if (!confirm("放弃这篇文章的本机草稿？尚未发布的修改将丢失。")) return;
  clearTimeout(autosave);
  try {
    localStorage.removeItem(draftKey());
    saved = true;
    location.reload();
  } catch {
    message("无法删除本机草稿，请检查浏览器的存储设置。", true);
  }
};
window.addEventListener("beforeunload", event => {
  if (!saved) saveDraft();
  if (!saved) {
    event.preventDefault();
    event.returnValue = true;
  }
});
window.addEventListener("pagehide", () => {
  $("token").value = "";
  if (!saved) saveDraft();
});
posts.onchange = () => {
  location.search = posts.value ? "?post=" + encodeURIComponent(posts.value) : "";
};
narrow.onchange = () => setView(narrow.matches ? "write" : "split");
for (const button of document.querySelectorAll(".views button")) {
  button.onclick = () => setView(button.dataset.view);
}

const formats = {
  heading: ["## ", "", "小标题"],
  bold: ["**", "**", "加粗文字"],
  italic: ["*", "*", "斜体文字"],
  quote: ["> ", "", "引用文字"],
  list: ["- ", "", "列表项"],
  link: ["[", "](https://)", "链接文字"],
  code: ["```\n", "\n```", "代码"]
};

function format(action) {
  const start = body.selectionStart, end = body.selectionEnd;
  let [prefix, suffix, placeholder] = formats[action];
  if (["heading", "quote", "list", "code"].includes(action) && start && body.value[start-1] !== "\n") {
    prefix = "\n" + prefix;
  }
  const text = body.value.slice(start, end) || placeholder;
  body.setRangeText(prefix + text + suffix, start, end);
  body.focus();
  body.setSelectionRange(start + prefix.length, start + prefix.length + text.length);
  change();
}

for (const button of document.querySelectorAll(".formats button")) {
  button.onclick = () => format(button.dataset.action);
}
form.onkeydown = event => {
  if (!event.ctrlKey && !event.metaKey) return;
  const key = event.key.toLowerCase();
  if (key === "s") {
    event.preventDefault();
    saveDraft();
  } else if (event.target === body && (key === "b" || key === "i")) {
    event.preventDefault();
    format(key === "b" ? "bold" : "italic");
  }
};

function terms(id) {
  return [...new Set($(id).value.split(/[,，、]/).map(s => s.trim()).filter(Boolean))];
}

function filename() {
  return slug || ($("slug").value.trim() || suggested).toLowerCase();
}

body.oninvalid = () => {
  if (bench.dataset.view === "preview") setView("write");
};
form.onsubmit = event => {
  event.preventDefault();
  if (!ready) return;
  if (!window.isSecureContext) {
    message("请通过 HTTPS 访问本站后再发布。", true);
    return;
  }
  if (!$("title").value.trim() || !body.value.trim()) {
    message("请填写文章标题和正文。", true);
    return;
  }
  try {
    validateBody(body.value);
  } catch (error) {
    message(error.message, true);
    return;
  }
  if (!isValidSlug(filename()) || (!slug && Array.from(posts.options).some(o => o.value.toLowerCase() === filename()))) {
    message("请更换网址后缀。可用中英文、数字、连字符和下划线，不能重名或使用 index。", true);
    $("slug").focus();
    return;
  }
  if (!saved) saveDraft();
  $("target-path").textContent = "content/posts/" + filename() + ".md";
  $("publish-error").hidden = true;
  $("dialog-title").textContent = slug ? "更新 GitHub 上的文章" : "发布到 GitHub";
  dialog.showModal();
};
$("cancel").onclick = () => dialog.close();
dialog.oncancel = event => { if ($("confirm").disabled) event.preventDefault(); };
dialog.onclose = () => { $("token").value = ""; };

$("publish-form").onsubmit = async event => {
  event.preventDefault();
  if ($("confirm").disabled) return;
  const token = $("token").value.trim();
  $("token").value = "";
  $("token").disabled = $("confirm").disabled = $("cancel").disabled = true;
  $("confirm").textContent = "提交中…";
  $("publish-error").hidden = true;
  try {
    const post = {title: $("title").value.trim(), categories: terms("categories"), tags: terms("tags"), body: body.value};
    const result = await publishPost({repo, branch, slug: filename(), post, version, token});
    clearTimeout(autosave);
    try { localStorage.removeItem(draftKey()); } catch {}
    saved = true;
    version = result.version;
    if (!slug) {
      slug = filename();
      $("slug").value = slug;
      posts.add(new Option(post.title, slug));
      posts.value = slug;
      history.replaceState(null, "", "?post=" + encodeURIComponent(slug));
    }
    posts.selectedOptions[0].textContent = post.title;
    enableEditing();
    $("discard").hidden = true;
    $("draft-status").textContent = "已提交到 GitHub";
    dialog.close();
    message("已提交到 GitHub。站点部署完成后即可看到更新。", false, result.url, "查看提交 ↗");
  } catch (error) {
    $("publish-error").textContent = error.message;
    $("publish-error").hidden = false;
  } finally {
    $("token").disabled = $("confirm").disabled = $("cancel").disabled = false;
    $("confirm").textContent = "确认发布";
    if (dialog.open) $("token").focus();
  }
};

init();
