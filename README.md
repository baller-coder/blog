# 代码与旁注

用 Hugo 和 Ananke 构建的中文博客。文章以 Markdown 保存，站点提供按年归档、分类、标签和 RSS。

## 本地预览

使用 [Hugo 0.170.1](https://github.com/gohugoio/hugo/releases/tag/v0.170.1)。仓库内包含 [Ananke 2.13.0](https://github.com/gohugo-ananke/ananke/releases/tag/v2.13.0) 的运行文件和许可证。一处主题调整让纯 CSS 直接进入 Hugo 的压缩流程，无需额外安装 Dart Sass。

```powershell
hugo server --buildDrafts
```

访问 [本地博客](http://localhost:1313/) 或 [首篇文章](http://localhost:1313/posts/keep-a-debugging-log/)。

新增文章时运行 `hugo new content posts/your-post.md`。编辑 `content/posts/your-post.md`，发布前将 `draft` 改为 `false`。运行 `hugo --minify` 可生成 `public/`。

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

构建脚本默认使用 Cloudflare 提供的 `CF_PAGES_URL` 生成 RSS、站点地图和规范网址。获得稳定的 `*.pages.dev` 地址后，可在生产环境设置 `SITE_URL` 为该地址。绑定自定义域名后可把它更新为自定义域名，并重新部署。预览环境可留空，让每个预览使用自己的地址。

首次部署完成后，打开站点首页、`/posts/keep-a-debugging-log/` 和 `/index.xml`。后续推送到 `main` 会触发生产构建，可在 **Deployments** 中核对 Git 提交与部署状态。 [Cloudflare 的 Hugo 发布指南](https://developers.cloudflare.com/pages/framework-guides/deploy-a-hugo-site/) · [Pages Git 集成](https://developers.cloudflare.com/pages/get-started/git-integration/)
