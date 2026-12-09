# 列表转表格外观与宽度验收

2026-12-01，MV-BUG-0064 / C102 / ADR087 / T67。用户要求 HTML 块式上下外框、普通表格同名六种外观和默认开启的独立满宽开关。

## 思源 Web

- 在原文档「Mini-Vlook 完整排版元素」打开截图中的列表。「主题默认」上下边均为 1 px，左右为 0，首行透明，三组原有条目及嵌套文字在退出设置后核对一致。
- 在真实「块级样式 → 列表转表格」逐档切换七项，正文和设置示例实时刷新。关闭满宽后，同一列表从 775 px 收到 360 px，切换到扁平和三线表时宽度选择保留。三线表显示两条外框线和一条表头分隔线。取消后恢复主题默认及满宽。760 px 视口检查到列表位于编辑器内部，横向滚动设置作用于列表容器。恢复视口并关闭测试页。
- 独立思源 3.8.12 Web 暗色实例核对默认外框。使用「视图选择 → 转换为表格bg」触发实际菜单，确认命令提交原块的属性且转换前后的节点与文本一致。原生块标折叠、展开，原生段落编辑及拖动重排均成功。隔离路由拦截业务写入，原文档未保存测试更改。早期拖动探针把落点留在视口下方，定位到可编辑段落后观察到原首行移到末尾，三个原有列表项全部保留。
- 真实设置通过取消恢复，保存、重载和恢复默认由自动测试覆盖。桌面客户端的重载实景待验。

## 实际命令

```powershell
node .cache/list-table/find.mjs
node .cache/list-table/live.mjs
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C102|C88:|C90: list text|C93:|C98: section headers|C98: four settings' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C102|C88|C90|C93|C98|MV-BUG-0063' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/vlook-content.test.mjs tools/tests/css-parse.test.mjs
node .cache/list-table/check-baseline.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C90: all marker shapes' tools/.backup/list-table-baseline.test.mjs
node --check script/content-style-config.js
node --check script/content-style.js
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```

首先执行的相关浏览器回归 9/9，内容与 CSS 测试 9/9。新增测试覆盖 11 套配色 × 2 种模式 × 7 档，共 154 组外观与对比度，以及设置生命周期、窄容器、已有和新转换列表、普通列表与表格隔离。

扩大回归 20/21。失败项是 C90 普通有序列表编号的对比度。以第一个提交 `f8492be` 的代码在同一浏览器夹具重跑，复现 Bug320 浅色「线框 A」低于 4.5:1。列表转表格及其表头对比度通过本轮回归。

## 内部分隔线续验

- 复现（OBSERVED）。思源 3.8.12 Web 浅色，原文档「Mini-Vlook 完整排版元素」的列表块 `20261127091118-jtj5tev`。四档实际内线所在节点的圆角均为 6 px。外层上下边线为 1 px，圆角为 10 px。
- 实测（VERIFIED）。打开真实「内容样式设置 → 块级样式」逐档即时预览，检查原列表和设置示例的内线计算样式，并目视检查四档示例截图。书籍、简洁和高比对的行线、列线圆角均为 0，书籍保留 2 px 表头分隔。三线表的单条表头分隔线为 1 px、圆角为 0。原列表和示例均保留 1 px 的上下外框与 10 px 圆角。取消后核对已选三线表、满宽、浅色和列表文本均恢复，关闭弹窗及临时测试页，恢复视口。
- 自动回归（VERIFIED）。测试夹具模拟编辑器块的 6 px 圆角。修复前书籍样式的内线断言失败。修复后相关浏览器测试 6/6，涵盖 11 套配色、明暗模式、预览和原生表格。内容与 CSS 测试 9/9。思源桌面客户端重载实景沿用待验证状态。

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C102: six presets' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C102|C88:|C93:' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/vlook-content.test.mjs tools/tests/css-parse.test.mjs
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```
