TGN Africa restore bundle

This bundle prepares the recoverable published data for a separate Supabase rebuild.
The original live-site recovery ZIP remains the source archive for HTML, readable text,
public page payloads, and content such as About and Resources pages.

Restore order
1. Create a separate Supabase project and apply the repository's Supabase migrations.
2. Run restore.sql against the rebuilt project before seeding content. It inserts
   contributors, the topic hierarchy, publications, then sermons in one transaction.
   It preserves recovered IDs and slugs. A duplicate ID, slug, or other constraint
   conflict aborts the transaction. If the target already has content, reconcile it
   with the JSON records before importing.
3. Match recovered images and documents to their source URLs using reference/media-index.json.
   Files with a saved status are included in this bundle. The original cover, avatar,
   audio and inline media references are retained. Upload any replacement files and
   update their references before opening the rebuilt site to visitors.
4. Check article URLs, contributor attributions, topic navigation, search, and sermon
   playback in a preview deployment before switching the production environment.

Contents
data/ contains database-column JSON for contributors, topics, publications and sermons.
restore.sql is the standalone PostgreSQL import for those same records.
reference/ contains source media URLs, unavailable page URLs, observed legacy redirects,
and article engagement details present in the archive.
summary.json has record counts. validation.json describes the local PostgreSQL test.
SHA256SUMS.txt lists file checksums.

Scope and defaults
All recovered contributor bylines, public-profile data, article bodies and formatting,
publication dates, tags, categories, and topic relationships are preserved. Topic sort
positions come from the order shown in the public listing. The three redirect aliases
observed during the crawl are stored in publication import metadata.
Database-managed fields absent from the source use schema defaults or NULL. Contributor
login identities, permission grants, and profiles are not recreated. Some unavailable
media URLs still target the original Supabase host. The bundle includes sermon records
and their URLs, with no recovered sermon audio binaries.
Subscriber records, drafts, authentication records, and underlying user interaction
history require another source. Article counts visible in the archive are kept in the
reference data rather than recreating individual engagement events.

Keep this archive private. It includes contributor contact fields. Nothing in this
bundle was applied to a hosted database or published.
