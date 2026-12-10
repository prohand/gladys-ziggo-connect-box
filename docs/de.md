# Ziggo Connect Box

Verfolgen Sie Ihre Ziggo Connect Box (Compal CH7465LG, auch von UPC vertrieben) in Gladys: die mit Ihrem Netzwerk verbundenen Geräte, ihre Anwesenheit, den Zustand der Box und eine Neustart-Taste. Alles bleibt im Heimnetz: Die Integration spricht direkt mit der Box, nie über das Internet.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Ziggo Connect Box** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** der Integration:

- **Adresse der Box**: die IP-Adresse der Box, `192.168.178.1` bei Ziggo (`192.168.0.1` bei den meisten UPC-Boxen). Es ist die Adresse, die Sie im Browser eingeben, um die Box zu öffnen.
- **Admin-Passwort**: das Passwort der Weboberfläche der Box, auf dem Etikett unter der Box, sofern Sie es nicht geändert haben.
- **Passwort als SHA-256 senden**: ausgeschaltet lassen; nur aktivieren, wenn die Box ein sicher richtiges Passwort ablehnt (manche neuere Firmware erwartet es gehasht).
- **Aktualisierungsintervall**: wie oft die Box ausgelesen wird (standardmäßig 60 Sekunden).
- **Abwesenheitsverzögerung**: wie lange ein Gerät fehlen muss, bevor es als weg gilt (standardmäßig 180 Sekunden, wie bei Home Assistant). Telefone im Standby verlassen kurz das WLAN: Eine zu kurze Verzögerung lässt sie kommen und gehen.

Speichern Sie und klicken Sie dann auf **Verbindung testen**: Die Meldung nennt die Anzahl der Geräte im Netzwerk.

Die Box erlaubt **nur eine Admin-Sitzung gleichzeitig**. Die Integration meldet sich bei jedem Auslesen an und wieder ab, Sie können die Weboberfläche also weiterhin öffnen; fällt ein Auslesen in Ihre Sitzung, schlägt es einmal fehl („Jemand ist angemeldet“) und funktioniert wieder, sobald Sie sich abmelden.

## Geräte

Im Reiter **Entdecken**:

- **Ziggo Connect Box**: Anzahl der verbundenen Geräte (gesamt, WLAN, Kabel), Temperatur der Box und des Tuners, Laufzeit, gesperrte Downstream- und Upstream-Kanäle.
- **Ein Gerät pro Netzwerk-Client** (Telefon, Laptop, Fernseher…), benannt nach seinem Hostnamen oder seiner MAC-Adresse, mit einem Anwesenheitssensor **Verbunden**: 1 im Netzwerk, 0 nach der Abwesenheitsverzögerung. Fügen Sie die Telefone der Familie hinzu, um zu wissen, wer zu Hause ist.

Die Geräte werden über ihre MAC-Adresse erkannt: Sie können sie in Gladys gefahrlos umbenennen.

## Szenen und Dashboards

Auslöser:

- **Gerät mit dem Netzwerk verbunden** / **Gerät hat das Netzwerk verlassen**: Filter auf ein Gerät und die Verbindung (WLAN, Kabel). Variablen: Name, MAC-Adresse, IP-Adresse, Verbindung.
- **Neues Gerät im Netzwerk**: Ein nie gesehenes Gerät ist beigetreten, praktisch, um Eindringlinge zu erkennen.
- **Internetzugang geändert**: Die Box hat ihren Internetzugang verloren oder wiedererlangt (Filter online/offline).
- **Box nicht erreichbar**: Die Integration kann die Box nicht mehr auslesen (aus, Neustart, falsches Passwort).

Aktionen:

- **Connect Box aktualisieren**: liest die Box sofort aus; Ausgaben: Anzahl der verbundenen Geräte und Internetzugang.
- **Ist ein Gerät verbunden?**: Ausgaben: ob das gewählte Gerät im Netzwerk ist, sein Name und seine IP-Adresse.
- **Connect Box neu starten**: startet die Box neu (das Netzwerk ist einige Minuten unterbrochen).

Dashboard-Widget **Connect Box**: Anzahl der Geräte, Temperatur, Laufzeit, Liste der verbundenen Geräte, Internetzugang und Kanäle, mit den Tasten **Aktualisieren** und **Box neu starten** (der Neustart fragt nach einer Bestätigung).

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-ziggo-connect-box/issues).
