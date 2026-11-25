# 设置操作按钮常驻边框

20261111，MV-BUG-0036关联0040，C60/ADR040/T20；v1.0.8仍草稿、产品3.7.5。

[用户截图要求](../../sources/20261111_设置按钮边框/需求.md)为SOURCE/DECIDED。源码及实际因果VERIFIED：通用控制状态的idle inset设为透明，覆盖宿主outline按钮默认边线阴影。49717真实应用设置中outline查看/导出/确定等border=0且shadow透明。

实现VERIFIED：仅dialog-setting的outline/cancel按钮增加1px实线，色为content前景35%与内容底混合，border-box。普通/悬浮/聚焦/禁用仍有边线；原有state阴影和焦点独立保留；error/warning不覆盖，text/主按钮不参与。按钮尺寸不随交互状态跳动；本轮增加实际边框后，真实固定宽200px按钮高30px。没有新增API/配置/数据迁移。

实际命令：NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='secondary actions' tools/tests/management-browser.test.mjs`：红0/1，捕获0px而非1px；evidence/red.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/management-browser.test.mjs`：4/4，0跳过；11配色明暗两密度、边线/hover几何/键盘焦点/禁用及text隔离，evidence/targeted.txt。
- `node tools/theme-check.mjs`：56文件，四类错误均0，evidence/static.txt。
- `git diff --check -- styles/v-management-surfaces.css tools/tests/management-browser.test.mjs`：通过。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：本轮完整74/74，0失败、0跳过，evidence/full.txt；历史73项独立。

CU VERIFIED：49717真实Bug320明暗应用设置、常驻边线及浅色键盘聚焦已观察；只按Shift聚焦，没有触发代理确认、导入导出或维护动作。原明亮/页面ID/body顶栏及设置关闭恢复、底栏保持显示，临时页关闭，见observations.json。浏览器前端未挂载截图中的网络伺服“打开浏览器”，精确目标/原生前端、真实其它配色/窄窗口仍待验，不以同类验证声称精确按钮通过；0036/0040历史门禁保留，状态待验证。

![浅色常驻边框](evidence/light.png)

![暗色常驻边框](evidence/dark.png)
