package org.tagjrc.jwtworship;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.telephony.SmsManager;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.security.SecureRandom;
import java.util.ArrayList;

/**
 * Messages by the SIM card, when there is no internet. From 3.0.1 they are ordinary SMS, sent only when the person presses Send in JWT. The answer comes into the SMS app of the phone.
 * JWT Hub cannot receive or read any SMS: the permission for it makes Google Play Protect block the installation.
 */
final class Sim {
  static final int KEEP = 200;
  static final String WENT = "jwt.sim.went", GOT = "jwt.sim.got";
  static SharedPreferences box(Context c) { return c.getSharedPreferences("sim", Context.MODE_PRIVATE); }
  static boolean has(Context c) { return c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY); }
  static boolean may(Context c) { return c.checkSelfPermission(Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED; }
  static String state(Context c) { return !has(c) ? "none" : may(c) ? "on" : "ask"; }

  /* ---------- what was written and what came ---------- */
  private static JSONArray list(Context c) { try { return new JSONArray(box(c).getString("log", "[]")); } catch (JSONException e) { return new JSONArray(); } }
  private static void save(Context c, JSONArray a) throws JSONException { JSONArray b = new JSONArray(); for (int i = Math.max(0, a.length() - KEEP); i < a.length(); i++) b.put(a.get(i)); box(c).edit().putString("log", b.toString()).commit(); MainActivity.simNews(); }
  static synchronized String log(Context c) { return list(c).toString(); }
  static synchronized void clear(Context c) { box(c).edit().clear().commit(); }
  /** Whose number is whose. Only these ring by name. */
  static void know(Context c, String all) { try { new JSONObject(all); box(c).edit().putString("know", all).commit(); } catch (JSONException e) { /* not a list */ } }

  /** The name of the person who writes. It stands before the words, because the other phone may not know the number. */
  static void me(Context c, String name) { box(c).edit().putString("me", name == null ? "" : name.replaceAll("\\s+", " ").trim()).commit(); }

  /** Empty when it is on its way, or one word that says why not. */
  static synchronized String send(Context c, String to, String text) {
    if (!has(c)) return "none"; if (!may(c)) return "ask";
    String n = to == null ? "" : to.replaceAll("[^0-9+]", ""); if (!n.matches("\\+?[0-9]{9,15}")) return "number";
    if (SmsManager.getDefaultSmsSubscriptionId() < 0) return "sim";
    SecureRandom r = new SecureRandom(); String abc = "0123456789abcdefghijklmnopqrstuvwxyz", name = "" + abc.charAt(r.nextInt(36)) + abc.charAt(r.nextInt(36)); if (text == null || text.trim().isEmpty() || text.length() > 480) return "long";
    String me = box(c).getString("me", ""); SmsManager m = SmsManager.getDefault(); ArrayList<String> p = m.divideMessage((me.isEmpty() ? "JWT Hub: " : me + ", JWT Hub: ") + text);
    long now = System.currentTimeMillis(); String id = "o" + now + name;
    try {
      JSONArray a = list(c); int lately = 0; for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); if ("out".equals(o.optString("dir")) && now - o.optLong("at") < 600000) lately += o.optInt("of", 1); } if (lately + p.size() > 30) return "many";
      a.put(new JSONObject().put("id", id).put("dir", "out").put("num", SimParts.tail(n)).put("text", text).put("at", now).put("of", p.size()).put("went", 0).put("got", 0).put("state", "sending")); save(c, a);
      ArrayList<PendingIntent> went = new ArrayList<>(), there = new ArrayList<>(); for (int i = 0; i < p.size(); i++) { went.add(word(c, WENT, id, i)); there.add(word(c, GOT, id, i)); }
      m.sendMultipartTextMessage(n, null, p, went, there); return "";
    } catch (Exception e) { mark(c, id, "state", "no"); return "phone"; }
  }
  private static PendingIntent word(Context c, String what, String id, int part) {
    Intent i = new Intent(c, SimWent.class).setAction(what + "." + id + "." + part).putExtra("id", id).putExtra("got", GOT.equals(what));
    return PendingIntent.getBroadcast(c, (what + id + part).hashCode(), i, PendingIntent.FLAG_ONE_SHOT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
  }
  private static void mark(Context c, String id, String k, Object v) { try { JSONArray a = list(c); for (int i = 0; i < a.length(); i++) if (id.equals(a.getJSONObject(i).optString("id"))) a.getJSONObject(i).put(k, v); save(c, a); } catch (JSONException e) { /* nothing to mark */ } }
  /** The phone says whether a piece left, and the network says whether it arrived. All pieces must. */
  static synchronized void word(Context c, String id, boolean got, int result) {
    try {
      JSONArray a = list(c); for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); if (!id.equals(o.optString("id"))) continue;
        if (!got && result != Activity.RESULT_OK) o.put("state", "no").put("why", result == SmsManager.RESULT_ERROR_RADIO_OFF ? "radio" : result == SmsManager.RESULT_ERROR_NO_SERVICE ? "network" : "refused");
        else { String k = got ? "got" : "went"; int n = o.optInt(k) + 1; o.put(k, n); if (n >= o.optInt("of", 1) && !"no".equals(o.optString("state")) && !(!got && "got".equals(o.optString("state")))) o.put("state", got ? "got" : "sent"); }
      } save(c, a);
    } catch (JSONException e) { /* nothing to mark */ }
  }
}
