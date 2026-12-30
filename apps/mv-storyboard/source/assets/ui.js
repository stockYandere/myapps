'use strict';
const $=id=>document.getElementById(id);
const uuid=()=>Board.uuid();
let p,tab='plan',edit=null,isNew=false,showGaps=false,slotIndex=0;
function autoTitle(){
 const used=new Set(Array.from($('projects').options,option=>option.text));
 const now=new Date(),pad=v=>String(v).padStart(2,'0');
 const base=(now.getMonth()+1)+'월 '+now.getDate()+'일 '+pad(now.getHours())+'시 '+pad(now.getMinutes())+'분';
 let title=base;
 for(let i=2;used.has(title);i++)title=base+' ('+i+')';
 return title
}
function save(){
 // An unnamed starter is only materialized after the first real edit or import.
 const first=!p.title;
 if(first&&!p.story.trim()&&!p.shots.length)return;
 const data=first?{...p,title:autoTitle()}:p;
 if(!Board.save(p.project_id,JSON.stringify(data)))throw Error('저장 실패 · 기기 저장 공간을 확인하세요.');
 if(first){p.title=data.title;refreshProjects()}
}
function run(fn){try{fn()}catch(e){alert(e.message)}}
function click(id,fn){$(id).onclick=()=>run(fn)}
function empty(title,id=uuid()){return {schema_version:1,project_id:id,title,story:'',shots:[]}}
function projects(){return JSON.parse(Board.list())}
function refreshProjects(){
 $('projects').options.length=0;
 if(!p.title)$('projects').add(new Option('새 프로젝트',p.project_id));
 for(const [id,title] of projects())$('projects').add(new Option(title,id));
 $('removeProject').hidden=!p.title;
 $('projects').value=p.project_id;Board.select(p.project_id);
}
function openProject(id){
 // A restored blank project needs the original ID for pending file-picker results.
 const raw=id?Board.read(id):'';
 const next=raw?JSON.parse(raw):empty('',id||uuid());
 next.story=Model.storyText(next);
 delete next.direction;
 p=next;refreshProjects();$('story').value=p.story;show(p.shots.length?'board':'plan')
}
function show(t){
 const linked=!!p.mvPlan;
 $('linkedInfo').hidden=!linked;
 $('linkedInfo').textContent=linked?'MVTool 연동 · '+p.shots.length+'장 · 시간과 구도는 MVTool에서 수정':'';
 $('gaps').hidden=$('add').hidden=$('loadSrt').hidden=linked;
 tab=t;for(const key of ['plan','board','out'])$(key).hidden=key!==t;
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));if(t!=='plan')render()
}
function el(tag,content,cls){const n=document.createElement(tag);n.textContent=content;if(cls)n.className=cls;return n}
const num=i=>String(i+1).padStart(3,'0');
function render(){
 const rows=Model.ordered(p.shots),out=tab==='out',dest=$(out?'preview':'rows');const offset=dest.scrollTop;dest.textContent='';let edge=0;
 const edges=new Map();
 for(const r of rows.slice().sort((a,b)=>a.start_ms-b.start_ms)){edges.set(r,edge);edge=Math.max(edge,r.end_ms)}
 $('count').textContent=rows.length+'컷';$('ready').textContent=rows.filter(r=>Model.slots(r).some(t=>t.trim())).length+' / '+rows.length+'컷 작성';
 if(!rows.length)dest.append(el('p','GPT JSON을 바로 가져오거나 컷을 추가하세요.','empty'));
 rows.forEach((r,i)=>{
   edge=edges.get(r);
   if(!out&&!p.mvPlan&&showGaps&&r.start_ms>edge){
     const a=edge,b=r.start_ms,g=el('button','＋ 공백  '+Model.time(a)+' – '+Model.time(b),'gap');
     g.onclick=()=>openEdit(Model.shot(uuid,a,b),true);dest.append(g)
   }
   const row=el(out?'div':'button','','row');
   const meta=el('div','','meta'), words=el('div','','words');
   meta.append(el('span',r.mv?r.mv.id:num(i),'idx'),el('span',r.temporary?'':shortTime(r.start_ms),'stamp'));
   if(r.mv){row.classList.add('linkedRow');words.append(el('small',r.mv.note,'frameNote'))}
   words.append(el('b',out?Model.slots(r).map((t,j)=>'C'+(j+1)+' · '+(t||'미작성')).join('\n'):(r.lyric||r.section||'무가사 컷')));
   if(!out&&r.scene)words.append(el('span',r.scene,'scene'));
   if(!out&&!r.mv&&!r.temporary&&r.start_ms<edge)words.append(el('small','시간 중첩','warn'));
   row.append(meta,words);
   if(!out)row.onclick=()=>openEdit(r,false);
   dest.append(row);edge=Math.max(edge,r.end_ms)
 });
 dest.scrollTop=offset
}
function shortTime(ms){return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')}
click('gaps',()=>{showGaps=!showGaps;$('gaps').setAttribute('aria-pressed',String(showGaps));render()});
click('manage',()=>$('projectMenu').showModal());click('closeMenu',()=>$('projectMenu').close());

function renderSlots(){
 const tabs=$('slotTabs');tabs.textContent='';
 edit.characters.forEach((_,i)=>{
   const button=el('button','C'+(i+1));button.setAttribute('aria-pressed',String(i===slotIndex));
   button.onclick=()=>{slotIndex=i;renderSlots()};tabs.append(button)
 });
 $('prompt').value=edit.characters[slotIndex];
 $('prompt').setAttribute('aria-label','C'+(slotIndex+1)+' 프롬프트');
 $('delChar').hidden=edit.characters.length===1;
 tabs.children[slotIndex].scrollIntoView({block:'nearest',inline:'nearest'})
}
$('prompt').oninput=()=>{edit.characters[slotIndex]=$('prompt').value};
click('addChar',()=>{if(edit.characters.length>=32)throw Error('최대 32명입니다.');slotIndex=edit.characters.push('')-1;renderSlots();$('prompt').focus()});
click('delChar',()=>{if(edit.characters.length===1)return;if(edit.characters[slotIndex]&&!confirm('이 캐릭터를 삭제하고 뒤 슬롯을 한 칸씩 당길까요?'))return;
 edit.characters.splice(slotIndex,1);slotIndex=Math.min(slotIndex,edit.characters.length-1);renderSlots()});
function openEdit(r,fresh){edit={...r,characters:Model.slots(r).slice()};slotIndex=0;isNew=fresh;$('editTitle').textContent=fresh?'컷 추가':'컷 '+num(Model.ordered(p.shots).findIndex(s=>s.shot_id===r.shot_id));
 $('timing').hidden=!!r.temporary;$('timing').open=fresh;$('timeSummary').textContent=shortTime(r.start_ms)+' – '+shortTime(r.end_ms);$('start').value=Model.time(r.start_ms);$('end').value=Model.time(r.end_ms);
 for(const k of ['lyric','scene'])$(k).value=r[k];$('split').hidden=fresh||!!r.temporary;$('deleteShot').hidden=fresh;$('lyric').readOnly=!!r.mv;$('lyric').parentElement.querySelector('.textTools').hidden=!!r.mv;
 if(r.mv){$('editTitle').textContent=r.mv.id+' · '+r.mv.note.split(' · ')[0];$('split').hidden=$('deleteShot').hidden=$('timing').hidden=true}
 $('editor').showModal();renderSlots()
}
function draft(){const r={...edit,start_ms:Model.timestamp($('start').value),end_ms:Model.timestamp($('end').value)};
 if(r.start_ms!==edit.start_ms||r.end_ms!==edit.end_ms)r.temporary=false;
 if(r.end_ms<=r.start_ms)throw Error('종료 시각이 시작보다 늦어야 합니다.');
 for(const k of ['lyric','scene'])if(k!=='lyric'||!r.mv)r[k]=$(k).value;delete r.prompt;return r
}
function commit(rows,snapshot=p.gpt_request){const previous=p.gpt_request;p.gpt_request=snapshot;const before=p.shots;p.shots=Model.ordered(rows);try{save()}catch(e){p.shots=before;p.gpt_request=previous;throw e}render()}
function closeEditor(){const changed=$('start').value!==Model.time(edit.start_ms)||$('end').value!==Model.time(edit.end_ms)||['lyric','scene'].some(k=>$(k).value!==edit[k])||JSON.stringify(edit.characters)!==JSON.stringify(Model.slots(p.shots.find(s=>s.shot_id===edit.shot_id)||{}));
 if(!changed||confirm('이 컷의 미적용 내용을 닫을까요?'))$('editor').close()
}
$('editor').oncancel=e=>{e.preventDefault();closeEditor()};
click('closeEdit',closeEditor);
click('apply',()=>{const r=draft();commit(isNew?[...p.shots,r]:p.shots.map(s=>s.shot_id===r.shot_id?r:s));$('editor').close()});
click('split',()=>{const r=draft();askText('분할 시각',Model.time(Math.floor((r.start_ms+r.end_ms)/2)),v=>{
 const rows=p.shots.map(s=>s.shot_id===r.shot_id?r:s);Model.split(rows,r.shot_id,Model.timestamp(v),uuid);commit(rows);$('editor').close()
})});
click('deleteShot',()=>{if(confirm('선택한 컷을 삭제할까요?')){commit(p.shots.filter(r=>r.shot_id!==edit.shot_id));$('editor').close()}});
click('add',()=>{const a=p.shots.reduce((end,r)=>Math.max(end,r.end_ms),0);openEdit(Model.shot(uuid,a,a+3000),true)});
click('create',()=>{$('projectMenu').close();askText('새 프로젝트 이름','',title=>{if(!title.trim())throw Error('이름을 입력하세요.');const old=p;p=empty(title.trim());try{save()}catch(e){p=old;throw e}openProject(p.project_id)})});
click('removeProject',()=>{$('projectMenu').close();if(!confirm('「'+p.title+'」 프로젝트 전체를 삭제할까요?'))return;if(!Board.remove(p.project_id))throw Error('삭제 실패');openProject()});
$('projects').onchange=()=>run(()=>{try{openProject($('projects').value)}catch(e){refreshProjects();throw e}});
$('story').oninput=()=>run(()=>{p.story=$('story').value;save()});
click('loadDirection',()=>Board.pick(p.project_id,4));
function receiveDirection(value){run(()=>{
 const next=Model.direction(JSON.parse(value.replace(/^\uFEFF/,'')),uuid);
 for(const [id] of projects()){
   let older;try{older=JSON.parse(Board.read(id))}catch(_){continue}
   if(older&&older.mvPlan===next.mvPlan){openProject(id);return}
 }
 if(!p.shots.length){next.story=p.story;if(p.plot)next.plot=p.plot}
 if(!Board.save(next.project_id,JSON.stringify(next)))throw Error('연출 저장 실패');
 openProject(next.project_id);show('plan')
})}
click('loadSrt',()=>Board.pick(p.project_id,1));
function currentGuide(){return Board.readGuide()||Model.defaultGuide}
let originalGuide='';
click('editGuide',()=>{
 originalGuide=currentGuide();
 $('guide').value=originalGuide;
 $('guideBox').showModal();
 $('guide').scrollTop=0
});
function closeGuide(){
 if($('guide').value===originalGuide||confirm('수정한 요청문을 저장하지 않고 닫을까요?'))$('guideBox').close()
}
click('closeGuide',closeGuide);
$('guideBox').oncancel=e=>{e.preventDefault();closeGuide()};
click('resetGuide',()=>{
 if($('guide').value!==Model.defaultGuide&&confirm('영어 문장 중심의 기본 요청문으로 되돌릴까요? 저장을 눌러야 적용돼요.')){
   $('guide').value=Model.defaultGuide;$('guide').scrollTop=0
 }
});
click('saveGuide',()=>{
 const text=$('guide').value.trim();
 if(!text)throw Error('요청문을 입력하거나 기본값을 복원하세요.');
 if(!Board.saveGuide(text===Model.defaultGuide?'':text))throw Error('요청문을 저장하지 못했습니다.');
 $('guideBox').close()
});
click('checkUpdate',()=>{$('projectMenu').close();Board.checkUpdate()});
click('gpt',()=>{
 const request=Model.makeRequest(p,uuid,currentGuide()),previous=p.gpt_request;
 p.gpt_request=request.snapshot;
 try{save()}catch(e){p.gpt_request=previous;throw e}
 Board.copy(request.text)
});
function importEdits(text){
 const {changes,rows,snapshot}=Model.planImport(text,p,uuid);
 const conflict=p.shots.some(r=>{const c=changes.get(r.shot_id);return c&&((r.scene&&r.scene!==c.scene)||(Model.slots(r).some(Boolean)&&JSON.stringify(Model.slots(r))!==JSON.stringify(Model.slots(c))))});
 if(conflict&&!confirm('기존 장면 또는 프롬프트를 덮어쓸까요?'))return;
 commit(rows.map(r=>{const c=changes.get(r.shot_id);if(!c)return r;const updated={...r,scene:c.scene,characters:Model.slots(c).slice()};delete updated.prompt;return updated}),snapshot);
 if($('importBox').open){$('importBox').close();$('json').value=''}
 if(tab!=='board')show('board');
 if(p.mvPlan&&changes.size<rows.length)alert(changes.size+'장만 반영했습니다. 나머지 그림은 기존 내용이 유지됩니다.')
}
function receiveFile(id,type,value){run(()=>{if(id!==p.project_id)throw Error('프로젝트가 변경됐습니다. 파일을 다시 선택하세요.');
 if(type===4){receiveDirection(value);return}
 if(type===2){importEdits(value);return}
 const rows=Model.srt(value,uuid);
 if(p.shots.some(r=>r.temporary&&!r.instrumental)){
   const linked=Model.attachSrt(p.shots,rows);
   if(confirm('기존 장면과 프롬프트를 유지하고 컷 번호순으로 SRT 시간과 가사를 연결할까요?')){commit(linked);show('board')}
   return
 }
 if(p.shots.length&&!confirm('기존 컷 '+p.shots.length+'개를 새 SRT로 교체할까요?'))return;
 commit(rows,null);show('board')
})}
click('import',()=>Board.pick(p.project_id,2));
click('pasteJson',()=>{$('projectMenu').close();$('importBox').showModal()});
click('closeImport',()=>$('importBox').close());
click('applyJson',()=>importEdits($('json').value));
click('copy',()=>Board.copy(Model.output(p.shots).map(x=>x.characters.map((t,i)=>'C'+(i+1)+': '+t).join(' | ')).join('\n')));
click('export',()=>Board.exportJson(p.project_id,p.title,JSON.stringify(Model.output(p.shots),null,2)));
click('send',()=>{const rows=Model.output(p.shots);if(!p.mvPlan&&rows.length>200)throw Error('NAI Pocket 세트당 최대 200컷입니다.');Board.send(JSON.stringify(rows))});
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.tab));
run(()=>openProject(Board.active()));

function handleBack(){if($('plotBox').open){$('plotBox').close();return true}if($('phraseBox').open){$('phraseBox').close();return true}if($('guideBox').open){closeGuide();return true}if($('quickEntry').open){$('quickEntry').close();return true}if($('projectMenu').open){$('projectMenu').close();return true}if($('editor').open){closeEditor();return true}if($('importBox').open){$('importBox').close();return true}return false}

(()=>{
 const fields=['actorA','actorB','actorC'].map($);
 const dialog=$('plotBox');
 const values=()=>fields.map(field=>field.value.trim());
 let chosen;
 function preview(){
   const names=Plots.cast(chosen,values(),true);
   const box=$('plotPreview');box.textContent='';
   Plots.beats(chosen,names).forEach((line,i)=>{
     const row=el('div','','beat');
     row.append(el('b',Plots.phases[i]),el('span',line));box.append(row)
   })
 }
 function select(plot){
   chosen=plot;
   for(const btn of $('plotChoices').children)btn.setAttribute('aria-pressed',String(plot.id===btn.dataset.id));
   $('plotName').textContent=plot.title;$('plotTone').textContent=plot.tone;
   $('plotHook').textContent=plot.hook;
   $('roleA').textContent=plot.roles[0];$('roleB').textContent=plot.roles[1];
   $('thirdRole').hidden=plot.roles.length<3;
   fields[1].setAttribute('enterkeyhint',plot.roles.length===3?'next':'done');
   $('plotBody').scrollTop=0;
   preview()
 }
 for(const plot of Plots.all){
   const btn=el('button',plot.theme);btn.dataset.id=plot.id;
   btn.onclick=()=>select(plot);
   $('plotChoices').append(btn)
 }
 fields.forEach((field,i)=>{
   field.oninput=preview;
   field.onkeydown=e=>{
     if(e.key!=='Enter'||e.isComposing)return;
     e.preventDefault();
     if(i+1<chosen.roles.length)fields[i+1].focus();else field.blur()
   }
 });
 click('plots',()=>{
   const last=p.plot;
   fields.forEach((field,i)=>field.value=last&&last.values&&last.values[i]||'');
   select(Plots.all.find(row=>last&&row.id===last.id)||Plots.all[0]);
   const intact=Plots.intact(p.story,last);
   $('plotHint').textContent=intact?'적용한 플롯만 바꿔요. 다른 메모와 컷은 유지돼요.':
     p.story.trim()?'기존 글 뒤에 추가해요. 컷과 프롬프트는 유지돼요.':'이름을 넣고 아래로 내려 결말까지 확인하세요.';
   $('usePlot').textContent=intact?'플롯 교체':p.story.trim()?'기존 글 뒤에 추가':'스토리에 적용';
   dialog.showModal()
 });
 click('closePlot',()=>dialog.close());
 click('swapCast',()=>{
   [fields[0].value,fields[1].value]=[fields[1].value,fields[0].value];
   preview()
 });
 click('usePlot',()=>{
   const next=Plots.make(chosen.id,values());
   const before=p,story=Plots.apply(p.story,p.plot,next);
   if(p.plot&&p.story.trim()&&!Plots.intact(p.story,p.plot)&&!confirm('이전에 적용한 플롯이 수정되었거나 삭제됐어요. 지금 글을 유지하고 새 플롯을 뒤에 추가할까요?'))return;
   p={...p,story,plot:next};
   try{save()}catch(error){p=before;throw error}
   dialog.close();
   $('story').value=p.story;
   $('story').scrollTop=p.story.startsWith(next.block)?0:$('story').scrollHeight
 })
})();
