import { createPalette } from "./theme-palette.js";

export const themeColorOptions = [
  {
    id: "mvButtonBug320",
    label: "Bug320 配色",
    styleId: "theme-color-style-MiniVook-bug320",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-x-bug320.css",
    mode: "bug320",
    toolbarForeground: "white",
  },
  {
    id: "mvButtonAurora",
    label: "Aurora 配色",
    styleId: "theme-color-style-MiniVook-Aurora",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-x-aurora.css",
    mode: "Aurora",
    toolbarForeground: "white",
  },
  {
    id: "mvButtonFrost",
    label: "Frost 配色",
    styleId: "theme-color-style-MiniVook-Frost",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-x-frost.css",
    mode: "Frost",
    toolbarForeground: "white",
  },
  {
    id: "mvButtonFancy",
    label: "Fancy 配色",
    styleId: "theme-color-style-MiniVook-fancy",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-fancy.css",
    mode: "fancy",
    toolbarForeground: "white",
  },
  {
    id: "mvButtonGeek",
    label: "Geek 配色",
    styleId: "theme-color-style-MiniVook-geek",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-geek.css",
    mode: "geek",
    toolbarForeground: "white",
  },
  {
    id: "mvButtonHope",
    label: "Hope 配色",
    styleId: "theme-color-style-MiniVook-hope",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-hope.css",
    mode: "hope",
  },
  {
    id: "mvButtonJoint",
    label: "Joint 配色",
    styleId: "theme-color-style-MiniVook-joint",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-joint.css",
    mode: "joint",
    toolbarForeground: "graphite",
  },
  {
    id: "mvButtonOwl",
    label: "Owl 配色",
    styleId: "theme-color-style-MiniVook-owl",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-owl.css",
    mode: "owl",
    toolbarForeground: "white",
  },
  {
    id: "mvButtonNote",
    label: "Note 配色",
    styleId: "theme-color-style-MiniVook-note",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-note.css",
    mode: "note",
  },
  {
    id: "mvButtonSolaris",
    label: "Solaris 配色",
    styleId: "theme-color-style-MiniVook-solaris",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-solaris.css",
    mode: "solaris",
  },
  {
    id: "mvButtonThinking",
    label: "Thinking 配色",
    styleId: "theme-color-style-MiniVook-thinking",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-thinking.css",
    mode: "thinking",
    toolbarForeground: "white",
  },
];

let palette;
function getPalette() {
  if (!palette || palette.destroyed) palette = createPalette(themeColorOptions);
  return palette;
}
export function applySavedThemeEffects() {
  return getPalette().restore();
}
export function themeButton(options = {}) {
  const current = getPalette();
  current.mount();
  return options.applySaved === false ? undefined : current.restore();
}
