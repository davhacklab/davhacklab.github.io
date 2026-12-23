# DHIVE

The student coding club at DAV CPS Haridwar: learn, build and share.

| Part | Where |
| --- | --- |
| Pages | HTML, CSS and JavaScript in this folder |
| Server | `server/`, Node.js: serves the pages and `/api` |
| Data | MySQL or MariaDB |
| Login | Firebase Authentication |

## Run it

```bash
npm install
cp .env.example .env   # fill in an empty MySQL database
npm start
```

Open http://localhost:3000

## Check it

```bash
node scripts/check-home.mjs
node scripts/check-text.mjs
node scripts/check-teacher.mjs
DB_NAME=dhive_test DB_USER=... DB_PASSWORD=... node scripts/check-api.mjs   # who may do what; empties that test database
```

To put it online, see [MILESWEB_DEPLOY.md](./MILESWEB_DEPLOY.md). `GITHUB_DEPLOY.md` and `NETLIFY_DEPLOY.md`
describe the old setup and no longer work.
