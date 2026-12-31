package org.tagjrc.jwtworship;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Brings a new version of the app itself, inside JWT, so that nobody has to look for a file. What arrived before a cut
 * connection stays, and the next try goes on from there. The file is used only when its SHA-256 is the one on the list of
 * the website. Plain Java, so it is tested off the phone.
 */
class AppGet {
  static final int MOST = 80 << 20, ROUNDS = 8;
  static int rest = 1500;

  static File get(File dir, String[] urls, int size, String sha, Updates.Progress p) throws IOException {
    if (size <= 0 || size > MOST || !sha.matches("[0-9a-f]{64}")) throw new IOException("The update list is damaged.");
    if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("There is no space on this phone.");
    File done = new File(dir, sha.substring(0, 16) + ".apk"), part = new File(dir, sha.substring(0, 16) + ".part"); File[] old = dir.listFiles();
    if (old != null) for (File f : old) if (!f.equals(done) && !f.equals(part)) f.delete();
    if (done.length() == size && sha.equals(sum(done))) return done;
    done.delete(); if (dir.getUsableSpace() < size * 2L + (20 << 20)) throw new IOException("There is not enough room on this phone. Delete some pictures or videos, then try again.");
    IOException last = null; long before = part.length(); int still = 0, wrong = 0;
    /* a round without anything new counts. As long as something arrives it goes on */
    for (int i = 0; still < ROUNDS; i++) {
      try { one(urls[i % urls.length], part, size, p); } catch (IOException e) { last = e; }
      if (part.length() == size) { if (sha.equals(sum(part))) { if (!part.renameTo(done)) throw new IOException("The app could not be saved."); return done; } part.delete(); last = new IOException("The file did not arrive well. Try again later."); /* not again and again, it costs the person data */ if (++wrong > 1) throw last; }
      long now = part.length(); still = now > before ? 0 : still + 1; before = now;
      try { Thread.sleep(rest * (1L + Math.min(4, still))); } catch (InterruptedException e) { throw new IOException("Stopped."); }
    }
    throw last == null ? new IOException("The app did not arrive.") : last;
  }
  private static void one(String url, File part, int size, Updates.Progress p) throws IOException {
    long have = part.length(); if (have > size) { part.delete(); have = 0; }
    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection(); c.setConnectTimeout(12000); c.setReadTimeout(25000); c.setInstanceFollowRedirects(false); c.setUseCaches(false); c.setRequestProperty("Accept-Encoding", "identity"); if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
    try {
      int code = c.getResponseCode(); boolean on = code == 206 && String.valueOf(c.getHeaderField("Content-Range")).startsWith("bytes " + have + "-"); if (code != 200 && !on) throw new IOException("The website answered " + code + ".");
      long at = on ? have : 0; InputStream in = c.getInputStream();
      /* a website that cannot go on in the middle sends all of it again. What is already here is passed over, not written twice */
      try { FileOutputStream o = new FileOutputStream(part, true); try { byte[] b = new byte[32768]; int n; while ((n = in.read(b)) > 0) { long from = Math.max(at, have); at += n; if (at > size) throw new IOException("The file is not the right one."); if (at > from) o.write(b, (int) (n - (at - from)), (int) (at - from)); if (p != null) p.at((int) (Math.max(at, have) * 100 / size)); } o.getFD().sync(); } finally { o.close(); } } finally { in.close(); }
    } finally { c.disconnect(); }
  }
  static String sum(File f) throws IOException {
    try { MessageDigest m = MessageDigest.getInstance("SHA-256"); InputStream in = new FileInputStream(f); try { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) m.update(b, 0, n); } finally { in.close(); } StringBuilder s = new StringBuilder(); for (byte x : m.digest()) s.append(String.format("%02x", x)); return s.toString(); }
    catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
  }
}
