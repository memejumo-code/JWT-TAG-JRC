package android.hardware.biometrics;

import android.content.Context;
import android.content.DialogInterface;
import android.os.CancellationSignal;
import java.util.concurrent.Executor;

/** Only used to compile. Android 9 and newer have the real one, so this is never packed in the APK. */
public class BiometricPrompt {
  public static class Builder {
    public Builder(Context c) { }
    public Builder setTitle(CharSequence t) { return this; }
    public Builder setDescription(CharSequence t) { return this; }
    public Builder setNegativeButton(CharSequence t, Executor e, DialogInterface.OnClickListener l) { return this; }
    public BiometricPrompt build() { return null; }
  }
  public static class AuthenticationResult { }
  public abstract static class AuthenticationCallback {
    public void onAuthenticationError(int code, CharSequence text) { }
    public void onAuthenticationHelp(int code, CharSequence text) { }
    public void onAuthenticationSucceeded(AuthenticationResult r) { }
    public void onAuthenticationFailed() { }
  }
  public void authenticate(CancellationSignal s, Executor e, AuthenticationCallback c) { }
}
