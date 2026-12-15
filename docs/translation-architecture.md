# Multilingual architecture

The retained translation workflow uses the official LibreTranslate Python package in a dedicated native virtual environment. The website serves its English interface independently of the native service.

## Project inspection and preserved infrastructure

The inspected runtime uses Node.js 26.8.1 and npm 11.19.0. The application uses Next.js 16.2.12 App Router and `proxy.ts`, React 19.2.4, next-intl 4.14.9, Prisma 7.9.1/PostgreSQL, Auth.js v5 credentials/Google OAuth, Redux cart/wishlist state, Zod validation, Tailwind 4, SSLCommerz and Airwallex. Relevant installed Next.js guides were read before changes. There is an existing protected admin panel and additive translation schema/workflow.

The application separates interface messages and URL handling in `lib/i18n` from automatic translation in `lib/translations/provider.ts`. Its former engine was Google Cloud Advanced v3 via `google-auth-library`. Stored English/Bengali catalogs and approved translations remain available through the translation workflow.

The native implementation plan retains the existing server adapter, i18n and data. It inspects the actual platform and available ports, resolves a pinned official Python package in an isolated Python 3.11 venv, installs only English/Bengali models for initially published languages, binds the native service to loopback, then verifies real directed pairs and existing stored jobs/routes/SEO/business behavior. Native scripts and a future VPS runbook replace the previous incompatible infrastructure. No unrelated feature is rebuilt.

## Runtime and generation paths

`lib/i18n/registry.ts` centralizes BCP 47 codes, English/native names, direction, provider mappings and bundled catalog publication. Locale database rows record catalog completeness, review/publication status and actual outgoing provider pairs. The website uses English, independent of stored browser or account language preferences. Catalog review and publication continue to record translation workflow state.

The canonical page prefix is `/en`. Both `/products` and `/bn/products` redirect to `/en/products` with their query parameters intact. Payment callbacks, uploads, assets, and API endpoints use their original unprefixed paths. `skipProxyUrlNormalize` and raw-request-origin rewrites prevent Next.js loopback hostname normalization from turning internal locale rewrites into external self-requests.

Normal pages load English interface messages and catalog content. Site rendering makes no LibreTranslate requests. The sitemap uses English canonical URLs. Translation management retains bounded server caches and uses source/context hashes to invalidate obsolete stored translations.

Static generation runs through explicit CLI commands. ICU literal spans are translated while placeholders, branch structure, rich tags, brand/model/SKU terms, URLs, numbers and protected terminology stay local. Output is structurally validated and remains an unpublished draft until human review/import/publication. The protected-span strategy was verified after a real Argos model changed opaque placeholder markers. It may reduce sentence context around protected terms; linguistic review remains necessary.

Dynamic translation uses only approved public product/category/brand/manufacturer/banner fields. Private customer/authentication data and financial fields are excluded. Unique revision/context/source/target job keys deduplicate queue writes. Controlled workers apply bounded concurrency, timeouts, renewed ownership leases, backoff, explicit failed-job recovery, failure tracking and source checks before and after translation. Originals remain untouched. Admin review checks the current source and translation versions to reject approval from an obsolete editor snapshot. Explicitly approved/manual wording is protected; stale unreviewed machine drafts can regenerate. The protected admin interface manages registry publication, coverage, catalog import/export, manual edits, approval, batches and failed jobs through existing administrator authorization and origin/body limits.

## Native runtime and actual language availability

The inspected machine is macOS 26.6.2 / Darwin 25.6.0, ARM64, ten CPU cores and 16 GiB RAM. System Python `/usr/bin/python3` is 3.9.6 and remains unchanged. Native installation selects the separate Homebrew Python 3.11.17 interpreter and official LibreTranslate 1.9.6 package. Its platform-specific fully pinned dependency manifest is `tools/libretranslate/requirements-macos-arm64-py311.lock`; all Python packages live in the dedicated venv, with separate persistent Argos and MiniSBD cache paths beneath ignored local state.

Port 5000 is occupied by macOS Control Center/AirPlay. That unrelated system service is retained. Native scripts use `http://127.0.0.1:5001` and reject occupied ports. The TypeScript provider and native scripts now share the port-5001 default. Native app/worker/CLI commands still explicitly set `LIBRETRANSLATE_URL=http://127.0.0.1:5001` to override legacy environment values. The scripts always bind to `127.0.0.1` and never expose the translator over the local network.

The installed models are English↔Bengali, matching the bundled interface catalogs. Both Argos archives are version 1.9 and SHA256-pinned in `models.lock.json`, and MiniSBD sentence files `en` and `hi` have their own hashes. The official Bengali segmentation mapping uses `hi`. The native `/languages` check returned source `en` with targets `bn,en`, and source `bn` with targets `bn,en`. An English→Bengali sample `Hello world!` returned `হ্যালো বিশ্ব!`. Check each outgoing target on the running service to establish the enabled pairs.

Additional languages require a complete newly prepared catalog and human review before publication. A catalog does not imply an installed model. Model candidates and absent official pairs are distinguished in [the local guide](translation-local-setup.md).

Regional/script identity is preserved: Portuguese/Portugal/Brazil and Chinese Simplified/Traditional remain distinct visitor locales. Provider aliases describe model reuse, never human review or publication. The requested Macedonian, Georgian, Armenian and Azerbaijani entries already exist in the central registry; Azerbaijani has an official English-pair download candidate, while the other three do not appear in the inspected official model guide. Manual catalog import remains available for valid unsupported locales. [Official model guide](https://docs.libretranslate.com/guides/supported_languages/).

## Database changes

The preserved `20261012000000_multilingual` migration adds `User.preferredLocale`, `LocaleLanguage`, `ContentTranslation` and `TranslationJob`, without altering canonical content or financial records. The new `20261012001000_libretranslate_pairs` migration adds nullable `LocaleLanguage.providerTargets` JSONB. Legacy provider rows with unknown pairs fail closed for machine generation until refreshed. Stored translations are retained.

Apply pending migrations only to an explicitly selected target. The project's existing loopback port 15432 reaches a production SSH tunnel and must never be used as an isolated development database.

For an existing dedicated local database:

```sh
export DATABASE_URL='postgresql://LOCAL_USER:LOCAL_PASSWORD@127.0.0.1:5432/bangbuy_translation_local'
export DIRECT_URL="$DATABASE_URL"
npx prisma migrate deploy
npx prisma generate
```

Do not copy those placeholder credentials literally. Use a dedicated local instance containing only synthetic data.

## Changed and created files

| Files | Preserved translation work and native conversion |
| --- | --- |
| `lib/translations/provider.ts` | Replaced Google adapter with the official LibreTranslate server adapter, exact pairs, health, sanitized errors, bounded requests/cache |
| `lib/translations/service.ts`, `languages.ts` | Transactional capability snapshots, pair validation, protected approvals, bounded regeneration/retries and language dashboard |
| `lib/translations/content.ts`, `protection.ts`, `catalog-generation.ts`, `validation.ts` | Protected local text spans, long-text batching, ICU/catalog/structured-content safety |
| `lib/i18n/registry.ts` | European language/native-name registry and explicit regional mappings without publishing incomplete locales |
| `prisma/schema.prisma`, new pair migration | Persist exact outgoing provider targets additively |
| `scripts/translations.ts` | LibreTranslate generation, live `probe`, bounded queue worker and existing operator workflows |
| `app/(private-commerce)/admin/translations/TranslationsManager.tsx`, management catalogs | Provider/setup, directed availability and retry workflow labels |
| `proxy.ts`, `next.config.ts` | Preserve loopback rewrite origin while retaining locale routing |
| `components/layout/Navbar.tsx` | RTL positioning/direction and translated desktop search |
| `package.json`, `package-lock.json` | Removed translation-only Google authentication dependency; next-intl retained |
| `scripts/translation/*.sh`, `tools/libretranslate/native.py` | Native install/model/start/stop/verify/update lifecycle; platform and occupied-port checks; managed process identity |
| `tools/libretranslate/requirements.in`, `requirements-macos-arm64-py311.lock`, `models.lock.json`, `.env.example` | Reviewed inputs, hash-pinned 62-package Python environment, model/sentence pins and native local defaults |
| `.gitignore`, `eslint.config.mjs` | Local venv/model/state ignored by Git and excluded from application lint |
| Previous `infra/translation/*` and VPS deployment runbook | Incompatible setup removed and replaced by native scripts and `docs/translation-vps-setup.md`; useful translation data retained |
| `docs/i18n.md`, `docs/translation-*.md`, `README.md` | Updated architecture, removal record, local commands, future deployment prerequisites and verification |

The native lifecycle, dependency/model locks and runtime exclusions support the translation implementation while keeping the provider on loopback port 5001 with explicitly selected models.

## Removed integrations

- `GoogleTranslationProvider`, its Advanced v3 API request/authentication/glossary code and defaults.
- `google-auth-library` direct dependency and its now-unused transitive dependency entries, using npm to update the lockfile.
- Active translation references to `GOOGLE_CLOUD_PROJECT`, `GOOGLE_TRANSLATION_LOCATION`, `GOOGLE_TRANSLATION_GLOSSARY` and `GOOGLE_APPLICATION_CREDENTIALS`.
- Superseded Google setup messages, CLI constructors and documentation requirements for billing/IAM/service-account translation credentials.

There was no standalone Google translation route to remove. Unrelated OAuth, fonts, maps and payments retain their own integrations.

## Local commands and environment

From the repository root, use the separately installed Python 3.11 interpreter:

```sh
scripts/translation/install-local.sh --python "$(brew --prefix python@3.11)/bin/python3.11"
scripts/translation/start-local.sh --port 5001
scripts/translation/verify-local.sh
export LIBRETRANSLATE_URL=http://127.0.0.1:5001
npm run i18n:translations -- probe --source en --target bn --text 'Add to cart'
# Export dedicated local DATABASE_URL and DIRECT_URL before database commands:
npm run i18n:translations -- sync-provider
npm run i18n:translations -- status
npm run i18n:translations -- worker --reviewer local-operator --limit 5 --interval 5000
# Stop only the managed native translator, retaining packages and models:
scripts/translation/stop-local.sh
```

The worker is a separate background process; Ctrl-C stops it gracefully. `--cycles 1` performs one bounded polling cycle. Exact prerequisites, local PostgreSQL setup, catalog/import/batch commands, model management and safe updates are in [translation-local-setup.md](translation-local-setup.md). Real credentials and interpreter/state paths belong only in ignored local state/environment files.

| Application variable | Default/purpose |
| --- | --- |
| `LIBRETRANSLATE_URL` | `http://127.0.0.1:5001`, shared native/provider default; still export explicitly |
| `LIBRETRANSLATE_API_KEY` | Optional server-only key for separately configured enforcement |
| `LIBRETRANSLATE_TIMEOUT_MS` | `60000`, maximum `120000` per HTTP request |
| `LIBRETRANSLATE_MAX_CHARACTERS` | `5000` characters per HTTP request |
| `LIBRETRANSLATE_BATCH_SIZE` | `20` strings per HTTP request |
| `TRANSLATION_BATCH_LIMIT` | `25` jobs per controlled workload, maximum 100 |
| `TRANSLATION_CHARACTER_LIMIT` | `50000` source characters per workload, maximum 250000 |
| `TRANSLATION_CONCURRENCY` | `1` globally permitted running job, maximum 5 |
| `TRANSLATION_PROTECTED_TERMS` | Pipe-separated protected terminology, including BangBuy |
| `DATABASE_URL`, `DIRECT_URL` | Existing app/Prisma settings; dedicated local values in this phase |

`LT_PYTHON`, `LT_PORT`, `LT_LANGUAGES` and `LT_START_TIMEOUT` configure the repository's native lifecycle scripts. They are not claims that every such variable is an upstream LibreTranslate option. Native scripts invoke only flags inspected in the pinned release, keep XDG data/cache/config paths local, and restrict Argos to CPU execution. Python environment and model pins are separate: retain model version manifests and both caches for rollback. Native Argos is configured for one inter-thread and two intra-threads. Start validates pinned installed files and refuses network-driven model changes. The helper directs MiniSBD explicitly to its local cache because its macOS default ignores XDG paths.

## Translation caching strategy

Public rendering performs no translation HTTP requests. The translation workflow stores reviewed translations and uses source/context hashes to invalidate obsolete results. Job uniqueness includes source revision, locale pair and protected-term context, preventing duplicate generation. Approved or manual overrides require explicit human review before replacement.

Server caches hold publication/language metadata and active catalogs with a 30-second expiry, a maximum of eight active catalogs and explicit invalidation after management writes. A separate one-minute provider-capability cache coalesces `/languages` fetches. Transient metadata failures retain the last verified catalog publication snapshot. A local probe read the stored en/bn metadata twice with one PostgreSQL query and reused the same cached snapshot.

## Validation and remaining limits

Run `npm run lint`, `npm run typecheck`, `npm run i18n:validate` and `npm run build` for the current artifact. Use `scripts/translation/verify-local.sh` and the translation CLI probe to confirm the actual native service, outgoing pairs and sample output. Record the interpreter/package versions and configuration revision without credentials or private source text.

With synthetic data in an isolated database, manually verify job/review/staleness behavior, protected manual wording, administrator authorization and stored-content reads while the native service is unavailable. Check `lang="en"` and `dir="ltr"`, English rendering with old preferences, legacy locale redirects, cart/auth retention, English canonicals and the sitemap.

Human review is required for linguistic and legal accuracy. New stored catalogs remain unpublished until reviewed. Legal pages and generated PDFs use English. External EmailJS templates are managed outside this repository. Search uses canonical catalog text. The translation workflow excludes prices, tax, order totals, payment rules and private customer data.

The future VPS phase needs a supported Python 3.11 interpreter, a validated Linux/architecture dependency lock, capacity alongside existing applications, unprivileged supervision, loopback-only API access, controlled model downloads, persistent Argos/MiniSBD data, database backups and reversible environment/model updates. Follow [translation-vps-setup.md](translation-vps-setup.md) for that separately operated deployment. No local command automatically publishes a language or deploys the VPS.
