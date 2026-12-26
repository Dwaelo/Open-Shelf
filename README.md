# Open Shelf

A free, open-source book library. Anyone can read. Signed-in readers keep a shelf. The owner uploads books.

Reads EPUB, PDF, TXT and Markdown. Plain HTML, CSS and JavaScript with no build step, backed by Supabase.

## Set up
1. Create a project at supabase.com.
2. In the SQL Editor, run all of `schema.sql`.
3. Copy your project URL and anon key into `config.js`.
4. Put the folder online with Netlify, Vercel, Cloudflare Pages or GitHub Pages.
5. In Supabase, open Authentication > URL Configuration and set Site URL to your web address.
6. Open your site, sign in with your email, then run the last line of `schema.sql` with your email. Refresh. The Upload tab appears.

Supabase's built-in email sender is heavily rate limited. Connect your own SMTP provider before inviting readers.

## Project Gutenberg
`netlify/functions/gutenberg.mjs` searches Gutenberg's catalogue and fetches a book from a mirror only when someone opens it. Nothing is stored. It needs Netlify, deployed from the Git repository. Gutenberg books are public domain in the United States; check the law where you are.

## Run on your computer
`python3 -m http.server 8000`, then open http://localhost:8000 and add that address to the allowed redirect URLs.

## Before you go public
- Upload only books you have the right to share. Files in storage are public.
- Anyone can send a request or report, so add a captcha or rate limit if spam arrives.
- Add your own terms, privacy policy and copyright contact.

## Licence
MIT. See `LICENSE`. It covers the code, not the books you upload.

## Open Library

On the live site the search bar also asks [Open Library](https://openlibrary.org/developers/api) for matching books, straight from the visitor's browser. These are listed with links to borrow or buy; no book files are copied.

## OpenStax textbooks and genres

`netlify/functions/openstax.mjs` lists OpenStax's current textbooks; readers open them on openstax.org, so the large files never use this site's bandwidth. They are Creative Commons works (most are CC BY-NC-SA): keep the credit, and do not charge for them or place them next to advertising without permission. The **Genres** menu lists these plus books from Open Library.

## Accounts

`auth.js` draws the sign-in pop-up and the sign-up page (`#signup`). Accounts use an email and password; email is used to confirm new accounts and to reset passwords, so set up a custom SMTP service in Supabase.
