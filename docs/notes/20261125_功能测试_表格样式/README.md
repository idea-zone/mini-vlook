# 表格样式验收

关联 MV-BUG-0046 / C88 / ADR068 / T52。SOURCE 为用户文字与附图。附图用于识别各档的网格、表头、隔行底色、圆角和三线表结构。OBSERVED 为旧设置只有跟随主题、简洁边线、隔行底色。

| 范围 | 证据 |
| --- | --- |
| 明暗自动 | 11 套配色 × 2 种模式 × 7 档，共 154 组形态。检查书籍边线与字体、简洁网格、现代和扁平的隔行底色、三线表边线、高比对表头至少 4.5:1、显式行高/宽度/颜色/对齐、普通单元格编辑和数据库隔离。 |
| 生命周期自动 | 内容设置专项 9/9。检查实时示例、独立偏好、旧值读取、取消、保存、重载、重置与卸载。模拟宿主表头起始对齐规则，示例表头保持居中。 |
| 全量自动 | 140/144。四项失败与已复核的基线相同，涉及三项缺失的本机 Typora VLOOK 文件及一项旧块引用入口对齐断言。[基线命令与结果](../20261125_功能测试_GitHubStyleAlert/README.md#实际命令)。 |
| SiYuan 3.8.12 Web 浅色 | Computer Use 在真实内容样式设置逐档切换，读取原生可编辑表格的表头、网格线、底色和外框。目视检查六个自定义示例，复验简洁、三线表和示例表头居中，正文表头维持原对齐。取消后复核原设置、浅色、表格编辑状态与下边线，关闭临时标签。 |
| 实景待验证 | 暗色、真实固定表头与合并单元格、真实保存重载。暗色及保存重载已有自动证据。 |

## 实际命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C88|C46|C45/47|C87' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/content-style.js
node --check script/content-style-config.js
node tools/theme-check.mjs
git diff --check
```

静态检查扫描 57 个 CSS 文件，悬空变量、缺失变量及语法问题均为 0。

## 默认表头续修

SOURCE 为用户截图中的浅灰底白字。OBSERVED 为旧主题用文档底色作表头字色，而思源原生表头的背景是浅灰。C88 新增普通表格默认表头 4.5:1 对比度回归，透明背景按表面颜色合成。初次复现两项专项失败。修复后 11 套配色 × 2 模式通过，设置专项 9/9，内容适配专项 4/4。六档原有自定义表格形态及显式颜色通过 C88 原有回归。

Computer Use 在 SiYuan 3.8.12 Web 浅色模式复验截图对应的原表格。可见表头数字「1、2、333」为深色，正文与设置示例计算前景均为 `rgb(46, 52, 64)`，背景均为 `rgba(176, 178, 180, 0.2)`。取消预览后核对原节、表格内容及主题默认档位，关闭临时标签。暗色已通过自动测试。历史全量结果沿用本页前段，本轮执行专项。

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C88' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C88|C46|C45/47|C87' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/vlook-content.test.mjs
node tools/theme-check.mjs
git diff --check
```
