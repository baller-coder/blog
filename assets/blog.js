const searchForm = document.querySelector(".blog-search form");
if (searchForm) {
  const input = searchForm.querySelector("input");
  const results = searchForm.nextElementSibling;
  let index, timer;
  async function search() {
    const query = input.value.trim().toLowerCase();
    results.replaceChildren();
    results.hidden = !query;
    if (!query) return;
    results.textContent = "搜索中…";
    let pages;
    try {
      index ??= fetch(searchForm.dataset.index).then(response => response.json());
      pages = await index;
    } catch {
      index = null;
      results.textContent = "暂时无法搜索，请稍后重试。";
      return;
    }
    if (query !== input.value.trim().toLowerCase()) return;
    const matches = pages.filter(p => (p.title + " " + p.text).toLowerCase().includes(query));
    results.textContent = matches.length ? "找到 " + matches.length + " 篇文章" : "未找到相关文章";
    for (const page of matches) {
      const link = document.createElement("a");
      link.href = page.url;
      link.textContent = page.title;
      results.append(link);
    }
  }
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(search, 160);
  });
  searchForm.addEventListener("submit", event => {
    event.preventDefault();
    clearTimeout(timer);
    search();
  });
}

if (navigator.clipboard) {
  document.querySelectorAll(".blog-prose pre > code").forEach(code => {
    const button = document.createElement("button");
    button.className = "copy-code";
    button.title = "复制代码";
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-live", "polite");
    const container = document.createElement("div");
    container.className = "code-block";
    const pre = code.parentElement;
    pre.replaceWith(container);
    container.append(pre, button);
    let timer;
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = "已复制";
      } catch {
        button.textContent = "请手动复制";
      }
      clearTimeout(timer);
      timer = setTimeout(() => button.textContent = "", 1800);
    };
  });
}
