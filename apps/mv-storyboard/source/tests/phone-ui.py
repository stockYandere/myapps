"""Exercise the shipped assets at phone size. The bridge double persists across reloads."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox","--allow-file-access-from-files"])
    page = browser.new_page(viewport={"width": 384, "height": 790})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda d: d.accept() if d.type != 'prompt' else d.accept(d.default_value or '테스트'))
    page.add_init_script("""const store=localStorage;window.Board={
    readGuide:()=>store.guide||'',saveGuide:t=>(store.guide=t,true),checkUpdate:()=>window.checked=true,
    uuid:()=>crypto.randomUUID(),active:()=>store.active||'',select:id=>store.active=id,
    list:()=>JSON.stringify(Object.keys(store).filter(k=>k.startsWith('p:')).map(k=>[k.slice(2),JSON.parse(store[k]).title])),
    read:id=>store['p:'+id],save:(id,data)=>{store['p:'+id]=data;return true},
    remove:id=>{store.removeItem('p:'+id);return true}, copy:t=>window.copied=t,readClipboard:()=>window.copied||'',readPhrases:()=>store.phrases||'[]',savePhrases:t=>(store.phrases=t,true),send:t=>window.sent=t,
    exportJson:(id,title,text)=>window.exported=text,pick:(id,type)=>window.pickArgs=[id,type]}""")
    page.goto((Path(__file__).resolve().parents[1]/"assets/index.html").as_uri())
    assert page.locator("#plan textarea").count()==1
    assert page.locator("#plan .textTools button").all_text_contents()==["문구","붙여넣기"]
    def cold_start():
        # Closing the task drops the Activity-scoped ID but keeps all saved projects.
        page.evaluate("localStorage.removeItem('active')")
        page.reload()
        assert page.locator("#plan").is_visible()
        assert page.locator("#story").input_value()==""
        assert page.locator("#projects option:checked").inner_text()=="새 프로젝트"
        assert page.evaluate("p.shots.length===0 && !p.gpt_request")
        assert page.locator("#removeProject").is_hidden()
        return page.evaluate("Board.active()")

    # Plot previews are in-memory until applied. Swapping names must not rebuild the cuts.
    for width,height in [(320,600),(384,790),(412,870),(360,320)]:
        page.set_viewport_size(dict(width=width,height=height))
        assert page.evaluate("document.querySelector('#plan .title').scrollWidth<=document.querySelector('#plan .title').clientWidth")
        page.locator('#plots').click()
        assert page.locator('#plotChoices button').count()==5
        assert page.evaluate('''['plotChoices','plotBody','usePlot'].every(id=>{
          const n=document.getElementById(id), r=n.getBoundingClientRect();
          return n.scrollWidth<=n.clientWidth+1 && r.height>25 && r.top>=0 && r.bottom<=innerHeight
        })''')
        assert page.evaluate('handleBack()') and not page.locator('#plotBox').is_visible()
    assert page.evaluate("projects().length")==0
    page.set_viewport_size(dict(width=384,height=790))
    page.locator('#story').fill('새벽빛')
    page.locator('#plots').click()
    page.locator('#actorA').fill('하늘')
    page.locator('#actorB').fill('서윤')
    for theme in ['이별','재회','반전','사랑','질투']:
        page.get_by_role('button',name=theme,exact=True).click()
        assert page.locator('#plotPreview .beat').count()==6
        assert page.locator('#actorC').is_visible()==(theme=='질투')
    page.locator('#actorC').fill('봄')
    page.locator('#swapCast').click()
    assert page.locator('#actorA').input_value()=='서윤'
    assert '봄' in page.locator('#plotPreview').inner_text()
    page.locator('#usePlot').click()
    assert page.locator('#story').input_value().startswith('새벽빛\n\n〈커튼')
    page.reload()
    page.locator('#plots').click()
    assert page.locator('#actorC').input_value()=='봄'
    page.get_by_role('button',name='재회',exact=True).click()
    page.locator('#actorA').fill('민지')
    page.locator('#usePlot').click()
    story=page.locator('#story').input_value()
    assert '민지' in story and '서윤' not in story and '커튼' not in story and story.count('새벽빛')==1
    page.evaluate("localStorage.clear()")
    page.reload()
    initial=page.evaluate("Board.active()")
    page.locator("#story").fill("   ")
    assert cold_start()!=initial
    assert page.evaluate("projects().length")==0
    # Load a project written by 1.5.0, including the old separate direction field.
    page.evaluate("Board.save(p.project_id,JSON.stringify({...p,title:'첫 프로젝트',story:'결말',direction:'전주 · 회상'}))")
    page.reload()
    combined="결말\n\n전주 · 회상"
    assert page.locator("#story").input_value()==combined
    for width,height in [(320,600),(384,790),(412,870),(360,320)]:
        page.set_viewport_size(dict(width=width,height=height))
        assert page.evaluate("""['story','editGuide','gpt'].every(id=>{
          let r=document.getElementById(id).getBoundingClientRect();
          return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth && r.height>25})""")
    page.set_viewport_size(dict(width=384,height=790))
    srt = "\n\n".join(f"{i+1}\n00:{i//60:02}:{i%60:02},000 --> 00:{i//60:02}:{i%60:02},900\n가사 {i}" for i in range(64))
    page.evaluate("(s)=>receiveFile(Board.active(),1,s)",srt)
    rows = page.locator("#rows button:not(.gap)"); assert rows.count()==64
    page.locator('[data-tab=plan]').click()
    page.locator('#gpt').click()
    assert '자연스러운 영어 문장' in page.evaluate('copied')
    assert page.evaluate('copied').count('스토리와 연출\n'+combined)==1
    assert page.evaluate('copied').count('전주 · 회상')==1
    assert 'direction' not in page.evaluate('JSON.parse(Board.read(Board.active()))')
    page.locator('#editGuide').click()
    guide=page.locator('#guide')
    default=guide.input_value()
    assert default in page.evaluate('copied')
    for width,height in [(320,600),(384,790),(412,870),(360,320)]:
        page.set_viewport_size(dict(width=width,height=height))
        assert page.evaluate("""['guide','saveGuide','resetGuide','closeGuide'].every(id=>{
          let r=document.getElementById(id).getBoundingClientRect();
          return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth && r.height>25})""")
    page.set_viewport_size(dict(width=384,height=790))
    guide.fill('  ');page.locator('#saveGuide').click()
    assert guide.is_visible()
    guide.fill('공통 지시문 1줄\n공통 지시문 2줄')
    page.locator('#saveGuide').click()
    page.reload();page.locator('[data-tab=plan]').click();page.locator('#gpt').click()
    copied=page.evaluate('copied')
    assert copied.startswith('공통 지시문 1줄\n공통 지시문 2줄') and '가사 63' in copied and '전주 · 회상' in copied and 'Mina' not in copied
    page.locator('[data-tab=board]').click()
    page.locator("#import").click()
    data=page.evaluate("p.shots.map((s,i)=>({shot_id:s.shot_id,scene:'장면 '+i,characters:['shot '+i,'person B']})).reverse()")
    assert page.evaluate("pickArgs[0]===Board.active() && pickArgs[1]===2")
    assert not page.locator("#importBox").is_visible()
    page.evaluate("(text)=>receiveFile(...pickArgs,text)",json.dumps(data,ensure_ascii=False))
    rows.first.click();page.locator("#scene").fill("수정");page.locator("#addChar").click();page.locator("#prompt").fill("person C");page.locator("#slotTabs button").first.click();assert page.locator("#prompt").input_value()=="shot 0";page.locator("#apply").click()
    rows.first.click();page.locator("#split").click();page.locator("#acceptEntry").click();assert rows.count()==65
    rows.nth(1).click();page.locator("#deleteShot").click();assert rows.count()==64
    assert page.locator("#rows .gap").count()==0;page.locator("#gaps").click();page.locator("#rows .gap").first.click();page.locator("#prompt").fill("gap");page.locator("#apply").click()
    page.locator("#add").click();page.locator("#prompt").fill("ending");page.locator("#apply").click()
    page.locator('[data-tab=out]').click();page.locator("#send").click();page.locator("#copy").click();page.locator("#export").click()
    assert page.evaluate("JSON.stringify(JSON.parse(exported))===sent && JSON.parse(sent)[0].characters.join('|')==='shot 0|person B|person C' && JSON.parse(sent).length===66 && copied.split('\\n').length===66")
    assert page.evaluate("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth")
    page.reload();assert page.locator("#board").is_visible();assert page.locator("#story").input_value()==combined
    page.locator('[data-tab=board]').click();assert rows.count()==66 and '수정' in rows.first.inner_text()
    # Copy the live slot, including unsaved edits, and paste at a selected range in C2.
    rows.first.click()
    original="앞줄\n두 번째 줄"
    page.locator("#prompt").fill(original)
    slot=page.locator(".slotEditor")
    slot.get_by_role("button",name="전체 복사",exact=True).click()
    page.locator("#slotTabs button").nth(1).click()
    page.locator("#prompt").fill("앞삭제뒤")
    page.locator("#prompt").evaluate("(f)=>{f.focus();f.setSelectionRange(1,3)}")
    slot.get_by_role("button",name="붙여넣기",exact=True).click()
    assert page.locator("#prompt").input_value()=="앞"+original+"뒤"
    slot.get_by_role("button",name="문구",exact=True).click()
    page.locator("#phraseText").fill(original);page.locator("#savePhrase").click()
    page.locator("#closePhrases").click();page.locator("#apply").click()
    page.locator("#manage").click();page.locator("#create").click()
    page.locator("#entryText").fill("두 번째 프로젝트");page.locator("#acceptEntry").click()
    page.reload()
    assert page.locator("#story").input_value()==""
    page.evaluate("Board.save(p.project_id,JSON.stringify({...p,direction:'연출만'}))")
    page.reload()
    assert page.locator("#story").input_value()=="연출만"
    page.locator("#story").fill("")
    page.reload()
    assert page.locator("#story").input_value()==""
    page.locator("#story").fill("가끝")
    page.locator("#story").evaluate("(f)=>{f.focus();f.setSelectionRange(1,1)}")
    page.locator(".inputGroup").filter(has=page.locator("#story")).get_by_role("button",name="문구",exact=True).click()
    page.locator(".pickPhrase").click()
    assert page.locator("#story").input_value()=="가"+original+"끝"
    page.reload();assert page.locator("#story").input_value()=="가"+original+"끝"
    page.locator('#editGuide').click()
    assert guide.input_value().startswith('공통 지시문')
    guide.fill('취소할 내용')
    assert page.evaluate('handleBack()')
    page.locator('#editGuide').click()
    assert guide.input_value().startswith('공통 지시문')
    page.locator('#closeGuide').click()
    page.evaluate("(s)=>receiveFile(Board.active(),1,s)",'1\n00:00:00,000 --> 00:00:04,000\n새 프로젝트 가사')
    page.locator('[data-tab=plan]').click();page.locator('#gpt').click()
    copied=page.evaluate('copied')
    assert '공통 지시문' in copied and '새 프로젝트 가사' in copied and '가사 63' not in copied
    page.locator('#editGuide').click();page.locator('#resetGuide').click()
    assert guide.input_value()==default
    page.locator('#saveGuide').click();page.locator('#gpt').click()
    assert page.evaluate('copied').startswith(default)
    page.locator('#manage').click();page.locator('#checkUpdate').click()
    assert page.evaluate('checked')
    prior=page.evaluate("Board.active()")
    count=page.evaluate("projects().length")
    assert count==2
    starter=cold_start()
    assert starter!=prior and page.evaluate("projects().length")==count
    page.locator("#projects").select_option(prior)
    assert page.locator("#story").input_value()=="가"+original+"끝"
    assert rows.count()==1
    assert page.evaluate("projects().length")==count

    # Recreation while selecting an SRT must keep the in-flight project ID.
    starter=cold_start()
    page.reload()
    assert page.evaluate("Board.active()")==starter
    page.evaluate(r"(id)=>receiveFile(id,1,'1\n00:00:00,000 --> 00:00:02,000\n한 줄')",starter)
    assert page.locator("#board").is_visible() and rows.count()==1
    assert page.evaluate("projects().length")==count+1
    assert page.evaluate("JSON.parse(Board.read(Board.active())).shots[0].lyric")=="한 줄"
    title=page.locator("#projects option:checked").inner_text()
    assert title and title!="새 프로젝트"

    written=cold_start()
    page.locator("#story").fill("새로운 이야기")
    assert page.evaluate("projects().length")==count+2
    assert page.locator("#projects option:checked").inner_text()!=title
    page.reload()
    assert page.locator("#story").input_value()=="새로운 이야기"
    cold_start()
    page.locator("#projects").select_option(written)
    assert page.locator("#story").input_value()=="새로운 이야기"
    cold_start()
    page.evaluate("receiveFile(Board.active(),2,JSON.stringify({cuts:[{cut:'001',scene:'첫 장면',characters:['X']}]}))")
    assert page.evaluate("projects().length")==count+3
    assert page.evaluate("p.shots[0].scene")=="첫 장면"
    cold_start()
    page.locator('[data-tab=board]').click()
    page.locator('#add').click()
    page.locator('#lyric').fill("직접 쓴 가사")
    page.locator('#apply').click()
    assert page.evaluate("projects().length")==count+4
    assert page.evaluate("p.shots[0].lyric")=="직접 쓴 가사"
    cold_start()
    page.locator('[data-tab=board]').click()
    page.locator('#import').click()
    pending=page.evaluate("pickArgs")
    assert pending==[page.evaluate('Board.active()'),2] and not page.locator('dialog[open]').count()
    assert not rows.count()
    page.reload()
    inserts=json.dumps({"cuts":[{"cut":str(i).zfill(3),"scene":str(i),"characters":[f"A{i}","B"]} for i in range(51,39,-1)]})
    page.evaluate("(args)=>receiveFile(...args)",pending+[inserts])
    assert page.locator("#board").is_visible() and rows.count()==12
    assert page.evaluate("p.shots[0].characters[0]")=="A40"
    page.locator('#manage').click()
    page.locator('#pasteJson').click()
    page.locator('#json').fill(inserts)
    page.locator('#applyJson').click()
    assert rows.count()==12 and not page.locator('dialog[open]').count()
    page.locator('[data-tab=out]').click()
    page.locator('#send').click()
    assert page.evaluate('JSON.parse(sent)')==[{"order":i+1,"characters":[f"A{i+40}","B"]} for i in range(12)]
    # Cold launch after an external reply. Also exercise the six-field Android index.
    cold_start()
    page.evaluate("""() => {
      const legacyList=Board.list;
      Board.list=()=>JSON.stringify(JSON.parse(legacyList()).map(([id,title])=>{
        const x=JSON.parse(Board.read(id));
        return [id,title,Model.progress(x).summary,x.mvPlan||'',x.family||'',x.gpt_request?.key||'']
      }))
    }""")
    plan={'format':'mvtool.direction.v1','title':'봄','plan_id':'1700000000000-'+'1'*24,'groups':[]}
    for i in range(47):
        code='I1' if i==0 else 'I2' if i==46 else str(i).zfill(3)
        plan['groups'].append(dict(lyric='' if i in (0,46) else '가사',label=code,start_ms=i*4000,end_ms=i*4000+4000,layout='cut',frames=[dict(id=code+'-A',at_ms=i*4000)]))
    page.evaluate('(v)=>receiveDirection(v)',json.dumps(plan))
    page.locator('#story').fill('우리의 봄')
    page.locator('#gpt').click()
    key=page.evaluate('p.gpt_request.key')
    original=page.evaluate('p.project_id')
    assert 'GPT 응답 대기' in page.locator('#projects option:checked').inner_text()
    page.evaluate('openProject()')
    response=dict(request=key,cuts=[dict(frame_id=g['frames'][0]['id'],scene='봄',characters=['Look up.']) for g in reversed(plan['groups'])])
    page.evaluate('v=>receiveShared(v)',json.dumps(response))
    assert page.evaluate('p.project_id')==original
    page.locator('#direct').click()
    assert page.evaluate('JSON.parse(sent).every(s=>s.plan_id===p.mvPlan&&s.frame_id) && JSON.parse(sent).length===47')
    plan['previous_plan']=plan['plan_id']
    plan['plan_id']='1700000001000-'+'2'*24
    plan['groups'][0]['frames'] += [dict(id='I1-'+k,at_ms=n*1000) for n,k in enumerate('BCD',1)]
    page.evaluate('v=>receiveDirection(v)',json.dumps(plan))
    assert page.evaluate('p.shots.length===50 && Model.progress(p).done===47 && p.story==="우리의 봄"')
    assert page.evaluate('id=>JSON.parse(Board.read(id)).shots.length',original)==47
    page.locator('#missing').click()
    assert page.evaluate('p.gpt_request.ids.length===3 && !copied.includes("001-A")')
    partial=dict(request=page.evaluate('p.gpt_request.key'),cuts=[dict(frame_id='I1-'+k,scene='꽃',characters=['A petal.']) for k in 'BCD'])
    page.evaluate('v=>receiveFile(p.project_id,2,v)',json.dumps(partial))
    assert page.evaluate('Model.progress(p).done===50')
    page.locator('#direct').click()
    assert page.evaluate('JSON.parse(sent)[4].frame_id==="001-A" && JSON.parse(sent).length===50')
    for w,h in [(320,580),(384,790),(412,870)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate("['board','nextActions','direct'].every(id=>{const e=document.getElementById(id);return e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().bottom<=innerHeight})")
    plan['previous_plan']=plan['plan_id']
    plan['plan_id']='1700000002000-'+'3'*24
    plan['groups'][0]['frames'][-1]['at_ms']+=100
    page.evaluate('v=>receiveDirection(v)',json.dumps(plan))
    assert page.locator('#matchBox').is_visible()
    page.locator('#matches select').select_option('0')
    page.locator('#acceptMatch').click()
    assert page.evaluate('Model.progress(p).done===50 && p.shots[3].start_ms===3100')
    assert not errors, errors
    browser.close()
print("Phone UI: import, edit, split, remove, gap/end, output equivalence and restart passed.")
