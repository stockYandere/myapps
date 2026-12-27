package com.stockyandere.mvstoryboard;

import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.*;

public class TransferProvider extends ContentProvider {
    public boolean onCreate() {
        File[] files=getContext().getCacheDir().listFiles();
        if(files!=null) for(File f:files)
            if(isUpdate(f.getName()) && System.currentTimeMillis()-f.lastModified()>86400000L) f.delete();
        return true;
    }
    private static boolean isUpdate(String name){return name!=null && name.matches("update-[0-9a-f-]{36}[.]apk");}
    public String getType(Uri uri) { return isUpdate(uri.getLastPathSegment())?AppUpdate.MIME:"application/json"; }
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        String name = uri.getLastPathSegment();
        if (!"r".equals(mode) || uri.getPathSegments().size()!=1 || name==null ||
            (!isUpdate(name) && !name.matches("[a-f0-9-]{36}\\.json"))) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(new File(getContext().getCacheDir(), name), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    public Cursor query(Uri u,String[] p,String s,String[] a,String o){return null;}
    public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
    public int delete(Uri u,String s,String[] a){throw new UnsupportedOperationException();}
    public int update(Uri u,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
}
