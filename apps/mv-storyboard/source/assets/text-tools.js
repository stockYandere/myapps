'use strict';
let insertTarget, insertStart, insertEnd, entryAction;

function askText(title,value,accept){
 entryAction=accept;$('entryTitle').textContent=title;$('entryText').value=value;
 $('quickEntry').showModal();$('entryText').select()
}
click('cancelEntry',()=>$('quickEntry').close());
click('acceptEntry',()=>{entryAction($('entryText').value);$('quickEntry').close()});
$('entryText').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('acceptEntry').click()}};

function insertText(field,start,end,text){
 if(!text)return;
 if(field.maxLength>=0 && field.value.length-end+start+text.length>field.maxLength)
   throw Error('입력 한도를 초과해 붙여넣을 수 없습니다.');
 field.focus();
 field.setRangeText(text,start,end,'end');
 field.dispatchEvent(new Event('input',{bubbles:true}))
}
function paste(field){
 const text=Board.readClipboard();
 if(!text)throw Error('클립보드에 붙여넣을 텍스트가 없습니다.');
 insertText(field,field.selectionStart,field.selectionEnd,text)
}
function phrases(){return JSON.parse(Board.readPhrases())}
function storePhrases(list){if(!Board.savePhrases(JSON.stringify(list)))throw Error('문구를 저장할 수 없습니다.')}
function renderPhrases(){
 const list=phrases(),box=$('phraseRows');box.textContent='';
 if(!list.length)box.append(el('p','등록한 문구가 없습니다.','empty'));
 list.forEach((text,i)=>{
   const row=el('div','','phraseRow'),pick=el('button',text,'pickPhrase'),remove=el('button','삭제');
   pick.onclick=()=>run(()=>{
     if(insertTarget.maxLength>=0 && insertTarget.value.length-insertEnd+insertStart+text.length>insertTarget.maxLength)throw Error('입력 한도를 초과합니다.');
     $('phraseBox').close();insertText(insertTarget,insertStart,insertEnd,text)
   });
   remove.onclick=()=>run(()=>{if(confirm('이 문구를 삭제할까요?')){storePhrases(list.filter((_,j)=>i!==j));renderPhrases()}});
   row.append(pick,remove);box.append(row)
 })
}
function openPhrases(field){
 insertTarget=field;insertStart=field.selectionStart;insertEnd=field.selectionEnd;
 $('phraseText').value=field.value.slice(insertStart,insertEnd)||field.value;
 $('phraseNew').open=phrases().length===0;renderPhrases();$('phraseBox').showModal()
}
click('closePhrases',()=>$('phraseBox').close());
click('pastePhraseText',()=>paste($('phraseText')));
click('savePhrase',()=>{
 const text=$('phraseText').value,list=phrases();
 if(!text.trim())throw Error('등록할 문구를 입력하세요.');
 if(list.includes(text))throw Error('이미 등록된 문구입니다.');
 storePhrases([text,...list]);$('phraseNew').open=false;renderPhrases()
});
function tool(label,action){
 const button=el('button',label);button.type='button';
 button.onpointerdown=e=>e.preventDefault();
 button.onclick=()=>run(action);return button
}
for(const id of ['story','direction','guide','lyric','scene','prompt','start','end','json','entryText']){
 const field=$(id),bar=el('div','','textTools');
 if(id==='prompt')bar.append(tool('전체 복사',()=>Board.copy(field.value)));
 bar.append(tool('문구',()=>openPhrases(field)),tool('붙여넣기',()=>paste(field)));
 if(field.parentElement.tagName==='LABEL'){
   const label=field.parentElement,heading=el('div','','fieldHead'),caption=el('label',label.firstChild.textContent);
   caption.htmlFor=id;heading.append(caption,bar);
   const group=el('div','','inputGroup '+label.className);label.replaceWith(group);group.append(heading,field)
 }else{field.before(bar)}
}
