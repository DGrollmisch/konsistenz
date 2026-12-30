package de.dgrollmisch.konsistenz;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.os.Bundle;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.RelativeSizeSpan;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.List;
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

    private static int color(String g) {
        switch (g) {
            case "brust": return 0xffe5484d;
            case "ruecken": return 0xff3987e5;
            case "beine": return 0xffc98500;
            case "arme": return 0xff8f6be8;
            case "schulter": return 0xffe0672a;
            default: return 0xff199e70;
        }
    }
    private static int button(String g) {
        switch (g) {
            case "brust": return R.drawable.go_brust;
            case "ruecken": return R.drawable.go_ruecken;
            case "beine": return R.drawable.go_beine;
            case "arme": return R.drawable.go_arme;
            case "schulter": return R.drawable.go_schulter;
            default: return R.drawable.go_bauch;
        }
    }

    /** Dieselbe Langhantel wie in der App: jeder Satz von heute ist eine Scheibe. */
    private static Bitmap barbell(List<String> plates) {
        int w = 480, h = 96;
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0xff79849a);
        c.drawRoundRect(8, h / 2f - 4, w - 8, h / 2f + 4, 4, 4, p);
        p.setColor(0xffa9b1c0);
        for (int d = -1; d <= 1; d += 2) c.drawRoundRect(w / 2f + d * 40 - 5, h / 2f - 16, w / 2f + d * 40 + 5, h / 2f + 16, 4, 4, p);
        int from = Math.max(0, plates.size() - 15), n = plates.size() - from;
        float pw = Math.min(20, 180f / Math.max(1, n));
        for (int i = 0; i < n; i++) {
            p.setColor(color(plates.get(from + i)));
            for (int d = -1; d <= 1; d += 2) {
                float x = w / 2f + d * (50 + i * pw) - (d < 0 ? pw - 3 : 0);
                c.drawRoundRect(x, 5, x + pw - 3, h - 5, 6, 6, p);
            }
        }
        return b;
    }

    private static void tap(Context c, RemoteViews v, int view, String action) {
        Intent i = new Intent(c, WidgetTap.class).setAction(action);
        v.setOnClickPendingIntent(view, PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    private static void render(Context c, AppWidgetManager m, int id, String cheer) {
        Data d = new Data(c);
        JSONObject e = d.exercise();
        List<String> plates = d.plates();
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        boolean loaded = !e.isNull("load"), secs = "secs".equals(e.optString("metric"));
        String group = e.optString("group"), name = e.optString("name");
        int face = d.flipped("face");

        // Bei flacher Größe fehlt der Platz für Hantel und große Schrift, dann bleibt der kompakte Eintrager
        boolean tall = m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 200) >= 150;
        String emoji = e.optString("emoji");
        SpannableString label = new SpannableString(emoji + "\n" + name.replaceAll("(?<=\\p{Ll}{4})(drücken|heben|stütze|curls|schritte)", "\u00AD$1"));
        label.setSpan(new RelativeSizeSpan(tall ? 2.5f : 1.3f), 0, emoji.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        v.setTextViewText(face == 0 ? R.id.name0 : R.id.name1, label);
        v.setTextViewTextSize(R.id.value, TypedValue.COMPLEX_UNIT_SP, tall ? 38 : 24);
        v.setTextViewTextSize(R.id.kg, TypedValue.COMPLEX_UNIT_SP, tall ? 19 : 15);
        for (int a : new int[] {R.id.prev, R.id.next}) v.setTextViewTextSize(a, TypedValue.COMPLEX_UNIT_SP, tall ? 20 : 13);
        v.setViewVisibility(R.id.ring, tall ? View.VISIBLE : View.GONE);
        v.setDisplayedChild(R.id.flip, face);
        v.setTextViewText(R.id.value, String.valueOf(e.optInt("value")));
        v.setTextViewText(R.id.unit, secs ? "Sek." : "Wdh.");
        v.setViewVisibility(R.id.kgrow, loaded ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.kg, kg(e.optDouble("kg", 0)) + " kg");
        v.setInt(R.id.go, "setBackgroundResource", button(group));
        v.setContentDescription(R.id.go, name + " eintragen");
        if (cheer != null) v.setTextViewText(R.id.gocheer, cheer);
        v.setDisplayedChild(R.id.goflip, cheer != null ? 1 : 0);

        v.setViewVisibility(R.id.strip, tall ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.count, plates.size() == 1 ? "1 Satz" : plates.size() + " Sätze");
        v.setImageViewBitmap(R.id.bar, barbell(plates));
        v.setViewVisibility(R.id.undo, d.canUndo() ? View.VISIBLE : View.INVISIBLE);

        tap(c, v, R.id.prev, "prev"); tap(c, v, R.id.next, "next");
        tap(c, v, R.id.minus, "minus"); tap(c, v, R.id.plus, "plus");
        tap(c, v, R.id.kgminus, "kgminus"); tap(c, v, R.id.kgplus, "kgplus");
        tap(c, v, R.id.go, "log"); tap(c, v, R.id.undo, "undo");
        PendingIntent open = PendingIntent.getActivity(c, 1, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.bar, open);
        v.setOnClickPendingIntent(R.id.count, open);
        v.setOnClickPendingIntent(R.id.flip, open);
        m.updateAppWidget(id, v);
    }
}
