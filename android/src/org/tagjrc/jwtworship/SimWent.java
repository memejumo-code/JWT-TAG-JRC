package org.tagjrc.jwtworship;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Hears from the phone itself how far an SMS of JWT has come. No other app may call it. */
public class SimWent extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) { String id = i.getStringExtra("id"); if (id != null) Sim.word(c, id, i.getBooleanExtra("got", false), getResultCode()); }
}
