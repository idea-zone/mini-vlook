# 复选框与计数任务色号验收

2026-11-25，MV-BUG-0056 / C82 / ADR062 / T46。SOURCE／DECIDED 来自用户批准的实现方案。两类行内组件共用徽章的色号交互。计数任务保留键帽造型，未勾选复选框的按钮和标签边框跟随主色。

## 自动验证

设置 `NODE_PATH` 为 Codex 随附的 Playwright 依赖目录后执行：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C82|C81|C73' tools/tests/content-settings.test.mjs tools/tests/vlook-selection.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/badge-groups.js
node --check script/theme-vlook-plugin.js
node tools/theme-check.mjs
git diff --check
```

- C82、C81、C73 专项 11/11。覆盖三种显隐、首次手输、菜单保存、`Rd!` → `Rd` 后保留常规键帽、删除和无效回退、勾选往返、递增、连续边界和持久化。Chromium 浅深色核对计算样式和键帽尺寸。
- 全量 124/128。四个失败与 C81 当轮相同，三个缺少外部 VLOOK 原始 CSS，一个是块引用控件的 Chromium `flow-start`／`flex-start` 断言差异，已在未修改的 `HEAD` 上复现。[C81 基线](../20261125_功能测试_VLOOK色号/README.md)
- 静态检查 56 个样式文件零问题，脚本语法及差异检查通过。

## 实际思源 3.8.12

- 在独立的真实思源文档中用 Computer Use 验收。浅色右键为计数任务两片键帽设置 `Rd!` 后，红底、白字、亮边和深色投影可见。光标仍在色号内时去掉 `!`，背景仍红。离开后两片文字变红，恢复默认背景、边框和阴影。
- 复选框选 `Bu` 后，两段未勾选边框都计算为同一蓝色，按钮背景沿用默认。浅色和深色均实测勾选切换，尾号保留。深色往返后仍显示蓝框，计数任务递增到 `+[4]` 并重载确认数值及配色。
- 实景先尝试在色点折叠时键入，按键落到相邻标签。该尝试未作为通过依据。展开色号后实测删除强调后缀，再核对离开时的色号和键帽样式。其它手改、无效和整段色号删除由自动用例覆盖。
- 恢复模式 `0`，关闭独立验收页。通过 `/api/notebook/removeNotebook` 清理已核对身份的临时笔记本和单一文档，随后以 `/api/notebook/lsNotebooks`、`/api/query/sql` 和 `/api/system/getConf` 验证清理及外观。桌面窗口的文档标题与基线一致，文档树中没有验收笔记本。

真实输入法、原生撤销重做及全配色实景保留待验证。缺陷状态保持待验证。
