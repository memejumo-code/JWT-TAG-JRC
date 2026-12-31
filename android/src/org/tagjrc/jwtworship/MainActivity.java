package org.tagjrc.jwtworship;

import android.Manifest;
import android.app.Activity;
import android.app.Presentation;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.media.AudioManager;
import android.net.Uri;
import android.provider.ContactsContract;
import android.database.Cursor;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.os.SystemClock;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.SequenceInputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * JWT Hub for Android. Every page of the app is packed inside the APK and served under the
 * team's own web address, so it opens without internet and Firebase sees the same site as the browser.
 */
public class MainActivity extends Activity {
  static final String HOST = "memejumo-code.github.io", ROOT = "/JWT-TAG-JRC/", HOME = "https://" + HOST + ROOT + "index.html";
  /** Where the app fetches updates and opens pages in a browser. HOST above is only the name of the storage inside the app: it stays, so members keep their sign in and saved work. */
  static final String NET = "https://jwthub.pages.dev/", NET2 = "https://" + HOST + ROOT;
  static final String SDK_HOST = "www.gstatic.com", SDK_ROOT = "/firebasejs/10.14.1/";
  static final int ASK_MIC = 1, ASK_SAVE = 2, PICK = 3, ASK_RING = 4, ASK_SIM = 5, PICK_NUM = 6, ASK_APP = 7;
  /** JWT is in front: the page shows a message itself, so the phone does not show it a second time. */
  static volatile boolean front;
  /** The page that is open now, so that a message by SIM shows at once. */
  static volatile MainActivity here;
  /** Pages of JWT get this word, frames of other sites, such as a film, never do. Without it nobody can send or read SMS of JWT. */
  final String simKey = Ring.b64(secret());
  static byte[] secret() { byte[] b = new byte[18]; new java.security.SecureRandom().nextBytes(b); return b; }
  static void simNews() {
    final MainActivity a = here; if (a == null) return;
    a.runOnUiThread(new Runnable() { @Override public void run() { if (a.web != null) a.web.evaluateJavascript("(function f(w){try{w.dispatchEvent(new Event('jwt:sim'));for(var i=0;i<w.frames.length;i++)f(w.frames[i])}catch(e){}})(window)", null); } });
  }

  FrameLayout root;
  WebView web;
  final List<Extra> extras = new ArrayList<Extra>();
  View custom;
  WebChromeClient.CustomViewCallback customDone;
  ValueCallback<Uri[]> picking;
  PermissionRequest mic;
  String[] waitingFile;
  TextToSpeech tts;
  boolean ttsReady;
  long lastBack;
  Updates updates;
  volatile boolean updating;

  /* the app lock */
  Lock lock;
  final Finger finger = new Finger();
  WebView lockWeb;
  volatile boolean locked, trusted; /* trusted: the PIN or finger was right, so the lock's own settings may change */
  boolean asked; /* the finger window opens by itself once each time, then waits for a tap */
  volatile String lockMode = "unlock";
  long leftAt;

  /** A projector or stage window opened by the app. */
  static class Extra { WebView view; Presentation show; }

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    setVolumeControlStream(AudioManager.STREAM_MUSIC);
    root = new FrameLayout(this);
    root.setBackgroundColor(Color.parseColor("#041D17"));
    setContentView(root);
    try { updates = new Updates(new File(getFilesDir(), "pages"), new String[] { NET, NET2 }, getAssets().open("app/packed.txt")); }
    catch (IOException e) { updates = null; } /* the packed pages still open */
    web = make(this);
    root.addView(web, full());
    lock = new Lock(new Lock.Box() {
      final android.content.SharedPreferences p = getSharedPreferences("lock", MODE_PRIVATE);
      @Override public String get(String k) { return p.getString(k, ""); }
      @Override public void put(String k, String v) { p.edit().putString(k, v).commit(); }
    });
    if (lock.forgot()) web.loadUrl("https://" + HOST + ROOT + "login.html");
    else if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    if (lock.on()) lockNow();
    if (state == null) fromRing(getIntent(), true);
    fromGoogle(getIntent());
    tts = new TextToSpeech(getApplicationContext(), new TextToSpeech.OnInitListener() {
      @Override public void onInit(int s) { ttsReady = s == TextToSpeech.SUCCESS; }
    });
  }

  static FrameLayout.LayoutParams full() { return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT); }

  WebView make(Context c) {
    WebView v = new WebView(c);
    v.setBackgroundColor(Color.parseColor("#041D17"));
    v.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = v.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setSupportMultipleWindows(true);
    s.setJavaScriptCanOpenWindowsAutomatically(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setGeolocationEnabled(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setUseWideViewPort(true);
    s.setLoadWithOverviewMode(true);
    s.setTextZoom(100);
    s.setBuiltInZoomControls(true); /* two fingers enlarge the computer view */
    s.setDisplayZoomControls(false);
    s.setUserAgentString(s.getUserAgentString() + " JWTWorship/2.0");
    CookieManager.getInstance().setAcceptThirdPartyCookies(v, true); /* App Check runs in a Google frame */
    v.addJavascriptInterface(new Bridge(), "JWTAndroid");
    v.setWebViewClient(new Pages());
    v.setWebChromeClient(new Chrome());
    return v;
  }

  static boolean ours(Uri u) { return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(ROOT); }

  void outside(Uri u) {
    try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); }
    catch (ActivityNotFoundException e) { toast("No app on this phone can open that link."); }
  }

  void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

  /* ---------- pages packed in the APK ---------- */
  static final Map<String, String> TYPES = new HashMap<String, String>();
  static {
    String[] t = {"html", "text/html", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css", "json", "application/json", "webmanifest", "application/manifest+json", "svg", "image/svg+xml", "png", "image/png", "webp", "image/webp", "jpg", "image/jpeg", "woff2", "font/woff2", "woff", "font/woff", "txt", "text/plain", "wasm", "application/wasm", "mp3", "audio/mpeg"};
    for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
  }

  WebResourceResponse packed(Uri u) {
    if (u == null || !"https".equals(u.getScheme()) || u.getPath() == null) return null;
    String path = u.getPath(), file;
    if (HOST.equals(u.getHost()) && path.startsWith(ROOT)) file = "www/" + path.substring(ROOT.length());
    else if (SDK_HOST.equals(u.getHost()) && path.startsWith(SDK_ROOT)) file = "sdk/" + path.substring(SDK_ROOT.length());
    else return null;
    if (file.endsWith("/")) file += "index.html";
    String ext = file.substring(file.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT), type = TYPES.get(ext);
    if (type == null) type = "application/octet-stream";
    boolean text = type.startsWith("text/") || type.contains("json") || type.contains("svg");
    Map<String, String> h = new HashMap<String, String>();
    h.put("Access-Control-Allow-Origin", "*");
    h.put("Cache-Control", "no-cache");
    try {
      InputStream in = file.startsWith("www/") && updates != null ? updates.open(file.substring(4)) : null;
      if (in == null) in = getAssets().open(file);
      /* the part that joins the pages to the phone is updated like any page. If a new one fails, Updates goes back to the packed one */
      if (file.equals("www/assets/js/jwt-theme.js")) {
        InputStream app = updates == null ? null : updates.open("assets/js/jwt-app.js");
        in = new SequenceInputStream(new SequenceInputStream(app == null ? getAssets().open("www/assets/js/jwt-app.js") : app, new ByteArrayInputStream("\n".getBytes("UTF-8"))), in);
      }
      return new WebResourceResponse(type, text ? "utf-8" : null, 200, "OK", h, in);
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
  }

  class Pages extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return "GET".equals(r.getMethod()) ? packed(r.getUrl()) : null; }
    @SuppressWarnings("deprecation") @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return route(v, Uri.parse(url)); }
    /* Android 7 and newer call this one; frames inside a page are left alone */
    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return r.isForMainFrame() && route(v, r.getUrl()); }
    boolean route(WebView v, Uri u) {
      if (ours(u) || "about".equals(u.getScheme()) || "blob".equals(u.getScheme())) return false;
      outside(u);
      if (v != web && (v.getUrl() == null || "about:blank".equals(v.getUrl()))) drop(v);
      return true;
    }
    /* a phone that runs out of memory stops the pages. JWT opens them again and does not close */
    @Override public boolean onRenderProcessGone(final WebView v, android.webkit.RenderProcessGoneDetail d) {
      if (v == web) { root.removeView(v); v.destroy(); web = make(MainActivity.this); root.addView(web, 0, full()); if (locked) web.setVisibility(View.INVISIBLE); web.loadUrl(HOME); }
      else drop(v);
      return true;
    }
    @Override public void onPageFinished(WebView v, String url) { CookieManager.getInstance().flush(); if (v == web) root.setBackgroundColor(Color.BLACK); }
  }

  /* ---------- dialogs, microphone, files, full screen, second window ---------- */
  class Chrome extends WebChromeClient {
    /* a question of a page, without the address of the website above it */
    boolean ask(String text, boolean two, final android.webkit.JsResult r) {
      android.app.AlertDialog.Builder b = new android.app.AlertDialog.Builder(MainActivity.this).setMessage(text)
        .setPositiveButton("OK", new android.content.DialogInterface.OnClickListener() { @Override public void onClick(android.content.DialogInterface d, int w) { r.confirm(); } })
        .setOnCancelListener(new android.content.DialogInterface.OnCancelListener() { @Override public void onCancel(android.content.DialogInterface d) { r.cancel(); } });
      if (two) b.setNegativeButton("Cancel", new android.content.DialogInterface.OnClickListener() { @Override public void onClick(android.content.DialogInterface d, int w) { r.cancel(); } });
      b.show(); return true;
    }
    @Override public boolean onJsAlert(WebView v, String url, String text, android.webkit.JsResult r) { return ask(text, false, r); }
    @Override public boolean onJsConfirm(WebView v, String url, String text, android.webkit.JsResult r) { return ask(text, true, r); }
    @Override public void onPermissionRequest(final PermissionRequest r) {
      runOnUiThread(new Runnable() { @Override public void run() {
        boolean audio = false;
        for (String s : r.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(s)) audio = true;
        if (!audio || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else { if (mic != null) mic.deny(); mic = r; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, ASK_MIC); }
      } });
    }
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
      if (picking != null) picking.onReceiveValue(null);
      picking = cb;
      List<String> types = new ArrayList<String>();
      boolean any = false;
      for (String group : p.getAcceptTypes()) for (String raw : group.split(",")) {
        String a = raw.trim().toLowerCase(Locale.ROOT);
        if (a.isEmpty()) continue;
        String m = a.startsWith(".") ? MimeTypeMap.getSingleton().getMimeTypeFromExtension(a.substring(1)) : a.contains("/") ? a : null;
        if (m == null) any = true; else types.add(m); /* unknown endings such as .jwt: show every file */
      }
      Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE);
      i.setType(!any && types.size() == 1 ? types.get(0) : "*/*");
      if (!any && types.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
      i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
      try { startActivityForResult(Intent.createChooser(i, "Choose a file"), PICK); return true; }
      catch (ActivityNotFoundException e) { picking = null; toast("No file picker is available."); return false; }
    }
    @Override public boolean onCreateWindow(WebView from, boolean dialog, boolean gesture, Message result) {
      if (!gesture) return false;
      Extra x = new Extra();
      Display d = freeDisplay();
      if (d != null) {
        x.show = new Presentation(MainActivity.this, d);
        x.view = make(x.show.getContext());
        x.show.setContentView(x.view);
        try { x.show.show(); toast("Showing on " + d.getName()); }
        catch (WindowManager.InvalidDisplayException e) { x.view.destroy(); return false; }
      } else {
        x.view = make(MainActivity.this);
        root.addView(x.view, full());
        toast("No second screen found. Press back to return to the desk.");
      }
      extras.add(x);
      ((WebView.WebViewTransport) result.obj).setWebView(x.view);
      result.sendToTarget();
      return true;
    }
    @Override public void onCloseWindow(WebView v) { drop(v); }
    @Override public void onShowCustomView(View v, CustomViewCallback cb) {
      if (custom != null) { cb.onCustomViewHidden(); return; }
      custom = v; customDone = cb;
      v.setBackgroundColor(Color.BLACK);
      root.addView(v, full());
      if (lockWeb != null) lockWeb.bringToFront();
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
    @Override public void onHideCustomView() { leaveFull(); }
  }

  void leaveFull() {
    if (custom == null) return;
    root.removeView(custom); custom = null;
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
    WebChromeClient.CustomViewCallback c = customDone; customDone = null;
    if (c != null) c.onCustomViewHidden();
  }

  Display freeDisplay() {
    DisplayManager m = (DisplayManager) getSystemService(DISPLAY_SERVICE);
    for (Display d : m.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION)) {
      boolean used = false;
      for (Extra x : extras) if (x.show != null && x.show.isShowing() && x.show.getDisplay().getDisplayId() == d.getDisplayId()) used = true;
      if (!used) return d;
    }
    return null;
  }

  void drop(WebView v) {
    for (int i = extras.size() - 1; i >= 0; i--) {
      final Extra x = extras.get(i);
      if (x.view != v) continue;
      extras.remove(i);
      if (x.show != null) x.show.dismiss(); else root.removeView(x.view);
      root.post(new Runnable() { @Override public void run() { x.view.destroy(); } });
    }
  }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (code == ASK_APP) { if (Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls()) appOpen(); else tell("app", "allow"); return; }
    if (code == PICK_NUM) {
      String num = "";
      if (result == RESULT_OK && data != null && data.getData() != null) {
        Cursor c = null;
        try { c = getContentResolver().query(data.getData(), new String[]{ContactsContract.CommonDataKinds.Phone.NUMBER}, null, null, null); if (c != null && c.moveToFirst()) num = c.getString(0); }
        catch (Exception e) {}
        finally { if (c != null) c.close(); }
      }
      final String n = num == null ? "" : num;
      if (web != null) web.evaluateJavascript("window.JWTPickedNumber&&JWTPickedNumber(" + JSONObject.quote(n) + ")", null);
      return;
    }
    if (code != PICK || picking == null) return;
    List<Uri> out = new ArrayList<Uri>();
    if (result == RESULT_OK && data != null) {
      if (data.getClipData() != null) for (int i = 0; i < data.getClipData().getItemCount(); i++) out.add(data.getClipData().getItemAt(i).getUri());
      else if (data.getData() != null) out.add(data.getData());
    }
    picking.onReceiveValue(out.isEmpty() ? null : out.toArray(new Uri[0]));
    picking = null;
  }

  @Override public void onRequestPermissionsResult(int code, String[] names, int[] got) {
    boolean ok = got.length > 0 && got[0] == PackageManager.PERMISSION_GRANTED;
    if (code == ASK_MIC && mic != null) {
      if (ok) mic.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}); else { mic.deny(); toast("The microphone is off for JWT Hub. You can allow it in Android settings."); }
      mic = null;
    }
    if (code == ASK_SAVE && waitingFile != null) {
      String[] f = waitingFile; waitingFile = null;
      if (ok) store(f[0], f[1], f[2]); else toast("The file was not saved because storage permission was refused.");
    }
    if (code == ASK_SIM) { page(got.length >= 1 && got[0] == PackageManager.PERMISSION_GRANTED ? "JWTSimOn" : "JWTSimNo"); }
  }

  @Override public void onBackPressed() {
    if (asking) { stopAsking.cancel(); asking = false; waiting(false); page("JWTGoogleClosed"); return; }
    if (locked) { moveTaskToBack(true); return; }
    if (lockWeb != null) { lockHide(); return; }
    if (custom != null) { leaveFull(); return; }
    for (int i = extras.size() - 1; i >= 0; i--) if (extras.get(i).show == null) { drop(extras.get(i).view); return; }
    /* let the page close an open sheet, menu or drawer before leaving it */
    web.evaluateJavascript("!!(window.JWTBack&&window.JWTBack())", new ValueCallback<String>() {
      @Override public void onReceiveValue(String v) {
        if ("true".equals(v)) return;
        if (web.canGoBack()) { web.goBack(); return; }
        long now = System.currentTimeMillis();
        if (now - lastBack < 2200) finish(); else { lastBack = now; Toast.makeText(MainActivity.this, "Press back again to close JWT Hub", Toast.LENGTH_SHORT).show(); }
      }
    });
  }

  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
  /* leaving the app starts the clock; coming back after the chosen time asks for the finger or PIN */
  @Override protected void onStop() { super.onStop(); front = false; leftAt = SystemClock.elapsedRealtime(); finger.stop(); }
  @Override protected void onStart() {
    super.onStart(); front = true; here = this; Ring.clear(this);
    boolean away = leftAt > 0 && SystemClock.elapsedRealtime() - leftAt >= Math.max(1500L, lock.after() * 60000L);
    asked = false;
    if (away && lock.on() && !locked && picking == null) lockNow();
  }
  @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has && locked && !asked) lockSay("wake", ""); }

  /* ---------- app lock: its own page over everything, packed in the APK, with its own bridge ---------- */
  void lockNow() { asked = false; locked = true; trusted = false; web.setVisibility(View.INVISIBLE); lockShow("unlock"); }
  void lockShow(String mode) {
    lockMode = mode;
    if (lockWeb != null) { lockWeb.bringToFront(); lockSay("mode", mode); return; }
    WebView v = new WebView(this);
    v.setBackgroundColor(Color.parseColor("#041D17"));
    v.setOverScrollMode(View.OVER_SCROLL_NEVER);
    v.getSettings().setJavaScriptEnabled(true);
    v.getSettings().setAllowFileAccess(false);
    v.getSettings().setAllowContentAccess(false);
    v.getSettings().setTextZoom(100);
    v.addJavascriptInterface(new LockBridge(), "JWTLock");
    v.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
        WebResourceResponse a = lockPage(r.getUrl());
        return a != null ? a : new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
      }
      @SuppressWarnings("deprecation") @Override public boolean shouldOverrideUrlLoading(WebView w, String url) { return true; }
      @Override public boolean onRenderProcessGone(WebView w, android.webkit.RenderProcessGoneDetail d) {
        root.removeView(w); w.destroy();
        if (lockWeb == w) { lockWeb = null; if (locked) lockNow(); }
        return true;
      }
    });
    lockWeb = v;
    root.addView(v, full());
    v.loadUrl("https://" + HOST + ROOT + "jwt-lock.html");
  }
  /** Only what is inside the APK: the lock never uses the internet or a downloaded page. */
  WebResourceResponse lockPage(Uri u) {
    String path = u.getPath();
    if (!HOST.equals(u.getHost()) || path == null || !path.startsWith(ROOT)) return null;
    String f = path.substring(ROOT.length());
    try {
      if (f.equals("jwt-lock.html")) return new WebResourceResponse("text/html", "utf-8", getAssets().open("app/jwt-lock.html"));
      String type = TYPES.get(f.substring(f.lastIndexOf('.') + 1));
      return new WebResourceResponse(type == null ? "application/octet-stream" : type, null, getAssets().open("www/" + f));
    } catch (IOException e) { return null; }
  }
  void lockSay(final String what, final String text) {
    runOnUiThread(new Runnable() { @Override public void run() {
      if (lockWeb != null) lockWeb.evaluateJavascript("window.JWTLockSay&&JWTLockSay(" + JSONObject.quote(what) + "," + JSONObject.quote(text) + ")", null);
    } });
  }
  void lockHide() {
    finger.stop();
    locked = false; trusted = false;
    web.setVisibility(View.VISIBLE);
    final WebView v = lockWeb; lockWeb = null;
    if (v == null) return;
    root.removeView(v);
    root.post(new Runnable() { @Override public void run() { v.destroy(); } });
    web.requestFocus();
    web.evaluateJavascript("window.dispatchEvent(new Event('jwt:lock'))", null);
  }
  /** The right finger or PIN: open the app, or open the lock's settings when those were asked for. */
  void lockPassed() {
    runOnUiThread(new Runnable() { @Override public void run() {
      if (lockWeb == null) return;
      if (locked) lockHide(); else { trusted = true; lockSay("passed", ""); }
    } });
  }

  class LockBridge {
    @JavascriptInterface public String state() {
      try {
        return new JSONObject().put("mode", lockMode).put("on", lock.on()).put("finger", lock.finger()).put("reader", Finger.state(MainActivity.this))
          .put("window", Build.VERSION.SDK_INT >= 28).put("after", lock.after()).put("wait", lock.rest(System.currentTimeMillis())).put("left", lock.left()).put("forgot", lock.forgot()).toString();
      } catch (org.json.JSONException e) { return "{}"; }
    }
    @JavascriptInterface public boolean check(String pin) { boolean ok = !lock.forgot() && lock.check(pin, System.currentTimeMillis()); if (ok) lockPassed(); return ok; }
    @JavascriptInterface public boolean easy(String pin) { return !Lock.good(pin) || Lock.easy(pin); }
    /** A new PIN is taken only when there is none yet, or after the old one was right. */
    @JavascriptInterface public boolean set(String pin) { if (locked || lock.on() && !trusted) return false; boolean ok = lock.set(pin); if (ok) trusted = true; return ok; }
    @JavascriptInterface public void ask() {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (lockWeb == null || !lock.finger() || lock.forgot() || !hasWindowFocus()) { lockSay("finger", ""); return; }
        asked = true;
        finger.ask(MainActivity.this, new Finger.Reply() {
          @Override public void yes() { lock.fresh(); lockPassed(); }
          @Override public void no(String why) { lockSay("finger", why); }
        });
      } });
    }
    /** The finger must work once before it is switched on. */
    @JavascriptInterface public void useFinger(final boolean on) {
      if (!trusted) return;
      if (!on) { lock.finger(false); lockSay("fingerSet", ""); return; }
      runOnUiThread(new Runnable() { @Override public void run() {
        finger.ask(MainActivity.this, new Finger.Reply() {
          @Override public void yes() { if (trusted) lock.finger(true); lockSay("fingerSet", ""); }
          @Override public void no(String why) { lockSay("fingerSet", why); }
        });
      } });
    }
    @JavascriptInterface public void after(int m) { if (trusted) lock.after(m); }
    @JavascriptInterface public void off() { if (trusted) lock.clear(); }
    @JavascriptInterface public void close() { runOnUiThread(new Runnable() { @Override public void run() { if (!locked) lockHide(); } }); }
    /** Signs out of JWT. The lock stays in front until the sign in page says that it is done. */
    @JavascriptInterface public void forgot() {
      lock.forgot(true);
      runOnUiThread(new Runnable() { @Override public void run() { finger.stop(); web.loadUrl("https://" + HOST + ROOT + "login.html"); } });
    }
  }

  @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }
  @Override protected void onDestroy() {
    if (here == this) here = null;
    if (tts != null) tts.shutdown();
    finger.stop();
    for (Extra x : new ArrayList<Extra>(extras)) drop(x.view);
    if (lockWeb != null) { root.removeView(lockWeb); lockWeb.destroy(); lockWeb = null; }
    root.removeAllViews();
    web.destroy();
    super.onDestroy();
  }

  /* ---------- saving to Downloads ---------- */
  static String safe(String n) { n = n == null ? "" : n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim(); return n.isEmpty() || n.startsWith(".") ? "JWT file" + n : n; }

  void store(String name, String type, String data) {
    try {
      byte[] bytes = Base64.decode(data, Base64.DEFAULT);
      if (Build.VERSION.SDK_INT >= 29) {
        ContentValues v = new ContentValues();
        v.put("_display_name", name);
        v.put("mime_type", type);
        v.put("relative_path", "Download/JWT Hub");
        Uri u = getContentResolver().insert(Uri.parse("content://media/external/downloads"), v);
        if (u == null) throw new IOException("no place to save");
        OutputStream o = getContentResolver().openOutputStream(u);
        try { o.write(bytes); } finally { o.close(); }
      } else {
        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "JWT Hub");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("no Downloads folder");
        int dot = name.lastIndexOf('.');
        String stem = dot > 0 ? name.substring(0, dot) : name, end = dot > 0 ? name.substring(dot) : "";
        File f = new File(dir, name);
        for (int i = 2; f.exists(); i++) f = new File(dir, stem + " " + i + end);
        FileOutputStream o = new FileOutputStream(f);
        try { o.write(bytes); } finally { o.close(); }
      }
      toast("Saved in Downloads, JWT Hub: " + name);
    } catch (Exception e) { toast("Could not save " + name + ": " + e.getMessage()); }
  }

  /* ---------- Google sign in, done in the phone's browser because Google refuses it inside apps ---------- */
  volatile String google = "";
  volatile long googleAt;
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); fromRing(i, false); fromGoogle(i); }
  /** A tap on a message opens its page. Only pages of JWT itself, written in a short plain form. */
  void fromRing(Intent i, boolean cold) {
    String to = i == null ? null : i.getStringExtra("jwtPage");
    if (to == null || lock.forgot() || !Ring.page(to)) return;
    i.removeExtra("jwtPage");
    final String url = "https://" + HOST + ROOT + to;
    if (cold) { web.loadUrl(url); return; }
    web.evaluateJavascript("(function(u){if(window.JWTShell&&JWTShell.go&&document.documentElement.classList.contains('jwt-shelled'))JWTShell.go(u);else location.href=u})(" + JSONObject.quote(url) + ")", null);
  }
  boolean asking;
  android.os.CancellationSignal stopAsking;
  View wait;
  void waiting(boolean on) {
    if (wait != null) { root.removeView(wait); wait = null; }
    if (!on) return;
    android.widget.LinearLayout box = new android.widget.LinearLayout(this);
    box.setOrientation(android.widget.LinearLayout.VERTICAL); box.setGravity(android.view.Gravity.CENTER);
    box.setBackgroundColor(Color.parseColor("#D9041D17")); box.setClickable(true);
    box.addView(new android.widget.ProgressBar(this));
    android.widget.TextView t = new android.widget.TextView(this);
    t.setText("Loading your Google accounts"); t.setTextColor(Color.parseColor("#F5F0E5")); t.setTextSize(17);
    t.setPadding(40, 40, 40, 0); t.setGravity(android.view.Gravity.CENTER);
    box.addView(t);
    wait = box; root.addView(box, full());
  }
  void page(String call) { web.evaluateJavascript("window." + call + "&&" + call + "()", null); }
  /** The account window of the phone opens over the app. A phone without it uses the browser as before. */
  void askGoogle() {
    if (asking) return;
    asking = true; waiting(true);
    byte[] b = new byte[16];
    new java.security.SecureRandom().nextBytes(b);
    StringBuilder nonce = new StringBuilder();
    for (byte x : b) nonce.append(String.format("%02x", x));
    stopAsking = new android.os.CancellationSignal();
    SignIn.ask(this, nonce.toString(), stopAsking, new SignIn.Reply() {
      void end() { asking = false; if (!isFinishing() && !isDestroyed()) waiting(false); }
      @Override public void token(String t) { end(); google = t; googleAt = System.currentTimeMillis(); page("JWTGoogle"); }
      @Override public void closed() { end(); page("JWTGoogleClosed"); }
      @Override public void cannot(String why) { android.util.Log.w("JWT", "Google window: " + why); end(); page("JWTGoogleBrowser"); askBrowser(); }
    });
  }
  void askBrowser() {
    byte[] b = new byte[16];
    new java.security.SecureRandom().nextBytes(b);
    StringBuilder key = new StringBuilder();
    for (byte x : b) key.append(String.format("%02x", x));
    getPreferences(MODE_PRIVATE).edit().putString("key", key.toString()).putLong("asked", System.currentTimeMillis()).apply();
    outside(Uri.parse(NET + "app-signin.html#h" + key));
  }
  /** Accepts a sign in only when it carries the one time number this app made in the last 15 minutes. */
  void fromGoogle(Intent i) {
    if (i == null || i.getData() == null || !"jwtworship".equals(i.getData().getScheme())) return;
    String key = i.getStringExtra("key"), token = i.getStringExtra("token"), mine = getPreferences(MODE_PRIVATE).getString("key", "");
    long age = System.currentTimeMillis() - getPreferences(MODE_PRIVATE).getLong("asked", 0);
    setIntent(new Intent(this, MainActivity.class)); /* use it once */
    if (token == null || token.length() > 8000 || mine.isEmpty() || !mine.equals(key)) return;
    getPreferences(MODE_PRIVATE).edit().remove("key").remove("asked").apply();
    if (age < 0 || age > 900000) { toast("The Google sign in took too long. Tap Continue with Google again."); return; }
    google = token; googleAt = System.currentTimeMillis();
    web.evaluateJavascript("window.JWTGoogle&&JWTGoogle()", null); /* when the page is still loading, it asks by itself */
  }

  /* ---------- updates without a new APK ---------- */
  void tell(final String what, final String text) {
    runOnUiThread(new Runnable() { @Override public void run() {
      if (isFinishing() || isDestroyed()) return;
      if (what.equals("done")) web.clearCache(true);
      web.evaluateJavascript("window.JWTUpdateReply&&JWTUpdateReply(" + JSONObject.quote(what) + "," + JSONObject.quote(text) + ")", null);
    } });
  }
  void update(final boolean apply) {
    if (updates == null) { tell("fail", "This phone cannot save updates."); return; }
    if (updating) return;
    updating = true;
    new Thread(new Runnable() { @Override public void run() {
      try {
        if (!apply) { String t = updates.check(); updating = false; tell("list", t); return; }
        updates.apply(new Updates.Progress() { int last = -1; @Override public void at(int n) { if (n != last) { last = n; tell("progress", String.valueOf(n)); } } });
        updating = false; tell("done", updates.build());
      } catch (Exception e) {
        updating = false;
        tell("fail", e instanceof java.net.UnknownHostException || e instanceof java.net.SocketException || e instanceof java.net.SocketTimeoutException || e instanceof javax.net.ssl.SSLException || e instanceof java.io.EOFException ? "JWT could not be reached. Check the internet, or try the other connection, Wi-Fi or mobile data. What has arrived is kept." : String.valueOf(e.getMessage()));
      }
    } }, "jwt-update").start();
  }

  /* ---------- a new version of the app itself, inside JWT ---------- */
  private volatile boolean getting; private volatile File newApp;
  void appGet(final int size, final String sha) {
    if (getting) return; getting = true; tell("app", "at 0");
    new Thread(new Runnable() { @Override public void run() {
      try {
        File f = AppGet.get(Door.room(MainActivity.this), new String[] { NET + "downloads/JWT-Worship.apk?h=" + sha.substring(0, 16), NET2 + "downloads/JWT-Worship.apk?h=" + sha.substring(0, 16) }, size, sha, new Updates.Progress() { int last = -1; @Override public void at(int n) { if (n != last) { last = n; tell("app", "at " + n); } } });
        String no = appWrong(f); getting = false; if (no != null) { f.delete(); tell("app", "fail " + no); return; } newApp = f; runOnUiThread(new Runnable() { @Override public void run() { appOpen(); } });
      } catch (Exception e) { getting = false; tell("app", "fail " + (e instanceof java.net.UnknownHostException || e instanceof java.net.SocketException || e instanceof java.net.SocketTimeoutException || e instanceof javax.net.ssl.SSLException || e instanceof java.io.EOFException ? "net" : String.valueOf(e.getMessage()))); }
    } }, "jwt-app").start();
  }
  /** Is it really JWT, newer than this one, and signed with the same key? The phone checks this too, but its words say little. */
  @SuppressWarnings("deprecation") private String appWrong(File f) {
    try {
      PackageManager m = getPackageManager(); android.content.pm.PackageInfo a = m.getPackageArchiveInfo(f.getPath(), PackageManager.GET_SIGNATURES), b = m.getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES);
      if (a == null || !getPackageName().equals(a.packageName)) return "The file is not JWT Hub."; if (a.versionCode <= b.versionCode) return "This phone has the newest app already.";
      if (a.signatures != null && a.signatures.length > 0 && b.signatures != null && b.signatures.length > 0 && !a.signatures[0].equals(b.signatures[0])) return "The file was not made by JWT."; return null;
    } catch (Exception e) { return "The file could not be read."; }
  }
  /** Opens the window of the phone with the button Update. The first time, the phone wants to know if JWT may do that. */
  void appOpen() {
    File f = newApp; if (f == null || !f.isFile()) { tell("app", "fail gone"); return; }
    try {
      if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) { tell("app", "allow"); startActivityForResult(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())), ASK_APP); return; }
      Intent i = new Intent(Intent.ACTION_VIEW).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK); if (Build.VERSION.SDK_INT >= 24) i.setDataAndType(Door.to(f), Door.TYPE); else { f.setReadable(true, false); new File(f.getParent()).setExecutable(true, false); getFilesDir().setExecutable(true, false); i.setDataAndType(Uri.fromFile(f), Door.TYPE); }
      startActivity(i); tell("app", "open");
    } catch (RuntimeException e) { tell("app", "fail window"); }
  }

  /* ---------- what the pages may ask the phone to do ---------- */
  class Bridge {
    @JavascriptInterface public String version() { return "3.0.1"; }
    @JavascriptInterface public boolean lockOn() { return lock.on(); }
    @JavascriptInterface public void lockOpen() { runOnUiThread(new Runnable() { @Override public void run() { if (!locked && lockWeb == null) { trusted = false; lockShow(lock.on() ? "settings" : "setup"); } } }); }
    @JavascriptInterface public boolean lockForgot() { return lock.forgot(); }
    /** Called by the sign in page when nobody is signed in: there is nothing left to lock. */
    @JavascriptInterface public void lockClear() { if (!lock.on() && !lock.forgot()) return; lock.clear(); runOnUiThread(new Runnable() { @Override public void run() { lockHide(); } }); }
    @JavascriptInterface public void googleSignIn() { runOnUiThread(new Runnable() { @Override public void run() { askGoogle(); } }); }
    @JavascriptInterface public synchronized String takeGoogle() { String t = System.currentTimeMillis() - googleAt < 120000 ? google : ""; google = ""; return t; }
    @JavascriptInterface public int code() { return 17; }
    /* messages by the SIM card, without internet: see Sim */
    @JavascriptInterface public String simState() { return Sim.state(MainActivity.this); }
    @JavascriptInterface public void simKey() {
      runOnUiThread(new Runnable() { @Override public void run() { String u = web.getUrl(); if (u != null && u.startsWith("https://" + HOST + ROOT)) web.evaluateJavascript("window.JWTSimKey=" + JSONObject.quote(simKey), null); } });
    }
    @JavascriptInterface public void simAsk() { runOnUiThread(new Runnable() { @Override public void run() { requestPermissions(new String[]{Manifest.permission.SEND_SMS}, ASK_SIM); } }); }
    /** The page of JWT in the settings of the phone, where a refused permission is given. */
    @JavascriptInterface public void simSettings() { runOnUiThread(new Runnable() { @Override public void run() { try { startActivity(new Intent("android.settings.APPLICATION_DETAILS_SETTINGS", Uri.parse("package:" + getPackageName()))); } catch (RuntimeException e) { toast("Open the settings of the phone, Apps, JWT Hub, Permissions."); } } }); }
    @JavascriptInterface public String simSend(String key, String to, String text) { return simKey.equals(key) ? Sim.send(MainActivity.this, to, text) : "key"; }
    /* the page sees by this name that the SMS are ordinary ones */
    @JavascriptInterface public void simMe(String key, String name) { if (simKey.equals(key)) Sim.me(MainActivity.this, name); }
    @JavascriptInterface public String simLog(String key) { return simKey.equals(key) ? Sim.log(MainActivity.this) : "[]"; }
    @JavascriptInterface public void simKnow(String key, String all) { if (simKey.equals(key)) Sim.know(MainActivity.this, all); }
    @JavascriptInterface public void simClear(String key) { if (simKey.equals(key)) Sim.clear(MainActivity.this); }
    /* open the phone's own contact picker so the Super Admin can choose a member's number. Android's picker needs no contacts permission; the chosen number is read through the result. */
    @JavascriptInterface public void simPick(String key) { if (!simKey.equals(key)) return; runOnUiThread(new Runnable() { @Override public void run() { try { startActivityForResult(new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI), PICK_NUM); } catch (RuntimeException e) { toast("No contacts app is available."); } } }); }
    /** The microphone puts the phone into its telephone mode, soft and in the ear piece. Music belongs to the speaker. */
    @JavascriptInterface public void loud() {
      try { AudioManager m = (AudioManager) getSystemService(AUDIO_SERVICE); if (m.getMode() != AudioManager.MODE_NORMAL) m.setMode(AudioManager.MODE_NORMAL); } catch (RuntimeException e) { /* the phone does not allow it */ }
    }
    /* alarms and reminders: see Alarm */
    @JavascriptInterface public void alarmSet(String all) { if (all != null && all.length() < 60000) Alarm.set(MainActivity.this, all); }
    @JavascriptInterface public boolean alarmSure() { return Alarm.sure(MainActivity.this); }
    @JavascriptInterface public void alarmAsk() {
      runOnUiThread(new Runnable() { @Override public void run() {
        try { startActivity(new Intent("android.settings.REQUEST_SCHEDULE_EXACT_ALARM", Uri.parse("package:" + getPackageName()))); } catch (RuntimeException e) { toast("Open the settings of the phone, Apps, JWT Hub, Alarms and reminders."); }
      } });
    }
    @JavascriptInterface public void alarmLang(String l) { Alarm.box(MainActivity.this).edit().putString("lang", "sw".equals(l) ? "sw" : "en").commit(); }
    @JavascriptInterface public void alarmTry() { Alarm.test(MainActivity.this, "sw".equals(Alarm.box(MainActivity.this).getString("lang", ""))); }
    /* messages when JWT is closed: see Ring */
    @JavascriptInterface public boolean pushAllowed() { return Ring.allowed(MainActivity.this); }
    @JavascriptInterface public void pushAsk() {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, ASK_RING); else pushSettings();
      } });
    }
    @JavascriptInterface public void pushSettings() {
      runOnUiThread(new Runnable() { @Override public void run() {
        Intent i = Build.VERSION.SDK_INT >= 26 ? new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", getPackageName()) : new Intent("android.settings.APPLICATION_DETAILS_SETTINGS", Uri.parse("package:" + getPackageName()));
        try { startActivity(i); } catch (RuntimeException e) { toast("Open the settings of the phone, Apps, JWT Hub, Notifications."); }
      } });
    }
    @JavascriptInterface public void pushStart(String key) { Ring.start(MainActivity.this, key); }
    @JavascriptInterface public void pushAgain(String key) { Ring.again(MainActivity.this, key); }
    @JavascriptInterface public String pushReport() { return Ring.report(MainActivity.this); }
    @JavascriptInterface public String pushTones() { return Ring.TONES; }
    @JavascriptInterface public String pushTone() { return Ring.tone(MainActivity.this); }
    @JavascriptInterface public void pushToneSet(String t) { Ring.tone(MainActivity.this, t); }
    @JavascriptInterface public boolean pushBell(String tone, float loud) { return Ring.chime(MainActivity.this, tone, loud); }
    @JavascriptInterface public void pushSelf() { Ring.self(MainActivity.this); }
    /** Asks the phone to leave JWT awake, so a message can come at any time. */
    @JavascriptInterface public void pushFree() {
      runOnUiThread(new Runnable() { @Override public void run() {
        try { startActivity(new Intent("android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", Uri.parse("package:" + getPackageName()))); }
        catch (RuntimeException e) { try { startActivity(new Intent("android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS")); } catch (RuntimeException x) { pushHouse(); } }
      } });
    }
    /** The page of the phone maker where an app may start by itself, or else the page of JWT in the settings. */
    @JavascriptInterface public void pushHouse() {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (!Ring.house(MainActivity.this)) try { startActivity(new Intent("android.settings.APPLICATION_DETAILS_SETTINGS", Uri.parse("package:" + getPackageName()))); } catch (RuntimeException e) { toast("Open the settings of the phone, Apps, JWT Hub, Battery."); }
      } });
    }
    @JavascriptInterface public String pushInfo() { return Ring.info(MainActivity.this); }
    @JavascriptInterface public void pushStop() { Ring.stop(MainActivity.this); }
    @JavascriptInterface public boolean googleInside() { return true; }
    @JavascriptInterface public String build() { return updates == null ? "" : updates.build(); }
    @JavascriptInterface public String badBuild() { return updates == null ? "" : updates.bad(); }
    @JavascriptInterface public void checkUpdate() { update(false); }
    @JavascriptInterface public void applyUpdate() { update(true); }
    @JavascriptInterface public void updateOk() { if (updates != null) updates.good(); }
    @JavascriptInterface public void appGet(final int size, final String sha) { if (sha != null && sha.matches("[0-9a-f]{64}")) MainActivity.this.appGet(size, sha); }
    @JavascriptInterface public void appOpen() { runOnUiThread(new Runnable() { @Override public void run() { MainActivity.this.appOpen(); } }); }
    @JavascriptInterface public void getApp() { runOnUiThread(new Runnable() { @Override public void run() { outside(Uri.parse(NET + "downloads/JWT-Worship.apk")); } }); }
    /** The share window of the phone, for a service order or the invitation. */
    @JavascriptInterface public void share(final String title, final String text) {
      runOnUiThread(new Runnable() { @Override public void run() {
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text);
        try { startActivity(Intent.createChooser(i, title)); } catch (RuntimeException e) { /* no app can take it */ }
      } });
    }
    @JavascriptInterface public void saveFile(final String name, final String type, final String data) {
      runOnUiThread(new Runnable() { @Override public void run() {
        String n = safe(name), t = type == null || type.isEmpty() ? "application/octet-stream" : type.split(";")[0];
        if (Build.VERSION.SDK_INT < 29 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
          waitingFile = new String[]{n, t, data};
          requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, ASK_SAVE);
        } else store(n, t, data);
      } });
    }
    @JavascriptInterface public void print(final String title) {
      runOnUiThread(new Runnable() { @Override public void run() {
        String t = title == null || title.isEmpty() ? "JWT Hub" : title;
        ((PrintManager) getSystemService(PRINT_SERVICE)).print(t, web.createPrintDocumentAdapter(t), new PrintAttributes.Builder().build());
      } });
    }
    @JavascriptInterface public boolean canSpeak(String lang) { return ttsReady && tts.isLanguageAvailable(Locale.forLanguageTag(lang)) >= TextToSpeech.LANG_AVAILABLE; }
    @JavascriptInterface public void speak(String text, String lang, float rate, float pitch, float volume) {
      if (!ttsReady || text == null) return;
      Locale l = Locale.forLanguageTag(lang == null || lang.isEmpty() ? "en" : lang);
      if (tts.isLanguageAvailable(l) >= TextToSpeech.LANG_AVAILABLE) tts.setLanguage(l);
      tts.setSpeechRate(Math.max(.3f, Math.min(4f, rate)));
      tts.setPitch(Math.max(.3f, Math.min(2f, pitch)));
      Bundle b = new Bundle();
      b.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volume)));
      tts.speak(text.substring(0, Math.min(400, text.length())), TextToSpeech.QUEUE_FLUSH, b, "jwt");
    }
    @JavascriptInterface public void hush() { if (ttsReady) tts.stop(); }
    @JavascriptInterface public void keepAwake(final boolean on) {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      } });
    }
    @JavascriptInterface public void bars(final String colour, final boolean light) {
      runOnUiThread(new Runnable() { @Override public void run() {
        try {
          int c = Color.parseColor(colour);
          getWindow().setStatusBarColor(c); getWindow().setNavigationBarColor(c);
          if (custom == null) getWindow().getDecorView().setSystemUiVisibility(light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0);
        } catch (IllegalArgumentException e) { /* keep the present colour */ }
      } });
    }
  }
}
