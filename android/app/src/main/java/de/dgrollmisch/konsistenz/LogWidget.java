package de.dgrollmisch.konsistenz;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.io.IOException;
import java.io.InputStream;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;
import org.json.JSONObject;

public class LogWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) render(c, m, id, null); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { render(c, m, id, null); }

    static void renderAll(Context c, String cheer) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, LogWidget.class))) render(c, m, id, cheer);
    }

    static String kg(double v) { return new DecimalFormat("0.##", DecimalFormatSymbols.getInstance(Locale.GERMANY)).format(v); }

    private static Bitmap asset(Context c, String path) {
        try (InputStream in = c.getAssets().open(path)) { return BitmapFactory.decodeStream(in); } catch (IOException e) { return null; }
    }

    private static void tap(Context c, RemoteViews v, int view, String action) {
        Intent i = new Intent(c, WidgetTap.class).setAction(action);
        v.setOnClickPendingIntent(view, PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    private static void render(Context c, AppWidgetManager m, int id, String cheer) {
        Data d = new Data(c);
        JSONObject e = d.exercise();
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        boolean loaded = !e.isNull("load"), secs = "secs".equals(e.optString("metric"));
        String name = e.optString("name");
        int face = d.flipped("face");
        Bundle o = m.getAppWidgetOptions(id);
        boolean tall = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 200) >= 140;

        Bitmap art = asset(c, "ex/" + e.optString("id") + ".png");
        int artId = face == 0 ? R.id.art0 : R.id.art1;
        v.setViewVisibility(artId, art == null ? View.GONE : View.VISIBLE);
        if (art != null) v.setImageViewBitmap(artId, art);
        v.setTextViewText(face == 0 ? R.id.name0 : R.id.name1, name.replaceAll("(?<=\\p{Ll}{4})(drücken|heben|stütze|curls|schritte|strecken|beuge|stütz)", "\u00AD$1"));
        int done = d.doneToday(e);
        v.setTextViewText(face == 0 ? R.id.done0 : R.id.done1, done == 0 ? "heute noch nicht" : done == 1 ? "heute 1 Satz" : "heute " + done + " Sätze");
        v.setDisplayedChild(R.id.flip, face);
        v.setTextViewText(R.id.value, String.valueOf(e.optInt("value")));
        v.setTextViewTextSize(R.id.value, TypedValue.COMPLEX_UNIT_SP, tall ? 32 : 24);
        v.setTextViewText(R.id.unit, secs ? "Sekunden" : "Wdh.");
        v.setViewVisibility(R.id.kgrow, loaded ? View.VISIBLE : View.GONE);
        boolean pair = e.optInt("n", 1) == 2;
        v.setTextViewText(R.id.kg, (pair ? "2 × " : "") + kg(e.optDouble("kg", 0)) + " kg");
        v.setTextViewTextSize(R.id.kg, TypedValue.COMPLEX_UNIT_SP, tall ? 18 : 15);
        v.setContentDescription(R.id.go, name + " eintragen");
        if (cheer != null) v.setTextViewText(R.id.gocheer, cheer);
        v.setDisplayedChild(R.id.goflip, cheer != null ? 1 : 0);
        v.setViewVisibility(R.id.undo, d.canUndo() ? View.VISIBLE : View.GONE);

        tap(c, v, R.id.prev, "prev"); tap(c, v, R.id.next, "next");
        tap(c, v, R.id.minus, "minus"); tap(c, v, R.id.plus, "plus");
        tap(c, v, R.id.kgminus, "kgminus"); tap(c, v, R.id.kgplus, "kgplus");
        tap(c, v, R.id.go, "log"); tap(c, v, R.id.undo, "undo");
        // Bild oder Name öffnet die Anleitung genau dieser Übung
        Intent guide = new Intent(c, MainActivity.class).putExtra("ex", e.optString("id"));
        PendingIntent open = PendingIntent.getActivity(c, 1, guide, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.flip, open);
        m.updateAppWidget(id, v);
    }
}
