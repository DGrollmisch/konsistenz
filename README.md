# Konsistenz

Krafttraining und Laufen festhalten. Web-App ohne Build-Schritt, dazu eine Android-App mit Widget.

- Warum es so gebaut ist: [docs/STRATEGIE.md](docs/STRATEGIE.md)
- Lokal starten: `npm start`, dann http://localhost:8137
- Tests: `npm test`
- Bei jeder Änderung an der Web-App `VERSION` in `sw.js` erhöhen, sonst behalten Geräte die alte Fassung.
- APK bauen: in `android/` `gradlew assembleRelease`, mit `JAVA_HOME` auf das JDK von Android Studio

Trainingsdaten und API-Schlüssel gehören nicht in dieses öffentliche Repository.
