# GitHub Style Alert 外观验收

SOURCE 为用户请求、附图和 [VLOOK GitHub Style Alert 指南](https://madmaxchow.github.io/VLOOK/guide2.html#github-style-alert)。附图用同一提示说明简约侧边线、扁平底色、扁平_up 顶线和强调标题色带。OBSERVED 为旧设置只提供提示块的跟随配色、柔和填充、标题分区。关联 MV-BUG-0046 / C87 / ADR067 / T51。

## 验证

| 范围 | 结果 |
| --- | --- |
| 自动专项 | 6/6。两组设定独立预览、取消、保存、重载、恢复默认和卸载。旧值读取兼容。CSS 夹具覆盖编辑正文、预览、普通引述、旧式 GitHub Alert 引述和原生提示的明暗外观，以及旧式折叠、自定义背景和分类色边界。 |
| 全量自动 | 138/142。其余四项在独立 `HEAD` 归档重现。三项需要本机缺失的 Typora VLOOK 文件，一项块引用设置入口对齐断言在当前 Chromium 返回 `flow-start`，预期为 `flex-start`。 |
| SiYuan 3.8.12 Web / Frost 浅色 | Computer Use 打开真实「内容样式设置」，在既有文档的真实引述与 NOTE 提示上逐一切换五种样式并读取实际渲染。截图观察简约侧边线、扁平底色、顶部描边与强调标题带。复验强调正文与示例标题前景，以及原生折叠箭头。取消后核对两个设置、浅色外观、原正文块及背景值，关闭临时标签。 |
| 待验证 | SiYuan 暗色、其他实际配色、旧式 GitHub Alert 引述实景及真实保存重载。暗色、旧式引述和保存重载已有自动证据。 |

## 实际命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C87|C46' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/content-style.js
node --check script/content-style-config.js
node tools/theme-check.mjs
git diff --check
```

自动静态检查扫描 57 个 CSS 文件，悬空、缺失及语法错误计数均为 0。

基线复核从 `git archive` 提取 `HEAD` 的运行文件到临时目录，复用同一测试环境初始化后执行：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='reference controls preview|actual Note cover resolves|11 palettes × 2 modes resolve source colors|Note' tools/tests/content-settings.test.mjs tools/tests/appearance-browser.test.mjs tools/tests/note-palette.test.mjs tools/tests/palette-browser.test.mjs
```
