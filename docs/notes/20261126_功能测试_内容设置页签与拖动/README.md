# 内容样式设置页签与拖动验证

用户要求（SOURCE）为设置窗口可移动，并将截图中的相关设置合为少量页签。关联 MV-BUG-0059 / C98 / ADR078 / T62。

## 自动回归（VERIFIED）

- 新增专项 3/3。覆盖所有配置项的页签归属、方向键和焦点循环、跨页预览与保存、恢复默认、隐藏页字段校验、标题栏拖动、边界约束及 320 × 480 视口缩小后的操作可达性。
- 内容样式与斜杠菜单联合运行 66/67。唯一失败是旧入口断言预期 CSSOM 返回 `flex-start`，Edge 158 返回 `flow-start`。入口左侧对齐改用实际图标位置断言，随后该例单独重跑 1/1。两次运行覆盖全部 67 例。
- 语法、主题变量和差异检查通过。

## Computer Use（VERIFIED）

- 在思源 3.8.12 Web 独立页的 Bug320 浅色外观打开真实配色菜单与「内容样式设置」。实际拖动标题栏，窗口向左上移动并在视口上边界停住。滚动「块级样式」到引述及页签组，选项卡和底栏保持可见。
- 观察四个页签的正常内容，使用左右方向键及 Home、End 切换。调整正文间距为紧凑、表格为三线表，切换后两个草稿值均保留。取消并重开，正文间距恢复标准，表格恢复主题默认。关闭设置后核对原文档与浅色外观，随后关闭临时 Web 页。
- 实景保存写入使用自动回归覆盖。原生桌面窗口期间有文档和尺寸变动，结束该前端的实测尝试。原生和深色实景待补。

## 实际验证命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C98' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/content-settings.test.mjs tools/tests/slash-menu.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='reference controls preview' tools/tests/content-settings.test.mjs
node --check script/content-style.js
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```

## 分组标题续验

- SOURCE：用户圈出「表格设置」原分隔线，要求更容易找到各段。C98 / T62 续作。
- VERIFIED：四个页签使用跨组宽的强调色标题条、加粗字和组间留白。基础页新增「正文外观」组标题。专项复现旧表格标题层级不足（0/1），修复后相关回归 9/9。新增用例验证 17 个分组在标准浅色和 320 × 480 深色视口中的宽度、强调竖线、字重及文字对比度。
- VERIFIED：在思源 3.8.12 Web 的 Bug320 浅色实际打开四页，观察表格、有序列表、引述、页签组与其他页签的代表分组。滚动时底部操作区可见。取消后核对原内容和外观，关闭独立验收页。原生和深色实景待补。

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C98: section headers' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C98|table options preview|tag choices|ordered-list styles preview|settings preview, cancel, defaults|reference controls preview' tools/tests/content-settings.test.mjs tools/tests/slash-menu.test.mjs
node --check script/content-style.js
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```

## 弹窗配色续验

- SOURCE：用户附图要求分组及弹窗配色随主题变化并更自然。C98 / T62 续作。
- VERIFIED：弹窗使用主题面板底色。分组和选中页签分别叠加 8% 和 14% 主题主色，标题、页签和底栏分隔线同源。选中线、焦点框和分组竖线共用加深后的主色。配色规则限定在内容样式设置窗口。
- VERIFIED：专项先复现旧底色不一致，调整后相关回归 10/10。11 套配色的 22 种明暗组合验证底色、标题与选中页签色调、文本对比度至少 4.5:1、选中标记与选中底色对比度至少 3:1。
- VERIFIED：思源 3.8.12 Web 的当前 Frost 浅色实际观察基础设置、块级样式、表格预览、选中状态及键盘焦点。确认关闭后原文档与 Frost 外观，随后关闭独立验收页。其余配色与深色范围采用自动回归，原生实景待补。

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C98: settings use tones' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C98|table options preview|tag choices|ordered-list styles preview|settings preview, cancel, defaults|reference controls preview' tools/tests/content-settings.test.mjs tools/tests/slash-menu.test.mjs
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```
