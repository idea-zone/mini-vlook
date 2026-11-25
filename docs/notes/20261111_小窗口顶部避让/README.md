# 小窗口顶部避让修复

20261111，MV-BUG-0051关联0018/0020；C62/ADR042/T22，v1.0.8草稿和产品3.7.5保持。

[用户来源](../../sources/20261111_小窗口顶部避让/需求.md)为SOURCE。源码因果VERIFIED：主题v-dock-main对desktop前缀、body--win32的fullscreen直接block__icons/protyle-breadcrumb高权重设置padding-right:10px；宿主3.8.10独立窗口原预留168px、一般全屏按b3-fullscreen-controls-width+8、WCO按b3-window-controls-width+8，均被主题覆盖。宿主原CSS只读于D:/P04Archive/aSoft/SiYuan/resources/stage/build/app/base.6c4a84183d50f913e848.css；不改宿主文件。

修复VERIFIED：只移除主题右侧10px覆盖，左侧10px保留；宿主按前端/平台/窗口状态决定按钮避让。作用于共享两种标题栏结构，覆盖闪卡/图谱/编辑器等实际消费fullscreen结构的小窗口；不声称没有该结构的所有窗口已覆盖。无新监听/API/配置/数据迁移。

实际命令（NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules）：

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=MV-BUG-0051 tools/tests/management-browser.test.mjs`：红0/1，真实宿主规则置于主题前，捕获10!=168；evidence/red.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/management-browser.test.mjs`：6/6，0跳过；两宽640/1920、两密度、三窗口结构×五前端/平台/状态分支，共120组合，检查右预留与业务按钮距caption至少8px；evidence/targeted.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：最终76/76，0失败/0跳过；evidence/full.txt。历史75项独立。
- `node tools/theme-check.mjs`：56文件，四类错误均0；evidence/static.txt。
- `git diff --check -- styles/v-dock-main.css tools/tests/management-browser.test.mjs`：通过。

CU OBSERVED/VERIFIED限定：只用用户60343浏览器页，734px实际视口，真实闪卡全屏/退出（card__main fullscreen）和真实全局关系图全屏/退出，标题栏按钮分开可达；浏览器原预留8px保留。首次截到切换完成前的非全屏对话框，已重新观察真正fullscreen并覆盖证据，不计首帧通过。恢复操作期间个别定位超时/节点失效，重观察后页面明亮、无内容页、无fullscreen和闪卡、底栏显示；用户原页保留未关闭。智能体浮动面板已打开；缺少初始截图，侧栏浮动展开状态未能精确对照，不声称整体布局精确恢复。observations.json及restored.png保留实际状态。

浏览器不具备Electron系统caption，因此实际原生最大化碰撞是否完全解决仍待验；本次以宿主CSS镜像自动几何证明修复，不能把浏览器全屏冒充原生最大化。其它真实小窗口类型、明暗/密度全矩阵、原生恢复仍保留，0051状态待验证，关联0018不整体重开或关闭。

![闪卡实际全屏](evidence/flash-fullscreen.png)

![图谱实际全屏](evidence/graph-fullscreen.png)
