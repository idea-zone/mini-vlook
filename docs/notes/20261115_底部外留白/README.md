# 内容页底部外留白修复与验收

2026-11-15，MV-BUG-0026 / C77 / ADR057 / T41。用户[来源](../../sources/20261115_底部外留白/需求.md)与截图已查看，上一轮C76/122项结果保留为历史。

## 根因与实现

OBSERVED：C76只有正文末尾至少46px滚动留白，整个布局仍到达窗口底边。参考Savor的8px内容面板底部外边距，桌面#layouts统一margin-bottom:8px；整体只施加一次，分屏、侧栏和底部Dock不逐层叠加。继续沿用底部圆角与窗口主题底色，不新加全宽状态条。

实际宿主还为#layouts设置min-height:100%，其父级是横向flex；仅添加margin时实际底边仍为720，margin被挤到窗口外。补min-height:0允许跨轴收缩，真实底边变712，父层scrollHeight/clientHeight均688，无额外外层滚动。夹具补回宿主min-height:100%与横向flex父级以覆盖此差异。

桌面主窗口、融合及独立窗口使用相同8px；移动前端和body--mobile排除。胶囊已有ResizeObserver随中央区域边界更新，保持距中央内容底14px，标准主窗口距视口底由14变22px；紧凑宿主内部间距可能进一步抬高。原正文max46px padding保持，宿主隐藏仅留Dock也仍有外留白。无需新监听器、公共API、持久配置或笔记改写，卸载CSS后宿主默认几何恢复。

## 自动命令与结果

环境NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --test-name-pattern='C76|C77' --import ./tools/.backup/runtime-init.mjs tools/tests/shell-browser.test.mjs`：首轮4/5，测试循环在上一轮移除status后未重挂，下一宽度等待不存在节点超时，修正夹具保留并重挂原节点；v2为5/5。实际界面发现min-height约束后，补宿主结构并修正min-height，v3最终5/5，9018.2ms。日志.cache/status-gap-targeted.txt、status-gap-targeted-v2.txt、status-gap-targeted-v3.txt。保留失败，不将夹具失败当成视觉通过。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：最终123/123，fail/cancelled/skipped/todo全0，154339.5ms；日志.cache/status-gap-full.txt。
- `node tools/theme-check.mjs`：56文件，dangling/missingOfficial/perThemeMissing/syntax全0。
- `node --check tools/tests/shell-browser.test.mjs`：退出0。
- `git diff --check -- styles/v-dock-shell.css tools/fixtures/shell.html tools/tests/shell-browser.test.mjs docs/notes/defects/index.md docs/artifacts/spec_index.md docs/sdd/README.md docs/artifacts/V1/v1.0.8+20261109 docs/notes/20261115_底部外留白 docs/sources/20261115_底部外留白`：通过；新增报告/来源/ADR另检查行尾空白和冲突标记，通过。

覆盖44组配色/明暗/密度检查实际布局底边距8px、胶囊自身14px定位；1280/640/360px、两顶栏模式、独立窗口标记、隐藏/移除status、横向flex宿主父级、无额外溢出及移动端排除。已有侧栏/底部区域、分屏与卸载回归通过。

## Computer Use 实景

指定60414空间r=22vya5a。新基线是Aurora明亮、非融合、标准密度、1280×720、当前排版元素页签、滚动[583,0]；没有套用前轮Frost基线。

- Aurora明暗：layout底部8px，标准状态胶囊距视口底22px；浅色截图清晰显示页面底部圆角和8px外侧带。父级scrollHeight=clientHeight=688。
- 宿主融合+紧凑+隐藏：8px外间距保留，仅Dock显示；紧凑内部宿主间距使胶囊距视口底26px，仍随中央内容区域定位。紧凑切换时测试标签连接重建，重新打开指定地址后核对配置，再完成隐藏和恢复，未绕过UI写配置。
- 360×640：8px外间距保留，父级608/608无额外滚动，胶囊距底22px。
- 最终恢复Aurora明亮、原非融合/标准、完整胶囊、1280×720、原排版元素页签；原生滚动由577向下6px复核回[583,0]。临时标签已关闭，未修改笔记。

证据：[明亮](evidence/aurora-light.png)、[暗黑](evidence/aurora-dark.png)、[融合紧凑隐藏](evidence/compact-merged-hidden.png)、[窄窗](evidence/narrow-light.png)、[最终恢复](evidence/restored.png)。截图与稳定后的只读几何联合判断，切换期间一帧旧胶囊位置不作为最终位置。

## 结论与限制

本轮范围VERIFIED，MV-BUG-0026保持待验证，整版v1.0.8仍草稿。未新增真实底部Dock展开、独立窗口和分屏实景，不以夹具替代这些验收；其它历史未验边界保留。未提升产品版本3.7.5。
