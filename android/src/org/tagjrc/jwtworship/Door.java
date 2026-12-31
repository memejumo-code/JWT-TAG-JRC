package org.tagjrc.jwtworship;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Hands the downloaded new version of JWT to the installer of the phone, and nothing else. Only the installer that JWT opens may read it. */
public class Door extends ContentProvider {
  static final String AT = "org.tagjrc.jwtworship.door", TYPE = "application/vnd.android.package-archive";
  static File room(android.content.Context c) { return new File(c.getFilesDir(), "newapp"); }
  static Uri to(File f) { return new Uri.Builder().scheme("content").authority(AT).appendPath(f.getName()).build(); }
  private File file(Uri u) throws FileNotFoundException { String n = u.getLastPathSegment(); if (n == null || !n.matches("[0-9a-f]{16}\\.apk") || u.getPathSegments().size() != 1) throw new FileNotFoundException(); File f = new File(room(getContext()), n); if (!f.isFile()) throw new FileNotFoundException(); return f; }
  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri u) { return TYPE; }
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { if (!"r".equals(mode)) throw new FileNotFoundException(); return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY); }
  @Override public Cursor query(Uri u, String[] want, String s, String[] a, String o) {
    File f; try { f = file(u); } catch (FileNotFoundException e) { return null; } String[] k = want != null ? want : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}; Object[] v = new Object[k.length];
    for (int i = 0; i < k.length; i++) v[i] = OpenableColumns.DISPLAY_NAME.equals(k[i]) ? "JWT-Hub.apk" : OpenableColumns.SIZE.equals(k[i]) ? (Object) f.length() : null; MatrixCursor c = new MatrixCursor(k, 1); c.addRow(v); return c;
  }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int delete(Uri u, String s, String[] a) { return 0; }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
