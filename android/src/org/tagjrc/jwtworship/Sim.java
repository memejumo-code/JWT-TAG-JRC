package org.tagjrc.jwtworship;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.telephony.SmsManager;
import android.telephony.SmsMessage;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.security.SecureRandom;
import java.util.List;

/**
 * Private messages by the SIM card, when there is no internet. They are hidden SMS, which come only to JWT Hub and not to the SMS app of the phone.
 * Everything stays on this phone. JWT Hub reads no other SMS: Android hands it only what is sent to its own number of the door, 16487.
 */
public class Sim extends BroadcastReceiver {
  static final short DOOR = 16487; static final int KEEP = 200;
  static final String WENT = "jwt.sim.went", GOT = "jwt.sim.got";
  static SharedPreferences box(Context c) { return c.getSharedPreferences("sim", Context.MODE_PRIVATE); }
  static boolean has(Context c) { return c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY); }
  static boolean may(Context c) { return c.checkSelfPermission(Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED && c.checkSelfPermission(Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED; }
  static String state(Context c) { return !has(c) ? "none" : may(c) ? "on" : "ask"; }

  /* ---------- what was written and what came ---------- */
  private static JSONArray list(Context c) { try { return new JSONArray(box(c).getString("log", "[]")); } catch (JSONException e) { return new JSONArray(); } }
  private static void save(Context c, JSONArray a) throws JSONException { JSONArray b = new JSONArray(); for (int i = Math.max(0, a.length() - KEEP); i < a.length(); i++) b.put(a.get(i)); box(c).edit().putString("log", b.toString()).commit(); MainActivity.simNews(); }
  static synchronized String log(Context c) { return list(c).toString(); }
  static synchronized void clear(Context c) { box(c).edit().clear().commit(); }
  /** Whose number is whose. Only these ring by name. */
  static void know(Context c, String all) { try { new JSONObject(all); box(c).edit().putString("know", all).commit(); } catch (JSONException e) { /* not a list */ } }

  /** Empty when it is on its way, or one word that says why not. */
  static synchronized String send(Context c, String to, String text) {
    if (!has(c)) return "none"; if (!may(c)) return "ask";
    String n = to == null ? "" : to.replaceAll("[^0-9+]", ""); if (!n.matches("\\+?[0-9]{9,15}")) return "number";
    if (SmsManager.getDefaultSmsSubscriptionId() < 0) return "sim";
    SecureRandom r = new SecureRandom(); String abc = "0123456789abcdefghijklmnopqrstuvwxyz", name = "" + abc.charAt(r.nextInt(36)) + abc.charAt(r.nextInt(36)); List<byte[]> p = SimParts.cut(text, name); if (p.isEmpty()) return "long";
    long now = System.currentTimeMillis(); String id = "o" + now + name;
    try {
      JSONArray a = list(c); int lately = 0; for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); if ("out".equals(o.optString("dir")) && now - o.optLong("at") < 600000) lately += o.optInt("of", 1); } if (lately + p.size() > 30) return "many";
      a.put(new JSONObject().put("id", id).put("dir", "out").put("num", SimParts.tail(n)).put("text", text).put("at", now).put("of", p.size()).put("went", 0).put("got", 0).put("state", "sending")); save(c, a);
      SmsManager m = SmsManager.getDefault(); for (int i = 0; i < p.size(); i++) m.sendDataMessage(n, null, DOOR, p.get(i), word(c, WENT, id, i), word(c, GOT, id, i)); return "";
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

  /* ---------- a hidden SMS comes ---------- */
  @Override public void onReceive(Context c, Intent i) {
    if (!"android.intent.action.DATA_SMS_RECEIVED".equals(i.getAction()) || i.getExtras() == null) return;
    Object[] p = (Object[]) i.getExtras().get("pdus"); if (p == null) return; String f = i.getStringExtra("format");
    for (Object o : p) try { SmsMessage m = SmsMessage.createFromPdu((byte[]) o, f); if (m != null) take(c, m.getOriginatingAddress(), m.getUserData()); } catch (RuntimeException e) { /* not one of ours */ }
  }
  static synchronized void take(Context c, String from, byte[] raw) {
    SimParts x = SimParts.read(raw); String num = SimParts.tail(from); if (x == null || num.length() < 9) return;
    try {
      long now = System.currentTimeMillis(); JSONObject all; try { all = new JSONObject(box(c).getString("half", "{}")); } catch (JSONException e) { all = new JSONObject(); }
      JSONObject keep = new JSONObject(); JSONArray names = all.names(); if (names != null) for (int i = 0; i < names.length(); i++) { String k = names.getString(i); if (keep.length() < 40 && now - all.getJSONObject(k).optLong("at") < 864e5) keep.put(k, all.getJSONObject(k)); }
      String k = num + x.name + x.of; JSONObject h = keep.optJSONObject(k); if (h == null) h = new JSONObject(); h.put("at", now).put("p" + x.at, Ring.b64(x.body));
      byte[][] b = new byte[x.of][]; boolean whole = true; for (int i = 0; i < x.of; i++) { String s = h.optString("p" + (i + 1), ""); if (s.isEmpty()) whole = false; else b[i] = Ring.raw(s); }
      if (!whole) { keep.put(k, h); box(c).edit().putString("half", keep.toString()).commit(); return; }
      keep.remove(k); box(c).edit().putString("half", keep.toString()).commit(); String text = SimParts.join(b);
      JSONArray a = list(c); for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); if ("in".equals(o.optString("dir")) && num.equals(o.optString("num")) && text.equals(o.optString("text")) && (x.name).equals(o.optString("name")) && now - o.optLong("at") < 600000) return; }
      a.put(new JSONObject().put("id", "i" + now + x.name).put("dir", "in").put("num", num).put("full", from).put("name", x.name).put("text", text).put("at", now)); save(c, a);
      JSONObject who; try { JSONObject w = new JSONObject(box(c).getString("know", "{}")); who = w.optJSONObject(num); if (who == null) who = w.optJSONObject("*"); } catch (JSONException e) { who = null; }
      if (who != null) Ring.show(c, new JSONObject().put("id", "sim" + num).put("t", who.optString("n", "JWT Hub")).put("b", text).put("u", who.optString("u", "messages.html")));
    } catch (JSONException e) { /* cannot be kept */ }
  }
}
