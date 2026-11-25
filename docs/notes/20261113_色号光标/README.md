# 色号插入光标修复

2026-11-13，0056/C72/ADR052/T34；v1.0.8草稿及产品3.7.5保持，前轮95项独立保留。

[SOURCE](../../sources/20261113_色号光标/需求.md)：用户截图报告色号内光标不可见。OBSERVED：60414/Frost浅色的caret为继承正文rgb(151,184,122)，背景color(srgb .713137 .721373 .737843)，对比不足。

限定范围VERIFIED：在已有head样式表中为正文em sub（排除AV）设置caret-color:#202124。包含独立色号和徽章尾号，沿用原文本/底色/显隐/节点/处理器。原生色号底由35%主题色与65%白混合，明暗均为浅底，因此深色caret在默认背景下保持对比；不改变正文光标。不新增事件、配置或几何测量，随原controller卸载移除。显式自定义深色号背景不在此次原生背景保证范围。

## 实际命令

NODE_PATH使用本机codex-primary-runtime/dependencies/node/node_modules。

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='color-code caret' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/badge-color-visibility.js
node tools/theme-check.mjs
```

[专项1/1](evidence/targeted.txt)：11配色×明暗×两密度×三模式132组合，检查原生背景与caret对比>=3、普通正文及AV不受覆盖、原DOM不改、卸载恢复。后续加强真实选区变化及展开断言；不能仅以caret计算值代替色号已展开。相同选区重复设置不会必然触发selectionchange，夹具用两个不同偏移模拟实际光标移动。

[完整96/96](evidence/full.txt)，零失败/跳过；完整执行时包含初版新增对比测试，最终专项另补展开/正文隔离断言与保留caret截图，未重复全量。[静态](evidence/static.txt)56文件，dangling/missingOfficial/perThemeMissing/syntax均0；node --check和差异检查通过。

## Computer Use与视觉证据

60414真实Frost浅/暗检查同款1O的g色号。初次点击因展开移动命中零宽边界，不能当作色号内验证；随后使用原生selectText及方向键，将光标确实放入色号文本，暗色记录selection=1O的g、offset4，caret=rgb(32,33,36)。回到浅色后各色号计算值仍为深色。

[浅色实景](evidence/real-light.png)、[暗色实景](evidence/real-dark.png)。浏览器截图默认隐藏闪烁caret，因此这两图仅证明上下文和展开形态，不能据此声称实景黑线视觉充分。补充使用浏览器渲染测试caret:initial的[保留插入光标截图](evidence/caret-visible.png)，已实际查看，作为夹具渲染证据。

[恢复记录](evidence/restore.json)：Frost/light、页签文本/选中、底栏显示均与初始一致，未改笔记、内容设置、窗口尺寸；临时浏览器页已关闭。点击导致文档自动滚动，初始精确滚动位置未记录，不声明滚动恢复。

状态待验证：真实原生闪烁黑线的视觉充分性、复杂输入法/显式深背景等待验，保留历史门禁，不提升发布状态。
