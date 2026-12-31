package org.tagjrc.jwtworship;

import android.app.AlarmManager;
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
import android.util.Log;

import java.io.File;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * The alarms of JWT. The page gives the whole list: own alarms of the person, and the reminders of services and rehearsals.
 * The phone keeps them, rings at the time without internet and with JWT closed, and sets them again after it was switched off.
 */
public class Alarm extends BroadcastReceiver {
  static final String RING = "org.tagjrc.jwtworship.ALARM", STOP = "org.tagjrc.jwtworship.ALARM_STOP", MORE = "org.tagjrc.jwtworship.ALARM_MORE", LOUD = "alarm_1", SOFT = "reminder_";
  static final int MOST = 60;
  static final long LATE = 30 * 60000L;
  static SharedPreferences box(Context c) { return c.getSharedPreferences("alarms", Context.MODE_PRIVATE); }
  static AlarmManager clock(Context c) { return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); }
  /** May this app ring at the exact minute? From Android 12 the phone can refuse it. */
  static boolean sure(Context c) { return Build.VERSION.SDK_INT < 31 || clock(c).canScheduleExactAlarms(); }
  private static JSONArray list(Context c) { try { return new JSONArray(box(c).getString("list", "[]")); } catch (JSONException e) { return new JSONArray(); } }
  private static PendingIntent call(Context c, String act, String id, int flags) {
    return PendingIntent.getBroadcast(c, 0, new Intent(c, Alarm.class).setAction(act).setData(Uri.fromParts("jwtalarm", id, null)), flags | PendingIntent.FLAG_IMMUTABLE);
  }

  /** The new list takes the place of the old one. */
  static synchronized void set(Context c, String json) {
    JSONArray in, out = new JSONArray(); try { in = new JSONArray(json); } catch (JSONException e) { return; }
    for (int i = 0; i < in.length() && out.length() < MOST; i++) { JSONObject x = in.optJSONObject(i); if (x == null || x.optString("id").isEmpty() || x.optString("id").length() > 120 || x.optLong("at") <= 0) continue; out.put(x); }
    JSONArray was = list(c); for (int i = 0; i < was.length(); i++) { JSONObject x = was.optJSONObject(i); if (x != null && own(x.optString("id"))) out.put(x); } /* a trial and "10 minutes more" stay */
    off(c); box(c).edit().putString("list", out.toString()).commit(); again(c, false);
  }
  private static boolean own(String id) { return id.equals("test") || id.startsWith("more:"); }
  private static synchronized void drop(Context c, String id) { JSONArray l = list(c), n = new JSONArray(); for (int i = 0; i < l.length(); i++) { JSONObject x = l.optJSONObject(i); if (x != null && !id.equals(x.optString("id"))) n.put(x); } box(c).edit().putString("list", n.toString()).commit(); }
  private static void off(Context c) { JSONArray l = list(c); for (int i = 0; i < l.length(); i++) { PendingIntent p = call(c, RING, l.optJSONObject(i).optString("id"), PendingIntent.FLAG_NO_CREATE); if (p != null) { clock(c).cancel(p); p.cancel(); } } }
  /** The next time of an alarm that comes back on certain days. 0 is Sunday, as on the page. */
  static long next(JSONObject x, long from) {
    JSONArray d = x.optJSONArray("days"); if (d == null || d.length() == 0) return x.optLong("at");
    String[] t = x.optString("hm", "").split(":"); if (t.length != 2) return x.optLong("at");
    for (int i = 0; i < 8; i++) {
      Calendar k = Calendar.getInstance(); k.setTimeInMillis(from); k.add(Calendar.DAY_OF_MONTH, i);
      try { k.set(Calendar.HOUR_OF_DAY, Integer.parseInt(t[0])); k.set(Calendar.MINUTE, Integer.parseInt(t[1])); } catch (NumberFormatException e) { return x.optLong("at"); }
      k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0); if (k.getTimeInMillis() <= from) continue;
      for (int n = 0; n < d.length(); n++) if (d.optInt(n, -1) == k.get(Calendar.DAY_OF_WEEK) - 1) return k.getTimeInMillis();
    }
    return 0;
  }
  /** Sets all of them with the phone. missed: what should have rung while the phone was off is shown now, if it is not older than half an hour. */
  static synchronized void again(Context c, boolean missed) {
    long now = System.currentTimeMillis(); JSONArray l = list(c), left = new JSONArray();
    for (int i = 0; i < l.length(); i++) {
      JSONObject x = l.optJSONObject(i); if (x == null) continue; JSONArray d = x.optJSONArray("days"); boolean back = d != null && d.length() > 0; long at = back ? next(x, now) : x.optLong("at");
      if (at <= now) { if (missed && now - at < LATE) show(c, x); continue; }
      left.put(x); one(c, x, at);
    }
    box(c).edit().putString("list", left.toString()).commit();
  }
  private static void one(Context c, JSONObject x, long at) {
    PendingIntent p = call(c, RING, x.optString("id"), PendingIntent.FLAG_UPDATE_CURRENT); AlarmManager m = clock(c);
    try {
      if (sure(c)) { if (x.optBoolean("loud")) m.setAlarmClock(new AlarmManager.AlarmClockInfo(at, open(c, x)), p); else m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p); return; }
    } catch (SecurityException e) { Log.w("JWT", "alarm: not exact"); }
    m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
  }
  private static JSONObject find(Context c, String id) { JSONArray l = list(c); for (int i = 0; i < l.length(); i++) { JSONObject x = l.optJSONObject(i); if (x != null && id.equals(x.optString("id"))) return x; } return null; }
  private static PendingIntent open(Context c, JSONObject x) {
    Intent i = new Intent(c, MainActivity.class).setAction("jwt.alarm." + x.optString("id")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP); if (Ring.page(x.optString("u"))) i.putExtra("jwtPage", x.optString("u"));
    return PendingIntent.getActivity(c, x.optString("id").hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }
  /** Rings in ten seconds, so that a person can close JWT and hear it. */
  static void test(Context c, boolean sw) {
    try {
      JSONObject x = new JSONObject().put("id", "test").put("at", System.currentTimeMillis() + 10000).put("t", sw ? "Kengele ya JWT inafanya kazi" : "The alarm of JWT works").put("b", sw ? "Hivi ndivyo itakavyolia." : "This is how it will ring.").put("u", "alarms.html").put("loud", true);
      synchronized (Alarm.class) { drop(c, "test"); JSONArray l = list(c); l.put(x); box(c).edit().putString("list", l.toString()).commit(); }
      one(c, x, x.optLong("at"));
    } catch (JSONException e) { /* cannot happen */ }
  }

  @Override public void onReceive(Context c, Intent i) {
    String what = String.valueOf(i.getAction()), id = i.getData() == null ? "" : i.getData().getSchemeSpecificPart();
    if (RING.equals(what)) {
      JSONObject x = find(c, id); if (x == null) return; show(c, x); JSONArray d = x.optJSONArray("days"); long at = d != null && d.length() > 0 ? next(x, System.currentTimeMillis() + 60000) : 0; if (at > 0) one(c, x, at); else drop(c, id); return;
    }
    if (STOP.equals(what) || MORE.equals(what)) {
      Ring.boss(c).cancel(id, 2); if (STOP.equals(what)) return; String kept = box(c).getString("last_" + id.hashCode(), ""); if (kept.isEmpty()) return;
      try { JSONObject x = new JSONObject(kept); x.put("id", "more:" + id.hashCode()).put("at", System.currentTimeMillis() + 10 * 60000L).put("days", new JSONArray()); synchronized (Alarm.class) { drop(c, x.optString("id")); JSONArray l = list(c); l.put(x); box(c).edit().putString("list", l.toString()).commit(); } one(c, x, x.optLong("at")); } catch (JSONException e) { /* nothing to repeat */ }
      return;
    }
    /* the phone was switched on, JWT was renewed, or the clock was changed: Android has forgotten the alarms */
    if (Intent.ACTION_BOOT_COMPLETED.equals(what) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(what) || Intent.ACTION_TIME_CHANGED.equals(what) || Intent.ACTION_TIMEZONE_CHANGED.equals(what) || "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED".equals(what)) again(c, Intent.ACTION_BOOT_COMPLETED.equals(what));
    if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(what)) { /* the new version is in. Whoever closed the window of the phone finds the way back here */
      File[] L = Door.room(c).listFiles(); if (L != null) for (File f : L) f.delete(); boolean sw = "sw".equals(box(c).getString("lang", ""));
      try { show(c, new JSONObject().put("id", "renewed").put("t", sw ? "JWT Hub imesasishwa" : "JWT Hub is updated").put("b", sw ? "Gusa hapa kuifungua." : "Tap here to open it.").put("u", "index.html")); } catch (JSONException e) { /* cannot happen */ }
    }
  }

  private static void channels(Context c) {
    if (Build.VERSION.SDK_INT < 26) return; NotificationManager b = Ring.boss(c); String now = SOFT + Ring.tone(c); for (NotificationChannel x : b.getNotificationChannels()) if (x.getId().startsWith(SOFT) && !x.getId().equals(now)) b.deleteNotificationChannel(x.getId());
    NotificationChannel l = new NotificationChannel(LOUD, "Alarms", NotificationManager.IMPORTANCE_HIGH), s = new NotificationChannel(now, "Services and rehearsals", NotificationManager.IMPORTANCE_HIGH);
    l.setDescription("Own alarms. They ring until they are stopped, one minute at most"); l.setSound(sound(), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()); l.enableVibration(true); l.setVibrationPattern(new long[]{0, 700, 500, 700, 500}); l.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
    s.setDescription("Reminders before a service or a rehearsal"); s.setSound(Ring.bell(c), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build()); s.enableVibration(true);
    b.createNotificationChannel(l); b.createNotificationChannel(s);
  }
  private static Uri sound() { Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM); return u != null ? u : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE); }
  @SuppressWarnings("deprecation") private static void show(Context c, JSONObject x) {
    boolean loud = x.optBoolean("loud"); String id = x.optString("id"), t = x.optString("t", "JWT Hub"), text = x.optString("b"); boolean sw = "sw".equals(box(c).getString("lang", "")); channels(c);
    Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, loud ? LOUD : SOFT + Ring.tone(c)) : new Notification.Builder(c).setPriority(Notification.PRIORITY_MAX).setVibrate(new long[]{0, 700, 500, 700});
    if (Build.VERSION.SDK_INT < 26) { if (loud) b.setSound(sound(), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()); else b.setSound(Ring.bell(c)); }
    b.setSmallIcon(R.drawable.ic_ring).setColor(Color.parseColor("#0F6B4C")).setContentTitle(t).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open(c, x)).setAutoCancel(true).setShowWhen(true).setCategory(loud ? Notification.CATEGORY_ALARM : Notification.CATEGORY_REMINDER);
    if (loud) {
      box(c).edit().putString("last_" + id.hashCode(), x.toString()).commit();
      PendingIntent stop = call(c, STOP, id, PendingIntent.FLAG_UPDATE_CURRENT); b.setDeleteIntent(stop).addAction(new Notification.Action.Builder(null, sw ? "Zima" : "Stop", stop).build()).addAction(new Notification.Action.Builder(null, sw ? "Dakika 10 tena" : "10 minutes more", call(c, MORE, id, PendingIntent.FLAG_UPDATE_CURRENT)).build());
      if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(60000);
    }
    Notification n = b.build(); if (loud) n.flags |= Notification.FLAG_INSISTENT; Ring.boss(c).notify(id, 2, n); Ring.light(c);
  }
}
