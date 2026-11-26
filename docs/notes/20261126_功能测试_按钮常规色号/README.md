# 按钮常规色号验证

用户要求（SOURCE / DECIDED）为常规色号只改变按钮文字颜色。此记录对应 MV-BUG-0056 / C97 / ADR077 / T61。

## 结果

- 9 项相关回归通过。330 组浅深配色、质感及圆角组合保持常规色号的主题底面、边框和阴影。默认和强调示例继续检查 4.5 对比度。常规色号直接使用选定前景，对比度取决于色号和主题的组合。
- 专项比较编辑和预览中三种按钮变体的默认、`Rd` 与 `Rd!`。常规色在默认和悬停状态只改变文字，强调色仍改变底面。右键选色、手改提交及删除回退相关回归通过。
- Computer Use 在思源 3.8.12 Web 的 Bug320 浅色主题中观察实际 Markdown 导入后的编辑器与导出预览。标准、次要和超级按钮的 `Rd` 文字均呈红色，底面与同排默认按钮一致，`Rd!` 使用红底白字。
- 使用独立临时笔记本和浏览器页，保持原主题设置。关闭临时页后按 ID 与标题核对并移除测试笔记本。复查测试笔记本数和索引行数均为 0，总笔记本数恢复为 8。真实深色和完整仓库回归未在本次重跑。

## 实际验证命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C97|C95|C96' tools/tests/content-settings.test.mjs tools/tests/vlook-selection.test.mjs
node --check script/link-button.js
node --check tools/tests/content-settings.test.mjs
node tools/theme-check.mjs
git diff --check
```
