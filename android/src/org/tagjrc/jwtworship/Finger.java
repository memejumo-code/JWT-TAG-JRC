package org.tagjrc.jwtworship;

import android.app.Activity;
import android.content.Context;
import android.content.DialogInterface;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.fingerprint.FingerprintManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import java.util.concurrent.Executor;

/** Asks the phone to check the fingerprint. The phone only answers yes or no; the app never sees the fingerprint. */
@SuppressWarnings({"deprecation", "MissingPermission"})
class Finger {
  interface Reply { void yes(); void no(String why); }
  private CancellationSignal now;

  /** "ok", "none" when no finger is saved on the phone, "no" when the phone has no reader. */
  static String state(Context c) {
    try {
      if (Build.VERSION.SDK_INT >= 29) {
        Object m = c.getSystemService("biometric");
        int r = (Integer) Class.forName("android.hardware.biometrics.BiometricManager").getMethod("canAuthenticate").invoke(m);
        return r == 0 ? "ok" : r == 11 ? "none" : "no";
      }
      FingerprintManager f = (FingerprintManager) c.getSystemService(Context.FINGERPRINT_SERVICE);
      return f == null || !f.isHardwareDetected() ? "no" : f.hasEnrolledFingerprints() ? "ok" : "none";
    } catch (Exception e) { return "no"; }
  }

  void stop() { CancellationSignal s = now; now = null; if (s != null) s.cancel(); }

  void ask(Activity a, Reply r) {
    stop();
    CancellationSignal s = now = new CancellationSignal();
    try { if (Build.VERSION.SDK_INT >= 28) New.ask(a, s, r); else Old.ask(a, s, r); }
    catch (Exception e) { r.no("The fingerprint reader did not answer. Use your PIN."); }
  }

  /** Android 9 and newer: the phone shows its own fingerprint window. */
  static class New {
    static void ask(Activity a, CancellationSignal s, final Reply r) {
      final Handler h = new Handler(Looper.getMainLooper());
      Executor e = new Executor() { @Override public void execute(Runnable x) { h.post(x); } };
      new BiometricPrompt.Builder(a).setTitle("Open JWT Hub").setDescription("Use your fingerprint")
        .setNegativeButton("Use PIN", e, new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { r.no(""); } })
        .build().authenticate(s, e, new BiometricPrompt.AuthenticationCallback() {
          @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult x) { r.yes(); }
          /* 5 and 10 are "closed", 13 is the Use PIN button */
          @Override public void onAuthenticationError(int code, CharSequence t) { r.no(code == 5 || code == 10 || code == 13 || t == null ? "" : t.toString()); }
        });
    }
  }

  /** Android 6 to 8: the lock screen itself says "touch the reader". */
  static class Old {
    static void ask(Activity a, CancellationSignal s, final Reply r) {
      ((FingerprintManager) a.getSystemService(Context.FINGERPRINT_SERVICE)).authenticate(null, s, 0, new FingerprintManager.AuthenticationCallback() {
        @Override public void onAuthenticationSucceeded(FingerprintManager.AuthenticationResult x) { r.yes(); }
        @Override public void onAuthenticationFailed() { r.no("That finger was not recognised. Try again."); }
        @Override public void onAuthenticationError(int code, CharSequence t) { r.no(code == 5 || t == null ? "" : t.toString()); }
      }, null);
    }
  }
}
