# 属性卡片块标与数据库行手柄复验

2026-12-01，MV-BUG-0063 / C95 / C65 / ADR086 / T66。

## 属性卡片

在思源 3.8.12 Web 的原文档「Mini-Vlook 完整排版元素」复现。属性卡片 B 内图片段落的块标位于 A 卡片右上方。修复前，从 B 内部以约 4–6 px 的间隔移向块标时，进入 13 px 列间留白就切到了 A，B 的段落块标消失。Daylight 下两卡垂直排列，两枚段落按钮均可抵达。

修复后，用同一路径进入两张卡片的段落块标，已打开对应块的原生菜单。Computer Use 核对卡片 B 的真实外观，经过留白时按钮仍指向 B，右键菜单打开后 B 的对应段落高亮。

## 数据库行手柄

同一文档的「排版测试记录」中，从实际条目行向左移，行左边缘与行手柄间有 17 px 留白。修复前，两条相邻行的手柄均在留白被数据库块标替换。Daylight 的留白约 4 px，两条行手柄均可操作。

修复后，从「北岸 · 图像检查」和「松林 · 交互复核」慢速移到行手柄并右击，各自打开行菜单。Computer Use 观察菜单打开时选中的是对应行。退出菜单、移出数据库后，菜单收起，三条原有行名核对一致。

## 回归与恢复

- 普通段落实景保留原生段落菜单。Card A、B 及相邻行在自动测试中逐项核对目标；滚动及主题卸载移除悬浮标记。
- 相关自动测试 8/8，包括 C95、C96 的卡片和链接。初次沙箱运行因 Edge 调试管道未打开而未执行断言，在隔离 Edge 实例重跑通过。
- 真机页面使用独立测试页，结束时已关闭。外观及正文复核，原思源桌面窗口仍为同一文档且处于最小化状态。桌面客户端重载后的界面验收待补。

## 实际命令

```powershell
node .cache/gutter-hover/probe.mjs
node .cache/gutter-hover/live.mjs mini-vlook
node .cache/gutter-hover/live.mjs daylight
node .cache/gutter-hover/live.mjs mini-vlook database
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='MV-BUG-0063|C95:|C96:' tools/tests/content-settings.test.mjs
node --check script/gutter-hover.js
node --check script/content-style.js
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```

## 标题段落和分栏续验

用户新截图标出了卡片 B 标题对应的单独段落块标（SOURCE）。实机确认标题和摘要在从卡片 B 向左跨过 13 px 留白时切到 A。图片段落同时生成外层引述按钮与段落按钮，属于首轮已经覆盖的路径。续修按原生块标目标的归属验证悬浮，保留宿主菜单。

| 实景 | 本轮结果 |
| --- | --- |
| 属性卡片 | 卡片 A、B 的图片、标题与摘要共六条慢速路径保持原目标，均打开对应段落菜单。Computer Use 看到 B 标题的单枚块标，核对留白命中同一块标，右键菜单打开时高亮 B 标题。 |
| 原生超级块分栏 | 两栏段落均可慢速移到各自块标。Computer Use 核对右栏「段落四居右」的菜单和高亮。 |
| VLOOK 原语法卡片分栏 | 第二、第三栏的标题均可跨过实际间距，打开所属段落菜单。 |
| 引述分栏与列表分栏 | 两栏引述、三栏列表各核对两条慢速路径。Computer Use 观察三栏列表中间栏的原生操作菜单。 |
| 普通段落和数据库 | 自动回归通过。实景数据库当前打开日历视图，隔离页未加载表格行。首轮表格实景证据沿用上方记录。 |

新增五项在旧实现上未通过，续修后相关浏览器测试 13/13。测试覆盖单个原生块标、相邻栏切换、普通段落、数据库行、滚动与卸载。结束时检查三栏列表文字和菜单收起，恢复视口并关闭测试页，原思源桌面窗口仍显示同一文档标题且最小化。原生桌面重载后的实景待验。

### 续验执行命令

```powershell
node .cache/gutter-hover/probe.mjs
node .cache/gutter-hover/live.mjs mini-vlook cards-title cards-summary native-columns vlook-columns
node .cache/gutter-hover/live.mjs mini-vlook quote-columns list-columns
$env:MV_GUTTER_BASELINE='1'
node .cache/gutter-hover/live.mjs mini-vlook list-columns
$env:MV_GUTTER_BRIEF='1'
node .cache/gutter-hover/live.mjs mini-vlook cards-title cards-summary cards native-columns vlook-columns quote-columns list-columns database
node .cache/gutter-hover/live.mjs mini-vlook database
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='without an outer container mark' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='MV-BUG-0063|C95:|C96:' tools/tests/content-settings.test.mjs
node --check script/gutter-hover.js
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```

每组环境变量仅对对应独立运行生效。两次数据库单独重试及全路径命令中的数据库步骤均在等待表格行时超时，实际分栏和卡片的输出独立核对。
