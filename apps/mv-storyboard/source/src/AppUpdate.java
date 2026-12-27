package com.stockyandere.mvstoryboard;

import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Locale;

final class AppUpdate {
    static final String ROOT = "https://raw.githubusercontent.com/stockYandere/myapps/main/apps/mv-storyboard/";
    static final String MIME = "application/vnd.android.package-archive";
    private final BoardActivity activity;
    private boolean active, busy, prompted, manual, awaitingPermission;
    private long checked;
    private Runnable deferred;
    private File pending;

    AppUpdate(BoardActivity host) { activity=host; }
    void pause() { active=false; }
    void resume() {
        active=true;
        if (deferred!=null) {
            Runnable task=deferred; deferred=null; task.run(); return;
        }
        if (awaitingPermission) {
            awaitingPermission=false;
            if(activity.getPackageManager().canRequestPackageInstalls()) install();
            else { discard(); activity.note("설치 허용 후 ‘앱 업데이트 확인’을 다시 눌러 주세요."); }
            return;
        }
        if(!prompted && (checked==0 || System.currentTimeMillis()-checked>3600000)) check(false);
    }
    private void deliver(Runnable task) {
        activity.runOnUiThread(()->{
            if(activity.isFinishing() || activity.isDestroyed()){discard();return;}
            if(active)task.run(); else deferred=task;
        });
    }
    private static byte[] fetch(String url,int limit) throws IOException {
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setConnectTimeout(8000); c.setReadTimeout(15000);
        c.setInstanceFollowRedirects(false); c.setUseCaches(false);
        try {
            if(c.getResponseCode()!=200 || c.getContentLengthLong()>limit)throw new IOException();
            try(InputStream in=c.getInputStream(); ByteArrayOutputStream data=new ByteArrayOutputStream()){
                byte[] b=new byte[8192]; int n;
                while((n=in.read(b))!=-1){
                    if(data.size()+n>limit)throw new IOException();
                    data.write(b,0,n);
                }
                return data.toByteArray();
            }
        } finally { c.disconnect(); }
    }
    private PackageInfo installed() throws Exception {
        return activity.getPackageManager().getPackageInfo(activity.getPackageName(),PackageManager.GET_SIGNATURES);
    }
    void check(boolean byUser) {
        if(busy){
            if(byUser){manual=true;activity.note("업데이트 확인 중입니다.");}
            return;
        }
        busy=true; manual=byUser; checked=System.currentTimeMillis();
        if(byUser)activity.note("새 버전을 확인하고 있어요.");
        new Thread(()->{
            try {
                JSONObject data=new JSONObject(new String(fetch(ROOT+"latest.json",32768),"UTF-8"));
                String version=data.getString("versionName");
                String url=data.getString("apkUrl");
                String hash=data.getString("sha256");
                int code=data.getInt("versionCode"), size=data.getInt("size");
                PackageInfo current=installed();
                if(!current.packageName.equals(data.getString("packageName")) ||
                   !version.matches("[0-9]+[.][0-9]+[.][0-9]+") ||
                   !url.equals(ROOT+"MV-Storyboard-"+version+".apk") ||
                   !hash.matches("[0-9a-f]{64}") || size<=0 || size>16777216) throw new IOException();
                deliver(()->{
                    busy=false;
                    if(code<=current.versionCode){
                        if(manual)activity.note("최신 버전입니다 · "+current.versionName);
                        return;
                    }
                    prompted=true;
                    new AlertDialog.Builder(activity).setTitle("MV Storyboard "+version)
                      .setMessage(data.optString("notes","새 버전을 설치할 수 있어요."))
                      .setNegativeButton("나중에",null)
                      .setPositiveButton("업데이트",(d,i)->download(url,code,version,size,hash))
                      .show();
                });
            } catch(Exception e) {
                deliver(()->{busy=false;if(manual)activity.note("버전 확인 실패 · 네트워크를 확인하고 다시 시도해 주세요.");});
            }
        },"version-check").start();
    }
    private void download(String url,int code,String version,int size,String hash) {
        busy=true; activity.note("업데이트를 내려받고 있어요.");
        new Thread(()->{
            try {
                byte[] apk=fetch(url,size);
                StringBuilder actual=new StringBuilder();
                for(byte b:MessageDigest.getInstance("SHA-256").digest(apk))
                    actual.append(String.format(Locale.ROOT,"%02x",b&255));
                if(apk.length!=size || !hash.contentEquals(actual)) throw new IOException();
                File file=new File(activity.getCacheDir(),"update-"+java.util.UUID.randomUUID()+".apk");
                if(!file.createNewFile()) throw new IOException();
                pending=file;
                try(FileOutputStream stream=new FileOutputStream(file)){stream.write(apk);}
                PackageInfo current=installed();
                PackageInfo next=activity.getPackageManager().getPackageArchiveInfo(file.getPath(),PackageManager.GET_SIGNATURES);
                if(next==null || !current.packageName.equals(next.packageName) ||
                   current.versionCode>=code || code!=next.versionCode || !version.equals(next.versionName) ||
                   current.signatures==null || current.signatures.length==0 ||
                   !Arrays.equals(current.signatures,next.signatures))throw new IOException();
                deliver(()->{busy=false;install();});
            } catch(Exception e) {
                discard();
                deliver(()->{busy=false;activity.note("다운로드 또는 설치 파일 확인에 실패했어요. 잠시 후 다시 시도해 주세요.");});
            }
        },"apk-download").start();
    }
    private void discard(){ if(pending!=null){pending.delete();pending=null;} }
    private void install() {
        try {
            if(!activity.getPackageManager().canRequestPackageInstalls()){
                awaitingPermission=true;
                activity.note("MV Storyboard의 앱 설치를 허용한 뒤 돌아와 주세요.");
                activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:"+activity.getPackageName())));
                return;
            }
            Uri uri=new Uri.Builder().scheme("content").authority(activity.getPackageName()+".transfer")
                .appendPath(pending.getName()).build();
            activity.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            pending=null;
        } catch(RuntimeException e) {
            awaitingPermission=false;discard();activity.note("설치 화면을 열 수 없어요. 설치 권한을 확인해 주세요.");
        }
    }
}
