# 页签内闪卡顶部表面

20261111，MV-BUG-0036关联0020，C63/ADR043/T23；v1.0.8草稿与3.7.5保持。

[来源](../../sources/20261111_页签内闪卡顶部/需求.md)为SOURCE。真实DOM与源码因果VERIFIED：页签内结构为#layouts .layout-tab-container > [data-id] > .card__main，旧统一toolbar色导致第二条紫色实栏。限定非fullscreen直接标题栏使用内容底/前景/状态角色，圆角0、1px内容分隔线；样式生成源同步。对话框和fullscreen仍用既有toolbar，独立窗口content政策保持；C62按钮预留不改。无API/配置/迁移或新增监听。

实际命令（NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules）：

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='embedded flashcard' tools/tests/management-browser.test.mjs`：红0/1，紫色128/100/169与内容252/249/242不等，evidence/red.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/management-browser.test.mjs`：7/7，0跳过；新增11配色明暗两密度检查内容同底/角色/圆角/分隔及hover别名、fullscreen恢复toolbar，已有测试检查对话框独立角色，evidence/targeted.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：77/77，0失败/0跳过，evidence/full.txt；历史76项独立。
- `node tools/theme-check.mjs`：56文件四类错误0，evidence/static.txt。
- `node tools/control-style.mjs`：生成前后Get-FileHash一致，幂等通过。
- `git diff --check -- styles/v-management-surfaces.css styles/v-control-states.css tools/control-style.mjs tools/tests/management-browser.test.mjs`：通过。

CU VERIFIED：60343临时浏览器页真实“在新页签中打开”闪卡，Bug320明暗顶部同内容、图标清晰、分隔线可见；真实筛选菜单可打开；暗色fullscreen恢复主题色/白字，退出恢复内容表面。没有复习操作。打开入口同时生成了两个临时review页签，已关闭重复项并在验收后清理剩余项；恢复明亮、无内容页、无fullscreen、底栏显示，临时浏览器页关闭，用户原浏览器页未关闭。observations.json保存计算值。

其它真实配色/有任务计数/独立窗口/窄宽/其它不同渲染器的页签未验；此规则覆盖复用card__main的页签窗口，不泛称所有SiYuan特殊页签已验证。0036/0020历史门禁保留。

![浅色](evidence/light.png)

![暗色](evidence/dark.png)
