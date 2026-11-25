# VLOOK 内容配置与布局实施记录

日期：2026-11-09。项目名mini-vlook-2对应当前mini-vlook目录，主题版本保持3.7.5。已完成本轮内容配置、布局修复、59项回归及代表性Computer Use验收；整版历史发布门禁仍保留。

## 来源、版本与证据等级

- SOURCE：用户批准的实施计划；[历史迁移记录](../20261107_VLOOK样式迁移/README.md)。旧记录的54项和截图仅为历史证据。
- SOURCE：[VLOOK官网](https://vlook-doc.pages.dev/)、[GitHub源码](https://github.com/MadMaxChow/VLOOK)、[基础指南](https://vlook-doc.pages.dev/guide.html)、[进阶指南](https://vlook-doc.pages.dev/guide2.html)、[探索指南](https://vlook-doc.pages.dev/guide3.html)、[定制服务](https://vlook-doc.pages.dev/vip.html)。本轮重新浏览官网/仓库，并用Computer Use核对三份指南及定制页。
- OBSERVED：首页和定制页显示V2026.10.2，基础指南内容日期为2026-10-12/V2026.10.1。页面版本不完全同步；没有将官网版本号当作本机源码版本。
- SOURCE：本机只读VLOOK 2026.10.1发布包及Bug320定制CSS；字体角色同时核对发布包themes/vlook/pages-dev/fs-{zen,yuan,dyn,ink}-min.css中的字体名，未复制其中的网络font-face。
- OBSERVED：起始入口62992，续作入口49171；均为思源3.8.9、同一工作空间。基线62992为Bug320浅色、左右面板展开、排版元素文档开头；新入口经API核对同一验收文档ID后继续。
- VERIFIED：下述实际执行的测试与截图范围。ANALYZED：未实施的宿主/插件能力及后续建议。没有把配色差异一概当作缺陷。

## 官方可定制内容与本轮落点

| 官方能力及核对入口 | 当前配置/原生块 | 本轮处理与迁移边界 |
|---|---|---|
| 主题配色、明暗模式、预置色号（基础/探索指南） | 既有11套配色、--m-* / --b3-* | 复用；不另建颜色编辑器。色号图卡和文档语法不等于配置面板的颜色枚举 |
| 八种字体风格（探索指南） | 字体组合设置；正文、标题、粗体角色 | 跟随主题+八种本地组合；缺字体时回退。代码和公式使用原角色，不新增字体下载 |
| 封面/封底、明暗插图、品牌动画（进阶/定制页） | 思源题头及内容块 | 记录映射条件；整屏封面和动画需模板/宿主结构，本轮不构造 |
| 纸张及代码/导航背景（定制主题与来源CSS） | --m-d-bi、正文纹理设置 | 正文可跟随配色或关闭，不改Dock。代码/导航底图的独立配置未开放 |
| 几何、圆角、边框（来源CSS/定制案例） | --vlook-content-radius / small-radius | 提供跟随、直角、小圆角、柔和圆角；水晶/内弧等复杂几何仍需独立适配 |
| 段落缩进、行距、字体、行内标签/高亮（基础/进阶指南） | 原生段落与行内属性 | 增加紧凑/标准/宽松间距；保留既有行内标记、编号和显式格式 |
| GSA常规/扁平/强调（进阶指南8.1） | .callout、六项配置中的提示块 | 本地暴露跟随配色/柔和填充/标题分区，是思源适配选项，不冒称与官方三个枚举一一等价 |
| 页签组及三种定制风格（进阶指南7） | 原生.tabs/.tabs-list/.tabs-tab | 保留原生横向及嵌套交互，增加长标题局部滚动；不移植导出插件的类型图标/编号 |
| 卡片链接、普通/次要/强调按钮（进阶指南3） | custom-f=card及已有链接样式 | 卡片宽度/内部标题适配窄区域；不新增按钮风格设置或自动链接摘要 |
| 表格格式、合并/冻结/汇总/着色（基础指南6） | 原生table与表格设置 | 跟随/简洁边线/隔行底色；长表格局部滚动。合并、编辑、冻结及数据库仍由宿主负责 |
| 代码语言/当前行/macOS样式、题注（进阶指南2/6） | 原生.code-block、.hljs | 保留原生语言/复制控件和代码字体，长行局部滚动；不伪造行号、题注或发布工具条 |
| 图片版式/题注、Mermaid/公式（基础/进阶指南） | 原生图片与图表渲染 | 图片已实际核对；题注索引、自动编号和脚本图表专属功能未新增 |
| 导航中心、演示/激光笔、PDF/HTML、脚注、语言包（探索指南） | 宿主/导出插件 | 需要插件或宿主支持；仅建立差异清单，不用CSS模拟整套交互 |

定制服务页展示的是服务入口和案例，不是完整公开配置API；玻璃效果、斜角等未逐项核实的菜单选项仍不得作为已实现功能。

## 设置使用与接口

入口：右上角配色菜单 → **内容样式设置**。实时预览；保存持久化；取消、关闭和Escape恢复已保存值。恢复默认也先预览，按保存才写入。保存期间禁止重复提交/关闭，失败保留草稿供重试并恢复内存配置子树，避免下一次配色保存带入失败草稿。

![真实设置面板](evidence/settings-default.jpg)

| 字段 | 可选值 | 默认 |
|---|---|---|
| font | theme/local/book/zen/yuan/dyn/serif/sans/ink | theme |
| spacing | standard/compact/relaxed | standard |
| radius | theme/square/small/soft | theme |
| paper | theme/off | theme |
| alert | theme/soft/split | theme |
| table | theme/lines/striped | theme |

配置为既有MiniVlook.config.json内的mvOptionContentStyle对象，version=1。字段缺失/非法回退各自默认；版本不支持则整体回退默认，不在加载时自动写文件。通过现有setItems串行写入完整快照，保留其它键和11套配色ID。

运行时只使用data-mv-content-*根标记及正文变量，不写笔记块属性。theme保留当前默认外观；compact/relaxed仅调整段落行距/间距，分别为1.5/.15em及1.9/.6em；小圆角4/3px、柔和圆角14/8px。显式行内字体/颜色与已有块布局保持优先；表格显式width或px列宽不应用自动展开。

字体沿用官方local/book/sans/serif角色，正楷/亲和/活力/手写用发布包中可核对的本机字体名称及系统回退，例如DongFangDaKai、HaoShenTi、DingTalk JinBuTi、Smiley Sans、WanKuTi、KuaiLeTi。没有新增font-face、下载或在线字体开关；实际字形依赖本机安装，不能保证跨系统与官方网络字体一致。

源码分工：script/content-style-config.js定义纯配置与字体角色，script/content-style.js负责预览/对话框/持久化/卸载；styles/vlook-content.css消费变量及属性。复用原ThemeDialog、配色菜单、配置队列。卸载恢复原属性、变量值与priority，销毁面板和监听器。

## 截图对照与修复说明

图片为Computer Use实际画面，实际尺寸1280×720；末尾尝试960px视口未生效（innerWidth仍1280），已reset，不作为真实窄窗口通过证据。官方为Owl，未通过强行换成Bug320消除配色差异。截图内容不同，只用于呈现结构与外观差异，不是逐像素相等的证明。

### 基线与正文

![62992修复前正文](evidence/before-body.jpg)
![独立验收正文](evidence/bug320-light-body.jpg)

保留主题标题色、编号、背景、行内代码/链接/标记；新增偏好不影响顶栏和Dock。标题字体接实际spellcheck属性，显式块字体可覆盖。

### 引用与提示块

![官方提示块](evidence/official-alerts.jpg)
![本地默认提示块](evidence/bug320-light-alerts.jpg)
![柔和提示块与关闭纸张纹理](evidence/settings-soft-paper-off.jpg)

官方Owl示例使用顶部色线和柔和填充，本地默认延续彩色边框/标题区。本轮保留默认，通过柔和选项接近官方。多行标题按内容流动，不压正文；图标、折叠和编辑保留。官方该示例Warning偏红/Caution偏橙，本地延续现有Warning橙/Caution红的语义映射，属于明确保留的适配差异。文字采用正文前景以适配浅深色。

### 页签

![官方页签](evidence/official-tabs.jpg)
![思源原生横向与嵌套页签](evidence/note-dark-tabs.jpg)

官方居中紧凑、带内容类型图标；思源全宽、有新增控件并支持左侧嵌套。本轮保留结构，选中态与焦点可辨；长标题在组头内部滚动，不推动宿主宽度。原文档始终保留方案二，未改写页签标题或正文。

### 代码与表格

![官方代码](evidence/official-code.jpg)
![官方表格](evidence/official-table.jpg)
![本地代码及表格最终默认](evidence/bug320-light-table-final.jpg)
![书籍字体、关闭纹理、隔行底色](evidence/settings-applied-table.jpg)

官方含行号/题注/工具条及自动数值格式；本地保留思源编辑控件。本轮中间检查发现末列表头被挤成逐字换行（bug320-light-table.jpg），已改为表格容器内滚动，保留显式宽度。代码长行同样局部滚动；不把表格或代码overflow:hidden裁切。实际表格可点击进入编辑，自动测试验证内容可修改；未修改原笔记的单元格。

### 卡片与图片

![官方卡片](evidence/official-cards.jpg)
![本地最终卡片](evidence/bug320-light-card-final.jpg)
![原生图片和编辑控件](evidence/bug320-light-image.jpg)

官方卡片由引用/分栏/图标/按钮组合而成，本地custom-f=card为已有原生块扩展。本轮使固定18rem成为可用宽度内的上限，内部标题和列表不再撑宽；装饰及按钮差异仍保留。图片使用已有用户指南资源，未上传或删除附件；主题资源URL样例曾出现转义HTML显示，最终改用思源支持的assets引用并重新检查完整加载（128px），未将失败画面计为通过。

### 已观察矩阵

| 配色/模式 | 提示块 | 代码及表格 | 其它代表证据 |
|---|---|---|---|
| Bug320浅色 | bug320-light-alerts.jpg | bug320-light-table-final.jpg | body/card-final/image/tabs、settings三图 |
| Bug320深色 | bug320-dark-alerts.jpg、bug320-dark-caution-code.jpg | bug320-dark-table.jpg | bug320-dark-card.jpg为标题约束补充前的中间图，仅作过程记录 |
| Owl浅色 | owl-light-alerts.jpg | owl-light-table.jpg | 配色/背景观察 |
| Owl深色 | owl-dark-alerts.jpg | owl-dark-table.jpg | 配色/背景观察 |
| Note浅色 | note-light-alerts.jpg | note-light-table.jpg | 中性正文与强调色观察 |
| Note深色 | note-dark-alerts.jpg | note-dark-table.jpg | note-dark-tabs.jpg |

矩阵是代表覆盖，不是每个元素×每个配色×所有设置组合穷举。中间图和最终图分别标明；所有文件位于evidence/，不能用旧端口截图冒充新端口复验。

## 实际验证与恢复

```powershell
node tools/theme-check.mjs
node --check script/content-style.js
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/content-settings.test.mjs tools/tests/vlook-content.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
```

- STATIC最终：56文件，dangling=0、missingOfficial=0、perThemeMissing=0、syntax=0；JS语法与git diff --check通过。
- AUTO最终完整：59/59，失败0、跳过0，约82.5秒；由已有54项加本轮5项组成。专项8/8包含新5项及既有内容3项；最后补充卡片内部原生列表项约束后再次8/8通过。完整59项先于这一列表补充，专项覆盖其变更。
- 新用例覆盖配置默认/非法值/未来版本、预览取消/关闭/Escape/scrim、默认恢复、失败重试、其它键保留、真实页面重载恢复、保存期间防重复与卸载晚完成、11套配色×2模式的长内容尺寸/局部滚动/嵌套、自定义色/字体和表格编辑、320px面板边界。
- 初次测试直接从Node导入浏览器API导致window未定义，已将配置规范化拆为纯模块；其后准确标签查询超时，补充控件aria-label后通过。没有将失败轮次计作成功。
- CU实际验证了面板打开/预览/保存/重载/恢复默认，六组配色明暗及上述截图；API故障和卸载晚响应在独立夹具验证，未破坏实际配置文件来制造故障。
- 验收脚本实际执行：node tools/content-acceptance.mjs create；初次查询遇异步索引延迟，已记录文档ID并完成卡片属性，脚本补充有界索引重试。续作设置MINIVLOOK_ACCEPTANCE_URL=http://127.0.0.1:49171后执行cleanup，先移除文档20261109112424-owltv6o；随后为极窄复验再次创建20261109120909-nek1gbl并精确清理，未删除笔记本或既有资产。
- 清理前核对文档标题/笔记本/ID，跨端口仍为同一文档；清理后页签已消失。测试设置只恢复配色及mvOptionContentStyle子树，保留其它配置键；原先不存在内容配置键，已恢复为不存在。
- 最终恢复Bug320、浅色、排版元素文档开头、左右面板原布局。未改变原生窗口尺寸或声明修复历史125%/原生窗口恢复门禁。

![49171最终恢复画面](evidence/restored-body.jpg)

实际960px视口控制两次读取仍为1280px，未将它记为通过。240px内容和320px面板仅有自动验证；极窄真实窗口继续待验。

关联MV-BUG-0046内容迁移证据补齐、MV-BUG-0047窄内容布局。v1.0.8保持草稿；封面动画/导航/演示/导出专属功能及完整逐场景发布验收不在本轮完成范围。
