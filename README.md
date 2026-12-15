# VISITOR CONTROL

Besucher-, Ausweis- und Kontrollsystem von **Avdija IT & Digitalservice** (Firebase Spark, kostenlos).

- `/verwaltung/` – Verwaltung (Desktop): Übersicht, Personen/Akten, Besucherbuch, Zutrittssperren, Verstöße & Forderungen, Einsprüche, Maßnahmenkatalog, Berichte, Revisionsprotokoll, Benutzer, Einstellungen, Suche
- `/mobil/` – Diensthandy (PWA): Ausweisprüfung per Barcode-Scan oder Nummer, Verstoß erfassen (Katalog mit Beschreibung, Maßnahme und änderbarem Betrag), Besuchereinträge, Sperre melden, Personensuche, Tagesbericht

## Rollen
`admin` (alles), `verwaltung` (Verwaltung + Handy; alte Rolle `staff` gilt weiter), `kontrolle` (nur Handy, darf nur „Vorläufige Prüfung“ sperren).

## Dokumente
Alle PDFs und Ausweise tragen das Logo und einen **Code-128-Barcode** (kein QR-Code). Der Barcode enthält die Dokument- bzw. Ausweisnummer.

## Einrichtung
1. `js/config.js` enthält die Firebase-Konfiguration.
2. `firestore.rules` in Firebase → Firestore → Regeln einfügen und **veröffentlichen** (nach jedem Update erneut).
3. Benutzer: Firebase Auth (E-Mail `emp-de-xxxx@visitor-control.local`, Passwort = 6-stellige PIN) + Dokument `employees/{uid}` mit `no, name, role, active`.
4. GitHub Pages: Branch `main`, Ordner `/ (root)`.

## Hinweise
- Keine Backups, PDFs oder PINs in das öffentliche Repository hochladen.
- Personenbezogene Daten: auch im privaten Gebrauch kann die DSGVO gelten. Zahlungsaufforderungen brauchen eine echte rechtliche/vertragliche Grundlage.
- Getestet im Browser mit simuliertem Firebase; die Sicherheitsregeln wurden nicht gegen echtes Firebase geprüft – zuerst mit Testdaten arbeiten.
- Bei vorhandenen alten QR-Ausweisen: neu drucken (nur Barcode wird gelesen).
