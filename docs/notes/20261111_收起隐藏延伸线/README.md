# 收起笔记本隐藏底部延伸线

2026-11-11，限定范围VERIFIED，MV-BUG-0049。用户截图及要求为SOURCE/DECIDED：收起末笔记本时不显示底部延伸线，只有展开时出现。原实现只看最后着色行，遗漏根节点aria-expanded。

修复在原尾线标记分配前匹配最后行所属notebook根；根存在时仅aria-expanded=true允许标记，false/未知不画尾线。根因虚拟化不在DOM而仍有该笔记本文档行时，保留已展开的子行推断，避免长列表深滚动时丢色；显式false优先覆盖残留子行。MutationObserver新增aria-expanded监听，不新增定时器/配置/写入。收起即由原active清理映射还原列表标记和flex尾线，根行12px色块及展开内容3px线不变。

## 自动验证与实际命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'final notebook rail' tools/tests/appearance-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'MV-BUG-0049' tools/tests/appearance-browser.test.mjs
node --check script/notebook-colors.js
node tools/theme-check.mjs
git diff --check -- script/notebook-colors.js tools/tests/appearance-browser.test.mjs
```

[修复前0/1](evidence/red.txt)精确捕获collapsed时仍有color=2；[最终专项5/5，0跳过](evidence/green.txt)。末线用例补：其它笔记本展开但末根false/有残留子行时隐藏；true恢复；展开根无子行仍可画尾线；纯收起根无尾线；虚拟根卸载但子行存在保留尾线；根重新出现且false覆盖推断；原resize/虚拟占位/空树/销毁及11配色明暗两密度保持。原颜色/宽度/灰点/箭头专项继续通过。JS语法及diff检查通过；theme-check为56文件、四类问题均0。本轮未重跑完整套件，之前72项作为历史验证。

## Computer Use与恢复

指定49717工作区，本轮基线Bug320/light、未融合、末笔记本收起。[初始收起](evidence/collapsed.jpg)：aria-expanded=false，列表颜色null、::after content:none，根行色块保留。真实点击末笔记本展开：[展开](evidence/expanded.jpg)，aria-expanded=true、尾色5、高162px，渐隐保持。再点收起：[恢复](evidence/collapsed-after-toggle.jpg)，false/null，无延伸线。仅切换该根节点，没有点击文档、编辑内容/AV、调整配色/模式/窗口或viewport。

palette/mode/merged、当前文档稳定node-id和13根展开状态与 [baseline.json](evidence/baseline.json) 一致，见 [restored.json](evidence/restored.json)。底栏显示，临时验收标签已关闭。真实仅当前浅色代表，其他配色/模式由自动回归；原生/125%等历史门禁保留。0049回到待验证，本次条件修复通过，不整体关闭。

关联v1.0.8 C57/T17、ADR037条件修订；版本草稿及3.7.5保持。
