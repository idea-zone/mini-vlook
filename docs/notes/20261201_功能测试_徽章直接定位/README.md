# 「mini-vlook 扩展」滚动与徽章直接定位复验

2026-12-01，MV-BUG-0060。用户确认（DECIDED）允许编辑器呈现层使用临时标记，并要求 60 Hz 下首次经过 P95 ≤ 50 ms、稳定往返 P95 ≤ 33.4 ms。保存、复制、导出和卸载均必须清除标记。

## 原文档滚动

思源 3.8.12 Web、无头 Edge、浅色，视口 1280 × 800。在隔离上下文从 Graphviz 标题深链接打开原文档。各轮先从 Graphviz 附近向下滚过「mini-vlook 扩展」标题，再向上、向下各跨一次标题。每段为 9 次 220 px 滚轮，间隔 58 ms。每轮确认标题相对刷新的滚动容器上沿变号。三个版本各完成七轮有效样本，轮换执行顺序。

帧间隔只统计靠近已派发滚轮事件的 rAF 区间。样式重算使用同段 CDP 累计数据。表中为各轮的中位数。

| 版本 | 首次 P95 | 往返 P95 | 首次 / 往返 >50 ms 帧数 | 首次 / 往返样式重算 |
| --- | ---: | ---: | ---: | ---: |
| Daylight | 33.4 ms | 16.8 ms | 1 / 0 | 49.1 / 15.6 ms |
| mini-vlook `66a87ce` | 116.7 ms | 150.1 ms | 6 / 12 | 790.5 / 1939.9 ms |
| mini-vlook 直接定位 | 16.8 ms | 16.8 ms | 0 / 0 | 128.5 / 34.4 ms |

直接定位首趟七轮 P95 为 16.8–33.3 ms，往返均为 16.8 ms。两项门槛均达到。首趟样式重算仍高于 Daylight。部分 Daylight 首趟记录到 `mermaid.min.js` 主线程长帧，脚本片段约 133–245 ms，单独记录为宿主冷渲染。直接定位的主动窗口未采到同类片段，采样范围只覆盖滚动。

启用 3.8.12 默认版本门禁后另抽查一轮，首趟和往返 P95 均为 16.8 ms，样式重算分别为 127.8 ms 和 35.4 ms。

## 持久化与交互证据

使用隔离思源 3.8.12 内核，向临时笔记本创建测试文档。通过进程工作区和回环监听端口确认身份后执行写操作。真实原文档只用于性能录制，拦截业务写入与非回环请求。

- 原型的运行标记能够通过 Lute 的 Markdown 与 HTML 转换被清除。初次原生复制仍在富剪贴板数据中找到标记。
- 在窗口捕获阶段暂时移除标记，并在下一帧绘制前恢复。真实 Ctrl+C 复验确认当前测试文档的文本与 HTML 均进入剪贴板，普通和编码的富内容均无标记。复制回调记录为可信事件，编辑区焦点有效，目标处理前标记为 0。
- 临时工作区完成原生粘贴、字符输入、换行和撤销，保存重开后一致。检查了原始 `.sy` 文档、重新加载的块 HTML、Markdown 导出及 HTML 导出内容，均无标记。浏览器提交给本机内核的部分原生事务中有临时标记，3.8.12 归一化后的存储和导出已验证清除。重开后确认动态标记重新生成，卸载移除所有标记。

## 浏览器回归与实际界面

- 相关浏览器专项 30/30，最终版本门禁和直接定位复查 5/5。千徽章选区先等待首次挂载，随后 30 次稳态选择中的相关扫描计数为 0，验收上限为 60。分屏同块、克隆失效、离开编辑器清理、复制时隐去、图表后挂载、悬停和用光标展开、线框颜色及色号提交均已跑。
- Computer Use 在独立思源 Web 页以 1280 × 800 核对原文档。启用直接定位时在目标编辑器观察到 58 个运行标记，向下实际越过标题并核对扩展徽章、步骤条及行内色号外观，再向上实际越过标题。上滚触发宿主加载更早的内容，回滚后的截图捕获超时，已通过渲染 DOM 核对 SVG 存在。重载返回 Graphviz 锚点，清除临时视口并关闭临时页。
- 目标 Web 路径达标。桌面 Electron 的原生滚动帧时间和历史长混排冷切页保持待验证。

## 实际命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --import ./tools/.backup/runtime-init.mjs .cache/scroll-perf/compare-direct.mjs 7
node --import ./tools/.backup/runtime-init.mjs .cache/scroll-perf/compare-direct.mjs 1
node --import ./tools/.backup/runtime-init.mjs .cache/scroll-perf/native.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='MV-BUG-0060|C72:|C73:|C89/C101|legacy commands|tooltip suppression' tools/tests/content-settings.test.mjs tools/tests/palette-browser.test.mjs tools/tests/shell-browser.test.mjs tools/tests/vlook-selection.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='verified SiYuan host version|direct badge selectors|scrolling past a rendered chart|C89/C101' tools/tests/content-settings.test.mjs
node --check script/badge-color-visibility.js
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```
