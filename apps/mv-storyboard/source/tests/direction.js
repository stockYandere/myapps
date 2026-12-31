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

// A new intro mark changes suffixes, not the meaning of previously timed shots.
const first={...project,shots:filled,story:'summer'};
const changed=JSON.parse(JSON.stringify(data));
changed.previous_plan=data.plan_id;
changed.plan_id='1700000012345-'+'b'.repeat(24);
changed.groups[0].frames.push({id:'I1-B',at_ms:500},{id:'I1-C',at_ms:800},{id:'I1-D',at_ms:1100});
const revised=model.direction(changed,randomUUID);
const review=model.carry(first,revised);
assert.equal(revised.story,'summer');
assert.equal(review.unmatched.length,3);
assert.equal(review.candidates.length,0);
assert.equal(model.progress(revised).done,4);
assert.equal(revised.shots[4].characters[0],'Picture 001-A');
assert.equal(revised.shots[0].end_ms,500);
assert.equal(first.shots[0].end_ms,1800);
const gaps=model.makeRequest(revised,randomUUID,'guide',true);
assert.equal(gaps.snapshot.ids.length,3);
assert(!gaps.text.includes('001-A'));
assert(gaps.text.includes('I1-D'));
revised.gpt_request=gaps.snapshot;
assert.throws(()=>model.planImport(JSON.stringify({request:gaps.snapshot.key,cuts:[cuts[0]]}),revised,randomUUID));
const pending=model.makeRequest({...revised,story:'revised'},randomUUID,'guide',true);
assert.notEqual(pending.snapshot.key,gaps.snapshot.key);
const final=model.planImport(JSON.stringify({request:gaps.snapshot.key,cuts:review.unmatched.map(r=>({frame_id:r.mv.id,scene:'추가',characters:['New']}))}),revised,randomUUID);
const complete=model.output(final.rows.map(r=>({...r,...final.changes.get(r.shot_id)})));
assert.equal(complete.length,7);
assert(complete.every(c=>c.plan_id===changed.plan_id));
const shifted=model.direction(changed,randomUUID);
shifted.shots.at(-1).start_ms++;
const check=model.carry(first,shifted);
assert.equal(check.candidates.length,1);
assert(!model.filled(shifted.shots.at(-1)));
check.copy(check.candidates[0],shifted.shots.at(-1));
assert.equal(shifted.shots.at(-1).characters[0],'Picture 001-C');
console.log('Revision, gaps-only request, explicit matching and stale key passed');
