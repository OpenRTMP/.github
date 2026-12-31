# Dependency-Bots: Renovate und Dependabot

Stand: 2026-12-22.

Gilt für alle Repositories der Accounts **AlexanderWagnerDev** und **OpenRTMP**, die eine Renovate-
oder Dependabot-Konfiguration besitzen.

## 1. Aufgabenverteilung

|            | Version-Updates                         | Security-Updates |
| ---------- | --------------------------------------- | ---------------- |
| Dependabot | **aus** (`open-pull-requests-limit: 0`) | **an**           |
| Renovate   | **an**                                  | **an**           |

Beide Bots bleiben installiert. Dependabot ist nur für Security zuständig. Renovate macht reguläre
Version-Updates und zusätzlich Security-Updates über GitHub-Vulnerability-Alerts und OSV. Die
Überschneidung bei CVEs ist gewollt; doppelte Security-PRs werden nicht pauschal geschlossen.

Dependabot liest `.github/dependabot.yml` **nur vom Default-Branch**. Einträge mit `target-branch`
ändern daran nichts. Dependabot-Security-Updates werden von GitHub ausgelöst, nicht durch
`renovate.json`.

## 2. Konfiguration pro Repository

Die Renovate-Policy steht vollständig in der `renovate.json` jedes Repositories. Es gibt kein
zentrales Preset und keine Abhängigkeit von `OpenRTMP/.github`.

Jede `renovate.json` bindet nur die eingebauten Presets ein:

```json
{
  "extends": ["config:recommended", "helpers:pinGitHubActionDigests"]
}
```

Die Basispolicy (Cooldown, Automerge aus, Digest-/Pin-/Pre-1.0-/Prerelease-Guards,
`lockFileMaintenance`) steht als Top-Level-Konfiguration und als erste `packageRules` in derselben
Datei. Repospezifische `packageRules` folgen danach.

Die frühere Automerge-Schicht als eigenes Preset gibt es nicht mehr. Automerge bleibt in allen
Repositories aus (`"automerge": false`). Eine Aktivierung darf nur nach Prüfung der Required Status
Checks und Branch Protection erfolgen und muss als lokale `packageRules` ergänzt werden.

## 3. Release-Cooldown (Minimum Release Age)

| Update-Typ                           |                                       Mindestalter |
| ------------------------------------ | -------------------------------------------------: |
| Reguläres Update (Patch/Minor)       |                                             3 Tage |
| Reguläres Major-Update               |                                             7 Tage |
| Security-Fix (GitHub-Alert oder OSV) |                     0 Tage (automatische Ausnahme) |
| Digest-/SHA-Update                   | 3 Tage, sofern ein Release-Zeitstempel prüfbar ist |
| Lockfile-Maintenance                 |  kein Release-Zeitstempel (dokumentierte Ausnahme) |

Einstellungen:

```json
{
  "minimumReleaseAge": "3 days",
  "minimumReleaseAgeBehaviour": "timestamp-required",
  "internalChecksFilter": "strict"
}
```

- `strict` verhindert bereits die Erstellung des Update-Branches, nicht nur den Merge. Ohne
  Dependency Dashboard ist ein pending Update unsichtbar, deshalb
  `dependencyDashboard.enabled: true`.
- `timestamp-required` hält Updates ohne verlässlichen Release-Zeitstempel zurück. Eine solche
  Version wird nicht als stabil behandelt.
- Fehlt der Zeitstempel bei einem Digest-Update (z. B. GHCR, Quay, ECR), wird eng begrenzt
  `timestamp-optional` verwendet, damit ein **manueller** PR entstehen kann. Automerge ist in dieser
  Ausnahme ausdrücklich aus.
- Für Major-Updates setzt eine Package Rule `minimumReleaseAge: 7 days`.

Der Cooldown ist eine zusätzliche Schutzschicht. Er ersetzt keine isolierten CI-Runner, kein
SHA-Pinning und keine Branch Protection.

## 4. Automerge-Matrix

### Zielverhalten

| Update-Typ                      | Automerge                                                  |
| ------------------------------- | ---------------------------------------------------------- |
| Security-Fix - Patch            | Ja                                                         |
| Security-Fix - Minor            | Ja                                                         |
| Security-Fix - Major            | Nein                                                       |
| Reguläres Patch-Update          | Ja                                                         |
| Reguläres Minor-Update          | Nein                                                       |
| Reguläres Major-Update          | Nein                                                       |
| Abhängigkeit unter 1.0          | Nein                                                       |
| GitHub Actions - Patch/Minor    | Ja                                                         |
| GitHub Actions - Major          | Nein                                                       |
| Docker - Patch                  | Ja                                                         |
| Docker - Minor/Major            | Nein                                                       |
| Reines Digest-/SHA-Update       | Nein                                                       |
| Initiales Pinning               | Nein                                                       |
| Nicht eindeutig klassifizierbar | Nein                                                       |
| Prerelease                      | Nein                                                       |
| Playwright-Gruppe               | nur wenn **alle** enthaltenen Updates automerge-fähig sind |

### Aktueller Aktivierungsstatus

Die automatische Automerge-Aktivierung ist **in keinem Repository aktiv**. Grund: Für keinen der
untersuchten Branches existieren Branch Protection oder Required Status Checks. Renovate wertet
Check Runs mit `skipped` oder `neutral` als erfolgreich; ohne Required Checks könnte ein
übersprungener Sicherheitsjob als grün gelten. Automerge ohne Required Checks ist deshalb
unzulässig.

Die Basispolicy lässt Automerge ausdrücklich ausgeschaltet (`"automerge": false`). Die optionale
Automerge-Schicht aus der Matrix oben ist kein zentrales Preset mehr. Wer sie nach Prüfung der
Voraussetzungen aktiviert, ergänzt die Regeln lokal in der jeweiligen `renovate.json` als
`packageRules`; die Guards für Pre-1.0, Digest/Pin und Prereleases müssen nach den Automerge-Regeln
stehen.

Vorher muss für den Zielbranch nachweislich gelten:

- Branch Protection/Ruleset mit mindestens einem Required Status Check.
- Die erforderlichen Workflows laufen zuverlässig für Renovate- und Dependabot-PRs.
- Kein Required Check wird durch Pfadfilter oder Bedingungen übersprungen.
- `allow_auto_merge` ist nicht erforderlich, weil `platformAutomerge: false` gilt.

### Technische Einschränkung: Security-Minor

Renovate wertet die von `vulnerabilityAlerts` erzeugten Regeln erst nach den Benutzerregeln aus.
Eine Benutzerregel kann daher nicht zuverlässig zwischen Security-Patch und Security-Minor
unterscheiden. `vulnerabilityAlerts.automerge: true` wäre die einzige generische Alternative, würde
aber auch Major-Security-Updates automergen. Deshalb:

- Security-Patch kann über die generische Patch-Regel automergen (wenn die optionalen
  Automerge-Regeln lokal aktiv sind).
- Security-Minor bleibt manuell.
- Security-Major bleibt manuell.
- Nicht klassifizierbare Security-Fixes bleiben manuell.

## 5. GitHub Actions

- `helpers:pinGitHubActionDigests` pinnt externe Actions (`depTypes: action`, `workflow`) auf den
  vollständigen Commit-SHA und behält den Versionskommentar.
- Lokale Actions (`uses: ./.github/...`) werden nicht verändert.
- Initiale Pin-Updates sind `pinDigest` und damit manuell.
- Reine SHA-/Digest-Updates sind manuell.
- Nach dem Pinning erkennt Renovate Patch- und Minor-Updates anhand des Versionskommentars.
- Bewegliche Major-Tags (`@v6`) werden durch das Pinning unveränderlich. Ein Update innerhalb des
  Major-Tags erscheint danach als Patch oder Minor, ein Wechsel des Major-Tags als Major (manuell).

## 6. Docker

- Patch: 3 Tage Cooldown; Automerge nur mit lokal aktivierten Automerge-Regeln.
- Minor/Major: manuell.
- Reine Digest-Updates und initiales Digest-Pinning: manuell.
- Docker-Tags werden nicht umklassifiziert: `alpine`, `bookworm`, `trixie`, `slim`, `bullseye`,
  `latest`, `nightly`, `beta`, architektur- und branchspezifische Tags bleiben unverändert.
- Die Zuordnung eigener Images zu `own`, `beta` oder anderen Branches wird nicht verändert.
- Die Docker-Datasource liefert nicht für jede Registry einen Release-Zeitstempel. Ohne
  verifizierbares Alter gibt es kein Automerge; das Update kann mit der dokumentierten
  `timestamp-optional`-Ausnahme manuell angehoben werden.

## 7. Pakete unter Version 1.0

Regel: `matchUpdateTypes: ["minor", "patch"]` mit `matchCurrentVersion: "/^[\\^~=<>v ]*0\\./"` setzt
`automerge: false`.

Damit werden auch Versionsbereiche (`^0.9.0`, `>=0.9.0`) und Präfixe (`v0.9.0`) erfasst. In den
optionalen Automerge-Regeln steht sie an letzter Stelle und gewinnt gegen generische Patch-Regeln.
Security-Fixes für 0.x-Pakete bleiben bewusst manuell, weil ein Minor-Sprung dort inkompatibel sein
kann.

## 8. Playwright-Gruppierung

Die bestehende Gruppe in `IRL.com.de` bleibt erhalten (`mcr.microsoft.com/playwright` und
`@playwright/test`). Renovate automergt eine Gruppe nur, wenn **jedes** enthaltene Update
automerge-fähig ist:

- nur Patch: möglich (wenn die optionalen Automerge-Regeln lokal aktiv sind),
- ein Minor oder Major enthalten: manuell,
- gemischte oder unklare Updates: manuell.

## 9. Sicherheitsvoraussetzungen für Automerge

Automerge darf nur aktiviert werden, wenn:

- Required Status Checks vorhanden sind und erfolgreich abgeschlossen wurden,
- keine offenen Merge-Konflikte bestehen,
- keine erforderlichen Checks fehlen oder übersprungen wurden,
- SonarCloud (sofern erforderlich) erfolgreich ist,
- weder Branch Protection noch Rulesets umgangen werden,
- kein Admin-Bypass verwendet wird.

`platformAutomerge` ist global `false`. GitHub-native Automerge wird nicht verwendet, solange die
erforderlichen Checks nicht verifiziert sind. `ignoreTests` bleibt `false`.

## 10. Self-hosted Runner

Self-hosted Runner wurden u. a. in `IRL.com.de`, `IRL.com.de-App`, `srtla-cluster` und mehreren
`irl4-gwlxm-*-docker`-Repositories gefunden. Der Release-Cooldown reduziert das Risiko eines frisch
veröffentlichten, manipulierten Pakets, ersetzt aber keine Runner-Isolation. Automerge bleibt für
diese Repositories deaktiviert, solange Required Checks fehlen.

Empfohlen bleibt: privilegierte Automerge-Workflows ausschließlich auf GitHub-hosted Runnern
ausführen, keine Ausführung von PR-Code in privilegierten Workflows, keine Secrets in
`pull_request_target`-Workflows mit PR-Code.

## 11. Branch-spezifische Konfiguration

- Jedes Repository steuert seine Zielbranches über `baseBranchPatterns`.
- Renovate liest die Konfiguration standardmäßig **nur vom Default-Branch**. Branch-eigene
  `renovate.json`-Dateien werden ignoriert, solange `useBaseBranchConfig` nicht gesetzt ist.
  `useBaseBranchConfig` bleibt unverändert nicht gesetzt.
- Release- und Wartungsbranches werden über die Muster `/^release\//`, `/^maintenance\//`,
  `/^stable\//` einbezogen.
- Explizite Branch-Listen (`beta`, `own`, `stream.irl.com.de`, `v3.22`, ...) bleiben pro Repository
  erhalten.
- Branch-eigene Konfigurationsdateien auf Release-Branches wurden mitgepflegt, sind aber ohne
  `useBaseBranchConfig` inert.
- Dependabot-Konfiguration ist ausschließlich auf dem Default-Branch wirksam.

## 12. Bekannte Einschränkungen

- Keine Required Status Checks in den geprüften Repositories; Automerge ist deshalb nicht aktiviert.
- Kein Dependabot-Automerge-Workflow ausgerollt: ohne Required Checks wäre er entweder wirkungslos
  oder unsicher. Zusätzlich fehlt für `alert-lookup` ein geeigneter PAT/App-Token.
- Security-Minor wird von Renovate nicht zuverlässig als Security-Minor erkannt (siehe Abschnitt 4).
- Release-Zeitstempel fehlen bei einigen Docker-Registries und bei Lockfile-Maintenance.
- Der Cooldown schützt nicht zuverlässig gegen alle manipulierten oder zurückgezogenen Pakete und
  nicht gegen frische transitive Abhängigkeiten in Lockfiles.
- Native Minimum-Release-Age-Unterstützung der Package Manager (Cargo, npm, pnpm) wird nicht
  aktiviert; die Versionen und Build-Prozesse der Projekte werden nicht verändert.
- Der Renovate-Config-Validator lief unter Node 26.12.1, obwohl renovate@45.40.3 Node ^26.13.1
  verlangt. Die Validierung war erfolgreich; die Hosted-Renovate-Version läuft auf der
  Serverumgebung von Renovate.

## 13. Neues Repository hinzufügen

1. Renovate App für das Repository installieren.
2. `renovate.json` anlegen. Die Basispolicy aus einer bestehenden `renovate.json` übernehmen (z. B.
   `OpenRTMP/librtmp2`): `extends`, Top-Level-Konfiguration und die ersten fünf `packageRules`.

   ```json
   {
     "$schema": "https://docs.renovatebot.com/renovate-schema.json",
     "extends": ["config:recommended", "helpers:pinGitHubActionDigests"],
     "baseBranchPatterns": ["$default"]
   }
   ```

3. Projektspezifische `packageRules`, `customManagers` und Registry-Einstellungen ergänzen.
4. `.github/dependabot.yml` nur anlegen, wenn Dependabot-Security-Updates gewünscht sind; jeden
   Block mit `open-pull-requests-limit: 0`.
5. Dependabot Alerts und Security Updates in den Repository-Einstellungen aktivieren (nicht nur die
   YAML-Datei).
6. Prüfen, ob Required Checks existieren. Erst dann optionale Automerge-Regeln lokal ergänzen.

## 14. Wartezeiten und Basispolicy ändern

Die Basispolicy ist in jede `renovate.json` eingebettet. Es gibt keine zentrale Datei mehr.

1. Gewünschte Änderung in den betroffenen `renovate.json` umsetzen.
2. Mit `renovate-config-validator --no-global` validieren.
3. Änderung in jedem betroffenen Repository auf `main` pushen.
4. Stichprobenartig die Renovate-Läufe kontrollieren.

Eine Änderung wirkt nur in den Repositories, in denen sie umgesetzt wurde. Die Basispolicy muss in
allen Repositories konsistent gehalten werden.

## 15. Automerge deaktivieren

- Sofort: in der betroffenen `renovate.json` eine letzte Package Rule ergänzen:

  ```json
  { "matchUpdateTypes": ["patch", "minor", "pin", "digest", "pinDigest"], "automerge": false }
  ```

- Oder die lokal ergänzten Automerge-Package-Rules entfernen.
- Laufende Automerge-Aktivierungen an offenen PRs prüfen und entfernen.

## 16. Versionsgebundene und kanalgebundene Branches

Branches mit einer festen Funktion (Ubuntu-/Alpine-/Debian-Release, Produktkanal) erhalten präzise
`packageRules` mit `matchBaseBranches` und `allowedVersions`. Die Regeln stehen in der jeweiligen
Repository-Konfiguration.

`allowedVersions` wird nicht mit `matchUpdateTypes` in derselben Regel kombiniert. Innerhalb der
erlaubten Versionsreihe bleiben Patch-, Minor- und Security-Updates möglich, sofern die allgemeine
Strategie sie zulässt.

| Repository               | Branch | Abhängigkeit                                   | Erlaubte Versionen                   | Verhinderte Updates         | Geschlossene PRs                           | Validierung                                     |
| ------------------------ | ------ | ---------------------------------------------- | ------------------------------------ | --------------------------- | ------------------------------------------ | ----------------------------------------------- |
| ubuntu-docker            | 24.04  | ubuntu                                         | `/^24\.04/`                          | 26.04, 28.04                | #56, #54 (bereits geschlossen vorgefunden) | Dry-Run                                         |
| ubuntu-docker            | 26.04  | ubuntu                                         | `/^26\.04/`                          | 28.04, 30.04                | –                                          | Dry-Run (gleiches Muster)                       |
| alpine-docker            | v3.22  | alpine                                         | `/^3\.22/`                           | 3.23, 3.24, 3.25            | #101 (bereits geschlossen vorgefunden)     | Dry-Run                                         |
| alpine-docker            | v3.23  | alpine                                         | `/^3\.23/`                           | 3.24, 3.25                  | #102 (bereits geschlossen vorgefunden)     | Dry-Run                                         |
| alpine-docker            | v3.24  | alpine                                         | `/^3\.24/`                           | 3.25                        | –                                          | Dry-Run                                         |
| alpine-docker            | v3.25  | alpine                                         | `/^3\.25/`                           | 3.26+                       | –                                          | statisch (Branch nicht in `baseBranchPatterns`) |
| irl4-gwlxm-alpine-docker | v3.22  | alpine                                         | `/^3\.22/`                           | 3.23–3.25                   | #80 (bereits geschlossen vorgefunden)      | Validator/statisch                              |
| irl4-gwlxm-alpine-docker | v3.23  | alpine                                         | `/^3\.23/`                           | 3.24, 3.25                  | #81 (bereits geschlossen vorgefunden)      | Validator/statisch                              |
| irl4-gwlxm-alpine-docker | v3.24  | alpine                                         | `/^3\.24/`                           | 3.25                        | –                                          | Validator/statisch                              |
| irl4-gwlxm-alpine-docker | v3.25  | alpine                                         | `/^3\.25/`                           | 3.26+                       | –                                          | Validator/statisch                              |
| debian-docker            | 13     | debian                                         | `/^(trixie         | 13)([.-].*)?$/` | forky, 14, bookworm, stable | –                                          | Validator/statisch                              |
| obs-docker               | legacy | alexanderwagnerdev/ubuntu                      | `/^24\.04/`                          | 26.04                       | #23 (bereits geschlossen vorgefunden)      | Dry-Run                                         |
| obs-docker               | beta   | alexanderwagnerdev/obs                         | `/^beta$/`                           | latest, Version-Tags        | –                                          | Validator/statisch                              |
| obs-docker               | legacy | alexanderwagnerdev/obs                         | `/^legacy$/`                         | latest, beta                | –                                          | Validator/statisch                              |
| rtmp-server-docker       | alpha  | alexanderwagnerdev/rtmp-server                 | `/^alpha$/`                          | beta, latest, Version-Tags  | –                                          | Validator/statisch                              |
| rtmp-server-docker       | alpha  | alexanderwagnerdev/rtmppanel                   | `/^beta$/`                           | own, latest                 | –                                          | Validator/statisch                              |
| rtmp-server-docker       | beta   | rtmp-server, rtmppanel                         | `/^beta$/`                           | own, latest                 | –                                          | Validator/statisch                              |
| rtmp-server-docker       | own    | rtmp-server, rtmppanel                         | `/^own$/`                            | beta, latest                | –                                          | Validator/statisch                              |
| srtla-server-docker      | beta   | slspanel, srtla-server                         | `/^beta$/`                           | own, next, latest           | –                                          | Validator/statisch                              |
| srtla-server-docker      | next   | srtla-server                                   | `/^next$/`                           | beta, own, latest           | –                                          | Validator/statisch                              |
| srtla-server-docker      | next   | slspanel                                       | `/^latest$/`                         | beta, own                   | –                                          | Validator/statisch                              |
| srtla-server-docker      | own    | slspanel, srtla-server                         | `/^own$/`                            | beta, next, latest          | –                                          | Validator/statisch                              |
| rtmppanel-docker         | beta   | alexanderwagnerdev/rtmppanel                   | `/^beta$/`                           | own, latest                 | –                                          | Validator/statisch                              |
| rtmppanel-docker         | own    | alexanderwagnerdev/rtmppanel                   | `/^own$/`                            | beta, latest                | –                                          | Validator/statisch                              |
| stream-relay-installer   | beta   | rtmppanel, rtmp-server, slspanel, srtla-server | `/^beta$/`                           | own, latest                 | –                                          | Validator/statisch                              |
| stream-relay-installer   | own    | rtmppanel, rtmp-server, slspanel, srtla-server | `/^own$/`                            | beta, latest                | –                                          | Validator/statisch                              |
| slspanel-docker          | beta   | alexanderwagnerdev/slspanel                    | `/^beta$/`                           | latest, own, Version-Tags   | –                                          | Validator/statisch                              |
| slspanel-docker          | own    | alexanderwagnerdev/slspanel                    | `/^own$/`                            | latest, beta, Version-Tags  | –                                          | Validator/statisch                              |

Hinweise:

- `slspanel-docker` veröffentlicht auf `beta` den Tag `slspanel:beta` und auf `own` den Tag
  `slspanel:own`. Die `docker-compose.yml` dieser Branches referenzierte fälschlich
  `slspanel:latest` und wurde auf den jeweiligen Kanal-Tag korrigiert.
- Tags wie `own`, `beta`, `alpha`, `next`, `latest` sind für Renovate in der Regel nicht
  versioniert; ohne Digest-Pinning entstehen dafür meist ohnehin keine PRs. Die Regeln sind
  Defense-in-Depth für den Fall, dass ein versionierter Tag vorgeschlagen wird.
- Dependabot-Security-Updates laufen ausschließlich über den Default-Branch. Versionsgebundene
  Branches werden nur von Renovate verarbeitet.
- `ubuntu-docker` veröffentlicht pro Branch eigene Tags: `main` → `latest`, `24.04` →
  `24.04`/`noble`, `26.04` → `26.04`/`resolute`. `docker-multiarch.yml` liegt auf jedem Zielbranch,
  `daily-trigger.yml` auf `main`.

## 17. Rollback

1. Den betroffenen Commit der Konfigurationsänderung mit `git revert` rückgängig machen.
2. Alternativ die vorherige `renovate.json` aus der Git-Historie wiederherstellen.
3. Policy-Änderungen in jedem betroffenen Repository zurücknehmen; ein zentraler Rollback existiert
   nicht mehr.
4. Renovate-Dashboard und offene PRs prüfen.
