package de.dgrollmisch.konsistenz;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import org.json.JSONException;
import org.json.JSONObject;

/** Verarbeitet die Knöpfe im Widget. */
public class WidgetTap extends BroadcastReceiver {
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final String[] CHEERS = {"Stark!", "Sitzt!", "Weiter so!", "Läuft!", "Sauber!", "Boom!"};
    private static Runnable reset;

    @Override public void onReceive(Context context, Intent intent) {
        Context c = context.getApplicationContext();
        Data d = new Data(c);
        String cheer = null;
        try {
            switch (String.valueOf(intent.getAction())) {
                case "prev": d.move(-1); d.flip("face"); break;
                case "next": d.move(1); d.flip("face"); break;
                case "minus": d.changeValue(-1); break;
                case "plus": d.changeValue(1); break;
                case "kgminus": d.changeKg(-1); break;
                case "kgplus": d.changeKg(1); break;
                case "undo": d.undo(); break;
                case "log":
                    JSONObject e = d.exercise();
                    d.log();
                    cheer = "+" + e.optInt("value") + ("secs".equals(e.optString("metric")) ? " s" : "") + "\n" + CHEERS[(int) (System.currentTimeMillis() % CHEERS.length)];
                    c.getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(35, VibrationEffect.DEFAULT_AMPLITUDE));
                    break;
                default: return;
            }
        } catch (JSONException ex) { android.util.Log.e("Konsistenz", "Widget", ex); }
        if (reset != null) MAIN.removeCallbacks(reset);
        LogWidget.renderAll(c, cheer);
        if (cheer != null) {
            // Jubel kurz stehen lassen, dann zurück zum Knopf
            PendingResult r = goAsync();
            MAIN.postDelayed(r::finish, 1600);
            reset = () -> LogWidget.renderAll(c, null);
            MAIN.postDelayed(reset, 1300);
        }
    }
}
