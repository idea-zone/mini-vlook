# C45 — 内容样式适配

VERIFIED仅指下列已执行范围，2026-11-07。

- 主题导入内容层；标题匹配实际spellcheck属性，字体变量有定义。
- Bug320明暗代码背景按来源切换；普通引用不覆盖custom-bqcolor/custom-f。
- 原生内容页签通过aria-selected取选中表面，嵌套隔离，focus-visible保留轮廓；宿主文档页签几何/颜色在夹具中不受影响。
- Alert标题随内容流动，长标题与正文不重叠；保留原生控件。
- 表格不新增裁切，夹具单元格可编辑。卡片/纹理真实视觉未纳入已验证保证。
- 不新增字体下载、导出插件或设置面板；无笔记数据迁移。

验收：tools/tests/vlook-content.test.mjs 3/3；全套54/54；theme-check零问题。真实CU范围和未验项见[报告](../../../../notes/20261107_VLOOK样式迁移/README.md)。
