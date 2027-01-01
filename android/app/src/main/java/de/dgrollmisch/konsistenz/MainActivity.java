package de.dgrollmisch.konsistenz;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Zeigt die Web-App und verbindet sie mit Widget, GPS-Dienst und Dateiauswahl. */
public class MainActivity extends Activity {
    private static final int SAVE = 1, PICK = 2, LOCATION = 3;
    private WebView web;
    private boolean failed;
    private String saveContent;
    private volatile String openExercise = "";
    private ValueCallback<Uri[]> picker;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        remember(getIntent());
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.bg));
        root.addView(web);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "KonsistenzNative");
        web.setWebViewClient(new WebViewClient() {
            // Die Brücke gibt es nur für die eigene App. Alles andere öffnet der normale Browser.
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(BuildConfig.START_URL)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) { }
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                failed = true;
                v.loadDataWithBaseURL(null, "<body style='background:#151517;color:#f4f1ee;font:18px sans-serif;padding:40px 24px'>Beim ersten Start braucht Konsistenz einmal Internet. Danach geht alles offline.<br><br>Verbinde dich und öffne die App noch einmal.", "text/html", "utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                boolean image = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image");
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(image ? "image/*" : "*/*"), PICK);
                return true;
            }
        });
        web.loadUrl(BuildConfig.START_URL);
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); remember(i); }

    private void remember(Intent i) {
        String ex = i == null ? null : i.getStringExtra("ex");
        if (ex != null) { openExercise = ex; i.removeExtra("ex"); }
    }

    @Override protected void onResume() {
        super.onResume();
        if (failed) { failed = false; web.loadUrl(BuildConfig.START_URL); }
        else web.evaluateJavascript("dispatchEvent(new Event('konsistenz-widget'))", null);
    }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.konsistenzBack && window.konsistenzBack())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == PICK && picker != null) { picker.onReceiveValue(uri == null ? null : new Uri[] {uri}); picker = null; }
        if (code == SAVE) {
            if (uri != null && saveContent != null) {
                try (OutputStream o = getContentResolver().openOutputStream(uri)) { o.write(saveContent.getBytes(StandardCharsets.UTF_8)); say("Gespeichert"); }
                catch (Exception e) { say("Speichern fehlgeschlagen: " + e.getMessage()); }
            }
            saveContent = null;
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code != LOCATION) return;
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) startForegroundService(new Intent(this, RunService.class));
        else say("Ohne genauen Standort kann der Lauf nicht aufgezeichnet werden.");
    }

    private void say(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    /** Wird aus js/native.js aufgerufen. */
    private final class Bridge {
        private final Data data = new Data(MainActivity.this);

        @JavascriptInterface public String pending() { return data.pending().toString(); }
        @JavascriptInterface public void ack(String ids) { try { data.ack(ids); } catch (Exception e) { android.util.Log.e("Konsistenz", "ack", e); } }
        @JavascriptInterface public void publish(String json) {
            try { data.publish(json); LogWidget.renderAll(getApplicationContext(), null); } catch (Exception e) { android.util.Log.e("Konsistenz", "publish", e); }
        }
        @JavascriptInterface public String takeOpen() { String ex = openExercise; openExercise = ""; return ex; }
        @JavascriptInterface public boolean pinWidget() {
            AppWidgetManager m = getSystemService(AppWidgetManager.class);
            return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(MainActivity.this, LogWidget.class), null, null);
        }
        @JavascriptInterface public void saveFile(String name, String mime, String content) {
            runOnUiThread(() -> {
                saveContent = content;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), SAVE);
            });
        }
        @JavascriptInterface public void runStart() {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) { startForegroundService(new Intent(MainActivity.this, RunService.class)); return; }
                String[] p = {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION};
                if (Build.VERSION.SDK_INT >= 33) p = new String[] {p[0], p[1], Manifest.permission.POST_NOTIFICATIONS};
                requestPermissions(p, LOCATION);
            });
        }
        @JavascriptInterface public void runStop() { stopService(new Intent(MainActivity.this, RunService.class)); }
        @JavascriptInterface public boolean runActive() { return RunService.active; }
        @JavascriptInterface public String runPoints(String since) { return RunService.pointsSince(Long.parseLong(since)); }
    }
}
