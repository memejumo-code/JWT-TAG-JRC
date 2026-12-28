package org.tagjrc.jwtworship;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Updates the pages inside the app without installing a new APK. The website publishes app-update.txt,
 * a list of its files with their SHA-256. Only files that differ from the APK are fetched, each one is
 * checked, and the new set is used only when all of it is complete. Plain Java, so it is tested off the phone.
 */
class Updates {
  interface Progress { void at(int percent); }
  static class Item { final String hash; final int size; Item(String h, int s) { hash = h; size = s; } }
  static class Listing { String build = "", text = ""; int needs; final Map<String, Item> files = new LinkedHashMap<String, Item>(); }

  static final int MAX_FILE = 25 << 20, STARTS = 3;
  final File dir;
  /** The addresses with the same pages. When one cannot be reached, the next one is asked. */
  final String[] bases;
  private volatile int at;
  final Listing packed;
  private volatile Map<String, File> over = Collections.emptyMap();
  private volatile String build, bad = "";
  private volatile Listing found;

  Updates(File dir, String[] bases, InputStream packedList) throws IOException {
    this.dir = dir;
    this.bases = bases;
    packed = parse(text(packedList));
    build = packed.build;
    if (!dir.isDirectory() && !dir.mkdirs()) return; /* no room: the packed pages still work */
    /* a newly installed APK brings its own pages, so older downloads are dropped */
    if (!packed.build.equals(line("apk"))) { wipe(dir); dir.mkdirs(); put("apk", packed.build); }
    bad = line("bad");
    String[] live = line("live").split("\t");
    if (live.length == 2 && live[0].matches("[0-9a-f]{12}")) {
      int starts = "ok".equals(live[1]) ? 0 : number(live[1]) + 1;
      File set = new File(dir, live[0]);
      try {
        if (starts > STARTS) throw new IOException("did not open");
        Listing l = parse(text(new FileInputStream(new File(set, "list"))));
        Map<String, File> m = new HashMap<String, File>();
        for (Map.Entry<String, Item> e : l.files.entrySet()) {
          if (same(e.getValue(), packed.files.get(e.getKey()))) continue;
          File f = new File(set, e.getValue().hash);
          if (f.length() != e.getValue().size) throw new IOException("incomplete");
          m.put(e.getKey(), f);
        }
        if (starts > 0) put("live", live[0] + "\t" + starts);
        over = m; build = live[0];
      } catch (IOException e) {
        /* go back to the packed pages and do not offer this one again */
        new File(dir, "live").delete();
        bad = live[0]; put("bad", bad);
      }
    }
    File[] all = dir.listFiles();
    if (all != null) for (File f : all) if (f.isDirectory() && !f.getName().equals(build) && !f.getName().equals("part")) wipe(f);
  }

  String build() { return build; }
  String bad() { return bad; }

  /** The downloaded copy of a page, or null when the packed one is current. */
  InputStream open(String path) {
    File f = over.get(path);
    if (f == null) return null;
    try { return new FileInputStream(f); } catch (IOException e) { return null; }
  }

  /** The pages opened well, so keep this update. */
  synchronized void good() {
    String[] live = line("live").split("\t");
    if (live.length == 2 && live[0].equals(build) && !"ok".equals(live[1])) try { put("live", build + "\tok"); } catch (IOException e) { /* asked again next time */ }
  }

  /** Reads the list on the website. The first line tells how many bytes an update would fetch. */
  synchronized String check() throws IOException {
    Listing l = parse(new String(get("app-update.txt?t=" + System.currentTimeMillis(), 4 << 20, null, null, 0, 0), "UTF-8"));
    found = l;
    long size = 0;
    for (Map.Entry<String, Item> e : l.files.entrySet()) if (have(e.getKey(), e.getValue()) == null && !same(e.getValue(), packed.files.get(e.getKey()))) size += e.getValue().size;
    return "size\t" + size + "\n" + l.text;
  }

  synchronized void apply(Progress p) throws IOException {
    Listing l = found;
    if (l == null) { check(); l = found; }
    if (l.build.equals(build)) return;
    File part = new File(dir, "part");
    /* what arrived before a cut connection stays in part, so the next try goes on from there */
    if (!part.isDirectory()) { wipe(part); if (!part.mkdirs()) throw new IOException("There is no space on this phone."); }
    {
      long all = 0, done = 0;
      for (Map.Entry<String, Item> e : l.files.entrySet()) if (!same(e.getValue(), packed.files.get(e.getKey()))) all += e.getValue().size;
      Map<String, File> m = new HashMap<String, File>();
      File end = new File(dir, l.build);
      for (Map.Entry<String, Item> e : l.files.entrySet()) {
        Item it = e.getValue();
        if (same(it, packed.files.get(e.getKey()))) continue;
        File to = new File(part, it.hash), old = have(e.getKey(), it);
        if (!to.isFile() || to.length() != it.size || !it.hash.equals(sha(bytes(new FileInputStream(to), it.size)))) {
          byte[] b = old != null ? bytes(new FileInputStream(old), it.size) : get(e.getKey().replace(" ", "%20") + "?h=" + it.hash.substring(0, 16), it.size, it.hash, p, done, all);
          if (b.length != it.size || !it.hash.equals(sha(b))) throw new IOException("The website changed during the update. Try again in a few minutes.");
          write(to, b);
        }
        done += it.size;
        if (p != null && all > 0) p.at((int) (done * 100 / all));
        m.put(e.getKey(), new File(end, it.hash));
      }
      write(new File(part, "list"), l.text.getBytes("UTF-8"));
      wipe(end);
      if (!part.renameTo(end)) throw new IOException("The update could not be saved.");
      put("live", l.build + "\t0");
      over = m; build = l.build;
    }
  }

  private File have(String path, Item it) {
    File f = over.get(path);
    return f != null && f.getName().equals(it.hash) && f.length() == it.size ? f : null;
  }
  static boolean same(Item a, Item b) { return a != null && b != null && a.size == b.size && a.hash.equals(b.hash); }

  static Listing parse(String t) throws IOException {
    Listing l = new Listing();
    l.text = t;
    for (String row : t.split("\n")) {
      String[] c = row.split("\t");
      if (c[0].equals("build") && c.length == 2 && c[1].matches("[0-9a-f]{12}")) l.build = c[1];
      else if (c[0].equals("needs") && c.length == 2) l.needs = number(c[1]);
      else if (c[0].equals("file")) {
        int size = c.length == 4 ? number(c[2]) : -1;
        if (size < 0 || size > MAX_FILE || !c[1].matches("[0-9a-f]{64}") || !c[3].matches("[A-Za-z0-9._ /-]+") || c[3].contains("..") || c[3].startsWith("/")) throw new IOException("The update list is damaged.");
        l.files.put(c[3], new Item(c[1], size));
      }
    }
    if (l.build.isEmpty() || !l.files.containsKey("index.html")) throw new IOException("The update list could not be read.");
    return l;
  }
  static int number(String s) { try { return Integer.parseInt(s.trim()); } catch (NumberFormatException e) { return -1; } }

  /** Asks the address that worked last, then the others, and all of them a second time. */
  private byte[] get(String path, int most, String hash, Progress p, long before, long all) throws IOException {
    IOException first = null; int from = at;
    for (int i = 0; i < bases.length * 2; i++) {
      int n = (from + i) % bases.length;
      try {
        byte[] b = one(bases[n] + path, most, p, before, all);
        if (hash != null && !hash.equals(sha(b))) throw new IOException("The website changed during the update. Try again in a few minutes.");
        at = n; return b;
      } catch (IOException e) { if (first == null) first = e; }
    }
    throw first;
  }
  private byte[] one(String url, int most, Progress p, long before, long all) throws IOException {
    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
    c.setConnectTimeout(10000); c.setReadTimeout(30000);
    c.setInstanceFollowRedirects(false); c.setUseCaches(false);
    try {
      if (c.getResponseCode() != 200) throw new IOException("The website answered " + c.getResponseCode() + ".");
      InputStream in = c.getInputStream();
      try {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
        while ((n = in.read(b)) > 0) {
          if (o.size() + n > most) throw new IOException("The website changed during the update. Try again in a few minutes.");
          o.write(b, 0, n);
          if (p != null && all > 0) p.at((int) ((before + o.size()) * 100 / all));
        }
        return o.toByteArray();
      } finally { in.close(); }
    } finally { c.disconnect(); }
  }

  static byte[] bytes(InputStream in, int most) throws IOException {
    try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n; while ((n = in.read(b)) > 0 && o.size() <= most) o.write(b, 0, n); return o.toByteArray(); } finally { in.close(); }
  }
  static String text(InputStream in) throws IOException { return new String(bytes(in, 4 << 20), "UTF-8"); }
  static String sha(byte[] b) throws IOException {
    try { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x)); return s.toString(); }
    catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
  }
  static void write(File f, byte[] b) throws IOException { FileOutputStream o = new FileOutputStream(f); try { o.write(b); o.getFD().sync(); } finally { o.close(); } }
  private String line(String name) {
    try { BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(new File(dir, name)), "UTF-8")); try { String s = r.readLine(); return s == null ? "" : s; } finally { r.close(); } }
    catch (IOException e) { return ""; }
  }
  private void put(String name, String v) throws IOException {
    File t = new File(dir, name + ".new"); write(t, v.getBytes("UTF-8"));
    if (!t.renameTo(new File(dir, name))) throw new IOException("The update could not be saved.");
  }
  static void wipe(File f) { File[] in = f.listFiles(); if (in != null) for (File x : in) wipe(x); f.delete(); }
}
