# TGN Africa database migration readiness

Prepared from the database restore bundle and the WordPress export dated 25 July 2026. The core records have been pushed to the confirmed new Supabase project. Media binaries and subscribers have not been imported. All 12 Auth accounts currently in the new project have the same temporary password and must change it at next login.

The single retained restore archive is `../TGN-Africa-database-restore-bundle.zip`. For a separate rebuild, extract it to a private temporary directory first; it contains contributor contact fields. For example: `unzip -q ../TGN-Africa-database-restore-bundle.zip -d /private/tmp/tgn-restore`.

## Ready to restore

- **11 authors, 917 topics, 271 publications, and 7 sermons** are in the archive's `recovery-tgn-restore/data/` directory and `recovery-tgn-restore/restore.sql` after extraction.
- Topic breakdown: **17 main, 71 subtopics, 829 subsections**.
- All 271 publication bodies and contributor/topic relations are present in the restore data.
- The restore SQL was checked against local PostgreSQL before import. The hosted target now has **22 migrations and 1,206 core records**: 11 authors, 917 topics, 271 publications, and 7 sermons. All 271 publication bodies are present.
- The hosted restore tables were empty before import. The restore SQL ran transactionally and the live row counts now match the bundle.

## Current target check

- The app's local Supabase URLs and keys reach project `tecopibpszoyailqzlgu`; the server key passed a read-only API check.
- All 22 migrations are applied; a post-push dry run reports no pending migrations. Storage buckets `publication-media`, `author-avatars`, and `sermon-media` exist.
- The new project has **0 Storage objects, 0 newsletter subscribers, 11 author profiles, and 12 Auth accounts**. All 11 active authors are linked to profiles; one additional Auth account has no linked profile. All 12 accounts are set to require a password change and the temporary password expires after 7 days.
- The local Supabase CLI is now linked to `tecopibpszoyailqzlgu`. A new `supabase/config.toml` was initialized for future commands.
- The hosted deployment environment has not been checked.

## Checklist

- [x] Core content export and restore SQL assembled.
- [x] Restore validated locally and imported to the hosted target.
- [x] Publication image and sermon audio gap lists prepared.
- [x] Confirm the new project and configure its app URLs/keys locally.
- [x] Apply the 22 migrations and import core rows.
- [ ] Export subscriber records, legacy WordPress/old Supabase accounts, and any interaction/history data you want to preserve.
- [x] Provision temporary logins for all 12 Auth accounts currently in the new project and require a password change.
- [ ] Recover or replace the missing article images, author avatars, sermon covers, and sermon recordings.
- [ ] Apply migrations, import core rows, upload media, and update media paths.
- [ ] Preview the site, verify imports and email/audio/image flows, then cut over.

## Still needed before the new site can be complete

### New project and app configuration

1. Confirm hosting variables match the new project. Required app variables include `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, and `SUPABASE_SECRET_KEY`.
2. Configure newsletter delivery for the new deployment: `RESEND_API_KEY`, `NEWSLETTER_FROM_EMAIL`, and `NEXT_PUBLIC_SITE_URL`; set `ESV_API_KEY` if the scripture lookup feature is needed.
3. Upload recovered/replacement media and update cover/audio/avatar paths.
4. Import subscriber records if an export is recovered; review the one Auth account without a linked profile and restore any legacy users/roles from an export if needed.
5. Preview the site and verify the media/auth/email flows before any domain switch.

### Images and media

- `publication-image-manifest.csv` has one row per publication.
- **106 publications** already point to local image files in the app bundle. These are reusable fallback/featured-study covers, not all original article photographs.
- **165 publications** point to the unavailable old Supabase media host. The WXR maps **133 publication rows to 132 distinct WordPress thumbnail URLs**; URLs are references only—the WXR contains no image binaries. They are candidates to download, not confirmed retrievable files.
- **32 publication rows** have no matching thumbnail in the WXR and need a manual source lookup or replacement.
- The recovery bundle has **15 image files total**, including the seven local article cover/fallback assets, two saved Gravatar images, one embedded image, and brand images. **No original WordPress article-thumbnail binaries were recovered.**
- **11 author avatar paths** need attention: 9 old Supabase URLs are unavailable, 2 Gravatar images are saved in the recovery bundle.
- **7 sermon cover paths** still point at the old Supabase Storage host.
- Upload final image binaries to `publication-media` / `author-avatars` as needed and change the database paths to the new Storage URLs. The 106 local paths can stay local if the app deployment keeps those public assets.

### Subscribers, logins, and activity

- **Subscriber count is unknown.** No subscriber export was found in the recovery files or WordPress export. Get a CSV/database export from the old newsletter source or its provider. `subscriber-import-template.csv` contains the new table's non-token fields. Preserve active/unsubscribed state and genuine consent dates; never reactivate unsubscribed people by default. New unsubscribe tokens should be generated on import.
- The bundle does not contain the old Supabase Auth users or passwords. The new project now has temporary logins for its 12 current Auth accounts; 11 are linked to active author profiles and one has no linked profile. Old WordPress/Supabase logins and subscribers were not recovered, so they still need an export if they must be preserved.
- The core restore covers only authors, topics, publications, and sermons. No row-level exports were found for profiles, editorial tasks, comments, likes, bookmarks, analytics events, site settings, reminder dismissals, comment likes, newsletter subscribers, notification states, email updates, sermon analytics, or admin activity. Article counts visible in the crawl are reference-only, not event histories.
- The restore notes that drafts require another source. The WXR has **252 posts (250 published and 2 drafts)** and 571 attachment records; it should be checked for any WordPress-only draft/content that must be retained. The July WXR is a reference/export, not the main database restore.
- The recovery crawl preserves public page snapshots, About/Resources content, article text, and three observed redirect aliases. Compare those with the rebuilt app so static pages and old links are accounted for too.

### Audio

- Seven sermon records are ready; **0 sermon audio binaries** are in the recovery bundle, and all 7 saved audio URLs reference the unavailable old Supabase project.
- `sermon-audio-recovery.csv` tracks all seven. Public sources match five titles, but this pass did not retrieve an MP3 from any source. Two sermons still lack a located source.
- Two loose MP3s exist in Downloads, but neither matches any of the seven sermon records; don't import them as sermon audio without verifying what they are.

## Cutover sequence

1. Secure exports for subscribers, old Auth users/roles, drafts, interactions, analytics, and email updates from the old database/provider if available.
2. Finalize and verify image/audio binaries; record file checksums and filenames.
3. Create the new Supabase project and configure local/hosting secrets outside this checklist.
4. Core migrations and records are already applied; upload media and update paths next.
5. Import subscribers with suppression/consent states intact; reconcile legacy users and profiles from any recovered export.
6. Preview and verify row counts, image rendering, audio playback, newsletter opt-in/unsubscribe, login/RLS, article links, and redirects.
7. Take a fresh backup and only then point the production deployment/domain at the new project.

## Source files

- Core data and SQL: `../TGN-Africa-database-restore-bundle.zip` (extract to a private temporary directory before use)
- WordPress XML used for thumbnail mapping: `~/Downloads/tgn.WordPress.2026-07-25-3.xml`
- This folder contains working manifests only; there are no subscriber records or recovered sermon binaries here.
