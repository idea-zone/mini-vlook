# 内容设置按钮与块引用样式

2026-11-12，MV-BUG-0055（块引用）、关联0036（入口按钮）；C68/ADR048/T28。产品3.7.5、v1.0.8草稿保持。[来源与用户选择](../../sources/20261112_块引用样式/需求.md)为SOURCE/DECIDED。

## 实现与依据

OBSERVED：旧CSS把块引用与PDF标注共用2px粗框和彩色括号伪元素；配置只有枚举，没有布尔开关。VLOOK链接和按钮链接是视觉参考，不转换思源节点为Markdown或HTML链接。

VERIFIED（自动及所见实景范围）：入口仍为button/menuitem，新增1px边框、4px圆角、16px currentColor滑杆SVG，保留键盘与焦点行为。block-ref默认正文色、主题色6/3px细虚线下划线和悬停浅底；普通链接使用--a-c及悬停--a-o-c，背景/线清空；紧凑按钮使用现有content选中/悬停前景及底色、edge边框、4px圆角、0 4px padding。保持行内换行和正文行距。

新字段blockRefStyle=reference、blockRefBrackets=false，版本仍1；未知/非法值回退默认，布尔只接受true/false。根属性明确映射为data-mv-content-block-ref-style及data-mv-content-block-ref-brackets。复用原保存串行、失败回滚、预览/取消/重置/卸载，checkbox纳入禁用和焦点循环。无需正文监听器或笔记数据迁移。

旧装饰仅保留在PDF标注和既有custom-codelabel-wz徽章；新规则排除.av__celltext和徽章，虚拟引用和引述块不变。覆盖正文、.table__cell-rich及.b3-typography中的明确block-ref span标记；不将所有普通a链接当作块引用。显式行内文字/背景色优先。

## 实际验证命令

NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=0055 tools/tests/content-settings.test.mjs`：初始红0/3，捕获缺默认字段、SVG缺失和控件缺失；[红日志](evidence/red.txt)。首次基础矩阵绿3/3后补充实际前景和悬停检查，最终专项以以下8项为准。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/content-settings.test.mjs`：最终8/8，0失败/跳过；[专项日志](evidence/targeted.txt)。新增3项，其余5项是既有配置/布局回归。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：85/85，0失败、0跳过；[完整日志](evidence/full.txt)。历史82项及其他阶段验证独立保留。
- `node tools/theme-check.mjs`：56文件，dangling/missingOfficial/perThemeMissing/syntax全部0；[日志](evidence/static.txt)。
- `node --check script/content-style.js`、`node --check script/content-style-config.js`、`node --check script/theme-palette.js`：通过。
- `git diff --check -- script/content-style-config.js script/content-style.js script/theme-palette.js styles/v-block-inline-style.css styles/v-dock-settings.css styles/vlook-content.css tools/tests/content-settings.test.mjs`：通过，最终文档/链接检查见evidence/diff.txt。

矩阵为11配色×明暗×两密度×三样式×两括号状态=264组合，并在关闭括号分支执行132次真实hover。检查实际前景token解析、虚线/边框/填底、括号、长文本换行、26px行高和文档坐标几何稳定、节点身份/目标/静动态标记/原onclick保持。覆盖连续中英文引用、富文本单元格、显式颜色，逐配色对比PDF/虚拟/AV标签/徽章不因配置改变。生命周期覆盖旧配置、非法布尔值、预览撤销、默认、失败重试、写入禁用/关窗拦截、保存重载和卸载清理。

中途测试修正：虚拟引用已有color transition导致切配色瞬时取色不同，夹具禁用过渡后比较稳定值；hover自动滚动改变视口y，改比较文档坐标而非把滚动误判为样式位移。未放宽线高/节点或颜色要求。

## Computer Use

60414指定空间，真实用户指南“排版元素”。实际所见VERIFIED：入口边框/SVG与三项下拉/兼容分组/默认关闭开关；Bug320明亮三种样式、按钮括号开启；Bug320暗色按钮及默认引用链接；Note明暗默认引用链接，Thinking明亮设置与恢复。实时选择、保存应用均通过，自动另覆盖预览取消与重载等边界。

原生交互：真实“块引用”目标20200812220555-lj3enxa，悬浮仍生成.block__popover显示“请从这里开始”内容；点击预览“在新页签中打开”进入真实引用目标，新页签随后关闭。普通单击引用未改变当前页签，不将其记作直接导航通过。[悬浮](evidence/native-hover-preview.png)、[原生目标页签](evidence/native-jump.png)。未编辑笔记。

恢复核对：初态Thinking明亮、原三页签/活动“排版元素”、大纲与智能体面板、scrollTop540，内容偏好为reference/false。测试结束上述状态一致，视口1280×720、顶栏布局未改、底栏显示；新增目标页签和临时浏览器页已关闭。[初态](evidence/baseline.json)、[恢复](evidence/restored.json)、[恢复截图](evidence/restored.png)。实际设置保存过测试值后恢复原值；配置中新增默认字段符合兼容方案，不宣称JSON字节未变。

待验证：真实所有11配色/三样式完整矩阵，真实PDF/虚拟引用/徽章及数据库字段，独立阅读预览和长引用复杂嵌套。自动夹具不是这些实景范围的替代，0055和0036保留待验证，发布门禁不提升。

![按钮入口](evidence/entry-thinking-light.png)

![块引用配置及兼容开关](evidence/settings-thinking-light.png)
