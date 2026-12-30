'use strict';
// Keep the song's cuts independent of the story. Each beat can span any number of frames.
const Plots=(()=>{
 const phases=['전주','1절','첫 후렴','2절·브리지','마지막 후렴','후주'];
 const all=[
  {
   id:'portrait',hook:'몰래 그려 온 사람의 수첩에서 내 얼굴을 발견한다.',theme:'사랑',title:'서로의 옆얼굴',tone:'설렘 · 짝사랑',
   roles:['먼저 그린 사람','맞은편 사람'],
   beats:[
    '아침 전차. 서로 마주 보는 두 자리 사이로 햇빛이 길게 들어온다.',
    '{A} — 맞은편에서 잠든 {B}의 옆얼굴을 수첩에 그린다. 눈이 마주칠 때마다 창밖 풍경을 그리는 척한다.',
    '{B} — 몸을 앞으로 기울인다. {A}의 손이 황급히 수첩을 덮는다. 둘 다 창밖을 보며 몰래 웃는다.',
    '며칠째 맞은편이 비어 있다. {A} — 같은 구도에 빈 의자만 그리다 마지막 장을 접는다.',
    '급히 올라탄 {B}의 수첩이 펼쳐진다. 그 안에는 매일 창밖을 보는 {A}의 옆얼굴이 가득하다. 이번에는 두 사람 모두 수첩을 펴서 보여 준다.',
    '처음과 같은 전차. 맞은편은 여전히 비었지만, 카메라가 옆으로 빠지면 두 사람이 나란히 한 풍경을 그리고 있다.'
   ]
  },
  {
   id:'curtain',hook:'연인이 다른 사람과 입을 맞춘 것 같다. 무대 반대편에선 무엇이 보일까?',theme:'질투',title:'커튼 틈의 두 사람',tone:'의심 · 오해',
   roles:['질투하는 사람','연인','춤 상대'],
   beats:[
    '공연장 뒤편. {A}의 손바닥에 {B}의 손가락이 작은 원을 그린다. 둘만 아는 춤 신청이다.',
    '{A} — 꽃다발을 들고 돌아오다 커튼 틈으로 {B}와 {C}의 맞잡은 손을 본다. 무대 바닥에는 작은 흰 표시가 있다.',
    '틈이 좁아질수록 두 얼굴이 입 맞출 듯 겹친다. {A} — 꽃줄기를 꺾을 만큼 움켜쥔 채 뒤돌아선다.',
    '복도 끝까지 갔다가 멈춘 {A}. 문틈의 그림자가 아까와 똑같은 동작을 두 번 더 반복한다.',
    '반대편에서 같은 순간을 넓게 보여 준다. 두 얼굴 사이는 멀고, {C}는 바닥 표시를 짚으며 동선을 맞추고 있다. 눈이 마주친 {B}가 무대 아래로 뛰어내린다.',
    '{A} — 구겨진 꽃을 내민 뒤 이번에는 먼저 {B}의 손바닥에 원을 그린다. 빈 객석 앞에서 둘이 서툴게 춤춘다.'
   ]
  },
  {
   id:'door',hook:'열쇠를 돌릴 때마다 헤어지기 전 저녁으로 돌아간다.',theme:'이별',title:'다시, 현관 앞',tone:'미련 · 해방',
   roles:['떠나야 하는 사람','헤어진 연인'],
   beats:[
    '{A} — 현관 앞에서 열쇠를 쥔다. 손등에 빗방울 하나가 떨어진다.',
    '열쇠로 문을 열자 따뜻한 저녁 식탁과 마주 앉은 {B}의 환한 얼굴. 손을 뻗는 순간 다시 비 오는 현관 앞이다.',
    '{A} — 같은 문을 몇 번이나 연다. 매번 포옹 직전에 손등으로 똑같은 빗방울이 떨어진다.',
    '이번에는 기억의 끝까지 바라본다. 웃음 뒤에 이어졌던 긴 침묵, 따로 놓인 짐, {B}가 남기고 간 두 번째 열쇠가 보인다.',
    '같은 손과 열쇠를 다시 잡는다. {A} — 문을 여는 대신 우편함에 열쇠를 떨어뜨린다. 처음으로 빗방울이 손등을 타고 끝까지 흐른다.',
    '빗속을 멀어지는 뒷모습. 카메라는 현관에 남는다. 이제 아무도 첫 자리로 돌아오지 않는다.'
   ]
  },
  {
   id:'tide',hook:'일 년에 단 한 번 열리는 길. 올해는 한 사람이 이삿짐을 들고 온다.',theme:'재회',title:'바다가 길을 내는 밤',tone:'기다림 · 판타지',
   roles:['섬에 남은 사람','건너편 사람'],
   beats:[
    '해마다 한 번, 달이 붉어지면 두 섬 사이에 돌길이 드러난다. 양쪽 해안에서 작은 등불이 하나씩 켜진다.',
    '지난해의 밤. {A}와 {B} — 돌길 한가운데에서 겨우 손을 잡는다. 물이 차오르자 두 사람은 각자의 섬으로 달려간다.',
    '{A} — 파도에 끊긴 길 너머로 등불을 높이 든다. 반대편에서도 불빛 하나가 같은 높이로 떠오른다.',
    '같은 창가에 계절이 바뀐다. 다시 붉어진 달. 이번에는 {A}가 작은 가방을 메고 등불을 든다.',
    '지난해와 같은 자리에서 물이 발목까지 찬다. 돌아서려는 {B}의 손을 붙든 {A} — 두 등불을 한 손에 모아 들고 함께 한쪽 해안으로 달린다.',
    '다시 바다가 된 돌길. 한쪽 섬은 어둡고 반대편 창 하나에 두 등불이 나란히 걸린다.'
   ]
  },
  {
   id:'memory',hook:'한 계단 오를 때마다 사랑했던 기억을 하나씩 내줘야 한다.',theme:'반전',title:'널 데려온 값',tone:'구원 · 기억의 대가',
   roles:['구하러 간 사람','돌아오는 사람'],
   beats:[
    '{B} — {A}의 눈앞에 두 손으로 작은 사각형을 만든다. {A}가 그 안으로 얼굴을 내밀고 웃는다. 같은 구도에서 {B}가 사라진다.',
    '{A} — 물속 계단 끝에서 잠든 {B}를 발견한다. 손목에는 둘의 추억이 비치는 유리 구슬들이 빛난다.',
    '구슬 하나를 계단에 내려놓자 그 속의 풍경이 하얗게 지워지고 발밑에 빛이 켜진다. {B}가 눈을 뜨고 둘은 한 층 올라간다.',
    '한 층씩 오를 때마다 {B}의 얼굴에는 생기가 돌고 {A}의 미소는 희미해진다. 출구 앞 마지막 구슬에 첫 장면의 손동작이 남았다.',
    '{A} — 마지막 구슬까지 내준다. 햇빛 아래로 나온 {B}가 기뻐하며 손으로 사각형을 만든다. {A}는 낯선 사람을 보듯 한 발 물러선다.',
    '{B} — 울음을 삼키고 손을 내린다. 잠시 뒤 {A}가 조심스럽게 사각형의 반쪽을 만든다. 이번엔 둘이 한 손씩 보태 처음부터 다시 시작한다.'
   ]
  }
 ];
 function cast(plot,values,preview=false){
   const names=plot.roles.map((role,i)=>String(values[i]||'').trim());
   if(!preview&&(!names[0]||!names[1]))throw Error('두 주인공의 이름을 입력하세요.');
   if(!preview&&new Set(names.filter(Boolean)).size!==names.filter(Boolean).length)throw Error('서로 다른 인물 이름을 입력하세요.');
   return names.map((name,i)=>name||plot.roles[i])
 }
 function beats(plot,names){
   const particles={'이':'이가','가':'이가','과':'과와','와':'과와','은':'은는','는':'은는','을':'을를','를':'을를'};
   return plot.beats.map(line=>line.replace(/\{([ABC])\}([이가과와은는을를])?/g,(_,letter,ending)=>{
     const name=names['ABC'.indexOf(letter)];
     if(!ending)return name;
     const last=name.replace(/\s*\([^()]*\)\s*$/,'').trim().slice(-1);
     if(!/[가-힣]/.test(last))return name+ending;
     return name+particles[ending][(last.charCodeAt(0)-0xac00)%28?0:1]
   }))
 }
 function make(id,values){
   const plot=all.find(row=>row.id===id);
   const names=cast(plot,values);
   const block=['〈'+plot.title+'〉',plot.roles.map((role,i)=>role+' · '+names[i]).join('  /  '),
     ...beats(plot,names).map((line,i)=>phases[i]+' · '+line),
     '곡의 실제 가사와 컷 수에 맞춰 위 사건을 순서대로 배치해 줘. 없는 구간은 앞뒤에 합쳐 줘. 반복 가사에는 앞 장면과 달라진 행동이나 시선을 보여 줘. 각 가사의 감정을 시선과 표정에 담고, 인물의 성격과 세계관은 의상과 배경에 살려 줘. 배역, 핵심 소품, 사건 순서와 결말을 유지해 줘. 반전은 정해진 순간까지 숨겨 줘.'].join('\n');
   return {id,values:values.slice(0,plot.roles.length).map(x=>x.trim()),block}
 }
 function intact(story,old){
   return !!(old&&old.block&&story.includes(old.block)&&story.indexOf(old.block)===story.lastIndexOf(old.block))
 }
 function apply(story,old,next){
   if(intact(story,old))return story.replace(old.block,()=>next.block);
   return story.trim()?story+'\n\n'+next.block:next.block
 }
 return {all,phases,cast,beats,make,intact,apply}
})();
if(typeof module!=='undefined')module.exports=Plots;
