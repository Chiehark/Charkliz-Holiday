# 续写与发布指南

[回到项目首页](../README.md) · [故事源文件](../content/story.json) · [第一册](../content/albums/2026.json) · [验证记录](../VERIFY.md)

## 增加一段回忆

在 `content/story.json` 的 `memories` 数组中添加一项。以下是虚构的格式示例。

```json
{
  "id": "sample-winter-tea",
  "date": "2026-12",
  "art": "tea",
  "title": "第一杯热茶",
  "text": "杯子捧在手里的时候，指尖慢慢暖了起来。"
}
```

- `date` 接受 `YYYY-MM` 或 `YYYY-MM-DD`。只知道月份就写月份。构建时按当月第一天排序，同日再按 `id` 排序。回忆不得早于相恋日。
- `id` 在整条时间线中唯一，以英文小写字母开头，后面可用小写字母、数字和连字符。`y-2026` 一类标识留给年份导航。调整标题、补录旧事都不必修改已发布的 `id`。
- `label` 可选，适合标注周年或生日。插画 `art` 可以使用 `rain`、`ice`、`hawthorn`、`bike`、`flowers`、`tea`、`cake`、`fireworks`、`letter`、`tree` 和 `together`。
- `letter` 数组里的每个元素对应信件的一段。弹窗与无脚本阅读页共用这封信。

## 新增年度纪念册

以第四周年为例。先在本地复制 [2026.json](../content/albums/2026.json) 为 `content/albums/2027.json`，保留原文件。新文件通过以下步骤变成独立的一册。

1. 把 `year` 改为数字 `2027`，修改 `title` 和 `subtitle`。`cover` 填写 `assets/` 内的 WebP 文件名，可以沿用 `winter.webp`。新文件名使用小写字母、数字和连字符，换图后核对[封面替代文字](../src/build.mjs)。
2. 按下表更新日期与文案。元旦落在下一公历年，但仍属于这一册。相恋天数按北京时间从 2023 年 12 月 27 日算起，周年页保留写下时的数字。
3. `icon` 填写项目已安装的 Material Symbols Rounded 图标名。`action` 是按钮文字，`reply` 是按下按钮后的寄语。`past` 列出要回看的既有回忆 `id`，每项只能出现一次，尚无合适回忆时填 `[]`。
4. 运行 `npm run test:content` 和 `npm test`，再用 `npm start` 预览。试读 `/2027/#anniversary`，从回忆返回时检查年份，最后确认 `/2026/#anniversary` 仍可打开。

| 章节 | 日期 | `id` | `art` | `icon` |
| --- | --- | --- | --- | --- |
| 生日 | 2027-12-21 | `birthday` | `cake` | `cake` |
| 圣诞节 | 2027-12-25 | `christmas` | `tree` | `forest` |
| 四周年 | 2027-12-27 | `anniversary` | `together` | `favorite` |
| 元旦 | 2028-01-01 | `new-year` | `fireworks` | `celebration` |

构建时，[内容模型](../src/model.mjs) 根据年份和章节生成往返链接。多册可以共用同一段回忆，地址由年份和章节标识共同决定。首页始终打开年份最大的一册。`content/albums/` 中的每份 JSON 都会参与构建，未定稿内容请放在公开仓库之外。

## 插画与字体

[构建程序](../src/build.mjs) 只复制列出的素材和纪念册所用的封面，按实际使用的 Material Symbols 生成一份 SVG 图标文件。首页封面优先加载，正文插画在封面解码结束、失败或开始滚动时加载。打开某一则回忆可直接读取插画。

站点随附中文字体子集，新增汉字会回退到设备字体。如需更新，可从 [Google Fonts](https://github.com/google/fonts/tree/main/ofl/notosanssc) 获取 Noto Sans SC 可变字体。使用 fonttools 的 `pyftsubset`，把 `content/story.json`、`content/albums/*.json` 与 `src/*` 合并成 UTF-8 文本作为 `--text-file`，指定 `--flavor=woff2 --output-file=assets/noto.woff2`。保留[原始许可](../licenses/noto-sans-sc.txt)。

## 发布与回退

`main` 保存源代码。GitHub Actions 只进行检查。Cloudflare Workers Static Assets 单独托管成品，现有 Worker 为 `charkliz-holiday`，域名为 [charkliz.com](https://charkliz.com/)。复用此项目时请替换素材、文案、分享地址和相关测试中的站点信息。

1. 核对提交差异，确认文字与素材可公开。确认目标提交的[自动检查](https://github.com/Chiehark/Charkliz-Holiday/actions/workflows/ci.yml)通过，记录上一个可用的 Cloudflare 版本。
2. 在项目根目录构建并验证。`dist/` 每次构建都会重建。只发布这个目录的成品，切勿上传仓库根目录。
3. 当前生产站采用 [Cloudflare 直接上传](https://developers.cloudflare.com/workers/static-assets/direct-upload/)。提交完整的文件清单，资源配置使用 `html_handling=auto-trailing-slash` 和 `not_found_handling=404-page`，并将根目录 [_headers](../_headers) 的内容作为资源头规则提供。

如改用 Cloudflare CLI，可先运行以下本地预演。CLI 需要把 `_headers` 复制进成品目录。

```sh
npm ci
npm test
cp _headers dist/_headers
npx cf@1.4.0 deploy dist --dry-run
```

预演不上传文件。正式部署前核对登录账户、目标 Worker、路由和响应头配置。使用 CLI 执行 `npx cf@1.4.0 deploy dist` 会改动线上版本。发布后重建干净目录，再对照线上结果，避免把仅供 CLI 读取的 `_headers` 当成公开资源。

```sh
npm run build
TEST_ORIGIN=https://charkliz.com node --test test/site.test.mjs
```

线上检查比对文件字节、缓存策略、脚本限制和 404 页面。HTML 每次重新验证，`no-transform` 保持正文原样交付。图片、字体、脚本和样式表带内容版本号，更新后浏览器会请求新地址。

需要回退时，在 Cloudflare 的 Workers & Pages 中进入该 Worker 的 Deployments，选中已验证的历史版本并执行 Rollback。使用与回退版本匹配的 Git 提交重新构建后复测。如果列表中只有当前版本，就从可用的 Git 提交重新构建，再按上述步骤发布。
