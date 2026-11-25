# 设置导航底色续修

20261111，沿用MV-BUG-0040，C59/ADR039/T19。版本v1.0.8仍草稿，产品3.7.5。

[用户截图](../../sources/20261111_设置导航底色/需求.md)为SOURCE。源码因果VERIFIED：config__side仍映射panel冷白背景，而内容使用暖色m-d-bc。局部导航改为content背景/前景/分隔色，并将导航通用交互角色从panel切换为content，搜索框及选中/悬浮/焦点消费同一表面。实际Dock和全局raised保持。

实际执行命令与结果：NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=0039..0042 tools/tests/management-browser.test.mjs`：修复前0/1，导航252/252/253与内容252/249/242不相等，evidence/red.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/management-browser.test.mjs`：修复后3/3、0跳过；随后补两密度和角色断言，由完整回归覆盖最终版本，evidence/targeted.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：最终73/73，0失败、0跳过，evidence/full.txt；包含11配色明暗、两密度导航同底/角色及已有管理页对比和控件操作。
- `node tools/theme-check.mjs`：56文件，四类错误均0，evidence/static.txt。
- `git diff --check -- styles/v-management-surfaces.css styles/v-control-states.css tools/tests/management-browser.test.mjs`：通过。

CU VERIFIED：指定49717真实集市页Bug320明暗观察通过；light导航/内容均rgb(252,249,242)，dark均rgb(31,28,35)。搜索框、导航选中项和细分隔清晰；实际editor与bazaar切换通过。原明亮、内容ID、body模式及设置关闭状态恢复，底栏显示，临时页关闭，见observations.json。真实其它配色/全部子设置/窄窗口未覆盖，0040维持待验证，不扩大为全部管理页关闭；历史73项是前轮，此处73项是本轮重跑。

![浅色集市](evidence/light.png)

![暗色集市](evidence/dark.png)
