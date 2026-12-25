# Gym membership

Phase 2 connects Next.js App Router account pages to an Express API and PostgreSQL through Prisma. Both apps use TypeScript and Node.js 24. Use a local development database.

## Running this workspace

The initial migration has already been applied. The isolated PostgreSQL 14 data directory lives under `.local/pgdata`. Keep it and `backend/.env` private. The database is bound to loopback. From the project root, check its status and start it if stopped.

```sh
/usr/lib/postgresql/14/bin/pg_ctl -D .local/pgdata status
/usr/lib/postgresql/14/bin/pg_ctl -D .local/pgdata -l "$PWD/.local/postgres.log" start
```

Run each app in its own terminal from the project root. Stop existing app processes before reusing their ports.

```sh
npm --prefix backend run dev
```

```sh
npm --prefix frontend run dev -- --hostname 127.0.0.1
```

Open [sign in](http://127.0.0.1:3000/login), [the status page](http://127.0.0.1:3000/status) or [the health API](http://127.0.0.1:5000/api/health).
The server-rendered page checks the API on each reload. The API runs a database query and returns HTTP 503 if the query fails.

To stop this project's database after shutting down the apps, run
`/usr/lib/postgresql/14/bin/pg_ctl -D .local/pgdata stop`.

## Fresh checkout

Provide an empty PostgreSQL database and a user with migration permissions. Copy `backend/.env.example` to `backend/.env` and set DATABASE_URL for that database. Set JWT_SECRET to a fresh private random value generated with `openssl rand -hex 48`. If changing the API address, set API_URL in `frontend/.env.local` using `frontend/.env.example` as a template.

```sh
npm --prefix backend ci
npm --prefix backend run db:generate
npm --prefix backend run db:deploy
npm --prefix frontend ci
```

Use the two development commands above. The local PostgreSQL commands only apply to the original workspace.

## Checks

```sh
npm --prefix backend test
npm --prefix backend run build
npm --prefix frontend run build
```

The migration includes SQL checks for a positive trial duration and role-specific gym membership. Each GYM_OWNER must reference a gym. SUPER_ADMIN has no gym. Express resolves the gym through the authenticated account on every protected request.

## Phase 2 accounts

The initial local administrator credentials are in the private file `.local/admin.env`. Keep it out of source control. This user exists only in the local database. On a fresh database run migrations first, then create an administrator from the project root using Bash.

```bash
read -r -p 'Admin email > ' ADMIN_EMAIL
read -r -s -p 'Admin password > ' ADMIN_PASSWORD
ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" npm --prefix backend run admin:create
unset ADMIN_PASSWORD ADMIN_EMAIL
```

Open /login and sign in. Under /admin create a gym with its owner's unique email and password (at least 12 characters, at most 72 bytes). Signing in as the owner opens /dashboard. The gym ID is assigned by Prisma. Suspension invalidates all sessions for the gym. Reactivation requires a new login.

The Next.js rewrite forwards /api requests to Express. If API_URL changes, restart development or rebuild the frontend. Use HTTPS and NODE_ENV=production on the backend for secure cookies outside local development. The in-memory failed-login limit counts the Express peer IP, which can be shared behind the Next.js proxy. Configure trusted proxy handling and rate limiting for your deployment before launch.

### Local API example

From the project root, run with the local services started. The cookie jar is temporary and private.

```bash
(
  set -e
  jar=$(mktemp)
  trap 'rm -f "$jar"' EXIT
  api=http://127.0.0.1:5000/api
  node --env-file=.local/admin.env -e 'console.log(JSON.stringify({email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD}))' |
    curl -fsS -c "$jar" -H 'Content-Type: application/json' --data-binary @- "$api/auth/login"
  curl -fsS -b "$jar" "$api/auth/me"
  curl -fsS -b "$jar" "$api/admin/gyms"
  curl -fsS -b "$jar" -H 'Content-Type: application/json' -d '{}' "$api/auth/logout"
)
```

For the isolation integration test set TEST_DATABASE_URL to a migrated development database before running `npm --prefix backend test`. The test creates and removes temporary accounts and gyms. Without this variable only the health test runs.

## Phase 7 · WhatsApp reminders

The backend uses a shared Meta WhatsApp Cloud API sender. Each gym supplies its own payment QR under **Reminders** and enables its own reminders. Owners can record a member’s explicit agreement or withdrawal on the member or trial screen.

Edit the WhatsApp section of **backend/.env**. The matching placeholders are in **backend/.env.example**. Keep all credentials on the backend.

| Environment variable | What to enter |
| --- | --- |
| WHATSAPP_ACCESS_TOKEN | A Meta system-user access token for the sender, with WhatsApp messaging permission |
| WHATSAPP_PHONE_NUMBER_ID | The sender’s numeric Phone Number ID from Meta API Setup |
| WHATSAPP_GRAPH_VERSION | The supported Graph API version shown in your Meta API Setup, including the leading v |
| WHATSAPP_TRIAL_TEMPLATE | Approved trial invitation template name |
| WHATSAPP_RENEWAL_TEMPLATE | Approved renewal reminder template name |
| WHATSAPP_LANGUAGE | Approved template language code, including the region if applicable |
| WHATSAPP_APP_SECRET | Your Meta app secret for validating delivery callbacks |
| WHATSAPP_VERIFY_TOKEN | A private random string you choose and also enter in Meta’s webhook setup |
| WHATSAPP_ENABLED | Set to true when ready to send, then restart Express |

Use an image header on both approved templates. Use positional body variables in the following order.

- Trial invitation uses member name and gym name. Example body is “Hi {{1}}, your free trial at {{2}} has ended. To continue, pay at reception or use the attached UPI QR.”
- Renewal reminder uses member name, gym name, rupee amount and due date. Example body is “Hi {{1}}, your membership at {{2}} is due for renewal. Please pay {{3}} by {{4}} at reception or use the attached UPI QR.”

In Meta configure a publicly reachable HTTPS callback at `/api/whatsapp/webhook` and subscribe the WhatsApp Business Account to the **messages** webhook field. GET handles verification and POST handles signed status updates. [Meta’s Cloud API examples](https://www.postman.com/meta/whatsapp-business-platform/documentation/wlk6lh4/whatsapp-cloud-api)

Keep Express running at 09:00 Asia/Kolkata for the daily cron job. An unpaid, unconverted opted-in trial ending yesterday gets one invitation. An opted-in active member whose unpaid fee is due in two days gets one renewal reminder. If the server is offline at the scheduled time, the job does not backfill missed days. Each message uploads that gym’s PNG or JPEG payment QR and uses the resulting image ID.

Owners can see their recent reminder history. The platform admin sees failed and uncertain submissions. A failed reminder can be retried manually within its eligible day, up to three total attempts. Ambiguous submissions are held for reconciliation. An accepted submission becomes delivered once Meta confirms it via webhook.
