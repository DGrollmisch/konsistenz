package de.dgrollmisch.konsistenz;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Gemeinsamer Speicher von Widget und App. Einträge bleiben in "pending", bis die App sie bestätigt hat. */
final class Data {
    private static final String DEFAULTS = "{\"exercises\":["
        + ex("pushup", "Liegestütze", "reps", null, 8, 0, 1) + ","
        + ex("db_row", "Rudern mit einer Hantel", "reps", "dumbbell", 8, 5, 1) + ","
        + ex("db_curl", "Bizeps-Curls", "reps", "dumbbell", 8, 5, 2) + ","
        + ex("kb_goblet", "Goblet Squat", "reps", "kettlebell", 8, 12, 1) + ","
        + ex("plank", "Unterarmstütz", "secs", null, 30, 0, 1) + "]}";

    private static String ex(String id, String name, String metric, String load, int value, int kg, int n) {
        return "{\"id\":\"" + id + "\",\"name\":\"" + name + "\",\"metric\":\"" + metric + "\",\"load\":" + (load == null ? "null" : "\"" + load + "\"")
            + ",\"value\":" + value + ",\"kg\":" + kg + ",\"weights\":[],\"n\":" + n + "}";
    }

    private final SharedPreferences p;

    Data(Context c) { p = c.getSharedPreferences("widget", Context.MODE_PRIVATE); }

    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date()); }

    private JSONObject config() {
        try {
            JSONObject o = new JSONObject(p.getString("config", DEFAULTS));
            if (o.getJSONArray("exercises").length() > 0) return o;
        } catch (JSONException ignored) { }
        try { return new JSONObject(DEFAULTS); } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    JSONArray pending() {
        try { return new JSONArray(p.getString("pending", "[]")); } catch (JSONException e) { return new JSONArray(); }
    }

    /** Neue Übungsliste aus der App. Im Widget eingestellte Werte gelten nur bis dahin. */
    void publish(String json) throws JSONException {
        synchronized (Data.class) {
            new JSONObject(json).getJSONArray("exercises");
            String current = exercise().optString("id");
            p.edit().putString("config", json).commit();
            JSONArray list = config().optJSONArray("exercises");
            int index = 0;
            for (int i = 0; i < list.length(); i++) if (current.equals(list.optJSONObject(i).optString("id"))) index = i;
            p.edit().putInt("index", index).commit();
        }
    }

    JSONObject exercise() {
        JSONArray list = config().optJSONArray("exercises");
        return list.optJSONObject(Math.floorMod(p.getInt("index", 0), list.length()));
    }

    void move(int by) {
        synchronized (Data.class) {
            int n = config().optJSONArray("exercises").length();
            p.edit().putInt("index", Math.floorMod(p.getInt("index", 0) + by, n)).commit();
        }
    }

    private void patch(String key, double value) throws JSONException {
        JSONObject c = config();
        JSONArray list = c.getJSONArray("exercises");
        list.getJSONObject(Math.floorMod(p.getInt("index", 0), list.length())).put(key, value);
        p.edit().putString("config", c.toString()).commit();
    }

    void changeValue(int dir) throws JSONException {
        synchronized (Data.class) {
            JSONObject e = exercise();
            int step = "secs".equals(e.optString("metric")) ? 5 : 1;
            patch("value", Math.max(1, e.optInt("value", 10) + dir * step));
        }
    }

    void changeKg(int dir) throws JSONException {
        synchronized (Data.class) {
            JSONObject e = exercise();
            double kg = e.optDouble("kg", 0), best = kg;
            JSONArray w = e.optJSONArray("weights");
            if (w != null && w.length() > 0) {
                for (int i = 0; i < w.length(); i++) {
                    double x = w.optDouble(i);
                    if (dir > 0 && x > kg && (best == kg || x < best)) best = x;
                    if (dir < 0 && x < kg && (best == kg || x > best)) best = x;
                }
            } else best = Math.max(0, kg + dir * ("kettlebell".equals(e.optString("load")) ? 2 : 1));
            patch("kg", best);
        }
    }

    void log() throws JSONException {
        synchronized (Data.class) {
            JSONObject e = exercise();
            JSONArray list = pending();
            list.put(new JSONObject().put("id", UUID.randomUUID().toString()).put("ts", System.currentTimeMillis())
                .put("ex", e.getString("id")).put("value", e.getInt("value")).put("kg", e.isNull("load") ? 0 : e.optDouble("kg", 0))
                .put("date", today()));
            p.edit().putString("pending", list.toString()).commit();
        }
    }

    boolean canUndo() {
        JSONArray l = pending();
        return l.length() > 0 && System.currentTimeMillis() - l.optJSONObject(l.length() - 1).optLong("ts") < 600000;
    }

    void undo() {
        synchronized (Data.class) {
            if (!canUndo()) return;
            JSONArray l = pending();
            l.remove(l.length() - 1);
            p.edit().putString("pending", l.toString()).commit();
        }
    }

    void ack(String ids) throws JSONException {
        synchronized (Data.class) {
            JSONArray done = new JSONArray(ids), rest = new JSONArray(), all = pending();
            Set<String> set = new HashSet<>();
            for (int i = 0; i < done.length(); i++) set.add(done.getString(i));
            for (int i = 0; i < all.length(); i++) if (!set.contains(all.getJSONObject(i).getString("id"))) rest.put(all.get(i));
            p.edit().putString("pending", rest.toString()).commit();
        }
    }

    /** Sätze dieser Übung heute: Stand aus der App plus noch nicht abgeholte. */
    int doneToday(JSONObject e) {
        int n = today().equals(config().optString("today")) ? e.optInt("done", 0) : 0;
        JSONArray l = pending();
        for (int i = 0; i < l.length(); i++) {
            JSONObject s = l.optJSONObject(i);
            if (today().equals(s.optString("date")) && e.optString("id").equals(s.optString("ex"))) n++;
        }
        return n;
    }

    int flip(String key) {
        int v = 1 - p.getInt(key, 0);
        p.edit().putInt(key, v).commit();
        return v;
    }
    int flipped(String key) { return p.getInt(key, 0); }
}
