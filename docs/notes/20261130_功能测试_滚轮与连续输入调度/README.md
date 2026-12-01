# 滚轮与连续输入调度回归

## 范围

MV-BUG-0060 复发，关联 C100 / ADR080 / T64。用户报告指定页面在滚轮上下滑动、输入文字和换行时卡顿。本轮验证自动夹具和静态检查，真实思源页面保持待验证。

## 实现核对（OBSERVED）

- 旧版 VLOOK 键盘解析按编辑块去重，延后到下一帧执行，并在卸载时取消待处理帧。
- 徽章显隐对没有徽章的普通纯文本变更跳过片段解析，输入选区样式优先使用当前编辑片段。
- 外壳滚动只在滚动节点包含已测量布局节点时触发几何刷新。

## 自动验证（VERIFIED 范围）

执行命令如下。

```powershell
node --check script/badge-color-visibility.js
node --check script/shell-layout.js
node --check script/vlook13/codelabel-custom.js
node tools/theme-check.mjs
git diff --check
$env:CHROMIUM_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='legacy commands' tools/tests/palette-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C99' tools/tests/content-settings.test.mjs tools/tests/shell-browser.test.mjs tools/tests/vlook-selection.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='measured lines|C76|scrolling' tools/tests/appearance-browser.test.mjs tools/tests/shell-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C72|C73|C74|C81' tools/tests/vlook-selection.test.mjs
```

结果为静态检查通过，主题检查 `files=60 dangling=0 missingOfficial=0 perThemeMissing=0 syntax=0`。旧版解析回归 1/1、C99 4/4、布局滚动相关 6/6、徽章兼容专项 14/14 通过。完整套件在当前环境为 223/229，通过项不包含本轮真实界面验收。其余失败含缺失外部 Typora 资源、已有色板对比度断言和千徽章选择性能断言，需单独处理，不能作为本轮通过证据。

## 真实界面（待验证）

Computer Use 选中了思源 3.8.12 窗口，但截图被 Cockpit Tools 前置窗口遮挡，未对指定 `siyuan://blocks/20261127084139-tm523vx` 页面执行滚轮、输入和换行观察。因此本缺陷状态保留为待验证，不关闭。
