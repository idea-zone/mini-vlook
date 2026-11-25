# 交互状态契约

> 版本：v1.0.5 | 更新：20261104 | 状态：生效（草稿版实现契约）

v1.0.5；2026-11-04；Codex；DECIDED，继承v1.0.4。

| ID | 契约 |
|---|---|
| C26 | toolbar/dock/panel/content/popup五个实际表面；Dock读取pn-c、侧栏读取left-panel，设置导航使用content，避免混底；hover主题1，selected/open/pressed主题2；普通工具入口透明 |
| C27 | 浅/暗比例hover8/12%，selected12/18%，selected-hover16/22%，pressed20/26%；Note乘0.5；主按钮主题2实色，hover/press向可读前景混8/14% |
| C28 | 文字4.5、图标/焦点3；主题前景逐5%向表面前景修正，最终黑白回退；focus2px、selected1px内边或勾选，几何不变；同色hover仍有细边 |
| C29 | disabled优先于pressed、selected-hover、selected、hover、idle；focus独立；危险/关闭/插件显式外观保留；使用真实状态类和ARIA |
| C30 | 页签沿用背景/几何；标准按钮/图标/菜单/开关/option适配；Note中性主体、低强度局部蓝，生成校验一致 |
| C31 | 提交/模式更新、失败保旧、重载恢复、卸载还原原值/priority；无API/配置变化 |
| C32 | 原41回归及新22×状态×表面正负例；逐套CU与代表尺寸/密度/顶栏/更多，恢复与缺前提失败；截图核对编码与实际宽高，resize敏感弹层使用不改变视口的捕获 |
| C33 | 配色/渲染/解析三个原入口在宿主重排后保持drag之后、barMore之前的右侧顺序；更多沿用原节点与marker，删除不复活；只移动主题节点，不改其他入口相对顺序；无新增监听器 |

内部接口：deriveControlColors({accent1,accent2,surfaces,foreground,dark,scale})返回CSS变量字典；accessibleColor(bg,preferred,fallback,min=4.5)返回RGB。输入0..255三通道，非法报错；纯模块不访问DOM。

变更记录：20261104初建C26..32；实现核对细分五表面，ADR024记录；CU发现0037后补C32截图尺寸与resize前提，验证证据见testing。

20261104：用户纠正按钮位置，新增C33，ADR025/T6/TEST048，初始验收NOT_RUN。
