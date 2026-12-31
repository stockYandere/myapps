'use strict';
const Model=(()=>{
 function fail(text){throw new Error(text)}
 function timestamp(t){
   const m=/^(\d{2,}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(t.trim());
   if(!m)fail('시간 형식은 00:00:00,000입니다.');
   const v=((Number(m[1])*60+Number(m[2]))*60+Number(m[3]))*1000+Number(m[4]);
   if(!Number.isSafeInteger(v))fail('시간 범위를 확인하세요.');
   return v;
 }
 function time(v){return [Math.floor(v/3600000),Math.floor(v/60000)%60,Math.floor(v/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')+','+String(v%1000).padStart(3,'0')}
 function ordered(rows){return rows.slice().sort((a,b)=>(a.extra||0)-(b.extra||0)||a.start_ms-b.start_ms)}
 function shot(uuid,start,end,lyric=''){return {shot_id:uuid(),start_ms:start,end_ms:end,lyric,scene:'',prompt:''}}
 function srt(input,uuid){
   const lines=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');let i=0;const rows=[];
   while(i<lines.length){
     if(!lines[i].trim()){i++;continue}
     if(!/^\d+$/.test(lines[i].trim()))fail((i+1)+'행 · 자막 번호가 필요합니다.');
     const loc=++i+1;
     try{
       const t=(lines[i++]||'').split(/\s*-->\s*/);if(t.length!==2)fail('시작 --> 종료 형식을 확인하세요.');
       const a=timestamp(t[0]),b=timestamp(t[1]);if(b<=a)fail('종료가 시작보다 늦어야 합니다.');
       const lyric=[];while(i<lines.length&&lines[i].trim())lyric.push(lines[i++]);
       if(!lyric.length)fail('가사가 비어 있습니다.');
       if(lyric.some((v,k)=>k>0&&v.includes('-->')&&/^\d+$/.test(lyric[k-1])))fail('자막 사이에 빈 줄이 필요합니다.');
       rows.push(shot(uuid,a,b,lyric.join('\n')));
     }catch(e){fail(loc+'행 · '+e.message)}
   }
   if(!rows.length)fail('자막 항목이 없습니다.');return ordered(rows)
 }
 function slots(row){return Array.isArray(row.characters)?row.characters:[row.prompt||'']}
 const defaultGuide=`가사에 맞춰 AI 일러스트 뮤직비디오를 기획해 줘. 사건은 전체 스토리의 흐름을 따르고, 가사의 감정은 인물의 행동과 표정으로 보여 줘. 반복되는 가사는 구도를 바꾸고 무가사 컷은 앞뒤 장면을 이어 줘.

각 인물의 프롬프트는 자연스러운 영어 문장으로 써 줘. 쉼표로 단어나 태그만 나열하지 말고, 누가 어디에서 무엇을 하는지 눈앞에 그려지게 묘사해 줘. 인물의 이름과 주요 외형을 유지하고, 시선과 표정, 손짓을 장면에 맞춰 줘. 두 사람이 함께 나오면 서로의 위치와 동작이 맞물리게 해 줘. 공통 그림체는 Pocket에서 적용할게.

영어 문장 예시
C1  Mina, the girl with short red hair, smiles shyly as she holds her umbrella out to Yuna at the bus stop.
C2  Yuna brushes her wet black hair behind one ear and steps under the umbrella, meeting Mina’s gaze.`;
 // Older projects stored the direction separately. Keep user formatting inside each block.
 function storyText({story='',direction=''}){
   if(!direction.trim())return story;
   return story.trim()?story+'\n\n'+direction:direction
 }
 const layouts={cut:'순차 교체',columns:'좌우 분할',rows:'상하 분할',diagonal:'대각선 분할',grid:'격자 분할'};
 function direction(data,uuid){
   if(!data||data.format!=='mvtool.direction.v1'||!/^\d{10,18}-[0-9a-f]{24}$/.test(data.plan_id)||
      !Array.isArray(data.groups)||!data.groups.length||data.groups.length>1000)fail('MVTool 연출 파일을 확인하세요.');
   const shots=[],ids=new Set();
   let end=0;
   for(const g of data.groups){
     if(!g||!Number.isSafeInteger(g.start_ms)||g.start_ms<end||!Number.isSafeInteger(g.end_ms)||g.end_ms<=g.start_ms||
       !Array.isArray(g.frames)||!g.frames.length||typeof g.lyric!=='string'||typeof g.label!=='string'||
       !Object.prototype.hasOwnProperty.call(layouts,g.layout))fail('연출 시간이나 구도가 잘못되었습니다.');
     const n=g.frames.length;
     if((g.layout!=='cut'&&(n<2||n>6))||(g.layout==='grid'&&n!==4&&n!==6)||shots.length+n>1000)fail('그림 수를 확인하세요.');
     let before=g.start_ms-1;
     g.frames.forEach((f,i)=>{
       if(!f||typeof f.id!=='string'||!/^([0-9]{3,6}|I\d{1,4})-([A-Z]|\d{1,4})$/.test(f.id)||ids.has(f.id)||
          !Number.isSafeInteger(f.at_ms)||f.at_ms<=before||f.at_ms>=g.end_ms||(!i&&f.at_ms!==g.start_ms))fail('중복 그림 번호 또는 잘못된 등장 시간입니다.');
       before=f.at_ms;ids.add(f.id);
       const r=shot(uuid,f.at_ms,g.layout==='cut'&&i+1<n?g.frames[i+1].at_ms:g.end_ms,g.lyric);
       if(!g.lyric){r.section=g.label;r.instrumental=true}
       const pos=g.layout==='rows'?'위에서':g.layout==='grid'?'왼쪽 위부터 행 순서로':g.layout==='cut'?'순서상':'왼쪽에서';
       const note=n===1?'전체 화면':layouts[g.layout]+' '+(i+1)+'/'+n+' · '+pos+' '+(i+1)+'번째';
       r.mv={plan:data.plan_id,id:f.id,note};
       shots.push(r)
     });
     end=g.end_ms;
   }
   return {schema_version:1,project_id:uuid(),title:(typeof data.title==='string'&&data.title.trim()||'MVTool 연출').slice(0,120),
     story:'',shots,mvPlan:data.plan_id,
     family:/^\d{10,18}$/.test(data.family_id)?data.family_id:data.plan_id.split('-')[0],
     previous:/^\d{10,18}-[0-9a-f]{24}$/.test(data.previous_plan)?data.previous_plan:null};
 }
 function filled(row){return slots(row).some(t=>t.trim())}
 function progress(project){
   const n=project.shots.length,done=project.shots.filter(filled).length;
   const label=n&&done===n?'완료':done?'미완성':project.gpt_request?'GPT 응답 대기':'기획 중';
   return {n,done,label,summary:(n?done+'/'+n+' · ':'')+label}
 }
 // start_ms is the entrance time, even in a split. Suffixes change when an
 // extra mark is inserted, so never match by display index alone.
 function carry(old,next){
   const key=r=>JSON.stringify([r.start_ms,r.lyric||'',r.section||'']);
   const index=new Map(old.shots.map(r=>[key(r),r]));
   const used=new Set(), unmatched=[];
   function copy(from,to){
     if(used.has(from)||filled(to))fail('이미 연결한 그림입니다.');
     to.scene=from.scene||'';to.characters=slots(from).slice();used.add(from);
   }
   for(const r of next.shots){
     const from=index.get(key(r));
     if(from && !used.has(from))copy(from,r);else unmatched.push(r)
   }
   next.story=storyText(old);
   if(old.plot)next.plot=old.plot;
   const candidates=old.shots.filter(r=>!used.has(r)&&(filled(r)||r.scene));
   return {unmatched,candidates,copy}
 }
 function linkedRequest(project,uuid,guide,rows){
   if(!rows.length)fail('요청할 그림이 없습니다.');
   const ids=rows.map(r=>r.shot_id);
   const old=project.gpt_request;
   const brief=JSON.stringify([storyText(project),guide]);
   const snapshot=old&&old.brief===brief&&old.ids.length===ids.length&&ids.every((v,i)=>v===old.ids[i])?old:{key:uuid().replace(/-/g,'').slice(0,12),ids,brief};
   const example=JSON.stringify({request:snapshot.key,cuts:[{frame_id:rows[0].mv.id,scene:'한국어 장면 설명',characters:['English prompt for C1']}]});
   const list=rows.map(r=>[r.mv.id,time(r.start_ms)+'–'+time(r.end_ms),r.mv.note,(r.lyric||r.section).replace(/\n/g,' / ')].join('  '));
   return {snapshot,text:[guide.trim()||defaultGuide,storyText(project).trim(),
     'MVTool 연출 · 총 '+project.shots.length+'장'+(rows.length===project.shots.length?'':' 중 아래 미작성 '+rows.length+'장만 작성해 줘. 번호는 다시 매기지 마.'),
     '그림 번호마다 독립된 그림 한 장을 작성해 줘. 같은 가사에 여러 번호가 있어도 모두 필요해. 분할선, 콜라주, 숫자, 글자는 그림에 넣지 마. 분할 장면은 등장 순서에 맞춰 인물의 시선과 행동이 이어지게 해 줘. 순차 교체는 시간에 따른 변화로 표현해 줘.',
     '응답은 아래 구조의 JSON 파일 하나로 줘. request와 frame_id를 그대로 쓰고, scene은 한국어, characters는 등장인물 한 명당 자연스러운 영어 문장 하나로 작성해 줘. 배경만 나오면 배경 영어 프롬프트 하나를 써 줘. 시간, 분할 방식, 등장 순서는 유지해 줘.\n'+example,
     list.join('\n')].filter(Boolean).join('\n\n')}
 }
 function linkedImport(data,project){
   const rows=ordered(project.shots),snapshot=project.gpt_request;
   if(!snapshot||!data||data.request!==snapshot.key||!Array.isArray(data.cuts))fail('이 연출의 GPT 요청 코드가 아닙니다. 현재 기획에서 요청문을 복사해 주세요.');
   const byFrame=new Map(rows.map(r=>[r.mv.id,r]));
   const selected=data.cuts.map(c=>{
     const row=c&&byFrame.get(c.frame_id);
     if(!row)fail('연출에 없는 그림 번호 · '+(c&&c.frame_id||'번호 없음'));
     if(!snapshot.ids.includes(row.shot_id))fail('이번 요청에 없는 그림 · '+row.mv.id);
     const chars=c.characters===undefined?[c.prompt]:c.characters;
     if(!Array.isArray(chars)||!chars.some(t=>typeof t==='string'&&t.trim()))fail('프롬프트 누락 · '+row.mv.id);
     return {shot_id:row.shot_id,scene:c.scene===undefined?row.scene:c.scene,characters:chars};
   });
   return {rows,snapshot,changes:edits(JSON.stringify(selected),rows,snapshot)}
 }
 function makeRequest(project,uuid,guide=defaultGuide,missing=false){
   const rows=ordered(project.shots);
   if(project.mvPlan)return linkedRequest(project,uuid,guide,missing?rows.filter(r=>!filled(r)):rows);
   if(!rows.length)fail('먼저 SRT를 가져오거나 컷을 추가하세요.');
   const ids=rows.map(r=>r.shot_id);
   const old=project.gpt_request;
   const snapshot=old&&Array.isArray(old.ids)&&old.ids.length===ids.length&&ids.every((id,i)=>old.ids[i]===id)
     ? old : {key:uuid().replace(/-/g,'').slice(0,12),ids};
   function clock(ms){
     const seconds=Math.round(ms/1000);
     return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
   }
   const list=rows.map((r,i)=>String(i+1).padStart(3,'0')+'  '+(r.temporary?'':clock(r.start_ms)+'–'+clock(r.end_ms)+'  ')+(r.lyric.trim().replace(/\s*\n\s*/g,' / ')||'(무가사)'));
   const example=JSON.stringify({request:snapshot.key,cuts:[{cut:"001",scene:"한국어 장면 설명",characters:["C1 프롬프트","C2 프롬프트"]}]});
   const parts=[guide.trim()||defaultGuide];
   const story=storyText(project).trim();
   if(story)parts.push('스토리와 연출\n'+story);
   parts.push('응답 형식\n모든 컷의 scene에는 한국어 장면 설명을, characters에는 해당 컷에 등장하는 인물별 영어 프롬프트를 C1부터 한 명당 문자열 하나씩 순서대로 넣어 줘. 배경만 나오는 컷은 배경을 묘사하는 영어 프롬프트 하나를 넣어 줘. 아래 구조와 요청 코드, 컷 목록의 번호를 유지하고 JSON만 응답해 줘.\n'+example);
   parts.push('컷 목록\n'+list.join('\n'));
   return {snapshot,text:parts.join('\n\n')}
 }
 function planImport(text,project,uuid){
   let data;
   try{data=JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*\n?([\s\S]*?)\s*\x60{3}$/i,'$1'))}catch(e){fail('JSON 구문 오류 · '+e.message)}
   if(project.mvPlan)return linkedImport(data,project);
   if(data&&Array.isArray(data.cuts)&&data.cuts.some(c=>c&&c.frame_id!=null))
     fail('연출에 연결된 GPT 파일입니다. 원래 기획에서 요청을 확인해 주세요.');
   if(Array.isArray(data)&&data.every(c=>c&&(c.cut!=null||c.shot_id==null)))data={cuts:data};
   const rows=ordered(project.shots),old=project.gpt_request;
   let snapshot=old;
   if(data && Array.isArray(data.cuts)){
     const same=rows.length&&old&&Array.isArray(old.ids)&&old.ids.length===rows.length&&old.ids.every((id,i)=>id===rows[i].shot_id);
     snapshot=same?{...old,ids:old.ids.slice()}:{key:data.request||null,ids:rows.map(r=>r.shot_id)};
     // Keep board positions dense. Remember sparse source numbers for later
     // imports of the same request without allocating any missing shots.
     const base=rows.length,source=data.request||null;
     const known=new Map();
     rows.forEach((r,i)=>{if(r.sourceCut && r.sourceRequest===source)known.set(r.sourceCut,i+1)});
     const byNumber=new Map();
     data.cuts.forEach((c,i)=>{
       if(!c||typeof c!=='object'||Array.isArray(c))fail((i+1)+'번째 컷을 확인하세요.');
       const v=c.cut??c.order??(i+1),n=Number(v);
       if(!['number','string'].includes(typeof v)||!/^\d+$/.test(String(v))||!Number.isSafeInteger(n)||n<1)fail((i+1)+'번째 컷 번호를 확인하세요.');
       if(byNumber.has(n))fail('중복 컷 번호 · '+v);
       byNumber.set(n,c)
     });
     // A complete 001..N response or an exported order list uses local positions.
     const dense=Array.from(byNumber.keys()).every(n=>n<=byNumber.size);
     if(dense)known.clear();
     let position=rows.reduce((n,r)=>Math.max(n,r.end_ms),0);
     for(const n of Array.from(byNumber.keys()).sort((a,b)=>a-b)){
       const c=byNumber.get(n);
       let index=(c.cut!=null&&known.get(n))||(n<=base?n:0);
       if(!index){
         // Sequence positions only. Never infer timing from scene text.
         const row=shot(uuid,position,position+1,typeof c.lyric==='string'?c.lyric:'');
         position++;
         row.temporary=true;
         index=rows.length+1;
         if(index!==n){row.sourceCut=n;row.sourceRequest=source}
         const section=String(c.scene).match(/(전주|간주|후주|무가사)\s*\d+:/);
         if(section){row.section=section[1];row.instrumental=true}
         if(rows.length&&rows[rows.length-1].extra)row.extra=rows[rows.length-1].extra+1;
         rows.push(row);snapshot.ids.push(row.shot_id)
       }
       c.cut=index;
       if(c.scene===undefined)c.scene=rows[index-1].scene||''
     }
   }
   for(const c of (Array.isArray(data)?data:data&&Array.isArray(data.cuts)?data.cuts:[])){
     if(c&&Array.isArray(c.characters)&&!c.characters.length&&typeof c.scene==='string'&&c.scene.trim()){
       const bg=c.scene.match(/\((scenery,\s*no humans[\s\S]*)\)\s*$/i);
       c.characters=[bg?bg[1]:'scenery, no humans, '+c.scene]
     }
   }
   const changes=edits(JSON.stringify(data),rows,snapshot);
   return {rows,snapshot,changes}
 }
 function edits(input,rows,snapshot){
   let value;try{value=JSON.parse(input.trim().replace(/^\x60{3}(?:json)?\s*\n?([\s\S]*?)\s*\x60{3}$/i,'$1'))}catch(e){fail('JSON 구문 오류 · '+e.message)}
   if(value&&typeof value==='object'&&!Array.isArray(value)){
     if(!snapshot||!Array.isArray(snapshot.ids))snapshot={ids:ordered(rows).map(r=>r.shot_id)};
     if(!Array.isArray(value.cuts))fail('cuts 배열이 필요합니다.');
     value=value.cuts.map((r,i)=>{
       if(!r||!['number','string'].includes(typeof r.cut)||!/^\d+$/.test(String(r.cut)))fail((i+1)+'번째 항목 · 컷 번호가 필요합니다.');
       const id=snapshot.ids[Number(r.cut)-1];
       if(!id)fail('요청에 없는 컷 번호 · '+r.cut);
       return {...r,shot_id:id}
     })
   }
   if(!Array.isArray(value)||!value.length)fail('비어 있지 않은 JSON 배열이 필요합니다.');
   const ids=new Set(rows.map(r=>r.shot_id)),seen=new Set();
   value.forEach((r,i)=>{
     if(!r||typeof r.shot_id!=='string'||typeof r.scene!=='string')fail((i+1)+'번째 항목 · shot_id와 scene 문자열이 필요합니다.');
     if(r.characters===undefined&&typeof r.prompt!=='string')fail((i+1)+'번째 항목 · characters 배열이 필요합니다.');
     if(r.characters!==undefined&&(!Array.isArray(r.characters)||!r.characters.length||r.characters.length>32||r.characters.some(c=>typeof c!=='string'||c.length>12000)))fail((i+1)+'번째 항목 · 캐릭터 프롬프트를 확인하세요.');
     if(!ids.has(r.shot_id))fail('알 수 없는 컷 ID · '+r.shot_id);
     if(seen.has(r.shot_id))fail('중복 컷 ID · '+r.shot_id);seen.add(r.shot_id);
   });return new Map(value.map(r=>[r.shot_id,r]))
 }
 function split(rows,id,at,uuid){
   const idx=rows.findIndex(r=>r.shot_id===id),r=rows[idx];
   if(!r||at<=r.start_ms||at>=r.end_ms)fail('분할 시각은 선택한 컷 안에 있어야 합니다.');
   const next={...r,shot_id:uuid(),start_ms:at};rows.splice(idx,1,{...r,end_ms:at},next);return next.shot_id
 }
 function output(rows){
   if(!rows.length)fail('먼저 컷을 추가하세요.');
   return ordered(rows).map((r,i)=>{
     const characters=slots(r).map((text,j)=>{
       const clean=text.trim().replace(/[\r\n]+/g,' ');
       if(!clean&&!slots(r).some(v=>v.trim()))fail('빈 프롬프트 · '+(i+1)+'번 컷 C'+(j+1));
       if(clean.length>12000)fail((i+1)+'번 컷 C'+(j+1)+'가 12,000자를 초과합니다.');
       return clean
     });
     if(r.mv)return {order:i+1,plan_id:r.mv.plan,frame_id:r.mv.id,characters:characters.filter(Boolean)};
     const entry={order:i+1,characters};
     // GPT-only placeholders are sequence numbers, never real millisecond timestamps.
     if(!r.temporary)entry.cue={start_ms:r.start_ms,end_ms:r.end_ms,text:r.lyric||''};
     return entry
   })

 }
 function attachSrt(shots,cues){
   const rows=ordered(shots),main=rows.filter(r=>!r.instrumental);
   if(main.length!==cues.length&&rows.length!==cues.length)fail('일반 컷 '+main.length+'개와 자막 '+cues.length+'개의 수가 다릅니다. 기존 컷을 유지했습니다.');
   let i=0;
   const all=rows.length===cues.length;
   return rows.map(r=>{
     if(!all&&r.instrumental)return {...r,extra:rows.indexOf(r)+1};
     const {start_ms,end_ms,lyric}=cues[i++];
     return {...r,start_ms,end_ms,lyric,temporary:false}
   })
 }
 return {filled,progress,carry,direction,defaultGuide,storyText,attachSrt,planImport,makeRequest,slots,timestamp,time,ordered,shot,srt,edits,split,output}
})();
if(typeof module!=='undefined')module.exports=Model;
