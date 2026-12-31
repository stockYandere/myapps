package com.stockyandere.mvstoryboard;

import android.app.*;
import android.os.Bundle;
import android.content.*;
import android.net.Uri;
import android.util.AtomicFile;
import android.webkit.*;
import org.json.*;
import java.io.*;
import java.util.UUID;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

public class BoardActivity extends Activity {
    WebView web;
    AppUpdate updates;
    File projects;
    final String action="com.stockyandere.mvstoryboard.IMPORT_PROMPTS";
    String pendingId;
    // Activity state survives recreation, but never carries over to a new launch.
    volatile String currentId="";
    private final BackExit backExit=new BackExit();
    private android.widget.Toast exitHint;
    int request;
    public void onCreate(Bundle state) {
        super.onCreate(state);
        projects = new File(getFilesDir(),"projects");
        projects.mkdirs();
        if(state!=null){
            pendingId=state.getString("id");
            request=state.getInt("request");
            currentId=state.getString("currentId","");
        }
        getWindow().setStatusBarColor(0xff101316);
        getWindow().setNavigationBarColor(0xff101316);
        updates=new AppUpdate(this);
        web=new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setAllowFileAccessFromFileURLs(false);
        web.getSettings().setAllowUniversalAccessFromFileURLs(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,String url){return true;}
            public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r){return true;}
            public void onPageFinished(WebView w,String url){deliverResult();}
        });
        web.addJavascriptInterface(new Bridge(),"Board");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        if(state==null || state.getBoolean("reading"))readIncoming(getIntent());
    }
    private boolean reading;
    private int ticket;
    @Override protected void onNewIntent(Intent input){
        super.onNewIntent(input);
        if(Intent.ACTION_MAIN.equals(input.getAction()))return;
        setIntent(input);
        readIncoming(input);
    }
    private void readIncoming(Intent input){
        if(input==null || (input.getFlags()&Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)!=0)return;
        String action=input.getAction();
        boolean direction="com.stockyandere.mvstoryboard.IMPORT_DIRECTION".equals(action);
        boolean share=Intent.ACTION_SEND.equals(action);
        if(!direction&&!share&&!Intent.ACTION_VIEW.equals(action))return;
        Uri stream=null;
        try {
            if(share){
                Object item=input.getParcelableExtra(Intent.EXTRA_STREAM);
                if(item instanceof Uri)stream=(Uri)item;
                if(stream==null&&input.getClipData()!=null&&input.getClipData().getItemCount()>0)
                    stream=input.getClipData().getItemAt(0).getUri();
            } else stream=input.getData();
        }catch(RuntimeException e){note("공유한 파일을 읽을 수 없어요.");return;}
        final Uri uri=stream;
        if(uri==null||!"content".equals(uri.getScheme())||uri.getAuthority()==null||
            uri.getAuthority().endsWith("com.stockyandere.mvstoryboard.transfer")){
            note("JSON 파일을 열거나 보드에서 가져오세요.");return;
        }
        if(direction&&(!"io.github.stockyandere.mvtool.updates".equals(uri.getAuthority())
            ||uri.getPathSegments().size()!=2||!"direction".equals(uri.getPathSegments().get(0))))return;
        final int serial=++ticket;
        reading=true;
        new Thread(()->{
            try(InputStream in=getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){
                if(in==null)throw new IOException();
                byte[] bytes=new byte[8192];int count;
                while((count=in.read(bytes))!=-1){
                    if(out.size()+count>12*1024*1024)throw new IOException();
                    out.write(bytes,0,count);
                }
                String raw=StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(out.toByteArray())).toString();
                runOnUiThread(()->{
                    if(serial!=ticket||isDestroyed()||isFinishing())return;
                    callback=(direction?"receiveDirection(":"receiveShared(")+JSONObject.quote(raw)+")";
                    deliverResult();
                });
            }catch(Exception e){runOnUiThread(()->{
                if(serial==ticket){reading=false;note("JSON 열기 실패 · UTF-8, 12MB 이하 파일을 앱에서 직접 선택해 주세요.");}
            });}
        },"MVToolDirection").start();
    }
    @Override protected void onResume(){super.onResume();updates.resume();}
    private void cancelExit(){
        backExit.reset();
        if(exitHint!=null){exitHint.cancel();exitHint=null;}
    }
    @Override protected void onPause(){cancelExit();updates.pause();super.onPause();}
    @Override public boolean dispatchTouchEvent(android.view.MotionEvent event){
        if(event.getActionMasked()==android.view.MotionEvent.ACTION_UP)cancelExit();
        return super.dispatchTouchEvent(event);
    }
    @Override public void onBackPressed(){
        final long pressedAt=android.os.SystemClock.elapsedRealtime();
        web.evaluateJavascript("typeof handleBack==='function' && handleBack()", handled->{
            if(isFinishing() || isDestroyed() || !hasWindowFocus())return;
            if("true".equals(handled)){cancelExit();return;}
            if(backExit.press(pressedAt)){
                cancelExit();
                finishAndRemoveTask();
            }else{
                exitHint=android.widget.Toast.makeText(this,"한 번 더 누르면 종료됩니다.",android.widget.Toast.LENGTH_SHORT);
                exitHint.show();
            }
        });
    }
    @Override protected void onSaveInstanceState(Bundle b){
        super.onSaveInstanceState(b);
        b.putString("id",pendingId);
        b.putInt("request",request);
        b.putString("currentId",currentId);
        b.putBoolean("reading",reading);
    }
    AtomicFile project(String id) {
        if(!id.matches("[a-f0-9-]{36}"))throw new IllegalArgumentException();
        return new AtomicFile(new File(projects,id+".json"));
    }
    void atomicWrite(AtomicFile f,byte[] data)throws IOException{
        FileOutputStream out=f.startWrite();
        try{out.write(data);f.finishWrite(out);}catch(IOException e){f.failWrite(out);throw e;}
    }
    void note(String msg){android.widget.Toast.makeText(this,msg,android.widget.Toast.LENGTH_LONG).show();}
    String callback;
    void deliverResult(){
        if(callback!=null){String code=callback; web.evaluateJavascript("typeof receiveFile==='function'",ready->{
            if("true".equals(ready)&&code.equals(callback)){callback=null;reading=false;web.evaluateJavascript(code,null);}
        });}
    }
    public class Bridge{
        @JavascriptInterface public String uuid(){return UUID.randomUUID().toString();}
        @JavascriptInterface public String active(){return currentId;}
        @JavascriptInterface public void select(String id){currentId=id;}
        @JavascriptInterface public String list(){
            JSONArray arr=new JSONArray();
            String[] names=projects.list();
            java.util.Set<String> seen=new java.util.TreeSet<>();
            if(names!=null)for(String name:names)if(name.matches("[a-f0-9-]{36}\\.json(\\.bak)?"))seen.add(name.substring(0,36));
            java.util.List<String> sorted=new java.util.ArrayList<>(seen);
            sorted.sort((a,b)->Long.compare(project(b).getBaseFile().lastModified(),project(a).getBaseFile().lastModified()));
            for(String id:sorted){try{
                JSONObject doc=new JSONObject(read(id));
                JSONArray shots=doc.getJSONArray("shots");
                int total=shots.length(),done=0;
                for(int i=0;i<total;i++){
                    JSONObject row=shots.getJSONObject(i);
                    JSONArray chars=row.optJSONArray("characters");
                    if(chars==null){if(!row.optString("prompt").trim().isEmpty())done++;continue;}
                    for(int j=0;j<chars.length();j++){
                        if(!chars.optString(j).trim().isEmpty()){done++;break;}
                    }
                }
                String status=total>0&&done==total?"완료":done>0?"미완성":doc.optJSONObject("gpt_request")!=null?"GPT 응답 대기":"기획 중";
                arr.put(new JSONArray().put(id).put(doc.getString("title")).put((total>0?done+"/"+total+" · ":"")+status)
                    .put(doc.optString("mvPlan","")).put(doc.optString("family","")).put(doc.optJSONObject("gpt_request")==null?"":doc.getJSONObject("gpt_request").optString("key","")));
            }catch(Exception e){arr.put(new JSONArray().put(id).put("복구 필요 · "+id.substring(0,8)));}}
            return arr.toString();
        }
        @JavascriptInterface public String read(String id){try{return new String(project(id).readFully(),StandardCharsets.UTF_8);}catch(Exception e){return "";}}
        @JavascriptInterface public boolean save(String id,String data){try{atomicWrite(project(id),data.getBytes(StandardCharsets.UTF_8));return true;}catch(Exception e){return false;}}
        @JavascriptInterface public boolean remove(String id){AtomicFile f=project(id);f.delete();return !f.getBaseFile().exists();}
        @JavascriptInterface public String readClipboard(){
            android.content.ClipboardManager clipboard=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
            try{
                ClipData clip=clipboard.getPrimaryClip();
                if(clip==null||clip.getItemCount()==0)return "";
                CharSequence text=clip.getItemAt(0).getText();
                return text==null?"":text.toString();
            }catch(SecurityException e){return "";}
        }
        @JavascriptInterface public String readGuide(){return getPreferences(0).getString("gpt_guide","");}
        @JavascriptInterface public boolean saveGuide(String value){
            return getPreferences(0).edit().putString("gpt_guide",value).commit();
        }
        @JavascriptInterface public void checkUpdate(){runOnUiThread(()->updates.check(true));}
        @JavascriptInterface public String readPhrases(){return getPreferences(0).getString("shared_phrases","[]");}
        @JavascriptInterface public boolean savePhrases(String data){
            return getPreferences(0).edit().putString("shared_phrases",data).commit();
        }
        @JavascriptInterface public void copy(String s){runOnUiThread(()->{((android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("MV Storyboard",s));note("복사했습니다.");});}
        @JavascriptInterface public void pick(String id,int type){if(type!=1&&type!=2&&type!=4)return;runOnUiThread(()->{
            Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            pendingId=id;request=type;try{startActivityForResult(i,type);}catch(ActivityNotFoundException e){note("파일 선택기를 열 수 없습니다.");}
        });}
        @JavascriptInterface public void exportJson(String id,String title,String json){runOnUiThread(()->{
            try{atomicWrite(new AtomicFile(new File(getFilesDir(),"export.tmp")),json.getBytes(StandardCharsets.UTF_8));
                pendingId=id;request=3;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,title+".json"),3);
            }catch(Exception e){note("내보내기를 열 수 없습니다.");}
        });}
        @JavascriptInterface public void send(String json){runOnUiThread(()->{
            try{
                final String receiver = "com.example.novelaiaccount.r";
                android.content.pm.PackageInfo info = getPackageManager().getPackageInfo(receiver, 0);
                if (info.versionCode < 132 && new JSONArray(json).getJSONObject(0).has("plan_id")) {
                    note("연출 연동에는 NAI Pocket(R) 0.11.79 이상이 필요합니다.");
                    return;
                }
                if(json.getBytes(StandardCharsets.UTF_8).length>12*1024*1024){note("전송 용량이 12 MB를 초과했어요.");return;}
                if (info.versionCode < 104) {
                    note("캐릭터 슬롯으로 보내려면 NAI Pocket(R)을 0.11.52 이상으로 업데이트하세요.");
                    return;
                }
                File dir=getCacheDir(); File[] old=dir.listFiles();
                if(old!=null)for(File f:old)if(f.getName().endsWith(".json")&&System.currentTimeMillis()-f.lastModified()>86400000L)f.delete();
                String name=uuid()+".json"; File file=new File(dir,name);
                try(FileOutputStream out=new FileOutputStream(file)){out.write(json.getBytes(StandardCharsets.UTF_8));}
                Uri uri=Uri.parse("content://com.stockyandere.mvstoryboard.transfer/"+name);
                Intent i=new Intent(action).setPackage(receiver).setDataAndType(uri,"application/json").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(i);
            }catch(android.content.pm.PackageManager.NameNotFoundException | ActivityNotFoundException e){note("수신 기능이 있는 NAI Pocket(R)으로 업데이트하세요. 전체 복사와 JSON 내보내기도 사용할 수 있습니다.");}
            catch(Exception e){note("전송 파일을 열 수 없습니다. JSON 내보내기를 이용하세요.");}
        });}
    }
    protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(result!=RESULT_OK||data==null||data.getData()==null||code!=request)return;
        Uri uri=data.getData();
        try{
            if(code==3){
                byte[] bytes=new AtomicFile(new File(getFilesDir(),"export.tmp")).readFully();
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){out.write(bytes);}
                note("JSON 파일을 저장했습니다.");return;
            }
            ByteArrayOutputStream buf=new ByteArrayOutputStream();
            try(InputStream in=getContentResolver().openInputStream(uri)){
                byte[] block=new byte[8192];int n;
                while((n=in.read(block))!=-1){if(buf.size()+n>12*1024*1024)throw new IOException("12MB 이하 파일을 선택하세요.");buf.write(block,0,n);}
            }
            String value=StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(buf.toByteArray())).toString();
            callback="receiveFile("+JSONObject.quote(pendingId)+","+code+","+JSONObject.quote(value)+")";deliverResult();
        }catch(Exception e){note("파일 처리 실패 · UTF-8 형식과 파일 크기를 확인하세요.");}
    }
}
