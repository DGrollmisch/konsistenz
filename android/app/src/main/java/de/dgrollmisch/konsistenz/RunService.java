package de.dgrollmisch.konsistenz;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.PowerManager;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Zeichnet GPS-Punkte auf, auch bei ausgeschaltetem Bildschirm. Die Auswertung macht die App. */
public class RunService extends Service implements LocationListener {
    static volatile boolean active = false;
    private static final List<Location> POINTS = new ArrayList<>();
    private PowerManager.WakeLock lock;

    static String pointsSince(long t) {
        StringBuilder s = new StringBuilder("[");
        synchronized (POINTS) {
            for (Location l : POINTS) if (l.getTime() > t) {
                if (s.length() > 1) s.append(',');
                s.append(String.format(Locale.ROOT, "{\"lat\":%.6f,\"lon\":%.6f,\"t\":%d,\"acc\":%d}", l.getLatitude(), l.getLongitude(), l.getTime(), Math.round(l.getAccuracy())));
            }
        }
        return s.append(']').toString();
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        if (active) return START_NOT_STICKY;
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("run", "Laufaufzeichnung", NotificationManager.IMPORTANCE_LOW));
        Notification n = new Notification.Builder(this, "run").setSmallIcon(R.drawable.ic_fg).setContentTitle("Dein Lauf wird aufgezeichnet").setOngoing(true)
            .setContentIntent(PendingIntent.getActivity(this, 2, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(1, n);
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) { stopSelf(); return START_NOT_STICKY; }
        synchronized (POINTS) { POINTS.clear(); }
        active = true;
        lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "konsistenz:lauf");
        lock.acquire(6 * 3600 * 1000L);
        getSystemService(LocationManager.class).requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this);
        return START_NOT_STICKY;
    }

    @Override public void onLocationChanged(Location l) { synchronized (POINTS) { POINTS.add(l); } }
    @Override public void onProviderEnabled(String p) { }
    @Override public void onProviderDisabled(String p) { }
    @Override public void onStatusChanged(String p, int s, Bundle b) { }

    @Override public void onDestroy() {
        active = false;
        getSystemService(LocationManager.class).removeUpdates(this);
        if (lock != null && lock.isHeld()) lock.release();
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent i) { return null; }
}
