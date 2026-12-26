package org.tagjrc.jwtworship;

import java.security.SecureRandom;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** The app lock's rules: the PIN is kept only as a salted fingerprint of itself, and wrong tries make the wait longer. */
class Lock {
  /** Where the values are kept. The app uses its private settings. */
  interface Box { String get(String k); void put(String k, String v); }
  static final int FREE = 5, ROUNDS = 40000;
  private final Box box;
  Lock(Box b) { box = b; }

  boolean on() { return !get("pin").isEmpty(); }
  boolean finger() { return "1".equals(get("finger")); }
  void finger(boolean v) { box.put("finger", v ? "1" : ""); }
  /** Minutes away from the app before it locks. 0 is at once. */
  int after() { return num("after", 5); }
  void after(int m) { box.put("after", String.valueOf(Math.max(0, Math.min(60, m)))); }
  boolean forgot() { return "1".equals(get("forgot")); }
  void forgot(boolean v) { box.put("forgot", v ? "1" : ""); }
  void clear() { for (String k : new String[]{"pin", "salt", "finger", "after", "forgot", "bad", "until", "since"}) box.put(k, ""); }

  static boolean good(String pin) { return pin != null && pin.matches("[0-9]{4}"); }
  /** 0000, 1234 and 4321 are the first ones anybody tries. */
  static boolean easy(String p) {
    int up = 0, down = 0, same = 0;
    for (int i = 1; i < p.length(); i++) { int d = p.charAt(i) - p.charAt(i - 1); if (d == 0) same++; if (d == 1) up++; if (d == -1) down++; }
    int all = p.length() - 1;
    return same == all || up == all || down == all;
  }

  synchronized boolean set(String pin) {
    if (!good(pin) || easy(pin)) return false;
    byte[] salt = new byte[16];
    new SecureRandom().nextBytes(salt);
    box.put("salt", hex(salt));
    box.put("pin", hash(pin, salt));
    fresh();
    return true;
  }
  void fresh() { box.put("bad", ""); box.put("until", ""); box.put("since", ""); }

  /** Milliseconds still to wait. A phone clock that was turned back does not shorten the wait. */
  synchronized long rest(long now) {
    long until = big("until"), since = big("since");
    if (until == 0) return 0;
    if (now < since) { long left = until - since; box.put("since", String.valueOf(now)); box.put("until", String.valueOf(now + left)); return left; }
    return Math.max(0, until - now);
  }

  /** True when the PIN is right. During a wait no PIN is looked at. */
  synchronized boolean check(String pin, long now) {
    if (!on() || rest(now) > 0) return false;
    if (good(pin) && same(hash(pin, bytes(get("salt"))), get("pin"))) { fresh(); return true; }
    int bad = num("bad", 0) + 1;
    box.put("bad", String.valueOf(bad));
    if (bad >= FREE) {
      long w = bad == FREE ? 30000L : bad == FREE + 1 ? 60000L : 300000L;
      box.put("since", String.valueOf(now)); box.put("until", String.valueOf(now + w));
    }
    return false;
  }
  int left() { return Math.max(0, FREE - num("bad", 0)); }

  private String get(String k) { String v = box.get(k); return v == null ? "" : v; }
  private int num(String k, int d) { try { return Integer.parseInt(get(k)); } catch (NumberFormatException e) { return d; } }
  private long big(String k) { try { return Long.parseLong(get(k)); } catch (NumberFormatException e) { return 0; } }
  private static boolean same(String a, String b) { return java.security.MessageDigest.isEqual(a.getBytes(), b.getBytes()); }
  private static String hash(String pin, byte[] salt) {
    try { return hex(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA1").generateSecret(new PBEKeySpec(pin.toCharArray(), salt, ROUNDS, 160)).getEncoded()); }
    catch (java.security.GeneralSecurityException e) { throw new IllegalStateException(e); }
  }
  private static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }
  private static byte[] bytes(String h) { byte[] b = new byte[h.length() / 2]; for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16); return b; }
}
