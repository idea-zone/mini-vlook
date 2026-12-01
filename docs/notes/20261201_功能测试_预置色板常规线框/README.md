# 预置色板常规线框复验

2026-12-01，MV-BUG-0062 / C89 / C101 / ADR083 / T53、T65。用户截图为 SOURCE，源码及原文档的渲染结果为 OBSERVED，以下回归和界面结果为 VERIFIED。

| 用例 | 结果 |
| --- | --- |
| 与原文档相同的 `em code` 加 `em sub` | 修复前 `T1` 的计算背景为透明，文字与边框同为深色混合值。此前两套夹具分别覆盖单级标签和独立行内色号，未覆盖节点同时匹配两套样式的情况。 |
| 常规线框和强调 | 新用例覆盖有无已保存颜色、常规及强调、标签文字与色号不同和独立色号。常规按尾随色号绘制文字与同色边框，背景采用文档底色，无内描边。强调继续使用实底和公共边框。 |
| 作用域及局部更新 | 相关浏览器 8/8，含 11 套配色及明暗模式、千枚微章单片段重扫、标准及多级标签、配置生命周期、删除及无效色号回退。独立色号浏览器用例 4/4。 |
| 实景复验 | 思源 3.8.12 Web，Aurora 浅色，原文档「Mini-Vlook 完整排版元素」的「mini-vlook 预置色板」。核对 23 枚常规文字及边框同色，背景为 `rgb(252, 252, 253)`，无内描边。23 枚强调均有实底与公共边框。实际截图可见常规彩框和强调实底，同时核对计算值。 |
| 现场恢复 | 打开实际内容样式设置的行内组件页，确认「线框」选中，取消后大纲和外观恢复，关闭临时验收页。编辑正文、保存设置、桌面重载、暗色实景未执行。 |

## 实际命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C89/C101' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C89|C73|invalid and deleted codes' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/color-code-tags.test.mjs
node --test --test-reporter=dot tools/tests/color-code-css.test.mjs tools/tests/css-parse.test.mjs
node --check script/badge-color-visibility.js
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```

首条为修复前复现，1 项预期失败。修复后浏览器专项 8/8，独立色号 4/4，静态 53/53。语法和差异均通过，主题检查扫描 60 个文件，零问题。
