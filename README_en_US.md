# mini-vlook

A SiYuan theme inspired by VLOOK · Current version [3.8.12](#changes) · By 路人二 · © 2022–2025 路人二

## Why mini-vlook?

I like editing in both SiYuan and Typora with VLOOK and wanted a more consistent look between them. I also wanted to bring together details I liked in several marketplace themes and add a few features I could not find there.

## Overview

- **11 palettes** — Bug320, Aurora, Frost, Fancy, Geek, Hope, Joint, Note, Owl, Solaris and Thinking. Light and dark modes follow SiYuan.
- **Workspace enhancements** include a rainbow document tree, automatic outline numbering, bookmark-style document tabs and a floating status bar.
- **Content styling** covers tables, quotes, callouts, in-document tab groups, ordered-list markers, inline components and whole paragraphs.
- **VLOOK content features** include badges, checkboxes, counters, pronunciation guides, scratch cards, progress bars, step bars, link buttons and link cards. Use VLOOK27 syntax for new notes. Existing VLOOK13 labels can still render.
- **Block and list tools** include colored quotes, columns, alternate list views, vertical text, automatic heading numbering and `@@` commands.

## Content Style Settings

Open the palette menu and choose **Content Style Settings** (内容样式设置). Drag the title bar to move the window. With focus on a tab, use Left and Right to switch tabs or `Home` and `End` to jump to the first or last one.

| Tab | What you can change |
| --- | --- |
| **Basic Settings** (基础设置) | Font set, content spacing, corner radius and paper texture. The slash menu defaults to four columns. Choose one to six columns or turn the option off. Narrow windows automatically use fewer columns. |
| **Block Styles** (块级样式) | Standard tables, list-to-table view, ordered-list markers, GitHub Style Alert, quotes and in-document tab groups. |
| **Inline Components** (行内组件) | VLOOK color-code visibility, single- and multi-part badges, keycaps, counters, link buttons and block references. Block references can look like a plain link, a reference link or a compact button. You can show `[[` and `]]` separately from the style choice. |
| **Paragraph Styles** (段落样式) | Independent controls for whole paragraphs formatted as bold, italic, highlighted or underlined. |

Changes preview immediately and stay in the draft when you switch tabs. **Save** applies the settings across your documents and keeps them after reload. **Cancel**, closing the dialog or pressing `Esc` discards unsaved changes. **Restore Defaults** previews the defaults. Click **Save** to keep them. Fonts are loaded locally and fall back to system fonts when unavailable.

### Block styles

- **Standard tables** offer Theme Default, Book, Simple, Modern, Flat, High Contrast and Three-Line. Table width defaults to Fit Content and can be set to Full Width (100%).
- **List-to-table view** offers the same seven styles with its own settings. **Width 100%** is on by default. Turn it off to fit the content.
- **Quotes** offer Outline, Standard, Gradient and Minimal. Standard and document width are the defaults. Quotes can also fit their content and be centered. Ordinary quotes inside lists use the Minimal style.
- **GitHub Style Alert** covers native SiYuan callouts and legacy alerts. Choose Minimal, Flat, Flat Up or Emphasis. Emphasis is the default.
- **Ordered-list markers** offer Standard, Outline A/B/C and Emphasis A/B/C for the first level of ordinary ordered lists. **In-document tab groups** offer Standard, Modern, Minimal and Minimal Up.

### Inline components

- **Single-part badges** offer Standard and Outline. **Multi-part badges** offer Standard, Capsule, Dynamic and Dynamic + Capsule.
- **Keycaps** and **counters** independently offer Flat, Flat Inverted, Raised and Raised Inverted. Both default to Raised.
- **VLOOK color codes** default to showing the code for the current item. You can also show codes for the whole editing line or keep every code visible. A collapsed code appears as a colored dot.

### VLOOK paragraph styles

Select all the text in a regular paragraph and apply one format. Bold enlarges and centers the text. Italic uses muted text and fine rules above and below. Highlight adds paired quote ornaments. Underline adds a gradient rule and also works inside quotes.

Under **Content Style Settings → Paragraph Styles**, each format has a live example and can use the theme default, be turned off or be customized. In Custom mode, choose one of ten decorations. Italic can use a custom text color. Highlight and underline offer gradient color and opacity controls. Underlined paragraphs can show both a decoration and a rule. Leave a field blank to follow the theme. To disable the enhancement for one paragraph, exit the format at the end and type a full-width space (`　`). A valid trailing color code still controls inline color. [VLOOK paragraph style guide](https://madmaxchow.github.io/VLOOK/guide.html#段落样式)

## VLOOK inline markup

Add an italic subscript directly after a badge, progress bar, step bar, VLOOK27 scratch card, either type of pronunciation guide, an inline checkbox or a counter. For example, `_~Rd~_` sets a regular red and `_~Bu!~_` sets an emphasis blue. Choose a color from the context menu or type the code manually. Hand-edited codes apply when you leave the item. Deleting the code or entering an invalid one restores the theme color.

Bold, italic, highlight, underline, superscript and subscript also accept trailing codes. Examples include `**Important**_~Rd~_`, `^note^_~Gn~_` and `~index~_~Gn~_`. Regular colors change the text for bold, italic, superscript and subscript. Regular highlights use a colored band and underlines use a matching line. Emphasis highlights use a stronger band. Emphasis underlines use a filled background and a high-contrast line.

A code written by itself as inline code, such as `` `Rd` `` or `` `Rd!` ``, becomes a color swatch. Regular swatches use colored text and borders. Emphasis swatches use a solid fill.

> [!TIP]
>
> VLOOK13 automatic parsing is on by default. Use `Ctrl+Alt+0` to toggle it and `Ctrl+0` to render all legacy labels on the current page. On macOS, use `⌘` in place of `Ctrl`.

### Badges

Select text and choose **Badge** (微章) in the floating toolbar. On Windows, `Alt+W` and `Ctrl+Alt+W` both create a single-part badge. Use the context menu to edit the badge or choose a color.

For VLOOK13 notes, use inline code with `` `#Title|Content#(blue)` `` for a multi-part badge or `` `#Title#` `` for a single-part badge. The color is optional. Legacy colors include red, orange, yellow, lime, green, aqua, cyan, blue, sea, steel, purple, magenta, pink, gold, brown, gray, black, theme1 and theme2. Set `f=wz` on a block to disable legacy badge rendering there.

### Scratch cards

Select text and use `Ctrl+Alt+C` to create a VLOOK27 scratch card. The context menu edits the hidden text and its color. In VLOOK13, use inline code such as `` `*{Hint}(Hidden text) "blue"` ``. It uses the legacy badge colors. Set `f=rb` to disable legacy scratch card rendering for a block.

### Pronunciation guides

Place the pronunciation after the source text as italic superscript, for example `生僻字_^读音^_`. For the VLOOK13 code form, use `` `{Text}(Pronunciation)` ``. Both forms accept trailing color codes that color the pronunciation. Set `f=pg` on a block to disable its legacy pronunciation rendering.

### Progress bars and step bars

- **Progress bar.** Select a number and press `Ctrl+Alt+B`. Values from 0 to 100 show the corresponding progress. Other values show an overflow state.
- **Step bar or breadcrumb.** Select text and press `Ctrl+Alt+S`. Separate steps with `>`, `/`, `\`, `->`, `→`, `▸` or `▶︎`. A step bar shares one trailing color code.

### Counters and checkboxes

Select text and choose **Counter** (计数任务) or **Checkbox** (复选框) in the floating toolbar. Click the counter to increment it, or click the checkbox to toggle it. The trailing code stays in place. A regular counter color changes the number and label text. An emphasis color also changes the keycap. An unchecked checkbox uses the code's main color for the checkbox and label borders.

### Legacy dropdowns

Use inline code such as `` `^[0]>(Draft)(Preview)(Released)` ``. Hover over the label to choose an option. Set `f=cx` to turn off dropdown rendering for a block.

## Quotes and callouts

### Quote headings

Use bold or highlight on the first line of a quote to create a heading.

~~~markdown
> **Quote heading**
>
> Quote text.
~~~

![Quote heading example](assets/image-20250128163016-u2s6zwr.png)

### Colored quotes

Choose a color from the quote's context menu, or add an italic subscript color code to the first or last line. The code is case-insensitive. Append `!` for emphasis. Supported codes include `T1`, `T2`, `Gd`, `Pk`, `Ye`, `Lm`, `Aq`, `La`, `Bn`, `Ro`, `Rd`, `Og`, `Gn`, `Cy`, `Bu`, `Vn`, `Gy`, `Pu`, `Wn`, `Ol`, `Mn`, `Se` and `Bk`.

![Colored quote example](assets/image-20250128162313-6rab6id.png)

### Quote columns

Place one horizontal rule before the quotes for two columns, two rules for three columns or three rules for four columns.

![Quote columns example](assets/image-20250128194527-nl9hl1h.png)

### GitHub Style Alert

Convert a quote from its context menu or type `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` on its first line. Add `-` or `+` after the marker to set its collapsed or expanded state. Click the first line to toggle it. Add a space and a title to rename it. Choose an appearance under **Content Style Settings → Block Styles → GitHub Style Alert**.

![GitHub Style Alert example](assets/image-20250128200450-z17wft0.png)

## List features

### List columns

Place horizontal rules before a bulleted, ordered or task list. One rule creates two columns, two rules create three, and so on up to five columns.

![List columns example](assets/image-20250128193940-6ampgcl.png)

### List views

Use the list block menu to convert a list to a table (`f=bg`), mind map (`f=map`), kanban (`f=kb`) or Workflowy-style board (`f=kbw`). Use **恢复为列表** to return to the standard list.

To convert a list to a table, choose **转换为表格bg**. The first list item becomes the header. You can still edit, fold and drag the list. Adjust the style and the full-width switch under **Content Style Settings → Block Styles → List-to-Table** (列表转表格).

![Mind map example](assets/image-20250128200839-quj29bc.png)

![Kanban example](assets/image-20250128201104-xi77vd6.png)

![Workflowy-style board example](assets/image-20250128201145-mtycjdw.png)

## Link buttons and cards

### Link buttons

Wrap the link text in `<kbd>` for a standard button. Make the whole link italic for a secondary button or bold for a super button. Buttons can use Emoji, PNG or SVG icons, with or without text. When copying the example into SiYuan, replace the image path with an asset in your note.

~~~markdown
[<kbd>Open document</kbd>](https://example.com)
*[<kbd>✨ View guide</kbd>](https://example.com)*
**[<kbd>![Document icon](icon/new-file.svg) Open document</kbd>](https://example.com)**_~T2!~_
~~~

Right-click a button or add a trailing color code. A regular code changes the text. An emphasis code changes the background and text. In **Content Style Settings → Inline Components → Link Buttons** (按钮链接), choose Flat, Gradient, Light Relief, Raised or Raised Up, and Theme Default, Rounded Rectangle or Capsule corners. Button-only paragraphs are centered by default. Turn off automatic centering in the same section. Manual paragraph alignment takes precedence.

### Markdown link cards and the attribute-based Card view

In a quote, put an image ending in `#icon` or `#icon2x` on its own line, then a bold title, an optional summary and a final paragraph with a link. A separate underlined paragraph in the summary can emphasize the card. Use one horizontal rule before consecutive cards for two columns, two rules for three columns, and so on up to five columns. Cards wrap when space is limited.

Link to `#Heading text` to jump to a unique heading on the same page. Use `Ctrl`+click (`⌘`+click on macOS) in the editor or click normally in the preview. [Official VLOOK Markdown examples](https://github.com/MadMaxChow/VLOOK/blob/master/released/samples/guide2.md)

~~~markdown
---

> ![Document icon](icon/new-file.svg#icon2x)
>
> **Document entry**
>
> Write a short summary here.
>
> *[<kbd>Open document</kbd>](https://example.com)*
~~~

The attribute-based Card view also works. Set `f=card` on a quote. Use `f=card card.img-top` for a placeholder image when the card has no image. Set `f=card card.list` on the first of consecutive cards to display them in columns.

![Attribute-based Card view example](assets/image-20250128204954-i32xbwq.png)

## Other tools

### Inline commands

Type the command in inline code and end it with `;`.

- `@@range(9m);` creates a time range from now to nine minutes later. You can also use `@@range(7:00+9m);` or `@@range(7:00,9m);`. Duration units are `s`, `m`, `h` and `d`.
- `@@map;` creates a mind map.
- `@@kanban;` creates a kanban board.
- `@@kbw;` creates a Workflowy-style board.

### Text and headings

- Set `f=sp` on a paragraph to display it vertically.
- Tags containing `/` show their hierarchy.
- Links to recognized domains display a label before the link.
- Headings are numbered automatically. Set the document attribute `f=bt` to disable numbering or `f=after` to hide the heading decorations.

![Vertical text example](assets/image-20250128202921-toior3r.png)

![Hierarchical tag example](assets/image-20250128203205-2tichyz.png)

# Changes

## 3.8.12 (2026-12-09)

### Added

- Standard, secondary and super link buttons support Emoji, image icons, color codes, surface styles and corner shapes. Button-only paragraphs are centered by default, with a setting to turn it off.
- VLOOK Markdown link cards support two to five columns, responsive wrapping and links to headings on the same page.
- Whole-paragraph styling for bold, italic, highlight and underline can be set independently, with ten decorations to choose from.
- VLOOK color codes work with progress bars, step bars, VLOOK27 scratch cards, both forms of pronunciation guide, checkboxes, counters, bold, italic, highlight, underline, superscript and subscript. Pick a color from the context menu or edit the code. Deleting it restores the theme color.

### Improved

- Content Style Settings has four keyboard-accessible tabs in a movable dialog. Changes preview across tabs, and section headings and selection colors follow the palette.
- Standard tables and list-to-table view each have seven presets and independent width settings. Standard tables fit their contents by default. List-to-table view is full width by default.
- Quotes have four styles and adjustable width. Native callouts and legacy alerts share four styles.
- In-document tab groups have four styles and top-level ordered lists have seven marker styles. Single- and multi-part badges, keycaps and counters have independent appearance settings.
- Scrolling long notes, typing continuously and switching documents are more responsive.

### Fixed

- Restored window dragging from blank space in the fused title bar on Windows and cleared stale tab spacing when switching to side-by-side panes.
- Aligned the Help and Dock icons with the text in the floating status bar.
- Kept block handles reachable across gaps in cards and columns, and improved hover behavior for database row handles.
- Restored readable connectors and arrows in Flowchart diagrams when the canvas turned black.
- Corrected regular and emphasis colors in preset swatches and outlined badges. Improved readability in standard table headers and list text.
- Straightened dividers in Book, Simple, High Contrast and Three-Line list tables while keeping the theme's outer corners.
- Kept native image controls available when legacy markup is enabled and restored legacy pronunciation rendering after saving a color change.

### Breaking changes

Notes require no migration. Existing appearance choices convert automatically and may look different after upgrading.

- For callouts, Follow Palette and Split Header become Emphasis. Soft Fill becomes Flat Up.
- For standard tables, Simple Borders becomes Simple and Striped becomes Modern.

## 3.7.5 (2026-11-03)

- Restore host tab geometry and remove the 9px sidebar/editor offset with the hidden toolbar. Follow the host's 42px standard and 34px compact rows without selected-tab height jumps.
- Use transparent idle tabs and theme buttons, with coordinated hover, selection and focus backgrounds and readable foregrounds. Preserve native caption colors and document textures.
- Validation: 15 automated tests and 22 browser palette/mode top-bar and menu checks passed, with real settings, split editors, native 125% zoom and detached-window checks. Appearance was restored; restoration of the exact original native window size remains unverified. See the [test report](docs/notes/20261103_详细设计_顶部协调/功能测试报告_20261103.md) for coverage and limitations.

## 3.7.4 (2026-11-03)

- Restore host toolbar layouts, solid tab backgrounds and readable native window controls.
- Show all 11 palettes in a keyboard accessible popup, including in detached windows. Apply styles only after successful loading, preserve the previous palette on failure, and save each successful selection once.
- Update source colors and readable keycaps, tabs, settings, selected options and switch focus indicators while retaining Owl's historical palette.
- Validation: 13 automated tests passed; Computer Use covered all 11 palettes in both modes in the browser, plus native and detached window compatibility, 1920×1080/1280×720 and 125% zoom. See the [test report](docs/notes/20261103_详细设计_布局与配色/功能测试报告_20261103.md) for exact coverage and evidence.

## Credits

- [VLOOK](https://gitee.com/madmaxchow/VLOOK) for palettes, badges, quote columns, pronunciation guides, scratch cards and covers.
- [Dark+](https://github.com/Zuoqiu-Yingyi/siyuan-theme-dark-plus) for project structure, custom menus and link icons.
- [Zhang Light](https://github.com/UserZYF/zhang-light) for separators, grid menus, vertical text and list tables.
- [notion-theme](https://github.com/royc01/notion-theme) for list mind maps and rotating kanban header colors.
- [OneNote theme](https://github.com/chenshinshi/OneNote) for the rainbow document tree.
- [Savor](https://github.com/royc01/notion-theme) for the floating status bar and layout inspiration.
