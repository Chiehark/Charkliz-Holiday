# 一起维护这本手账

欢迎改进小屏阅读、键盘操作、动效、构建流程和文档。这里记录的是两个人的真实故事。复现问题时请用虚构的名字和内容，不要附上聊天备份或未脱敏的截图。

- 遇到问题，使用[问题表单](https://github.com/Chiehark/Charkliz-Holiday/issues/new/choose)，说明页面、操作、预期与实际结果。
- 想讨论改编或设计，可以去[讨论区](https://github.com/Chiehark/Charkliz-Holiday/discussions)。
- 涉及凭据、个人资料或程序安全，请走[私密报告渠道](SECURITY.md)。

## 本地测试

按 [README](README.md#在本地打开) 安装依赖。在仓库根目录执行 `npm run test:content`，可快速检查日期、回看链接、成品文件和本地路由。完整的 `npm test` 默认使用系统 Chrome。

没有安装 Chrome 时，可以使用项目锁定的 Playwright 版本。下面是 macOS 或 Linux 上的命令。

```sh
npx playwright install --no-shell chromium firefox webkit
BROWSER_CHANNEL=chromium npm test
BROWSER_CHANNEL=firefox node --test test/site.test.mjs
BROWSER_CHANNEL=webkit node --test test/site.test.mjs
```

Linux 环境若缺少系统依赖，可参考 [Playwright 安装说明](https://playwright.dev/docs/ci)。在 PowerShell 中，先执行 `$env:BROWSER_CHANNEL = "chromium"`，再运行 `npm test`。后两条浏览器检查直接读取已生成的 `dist/`，修改源文件后要重新构建。

[GitHub Actions](.github/workflows/ci.yml) 在推送到 `main`、提交拉取请求或手动运行时检查三个浏览器引擎。测试使用本地服务，无需 Cloudflare 账户、密钥或线上写权限。

## 提交改动

1. 从最新的 `main` 创建分支。每次改动聚焦一个问题，保留已公开的年份路径、章节标识和回忆锚点。
2. 修复问题时先写能重现问题的测试，为日期、排序、链接等不变量补充属性测试。不要删掉失败的用例或放宽断言。性能结论附上环境和前后读数，见[验证方法](VERIFY.md)。
3. 改动界面时检查手机竖屏、横屏和桌面布局。用 Tab 聚焦信封、Enter 打开、Esc 关闭并检查焦点。切换减少动效模式，再确认祝福、书签和回看链接都可用。沿用站点配色、Google Fonts 和 Material Symbols Rounded。
4. 提交前查看 `git diff --cached`，检查文字、截图、文件名和授权。构建产物、私人备份和本地配置留在仓库之外。拉取请求中说明实际执行的检查以及未覆盖的情况。

维护者添加故事或纪念册时可参照[续写与发布指南](docs/maintaining.md)。参与讨论时请遵守[社区行为准则](CODE_OF_CONDUCT.md)。
