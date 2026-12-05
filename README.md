# DOSR website (Next.js + TiDB + Vercel)

Public pages: Home, Lore (log style), Structure, Characters (hanging badges).
Panel (login with a personnel code such as DOSR-AD-DR-001): personnel accounts, master data
(divisions, ranks, roles, ...), lore logs and characters with photos.

## 1. Database
After `dosr-setup.sql`, also run `database/002-site-pages.sql` (adds the editable Rules, Join, FAQ, Staff, Updates,
Prologue and OC template pages): `node run-sql.mjs 002-site-pages.sql` from the `database` folder.

Run `database/dosr-setup.sql` (with `database/run-sql.mjs`) and `database/seed-admin.mjs` first (already done if your `dosr` database has 16 tables
and the account DOSR-AD-DR-001).

## 2. Run it on your computer
1. Install Node.js 20 or newer.
2. In this folder: `npm install`
3. Copy `.env.example` to `.env.local` and fill it in:
   - `TIDB_HOST`, `TIDB_USER`, `TIDB_PASSWORD`: from the Connect dialog of your TiDB resource
     (use the NEW password after you reset it; the username includes the prefix, like `xxxx.root`).
   - `SESSION_SECRET`: run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and paste the result.
   - `BLOB_READ_WRITE_TOKEN`: only needed for character photos (step 3 below). You can leave it empty for now.
4. `npm run dev`, then open http://localhost:3000 and log in at /login.

## 3. Put it online with Vercel
1. Put this folder in a GitHub repository (the `.gitignore` already keeps `.env.local` out).
2. In Vercel: Add New, Project, import the repository.
3. Settings, Environment Variables: add the same variables as in `.env.local`
   (TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD, TIDB_DATABASE, SESSION_SECRET).
4. For photos: in the Vercel project open Storage, create a Blob store and connect it to the project.
   Vercel adds `BLOB_READ_WRITE_TOKEN` for you. Redeploy afterwards.
5. Deploy.

## How access works
- Login uses the personnel code and password. Five wrong passwords lock the account for 15 minutes.
- Role and permissions are read from the database on every request, so archiving an account or
  changing a role takes effect at once.
- Roles (from seed.sql): ADMIN (everything), DIRECTOR (view master data, write lore and characters),
  STAFF (view master data), ADVISOR (view master data, advisory notes).
- Changing a rank creates a new code. The old code is kept in `personnel_code_history`; logging in with it
  and the right password shows the new code.

## Editing the public pages
Directors write Rules, How to join, FAQ, Staff and contact, Updates log, the prologue and the OC template
under Panel, Content, Site pages. Format: `## Heading`, `- bullet`, `1. step`, blank line between paragraphs.

## Not built yet
- A page where a member changes their own password.
- Descriptions of the four recruitment tracks and the OOC conduct text (placeholders until you write them).
