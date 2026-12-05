# VISITOR CONTROL (kostenlose Privatversion)

Verwaltung: `/verwaltung/` · Diensthandy: `/mobil/`
Technik: HTML/JavaScript, Firebase Auth + Firestore im Spark-Tarif (ohne Zahlungsmethode). Keine Installation, kein Build.

## Einrichtung
1. console.firebase.google.com > Projekt erstellen (Spark-Tarif, nicht upgraden).
2. Authentication > Anmeldemethode > "E-Mail/Passwort" aktivieren.
3. Firestore Database erstellen (Standort Europa, Produktionsmodus).
4. Firestore > Regeln: Inhalt von `firestore.rules` einfügen > Veröffentlichen.
5. Projekteinstellungen > Web-App hinzufügen > Werte in `js/config.js` eintragen.
6. Ersten Administrator anlegen:
   - Authentication > Nutzer hinzufügen: E-Mail `emp-de-7k42@visitor-control.local`, Passwort = 6-stellige PIN (nicht 123456).
   - Die "User-UID" kopieren.
   - Firestore > Sammlung `employees` > Dokument-ID = UID, Felder:
     `no` (string) `EMP-DE-7K42`, `name` (string), `role` (string) `admin`, `active` (boolean) `true`.

## Veröffentlichen (GitHub Pages)
Settings > Pages > "Deploy from a branch" > `main`, Ordner `/ (root)` > Save.
Die Werte in `js/config.js` sind dafür vorgesehen, öffentlich zu sein; der Schutz kommt aus den Regeln.
Niemals Personendaten, Backups oder PINs ins Repository laden.

## Erste Schritte
Anmelden > Katalog > "6 Beispiele laden" > Personen > "Neue Person".
Beim Anlegen entstehen 3 PDFs: im Browser "mehrere Downloads" erlauben.
PDFs mit 100 % / "Tatsächliche Größe" drucken, sonst stimmen Falz- und Lochmarken nicht.

## Einschränkungen gegenüber dem Master-Prompt
- Keine Cloud Functions: Nummern vergibt der Browser per Transaktion; die Regeln erlauben nur +1.
- Kein Firebase Storage: Fotos und Unterschriften liegen verkleinert in Firestore.
- PDFs werden nicht archiviert, sondern aus den gespeicherten Daten neu erzeugt.
  Nach Änderung der Stammdaten zeigt ein Neudruck die neuen Stammdaten.
- Brute-Force-Schutz nur durch die Drosselung von Firebase; keine eigene Kontosperre,
  Fehlversuche werden nicht protokolliert. Eine 6-stellige PIN ist schwach.
- Änderungsprotokoll schreibt die App selbst. Ein angemeldeter, technisch versierter Mitarbeiter
  könnte die App umgehen. Der Projektinhaber kann in der Konsole alles ändern.
- Nur 2 Rollen. Nicht enthalten: PIN ändern, Logo-Upload, Löschfristen, automatische Backups,
  Wiederherstellung, Offline-Modus.
- Datensicherung: nur manueller JSON-Export (enthält Unterschriften, sicher aufbewahren).

## Teststand
Getestet in Chromium mit NACHGEBILDETER Datenbank: Login, falsche PIN, Katalog, Person anlegen,
Sperren/Aufheben, mobile Statusprüfung, Verstoß mit Verweigerung, Einspruch, alle Protokolle,
Mitarbeiter anlegen, Suche.
NICHT getestet: echtes Firebase, firestore.rules, Rolle "Mitarbeiter", echte QR-/Barcode-Erzeugung,
Kamera-Scan, Bibliotheken vom CDN, Ausweislayout im Druck, Falzmarken auf Papier.
