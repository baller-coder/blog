# 代码与旁注

用 Hugo 和 Ananke 构建的中文博客。首页展示最新文章的全文和较早文章的摘要，支持站内搜索、目录跳转、按年归档、分类、标签和 RSS。

## 在浏览器里写文章

1. 在自己部署的 HTTPS 站点打开 **写文章**（`/editor/`），也可以点文章标题下方的 **编辑**。编辑器上方的下拉框可以切换文章。
2. 填写标题和 Markdown 正文。分类和标签用逗号分隔。新文章的网址后缀根据标题生成，可以在首次发布前修改。编辑旧文章会保留原来的地址和发布日期。
3. 桌面端默认分栏预览，手机端点 **预览**。输入后自动保存草稿，也可按 Ctrl+S 或 Command+S。每篇旧文和新文章各有一个草稿位，只保存在当前浏览器、当前站点。清除站点数据会删除草稿。
4. 点 **发布文章** 或 **发布修改**。在 [GitHub 创建细粒度访问令牌](https://github.com/settings/personal-access-tokens/new)，选择 **Only select repositories**，只勾选 `baller-coder/blog`，将仓库权限 **Contents** 设为 **Read and write**。设置合适的短期有效期。只在自己信任的站点发布弹窗中输入令牌。编辑器直接调用 GitHub API，每次发布都需要输入令牌，不在本地保存令牌。
5. 确认后会提交到 `main` 的 `content/posts/`。可以点 **查看提交** 核对内容。已启用 Git 集成的 Cloudflare Pages 完成自动部署后，刷新博客即可看到更新。如果 GitHub 上的原文已变化，发布会停止。先备份自己的修改，等部署完成后放弃旧草稿，重新打开最新版再合并。

公开访客可以试用编辑器。只有对目标仓库和分支有写入权限的人能发布。仓库和分支在 `hugo.toml` 的 `params.githubRepo` 和 `params.githubBranch` 配置。使用其他仓库时，请一并调整部署分支和令牌范围。

在线编辑支持 `content/posts/` 下单个 Markdown 文件和项目模板使用的单行 TOML 字段，单篇上限 1 MiB。编辑器会生成已发布文章的 Markdown 正文副本供浏览器读取。请勿在已发布文章中放私密内容。含 HTML 注释、Hugo 短代码或特殊头部格式的文章请在 GitHub 编辑。预览使用本地打包的 markdown-it，图片显示为替代文字，最终排版以 Hugo 为准。

## 本地预览

使用 [Hugo 0.170.1](https://github.com/gohugoio/hugo/releases/tag/v0.170.1)。仓库内包含 [Ananke 2.13.0](https://github.com/gohugo-ananke/ananke/releases/tag/v2.13.0) 的运行文件和许可证。一处主题调整让纯 CSS 直接进入 Hugo 的压缩流程，无需额外安装 Dart Sass。

```powershell
hugo server --buildDrafts
```

访问 [本地博客](http://localhost:1313/) 或 [首篇文章](http://localhost:1313/posts/keep-a-debugging-log/)。

新增文章时运行 `hugo new content posts/your-post.md`。编辑 `content/posts/your-post.md`，发布前将 `draft` 改为 `false`。运行 `hugo --minify` 可生成 `public/`。

运行 `node --test tests/*.test.mjs` 可用 Node.js 24 检查文章生成、Markdown 预览和 GitHub 提交逻辑。测试模拟网络请求，不会向仓库提交文章。站点构建本身不需要 Node.js。

## 连接 GitHub 和 Cloudflare Pages

1. 把本站源码推送到 GitHub 仓库的 `main` 分支。GitHub 仓库可设为私有。Cloudflare Pages 项目部署后会提供可访问的站点地址。
2. 在 Cloudflare 的 **Workers & Pages** 中创建 **Pages** 项目，选择 **Import an existing Git repository**。授权 Cloudflare 访问该 GitHub 仓库，然后选中仓库。
3. 按下表设置构建并部署。开启预览部署时，在预览环境也设置相同的 Hugo 版本。

| 设置 | 值 |
| --- | --- |
| 生产分支 | `main` |
| 框架预设 | Hugo |
| 根目录 | 仓库根目录（留空） |
| 构建命令 | `sh scripts/build-pages.sh` |
| 构建输出目录 | `public` |
| 环境变量 | `HUGO_VERSION=0.170.1` |

如果刚创建了空的 GitHub 仓库，可在本地项目目录配置远程仓库并推送。将下方地址替换为 GitHub 显示的仓库地址。

```powershell
git remote add origin https://github.com/OWNER/REPO.git
git push -u origin main
```

构建脚本从 Cloudflare 提供的 `CF_PAGES_URL` 获取地址。在 `main` 上，脚本会去掉每次构建的临时子域名，让 RSS、站点地图和规范网址始终指向稳定的 `*.pages.dev` 地址。绑定自定义域名后，在生产环境设置 `SITE_URL` 为该域名的完整 HTTPS 地址并重新部署。预览环境可留空，让每个预览使用自己的地址。

首次部署完成后，打开站点首页、`/posts/keep-a-debugging-log/` 和 `/index.xml`。后续推送到 `main` 会触发生产构建，可在 **Deployments** 中核对 Git 提交与部署状态。 [Cloudflare 的 Hugo 发布指南](https://developers.cloudflare.com/pages/framework-guides/deploy-a-hugo-site/) · [Pages Git 集成](https://developers.cloudflare.com/pages/get-started/git-integration/)
