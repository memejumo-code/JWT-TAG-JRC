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
import android.content.ComponentName;
import android.content.ServiceConnection;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;
import android.os.PowerManager;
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
    Line.open(c.getApplicationContext(), key, name);
  }
  /** What Google is asked for: an address that only the sender with this key may use. */
  static Bundle wish(Context c, String key, String name) {
    Bundle b = new Bundle(); b.putString("scope", "GCM"); b.putString("sender", key); b.putString("subscription", key); b.putString("X-subscription", key); b.putString("subtype", "wp:" + name); b.putString("X-subtype", "wp:" + name);
    b.putString("osv", String.valueOf(Build.VERSION.SDK_INT));
    try { PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0); b.putString("app_ver", String.valueOf(p.versionCode)); b.putString("app_ver_name", p.versionName); b.putString("gmsv", String.valueOf(c.getPackageManager().getPackageInfo(GMS, 0).versionCode)); } catch (PackageManager.NameNotFoundException e) { /* the check on the page says it */ }
    return b;
  }
  /** The older way, by a call that every app can hear. Google Play services of today often do not answer it. */
  static void shout(Context c, String key, String name) {
    Intent i = new Intent("com.google.iid.TOKEN_REQUEST").setPackage(GMS).putExtras(wish(c, key, name)).putExtra("kid", "0:" + name).putExtra("app", PendingIntent.getBroadcast(c, 0, new Intent().setPackage("com.google.example.invalidpackage"), PendingIntent.FLAG_IMMUTABLE));
    try { c.sendBroadcast(i); } catch (RuntimeException e) { why(c, "Google Play services did not answer."); }
  }
  static void why(Context c, String t) { box(c).edit().putString("why", t).commit(); }
  /** Keeps the address, whichever way it came. True when it is one. The name may stand before it, as 0:name:address or |ID|1|:address. */
  static boolean keep(Context c, String id) {
    SharedPreferences b = box(c); String name = b.getString("name", ""); if (id == null || name.isEmpty()) return false;
    if (id.startsWith("|")) { id = id.substring(id.lastIndexOf('|') + 1); if (id.startsWith(":")) id = id.substring(1); }
    String mine = "0:" + name + ":"; if (id.startsWith(mine)) id = id.substring(mine.length());
    if (id.length() < 20 || !id.matches("[A-Za-z0-9_:.%=-]+")) return false;
    b.edit().putString("place", id).putLong("at", System.currentTimeMillis()).remove("why").commit(); return true;
  }
  /** One line to Google Play services: it is opened, asked once, and closed after the answer or after 15 seconds. */
  static final class Line extends Handler implements ServiceConnection {
    private static int number = 0; private static Line now;
    private final Context c; private final String key, name; private final int id; private boolean bound, done; private int turn;
    private Line(Context c, String key, String name) { super(Looper.getMainLooper()); this.c = c; this.key = key; this.name = name; id = ++number; }
    static synchronized void open(Context c, String key, String name) { if (now != null) now.close(); now = new Line(c, key, name); now.post(now::dial); }
    private void dial() {
      if (done) return; turn++; trace("dial " + turn);
      try { bound = c.bindService(new Intent("com.google.android.c2dm.intent.REGISTER").setPackage(GMS), this, Context.BIND_AUTO_CREATE); } catch (RuntimeException e) { trace("bind " + e.getClass().getSimpleName()); bound = false; }
      if (!bound) { other("no line"); return; }
      postDelayed(late, 15000);
    }
    private final Runnable late = () -> other("no answer on the line");
    @Override public void onServiceConnected(ComponentName n, IBinder k) {
      if (done) return; trace("open");
      Message m = Message.obtain(); m.what = 1; m.arg1 = id; m.replyTo = new Messenger(this);
      Bundle b = new Bundle(); b.putBoolean("oneWay", false); b.putString("pkg", c.getPackageName()); b.putBundle("data", wish(c, key, name)); m.setData(b);
      try { new Messenger(k).send(m); trace("asked"); } catch (RemoteException e) { other("line broken"); }
    }
    @Override public void onServiceDisconnected(ComponentName n) { trace("cut"); }
    @Override public void onNullBinding(ComponentName n) { other("no line"); }
    @Override public void onBindingDied(ComponentName n) { other("line cut"); }
    @Override public void handleMessage(Message m) {
      if (done || m.what != 1 || m.arg1 != id) return; Bundle b = m.getData(); if (b == null) return;
      if (b.getBoolean("unsupported", false)) { other("not supported"); return; }
      Bundle d = b.getBundle("data"); if (d == null) return;
      String e = d.getString("error"); if (keep(c, d.getString("registration_id"))) { trace("address"); close(); return; }
      if (e != null && e.startsWith("|")) e = e.substring(e.lastIndexOf('|') + 1).replaceFirst("^:", ""); trace("said " + e);
      /* busy, or without internet for a moment: once more */
      if (turn < 2 && ("SERVICE_NOT_AVAILABLE".equals(e) || "INTERNAL_SERVER_ERROR".equals(e) || "TIMEOUT".equals(e))) { hang(); postDelayed(this::dial, 3000); return; }
      why(c, "Google Play services said: " + (e == null ? "no address" : e)); close();
    }
    private void other(String t) { if (done) return; trace(t); close(); shout(c, key, name); }
    private void hang() { removeCallbacks(late); if (bound) try { c.unbindService(this); } catch (RuntimeException e) { /* closed already */ } bound = false; }
    private void close() { done = true; hang(); }
    /** The last steps, for the check on the Messages page. */
    private void trace(String t) { SharedPreferences b = box(c); String o = turn < 2 && t.startsWith("dial") ? "" : b.getString("steps", ""); b.edit().putString("steps", (o.isEmpty() ? "" : o + ", ") + t).commit(); Log.i("JWT", "ring: " + t); }
  }
  /** Empty while the phone waits, words when it failed, or the address with its keys. */
  static String info(Context c) {
    SharedPreferences b = box(c); String p = b.getString("place", ""); if (p.isEmpty()) return b.getString("why", "");
    try { return new JSONObject().put("endpoint", PLACE + p).put("keys", new JSONObject().put("p256dh", b.getString("pub", "")).put("auth", b.getString("auth", ""))).toString(); } catch (JSONException e) { return ""; }
  }
  /** Rings from the phone itself, without internet: shows whether the phone lets JWT be heard. */
  static void self(Context c) { try { show(c, new JSONObject().put("id", "test").put("t", "JWT rings on this phone").put("b", "This is the tone of your messages.").put("u", "messages.html")); } catch (JSONException e) { /* cannot happen */ } }
  static void stop(Context c) { box(c).edit().clear().commit(); clear(c); }

  @Override public void onReceive(Context c, Intent i) {
    SharedPreferences b = box(c); String name = b.getString("name", ""), what = i.getAction();
    if ("com.google.android.c2dm.intent.REGISTRATION".equals(what)) {
      String id = i.getStringExtra("registration_id"), e = i.getStringExtra("error");
      if (id != null ? !keep(c, id) : !b.contains("place")) { Log.w("JWT", "ring: " + e); why(c, "Google Play services said: " + (e == null ? "no address" : e)); }
      return;
    }
    if (!"com.google.android.c2dm.intent.RECEIVE".equals(what) || name.isEmpty() || !("wp:" + name).equals(i.getStringExtra("subtype"))) return;
    taste(c).edit().putLong("got", System.currentTimeMillis()).remove("bad").commit();
    byte[] in = i.getByteArrayExtra("rawData"); if (in == null) { taste(c).edit().putString("bad", "empty").commit(); return; }
    try { show(c, new JSONObject(new String(Sealed.open(in, raw(b.getString("priv", "")), raw(b.getString("pub", "")), raw(b.getString("auth", ""))), "UTF-8"))); }
    catch (Exception e) { Log.w("JWT", "ring: " + e.getClass().getSimpleName()); taste(c).edit().putString("bad", e.getClass().getSimpleName()).commit(); }
  }
  /** Asks Google for a new address, also when there is one. */
  static void again(Context c, String key) { box(c).edit().remove("place").remove("at").remove("why").commit(); start(c, key); }

  /* ---------- the message on the phone ---------- */
  static final String TONES = "bell,harp,chime,keys,drop,marimba,ngoma,guitar,horn,glass,rise,organ,long,phone,off";
  static SharedPreferences taste(Context c) { return c.getSharedPreferences("ringtone", Context.MODE_PRIVATE); }
  static String tone(Context c) { return taste(c).getString("tone", "bell"); }
  static void tone(Context c, String t) { if (t == null || !("," + TONES + ",").contains("," + t + ",") || t.contains(",")) return; taste(c).edit().putString("tone", t).commit(); channels(c); }
  static int file(String t) {
    switch (t) { case "harp": return R.raw.tone_harp; case "chime": return R.raw.tone_chime; case "keys": return R.raw.tone_keys; case "drop": return R.raw.tone_drop; case "marimba": return R.raw.tone_marimba; case "ngoma": return R.raw.tone_ngoma; case "guitar": return R.raw.tone_guitar;
      case "horn": return R.raw.tone_horn; case "glass": return R.raw.tone_glass; case "rise": return R.raw.tone_rise; case "organ": return R.raw.tone_organ; case "long": return R.raw.tone_long; default: return R.raw.tone_bell; }
  }
  /** The sound of a message, or null for silent. */
  static Uri bell(Context c) { String t = tone(c); return "off".equals(t) ? null : "phone".equals(t) ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION) : Uri.parse("android.resource://" + c.getPackageName() + "/" + file(t)); }
  private static android.media.MediaPlayer player;
  /** The tone while JWT is open. It follows the notification volume of the phone, not the media volume, and is quiet when the phone is on silent. */
  static synchronized boolean chime(Context c, String t, float loud) {
    if (t == null || !("," + TONES + ",").contains("," + t + ",") || t.contains(",") || "off".equals(t)) return false;
    try {
      if (player != null) { player.release(); player = null; }
      Uri u = "phone".equals(t) ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION) : Uri.parse("android.resource://" + c.getPackageName() + "/" + file(t)); if (u == null) return false;
      final android.media.MediaPlayer p = new android.media.MediaPlayer();
      p.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
      p.setDataSource(c, u); float v = Math.max(0f, Math.min(1f, loud)); p.setVolume(v, v);
      p.setOnCompletionListener(new android.media.MediaPlayer.OnCompletionListener() { @Override public void onCompletion(android.media.MediaPlayer m) { synchronized (Ring.class) { m.release(); if (player == m) player = null; } } });
      p.prepare(); p.start(); player = p; return true;
    } catch (Exception e) { Log.w("JWT", "chime: " + e.getClass().getSimpleName()); return false; }
  }
  /** Lights the screen for a few seconds when a message comes and the phone lies dark. Not while the owner has Do not disturb on. */
  @SuppressWarnings("deprecation") static void light(Context c) {
    try {
      PowerManager p = (PowerManager) c.getSystemService(Context.POWER_SERVICE); if (p.isInteractive() || boss(c).getCurrentInterruptionFilter() > NotificationManager.INTERRUPTION_FILTER_ALL) return;
      PowerManager.WakeLock w = p.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE, "jwt:ring"); w.setReferenceCounted(false); w.acquire(6000);
    } catch (RuntimeException e) { Log.w("JWT", "light: " + e.getClass().getSimpleName()); }
  }
  static String news(Context c) { return NEWS + "_" + tone(c); }
  /** What this phone knows about ringing, for the check on the Messages page. */
  static String report(Context c) {
    SharedPreferences b = box(c); JSONObject o = new JSONObject();
    try {
      o.put("why", b.getString("why", "")).put("steps", b.getString("steps", "")).put("place", b.contains("place")).put("at", b.getLong("at", 0)).put("got", taste(c).getLong("got", 0)).put("shown", taste(c).getLong("shown", 0)).put("bad", taste(c).getString("bad", ""))
        .put("tone", tone(c)).put("allowed", allowed(c)).put("free", free(c)).put("android", Build.VERSION.SDK_INT).put("phone", Build.MANUFACTURER + " " + Build.MODEL);
      int g = 0; try { g = c.getPackageManager().getPackageInfo(GMS, 0).versionCode; } catch (Exception e) { /* no Google Play services */ } o.put("google", g);
      if (Build.VERSION.SDK_INT >= 26) { channels(c); NotificationChannel n = boss(c).getNotificationChannel(news(c)); o.put("loud", n == null || n.getImportance() >= NotificationManager.IMPORTANCE_DEFAULT); }
      android.media.AudioManager a = (android.media.AudioManager) c.getSystemService(Context.AUDIO_SERVICE); o.put("volume", a.getStreamVolume(android.media.AudioManager.STREAM_NOTIFICATION)).put("silent", a.getRingerMode() != android.media.AudioManager.RINGER_MODE_NORMAL);
    } catch (JSONException e) { return "{}"; }
    return o.toString();
  }
  static boolean free(Context c) { return ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(c.getPackageName()); }
  /** Phones of itel, TECNO, Infinix and others close apps by themselves. These are their own pages where that is changed. */
  static final String[][] HOUSE = {{"com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"}, {"com.itel.autobootmanager", "com.itel.autobootmanager.activity.AutoBootMgrActivity"}, {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"}, {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"}, {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"}, {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"}};
  static boolean house(Context c) {
    for (String[] h : HOUSE) try { c.startActivity(new Intent().setComponent(new ComponentName(h[0], h[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (RuntimeException e) { /* another maker */ }
    return false;
  }
  static void channels(Context c) {
    if (Build.VERSION.SDK_INT < 26) return;
    /* Android keeps the sound of a channel for ever, so every tone has its own channel and only the chosen one stays */
    String now = news(c); for (NotificationChannel x : boss(c).getNotificationChannels()) if (x.getId().startsWith(NEWS) && !x.getId().equals(now)) boss(c).deleteNotificationChannel(x.getId());
    NotificationChannel n = new NotificationChannel(now, "Messages", NotificationManager.IMPORTANCE_HIGH), h = new NotificationChannel(CALL, "Calls for help", NotificationManager.IMPORTANCE_HIGH);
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
    Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, call ? CALL : news(c)) : new Notification.Builder(c).setPriority(Notification.PRIORITY_MAX).setSound(call ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE) : bell(c)).setVibrate(new long[]{0, 300, 200, 300});
    b.setSmallIcon(R.drawable.ic_ring).setColor(Color.parseColor("#0F6B4C")).setContentTitle(t).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(p).setAutoCancel(true).setShowWhen(true).setCategory(call ? Notification.CATEGORY_CALL : Notification.CATEGORY_MESSAGE);
    if (call && Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(60000);
    Notification n = b.build(); if (call) n.flags |= Notification.FLAG_INSISTENT; /* rings again and again until it is seen, one minute at most */
    boss(c).notify(id, 1, n); light(c); taste(c).edit().putLong("shown", System.currentTimeMillis()).commit();
  }
}
