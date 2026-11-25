// Restore only the three additions identified by MV-BUG-0035. Default is read-only.
import {readFile,writeFile,access} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath} from 'node:url';

const workspace=fileURLToPath(new URL('../../../../',import.meta.url));
const evidence=new URL('../docs/notes/20261104_功能测试_文档数据库页签与Note/evidence/',import.meta.url);
const origin='http://127.0.0.1:49189';
const ids={av:'20261029154122-be164d4',block:'20261029234122-6ug42hh',root:'20261029234122-sinpyo0',
  view:'20261104164832-ycowqb6',key:'20261104164836-1070le3',row:'20261104164838-iywczpk'};
const avPath=workspace+'data/storage/av/'+ids.av+'.json';
const priorPath=workspace+'history/2026-10-29-234820-update/storage/av/'+ids.av+'.json';
const load=async path=>JSON.parse(await readFile(path,'utf8'));
const requireCondition=(condition,message)=>{if(!condition)throw Error(message);};
const exists=async path=>{try{await access(path);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}};
async function api(path,body){
  const response=await fetch(origin+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  requireCondition(response.ok,`${path}: HTTP ${response.status}`);
  const result=await response.json();requireCondition(result.code===0,`${path}: ${result.msg||result.code}`);return result.data;
}
function semantic(input){
  const value=structuredClone(input);delete value.spec;delete value.keyIDs;
  for(const kv of value.keyValues)for(const cell of kv.values||[])if(cell.relation)delete cell.relation.contents;
  return value;
}
function removeIdentifiedAdditions(input){
  const value=structuredClone(input);
  value.keyValues=value.keyValues.filter(kv=>kv.key.id!==ids.key);
  if(value.keyIDs)value.keyIDs=value.keyIDs.filter(id=>id!==ids.key);
  value.views=value.views.filter(view=>view.id!==ids.view);
  for(const kv of value.keyValues)if(kv.values)kv.values=kv.values.filter(cell=>cell.blockID!==ids.row);
  for(const view of value.views){
    view.itemIds=view.itemIds.filter(id=>id!==ids.row);
    if(view.table)view.table.columns=view.table.columns.filter(column=>column.id!==ids.key);
  }
  return value;
}
async function cleanupFixture(){
  const statePath=new URL('fixture-state.json',evidence),fixture=await load(statePath);
  requireCondition(fixture.docId==='20261104072951-fa33479'&&fixture.avId==='20261104072951-5798777'&&
    fixture.notebook==='20261029234122-2vuy26y'&&fixture.title===`mini-vlook 文档数据库验收 ${fixture.docId}`,'Fixture identity differs; refuse cleanup');
  const ownPath=`data/${fixture.notebook}/${fixture.docId}.sy`;
  const docs=await api('/api/query/sql',{stmt:`SELECT id,box,path,content FROM blocks WHERE id='${fixture.docId}'`});
  requireCondition(docs.length<=1,'Ambiguous fixture root');
  if(docs.length)requireCondition(docs[0].box===fixture.notebook&&docs[0].content===fixture.title&&docs[0].path===`/${fixture.docId}.sy`,'Fixture root metadata differs');
  const covers=new Set();
  for(const path of [ownPath,...['2026-11-04-153512-update','2026-11-04-163512-update','2026-11-04-172512-update']
    .map(date=>`history/${date}/${fixture.notebook}/${fixture.docId}.sy`)]){
    if(!await exists(workspace+path))continue;
    const source=await readFile(workspace+path,'utf8');
    for(const match of source.matchAll(/assets\/cover_\d{3}-\d{14}-[a-z0-9]{7}\.webp/g))covers.add(match[0]);
  }
  const ownAvPath=workspace+`data/storage/av/${fixture.avId}.json`;
  if(await exists(ownAvPath)){
    const av=await load(ownAvPath);
    requireCondition(av.id===fixture.avId,'Fixture database differs');
    requireCondition(av.keyValues.filter(kv=>kv.key.type==='block').every(kv=>(kv.values||[]).every(v=>fixture.rowIds.includes(v.blockID))),
      'Fixture database contains unknown rows; refuse cleanup');
  }
  // Check every candidate against all other current roots before deleting anything.
  for(const asset of covers){
    const refs=await api('/api/query/sql',{stmt:`SELECT id FROM blocks WHERE root_id!='${fixture.docId}' AND (markdown LIKE '%${asset}%' OR ial LIKE '%${asset}%')`});
    requireCondition(!refs.length,`Test cover is referenced elsewhere: ${asset}`);
  }
  if(docs.length)await api('/api/filetree/removeDoc',{notebook:fixture.notebook,path:`/${fixture.docId}.sy`});
  const remaining=await api('/api/query/sql',{stmt:`SELECT id FROM blocks WHERE root_id='${fixture.docId}'`});
  requireCondition(!remaining.length&&!await exists(workspace+ownPath),'Fixture document was not fully removed');
  const avRefs=await api('/api/query/sql',{stmt:`SELECT id FROM blocks WHERE type='av' AND markdown LIKE '%${fixture.avId}%'`});
  requireCondition(!avRefs.length,'Fixture database still has active references');
  if(await exists(ownAvPath))await api('/api/file/removeFile',{path:`/data/storage/av/${fixture.avId}.json`});
  for(const asset of covers)if(await exists(workspace+'data/'+asset))await api('/api/file/removeFile',{path:'/data/'+asset});
  requireCondition(!await exists(ownAvPath),'Fixture database file still exists');
  for(const asset of covers)requireCondition(!await exists(workspace+'data/'+asset),'Fixture cover still exists');
  const result={status:'CLEANED',docId:fixture.docId,avId:fixture.avId,assets:[...covers],documentRemoved:true,databaseRemoved:true};
  await writeFile(statePath,JSON.stringify({...fixture,removed:true,cleanup:result},null,2));
  await writeFile(new URL('fixture-cleanup.json',evidence),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
}
const before=await load(avPath),prior=await load(priorPath);
requireCondition(before.id===ids.av&&prior.id===ids.av,'Unexpected database identity');
requireCondition(isDeepStrictEqual(semantic(removeIdentifiedAdditions(before)),semantic(prior)),
  'Original data differs beyond the three known additions; refuse automatic restore');
const existing={view:before.views.some(v=>v.id===ids.view),key:before.keyValues.some(kv=>kv.key.id===ids.key),
  row:before.keyValues.some(kv=>kv.values?.some(cell=>cell.blockID===ids.row))};
if(process.argv.includes('--restore-original')){
  const blocks=await api('/api/query/sql',{stmt:`SELECT id,root_id FROM blocks WHERE id='${ids.block}'`});
  requireCondition(blocks.length===1&&blocks[0].root_id===ids.root,'Original AV block/root mismatch');
  const transaction=operation=>api('/api/transactions',{app:'mini-vlook-acceptance-restore',session:'mv-bug-0035',reqId:Date.now(),
    transactions:[{doOperations:[{...operation,avID:ids.av,blockID:ids.block}],undoOperations:[]}]});
  if(existing.view)await transaction({action:'removeAttrViewView',id:ids.view});
  if(existing.row)await api('/api/av/removeAttributeViewBlocks',{avID:ids.av,srcIDs:[ids.row]});
  if(existing.key)await transaction({action:'removeAttrViewCol',id:ids.key});
  let after;
  for(let attempt=0;attempt<50;attempt++){
    after=await load(avPath);
    if(isDeepStrictEqual(semantic(after),semantic(prior)))break;
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  requireCondition(isDeepStrictEqual(semantic(after),semantic(prior)),'Restored database semantic comparison failed');
  requireCondition(after.spec===before.spec,'Host schema version changed during restore');
  const result={status:'RESTORED',removed:ids,originalRows:after.views[0].itemIds.length,
    originalFields:after.keyValues.length,views:after.views.length,originalDataMatchesPrior:true,hostSpec:after.spec};
  await writeFile(new URL('original-database-restoration.json',evidence),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
}else if(process.argv.includes('--cleanup-fixture'))await cleanupFixture();
else console.log(JSON.stringify({status:'READ_ONLY',identifiedAdditions:existing,originalDataOtherwiseMatchesPrior:true,hostSpec:before.spec}));
