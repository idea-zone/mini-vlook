# 「mini-vlook 扩展」附近滚动复验

2026-12-01，MV-BUG-0060，关联 C100 / T64 / ADR084。用户报告（SOURCE）定位到文档 `20261127084139-tm523vx` 的「mini-vlook 扩展」`20261127084139-tkt8kil`。本机思源 3.8.12 的文档含 214 个顶层块，标题前为多个原生渲染图表，标题后为行内组件和色号（OBSERVED）。

## 复现和归因

- 使用临时 Edge 浏览器上下文访问原文档，从 Graphviz 附近开始向下越过标题，再执行等量往返滚轮。视口 1280 × 800，浅色。通过隔离的配置响应选择 mini-vlook Aurora 或 Daylight。屏蔽业务写入和外部请求，原文档和外观设置保持原值。
- 修复前的三轮录制中，mini-vlook 首次经过标题累计重算样式 1227–1606 ms，往返 3331–3677 ms。Daylight 分别为 14–18 ms 和 13–19 ms。主题徽章观察器回调累计约 0.2–1.1 ms，单轮至多两次编辑器查询，采样内未观察到图表输出变更进入该回调。最早一轮还记录到独立的 Mermaid 初始化长帧。
- 隔离 `v-control-states.css` 使首次经过标题的样式重算降至 64 ms（该样本同时停用徽章动态样式）。仅停用配色提示的 `body:has(…)` 规则即可明显降低开销。由配色控制器同步当前菜单显隐，CSS 通过根属性控制宿主提示显示。
- 配色提示修复后，停用整张动态徽章样式表可大幅降低往返重算。分别隔离悬停、段落装饰、链接、编辑器路径缩短和 CSS 作用域变化，未取得可重复且保持外观的充分改善。动态样式剩余开销保留待验证。未改动徽章扫描、宿主图表和正文分页行为。

## 滚动计量

每组运行三轮。表中为各轮统计的中位数，单位为 ms。帧间隔取每轮 rAF P95，重算取 CDP 累计 RecalcStyleDuration。

| 主题 | 首次 P95 | 往返 P95 | 首次样式重算 | 往返样式重算 |
| --- | ---: | ---: | ---: | ---: |
| Daylight | 16.9 | 16.8 | 16.6 | 13.0 |
| mini-vlook，修复前 | 200.0 | 249.9 | 1468.1 | 3502.9 |
| mini-vlook，修复后 | 116.7 | 151.6 | 742.6 | 1974.4 |

配色提示修复减少了样式重算时长。首次和往返的主线程长任务数中位数分别为 7 和 14，修复前后相同。滚动仍可遇到正文动态样式长帧。未达到 Daylight 的表现。

## 真实窗口

隔离的思源 Web 窗口加载了原文档，自动录制完成。Computer Use 因无法可靠确认 Windows 浏览器当前 URL 停止，未执行真实窗口滚轮、编辑外观及窗口恢复核对。其结果保持待验证。记录中的浏览器对照与夹具均独立于用户的原思源页签和工作区设置。

## 功能与静态回归

| 用例 | 本轮结果 |
| --- | --- |
| 配色提示生命周期 | 修复前失败，隐藏菜单下仅将入口的 `aria-expanded` 设为 true 即误隐藏提示。修复后验证打开、宿主重建 tooltip、Escape 和卸载恢复。 |
| 配色入口 | 3/3。含键盘、视口、菜单滚动和加载重试。 |
| 图表及滚动挂载 | 新夹具滚过 Flowchart 后添加 SVG 路径并挂载徽章，白色画布、图表路径与色号悬停通过。 |
| 微章与编辑器行为 | 相关专项 27/28。通过项包括色号修改和提交、分屏同 ID、徽章分组与无标记、布局测量和旧命令。千徽章选区统计为 1000，超过期望上限 60。 |
| 静态 | 控件色和 CSS 解析 7/7，主题检查 60 个文件零问题，变更 JS 语法与差异检查通过。 |

## 实际命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --import ./tools/.backup/runtime-init.mjs .cache/scroll-perf/host.mjs mini-vlook
node --import ./tools/.backup/runtime-init.mjs .cache/scroll-perf/host.mjs daylight
node --import ./tools/.backup/runtime-init.mjs .cache/scroll-perf/host.mjs mini-vlook --control=fixed
node --import ./tools/.backup/runtime-init.mjs .cache/scroll-perf/host.mjs mini-vlook --control=fixed --visual --trials=1
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='tooltip suppression|stalled stylesheet|viewport scrolling' tools/tests/palette-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='MV-BUG-0060|C72:|C73:|C89/C101|legacy commands' tools/tests/content-settings.test.mjs tools/tests/palette-browser.test.mjs tools/tests/shell-browser.test.mjs tools/tests/vlook-selection.test.mjs
node tools/control-style.mjs
node --check script/theme-palette.js
node --check tools/control-style.mjs
node --check tools/tests/palette-browser.test.mjs
node --test tools/tests/control-colors.test.mjs tools/tests/css-parse.test.mjs
node tools/theme-check.mjs
git diff --check
```
