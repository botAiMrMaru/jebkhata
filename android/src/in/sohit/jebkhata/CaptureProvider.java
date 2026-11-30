package in.sohit.jebkhata;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.UriMatcher;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.FileNotFoundException;

/** Serves a temporary camera capture file to the system camera, nothing else. */
public class CaptureProvider extends ContentProvider {
    public static final String AUTH = "in.sohit.jebkhata.capture";
    public static final Uri PHOTO = Uri.parse("content://" + AUTH + "/photo");

    public static File photoFile(Context ctx) {
        File dir = new File(ctx.getCacheDir(), "capture");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, "bill.jpg");
    }

    @Override public boolean onCreate() { return true; }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (getContext() == null) throw new FileNotFoundException();
        int bits = ParcelFileDescriptor.MODE_READ_ONLY;
        if (mode != null && mode.contains("w")) bits = ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_READ_WRITE | ParcelFileDescriptor.MODE_TRUNCATE;
        return ParcelFileDescriptor.open(photoFile(getContext()), bits);
    }

    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { return null; }
    @Override public String getType(Uri u) { return "image/jpeg"; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
