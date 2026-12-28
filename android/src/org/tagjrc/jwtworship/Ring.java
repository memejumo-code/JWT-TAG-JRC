package org.tagjrc.jwtworship;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.security.KeyPair;
import java.security.SecureRandom;
import java.security.interfaces.ECPublicKey;

/**
 * Rings when JWT is closed. The phone asks Google Play services for an address that only the sender of JWT may use,
 * the page gives that address to the sender, and a message that arrives is opened here with the key of this phone.
 */
public class Ring extends BroadcastReceiver {
  static final String GMS = "com.google.android.gms", NEWS = "news", CALL = "call", PLACE = "https://fcm.googleapis.com/fcm/send/";
  static SharedPreferences box(Context c) { return c.getSharedPreferences("ring", Context.MODE_PRIVATE); }
  static String b64(byte[] b) { return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP); }
  static byte[] raw(String s) { return Base64.decode(s, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP); }
  static NotificationManager boss(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }
  static boolean allowed(Context c) { return Build.VERSION.SDK_INT < 24 || boss(c).areNotificationsEnabled(); }
  static boolean page(String p) { return p != null && p.length() < 160 && p.matches("(music-director/)?[A-Za-z0-9-]+\\.html(#[A-Za-z0-9_=-]*)?"); }

  /* ---------- the address of this phone ---------- */
  static synchronized void start(Context c, String key) {
    if (key == null || !key.matches("[A-Za-z0-9_-]{80,100}")) return;
    SharedPreferences b = box(c);
    try {
      if (!b.contains("priv")) {
        KeyPair k = Sealed.keys(); byte[] auth = new byte[16]; new SecureRandom().nextBytes(auth);
        b.edit().putString("priv", b64(k.getPrivate().getEncoded())).putString("pub", b64(Sealed.point((ECPublicKey) k.getPublic()))).putString("auth", b64(auth)).commit();
      }
    } catch (Exception e) { b.edit().putString("why", "This phone could not make its key.").commit(); return; }
    long age = System.currentTimeMillis() - b.getLong("at", 0);
    if (key.equals(b.getString("key", "")) && b.contains("place") && age >= 0 && age < 3 * 864e5) return;
    String name = b.getString("name", ""); if (name.isEmpty()) name = "jwt" + Long.toHexString(new SecureRandom().nextLong());
    b.edit().putString("key", key).putString("name", name).remove("why").commit();
    channels(c);
    Intent i = new Intent("com.google.iid.TOKEN_REQUEST").setPackage(GMS)
      .putExtra("scope", "GCM").putExtra("sender", key).putExtra("subscription", key).putExtra("X-subscription", key)
      .putExtra("subtype", "wp:" + name).putExtra("X-subtype", "wp:" + name).putExtra("kid", "0:" + name)
      .putExtra("app", PendingIntent.getBroadcast(c, 0, new Intent(), PendingIntent.FLAG_IMMUTABLE));
    try { c.sendBroadcast(i); } catch (RuntimeException e) { b.edit().putString("why", "Google Play services did not answer.").commit(); }
  }
  /** Empty while the phone waits, words when it failed, or the address with its keys. */
  static String info(Context c) {
    SharedPreferences b = box(c); String p = b.getString("place", ""); if (p.isEmpty()) return b.getString("why", "");
    try { return new JSONObject().put("endpoint", PLACE + p).put("keys", new JSONObject().put("p256dh", b.getString("pub", "")).put("auth", b.getString("auth", ""))).toString(); } catch (JSONException e) { return ""; }
  }
  static void stop(Context c) { box(c).edit().clear().commit(); clear(c); }

  @Override public void onReceive(Context c, Intent i) {
    SharedPreferences b = box(c); String name = b.getString("name", ""), what = i.getAction();
    if ("com.google.android.c2dm.intent.REGISTRATION".equals(what)) {
      String id = i.getStringExtra("registration_id"), mine = "0:" + name + ":";
      if (id != null && !name.isEmpty() && id.startsWith(mine) && id.length() > mine.length()) b.edit().putString("place", id.substring(mine.length())).putLong("at", System.currentTimeMillis()).remove("why").commit();
      else if (id == null) { String e = i.getStringExtra("error"); Log.w("JWT", "ring: " + e); b.edit().putString("why", "Google Play services said: " + (e == null ? "no address" : e)).commit(); }
      return;
    }
    if (!"com.google.android.c2dm.intent.RECEIVE".equals(what) || name.isEmpty() || !("wp:" + name).equals(i.getStringExtra("subtype"))) return;
    byte[] in = i.getByteArrayExtra("rawData"); if (in == null) return;
    try { show(c, new JSONObject(new String(Sealed.open(in, raw(b.getString("priv", "")), raw(b.getString("pub", "")), raw(b.getString("auth", ""))), "UTF-8"))); }
    catch (Exception e) { Log.w("JWT", "ring: " + e.getClass().getSimpleName()); }
  }

  /* ---------- the message on the phone ---------- */
  static Uri bell(Context c) { return Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.jwt_bell); }
  static void channels(Context c) {
    if (Build.VERSION.SDK_INT < 26) return;
    NotificationChannel n = new NotificationChannel(NEWS, "Messages", NotificationManager.IMPORTANCE_HIGH), h = new NotificationChannel(CALL, "Calls for help", NotificationManager.IMPORTANCE_HIGH);
    n.setDescription("Songs, services, rehearsals and answers"); n.setSound(bell(c), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build()); n.enableVibration(true);
    h.setDescription("A member asks for help on the screen"); h.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build()); h.enableVibration(true); h.setVibrationPattern(new long[]{0, 700, 500, 700, 500});
    boss(c).createNotificationChannel(n); boss(c).createNotificationChannel(h);
  }
  static void clear(Context c) { try { boss(c).cancelAll(); } catch (RuntimeException e) { /* nothing to clear */ } }
  @SuppressWarnings("deprecation") static void show(Context c, JSONObject m) {
    boolean call = m.optBoolean("c"); String id = m.optString("id", "jwt"), t = m.optString("t", "JWT Hub"), text = m.optString("b"), to = m.optString("u");
    if (MainActivity.front && !"test".equals(id)) return;
    channels(c);
    Intent open = new Intent(c, MainActivity.class).setAction("jwt.ring." + id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP); if (page(to)) open.putExtra("jwtPage", to);
    PendingIntent p = PendingIntent.getActivity(c, id.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, call ? CALL : NEWS) : new Notification.Builder(c).setPriority(Notification.PRIORITY_MAX).setSound(call ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE) : bell(c)).setVibrate(new long[]{0, 300, 200, 300});
    b.setSmallIcon(R.drawable.ic_ring).setColor(Color.parseColor("#0F6B4C")).setContentTitle(t).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(p).setAutoCancel(true).setShowWhen(true).setCategory(call ? Notification.CATEGORY_CALL : Notification.CATEGORY_MESSAGE);
    if (call && Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(60000);
    Notification n = b.build(); if (call) n.flags |= Notification.FLAG_INSISTENT; /* rings again and again until it is seen, one minute at most */
    boss(c).notify(id, 1, n);
  }
}
