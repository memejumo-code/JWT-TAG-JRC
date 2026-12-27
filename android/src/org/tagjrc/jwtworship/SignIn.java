package org.tagjrc.jwtworship;

import android.app.Activity;
import android.os.CancellationSignal;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.concurrent.Executor;

/** Google's own account window, opened over the app. No browser and no web address. */
class SignIn {
  interface Reply {
    void token(String t);
    void closed();
    /** This phone cannot show the window: use the browser instead. */
    void cannot(String why);
  }
  /** The JWT website client. The token is made for it, so Firebase accepts it as it does on the website. */
  static final String CLIENT = "436838229049-r2aspr48mammkh4h9bojgqses8parbiu.apps.googleusercontent.com";

  static void ask(final Activity a, String nonce, CancellationSignal stop, final Reply r) {
    try {
      GetCredentialRequest q = new GetCredentialRequest.Builder()
        .addCredentialOption(new GetSignInWithGoogleOption.Builder(CLIENT).setNonce(nonce).build()).build();
      Executor here = new Executor() { @Override public void execute(Runnable x) { a.runOnUiThread(x); } };
      CredentialManager.create(a).getCredentialAsync(a, q, stop, here, new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
        @Override public void onResult(GetCredentialResponse x) {
          Credential c = x.getCredential();
          try {
            if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) { r.token(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken()); return; }
          } catch (RuntimeException e) { /* told below */ }
          r.cannot("answer");
        }
        @Override public void onError(GetCredentialException e) {
          String m = String.valueOf(e.getMessage());
          /* [16] is Google refusing the request, although it comes as a cancellation */
          if (e instanceof GetCredentialCancellationException && !m.contains("[16]")) r.closed(); else r.cannot(e.getClass().getSimpleName() + " " + m);
        }
      });
    } catch (RuntimeException e) { r.cannot(e.getClass().getSimpleName()); }
    catch (LinkageError e) { r.cannot("library"); }
  }
}
