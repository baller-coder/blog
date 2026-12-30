import MarkdownIt from "./markdown-it.esm.min.js";

const markdown = new MarkdownIt({ html: false });

// Resolve relative paths against a fixed HTTPS base, also in the Node tests.
markdown.validateLink = (href) => {
  try {
    const { protocol } = new URL(href, "https://preview.invalid/");
    return ["http:", "https:", "mailto:"].includes(protocol);
  } catch {
    return false;
  }
};

markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
  tokens[index].attrSet("target", "_blank");
  tokens[index].attrSet("rel", "noopener noreferrer");
  return renderer.renderToken(tokens, index, options);
};

// Typing or pasting a draft should never contact an image host.
markdown.renderer.rules.image = (tokens, index, options, env, renderer) => {
  const alt = renderer.renderInlineAsText(tokens[index].children, options, env);
  const label = alt ? "图片 · " + markdown.utils.escapeHtml(alt) : "图片";
  return `<span class="preview-image">〔${label}〕</span>`;
};

export function renderPreview(markdownSource) {
  return markdown.render(markdownSource);
}
