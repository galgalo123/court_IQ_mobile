# Running CourtIQ for a demo

CourtIQ runs from this computer: the backend (Spring Boot, port 8082) and the app server (Expo, port
8081). Phones open the app in **Expo Go**; no app store or hosting is needed.

## Before you start

- PostgreSQL is running (it starts with Windows if it was installed as a service).
- The `DB_PASSWORD` environment variable holds the database password.
- **iPhone:** Expo Go is installed from the App Store.
- **Android:** an emulator is set up in Android Studio (Device Manager), with Expo Go (Expo installs it
  the first time you press `a`).

## Start everything

Double-click **`start-courtiq.cmd`** in the project folder. It closes any CourtIQ windows left open from
before, then opens two windows:

1. **CourtIQ backend**: ready when it prints `Started BackendApplication`.
2. **CourtIQ app**: shows a QR code.

Then:

- **iPhone:** open the Camera app, point it at the QR code and tap the Expo Go banner.
- **Android emulator:** start the emulator, then click the app window and press **a**.

(By hand instead: `backend\mvnw.cmd spring-boot:run` in one window and `npx expo start -c` in
`frontend` in another.)

## The phone and the computer must reach each other

The phone must be on the **same network** as the computer. Campus and public Wi-Fi (for example
"USIU 6") often block devices from reaching each other. Then the app either won't load or says it
"could not reach the server". The reliable fix for a presentation:

**Turn on Personal Hotspot on the iPhone and connect the computer to it.** Then start CourtIQ as above.

The Android emulator runs on the computer itself, so it works on any network.

## If something goes wrong

| What you see | What to do |
|---|---|
| `Port 8081 is being used by another process` | An old Expo window is still open. Close it, or run `start-courtiq.cmd`, which closes it for you. |
| The app says it **could not reach the server** | Check the backend window says `Started BackendApplication`, and that the phone is on the same network (see above). |
| The backend window shows `password authentication failed` | `DB_PASSWORD` isn't set in that window. Set it in Windows' environment variables, then open a new window. |
| The app shows old screens after an update | In the app window press **r** to reload, or close Expo Go completely and scan again. |
| Expo Go says the project needs a newer SDK | Update Expo Go from the App Store / Play Store. The project uses SDK 58. |

## Test accounts

Use any account from your database, or create a team from the sign-in screen with **Create a team**.
