const assert=require('node:assert/strict');
const m=require('../assets/model.js');
let id=0;const uuid=()=>String(++id);
const text='\uFEFF'+Array.from({length:64},(_,i)=>[i+1,m.time(i*4000+1500)+' --> '+m.time(i*4000+4500),'가사 '+i,'두 번째 줄'].join('\r\n')).join('\r\n\r\n');
const shots=m.srt(text,uuid);
assert.equal(shots.length,64);
shots.forEach((r,i)=>{assert.equal(r.start_ms,1500+i*4000);assert.equal(r.end_ms,4500+i*4000);assert.equal(r.lyric,'가사 '+i+'\n두 번째 줄')});
const input=shots.map((r,i)=>({shot_id:r.shot_id,scene:'장면 '+i,prompt:'shot '+i+'\nwide'})).reverse();
const changes=m.edits('\x60\x60\x60json\n'+JSON.stringify(input)+'\n\x60\x60\x60',shots);
shots.forEach(r=>Object.assign(r,changes.get(r.shot_id)));
assert.deepEqual(m.output(shots).map(r=>r.characters[0]),Array.from({length:64},(_,i)=>'shot '+i+' wide'));
assert.deepEqual(m.output(shots)[0].cue,{start_ms:1500,end_ms:4500,text:'가사 0\n두 번째 줄'});
assert.equal(m.output([{...shots[0],temporary:true}])[0].cue,undefined);
assert.deepEqual(m.output([{...shots[0],lyric:''}])[0].cue,{start_ms:1500,end_ms:4500,text:''});
const original=JSON.stringify(shots);
for(const invalid of ['[',JSON.stringify([...input,input[0]]),JSON.stringify([{shot_id:'unknown',scene:'',prompt:''}]),JSON.stringify([{...input[0],prompt:5}])])assert.throws(()=>m.edits(invalid,shots));
assert.equal(m.edits(JSON.stringify([input[0]]),shots).size,1);assert.equal(JSON.stringify(shots),original);
assert.throws(()=>m.srt('1\n00:00:00,700 --> 00:00:00,500\na',uuid),/2행/);
assert.throws(()=>m.srt('1\n00:00:00,000 --> 00:00:01,000\na\n2\n00:00:02,000 --> 00:00:03,000\nb',uuid));
const intro=m.shot(uuid,0,1500),gap=m.shot(uuid,4500,5500),ending=m.shot(uuid,shots.at(-1).end_ms,300000);
shots.push(intro,gap,ending);const front=shots[0].shot_id;
const newId=m.split(shots,front,2200,uuid);assert.equal(shots[0].shot_id,front);assert.equal(shots[1].shot_id,newId);
assert.throws(()=>m.output(shots),/1번 컷|빈 프롬프트/);
const ties=[{start_ms:0,id:2},{start_ms:0,id:1}];assert.deepEqual(m.ordered(ties),ties);
console.log('64 SRT cues, GPT merge, atomic validation, split IDs, ordering, empty prompts passed');
const board={story:'식당 가는 길',direction:'후렴',shots:[{shot_id:'stable-A',lyric:'우리 지금부터 시작이야',start_ms:4715,end_ms:8473},{shot_id:'stable-B',lyric:'',start_ms:8500,end_ms:11300}]};
const req=m.makeRequest(board,()=> 'demo-key');
assert.equal(m.storyText({}),'');
assert.equal(m.storyText({story:'내용\n',direction:'  '}),'내용\n');
assert.equal(m.storyText({story:' ',direction:'연출만'}),'연출만');
assert.equal(m.storyText({story:'첫 줄\n둘째 줄',direction:'1절\n후렴'}),'첫 줄\n둘째 줄\n\n1절\n후렴');
assert(req.text.includes('스토리와 연출\n식당 가는 길\n\n후렴\n\n응답 형식'));
assert.equal(m.makeRequest({shots:board.shots,story:m.storyText(board)},()=> 'demo-key').text,req.text);
assert(!m.makeRequest({shots:board.shots},uuid).text.includes('스토리와 연출\n'));
assert(req.text.includes('001  0:05–0:08  우리 지금부터 시작이야'));
assert(req.text.includes('002  0:09–0:11  (무가사)'));
assert(!req.text.includes('stable-A')&&!req.text.includes('start_ms'));
const response=JSON.stringify({request:req.snapshot.key,cuts:[{cut:'002',scene:'간주',characters:['walking']}]});
board.shots.unshift({shot_id:'intro',start_ms:0,end_ms:4700,lyric:''});
assert(m.edits(response,board.shots,JSON.parse(JSON.stringify(req.snapshot))).has('stable-B'));
// 1.4.3 maps by current order in planImport when the list of shots changed.
const reordered=m.planImport(response,{...board,gpt_request:req.snapshot},uuid);
assert(reordered.changes.has('stable-A'));
assert(req.text.includes('자연스러운 영어 문장') && req.text.includes('Mina, the girl'));
assert(!req.text.includes('red hair, looking left'));
const revised=m.makeRequest({...board,gpt_request:reordered.snapshot},uuid,'새 지시문');
assert(revised.text.startsWith('새 지시문') && !revised.text.includes('Mina'));
assert(revised.text.includes('식당 가는 길') && revised.text.includes('후렴') && revised.text.includes('우리 지금부터 시작이야'));
assert(revised.text.includes(revised.snapshot.key) && revised.text.includes('응답 형식'));
assert.throws(()=>m.edits(response,board.shots.slice(0,2),req.snapshot));
console.log('Numbered prompt, display times, saved mapping, inserted/deleted shots and stale request checks passed.');
const numbered=[{cut:'002',scene:'둘',characters:['B']},{cut:'001',scene:'하나',characters:['A']},{cut:'003',scene:'전주 0:00–0:01',characters:[]}];
for(const data of [numbered,{cuts:numbered},{request:'foreign',cuts:numbered}]){
 const raw=JSON.stringify(data);
 const plan=m.planImport(raw,{shots:[]},uuid);
 const applied=plan.rows.map(r=>({...r,...plan.changes.get(r.shot_id)}));
 assert.equal(applied[0].scene,'하나');
 assert.equal(applied[1].scene,'둘');
 assert.equal(applied[2].section,"전주");
 assert.throws(()=>m.attachSrt(applied,shots));
 const linked=m.attachSrt(applied,shots.slice(0,2));
 assert.equal(linked[1].lyric,shots[1].lyric);
 assert.equal(linked[1].characters[0],'B');
 const again=m.planImport(raw,{shots:linked,gpt_request:req.snapshot},uuid);
 assert.equal(again.rows.length,3);
 assert.equal(again.changes.get(linked[0].shot_id).scene,'하나');
}
assert.throws(()=>m.planImport(JSON.stringify({cuts:[numbered[1],numbered[1]]}),{shots:[]},uuid));
console.log('Empty project, reordered cuts, SRT link, mismatch, missing request and duplicates passed.');

const inserts={request:'sparse',cuts:Array.from({length:12},(_,i)=>({cut:String(i+40).padStart(3,'0'),scene:'scene '+i,characters:['A'+i,'B'+i]})).reverse()};
function imported(data,project={shots:[]}){
 const plan=m.planImport(JSON.stringify(data),project,uuid);
 return {shots:plan.rows.map(r=>{
   const c=plan.changes.get(r.shot_id);
   return c?{...r,scene:c.scene,characters:m.slots(c)}:r
 }),gpt_request:plan.snapshot}
}
for(const size of [0,2,33,39]){
 const base={shots:Array.from({length:size},(_,i)=>({...m.shot(uuid,i*10,i*10+10,'song'),scene:'original',characters:['old']}))};
 const first=imported(inserts,base);
 assert.equal(first.shots.length,size+12);
 assert.deepEqual(first.shots.slice(0,size),base.shots);
 assert.deepEqual(m.output(first.shots).slice(size).map(x=>x.characters),inserts.cuts.map(x=>x.characters).reverse());
 assert.deepEqual(imported(inserts,JSON.parse(JSON.stringify(first))),first);
}
const sparse=imported([{cut:10000000,characters:['C']},{cut:'002',characters:['A']},{cut:5,prompt:'B'}]);
assert.deepEqual(m.output(sparse.shots).map(x=>x.characters),[['A'],['B'],['C']]);
assert.deepEqual(imported([{cut:5,characters:['B']}],sparse),sparse);
assert.deepEqual(m.output(imported(m.output(sparse.shots)).shots),m.output(sparse.shots));
assert.equal(imported([{cut:'001',characters:['new']}],{shots:[{...board.shots[0],scene:'keep'}]}).shots[0].scene,'keep');
for(const cut of [0,-1,1.5,'bad',Number.MAX_SAFE_INTEGER+1])assert.throws(()=>imported([{cut,characters:['no']}]));
assert.throws(()=>imported([{cut:'040',characters:['A']},{cut:40,characters:['B']}]));
console.log('Sparse imports, 040–051, repeat import, prompt-only and export round-trip passed.');
const compressed=imported([{cut:2,characters:['source2']},{cut:4,characters:['source4']}]);
const denseReply=imported([{cut:2,characters:['local2']},{cut:1,characters:['local1']}],compressed);
assert.deepEqual(m.output(denseReply.shots).map(x=>x.characters),[['local1'],['local2']]);
assert.throws(()=>imported([{cut:40,characters:[]}]));
