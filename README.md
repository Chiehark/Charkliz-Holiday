<h1 align="center">Charkliz Holiday</h1>

<p align="center">
  从 2023 年 12 月 27 日开始，Chiehark 写给 Charkliz 的回忆手账。
</p>

<p align="center">
  <a href="https://charkliz.com/"><strong>打开手账</strong></a>　·　
  <a href="https://charkliz.com/#memories">时光长卷</a>　·　
  <a href="https://charkliz.com/#albums">历年纪念册</a>
</p>

[![三周年的冬日礼物。喜拿在雪夜拆开礼物，身旁是小熊、圣诞树和亮着灯的小屋。点击翻开第一册。](docs/winter-2026.jpg)](https://charkliz.com/2026/)

> “下次有什么小事想告诉我，哪怕只是发现了一支新口味的甜筒，也一定要来找我。我还想听你讲好多年。”

## 第一册 · 三周年的冬日礼物

从生日那天的第一块蛋糕，到新年夜的第一束烟花。点书签可以直接读那天的祝福，读完再回到往年的同一页。

| 书签 | 这一页留给你 |
| --- | --- |
| [12.21　生日](https://charkliz.com/2026/#birthday) | 吹灭蜡烛，许一个只属于你自己的愿望。 |
| [12.25　圣诞节](https://charkliz.com/2026/#christmas) | 点亮圣诞树，找找藏在树上的小猫。 |
| [12.27　恋爱纪念日](https://charkliz.com/2026/#anniversary) | 收下这个拥抱，再翻翻第一年和第二年的冬天。 |
| [01.01　元旦](https://charkliz.com/2026/#new-year) | 放一束烟花，读读新的一年我想和你做的事。 |

想从头读，就顺着[两个人的故事](https://charkliz.com/)往下滑。首页每天按北京时间更新相恋天数。右上角的信封里，藏着上面那封信的全文。

## 在本地打开

[![GitHub Actions 构建和三浏览器测试](https://github.com/Chiehark/Charkliz-Holiday/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Chiehark/Charkliz-Holiday/actions/workflows/ci.yml)

准备好 Git、Node.js **22.12.0 或更新版本**和 npm。预览只需要以下四步。

```sh
git clone https://github.com/Chiehark/Charkliz-Holiday.git
cd Charkliz-Holiday
npm ci
npm start
```

打开 [127.0.0.1:4173](http://127.0.0.1:4173/)。修改内容后重新运行 `npm start`。只想检查手账数据，可以运行 `npm run test:content`，无需安装浏览器。

| 命令 | 用途 |
| --- | --- |
| `npm run build` | 将故事和纪念册生成为 `dist/` 下的静态页面 |
| `npm test` | 构建并检查日期、链接、资源、交互与无障碍，默认调用本机 Chrome |
| `npm run bench` | 测量首页冷加载、书签定位和文件体积 |
| `npm run bench:bookmarks` | 比较正常动效和减少动效时，点击书签后等多久能读到祝福 |

没有 Chrome 时可使用 [Playwright 浏览器](CONTRIBUTING.md#本地测试)。自动检查覆盖 Chromium、Firefox 和 WebKit，发布到 Cloudflare 由维护者单独执行。

## 续写手账

- **添一段回忆**　编辑 [content/story.json](content/story.json)。已有条目的 `id` 决定分享链接，补写往事时保留原标识。
- **开一本新册**　在 [content/albums](content/albums) 增加按年份命名的 JSON。首页自动指向最新一册，往年地址继续有效。参见[第四周年示例与字段说明](docs/maintaining.md#新增年度纪念册)。
- **调整阅读体验**　[构建程序](src/build.mjs) 生成完整的 HTML。字体、图标和插画随站提供，关闭 JavaScript 仍可阅读正文和信件。飘雪可以手动关闭，也会跟随系统的减少动效偏好。

[维护与发布](docs/maintaining.md) · [验证记录](VERIFY.md) · [贡献指南](CONTRIBUTING.md) · [社区准则](CODE_OF_CONDUCT.md) · [私密报告](SECURITY.md)

## 许可与隐私

代码以 [MIT](LICENSE) 许可开源。公开回忆经过挑选与改写，原始记录不随项目分发。个人文字、插画、喜拿形象、字体和图标的使用范围见[素材说明](NOTICE.md)。改编时请换成自己有权公开的内容。

Cinnamoroll © SANRIO。本项目为个人纪念作品。
