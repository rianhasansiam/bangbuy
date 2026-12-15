# Currency exchange-rate refresh on a Linux VPS

The storefront never calls the FX provider. A Linux cron job calls the
protected Next.js route every six hours, and customer requests read the last
valid database snapshot. Provider or refresh failures retain stale rows.
At four scheduled checks per day this is about 120 checks per month; fresh
snapshot short-circuiting can reduce provider calls further.

## 1. Configure production environment variables

From the application directory on the VPS, generate a dedicated scheduler
secret and edit the environment file used by the existing PM2 process:

```bash
cd /var/www/bangbuy
openssl rand -hex 32
nano .env
```

Add the generated value and the ExchangeRate-API key. Do not commit either
secret and do not prefix them with `NEXT_PUBLIC_`:

```dotenv
EXCHANGE_RATE_API_KEY=replace-with-provider-key
EXCHANGE_RATE_REFRESH_HOURS=6
CRON_SECRET=replace-with-generated-64-hex-character-secret
```

If `DATABASE_URL` points at PgBouncer, also provide the provider's direct
PostgreSQL URL for Prisma CLI operations:

```dotenv
DIRECT_URL=postgresql://USER:PASSWORD@DIRECT_HOST/DATABASE?sslmode=require
```

The Prisma configuration automatically derives Neon's direct hostname when
`DATABASE_URL` is a Neon `-pooler` URL and `DIRECT_URL` is omitted. Other
providers should set `DIRECT_URL` explicitly. Session-level migration advisory
locks are not safe through a transaction pooler.

Use the real deployment directory if it is not `/var/www/bangbuy`. Restrict
the file to the account that runs the application:

```bash
chmod 600 .env
```

## 2. Deploy the additive migration and application

Run the normal production install, migration, and build. `migrate deploy`
does not reset the database or delete existing product/order data.

```bash
cd /var/www/bangbuy
npm ci
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
npm run build
```

Stop before `migrate deploy` if `migrate status` reports that database and
repository migration histories differ. Reconcile the pre-existing migration
name/checksum with the deployment owner first; do not use `migrate reset`, edit
an applied migration, or mark either of these new migrations as applied by
hand. Resolve unrelated drift before applying the additive currency migrations.

Find the existing PM2 application name, then restart that same process while
reloading its environment. The expected name below is `bangbuy`:

```bash
pm2 list
pm2 restart bangbuy --update-env
pm2 save
pm2 logs bangbuy --lines 100
```

If `pm2 list` shows a different name, substitute it for `bangbuy`; do not
start a duplicate process.

## 3. Verify the protected endpoint manually

Load the secret into the current shell without printing it, call the endpoint,
then remove it from the shell environment:

```bash
cd /var/www/bangbuy
read -rsp "CRON secret: " BANGBUY_CRON_SECRET
echo
curl -i -fsS -H "Authorization: Bearer ${BANGBUY_CRON_SECRET}" https://YOUR_DOMAIN/api/internal/exchange-rates/refresh
unset BANGBUY_CRON_SECRET
```

A successful response is HTTP 200 with `count: 6`. A missing or incorrect
Bearer credential returns HTTP 401. A provider/database failure returns HTTP
503 and leaves the last valid rows unchanged.

Verify the database snapshot with `psql`. Read the production database URL
without placing it in shell history, then remove it from the shell:

```bash
read -rsp "DATABASE_URL: " BANGBUY_DATABASE_URL
echo
psql "$BANGBUY_DATABASE_URL" -c "SELECT \"baseCurrency\", \"currency\", \"rate\", \"fetchedAt\" FROM \"ExchangeRate\" WHERE \"baseCurrency\" = 'BDT' ORDER BY \"currency\";"
psql "$BANGBUY_DATABASE_URL" -c "SELECT count(*) AS supported_rows FROM \"ExchangeRate\" WHERE \"baseCurrency\" = 'BDT' AND \"currency\" IN ('BDT', 'AUD', 'EUR', 'GBP', 'USD', 'CNY');"
psql "$BANGBUY_DATABASE_URL" -c "SELECT \"rate\" FROM \"ExchangeRate\" WHERE \"baseCurrency\" = 'BDT' AND \"currency\" = 'BDT';"
unset BANGBUY_DATABASE_URL
```

The count must be `6`, and the BDT identity rate must be `1.0000000000`.

## Verify storefront currency

Open a priced product page in a fresh browser session and confirm it displays
BDT. Set a `currency` cookie with a supported foreign currency code, such as
`USD`, and reload to confirm prices display in that currency. Clear the cookie
when finished. The storefront falls back to BDT if the cookie is invalid or
the exchange rate is unavailable.

Preserve the application's private/no-store policy for storefront HTML and RSC
responses when configuring a CDN. Static assets and canonical catalog data may
remain cached.

## 4. Add the six-hour cron job

Edit the crontab for the same Linux account that can reach the public app URL:

```bash
crontab -e
```

Add these lines, replacing the domain and secret. `CRON_TZ` makes the schedule
explicit even when the VPS uses UTC:

```cron
CRON_TZ=Asia/Dhaka
0 */6 * * * curl --max-time 30 --retry 2 -fsS -H "Authorization: Bearer YOUR_CRON_SECRET" https://YOUR_DOMAIN/api/internal/exchange-rates/refresh >> /var/log/bangbuy-exchange-rates.log 2>&1
```

Cron runs at 00:00, 06:00, 12:00, and 18:00 in the configured timezone. The
secret is visible to users allowed to read this account's crontab; keep that
account and its crontab private. If it cannot write `/var/log`, use a protected
application-owned log path instead.

Confirm the installed entry and secure the log:

```bash
crontab -l
sudo touch /var/log/bangbuy-exchange-rates.log
sudo chown "$(id -un)":"$(id -gn)" /var/log/bangbuy-exchange-rates.log
chmod 600 /var/log/bangbuy-exchange-rates.log
```

## 5. Verify cron execution

After a scheduled run, check both cron and application logs:

```bash
tail -n 50 /var/log/bangbuy-exchange-rates.log
pm2 logs bangbuy --lines 100 --nostream
journalctl -u cron --since "8 hours ago" --no-pager
```

On distributions using `crond`, use this final command instead:

```bash
journalctl -u crond --since "8 hours ago" --no-pager
```

The PM2 log should show `refresh started` and `refresh succeeded`. On failure it
shows only a sanitized reason plus `stale rates retained`; it never logs the
provider key or cron secret. Re-run the database query above and confirm that
`fetchedAt` advanced after a successful scheduled refresh.
