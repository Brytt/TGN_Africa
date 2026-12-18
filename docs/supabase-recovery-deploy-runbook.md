# Deploy TGN Africa on the recovered Supabase project

**Target project ref:** `tecopibpszoyailqzlgu`  
**Old project ref seen in media URLs:** `eiltvtbrbtfhegrvlgdb` — do not use this as the app's target.

This runbook assumes the recovery notes in [`migration-prep/README.md`](../migration-prep/README.md) are still accurate. Those notes say the replacement project has 22 migrations, the restored core content (11 authors, 917 topics, 271 publications, 7 sermons), and the three Storage buckets. They also say the deployment environment has not been checked.

## 1. Confirm and protect the new project

1. In the Supabase Dashboard, open the project whose ref is `tecopibpszoyailqzlgu`. Confirm it is the upgraded project and that its database is healthy.
2. Open **Database → Backups** and confirm backups are available. Supabase's paid plans include daily database backups; backup availability/retention depends on plan. Database backups do **not** include Storage object bytes, so keep a separate copy of media files. [Supabase backup guide](https://supabase.com/docs/guides/platform/backups)
3. Do not run `supabase db reset --remote`, `npm run supabase:seed`, or `npm run supabase:import-wordpress` against the recovered project. The core records have already been restored; those commands are unnecessary for this deployment and may change the recovered content.

## 2. Verify database migrations without changing data

The local repository contains 22 Supabase migrations. The recovery notes say all 22 are already applied, so the expected result is no pending migrations.

From the project folder:

```bash
npx supabase login
npx supabase link --project-ref tecopibpszoyailqzlgu
npx supabase migration list --remote tecopibpszoyailqzlgu
npx supabase db push --dry-run --remote tecopibpszoyailqzlgu
```

Check the CLI's `Target:` line and the project ref before proceeding. If the dry run says there are no changes, stop here; the database schema is already deployed. If it lists a migration, review that migration before applying it. Only then, if it is intended for this project, run:

```bash
npx supabase db push --remote tecopibpszoyailqzlgu
```

The CLI's `--dry-run` previews migrations; `db push` applies unapplied migrations. Avoid `--include-seed` on this recovered production project. [Supabase migration deployment guide](https://supabase.com/docs/guides/deployment/database-migrations)

## 3. Set up production Auth and email

In the new Supabase project:

1. Open **Authentication → URL Configuration**. Set **Site URL** to the real production website URL, for example `https://www.example.com`.
2. Add these allowed redirect URLs, replacing the domain with the production domain:
   - `https://www.example.com/auth/callback`
   - `http://localhost:3000/auth/callback` for local development
   - Add a narrowly scoped Vercel preview pattern only if staff need to test Auth on preview deployments.
3. Keep email confirmation enabled. Configure custom SMTP before inviting staff or testing password reset. Supabase's built-in mail service is for testing, can send only to team addresses, and is limited to 2 emails per hour. [Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

Resend can send Supabase Auth mail over SMTP. In Supabase's SMTP settings, use Resend's current SMTP details from its dashboard; the documented host is `smtp.resend.com`, username `resend`, and the Resend API key as the SMTP password. Use a verified sender. The app's existing `RESEND_API_KEY` for newsletter mail does not configure Supabase Auth by itself. [Resend SMTP settings](https://resend.com/features/smtp-service)

### Create the first admin account

1. After SMTP and redirects are set, create one account at `/account/register` with the admin's own email and a unique password. Confirm the email from the inbox.
2. In the local repo, first confirm `.env.local` points to the new project: its `SUPABASE_URL` host should contain `tecopibpszoyailqzlgu`. Do not paste keys into chat or source control.
3. Promote that confirmed user:

   ```bash
   npm run supabase:promote-admin -- admin@example.com
   ```

   Replace the email with the account just created. This project script reads `.env.local`, assigns the `admin` role, and links the account to an author profile.

4. Sign in at `/admin/login`. Invite staff one at a time through **Admin → Authors** so each person gets their own invitation and password setup.

The recovery notes report 12 Auth accounts created with one shared temporary password and a 7-day expiry. Check the current users in **Authentication → Users**. Do not rely on that shared password; issue individual resets/invitations. Do not run `npm run supabase:provision-authors` as written: it assigns the same supplied temporary password to every active author.

## 4. Point the Vercel deployment at the new project

In **Vercel → Project → Settings → Environment Variables**, update the Production values. Add them to Preview too if preview deployments should connect to the recovered project:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | New project's URL shown in Supabase, expected `https://tecopibpszoyailqzlgu.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | New project's publishable key. The build maps this public key and URL into the browser client configuration. |
| `SUPABASE_SECRET_KEY` | New project's secret key; server-only and never exposed to browser code. |
| `NEXT_PUBLIC_SITE_URL` | Canonical production website URL |

The code also accepts the older `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` names as fallbacks. Prefer the canonical names in the table above. Supabase publishable keys are safe for browser use; secret keys bypass RLS and must stay server-only. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

Keep existing `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, and `ESV_API_KEY` values if those services are still in use. After changing Vercel variables, create a **new Production deployment**; existing deployments do not receive updated environment values until redeployed. [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables)

## 5. Upload images and media

The recovery notes say the new project has **zero Storage objects**. Creating buckets does not restore the original image/audio files. Current buckets are:

- `publication-media` — publication and sermon cover images.
- `author-avatars` — contributor profile photos.
- `sermon-media` — sermon audio/video uploads.

Use the app's admin editors so each upload also saves its URL to the matching database record:

1. **Articles:** open **Admin → Content**, edit a publication, use **Upload cover**, then save the publication.
2. **Contributor photos:** open **Admin → Authors**, edit a profile, upload the picture, then save the profile.
3. **Sermon cover/audio/video:** open **Admin → Sermons**, upload the cover or media, then save the sermon.

Do not only upload files in the Supabase Storage dashboard. The article, author, or sermon row must also point to the new object URL. Old `eiltvtbrbtfhegrvlgdb.supabase.co` media URLs refer to the unavailable project and need replacement.

The single retained data restore is `TGN-Africa-database-restore-bundle.zip`. It includes contributor contact fields, so extract it to a private temporary directory before using it (for example, `unzip -q TGN-Africa-database-restore-bundle.zip -d /private/tmp/tgn-restore`). Start with `recovery-tgn-restore/media/` inside that temporary directory and use `migration-prep/publication-image-manifest.csv` to track old paths and possible WordPress source URLs. The recovery notes estimate 106 publications can use local images already in the app, 165 currently refer to the old Supabase host, and 32 need an image source or replacement. The bundle has no sermon audio binaries; locate the originals or use valid external media links.

The app accepts image source files up to 50 MB and converts them to WebP before storage; the storage buckets still cap the processed files at 10 MB for publication covers and 5 MB for author avatars. Sermon audio/video uploads are capped at 50 MB. Upgrading the Supabase plan does not raise app or bucket limits automatically. If larger files are needed, change the project's global and bucket limits and the relevant app limit together. Supabase recommends resumable/S3 uploads for files above 6 MB. [Supabase Storage upload limits](https://supabase.com/docs/guides/storage/uploads/file-limits)

## 6. Check the deployment end to end

After the Vercel production deployment is ready:

- Confirm the homepage, `/articles`, `/topics`, `/sermons`, and `/search` load recovered content.
- Confirm article cover images render and author photos display after upload.
- Sign in at `/admin/login`; test an individual staff invite and password reset.
- Create or edit one test publication and one test sermon; upload a small image and a small media file, then confirm the public page can load them.
- Test newsletter subscribe/unsubscribe after subscriber records and email delivery are configured.
- Check browser/network logs for requests to the old project host `eiltvtbrbtfhegrvlgdb.supabase.co` and replace remaining asset references.

The recovered project currently has no imported newsletter subscribers, old user identities, interaction history, or sermon audio files according to the recovery notes. Restore those only if a trustworthy export/source becomes available. Preserve unsubscribed status and consent dates when importing subscriber records.
