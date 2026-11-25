# VLOOK 内容样式迁移与差异分析

日期：2026-11-07。首轮实现完成，代表性视觉与54项回归通过；完整发布验收未完成，产品元数据保持3.7.5。信息等级分为 SOURCE、OBSERVED、ANALYZED、限定范围 VERIFIED。

## 来源与比较口径

- SOURCE：[官网](https://vlook-doc.pages.dev/)、[源码](https://github.com/MadMaxChow/VLOOK)、[发布记录](https://github.com/MadMaxChow/VLOOK/releases)、[定制案例](https://vlook-doc.pages.dev/vip.html)、[进阶指南](https://vlook-doc.pages.dev/guide2.html)、[探索指南](https://vlook-doc.pages.dev/guide3.html)。V2026.7发布条目未逐条复核，不作为本次具体规则的依据。
- OBSERVED：官网首页标示V2026.10.2，guide2示例仍为V2026.10.1，不能认为所有页面同步升级。
- SOURCE：本机只读参考包 `D:/P04Archive/a_installed/Typora/VLOOK-V2026.10/VLOOK-released-V2026.10.1/released/` 的samples/guide.md、guide2.md、guide3.md；定制源 `D:/P04Archive/a_installed/Typora/VLOOK-V2026.10/vlook-x-bug320.css`。选择器/token按可核对的2026.10.1源码映射。
- OBSERVED：旧入口 `http://127.0.0.1:63792/stage/build/desktop/?r=g6mjuj3`，思源3.8.9、Bug320。新入口 `http://127.0.0.1:61563/stage/build/desktop/?r=2cellve` 已复核内容字体token及浅色提示块加载。
- 官方截图为Owl，本地为Bug320，色相/纹理差别不能直接判为缺陷。字体环境、宽度和示例内容不同，截图不代表像素一致性测试。
- `local-before-*`属于本次会话早期迁移原型，**不是干净原版mini-vlook基线**。`official-bug320-cover.jpg`停在Preparing，只是失败加载记录，不作为封面通过证据。

## 可定制能力与配置映射

内置功能、导出参数与增值定制服务是不同层次；定制案例不代表每项都有公开运行时开关。本轮新增CSS配置接口，没有新建设置面板，也没有下载字体。

| 官方能力/来源 | 当前入口或建议配置维度 | 结论/本轮范围 |
|---|---|---|
| 配色、Light/Dark、预置色号（guide） | styles/vlook/*.css → my-theme-config*.css / theme-conifg*.css → --m-* / --b3-* | 可直接复用；新增内容派生token。“24个彩色色号”未从图卡逐项复核，不据此硬编码枚举 |
| 八种字体组合（guide3字体风格） | 系统、书籍混排、正楷、亲和、活力、优雅、清新、手写；正文/标题/粗体/代码字体栈 | 需适配；八张官方示例可核对，部分需WebFont或安装字体。本轮只映射角色 |
| 白天/黑夜封面、插图、动画（guide2/vip） | 封面明暗资源、动画开关、减少动态效果 | 需宿主支持；思源题头不等于VLOOK整屏封面，本轮保留题头 |
| 纸张、代码/导航背景（配色源/定制） | 图片、透明度、重复方式；正文--m-d-bi | 正文可迁移，导航需适配；本轮提供根容器vlook-paper属性，复用现有资源 |
| 斜角、水晶、内弧、圆角（用户清单/定制方向） | 独立几何枚举和半径token | 需适配；本轮仅现有圆角，其余精确官方选项未逐项验证 |
| Alert、引用、标签、粗体/下划线/高亮（guide/guide2） | .callout[data-subtype]、.bq、现有行内规则 | 需DOM映射；本轮调整Alert/普通引用，保留行内排版 |
| 页签组（guide2） | .tabs、.tabs-list > .tabs-tab[aria-selected] | 需适配；已实现原生内容页签及嵌套选中态，不涉及document-tabs.js宿主页签 |
| 卡片链接/按钮风格（guide2） | custom-f~="card"；扁平/渐变/浮雕/立体可作为后续枚举 | 需适配；本轮卡片表面/边框变量与链接色，未新增按钮风格UI |
| 表格、代码、图片题注、Mermaid（guide/guide2） | table th/td、.code-block > .hljs | 外观可迁移；本轮保留表格反差/间距，调整代码背景/字体/边界；自动编号索引需宿主 |
| 导航中心、玻璃效果、按钮轮廓、激光笔（guide3/定制方向） | 插件或导出模板配置 | 当前CSS无法完整迁移；毛玻璃/液态玻璃等精确菜单未逐项核实，不增加虚假开关 |
| HTML/PDF、脚注、语言包、资源、发布辅助（guide3） | 导出插件、模板与资源策略 | 单靠主题CSS无法迁移；思源自带导出/脚注不等于VLOOK的发布页工具 |

## Token与选择器

既有配置文件继续负责来源到--m-* / --b3-*的转换；styles/vlook-content.css负责派生内容token及正文规则，在theme.css宿主适配层之后导入。删除此条import即可回退本轮内容覆盖，未改写官方配色源。

| 官方概念 | 现有变量 | 新token/消费者 |
|---|---|---|
| 标题字体 | --v-f-fm-title | --vlook-content-heading-font；NodeHeading > [spellcheck]，真实spellcheck=false |
| 代码字体 | --m-v-f-fm-code | --vlook-content-code-font；.code-block > .hljs |
| 文档表面/边线 | --m-d-bc / --m-pn-c-a | --vlook-content-surface / --vlook-content-border |
| 代码背景 | --d-cb-lg / --d-cb-dk | --vlook-content-code-bg，随data-theme-mode变化 |
| 引用背景 | --bq-bg-lg / --bq-bg-dk | --vlook-content-quote-bg，排除自定义颜色及custom-f引用 |
| 大/小半径 | --m-v-r-b / --m-v-r-s | --vlook-content-radius / --vlook-content-small-radius |
| 纸张资源 | --m-d-bi | --vlook-content-paper，正文根容器custom-f~="vlook-paper" |
| Alert语义色 | --m-ac-bu/gn/pu/og/rd/gy及-a | 按NOTE/TIP/IMPORTANT/WARNING/CAUTION等subtype派生 |
| 页签current的db/df/pn-c-a | --m-d-bc / --m-d-fc / --m-pn-c-a | 选中表面、前景、0 0 4px阴影，直系选择器隔离嵌套状态 |
| 表格反差/间距 | --m-d-fc-a / --m-d-bc / --m-tbl-cell-padding | th/td，保留既有important反差，不增加裁切 |
| 卡片边界 | --card-bg-border-color | 局部变量覆盖旧important规则所消费的值 |

优先在既有my-theme-config*.css、theme-conifg*.css调整源角色；只改变正文时覆盖--vlook-content-*。字体fallback不保证跨系统一致。纹理属性须位于正文根容器，普通段落同名属性不代表整页开关；本轮没有设置UI自动挂载此属性。

## 截图与差异

Computer Use保存以下证据。旧端口矩阵1280×720；最后恢复浅色、文档开头并reset临时视口。新端口默认视口只复核加载及提示块，不冒充完整矩阵重跑。

### 定制封面与正文

![官方定制案例](evidence/official-customization.jpg)
![本地题头正文](evidence/local-light-body.jpg)

OBSERVED：官方定制案例含整页品牌封面；本地题头处于编辑文档内，周围有顶栏、Dock和智能体。ANALYZED：可复用素材/配色角色，整屏封面动画需独立模板。本轮保留宿主布局、标题编号和已有纹理。

### 引用与提示块

![官方Owl提示块](evidence/official-alerts.jpg)
![本地浅色提示块](evidence/local-light-alerts.jpg)
![本地深色提示块](evidence/local-dark-alerts.jpg)

OBSERVED：Owl偏柔和填充、顶部色线与彩色标题；Bug320定制源采用彩色边框和标题段渐变。VERIFIED：本轮沿用语义色，使用随内容流动的.callout-info标题背景，避免固定2.625em色带与长标题错位，标题用正文前景，保留原生折叠/编辑控件。普通引用使用bq-bg，无额外阴影/边框，排除自定义引用。这是编辑态可读性适配，不是逐像素复刻。

![新端口61563复核](evidence/local-new-port-alerts.jpg)

新端口为浅色，5个callout，字体token已解析；截图可见内容样式生效。新构建宿主顶部有独立布局表现，此图不作为顶栏几何验收。

### 内容页签

![官方页签](evidence/official-tabs.jpg)
![本地原生嵌套页签](evidence/local-light-tabs.jpg)

OBSERVED：官方组头居中紧凑、有类型图标；本地全宽、带新增控件，嵌套组可左侧布局。VERIFIED：本轮映射选中表面/字重/阴影及焦点；未照搬.tab-group-wrap > .current，未重写原生选择/持久化或增加类型图标。

### 代码块

![官方代码](evidence/official-code.jpg)
![本地浅色代码](evidence/local-light-code.jpg)
![本地深色代码](evidence/local-dark-code.jpg)

OBSERVED：官方含行号、代码页签、复制/换行等发布工具；本地保留macOS式标题条及思源语言/复制菜单。VERIFIED：正文用官方明暗背景（本配色白/黑）、代码字体、圆角边框并去除额外阴影。行号、当前行、题注及换行由不同编辑器负责，本轮未伪造工具栏。

### 表格、卡片、纹理的边界

当前加载的“表格”段只有说明，没有用于截图的表格行；也未观察到可比卡片样例。本轮不改写用户笔记。表格夹具验证可编辑单元格及无裁切；卡片变量适配、纹理入口已实现，但真实卡片、纹理属性开关、导出及全配色内容视觉仍待验证。缺元素不算通过，不用代码截图代替表格证据。

## 实施与验证

顺序：颜色/字体 → 引用/提示块 → 原生页签 → 代码/表格 → 卡片/链接 → 纹理入口。源码styles/vlook-content.css及theme.css；回归tools/tests/vlook-content.test.mjs；缺陷MV-BUG-0046。

实际命令（主题根目录）：

```powershell
node tools/theme-check.mjs
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/vlook-content.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
```

- STATIC：56文件；dangling=0、missingOfficial=0、perThemeMissing=0、syntax=0。
- AUTO：内容专项3/3，完整54/54，失败0、跳过0。新测试启动Edge计算样式，覆盖Bug320明暗、嵌套选中、长标题不压正文、自定义引用、宿主页签隔离、表格编辑及焦点outline。全套已有测试不等于新内容层的全部配色测试。
- 环境尝试：缺NODE_PATH、临时路径过长、沙箱debug pipe曾阻止启动。配置运行时后，经自动审批运行本机Edge测试进程，最终通过。tools/.backup/runtime-init.mjs仅是本机辅助，不是产品依赖。
- CU：官方定制/Alert/页签/代码；本地题头正文、明暗Alert/代码、浅色嵌套页签；新端口浅色Alert。未写正文，旧端口恢复浅色/开头并reset临时视口；新端口保持浅色、返回开头。
- 已覆盖范围通过。设置面板、字体下载、发布/演示工具、真实表格/卡片/纹理、全配色内容，以及历史125%/原生窗口恢复门禁仍保留，不据此放行整版。

## 后续建议（ANALYZED，未实施）

先把token暴露到配置UI，补字体资源策略、Alert风格枚举及真实表格/卡片样例。封面、自动题注、索引、导航中心和演示工具交给宿主/插件层。新设置需有默认值、重置、明暗继承、卸载恢复契约；未确认的官方选项不直接写成产品枚举。
