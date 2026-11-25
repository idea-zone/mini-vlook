###### <sub>DIY&amp;搬运工:只是站在巨人的肩膀上</sub>MINI-VLOOK:VLOOK™简化版<u>2025.01.28</u>**路人二***对外公开**`3.0.0`* *COPYRIGHT©2022-2025 路人二.All Right Reserved*

‍

< *作者**`路人二`**<sub>T1</sub>* | *对外公开**`3.1.20`**<sub>Gn</sub>* | *日期**`2025-01-28`**<sub>Bu</sub>* ]

# 为什么要做 mini-vlook

1. 喜欢 `Siyuan` 软件，喜欢 `Typora` + `vlook` 的编辑体验，但 `Siyuan` 和 `Typora` 上视觉上不统一。
2. 集市的主题里，每个主题都有我喜欢的点。
3. 有些自己想要的小众功能，但集市里的主题没有。


> 顶栏已移除 VLOOK13「渲染整个页面」和「标签解析增强」两个按钮，仅保留快捷键入口：`Ctrl+Alt+0` 开启/关闭自动解析；`Ctrl+0` 渲染当前页全部 VLOOK13 标记。macOS 使用 `⌘` 替代 `Ctrl`。自动解析默认开启。

# mini-vlook现在有什么

1. 11 种配色方案随心切换:  *`bug320配色`*、*`Aurora配色`*、*`Frost配色`*、*`Fancy配色`*、*`Geek配色`*、*`Hope配色`*、*`Joint配色`*、*`Note配色`*、*`Owl配色`*、*`Solaris配色`*、*`Thinking配色`*
2. Siyuan主界面优化：仿OneNote主题彩虹文档树、大纲列表自动编号、仿Savor主题现代化的底栏、仿OneNote软件标签页样式；
3. VLOOK27新版语法（推荐）：*`微章`* <kbd>CTRL</kbd>+<kbd>W</kbd>、*`微章-复选框`*、*`微章-计数任务`*、*`注音`*<kbd>CTRL</kbd>+<kbd>I</kbd>+<kbd>H</kbd>、*`刮刮卡`* <kbd>CTRL</kbd>+<kbd>ALT</kbd>+<kbd>C</kbd>、*`进度条`* <kbd>CTRL</kbd>+<kbd>ALT</kbd>+<kbd>B</kbd>、*`步骤条`*<kbd>CTRL</kbd>+<kbd>ALT</kbd>+<kbd>S</kbd>

    1. 支持通过 TIP悬浮快捷菜单设置
    2. 支持通过右键菜单：添加/修改颜色、编辑文本、前面添加空格、后面添加空格
4. VLOOK13语法兼容（不推荐）：微章（*属性**`f=wz`**关闭**<sub>Rd!</sub>* ）、刮刮卡（*属性**`f=rb`**关闭**<sub>Rd!</sub>* ）、注音（*属性**`f=pg`**关闭**<sub>Rd!</sub>* ）、下拉选择（*属性**`f=cx`**关闭**<sub>Rd!</sub>* ）

    1. 通过快捷键 <kbd>CTRL</kbd>+<kbd>ALT</kbd>+<kbd>0</kbd> 可全局禁用或者开启VLOOK13语法
    2. 通过快捷键 <kbd>CTRL</kbd>+<kbd>0</kbd> 全局渲染当前页所有的VLOOK13语法
5. 引述块增强：引述块小标题、引述分栏、彩虹引述块、备忘与警示样式(Github Style Alert： *`[!NOTE]`* 、 *`[!TIP]`* 、 *`[!IMPORTANT]`* 、 *`[!WARNING]`* 、 *`[!CAUTION]`* \)
6. 列表增强-视图转换：可转换为 *`表格`**f=bt**<sub>Gn!</sub>* 、 *`导图`**f=map**<sub>Gn!</sub>*  、*`看板`**f=kb**<sub>Gn!</sub>*  、*`看板仿workflowy`**f=kbw**<sub>Gn!</sub>*
7. 扩展命令@@函数: *`range`*生成时间范围、*`map`*生成导图、*`kanban`*生成看板、*`kbw`*生成仿workflowy 看板;
8. 其他小功能：*`文字竖排`**f=sp**<sub>Gn!</sub>* 、 多级标签渲染增强、链接前自动添加小标题、标题自动编号（*属性**`f=bt`**关闭**<sub>Rd!</sub>* ）、Card视图（*`转视图`**f=card**<sub>Gn!</sub>*  、*`无图片生成占位图`**f=card.img-top**<sub>Gn!</sub>*   、*`连续Card分栏显示`**f=card.list**<sub>Gn!</sub>* ）

‍

‍

# 功能项介绍

## 内容样式设置（工作区增量）

打开右上角配色菜单，选择「内容样式设置」，可调整字体组合、正文间距、圆角、纸张纹理、提示块和表格。更改即时预览，点击「保存」后在重载时恢复；「取消」、关闭和 Escape 撤销未保存预览。「恢复默认」也需要保存才会持久化。

字体使用本机资源，缺少时回退系统字体。明暗模式跟随思源，配色仍从原菜单选择。详细能力映射、官方差异截图和验证范围见[内容配置与布局报告](docs/notes/20261109_VLOOK内容配置与布局/README.md)。

## VLOOK内容标记增强

> [!TIP]
>
> 对于VLOOK13语法的开关方式：通过 <kbd>CTRL</kbd>+<kbd>ALT</kbd>+<kbd>0</kbd> 切换开启和关闭，默认开启；开启后在文档内按下任意键，将解析并渲染当前行中符合条件代码块；通过 <kbd>CTRL</kbd>+<kbd>0</kbd> 可渲染整个页面；不推荐使用VLOOK13语法，后期版本中，相关功能可能会移除。

### 微章

---

> **VLOO27语法**
>
> * 通过快捷键 <kbd>ALT</kbd>+<kbd>W</kbd> 可设置选中文本为单级标签；选中单级微章中的部分内容，通过<kbd>CTRL</kbd>+<kbd>G</kbd> 可改变为多级微章；
> * 可以通过右键菜单改变颜色、设置各级微章中的内容；
> * 目前不支持VLOOK中的变量、颜色渐变语法

> ==VLOOK13语法(不推荐)==
>
> * 对 `` `#微章标题|微章内容#(颜色)` `` 的形式将解析为多级微章(自定义属性f=wz可关闭)
> * 也可以写成`#微章标题#`显示为单级微章
> * `(颜色)` 可以省略，支持 red、orange、yellow、lime、green、aqua、cyan、blue、sea、steel、purple、magenta、pink、gold、brown、gray、black、theme1、theme2

### 刮刮卡

---

> **VLOOK27语法**
>
> * 通过快捷键 <kbd>CTRL</kbd>+<kbd>ALT</kbd>+<kbd>C</kbd> 可设置选中文本为刮刮卡，默认提示信息为 “....”；
> * 可通过右键菜单改变颜色、编辑内容

> ==VLOOK13语法（不推荐）==
>
> * 对`` `*{提示信息}(隐藏在里面的内容) "颜色"` ``
> * 颜色取值和微章一样，自定义属性f=wz可关闭

### 注音

---

> **VLOOK27语法**
>
> * 通过快捷键 <kbd>CTRL</kbd>+<kbd>I</kbd>+<kbd>H</kbd> 可设置选中文本为注音内容
> * 暂不支持右键菜单操作

> ==VLOOK13语法（不推荐）==
>
> * 可以给生僻字注音，或者给增加中英文一起的效果。语法：`` `{被注音内容}(注音内容)` ``
> * 通过 f=pg 可关闭渲染

### 进度条

> **VLOOK27语法**
>
> * 通过快捷键 <kbd>CTRL</kbd>+<kbd>ALT</kbd>+<kbd>B</kbd> 可设置选中数字文本为进度条；
> * 为具体值0-100时，显示为固定数值；超过100或者小于0时显示为溢出状态；
> * 暂不支持 `?` 语法

### 步骤条/面包屑

> **VLOOK27语法**
>
> * 通过快捷键 <kbd>CTRL</kbd>+<kbd>ALT</kbd>+<kbd>S</kbd> 可设置选中文本为步骤条
> * 支持对面包屑内容进行分段的符号： `>` `/` `\` `->` `→` `▸` `▶︎`
> * 通过右键菜单可编辑内容、前后插入空格

### 计数任务

> **VLOOK27语法**
>
> * 通过TIP悬浮快捷菜单设置计数任务
> * 支持通过右键菜单设置颜色、编辑内容
> * 点击数字部分数据会增加

### 复选框

> **VLOOK27语法**
>
> * 通过TIP悬浮快捷菜单设置计数任务
> * 支持通过右键菜单设置颜色、编辑内容
> * 点击复选框部分会切换“选中”和“未选中”的部分

### 下拉选择

> ==VLOOK13语法（不推荐）==
>
> * 语法类似 `^[选中项数字]>(选项1)(选项2)(选项……)(选项N)` ，比如 `^[0]>(内测版)(公测版)(正式版)`，通过 f=cx 禁用当前块的渲染
> * 鼠标悬浮后可以选择其他内容

‍

## 引述块增强

### 引述块小标题

> 对引用块内首行设置为「**粗体**」或「==高亮==」即可。
>
> 语法：
>
> ```markdown
>> **这里是这个引用块的小标题**
>> xxxxx
>> xxxxx
>
>> ==这里是这个引用块的小标题==
>> xxxxx
>> xxxxx
> ```

###### 渲染效果：

![image](assets/image-20250128163016-u2s6zwr.png)

### 彩虹引用

* 可以通过右键彩虹引用颜色，也可以在引用块第一行或最后一行添加色块（斜体+下标）。
* 支持的色块内容，色块内容忽略大小写，色块内容后面添加 `!` ,表示强调颜色

  * |色块内容|对应颜色|
    | -------------------------| -------------------------|
    |T1|ThemePrimary|
    |T2|THemeSecondary|
    |Gd|Gold|
    |Pk|Pink|
    |Ye|Yellow|
    |Lm|Lime|
    |Aq|Aqua|
    |La|Lavender|
    |Bn|Brown|
    |Ro|Rose|
    |Rd|Red|
    |Og|Orange|
    |Gn|Green|
    |Cy|Cyan|
    |Bu|Blue|
    |Vn|Vine|
    |Gy|Gray|
    |Pu|Purple|
    |Wn|Wine|
    |Ol|Olives|
    |Mn|Mineral|
    |Se|Sea|
    |Bk|Black|

![image](assets/image-20250128162313-6rab6id.png)

### 引述分栏

在引述块前面添加分割线，可以让引述块分栏展示：

* 分两栏：1分隔线+引述块
* 分三栏：2分隔线+引述块
* 分四栏：3分隔线+引述块

‍

![image](assets/image-20250128194527-nl9hl1h.png)

‍

‍

### 备忘与警示样式(Github Style Alert）

通过右键菜单可以转换普通引述块转化为 Github Style Alert 样式，或者在第一行输入 `[!NOTE]` 等标识符，在 `[!NOTE]` 后面添加  `-` 或者 `+` 允许像 Callout 一样默认展开或折叠，存在 `-` 或 `+` 时，可以通过点击第一行展开和折叠样式。空一个空格后，可以在 标题栏上输入其他文本。

![image](assets/image-20250128200450-z17wft0.png)

‍

## 列表增强

### 列表分栏

在无序列表、有序列表或人物列表前面添加分割线，可以让引述块分栏展示：

* 分两栏：1分隔线+引述块
* 分三栏：2分隔线+引述块
* 分四栏：3分隔线+引述块
* 分五栏：4分隔线+引述块

###### 无序列表示例

![image](assets/image-20250128193940-6ampgcl.png)

### 视图转换

通过右键菜单>视图转换，可以把无序列表、有序列表或代办列表转换为表格、导图、看板或者仿workflowy样式的看板。

###### 列表转表格

![image](assets/image-20250128200806-p1tmf5u.png)

###### 列表转导图

![image](assets/image-20250128200839-quj29bc.png)

###### 列表转看板

![image](assets/image-20250128201104-xi77vd6.png)

###### 列表转workflowy样式看板

![image](assets/image-20250128201145-mtycjdw.png)

‍

## 扩展命令@@函数

在 行内代码块 中输入 `@@函数名;` 可以执行一些内置的函数，内置函数有 `range`、`map`、`kanban`、`kbw` 执行函数，在函数名后面需要输入 `;` 号

* range: 生成一个时间范围：

  * "@@range(9m);"可以创建一个从现在到九分钟后的时间范围，还支持"@@range(7:00+9m);"、"@@range(7:00,9m);" 这样的格式，其中 m 可以替换成 s、h 和 d,分别表示 秒、时间和天。
* map：生成一个导图
* kanban: 生成一个看板
* kbw： 生成一个仿 workflowy 看板

## 其他小功能

### 文字竖排

在段落中添加属性 *`f=sp`* 可以让段落文本竖排

![image](assets/image-20250128202921-toior3r.png)

### 多级标签渲染增强

包含 `/` 时渲染增强的分级

![image](assets/image-20250128203205-2tichyz.png)

### 连接前自动添加小标题

根据链接域名的不同会自动填充小标题在链接前面；

### 标题自动编号

文档内的标题自动编号，如果文档属性设置为 *`f=bt`* 将关闭该功能，

在标题后面添加类似 Savor 的 点，可以通过 *`f=after`* 关闭该功能

### Card视图（不推荐）

通过给引述块添加 `f=card` 属性，可以转换单个 card，添加 `f=card card.img-top` 属性，可以在开头添加占位图片（随主题切换）、在 card 中， 标题（1-5）、列表会进行特殊优化，以便更好的对卡片内容进行设计；

如果第一个卡片的属性包含 `f~=card.list` ,后面连续的 card 属性会分栏排列。

‍

![image](assets/image-20250128204954-i32xbwq.png)

# 变更记录

## 3.7.5（2026-11-03）

1. 移除旧页签几何覆盖，修复隐藏顶栏时编辑区比侧栏低9px的问题；沿用宿主普通42px、紧凑34px尺寸，选中页签不再跳高。
2. 未选页签和主题按钮默认透明，悬停、选中及焦点使用顶栏同色系背景和成对前景；保留原生窗口按钮取色与文档纹理。
3. 15项自动回归及11×明暗的22组实际顶部/菜单检查通过，补测真实设置、拆分编辑区、原生125%与独立窗口。外观已恢复，原生原窗口尺寸恢复未核实；范围、证据及限制见[测试报告](docs/notes/20261103_详细设计_顶部协调/功能测试报告_20261103.md)。

## 3.7.4（2026-11-03）

1. 修复普通与隐藏顶栏布局；页签栏使用工具栏实底，文档纹理保留在编辑区，恢复原生最小化、最大化和关闭图标的可读颜色。
2. 配色菜单改为点击弹层，完整显示 11 项（含 Note），支持键盘、焦点返回、视口边界及滚动；独立窗口支持延迟挂载。
3. 配色 CSS 成功加载后才提交并一次保存；失败保留原配色，连续选择以最后一次为准，支持保存重试、重载恢复和卸载清理。
4. 按来源最终定义同步 10 套配色，保留 Owl 历史值；修复键帽、页签、设置导航、说明文字、下拉选中项及开关焦点的颜色配对。
5. 13 项自动回归通过；Computer Use 完成 11×明暗浏览器矩阵、1920×1080/1280×720、原生与独立窗口及 125% 兼容检查。范围与证据见 [测试报告](docs/notes/20261103_详细设计_布局与配色/功能测试报告_20261103.md)。

## 3.7.3（2026-11-03）

1. 新增 `Note 配色`（移植自 VLOOK 2026.10.1 note 家族），配色方案 10 → 11 种。
2. 按 VLOOK 2026.10.1 同步 9 套配色值（fancy/geek/hope/joint/solaris/thinking ← released light+dark；x-bug320/x-aurora/x-frost ← 定制构建；owl 保持）。
3. 修复新版主题变量链断裂：补回 `--tbl-h-bd/--tbl-td-bg/--h-box-shadow/--v-f-fm-title/--v-f-fm-subtitle/--d-f-c/--v-d-f-c` 等被消费但未定义的变量（修复标题顶边框、标题字体、引述块前景、分栏分隔线等失效问题）。
4. 修复配置加载链：`/api/file/getFile` 错误响应体不再被当作配置持久化；配置载入自动清洗未知键并自愈写回（修复切换配色后重启不恢复）。
5. 对照思源 3.8.9 官方主题补齐 50 个缺失 `--b3-*` 变量：思维导图连线/关系线/概要线 20 个、PDF 新命名色板 15 个、字体背景色 13 个、字体链与界面色 2+ 个（修复脑图连线回退默认色等问题）。
6. 修复笔误：`--m-inline-strong-color: .var(...)`、`--m-block-code-color: var(--m-d-fc-dk)` 等悬空引用；去重 `--b3-table-even-background`、`--b3-graph-callout-point`。
7. 新增工具：`tools/palette-sync.mjs`（补洞/同步/note 派生）、`tools/theme-check.mjs`（变量链三层覆盖校验）、`tools/palette-verify.mjs`（配色抽样比对）。

# 参考/感谢

* 参考/感谢

  * [VLOOK](https://gitee.com/madmaxchow/VLOOK)

    * 配色、微章、引用分栏、注音、刮刮卡、封面等功能。
  * [Dark+](https://github.com/Zuoqiu-Yingyi/siyuan-theme-dark-plus)

    * 项目结构、自定义菜单、链接图标等功能。  * [Zhang Light](https://github.com/UserZYF/zhang-light)

    * 分割线、4栏菜单、竖排、列表转表格等功能。
  * [notion-theme](https://github.com/royc01/notion-theme "notion-theme")

    * 列表转导图，看板标题循环色。
  * [OneNote主题](https://github.com/chenshinshi/OneNote)

    * 彩虹文档树等功能
  * [Savor主题](https://github.com/royc01/notion-theme)

    * 现代化底栏、列表转导图、看板、4栏菜单等功能

‍

# THE END
