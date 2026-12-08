# LSAT Compass

A free LSAT study-plan generator. A student enters a practice score, a target and a schedule, and gets an honest diagnosis, a week-by-week plan and hand-picked resources.

## How it works

```
Browser (public/index.html)
   │  POST /api/plan  { score, target, months, hours, concern }
   ▼
Cloudflare Worker (src/index.ts)
   1. Pinecone: find the ~15 resources that best match this student   (retrieval)
   2. OpenRouter → Gemini: write the diagnosis using only those resources   (generation)
   3. Check the AI's JSON, build the weekly plan, return diagnosis + weeks + picks
```

The weekly plan is not written by the AI. `src/plan.ts` builds it from fixed rules, so every plan follows Caleb's method the same way:

- Below 155, the plan starts with one study day for each LR and RC question type.
- Then each study day is one timed section, alternating LR and RC, followed by a review and the wrong answer journal.
- In the last 2 months before the test, the last study day of each week is a full timed practice test.
- The plan runs until the test, about 4 weeks a month. Task text is short, because it becomes the calendar event title.

This pattern is called **RAG** (retrieval-augmented generation): look things up first, then let the AI write with those facts in front of it, so it recommends real, current resources instead of guessing.

| Piece | What it does |
|---|---|
| `public/index.html` | The whole website (served by Cloudflare as static files) |
| `src/` | The worker: `/api/plan`, `/api/chat`, `/api/resources`, `/api/health` |
| `data/resources.json` | 80 researched LSAT resources (Oct 2026) with prices, sections, level and who each is best for |
| `scripts/seed-pinecone.ts` | Uploads the resource library into Pinecone |
| `wrangler.jsonc` | Cloudflare settings: model names, rate limits, custom domain |
| `test/` | Tests with fake Pinecone/OpenRouter responses (`npm test`) |

If Pinecone is down or not set up yet, the worker falls back to a simple keyword search over the same library, so the site keeps working.

## Setup (one time)

Everything below goes in **GitHub → this repo → Settings → Secrets and variables → Actions → New repository secret**. Keys never go in the code.

1. **`CLOUDFLARE_API_TOKEN`**: in the Cloudflare dashboard, go to My Profile → API Tokens → Create Token → "Edit Cloudflare Workers" template.
2. **`CLOUDFLARE_ACCOUNT_ID`**: shown on the right side of the Cloudflare dashboard's Workers & Pages page.
3. **`OPENROUTER_API_KEY`**: openrouter.ai → Keys. Add a few dollars of credit; each plan costs well under a cent.
4. **`PINECONE_API_KEY`**: app.pinecone.io → API Keys. Create a new key rather than reusing one that was ever stored in a document.

Then:

5. **Seed the database**: Actions tab → "Seed Pinecone" → Run workflow. It creates the `lsat-resources` index (using Pinecone's built-in `llama-text-embed-v2` embedding, so no Cohere needed) and uploads the library. It re-runs automatically whenever `data/resources.json` changes.
6. **Deploy**: any push to `main` runs the tests and deploys. The site appears at `https://lsat-compass.<your-subdomain>.workers.dev`.

## Custom domain (lsatcompass.com)

1. Buy the domain in Cloudflare (Domain Registration → Register Domains), or if you already own it elsewhere, add it as a site in Cloudflare and switch its nameservers.
2. The `routes` block at the bottom of `wrangler.jsonc` points lsatcompass.com and www.lsatcompass.com at the worker. Cloudflare creates the DNS records and HTTPS certificates on the next deploy. If a deploy fails with a DNS conflict, delete any existing `A`, `AAAA` or `CNAME` records for those names in Cloudflare's DNS page, then re-run the deploy.

## Form emails (one-time setup)

Two forms save to the `lsat-compass-data` KV namespace, then email calebhaymore@gmail.com:

| Form | KV key starts with | Email subject |
|---|---|---|
| "Want a coach?" contact form | `contact:` | Coaching request from {name} |
| Study plan form (no name or email) | `plan:` | New study plan: {score} to {target} |

1. In the Cloudflare dashboard, open **lsatcompass.com** → **Email** → **Email Routing**, and select **Enable Email Routing**. Let it add its DNS records.
2. Under **Destination addresses**, add calebhaymore@gmail.com. Open the verification email in Gmail and select the link.
3. Push any change to `main`, or re-run the deploy. New form messages now arrive by email. The sender is contact@lsatcompass.com, and **Reply** goes to the student.

Until then, messages and plans are still saved. To read them: Cloudflare dashboard → **Storage & databases** → **KV** → `lsat-compass-data`.

## Calendar links

**Add it to your calendar** saves the plan in KV (keys start with `cal:`, kept for about a year) and gives it a URL like `/api/calendar/<id>.ics`. Google Calendar, Apple Calendar and Outlook subscribe to that URL in one click. **Download the file** returns the same calendar as a file.

## Wrong answer journal templates

`public/templates/` holds the spreadsheet (.xlsx) and document (.docx) versions. To change their text, edit `scripts/make-journal-templates.py`, then run:

```bash
python3 -m venv .venv && .venv/bin/pip install python-docx openpyxl
.venv/bin/python scripts/make-journal-templates.py
```

## Caleb's video

Set `VIDEO_URL` near the bottom of `public/index.html` to a YouTube embed link (`https://www.youtube.com/embed/...`). The video then shows at the top of the "Your path to a higher score" section.

## Changing things

- **Model**: edit `OPENROUTER_MODEL` in `wrangler.jsonc` (any OpenRouter model ID). `OPENROUTER_FALLBACK_MODEL` is used automatically if the first one fails.
- **Resources**: edit `data/resources.json`, then push. Seeding and deploying both happen automatically.
- **Rate limits**: `ratelimits` in `wrangler.jsonc` (plans and chats per visitor per minute).

## Local development

```bash
npm install
npm test            # runs the tests, no keys needed
npm run typecheck
echo 'OPENROUTER_API_KEY=...' > .dev.vars   # .dev.vars is gitignored
echo 'PINECONE_API_KEY=...' >> .dev.vars
npm run dev         # http://localhost:8787
```

## Look and images

The site follows Caleb's personal design system: forest green, paper and white grounds, gold for one line or mark, red for one spark. Headings use Cochin on Apple devices and Cormorant Garamond elsewhere.

| File | Where it shows |
|---|---|
| `public/favicon.svg` | The logo: a classic 4-point compass rose with a red north point. The header and footer use the same mark inline. |
| `public/img/trailhead.webp` | Start screen |
| `public/img/lookout.webp` | Score screen |
| `public/img/summit.webp` | Goal screen |
| `public/img/camp.webp` | Loading screen |
| `public/img/map.webp` | Results. The 5 numbered waypoint buttons sit on the painted circles; their positions are the `left`/`top` percentages on each `.waypoint` in `index.html`. |
| `public/img/journey-1.webp` to `journey-5.webp` | The journey. One forest scene per study step, in step order. |

The illustrations are AI-generated through OpenRouter (FLUX.2 Pro and Gemini 3 Pro Image). If you replace `map.webp`, update the waypoint percentages to match the new image.

The journey is a full-screen view: the step's forest scene fills the screen and the step sits on a tan card over it. Every move, from the map into the forest and between steps, uses the same transition (`travel` in `index.html`): the current picture zooms and blurs out while the next one comes into focus. After step 5, the visitor lands on a summary page. The finished plan is saved in the browser (`localStorage`), so a return visit opens on the summary; Start over clears it. If the visitor's system asks for reduced motion, the views change with no animation.
