# VLOOK 组件色号验收

2026-11-25，MV-BUG-0056 / C81 / ADR061 / T45。SOURCE／DECIDED 来自本轮用户批准的实现方案。涉及进度条、步骤条、新版刮刮卡和两种注音。旧代码式刮刮卡继续读代码内颜色。

## 自动验证

设置 `NODE_PATH` 为 Codex 随附的 Playwright 依赖目录后实际执行：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C81|legacy commands' tools/tests/vlook-selection.test.mjs tools/tests/content-settings.test.mjs tools/tests/palette-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/content-settings.test.mjs tools/tests/vlook-selection.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/vlook13/phonetic-source.js
node --check script/vlook13/codelabel-custom.js
node --check script/theme-load-menubutton.js
node --check script/theme-vlook-plugin.js
node tools/theme-check.mjs
git diff --check
```

- 最终新增专项及旧版快捷键 4/4。覆盖五类颜色写入、延迟提交、回退、三模式、混排、思源节点重建、组字、失败重试、卸载、源码还原及 `f=pg` 隔离。静态检查 56 个样式文件零问题。
- 最终内容和选区联合 40/41。块引用设置入口的 Chromium 计算值为 `flow-start`，测试期望 `flex-start`。从未修改的 `HEAD` 导出夹具后，单独执行 `node --test --import <runtime-init.mjs 的文件 URL> --test-name-pattern='reference controls preview' tools/tests/content-settings.test.mjs`，复现同一差异。
- 实景续修前的全量 120/124。另三项因本机缺少外部 VLOOK 2026.10.1 原始 CSS 失败，包含 Note 封面、Note 配色和来源色抽样。最终实景续修后的结果取上方专项和联合命令。

## 实际思源 3.8.12

- 在独立临时笔记本中用 Computer Use 打开真实文档。浅色下逐项右键选色，确认步骤蓝、刮刮卡橙、上标注音绿、代码式注音强调色及进度条强调色。读到五种尾号；单个模式下离开后为 6px 色点。宿主普通段落选中曾遮断菜单分派，修正后通过。
- 步骤条实际键入 `Rd` 时维持蓝色，点击文档标题后变红。在深色下删除尾号并离开后恢复默认，再选 `Bu!`。分隔符和箭头可见。深色下实测步骤条红底和代码式注音蓝色前景。
- 进度条通过原生编辑菜单由 40 改为 125，保留强调色并显示 10px 溢出。刮刮卡点答案回到遮罩，点提示再次揭示。代码式注音右键改色后重建 `ruby`，双击恢复源码并保留色值，刷新后恢复注音与已保存颜色。
- 通过实际宿主的 `/api/filetree/getDoc` 验证保存内容包含注音颜色和溢出样式，保存内容中的 `ruby` 数量为零。临时笔记本及唯一测试文档通过 `/api/notebook/removeNotebook` 清理，复查 `/api/notebook/lsNotebooks`、`/api/query/sql` 与 `/api/filetree/getDoc` 确认移除。关闭临时浏览器页，恢复模式 0，桌面原双分屏文档可见且无临时页签。左屏精确滚动位置未恢复。

手改和删除的实景覆盖步骤条，其余组件同路径由自动回归覆盖。系统输入法与撤销重做、本轮真实全配色全操作矩阵待验证。缺陷保持待验证，版本保持草稿。
