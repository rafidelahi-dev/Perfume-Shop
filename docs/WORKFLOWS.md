# Cloud Perfume BD — Workflow Diagrams

Source of truth for every user-facing and superadmin-facing workflow on
this platform, in [Mermaid](https://mermaid.js.org/) syntax. Two uses:

1. **Paste the Mermaid block** into the [Mermaid Live Editor](https://mermaid.live)
   or any Mermaid-aware tool (Notion, Obsidian, GitHub markdown itself)
   to render it instantly.
2. **Paste the "Quote for an AI diagram tool"** under each diagram into
   any AI diagramming product (Eraser.io, Whimsical AI, napkin.ai, etc.)
   that takes a plain-English brief instead of Mermaid syntax.

Diagram type is picked per workflow, not fixed — whichever fits the
shape of the thing being described (flowchart for a branching decision
loop, sequence diagram for a multi-actor process over time, state
diagram for an entity's lifecycle, etc.).

**Maintenance rule:** every time a new workflow, role, or decision path
is added to the superadmin panel or the user/seller experience, add it
here — either as a new numbered workflow section, or as a new
branch/step in an existing diagram if it extends one. `CLAUDE.md` points
here so this stays the first place anyone (human or Claude) looks
before touching role/permission/workflow logic.

---

## 1. Superadmin Daily Operations Workflow

**Type: Flowchart.** This is one actor (the superadmin) running a
repeatable decision loop across five panel sections — a flowchart reads
better than a sequence diagram because the "actors" here are really
just decision branches, not back-and-forth messages between parties.

Covers: Sellers, Listings, Reviews, Blog, and Perfumes (full CRUD as of
2026-09-29).

```mermaid
flowchart TD
    Start([Superadmin logs in]) --> Sellers{Any seller reported\nor looks suspicious?}

    Sellers -- Yes --> SellerDecision{Suspicious or\nclearly abusive?}
    SellerDecision -- Suspicious --> SellerFlag[status → flagged\ncannot create listings]
    SellerDecision -- Abusive --> SellerBan[status → banned\nlistings hidden]
    SellerFlag --> Listings
    SellerBan --> Listings
    Sellers -- No --> Listings{Any listings\nto moderate?}

    Listings -- Yes --> ListingCheck{Listing looks fake\nor abusive?}
    ListingCheck -- Yes --> ListingAction[Hide / flag / delete listing]
    ListingCheck -- No --> Reviews
    ListingAction --> Reviews
    Listings -- No --> Reviews{New reviews\nto moderate?}

    Reviews -- Yes --> ReviewCheck{Fake, off-topic,\nor abusive?}
    ReviewCheck -- Yes, with reason --> ReviewFlag[Flag review + reason\nreviewer sees it on their dashboard]
    ReviewCheck -- Clearly fraudulent --> ReviewDelete[Hard delete review]
    ReviewCheck -- No, just negative --> ReviewKeep[Leave as-is —\nnegative-but-real is the trust asset]
    ReviewFlag --> Demand
    ReviewDelete --> Demand
    ReviewKeep --> Demand
    Reviews -- No --> Demand{Check demand_requests:\nwhat are people\nasking to be notified about?}

    Demand --> Perfumes{Catalog gap?\nnew perfume needed,\nor existing page\nneeds real content?}

    Perfumes -- Need new page --> PerfumeCreate["/superadmin/perfumes →\nAdd new perfume\n(brand, name required;\nslug auto-generated)"]
    Perfumes -- Fix existing page --> PerfumeEdit[Card grid: red/green dots show
what is missing → expand card →
Edit notes, accords,\nhouse description,\nSEO meta fields]
    Perfumes -- Add fake-spotting guide --> PerfumeVerify[Fill batch code /\npackaging notes →\nSave & Verify]
    Perfumes -- Duplicate/bad entry --> PerfumeDelete{Any listings\nreference it?}
    PerfumeDelete -- Yes --> PerfumeBlocked[Delete blocked —\nreassign/remove listings first]
    PerfumeDelete -- No --> PerfumeGone[Deleted —\ndemand\nrequests cascade-delete;\nreviews keep, perfume_id set null]

    Perfumes -- Cannot confirm it exists --> PerfumeHide["Set perfumes.is_hidden = true in Supabase\n(no admin button yet): page, search and\nsitemap drop it, admin still sees it"]
    PerfumeHide --> Blog
    PerfumeCreate --> Blog
    PerfumeEdit --> Blog
    PerfumeVerify --> Blog
    PerfumeBlocked --> Blog
    PerfumeGone --> Blog

    Blog{Blog posts\nawaiting review?}
    Blog -- Yes --> BlogDecision{Publish or reject?}
    BlogDecision -- Publish --> BlogPublish[status → published]
    BlogDecision -- Reject --> BlogReject[status → rejected + reason]
    Blog -- No --> Social

    BlogPublish --> Social
    BlogReject --> Social

    Social[Post as "Cloud Perfume Team"\non FB/IG — never as a fake\nregular user] --> Done([Done for today])
```

**Quote for an AI diagram tool:**

> Draw a flowchart titled "Superadmin Daily Operations Workflow" with
> one start node "Superadmin logs in" and one end node "Done for
> today." It's a single-actor decision loop through six sections in
> order: Sellers, Listings, Reviews, Demand Requests, Perfumes, Blog,
> then a final "post on social media as the brand, never as a fake
> user" step before Done. For Sellers: decision "any seller reported or
> suspicious?" → if yes, decision "suspicious or clearly abusive?" with
> two branches: Flag (cannot create listings) or Ban (listings hidden)
> — both rejoin the flow. New accounts need no approval. For Listings: decision "any to moderate?" → if yes, decision
> "fake or abusive?" → yes leads to hide/flag/delete, no continues. For
> Reviews: decision "new reviews?" → if yes, decision "fake, off-topic,
> or abusive?" with three outcomes: flag with a reason (visible to the
> reviewer), hard delete (only for clear fraud), or leave alone
> (explicitly note: negative-but-real reviews are kept, not flagged).
> For Demand Requests: single step "check what perfumes people are
> asking to be notified about." For Perfumes: decision "catalog gap?"
> with four branches: create a new perfume page (brand + name required,
> slug auto-generated), edit an existing page's content, verify it by
> filling in a fake-spotting authenticity guide, or delete a duplicate
> — the delete branch has its own sub-decision "any listings still
> reference it?" where yes blocks deletion and no proceeds (and
> deleting cascades to demand requests, while
> reviews are kept with their perfume link cleared). For Blog: decision
> "posts awaiting review?" → publish or reject with a reason. Use
> diamond shapes for every decision point and rectangles for actions.

---

## 2. User → Seller Journey (Signup to Sale)

**Type: Sequence diagram.** This workflow is genuinely multi-actor and
time-ordered — a Visitor, the System, the Superadmin, and a Buyer each
take turns — so a sequence diagram is the right shape, not a flowchart.

Key fact this diagram encodes: **"seller" is not a separate account
role.** Every account starts as `role: user, status: active` and can
list right away — no approval step. A superadmin can later move
`profiles.status` to `flagged` or `banned`; there is no third role.

```mermaid
sequenceDiagram
    actor V as Visitor
    participant S as System (Next.js + Supabase)
    actor A as Superadmin
    actor B as Buyer

    V->>S: Sign up (email/password)
    S->>S: Create profiles row\n(role: user, status: active)
    S-->>V: Dashboard opens, can\ncreate listings immediately

    V->>S: Create listing\n(brand, sub_brand, name, price,\ntype: intact/partial/decant, photos)
    S->>S: Autocomplete pulled from\nperfume_score table\n(separate from perfumes catalog)
    S-->>V: Listing live at\n/perfumes/[username]

    Note over B,S: Meanwhile, on the catalog side

    B->>S: Visit /fragrance/[slug]
    alt Perfume has active listings
        S-->>B: Show listings grid\n(seller, price, contact)
        B->>V: Contact seller directly\n(no in-app checkout)
    else Perfume has zero listings
        S-->>B: Show "Notify Me" /\n"Request a Decant" buttons
        B->>S: Click Notify Me
        S->>S: Insert row into demand_requests
        S-->>B: Toast: "Got it — we'll reach\nout when it's back"
    end

    B->>S: Submit review\n(rating, owns_bottle, climate,\nlongevity, occasion)
    S->>S: Insert into reviews\n(is_flagged: false, is_hidden: false)
    S-->>B: Review visible on\npublic fragrance page
    opt Superadmin flags or bans a seller
        A->>S: Open /superadmin/sellers
        A->>S: Flag (blocks new listings) or Ban (hides listings)
    end

    opt Seller has no phone/WhatsApp/Facebook
        A->>S: Open seller row, see email and contact status
        A->>S: Click "Email: add contact details" (needs an email on file)
        S-->>V: Resend email linking to /dashboard/profile (max 1 per 3 days)
    end

    opt Superadmin moderates
        A->>S: Open /superadmin/reviews
        alt Review looks fake/abusive
            A->>S: Flag with reason
            S-->>B: Reviewer dashboard shows\n"Flagged by moderators: <reason>"\n(review stays public)
        else Clearly fraudulent
            A->>S: Hard delete
            S-->>S: Removed everywhere
        end
    end
```

**Quote for an AI diagram tool:**

> Draw a sequence diagram titled "User → Seller Journey (Signup to
> Sale)" with four lanes: Visitor, System (Next.js + Supabase), Superadmin,
> Buyer. Sequence: Visitor signs up → System creates a profile row with
> role "user" and status "active" → the Visitor can create listings
> immediately, no approval. The Visitor then creates a listing (brand, sub-brand, name, price, listing
> type of intact/partial/decant, photos) — note that the brand/name
> autocomplete pulls from a separate table called perfume_score, not
> the main perfume catalog table — and the listing goes live on their
> public profile page. In parallel, a Buyer visits a perfume's catalog
> page. Branch: if that perfume has active listings, show the listings
> grid and the buyer contacts the seller directly outside the app (no
> in-app checkout exists). If it has zero listings, show "Notify Me" and
> "Request a Decant" buttons instead; when clicked, the System inserts a
> row into a demand_requests table and shows a confirmation toast. After
> that, the Buyer submits a review (rating, whether they own the bottle,
> climate performance, longevity, occasion) which the System stores and
> immediately shows on the public page. Finally, show an optional
> moderation branch: the Superadmin opens the reviews admin page, and
> either flags a suspicious review with a reason (which becomes visible
> on the reviewer's own dashboard, but the review stays visible to the
> public) or hard-deletes a clearly fraudulent one (removed everywhere).
> Use dashed return arrows for system responses and solid arrows for
> actions/requests, with alt/opt blocks for the branching parts.

---

## 3. Password Reset (Email OTP)

```mermaid
sequenceDiagram
    actor U as User
    participant W as /reset page
    participant S as Supabase Auth
    participant H as send-email-hook
    participant R as Resend
    U->>W: Enter email
    W->>S: resetPasswordForEmail(email)
    S->>H: Send Email hook (recovery, 6-digit token)
    H->>R: Email containing OTP code
    R-->>U: "Your password reset code"
    U->>W: Enter code + new password
    W->>S: verifyOtp(email, token, recovery)
    alt code valid
        W->>S: updateUser(password)
        W->>S: signOut()
        W-->>U: Redirect to /login
    else wrong / expired
        W-->>U: Error, offer resend (60s cooldown)
    end
```

Code (not link) is used because email link-scanners consume single-use links before the user clicks.

---

## 4. Drop Your Partials (Public Entry Point)

```mermaid
flowchart TD
    A[Navbar: Drop your partials] --> B[/partials: partial listings only]
    B --> C{Visitor action}
    C -->|Browse| D[Open listing, contact seller]
    C -->|Drop yours here| E{Signed in?}
    E -->|Yes| F[/dashboard/listings?type=partial form]
    E -->|No| G[/signup?next=listings form] --> F
```

---

## 5. Sell Post Feed, Alerts and Wanted Requests

```mermaid
flowchart TD
    A[Navbar / banner: Sell Post] --> B[/perfumes feed: chips, sort, New today]
    B -->|No results for search| C{Signed in?}
    C -->|Yes| D[Notify me saves perfume_alerts row]
    C -->|No| E[/signup?next=/perfumes]
    D --> F[/dashboard/alerts: new matching posts]
    B --> G[Listing page]
    G --> H[Share WhatsApp / Facebook / copy link]
    G --> I[Follow seller saves seller_follows row] --> F
    G --> J[Report post saves listing_reports row for admin review]
    K[Seller: /dashboard/listings] --> L[Mark sold / Relist sets listings.status]
    K --> M[Copy FB post: paste into Facebook group]
    L --> B
    N[/wanted: buyer posts a request] --> O[Sellers message buyer via WhatsApp / Messenger / call]
    P[pg_cron, Fridays 10:00 Dhaka] --> Q[/api/digest with CRON_SECRET]
    Q -->|new matches since last seen or last digest| R[Resend email with unsubscribe link]
    R --> F
```

---

## 6. Reviews and Polls on a Fragrance Page

Anyone can read. Only logged-in users interact. Logged-out visitors see the
five stars, an "Add a review" button and poll results, but no vote controls.

```mermaid
flowchart TD
    A[Visitor opens /fragrance/slug] --> B{Logged in?}
    B -- No --> C[Sees stars, results, reviews]
    C --> D[Clicks a star or Add a review]
    D --> E["/login?next=/fragrance/slug?rate=N or ?review=1"]
    E --> F[Logs in or signs up]
    F --> G[Back on fragrance page]
    B -- Yes --> G
    G --> H{Resume params?}
    H -- rate=N --> I[Rating saved, comment box opens]
    H -- review=1 --> J[Comment box opens]
    H -- none --> K[Normal page]
    K --> L[Tap a star: saved instantly]
    L --> M[Optional: text, up to 4 photos, own it, knows seller, anonymous]
    K --> N[Tap polls: day or night, gender, longevity, projection, value, climate, place]
    K --> O[Report a review]
    O --> P[Flagged: superadmin reviews, can hide, unflag or delete]
```

Rules: one review per user per perfume (edited in place). Single-choice polls
replace the previous pick; yes/no polls take yes, no or cleared. Poll bars show
after 3 voters. Hidden reviews never appear publicly. Limits: 10 reviews/hour,
60 vote writes/hour. "Knows the seller" is a disclosed badge; sellers never post
as fake customers.

## 7. Seller Ratings

Per seller, not per listing. One rating per (seller, reviewer); stars alone are
valid, a short line (max 500 chars) is optional. Sellers cannot rate themselves.

```mermaid
flowchart TD
    A[Visitor opens /perfumes/username] --> B[Sees average, count, ratings]
    B --> C{Logged in?}
    C -- No --> D[Clicks star or Rate this seller]
    D --> E["/join?next=/perfumes/username?rate=N or ?review=1 (section 8)"]
    E --> F[Back on seller page, rating applied]
    C -- Yes --> G{Own profile?}
    G -- Yes --> H[No rating controls]
    G -- No --> I[Tap a star: saved instantly]
    I --> J[Optional one-line comment]
    B --> K[Report a rating]
    K --> L[Superadmin /superadmin/reviews: unflag, hide or remove]
```

The average shows next to the seller name on the seller page and on each
listing's "Meet the Seller" card. Limit: 10 new seller ratings/hour per user.

## 8. Quick Join, Share Link and Retention Loop

`/join` is the low-friction signup for people who only want to rate or vote:
Google, or phone number plus a 6-digit code. No username, name or password; the
`handle_new_user` trigger generates a username (collision-safe). Sellers still
use `/signup`: Google, or phone/email plus a password. Phone and email are
verified with a 6-digit code (SMS or email) before the account exists, and the
password is then used for `/login`. `/login` takes one field: whatever contains
an "@" is treated as email, otherwise as a BD phone number. Profile details are
edited later in the profile page. Logged-out stars on fragrance and seller pages
send people to `/join`; `/login` stays one click away.

Email codes need the Supabase "Confirm signup" template to include
`{{ .Token }}` and a working SMTP sender.

Google returns with a `?code`. `proxy.ts` forwards a code-bearing request on a
protected route to `/auth/callback`, which exchanges it for a session cookie and
redirects to `next`.

```mermaid
flowchart TD
    A[Logged-out visitor taps star or Add a review] --> B["/join?next=page?rate=N or ?review=1"]
    B --> C{Method}
    C -- Google --> D[OAuth, returns to next]
    C -- Phone --> E[Enter number, receive code]
    E --> F[Verify code, account auto-created]
    D --> G[Back on page, rating or composer applied]
    F --> G
    H[Seller dashboard: Ask friends for reviews] --> I[Copy WhatsApp or Messenger text]
    I --> J["Friend opens /perfumes/username?review=1 or /fragrance/slug?review=1"]
    J --> K[Page scrolls to the review section]
    K --> A
    G --> L[Dashboard: N people voted on perfumes you reviewed, rate more list]
    L --> M[Reviewer returns to rate more fragrances]
```

Friends may review; the "knows seller" badge discloses it. A seller never posts
as a fake customer. The dashboard activity card counts other people only and
never shows who they are.

## 9. Seller Pass (Tiers, Share Card, Join Bar)

Every seller has a public Seller Pass at `/perfumes/username`: a dark/gold header
card, then tabs for Listings and Ratings. The tier comes from non-hidden seller
ratings only, computed in SQL (`get_seller_pass`), never in the app.

Tier needs enough ratings AND a minimum average (Silver 4.2, Gold 4.4,
Platinum 4.5). Rating counts step up as the community grows (`tier_config`):

| Members | Silver | Gold | Platinum |
|---------|--------|------|----------|
| 0+ | 20 | 35 | 50 |
| 150+ | 50 | 75 | 100 |
| 200 | 100 | 125 | 150 |
| 201+ | 100 | 150 | 200 |

A tier once earned is kept (`tier_floor`) when the bar rises. Founding sellers
(first 100 signups) show a FOUNDING #nnn badge. Phone-verified signups show
VERIFIED PHONE and their contact number is locked in the profile form.

```mermaid
flowchart TD
    A[Reviewer rates a seller, section 7] --> B[DB trigger refreshes tier and floor]
    B --> C[Seller page revalidates, max 5 min]
    C --> D[Seller Pass header: tier, badges, rating, listings, member since]
    D --> E[Share link /perfumes/username]
    E --> F[WhatsApp or Messenger shows generated card image]
    F --> G[Visitor opens the page, logged out]
    G --> H[Join bar: Get your card]
    H --> I["/signup?next=/perfumes/username (section 8)"]
    J[Superadmin /superadmin/sellers] --> K[Freeze tier or Unfreeze tier]
    K --> L[Tier hidden on page and card, listings and ratings stay]
    L --> C
```

The card image is `/perfumes/username/opengraph-image` (1200x630, avatar or
initial, name, tier, stats). Names with non-Latin letters fall back to
`@username` on the card only. Seller website is optional, http(s) links only.

## 10. Seller Tools (Fast Listing, Bulk Import, Pricing and Profit)

A seller can post one perfume in a few taps, bring a whole stock list in
at once, keep it fresh, and track profit privately. Costs live in
owner-only tables (`listing_costs`, `seller_settings`), never on the
public `listings` table.

```mermaid
flowchart TD
  A[Seller dashboard] --> B{How many perfumes?}
  B -->|One| C[Add listing: photos, perfume, type chips]
  C --> C1{Decant?}
  C1 -->|Yes| C2[Set price per ml, tap sizes, prices fill in]
  C1 -->|No| C3[Pick size, enter price]
  C2 --> D
  C3 --> D[Optional private cost -> suggested price]
  D --> E[Post / Post and add another with same details]
  B -->|Many| F[Import stock]
  F --> G[Upload xlsx/csv or paste Excel cells or WhatsApp list]
  G --> H[Review table: auto brand match, fix rows, add photos in row order]
  H --> I[Publish ready rows, failed rows stay to fix]
  H --> H2[Save unfinished rows as drafts, finish later on any device]
  H2 --> H
  E --> J[My Listings]
  I --> J
  J --> K[Inline price edit, duplicate, bulk mark sold / relist / % price change / delete]
  J --> L[Stale after 14 days: overview nudge -> filtered list]
  J --> M[Pricing and profit: Simple margin rule or Detailed cost recipe, cost per listing, profit view]
  M --> M2{Pricing mode}
  M2 -->|Simple| M3[Flat per-ml rate + margin on cost, as before]
  M2 -->|Detailed| M4[Cost lines set once in My profit: bottle, box, sticker, own lines, each can differ per size, plus waste % and profit. Listing form fills decant prices from it; per-listing, per-size changes allowed]
  J --> Q{Name in our perfume list?}
  Q -->|No| Q1[Connect button: type the name, pick the perfume]
  Q1 --> Q2[Listing takes the catalogue brand and name, so it shows on the perfume page, in market prices and in Notify Me]
  J --> N[Mark sold logs the sale; decants: Log a sale by size, qty, price]
  N --> M
  O[Stalled seller: no listing, drafts waiting, or 14 days idle] --> P[Re-engagement email via /api/seller-nudge, dry run unless send=true, 14 day cooldown, unsubscribe link]
  P --> A
```

> **AI-tool quote.** "Seller has a stock list in Excel or WhatsApp. Show
> the path from import to live listings, and where each missing field
> (photo, price, size) is caught before publishing."

## 11. Seller Reminders (Superadmin)

```mermaid
flowchart TD
  A[Superadmin opens Seller reminders] --> B[List of sellers who got stuck: never posted, unfinished drafts, no post in 14+ days]
  B --> C{Who to email?}
  C -->|One person| D[Send to that person, confirm]
  C -->|Everyone| E[Send all, confirm]
  D --> F[Email sent, logged in seller_nudges]
  E --> F
  F --> G[Not emailed again for 14 days; unsubscribed people skipped]
```

Nothing is sent until the superadmin confirms. Sellers who qualified are re-checked at send time.

## 12. Footer Social Links (Superadmin)

```mermaid
flowchart TD
  A[Superadmin opens Social links] --> B[One row per platform: Facebook, Instagram, YouTube, TikTok, Threads, X]
  B --> C{Link box}
  C -->|Paste https:// link, Save| D[Stored in site_socials]
  C -->|Clear box, Save| E[Row deleted]
  D --> F[Icon appears in site footer; link added to home page sameAs schema]
  E --> G[Icon disappears from footer]
```

Only https links are accepted. Email is always shown in the footer. Visitors can read the table; only the superadmin API can change it.

## 13. Landing How-To Videos

```mermaid
flowchart TD
  A[Visitor scrolls the home page] --> B[Learn in 30 seconds section]
  B --> C{Pick a tab}
  C -->|Sign up| D[Video: create account with phone or email + OTP]
  C -->|Find a sell post| E[Video: search, filter, compare, message seller]
  C -->|Post a perfume| F[Video: add one sell post]
  C -->|Add many at once| G[Video: bulk import]
  D --> H[Try it now -> /signup]
  F --> H
  G --> H
  E --> I[Browse sell posts -> /perfumes]
```

Videos load only when the visitor presses play. They are Remotion animations (`npm run video:tutorials`), not recordings of the live site, so re-render them when the sign up, listing form or bulk import screens change.

## 14. Blog Drafts Written Outside the Editor

```mermaid
flowchart TD
  A[Owner gives topic + own notes or voice note] --> B[Claude writes Markdown draft with JSON front matter]
  B --> C[node scripts/blog/upsert-draft.mjs file.md]
  C --> D{Slug already exists?}
  D -->|No| E[Insert as draft]
  D -->|Yes, still draft| F[Update the draft]
  D -->|Yes, published| G[Refuse unless --force, which turns it back into a draft]
  E --> H[Superadmin clicks Preview in /superadmin/blog]
  F --> H
  H --> I{Looks right as a visitor would see it?}
  I -->|Yes| J[Edit -> Publish -> live on /blog]
  I -->|No| K[Edit or leave as draft]
```

Preview (`/blog-preview/id`) renders the same article component as `/blog/slug`, for any status, admin only, not indexed, and without counting a view. Its bar has Edit (opens the editor, where publishing lives) and Back to posts. The list row now shows Preview and Delete instead of Edit and Delete.

Each published post counts views (one per browser session, automated browsers skipped); superadmin sees them in the Views column of /superadmin/blog. GA4 remains the source of truth.

The script never publishes. Local images in the draft are uploaded to the `blog-images` bucket. On the article page an H2 called "Key takeaways" (or "মূল কথা") followed by a list becomes a highlighted box, and 3+ other H2s produce an "In this article" contents list.

### Writing from Claude chat (no Claude Code)

```mermaid
flowchart TD
  A[Owner asks in the Claude Desktop project] --> B[blog_playbook: rules]
  B --> C[find_perfumes / add_perfume: catalogue + notes]
  C --> D[perfume_offers nightly prices, shop_search live gaps, check_links]
  D --> E[Claude writes post; make_images builds cover + notes diagram]
  E --> F[lint_draft: blocks on any rule error]
  F --> G[save_draft -> same upsert-draft.mjs, saved as DRAFT]
  G --> H{Owner says publish?}
  H -->|Yes| I[publish_post: status published, refresh pages, check live URL]
  H -->|No| J[Stays a draft in /superadmin/blog]
```

Setup and limits: `docs/BLOG-FROM-CLAUDE-CHAT.md`. Posts saved from the owner account show Cloud PerfumeBD as author (`EDITORIAL_USERNAMES` in `lib/site.ts`).

## 15. Superadmin Dashboard Home and Live Event Feed

```mermaid
flowchart TD
  V[Visitor browses site] --> P[PageViewTracker + track calls]
  P -->|anonymous tab id, path, event, tiny meta, referrer| E[POST /api/events, rate limited]
  E -->|adds salted IP hash, user agent, country, bot flag| E2[Server-side visitor context]
  SU[Signup form steps: submit, code sent, verified, errors] --> E
  E2 --> T
  E --> T[(site_events, kept 90 days)]
  A[Superadmin logs in] --> D[/superadmin dashboard/]
  D -->|every 30s| API[GET /api/admin/dashboard]
  API --> T
  API -->|live, today, 7 days| GA[(Google Analytics Data API)]
  API --> S[(profiles, listings, reviews, blog, perfumes)]
  API --> D
  D --> N{Needs attention?}
  N -->|Flagged reviews, pending blog, unverified perfumes, empty notes| L[Click chip to open that admin page]
```

The dashboard is the landing page for /superadmin (Sellers is now one sidebar item). It shows visitors now/today/7 days, top pages, what people did, signups, new listings and a live event feed, all in Asia/Dhaka time. The first-party counts can differ from GA4 because ad blockers hide GA4 but not our own log. Search Console and Bing data are not pulled in yet.

## 16. Keeping Prebuilt Pages Fresh

```mermaid
flowchart TD
  A[Someone changes data] --> B{Where?}
  B -->|Browser: listing, sale, profile, review, vote, seller rating| C[Write goes to Supabase]
  C --> D[Browser calls POST /api/refresh with ids]
  D --> E[Server looks up which pages show it]
  B -->|Admin panel or account delete API| E
  B -->|SQL or a script| F[POST /api/refresh with the cron secret and a list of paths]
  E --> G[Cached copies dropped]
  F --> G
  G --> H[Next visit builds the new page, everyone after gets it instantly]
  B -->|SQL, nobody calls refresh| I[Old copy stays until its time limit: seller pages 5 min, fragrance 10 min, blog 1 hour]
```

Public pages are built ahead of time so they open instantly. **Any new feature that writes data shown on a public page must refresh that page** (`refreshPages` in the browser, `lib/refreshPages.ts` on the server). `/api/refresh` needs a logged-in user, takes ids only, and allows 60 calls a minute each.

## 17. Notify Me (automatic, with a manual option)

```mermaid
flowchart TD
  A[Visitor presses Notify Me on a perfume page] --> B{Logged in?}
  B -->|No| C{Has an account, or wants one?}
  C -->|Log in or sign up| C1[Back to the same page, request finishes by itself] --> D
  C -->|Leaves an email| C2[Guest: email only, never a phone number] --> D
  B -->|Yes| D[(demand_requests: user or guest email + catalogue perfume)]
  S[Seller posts or edits a listing] --> L[(listings)]
  J[Database job, every 5 minutes] --> K{Someone waiting AND a listing changed?}
  K -->|No| Z[Nothing runs, except one retry pass each hour]
  K -->|Yes| N[POST /api/notify with the cron secret]
  D --> N
  L --> N
  N --> M{Live listing is this exact perfume? Brand + name match}
  M -->|No| W[Keep waiting]
  M -->|Yes, guest| EM
  M -->|Yes, account| V{Verified phone?}
  V -->|Yes| SMS[SMS]
  V -->|No, or SMS refused| E{Confirmed email?}
  E -->|Yes| EM[Email]
  E -->|No| R[Error saved, tried up to 5 times]
  SMS --> X[Marked as told, never sent twice]
  EM --> X
  P[Superadmin: /superadmin/requests] -->|Tell buyer now| V
  P -->|Mark as done| X
```

The buyer hears about a matching listing within about 5 minutes, without an admin in the middle. `listings.perfume_id` is not a catalogue id, so matching always goes by brand and name (`lib/notifyMatch.ts`). Guests are limited to 20 requests an hour per visitor and 10 a day per email address, and get one email per request; they are never texted because each SMS costs money. The same choice appears on an empty search in /perfumes (`perfume_alerts`). `/api/notify?dry=1` shows what would be sent without sending.

> **AI-tool quote.** "A buyer asks to be told about a perfume. When a seller lists that exact perfume, text the verified phone, or email if there is no phone. Send once, retry failures, and let an admin send by hand."

## 18. Shop Price Comparison

```mermaid
flowchart TD
  J[Nightly job, one shop at a time from 02:00 Dhaka] --> A[POST /api/shop-prices?shop=...]
  A --> F[Read the shop's public product feed]
  F --> M{Which catalogue perfume is it?}
  M -->|No match| O[Ignored]
  M -->|Unsure, or price far too low for the size| R[Saved as review, hidden from visitors]
  M -->|Sure| K[Saved as auto, shown]
  R --> Q[/superadmin/shop-prices/]
  Q -->|Right| Y[Approved, shown]
  Q -->|Wrong| H[Rejected, stays hidden on later runs]
  K --> P[Perfume page]
  Y --> P
  P --> S0[Notes, seasons and who it suits come first]
  S0 --> S1[On Cloud PerfumeBD: sliding cards, 2 per phone screen]
  S1 --> S3[About: short description, with a button down to the other shops]
  S3 --> S4[Votes and reviews]
  S4 --> S2[In other shops: one short card per shop, 3 per phone screen, with date checked]
  S2 -->|Tap card| S5[Shop website]
  S2 -->|Tap sizes| S6[Panel under the row: every size, price and stock]
```

Shops are listed in `lib/shops.ts`. A shop appears once, lowest starting price first; the card shows its cheapest price in stock, and the panel says in stock or out of stock for every size and marks the lowest price for a size that two or more shops have in stock. Each card shows the picture the shop itself uses. Prices are compared only within the same bottle size. An uncertain match is never shown until an admin approves it. An admin can also open any perfume by its link and reject a wrong match that is already showing.

Every change in a shop's price or stock is kept in `shop_price_history` (database trigger on `shop_offers`, started 2026-12-24). Nothing shows it yet; it is there for a price graph. Price-drop alerts (section 21) keep their own starting prices.

Sundora (added 2026-12-29) refuses its bulk feed, so the same endpoint re-reads its known product pages instead, oldest first, in batches: every 10 minutes from 21:00 to 23:50 UTC. Newly launched Sundora products are not picked up.

> **AI-tool quote.** "Every night read each shop's public product feed, match products to our catalogue, and show one card per shop with all its sizes, further down the page than our own sellers. Anything unsure waits for an admin."

## 19. Perfume Finder and Compare

```mermaid
flowchart LR
  A[/fragrances/] --> B[Notes wanted / not wanted, season, gender, size, budget, in stock]
  A --> C[Smells like X] --> D[Only cheaper ones: lower price per ml in a similar size]
  B --> E[Ranked results]
  D --> E
  E -->|Tick up to 4| F[/compare?p=a,b,c/]
  E --> G[Perfume page]
  F -->|Share button| H[Friend gets the link; preview shows the bottles side by side]
```

The filters live in the address bar, so a search can be shared. The data is one cached file (`/api/finder`, rebuilt every 10 minutes) and filtering happens in the browser. "Alike" compares published notes, not smell.

Search ignores accents, punctuation and word order and knows common nicknames (CDNIM, JPG, D&G). "No oud" also leaves out agarwood. Perfumes with no gender or season on record are left out of those filters, and the page says how many. A shop price under a tenth of the usual price per ml (a lost digit) is not shown.

The compare page draws a seven-sided scent chart, a hot-day to winter line, a gender line, shared notes and price per ml. The chart and weather line are estimated from listed notes and accords (`lib/compareProfile.ts`). Bottles, prices and results open the perfume page; a note opens the finder filtered to it.

> **AI-tool quote.** "Visitor picks notes, season and budget, or names a perfume and asks for cheaper ones like it, then compares up to four side by side."

## 20. Seller Market Prices

```mermaid
flowchart TD
  S[Seller opens /dashboard/market] --> A[Check a price: pick any perfume]
  A --> B[Lowest, middle and highest price per size, and how many sellers]
  S --> C[My listings: my price vs the market, views, contact clicks]
  S --> D[What buyers want but nobody lists here: requests + page viewers, 30 days]
  D --> P[Post a listing]
  P --> N[Section 17 tells the waiting buyers]
```

A seller sees only their own views and contact clicks. Market prices come from other sellers here plus the shops in section 18.

> **AI-tool quote.** "Show a seller what others charge for the same perfume and size, how their own listings compare, how many people viewed or contacted, and what buyers look for that nobody lists."

## 21. Price-Drop Alert

```mermaid
flowchart TD
  A[Visitor presses the price alert on a perfume page] --> B{Logged in?}
  B -->|No| C[Log in, sign up, or leave an email. Never a phone number] --> D
  B -->|Yes| D[(price_alerts: person + perfume + the lowest price of each size today)]
  J[Database job, every day at 10:00 Dhaka] --> K[POST /api/notify?job=prices]
  D --> K
  K --> M{Any size at least 5% cheaper than when they asked?}
  M -->|No| W[Keep waiting]
  M -->|Yes| T[SMS to a verified phone, otherwise email] --> X[Marked as told: one message per alert]
```

Prices come from our own sellers and the shops in section 18. A seller's own listings do not trigger their own alert. A price far too low to be real is ignored (`lib/priceDrop.ts`).

> **AI-tool quote.** "Remember today's lowest price for each size when someone asks. Check daily. Message them once when any size gets clearly cheaper."

## 22. Digital Shelf

```mermaid
flowchart TD
  A[Perfume page: Add to my shelf] --> B{Logged in?}
  B -->|No| L[Log in, come back, it is added by itself] --> S
  B -->|Yes| S[(user_perfumes)]
  D[/dashboard/perfumes: type a name and pick it/] --> S
  O[Not in our list: own photo and name] --> S
  S --> V[My Shelf: bottles on lit stone ledges]
  V --> P{Let others see my shelf?}
  P -->|Off, the default| N[/shelf/username does not exist for others/]
  P -->|On| U[/shelf/username with a share picture/]
  U --> I[Save as picture: one 2:3 card, max 12 bottles, rest counted]
  U --> M[Visitor makes their own shelf]
  H[Home page: shelf scroll section, Start your shelf] --> B
```

To take a bottle off (or change one typed in by hand), press **Edit shelf**; the remove buttons appear only then. Catalogue bottle pictures need a transparent background and the bottle touching the bottom edge, otherwise they show a white box or float above the ledge.

The picture (`/shelf/username/image`) is always one phone screen, so nobody zooms: 1 to 12 bottles get bigger or smaller cells, and a longer shelf shows the first 12 with "+ N more on the shelf" and the link. On a phone the button opens the share sheet with the picture attached; on a computer it downloads.

A shelf is private until its owner turns sharing on, and turning it off hides the page at once (the share picture can stay cached for about 5 minutes, longer in chat apps). Others see only brand, name and picture, never notes or purchase dates. Shared shelves are not listed in Google.

> **AI-tool quote.** "People pick the perfumes they own from our catalogue, see them standing on a shelf, and can share that shelf with a link."

## 23. Scent Match and "Will I like it?"

```mermaid
flowchart TD
  A[/scent-match: pick perfumes you love, optionally one you cannot stand/] --> T[(Saved on this device only)]
  P[Perfume page: Will I like it? Type one perfume you love] --> T
  T --> M[Compare notes and style with every perfume sold in Bangladesh]
  M --> R[Ranked matches with a percentage, the reason, and today's cheapest price]
  M --> W[Perfume page shows how well this one fits you]
  R --> S[Share my taste: a link with the picks and a picture card]
  S --> F[Friend opens the link, sees the picks, makes their own]
  R --> B[Open a perfume, then buy from a seller or a shop]
```

Nothing needs a login. Picks live in the visitor's browser (`taste.v1`) and in the link; the server only sees anonymous events (`taste_pick`, `scent_match_view`, `will_like_open`, `will_like_view`). The match is notes and style only, and the page says so. By default only perfumes that are in stock are shown, and the visitor can untick that. Shared links are not listed in Google; the share picture comes from `/scent-match/card`.

> **AI-tool quote.** "Pick a few perfumes you love and Cloud PerfumeBD shows the closest matches sold in Bangladesh, with the cheapest price today."

## 24. Seller Notifications (bell)

```mermaid
graph TD
  A[Buyer on a sell post: Send the seller a note] --> B{Logged in?}
  B -- No --> L[Login, back to the post]
  B -- Yes --> N[Notification row + at most one email per day]
  R[Buyer rates the seller] --> T[Database trigger: one notification per review]
  N --> C[Bell shows unread count]
  T --> C
  C --> O[Seller opens Notifications: marked read, count clears]
  O --> D[Tap one to open the post or the Reviews tab]
```

Notes are private to the seller. Reports still go only to the superadmin.

## 25. Listing status: sold and paused

```mermaid
stateDiagram-v2
    [*] --> available: seller posts
    available --> sold: "I sold this" (bottle) / "Mark sold out" (decant)
    sold --> available: "Put it back on sale"
    available --> paused: "Not selling for now" (decant only)
    paused --> available: "Resume selling"
```

- **sold**: stays in browse lists with a Sold badge, sorted last.
- **paused**: hidden from browse lists, shop page, finder, alerts and market stats. A shared link still opens and says the seller is not selling it right now.
- Needs `supabase/listing-paused.sql`.

---

## Workflow Changelog

| Date | What changed | Diagram(s) affected |
|---|---|---|
| 2026-09-29 | Initial two workflows written: Superadmin Daily Operations (flowchart), User → Seller Journey (sequence diagram) | Both |
| 2026-10-04 | Password reset switched from emailed link to emailed 6-digit OTP entered on /reset | Section 3 (new) |
| 2026-10-05 | Navbar for admins: "Panel" link to /superadmin replaces Dashboard + profile chip | Section 1 (entry point) |
| 2026-10-05 | Superadmin perfumes: upload multiple images on new + existing perfumes (admin-only API -> `perfume-images` bucket) | Admin catalog |
| 2026-10-05 | New /partials page + navbar "Drop your partials" link; "Drop yours here" CTA funnels visitors into signup then the partial listing form; signup now honors ?next (phone OTP, email confirmation link, Google) | Section 4 (new) |
| 2026-10-06 | Log in / sign up with no real destination (navbar clicked on "/") now lands on /dashboard; mobile drawer shows dashboard links as a 2-column tile grid | Section 1 (entry point) |
| 2026-10-06 | /dashboard overview redesigned as a seller business view: hero with asking value, KPIs (live listings, asking value, rating, collection), inventory mix, recent listings, shop-readiness checklist | Section 1 (entry point) |
| 2026-12-06 | Superadmin "Social links" page manages footer icons (replaces hard-coded placeholders); new public /faq page; footer "Blog & Guides"/"The Journal" unified to "Blog" | Section 12 (new) |
| 2026-12-06 | Home page "Learn in 30 seconds" section with 4 how-to videos (sign up, find a post, post a perfume, bulk import) | Section 13 (new) |
| 2026-12-09 | /superadmin now opens a dashboard (stats, attention chips, live feed) instead of redirecting to Sellers; first-party `site_events` log added | Section 15 (new) |
| 2026-12-10 | Dashboard separates bots from people (salted IP hash, UA, country, referrer on `site_events`) and shows a signup funnel with error reasons | Section 15 |
| 2026-12-10 | Dashboard traffic numbers (live, today, 7 days) now come from Google Analytics via its Data API (owner OAuth refresh token, cached 60s); own tracker is the fallback and still feeds the signup funnel and traffic-quality cards | Section 15 |

**When adding a new workflow, role, or decision branch:** add a row here
with the date and a one-line description, then either extend the
relevant diagram above (new branch/step) or add a new numbered section
with its own diagram + AI-tool quote, following the same format.
| 2026-10-09 | Navbar and banner say "Sell Post"; feed gets time stamps, sold status, chips, sort; landing "Just dropped" strip; share, report, follow; alerts; /wanted requests | Section 5 (incl. weekly email digest) |
| 2026-10-09 | Seller approval step removed (new accounts active at signup; flag/ban remain); price history feature removed | Sections 1 and 2 |
| 2026-10-19 | In-page star reviews and polls on /fragrance/[slug] for any logged-in user (login-resume via ?next=); /dashboard/reviews is now list + delete; superadmin gains hide/unhide on reviews | Section 6 (new) |
| 2026-10-19 | Seller ratings on /perfumes/[username] (login-gated, resume via ?next=), average shown on listing seller card, superadmin moderation of seller ratings | Section 7 (new) |
| 2026-10-19 | /join quick signup (Google or phone code, auto username) for raters; share-link card, review activity and rate-more cards on /dashboard; ?review=1 scrolls to the review section | Section 8 (new) |
| 2026-10-20 | Google login fixed via /auth/callback code exchange | Section 8 |
| 2026-10-21 | New "Day or night?" poll (sun-to-moon spectrum, 5 options) on fragrance pages; password strength checklist on signup/reset | Section 6 |
| 2026-10-20 | /signup is Google or phone/email + password verified by OTP; single-field login detects email vs phone; fragrance polls/ratings restyled (animated bars, completion meter, join CTA) | Section 8 |
| 2026-10-26 | Note pyramid now stacked (top, middle, base). New `notes` table (auto-filled by trigger from perfume notes) + /superadmin/notes to upload one image per note | Section 1 (Perfumes branch) |
| 2026-10-26 | বাংলা / EN toggle (header, saved in browser only). Notes get an optional Bangla name set in /superadmin/notes; fragrance page labels, accords and note names follow the toggle. Name, brand, slug, description, reviews stay as written | Section 1 (Perfumes branch) |
| 2026-11-01 | Bangla toggle moved out of the header: it now shows only on a perfume page (/fragrance/slug), next to Note Pyramid. All 211 notes have a Bangla name; the choice is saved in the browser and ignored on other pages | Section 1 (Perfumes branch) |
| 2026-10-31 | Seller Pass: public profile header with Silver/Gold/Platinum tiers from ratings, Verified Phone and Founding badges, generated share card, "Get your card" join bar, admin tier freeze | Section 9 |
| 2026-11-01 | Share button on every Seller Pass (owner or visitor): opens the phone share sheet, or copies /perfumes/username on desktop | Section 9 |
| 2026-12-02 | Landing redesign, no new role or decision path: Remotion-rendered hero loop (`perfume-mvp/remotion`, `npm run video:all` → `public/videos`), GSAP reveals/count-up/marquee, "New to perfumes?" trust video band, brand marquee, Trending restyled as dark ranked rail | Section 1 (entry point), visual only |
| 2026-12-02 | Seller tools: fast listing form (photo first, type chips, per-ml decant pricing), bulk import (xlsx/csv/paste), inline price edit, duplicate, bulk actions, stale nudge, private cost + margin tracking at /dashboard/pricing | Section 10 (new) |
| 2026-12-02 | Seller tools part 2: import drafts (saved without photos), private sales log with real decant-size profit, seller re-engagement email endpoint (dry run by default) | Section 10 |
| 2026-12-04 | Seller cost standard: Simple / Detailed pricing tabs on My profit; Detailed = named cost lines (per-size amounts, any ml size), waste and profit, used for decant prices and profit; per-listing overrides stored on the cost row | Section 10 |
| 2026-12-03 | Superadmin Seller reminders page: preview who is stuck, send to one person or to everyone, with confirm | Section 11 |
| 2026-12-08 | Blog redesign (featured latest post, title covers for posts without a photo, contents list, Key takeaways box, perfumes-with-prices near the top, share buttons, buy/sell next-step cards) and draft import script: drafts are saved by script and only a superadmin publishes | Section 14 (new) |
| 2026-12-08 | Blog view counter: Views column in /superadmin/blog (one per browser session, from the day it shipped) | Section 14 |
| 2026-12-12 | /superadmin/blog rows show Preview + Delete (was Edit + Delete); new admin-only /blog-preview/id shows any post exactly as visitors see it, with Edit and Back buttons; article page extracted into one shared component | Section 14 |
| 2026-12-23 | Public pages prebuilt; edits refresh the affected pages straight away through /api/refresh; blog links to our own pages open in the same tab | Section 16 (new) |
| 2026-12-24 | Notify Me is automatic (SMS to verified phone, else confirmed email) with a manual send in /superadmin/requests | Section 17 (new) |
| 2026-12-24 | Notify Me for guests: log in, sign up, or leave an email. Shop price history starts being saved | Sections 17, 18 |
| 2026-12-24 | Perfume pages show our sellers first, then other shops' prices; uncertain matches wait in /superadmin/shop-prices | Section 18 (new) |
| 2026-12-24 | /fragrances is a finder (notes, season, budget, stock, cheaper alternatives); new /compare page | Section 19 (new) |
| 2026-12-30 | /compare has a Share button, a picture preview for shared links, and charts, verdict cards and clickable notes and prices | Section 19 |
| 2026-12-24 | New /dashboard/market for sellers: market price check, own listings vs market, wanted perfumes | Section 20 (new) |
| 2026-12-25 | Perfume page reordered: notes and seasons first, offers in between as sliding cards with pictures; each shop shown once with all its sizes | Section 18 |
| 2026-12-25 | Price-drop alert on perfume pages | Section 21 (new) |
| 2026-12-25 | My Perfumes is now My Shelf: pick from the catalogue, share at /shelf/username | Section 22 (new) |
| 2026-12-25 | Connect button on My Listings: a listing whose name is not in the catalogue is matched to the real perfume | Section 10 |
| 2026-12-25 | My Shelf redesigned; removing a bottle now sits behind "Edit shelf" | Section 22 |
| 2026-12-26 | New /scent-match page and a "Will I like it?" card on every perfume page; navbar shows a menu button up to 1024 px wide so the extra link fits | Section 23 (new) |
| 2026-12-27 | Shelf can be saved as one picture (2:3, up to 12 bottles; card made taller 2026-12-28 so bottles are bigger) from the public shelf and from My Shelf | Section 22 |
| 2026-12-29 | Blog posts can be written, checked, saved and published from Claude Desktop chat; editorial posts credit Cloud PerfumeBD | Section 14 |
| 2026-12-29 | Perfume page: sellers right after the description, empty rating/vote areas hidden or folded, "Will I like it?" button full width | Sections 6, 18 |
| 2026-12-31 | Sellers can pause a decant listing ('Not selling for now') and resume it later; paused posts leave browse lists | Section 25 (new) |
