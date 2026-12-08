# Superseded: TGN Africa migration plan to AWS

**Status:** Superseded on 2026-12-07. The current decision is to remain on Supabase after the source database loss. Do not use this AWS migration plan as the active work plan.

The repository's recovery status and remaining work are tracked in [`migration-prep/README.md`](../migration-prep/README.md). That document reports that the replacement Supabase project (`tecopibpszoyailqzlgu`) has the schema and core content restored. It also lists the missing media, subscriber records, legacy identities, and activity data. Confirm those notes against the live project before production cutover.

## Recommended destination

| Area | Proposed service or approach | Notes |
| --- | --- | --- |
| Relational data | Amazon RDS for PostgreSQL in private subnets | Keep PostgreSQL. Carry over the app schema and SQL behavior, not Supabase-managed `auth` or `storage` schemas. Confirm the source PostgreSQL major version and extension availability before selecting the target version. RDS supports `pg_trgm` and `pgcrypto` for supported engine versions ([extension list](https://docs.aws.amazon.com/AmazonRDS/latest/PostgreSQLReleaseNotes/postgresql-extensions.html)). |
| App database access | Server-only Node PostgreSQL client and versioned SQL migrations | Replace Supabase JS/PostgREST queries with parameterized SQL behind server-side data modules. No database URL or credentials in browser code. Use a small connection pool; add RDS Proxy only if the selected hosting model creates enough short-lived connections to need it ([RDS Proxy](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html)). |
| App hosting/network | Decide between keeping Vercel and moving the Next.js runtime into AWS | The repo has a `vercel.json`. Private RDS access needs an appropriate VPC/network path; an internet-facing database endpoint is not the default plan. AWS describes private access and the additional controls needed for public access in its [RDS networking guide](https://docs.aws.amazon.com/AmazonRDS/latest/gettingstartedguide/advanced-security.html). |
| Identity | Amazon Cognito User Pool; retain app roles in PostgreSQL | Cognito replaces Supabase Auth. Preserve current custom login flows if desired, or adopt Cognito managed login. Use secure server-managed sessions and verify authorization in server routes. |
| User migration | Prefer Cognito just-in-time migration for active users, subject to a rehearsal | Cognito supports migration through a user-migration Lambda trigger, including migration at first sign-in ([Cognito migration options](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-import-users.html)). The trigger can validate a legacy password with the existing Supabase Auth endpoint while Supabase remains online. Rehearse this with test users; if it is unsuitable, use a password-reset migration. |
| Media | Amazon S3 for objects, CloudFront for public delivery | Move the three current buckets and update stored URLs to a stable media-key format. Use authorized, short-lived upload URLs for staff uploads; serve public media through CloudFront. Pre-generate image sizes with the app's existing `sharp` dependency unless a dynamic image service is selected. |
| Email | Cognito email delivery for account flows; keep Resend for newsletters initially | Newsletter subscriptions, unsubscribe tokens, and email-update records stay in PostgreSQL. This avoids coupling the database cutover to a newsletter provider change. |
| Scheduled publishing | Scheduled worker or EventBridge-triggered task | Replace the page-load call to `publish_due_publications()` with a timed job so publication state does not depend on a staff page visit. |

## What the app currently depends on

### PostgreSQL schema and behavior

The existing SQL migrations define 18 application tables: `profiles`, `authors`, `topics`, `publications`, `editorial_tasks`, `comments`, `likes`, `bookmarks`, `analytics_events`, `site_settings`, `reminder_dismissals`, `comment_likes`, `newsletter_subscribers`, `admin_notification_states`, `sermons`, `email_updates`, `sermon_analytics_events`, and `admin_activity_log`.

The schema also includes enum types, foreign keys, indexes, a `publication_metrics` view, `pg_trgm` and `pgcrypto`, and SQL for publication search. The following behaviors need deliberate replacements or ports:

- `search_publications()` and its full-text/trigram indexes.
- `publish_due_publications()`.
- `set_updated_at()` triggers.
- Signup-time profile creation, currently triggered by inserts into `auth.users`.
- Admin audit triggers, which currently use Supabase's `auth.uid()` to identify the actor.
- Row-level security policies based on `auth.uid()` and Supabase roles.

The application database can keep its existing internal profile UUIDs. Add a unique Cognito subject mapping to `profiles` (or a separate identity-mapping table), so existing comments, bookmarks, analytics, author links, and audit history keep their user foreign keys during migration.

### Supabase features used outside plain SQL

- **Auth:** email/password login, sign-up and confirmation, password reset/update, sign-out, staff invitations, temporary-password/onboarding flags, and route-level role checks.
- **Storage:** `publication-media`, `author-avatars`, and `sermon-media`. Some records contain Supabase public URLs; the article metadata route also rewrites URLs for Supabase image transforms.
- **Data API:** many server reads and writes use Supabase `.from()` queries, joins, filters, counts, and upserts. Search uses both the `search_publications` RPC and table queries.
- **Browser SDK:** admin account flows and sermon uploads use the Supabase browser client. Those paths need Cognito session handling and S3 upload handling.
- **Operational scripts:** seed, WordPress import, author provisioning, and admin promotion are coupled to Supabase SDKs and need replacements.

The key code surfaces include `src/lib/data.js`, `src/lib/search.js`, `src/lib/http.js`, `src/lib/supabase/*`, `src/lib/supabase/middleware.js`, `app/auth/*`, `app/api/admin/*`, `app/api/interactions/route.js`, `app/api/subscribe/route.js`, `app/api/unsubscribe/route.js`, `src/components/admin/SermonManager.jsx`, and the import/provisioning scripts.

## Migration sequence

### 1. Confirm architecture and collect a baseline

Decide app hosting and AWS region before making the database reachable. Record from Supabase: PostgreSQL version, database size, row counts per table, storage object counts and bytes by bucket, active account count, peak database connections, and current auth/email settings. Inventory all stored Supabase URLs and identify media objects that are no longer referenced.

Agree on downtime tolerance, recovery point/recovery time expectations, and whether existing users should retain their passwords. Do not size RDS from guesswork; use the collected workload and storage data.

### 2. Build AWS foundations

Create the target VPC and private database subnets, security groups, KMS encryption, Secrets Manager entries, database backups/point-in-time recovery, monitoring, and a non-production environment. Create the RDS instance with a supported PostgreSQL version compatible with the schema and required extensions. Keep public access disabled unless a reviewed network design specifically requires otherwise.

If the Next.js app moves to AWS, deploy it into a runtime with private VPC access to RDS. If it stays on Vercel, first verify a supported secure Vercel-to-AWS path and its operating/cost requirements. Do not open PostgreSQL to all IP addresses to make connectivity work.

### 3. Create portable schema and database access

Create new versioned PostgreSQL migrations from the application's schema. Preserve business tables, types, constraints, indexes, views, and portable functions. Remove dependencies on Supabase-owned `auth` and `storage` schemas. Rework the audit actor mechanism and profile creation for Cognito identities. Move row authorization into a shared server-side authorization layer; retain restrictive database grants and consider transaction-scoped RLS context if defense-in-depth at the row level is needed.

Implement server-only query modules and replace the Supabase query builder in pages, route handlers, and scripts. Keep public content reads on the server and expose only the data returned by app routes/components. Port search SQL and compare its result ordering and pagination with current behavior.

### 4. Replace identity and authorization

Create a Cognito User Pool with the required sign-in, confirmation, reset, invitation, and email settings. Keep authorization roles (`admin`, `editor`, `author`, `reader`), editorial tiers, menu access, and author-profile relationships in the application database. Cognito is identity proof; the database remains the source of app permissions.

Implement secure server-side sessions, logout, password reset/change, sign-up confirmation, and staff invitations. Replace `proxy.js` checks and `requireStaff()` with Cognito-aware session verification and server-side role checks on every protected operation. Do not rely on client-side visibility or a middleware redirect as authorization.

For password-preserving migration, configure and rehearse a Cognito user-migration trigger against the still-running Supabase Auth service. It should only validate the submitted legacy password and return the approved user attributes. New passwords then belong to Cognito. Re-invite pending staff or explicitly handle their onboarding state. If password preservation is not viable, bulk-import users without passwords and communicate a reset flow.

### 5. Move media and email lifecycle

Copy each Supabase Storage object to S3 while preserving a manifest of old bucket/path to new key. Update publication covers, author avatars, and sermon media references to keys or CloudFront URLs. Replace direct Supabase transformations with generated image variants and update upload limits and allowed MIME types. Use a signed-upload endpoint for large media instead of passing large audio/video bodies through a Next.js route.

Move account confirmation, invites, and password-reset delivery to Cognito's configured email path. Keep Resend for newsletter delivery at first. Preserve unsubscribe tokens and URLs, then verify the sender domain and links after deployment.

### 6. Rehearse data migration

Take a consistent export of application schemas/data from Supabase; do not copy Supabase's managed `auth` or `storage` tables into RDS. Export user profiles and identity metadata through supported Auth APIs. Preserve UUIDs and identity mappings. Copy object bytes separately and rewrite media references from the manifest.

Restore into a staging RDS database and reconcile table row counts, primary/foreign keys, enum values, timestamps, JSON fields, search results, and media checksums. Rehearse the Cognito first-login migration, a password reset, a staff invite, onboarding, authorization by role, and S3 uploads/downloads.

### 7. Cut over and retain rollback options

Use a maintenance window unless a measured traffic requirement justifies a more complex replication cutover. Before the window, deploy the AWS-capable app and finish an initial data/media copy. During the window, pause writes, take the final database export and media delta, restore/apply both, run reconciliation, then switch the app configuration and traffic to the new stack.

Do not dual-write to Supabase and RDS. Keep Supabase available and unchanged during a defined rollback period. Before the new system accepts writes, rollback can point traffic back to Supabase. After new writes begin, rollback needs a data-recovery plan; simply switching the app back would lose those writes. Decommission Supabase only after the rollback period, backups, user migration, and media delivery are confirmed.

## Verification gates

- All application tables, constraints, and indexes exist; data counts and relationships reconcile.
- Search, public content pages, pagination, scheduled publishing, metrics, and audit history behave as expected.
- Public routes expose only published content; every staff API route enforces the correct role and menu permissions.
- Sign-up/confirmation, existing-user migration or reset, invitation/onboarding, temporary access expiry, password change, and logout work.
- Existing image, audio, and video references resolve; authorized staff can upload; anonymous users cannot upload or modify objects.
- Comments, likes, bookmarks, newsletter subscribe/unsubscribe, analytics events, notifications, and settings work against RDS.
- Database backups restore successfully and alarms/logging show connection, latency, storage, and error health.

## Decisions needed before implementation

1. **App hosting:** keep the Next.js app on Vercel, or move the runtime to AWS with the database?
2. **Passwords:** preserve active users' passwords through first-login migration, or require password resets?
3. **Cutover window:** is a brief read-only/maintenance window acceptable?
4. **AWS placement:** preferred AWS region/account, and any data residency requirement?
5. **Email scope:** keep Resend for newsletters and use Cognito for account email, or move newsletter delivery to AWS too?

Data volume, current PostgreSQL version, user count, and storage size are not visible from this repository; collect them before selecting RDS size, backup retention, or migration duration.
