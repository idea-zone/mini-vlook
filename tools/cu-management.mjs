// Import only inside cua_repl. Uses its bound tab and ordinary UI entry points.
import {readFile, writeFile} from 'node:fs/promises';
import {createAppearanceCU} from './cu-appearance.mjs';

export function createManagementCU(tab, evidence, {historyTarget} = {}) {
  const appearance = createAppearanceCU(tab, evidence);
  const state = () => tab.getAXState({emit:false});
  async function audit(scene) {
    const source = (await readFile(new URL('./management-audit.mjs', import.meta.url), 'utf8'))
      .replace('export function auditManagementUI', 'function auditManagementUI');
    return tab.playwright.evaluate(`(${source})(${JSON.stringify(scene)})`);
  }
  async function workspace(name) {
    await tab.playwright.locator('#barWorkspace').click();
    await state();
    await tab.playwright.getByRole('button', {name, exact:true}).click();
    await state();
  }
  async function run(id, mode) {
    await appearance.mode(mode);
    await appearance.palette(id);
    const scenes = {}, files = {};
    scenes.main = await audit('main');
    const actual = await appearance.geometry();
    files.main = await appearance.screenshot(`${id}-${mode}-main`);
    await tab.pressKey(null, 'Alt+p');
    await state();
    await tab.playwright.getByRole('button', {name:'编辑器', exact:true}).click();
    await state();
    scenes.settings = await audit('settings');
    files.settings = await appearance.screenshot(`${id}-${mode}-settings`);
    await tab.pressKey(null, 'Escape');
    await state();
    await workspace('数据历史 Alt+H');
    if (historyTarget) {
      await tab.playwright.getByText(historyTarget.date, {exact:true}).click();
      await state();
      const selector = `.history__side [data-type="doc"][data-id="${historyTarget.id}"][data-created="${historyTarget.created}"] .b3-list-item__text`;
      await tab.playwright.locator(selector).click();
      await state();
      await tab.playwright.getByText(historyTarget.title, {exact:true}).last().waitFor({state:'visible'});
    }
    scenes.history = await audit('history');
    files.history = await appearance.screenshot(`${id}-${mode}-history`);
    await tab.pressKey(null, 'Escape');
    await state();
    await workspace('模板管理');
    scenes.template = await audit('template');
    files.template = await appearance.screenshot(`${id}-${mode}-template`);
    await tab.pressKey(null, 'Escape');
    await state();
    const row = {id, mode, actual, scenes, files, visualReview:'PENDING'};
    const path = `${evidence}/actual-management-matrix.json`;
    let rows = [];
    try { rows = JSON.parse(await readFile(path, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    rows.push(row);
    await writeFile(path, JSON.stringify(rows, null, 2));
    return row;
  }
  return {...appearance, audit, workspace, run};
}
