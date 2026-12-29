'use strict';
const assert=require('node:assert/strict');
const model=require('../assets/model.js');
const {randomUUID}=require('node:crypto');
const data={
  format:'mvtool.direction.v1',plan_id:'1700000000123-'+'a'.repeat(24),title:'demo',width:1920,height:1080,
  groups:[
    {label:'전주',lyric:'',start_ms:0,end_ms:1800,layout:'cut',frames:[{id:'I1-A',at_ms:0}]},
    {label:'1',lyric:'Test',start_ms:1800,end_ms:5200,layout:'columns',frames:[{id:'001-A',at_ms:1800},{id:'001-B',at_ms:2500},{id:'001-C',at_ms:4200}]}
  ]
};
const project=model.direction(data,randomUUID);
const req=model.makeRequest(project,randomUUID);
assert(req.text.includes('001-C')&&req.text.includes('좌우 분할 3/3')&&req.text.includes('00:00:04,200'));
assert(!('frameSize' in project));
assert(!/1920|1080|가로로|세로로|중앙에/.test(req.text));
const legacy={...project,frameSize:[832,1216]};
assert(!/832×1216/.test(model.makeRequest(legacy,randomUUID).text));
const {width,height,...noSize}=data;
const withoutSize=model.direction(noSize,randomUUID);
const next=model.makeRequest(withoutSize,randomUUID);
assert(next.text.includes('좌우 분할 3/3') && next.text.includes('왼쪽에서 3번째'));
assert(!/1920|1080|가로로|세로로|중앙에/.test(next.text));
const stacked=model.direction({...noSize,groups:noSize.groups.map(g=>g.layout==='columns'?{...g,layout:'rows'}:g)},randomUUID);
const stackedText=model.makeRequest(stacked,randomUUID).text;
assert(stackedText.includes('상하 분할 2/3') && stackedText.includes('위에서 2번째'));
assert(!/가로로|세로로|중앙에/.test(stackedText));
project.gpt_request=req.snapshot;
const cuts=project.shots.map(r=>({frame_id:r.mv.id,scene:'장면',characters:['Picture '+r.mv.id],start_ms:100,end_ms:101})).reverse();
const merge=(cuts,request=req.snapshot.key)=>model.planImport(JSON.stringify({request,cuts}),project,randomUUID);
assert.throws(()=>merge(cuts,'stale'));
assert.throws(()=>merge([cuts[0],cuts[0]]));
assert.throws(()=>merge([{...cuts[0],frame_id:'666-B'}]));
assert.equal(merge([cuts[1]]).changes.size,1);
const {changes,rows}=merge(cuts);
const filled=rows.map(r=>({...r,...changes.get(r.shot_id)}));
assert.equal(filled[3].start_ms,4200);
assert.equal(filled[3].end_ms,5200);
const sent=model.output(filled);
assert.deepEqual(sent.map(r=>r.frame_id),['I1-A','001-A','001-B','001-C']);
assert(sent.every(r=>r.plan_id===data.plan_id && r.characters[0]==='Picture '+r.frame_id));
assert.throws(()=>model.direction({...data,groups:[data.groups[1],data.groups[1]]},randomUUID));
console.log('Linked request, reversed reply, stale/partial/duplicate checks and output passed');
