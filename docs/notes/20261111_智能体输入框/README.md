# 智能体输入框修复记录

2026-11-11，MV-BUG-0050，关联0039；v1.0.8保持草稿、产品3.7.5。

SOURCE见[用户反馈](../../sources/20261111_智能体输入框/需求.md)。OBSERVED：实际宿主3.8.10的composer-host复用.protyle，命中v-dock-main.css的important正文背景，出现米黄网格纸；源码与前后样式因果VERIFIED。

实现与限定验证VERIFIED：仅.agent-chat输入区域及composer-host采用panel背景/前景、细边和1px focus-within描边；important覆盖限定于composer-host。正文纸纹保留，没有新增监听器、配置、API或数据变更。11配色×明暗×两密度自动检查、夹具输入/焦点/禁用发送及720px边界通过。真实49717 Bug320明暗与聚焦已观察，未写入或发送消息；模型/图片/审批/模式按钮可见，空输入发送保持禁用。

恢复原明亮、内容ID与body模式，智能体栏恢复关闭，底栏保持显示；临时页已关闭。baseline在打开栏后记录，observations另标initialAgentVisible=false。真实其它配色/窄窗口/有内容会话/浮动面板未验，不以夹具冒充CU；0039及历史发布门禁保持。

实际命令（NODE_PATH为C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules）：

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=MV-BUG-0050 tools/tests/management-browser.test.mjs`：红0/1，确实捕获纸纹，见evidence/red.txt。
- 首次修复后发现测试url引号序列化差异，修正比较去除引号后重跑；不是产品差异。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/management-browser.test.mjs`：专项3/3、0跳过，evidence/targeted.txt。
- `node tools/theme-check.mjs`：56文件，四类错误均0，evidence/static.txt。
- `git diff --check -- styles/v-management-surfaces.css tools/tests/management-browser.test.mjs docs/notes/defects/index.md`：通过。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：完整73/73，0跳过、0失败，evidence/full.txt；历史72项独立。

![浅色](evidence/light.png)

![暗色](evidence/dark.png)
