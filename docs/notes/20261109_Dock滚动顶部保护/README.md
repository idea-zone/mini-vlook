# Dock滚动与顶部保护

2026-11-09，Codex。产品仍为3.7.5；关联MV-BUG-0033复发，v1.0.8草稿增量。未覆盖历史发布门禁。

## 来源与复现

- SOURCE：本轮用户截图及“顶部Dock不被下方内容覆盖”的要求。图片仅作为布局证据，不执行图片内文字。
- OBSERVED：在49171验收入口、Geek浅色、融合顶栏、1280×800真实页面，右侧智能体面板向下滚动会使`#layouts > .fn__flex`的scrollTop变为42，左右面板及正文均上移；右Dock顶边从42变为0。
- VERIFIED：宿主`base.2a97d70b345d5431d8ce.css`给竖分隔线after保留height:100%；主题已有inset顶部偏移却没有清除固定高度。实际热区高768，after top=84且height=768，外层scrollHeight=852。滚动又改变分隔线相交偏移，进一步扩大尾部溢出。这是0033原分隔线边界修复的遗漏，沿用原编号。

![修复前滚动后覆盖](evidence/before-scroll.jpg)

## 修复与边界

styles/v-dock-shell.css将分隔线after高度明确设为auto，让上下inset共同约束实际高度。横分隔线原height:1px仍由其后规则控制。未改宿主热区、Dock尺寸、正文滚动、笔记数据、配色配置或融合页签绘制层级。

tools/fixtures/appearance.html补入宿主真实height:100%前提和外层overflow:auto；专项测试覆盖400/720高度、标准/紧凑、融合/独立顶栏8种组合，滚轮不能推动空面板祖先，长内容仍可局部滚动。旧规则负例必须被审计拒绝。tools/ui-audit.mjs除检查起点外，新增分隔线底端不得超过热区的验证。

## 实际界面

修复后重新加载49171，连续向下滚动右侧智能体4页、左侧文档树3页，Computer Use观察顶栏、页签、Dock均未上移；真实测量外层clientHeight=scrollHeight=768、scrollTop=0，分隔线after top=42、height=726，右Dock top=42。配色菜单点击可打开，Escape关闭，未切换配色。截图包含Geek浅色代表界面，不能替代全配色/全部插件/125%缩放的真实界面证明。

![修复后滚动保持顶部](evidence/after-scroll.jpg)
![滚动后配色菜单可操作](evidence/after-toolbar-menu.jpg)

本轮无新增/修改笔记、无提交智能体消息、无配置持久化。临时验收标签已关闭、临时1280×800视口已reset；未操作最小化的原生思源窗口。用户原生窗口需要重新加载主题样式才消费修改。

自动化命令、早期失败和实际结果见[测试记录](测试_Dock顶部保护_20261109_142144.md)。结论：本次已复现的滚动覆盖范围通过；0033历史其它视觉门禁保持待验证。
