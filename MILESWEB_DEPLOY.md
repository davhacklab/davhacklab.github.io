# Put DHIVE on MilesWeb

```
Browser -> dhive.dev (Node.js on MilesWeb): the pages and /api
        -> MySQL on MilesWeb: all data
        -> Firebase: login only
```

Tested only on a local computer so far. Do the steps in this order. Nothing here needs a bigger plan as far as
the panel shows; do not pay for an upgrade unless a real deploy is refused.

## 1. Prepare

1. **Database:** in the MilesWeb panel create an empty MySQL database and a user for it. Use a new password.
2. **Firebase:** Authentication > Settings > Authorized domains > add `dhive.dev`. Without this, Google login fails there.
3. **Code:** push to a branch, not `main`.

## 2. Start the app

In the panel's Node.js page:

| Setting | Value |
| --- | --- |
| Node version | 24 (22.9 or newer works) |
| Install command | `npm ci` |
| Startup command | `npm start` |
| Port | 3000 |

Settings go in the panel's environment variables, or in a file called `.env` next to `package.json`
(copy `.env.example`): `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `TEACHER_EMAILS`, `PORT`.
Never commit `.env`. The app creates its own tables on the first start.

Run **one** copy of the app. Live updates count changes in memory, so several copies would miss each other's.

Teachers are the emails in `TEACHER_EMAILS`, with commas between them. The email must also be verified in
Firebase. Restart the app after changing the list.

## 3. Copy the old data

1. Firebase > Realtime Database > Export JSON. This file has student data: keep it out of the project folder.
2. On the server: `node --env-file=.env scripts/import-firebase.mjs /path/to/export.json`
3. Read the report. `skipped` names every entry that was broken. Running it again adds nothing twice.
4. Delete the export from the server.

This copies Firebase's database only. Anything that exists only in the old Render/Astra API is **not** copied.
Look there before you switch it off.

## 4. Check before you tell anyone

- Log in with Google and with email, as a student and as a teacher.
- A student posts, a teacher sees it within about 10 seconds without reloading.
- `https://dhive.dev/.env` and `https://dhive.dev/server/index.js` say "not found".
- Restart the app: the post is still there.
- Make a backup in the panel and restore it once into a second, empty database.

## 5. Switch over

1. GitHub Pages cannot run the API. The Pages workflow now starts only by hand; **do not start it** with this
   code. Make the old address forward to `https://dhive.dev` instead.
2. Publish `database.rules.json` in Firebase. The app no longer uses that database.
3. Pause the Render service and retire the old Astra access.

## Backup by hand

```bash
mysqldump --single-transaction --default-character-set=utf8mb4 -u USER -p NAME > dhive-backup.sql
mysql -u USER -p EMPTY_NAME < dhive-backup.sql
```
