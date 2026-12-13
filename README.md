# The Real Ground

A bilingual English/Telugu newsroom website, digital-edition preview, direct-to-YouTube video section, and Supabase-backed content CMS.

## Run locally

1. Install Node.js 20 or later.
2. Run `npm install`.
3. This workspace has the supplied project URL prefilled in `.env`. The Vite config accepts the project's publishable key as either `SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_PUBLISHABLE_KEY`. If starting fresh, copy `.env.example` to `.env` and set both `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Apply `supabase/migrations/20261212230000_content_cms.sql` if setting up a new project.
5. Apply `supabase/migrations/20261213001000_public_news_portal.sql` in the Supabase SQL editor to add categories, story metadata, search, and view-count support.
6. To enable the private employee portal, apply `supabase/migrations/20261213004000_employee_access.sql` in the Supabase SQL editor.
7. Apply `supabase/migrations/20261213100500_refine_telugu_category_labels.sql` to update Telugu category names in an existing database.
8. Run `npm run dev` and open the local URL printed by Vite.

The Supabase URL and publishable/anon key are public client settings. `SUPABASE_SECRET_KEY` is not used by this frontend and must never be exposed in browser code or a deployed frontend. Keep `.env` out of source control; `.gitignore` excludes it. Never put a Supabase `service_role` key in browser code or a deployed frontend.

## Deploy a client preview with Vercel

1. Push this project to a GitHub repository. The `.gitignore` excludes `.env`, build output, dependencies, and Vercel's local project settings; commit `.env.example` only.
2. In Vercel, import the GitHub repository. The included `vercel.json` sets Vite, `npm run build`, and `dist` as the output directory.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the Vercel project's Environment Variables for Preview and Production, then deploy. These are public browser settings. **Do not add `SUPABASE_SECRET_KEY` or a service-role key to Vercel.**
4. Vercel serves the public site and the separate `/browse.html`, `/story.html`, `/admin.html`, and `/employees.html` pages. Publishing news requires the public-news migration and published content; the CMS and employee portal also require their respective Supabase migrations and authorized accounts.

## Enable the newsroom CMS

1. In Supabase Auth, create the initial newsroom user; public sign-up is not part of this site.
2. Run the following in the Supabase SQL editor, replacing the email:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'editor@example.com');
   ```

3. Open `/admin.html` and sign in with that account. The admin screen can create, edit, publish, unpublish and delete news stories and videos. A story may be published in English, Telugu, or both; the public pages use the available language when a translation is missing. Editors can assign categories, districts, tags, media, SEO details, featured priority, and breaking-news status.

Database row-level security keeps unpublished content private and restricts writes to newsroom editors/admins. Do not remove the supplied policies or expose a service-role key.

## Private employee ID tracker

The employee portal is available at `/employees.html`. Its roster and photos are private: employees can read only their own record, while HR/admin accounts can manage the roster. The employee access migration creates the tables, row-level security policies, and private photo bucket; apply it before using the page or importing records.

To grant HR access, first create the HR account in Supabase Auth and verify its email. Then run this in the Supabase SQL editor, replacing the email with that verified account:

```sql
insert into public.employee_access (user_id, employee_record_id, access_role)
select id, null, 'hr'
from auth.users
where lower(email) = lower('hr@example.com')
  and email_confirmed_at is not null
on conflict (user_id) do update
set employee_record_id = null, access_role = 'hr';
```

The workbook import preserves existing verified work emails and active/inactive states on reruns. You can validate the local workbook without uploading anything with `powershell -NoProfile -File scripts/import_employee_tracker.ps1 -DryRun`. After the migration is applied, ensure `.env` contains the Supabase project URL and server-only `SUPABASE_SECRET_KEY`, then run `npm run import:employees`. The importer reads the authorized tracker locally, uploads its embedded photos to the private bucket, and does not print employee details or credentials. Do not deploy the importer or secret key to the browser. After import, HR can add a unique work email to each employee record and invite each person through Supabase Auth. Employees sign in with their confirmed matching email to claim their own record.

## YouTube videos

The channel has not been created yet. Once it exists, editors can publish individual HTTPS YouTube watch, Shorts or `youtu.be` video URLs through the CMS. The public video card opens that exact video directly on YouTube. The CMS rejects non-YouTube URLs.

## Preview and launch notes

- The public portal reads published content from Supabase and includes breaking news, category and district browsing, featured/latest/most-read stories, date and text search, article media, related stories, and social sharing.
- District weather uses Open-Meteo's public geocoding and forecast APIs when a reader submits a place name; the page links to the provider for attribution.
- The e-paper is still a four-page sample preview; its copy is separate from the CMS and can be printed/saved as PDF.
- The story-tip form is a non-sending demo. Connect a secure submission workflow before collecting reader information.
- Search results, public categories, article metadata and view counting require the public-news-portal migration. Apply it before using the new portal.
- Newsletter delivery, moderated comments, ad placements, and production analytics remain for later phases. Before launch, add verified reporting, privacy/terms pages and a secure tip-submission service.
- Run `npm run build` to create the production bundle in `dist/`.
