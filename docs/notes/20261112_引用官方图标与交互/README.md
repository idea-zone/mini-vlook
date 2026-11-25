# 官方引用图标与紧凑标签自查

2026-11-12，0055/C70/ADR050/T30，产品3.7.5、v1.0.8草稿保持。[来源及官方核对](../../sources/20261112_引用官方图标与交互/需求.md)为SOURCE/OBSERVED；历史C69与86项独立保留。

## 自查结论与修复

默认态符合C69轻底色设计，实际Frost浅色填充为color(srgb .959294 .966824 .978039)、14%边界。旧hover为(.94 .952549 .968627)、22%边界，参数有变化，但肉眼反馈太弱；无独立active/focus-visible。前轮验证证明样式切换成立，未充分证明所有交互的视觉可辨识性。

VERIFIED（自动及所见实景范围）：普通链接采用官方litheness iconRef的原始circle/path/circle几何，两个端点与连接路径区别于一般链环；只包装为背景SVG并按主题着色。来源注释及完整ISC许可已加入，无图形重绘或品牌Logo。普通a链接不进入该规则；用户正文中既有Logo网站链接保持。

默认轻标签仍浅6%/暗10%、边界14%；hover改浅14%/暗18%、边界32%；active浅22%/暗26%、边界45%；focus-visible为2px操作色outline、offset2px。无位移或几何变化，120ms只过渡背景/边界；减少动态效果时关闭过渡。未添加原生引用tabindex、角色、子节点或事件处理器。宿主允许焦点时绘制焦点环；配置与默认值、PDF/虚拟引用/数据库标签/徽章边界保持。

## 本轮实际命令

NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=C70 tools/tests/content-settings.test.mjs`：红0/1（旧hover不符合新反馈要求），绿1/1；[红](evidence/red.txt)、[状态专项](evidence/states.txt)。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/content-settings.test.mjs`：10/10、0跳过；[日志](evidence/targeted.txt)。沿用264组合、132次hover和144字体字号组合，新加22配色明暗下的hover/原生鼠标按下/焦点环、节点及onclick不变检查；核对官方原始几何、普通网站链接无引用图标。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：87/87、0失败/跳过；[日志](evidence/full.txt)。历史86项保持独立。
- `node tools/theme-check.mjs`：56文件，dangling/missingOfficial/perThemeMissing/syntax均0；[日志](evidence/static.txt)。
- `node --check script/theme-palette.js`：通过。
- `git diff --check -- script/theme-palette.js styles/vlook-content.css tools/tests/content-settings.test.mjs`：通过；最终文档链接/恢复核对见evidence/diff.txt。

## Computer Use

60414真实“排版元素”及用户现有引用/网站链接：

- 修复前实际读取Frost浅色默认/hover，确认旧反馈有生效但幅度不足；截图before-idle/before-hover。
- 修复后Frost浅色默认/hover及移开恢复已验。为避免顶部面包屑裁切首行，临时向上滚动120px，在完整可见区域观察。默认和hover的rect均59.59375×23px、x340/y227.078125；新hover背景(.920706 .938275 .959216)，边界32%。[测量](evidence/state-metrics.json)。
- Frost暗色默认/hover、官方iconRef在明暗模式的显示，以及与正文中既有软件Logo网站链接的外观区分已观察；hover仍打开原生目标预览。[官方引用图标](evidence/official-ref-frost-light.png)、[暗色图标](evidence/official-ref-frost-dark.png)。
- 本轮没有把原生span改成可Tab焦点元素；真实原生按下/键盘焦点环未观察，按下/焦点由浏览器夹具验证，不能记为实景通过。

恢复初态Frost明亮、button/false、全部其他内容偏好、原四页签及活动“排版元素”、scrollTop540、原文档树与智能体面板，顶栏布局与1280×720视口未改，底栏显示。重载产生内部UUID变化，按文档标题和活动状态核对。没有输入或改写笔记、没有新增文档页签，临时浏览器页已关闭。[初态](evidence/baseline.json)、[恢复](evidence/restored.json)、[截图](evidence/restored.png)。

待验证：其它真实配色、原生按下/键盘焦点、长引用/复杂字体、PDF/复杂嵌套和独立预览等历史范围。0055维持待验证，不提升发布状态。

![官方引用图形与网站链接](evidence/official-ref-frost-light.png)

![悬停增强及原生预览](evidence/after-hover.png)
