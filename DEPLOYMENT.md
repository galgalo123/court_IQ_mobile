# Putting CourtIQ online

This takes the backend off your computer and onto a cloud server, so the app works anywhere, then builds
the Android and iPhone apps. Everything below uses your own accounts. Prices change; check them when you
sign up.

## What you need

| Account | Cost | Used for |
|---|---|---|
| GitHub (you have it) | Free | The code; the host deploys from it |
| [Neon](https://neon.tech) or [Supabase](https://supabase.com) | Free plan | The PostgreSQL database |
| [Render](https://render.com) | Free plan (sleeps when idle) or Starter (about $7/month) | Runs the backend |
| [Expo](https://expo.dev) | Free plan | Builds the apps |
| Google Play Console | $25 once | Publishing the Android app |
| Apple Developer Program | $99 a year | TestFlight and the App Store (can wait) |

## 1. Create the database

1. Sign up at Neon (or Supabase) and create a project called `courtiq`.
2. Copy the connection details: host, database name, user and password.
3. Write the address in this form (it's needed in step 2):
   `jdbc:postgresql://HOST:5432/DATABASE?sslmode=require`

The tables are created automatically the first time the server starts (Flyway migration
`backend/src/main/resources/db/migration/V1__baseline.sql`).

## 2. Start the backend on Render

1. Sign up at Render with your GitHub account.
2. Choose **New > Blueprint** and pick the `court_IQ_mobile` repository. Render reads `render.yaml`.
3. Fill in the values it asks for:
   - `DB_URL`: the address from step 1
   - `DB_USERNAME` and `DB_PASSWORD`: from step 1
4. Deploy. When it's live, open `https://YOUR-SERVICE.onrender.com/api/health`; it should say `ok`.

Every push to GitHub redeploys the server automatically.

**Game film uploads:** Render's free plan has no permanent disk, so uploaded videos are lost when the
server restarts. Until film is moved to cloud storage, either use YouTube links for film, or add a
Render disk (paid) mounted at `/data/uploads`.

## 3. Point the app at the server

In `frontend/eas.json`, replace `https://courtiq-api.onrender.com` (in both places) with your Render
address if it's different.

## 4. Build the apps

From the `frontend` folder:

```
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --profile preview --platform android
```

The preview build gives a link to an Android APK you can install on any Android phone for testing.

For the stores:

```
npx eas-cli@latest build --profile production --platform android
npx eas-cli@latest submit --platform android
npx eas-cli@latest build --profile production --platform ios
npx eas-cli@latest submit --platform ios
```

Start Android on the Play Console's **Internal testing** track and iPhone on **TestFlight**, try it with
the team, then release publicly.

## 5. Updating later

- **Backend:** push to GitHub. Render redeploys.
- **App:** small fixes can go straight to phones with `npx eas-cli@latest update`; new native features
  need a new build.

## Copying your existing data (optional)

To move the teams, games and players from your computer to the cloud database:

```
pg_dump --data-only --no-owner --exclude-table=flyway_schema_history -h localhost -U postgres courtiq > courtiq-data.sql
psql "postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require" -f courtiq-data.sql
```

Run the second command only after the server has started once on the cloud database (so the tables
exist).
