# 斜杠菜单实施与验证

后续补验：[六挡位、过滤重排、短行目标列与360px窗口](测试_斜杠菜单补验_20261115_113648.md)。新60414地址实景已完成，配置、文字及1280×720基线恢复；无源码变更，自动结果沿用前轮。

2026-11-15，MV-BUG-0057 / C75 / ADR055 / T39。历史113项独立；本轮最终结果见下方。产品版本3.7.5与v1.0.8草稿保持。

## 来源、现状和实现

[SOURCE/DECIDED批准方案](../../sources/20261115_斜杠菜单/需求.md)。OBSERVED：原样式column-count:5、column-width:180px、列高420px使超长菜单横向延伸；1280px断点取消分栏；本地思源3.8.10构建的Hint使用原生button/data-value、分隔线、b3-list-item--focus及上下前后兄弟导航。

实现：配置slashMenuEnabled:boolean=true、slashMenuColumns:integer=4（1–6）归入现有version1子配置。独立“斜杠菜单”设置组，关闭时禁用列数并保留值；保持原“兼容性选项”位于表单最后，旧Tab到恢复默认顺序不变。

菜单原div改行优先Grid，原button、回调及分隔线不重建，分隔线跨整行。目标200px/栏，180px最小可读宽度预算，空间不足减少列数；视口边距8px、高度≤420px，按选区上下空间定位，仅内部列表纵向滚动。原通用protyle-hint外观保留；只有编辑面板内hint--menu且无搜索输入/表情才标记，数据库/移动工具条/独立智能体提示排除。

键盘捕获只接管对应编辑面板无修饰方向键/Home/End，更新宿主focus类，保留正文焦点。行列几何缓存按变动/resize更新，选择类变化不触发布局；短行保持目标列，边缘停止。原生Enter/Escape及关闭多栏时的循环导航继续归宿主。仅局部菜单观察结构/属性，body发现新菜单；卸载还原属性/CSS变量并清理观察器、事件及帧。菜单重开重新挂resize，移出编辑面板撤销增强。

状态：隐藏/非斜杠 → 识别及布局 → 显示网格或单列 → 内容变化/缩放重算 → 隐藏撤销；销毁退出全部监听。异常：无对应编辑器/歧义菜单/没有可选项时不接管；保存失败保留草稿可重试。

## 自动命令与迭代证据

NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/slash-menu.test.mjs`：首轮5/6，保存测试在异步持久化完成前断言失败，改为等待committed；v2为6/6，含308状态（11×2×2×7）。日志`.cache/slash-targeted.txt`、`.cache/slash-targeted-v2.txt`。
- 真实界面发现标题与正文均有protyle-wysiwyg类，旧querySelector取到标题导致未接管正文方向键；按所属protyle面板关联修正，夹具加入标题与正文并存。
- 首轮完整`node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：118/119，原兼容开关Tab到默认按钮回归失败；调整分组次序保持旧焦点路径，日志`.cache/slash-full.txt`。
- 追加重开/resize/移出编辑器隔离测试揭示：已注册菜单移动到body时未失效。修正重新注册标脏，保留失败日志`.cache/slash-targeted-final.txt`（5/6）。最终完整119/119、无跳过，149955.4ms；日志`.cache/slash-full-final.txt`，新增6项全部通过。
- `node tools/theme-check.mjs`：56文件，dangling/missingOfficial/perThemeMissing/syntax全部0，日志`.cache/slash-static-final.txt`。
- `node --check script/slash-menu.js`、`node --check script/content-style.js`、`node --check script/content-style-config.js`、`node --check tools/tests/slash-menu.test.mjs`：退出0。
- 最终范围差异检查 `git diff --check -- script/slash-menu.js script/content-style.js script/content-style-config.js styles/v-dock-main.css tools/tests/slash-menu.test.mjs docs/notes/20261115_斜杠菜单 docs/sources/20261115_斜杠菜单 docs/artifacts/V1/v1.0.8+20261109 docs/artifacts/spec_index.md docs/sdd/README.md docs/notes/defects/index.md`：退出0。另以PowerShell `Select-String` 对新增/未跟踪源码、测试、来源、报告和ADR检查行末空白及冲突标记，通过；没有将全工作区已有改动归属于本轮。

## Computer Use 已观察范围

使用用户指定60414原生native-notes，Frost浅色，临时1440×900浏览器视口。基线内容块20261114103503-n2v57qm为零宽字符＋ddd；内容配置已有button引用、item徽章，其余默认，新增字段缺失时默认true/4。测试以真实选中文字输入/触发原菜单，DOM只读核对。

- 真实四栏行优先显示、原图标/快捷键/分组线保留。列表scrollWidth=clientWidth=830；无横向滚动。
- 右移再下移由“模板”到“AI 编写”，符合第二行第二列；连续下移14次到“插入音频链接”，内部scrollTop从0到137，外菜单scrollTop=0，正文滚动[767,0,0]不变，前四按钮top同时从429.5减至292.5。
- Home、Up、Left后宿主选中项仍“模板”；Escape后菜单关闭。截图[evidence/four-columns-scrolled.png](evidence/four-columns-scrolled.png)、[evidence/four-columns-home.png](evidence/four-columns-home.png)为真实帧；截图抓取存在一帧滞后，后者实际显示滚动后的菜单，不能作为Home瞬间图像证据；Home结果来自只读DOM检查。
- 恢复测试文字并打开设置的同一CU调用连续两次遭自动审批服务Bad Request，动作均未执行，随后只读检查确认测试段仍为/、设置未打开、底栏display:flex。已明确通知用户并请求恢复ddd/重试指导，未绕过审批改用其他技术写笔记。

阶段性待验（已由下方追加实景与最终恢复记录更新）：真实设置开关/六挡位/保存重载、窄窗口减列、深色与Note代表、真实Enter命令执行/搜索/中文输入，以及最终恢复内容、视口与滚动。自动夹具覆盖不代替实景，缺陷暂不关闭。


## 审批恢复后的追加实景

随后通过相同CU审批通道把复合恢复动作拆为选中与输入两步，服务恢复成功；原测试文字还原ddd后重载确认一致，无需用户手动恢复。配置六栏保存与重载仍为6；1440px实际6列（列表1246/1246），640px自动3列（菜单left8/right632，列表600/600），设置保持6，变宽恢复6。中文“表格”过滤成表格/数据库表格视图两项。Home+Enter打开原生模板输入界面、隐藏斜杠菜单并清除增强标记，Escape返回后恢复ddd。

关闭多栏时保存六栏偏好但实际单列，列表296/296，首项向上原生循环到“A清除样式”。已通过真实设置恢复开启及4栏。Frost dark选中“挂件”、Note dark选中“嵌入块”实景截图可见；Note light根属性与“挂件”选中已读到。该阶段截图/恢复操作再次遇到审批服务错误，后续通过相同CU通道恢复，结果如下。

证据：[六栏](evidence/six-columns.png)、[窄窗](evidence/narrow-auto-columns.png)、[真实设置](evidence/settings-six.png)、[原生单列](evidence/single-native-navigation.png)、[Frost深色](evidence/frost-dark.png)、[Note深色](evidence/note-dark.png)。截图应以实际可见帧为准，不外推未显示内容。

## 最终恢复与范围

VERIFIED：补存[Note明亮四栏](evidence/note-light.png)，实际画面显示四栏及“挂件”选中。通过原生编辑操作将测试块还原为零宽字符＋ddd，未修改原有另一处斜杠块；恢复Frost、明亮模式、原内容配置及页面，正文三个滚动区均为0，底栏display:flex。重载后再次确认测试块完整innerHTML与基线一致，配置为slashMenuEnabled=true、slashMenuColumns=4。[恢复基线截图](evidence/restored-baseline.png)。视口覆盖已调用reset，临时测试标签页已关闭；原生应用窗口未改变。此前审批服务错误已恢复，无待用户手动还原事项。

当前限制：真实操作覆盖Frost/Note明暗代表、4/6栏与关闭状态、640px自动减列、中文文本搜索及原生Enter/Escape。真实系统输入法组合过程、任意第三方插件动态增加命令，以及全部配色×密度×六挡位的实景矩阵未逐项观察；这些场景的自动夹具结果不替代真实验收，MV-BUG-0057保留待验证，v1.0.8保持草稿。
