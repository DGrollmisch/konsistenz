package de.dgrollmisch.konsistenz;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffColorFilter;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.io.IOException;
import java.io.InputStream;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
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

    private static int mix(float h) {
        int a = 0xdcc7bb, b = 0xdc3b2f, r = 0;
        for (int s = 0; s <= 16; s += 8) r |= Math.round(((a >> s) & 255) + h * (((b >> s) & 255) - ((a >> s) & 255))) << s;
        return 0xff000000 | r;
    }

    /** Dieselbe Muskelfigur wie in der App, aus einer Maske je Muskel zusammengesetzt. */
    private static Bitmap body(Context c, String view, Map<String, Float> heat) {
        Bitmap out = Bitmap.createBitmap(180, 360, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG);
        try {
            for (String f : c.getAssets().list("body")) {
                if (!f.startsWith("m_" + view)) continue;
                String muscle = f.substring(view.length() + 3, f.length() - 4);
                int color = muscle.equals("x") ? 0xffc2ab9e : muscle.equals("haar") ? 0xff4b3f3a : mix(heat.getOrDefault(muscle, 0f));
                p.setColorFilter(new PorterDuffColorFilter(color, PorterDuff.Mode.SRC_IN));
                canvas.drawBitmap(asset(c, "body/" + f), 0, 0, p);
            }
        } catch (IOException e) { android.util.Log.e("Konsistenz", "Figur", e); }
        return Bitmap.createBitmap(out, 14, 20, 152, 328);
    }

    private static String side(JSONObject ex) {
        JSONObject m = ex.optJSONObject("m");
        String best = "";
        double v = 0;
        if (m != null) for (java.util.Iterator<String> i = m.keys(); i.hasNext(); ) { String k = i.next(); if (m.optDouble(k) > v) { v = m.optDouble(k); best = k; } }
        return Arrays.asList("schulter_h", "trizeps", "trapez", "ruecken_o", "ruecken_u", "gesaess", "beinbeuger", "waden").contains(best) ? "back" : "front";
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
        boolean tall = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 200) >= 140, wide = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 320) >= 300;

        v.setViewVisibility(R.id.body, wide ? View.VISIBLE : View.GONE);
        if (wide) v.setImageViewBitmap(R.id.body, body(c, side(e), d.heat()));
        Bitmap art = asset(c, "ex/" + e.optString("id") + ".png");
        int artId = face == 0 ? R.id.art0 : R.id.art1;
        v.setViewVisibility(artId, art == null ? View.GONE : View.VISIBLE);
        if (art != null) v.setImageViewBitmap(artId, art);
        v.setTextViewText(face == 0 ? R.id.name0 : R.id.name1, name.replaceAll("(?<=\\p{Ll}{4})(drücken|heben|stütze|curls|schritte|strecken|beuge|stütz)", "\u00AD$1"));
        v.setDisplayedChild(R.id.flip, face);
        v.setTextViewText(R.id.value, String.valueOf(e.optInt("value")));
        v.setTextViewTextSize(R.id.value, TypedValue.COMPLEX_UNIT_SP, tall ? 32 : 24);
        v.setTextViewText(R.id.unit, secs ? "Sekunden" : "Wdh.");
        v.setViewVisibility(R.id.kgrow, loaded ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.kg, kg(e.optDouble("kg", 0)) + " kg");
        v.setTextViewTextSize(R.id.kg, TypedValue.COMPLEX_UNIT_SP, tall ? 18 : 15);
        v.setContentDescription(R.id.go, name + " eintragen");
        if (cheer != null) v.setTextViewText(R.id.gocheer, cheer);
        v.setDisplayedChild(R.id.goflip, cheer != null ? 1 : 0);
        v.setViewVisibility(R.id.undo, d.canUndo() ? View.VISIBLE : View.GONE);

        tap(c, v, R.id.prev, "prev"); tap(c, v, R.id.next, "next");
        tap(c, v, R.id.minus, "minus"); tap(c, v, R.id.plus, "plus");
        tap(c, v, R.id.kgminus, "kgminus"); tap(c, v, R.id.kgplus, "kgplus");
        tap(c, v, R.id.go, "log"); tap(c, v, R.id.undo, "undo");
        PendingIntent open = PendingIntent.getActivity(c, 1, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.body, open);
        v.setOnClickPendingIntent(R.id.flip, open);
        m.updateAppWidget(id, v);
    }
}
