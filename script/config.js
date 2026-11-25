export{
    getItem,
    setItem,
    removeItem,
    setItems
}

import { 写入文件Savor } from "./api.js";

let pendingWrite = Promise.resolve();

/** A complete snapshot per user action; serialize writes so older snapshots cannot win. */
function setItems(values) {
  Object.assign(window.theme.config, values);
  return saveSnapshot();
}

function saveSnapshot() {
  const snapshot = JSON.stringify(window.theme.config, undefined, 4);
  const write = pendingWrite.catch(() => {}).then(async () => {
    const ok = await 写入文件Savor("/data/snippets/MiniVlook.config.json", snapshot);
    if (!ok) throw new Error("配色配置保存失败");
  });
  pendingWrite = write;
  return write;
}

//#region  *********************** 配置文件读写相关 ***********************

function getItem(key) {
  return window.theme.config[key] === undefined ? null : window.theme.config[key];
}
  
  function setItem(key, value) {
    return setItems({ [key]: value }).catch(error => console.error('[Mini-VLOOK]', error));
  }
  
  function removeItem(key) {
    delete window.theme.config[key];
    return saveSnapshot().catch(error => console.error('[Mini-VLOOK]', error));
  }
  
  //#endregion *********************** 配置文件读写相关
