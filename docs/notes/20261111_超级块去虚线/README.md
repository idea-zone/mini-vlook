# 超级块去虚线

20261111，MV-BUG-0053/C66/ADR046/T26，v1.0.8草稿和3.7.5保持。

[来源](../../sources/20261111_超级块去虚线/需求.md)为SOURCE/DECIDED。源码及真实因果VERIFIED：v-block-inline-style.css两处规则给列超级块后代.sb和直接div添加0.1em dashed主题边框。两处改border:0，其余flex/box-sizing/margin、内容色/底色/对齐和宿主分栏交互提示保持。

实际命令，NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules：

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=0053 tools/tests/vlook-content.test.mjs`：红0/1，确实捕获嵌套及子块边框；evidence/red.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/vlook-content.test.mjs`：4/4，0跳过；明暗两密度嵌套超级块无边框、flex布局和显式颜色/底色/居中保留；evidence/targeted.txt。
- `node tools/theme-check.mjs`：56文件四类错误0；evidence/static.txt。
- `git diff --check -- styles/v-block-inline-style.css tools/tests/vlook-content.test.mjs`：通过。

CU VERIFIED：60343真实用户指南“排版元素”的同款四段彩色超级块，外层col和两个row、全部直接子块border0；两列与彩色内容保留，宿主分栏分隔提示仍可见。没有输入/编辑内容；关闭本轮示例页签和临时浏览器页，明亮、底栏显示保留。截图右列在当前分屏宽度部分裁切，不宣称极窄全内容可见。实际暗色/其它配色/拖动和全量未重跑，本轮4项与前轮80项分开；0053维持待验证，历史门禁不整体关闭。

![去掉虚线](evidence/light.png)
