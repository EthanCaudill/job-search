# Job Search Automation

> Built with Claude Code. I made the product and design calls (what counts as a good match, how to
> spot a fake "remote" job, what the dashboard should show); AI wrote most of the code under review.

Finds **computer-science jobs** (software, web/mobile, data, AI/ML, DevOps, QA automation, security
engineering) **within your own commute radius** of any US city, plus **fully remote (US)** jobs, ranks them
against **your resume**, and builds a filterable HTML report with pay, job type, seniority, years of experience
asked, degree, benefits, requirements and the tech stack each posting asks for.

## Get started (anyone)

Needs [Node.js](https://nodejs.org) 18 or newer.

```powershell
git clone https://github.com/EthanCaudill/job-search.git
cd job-search
npm install
npm start
```

`npm start` opens a setup page at http://localhost:3977:

1. **Home city:** type any US city and pick it from the list (or choose fully remote only).
2. **Commute radius:** a miles slider. In-person and hybrid jobs farther than this are dropped.
3. **Resume:** upload a PDF, Word (.docx) or text file. Skills are read from it and weighted by how
   often they appear; adjust or remove any before saving. A GPA on the resume is picked up too.
4. **Search:** a quick search takes a few minutes; a full search reads many more postings (LinkedIn is
   searched slowly on purpose) and can take up to an hour. The report opens when it finishes.

Your resume is read on your own computer and never uploaded anywhere. Only the extracted skills,
home city and settings are saved, in `profile.json` (git-ignored).

After setup you can also run it from a terminal:

```powershell
npm run search            # full run, writes the report
npm run quick             # fewer queries, for testing
npm run report            # rebuild and open the report from the last results
```

Output:
- `reports/latest.html`: the dashboard (search, filter in-person/remote, miles, GPA, sort by match/newest/pay)
- `reports/jobs-YYYY-MM-DD.csv`: the same data for Excel/Sheets
- `data/latest.json`: raw results
- `data/seen.json`: remembers postings already seen, so later runs mark fresh ones **NEW**

## Sources

| Source | What | How |
|---|---|---|
| LinkedIn | around your city + US-remote, entry/associate level, last N days | public logged-out job pages, rate-limited |
| Himalayas | remote, US | public API |
| Remotive | remote software-dev | public API |
| RemoteOK | remote | public API |
| Jobicy | remote, USA | public API |
| We Work Remotely | remote programming | RSS |
| HN "Who is hiring?" | this month's thread, remote or near you | Algolia HN API |
| SimplifyJobs New Grad | curated new-grad roles | GitHub JSON |
| Big companies | entry-level software roles straight from Amazon, Google, Microsoft, Apple, Netflix, NVIDIA, Salesforce, Capital One, Adobe, Stripe, Airbnb and more | each company's own careers site (`bigCompanies` in config.json) |

**Big companies** (shown with source "Company site") are filtered harder than board jobs:
only entry-level titles (Software Engineer I, Junior, New Grad, Early Career, University Graduate, Amazon's
unlevelled "Software Development Engineer"), at most `bigCompanyMaxYears` (default 1) years asked, and
either fully remote or in-person/hybrid in **your home state or a state that borders it**
(`bigCompanyNeighborStates`; from Kentucky: OH, IN, IL, MO, TN, VA, WV). These are labeled
"In-person (neighboring state)" and aren't hidden by the **Within N mi** box. Add a company to `bigCompanies` by
the careers system it uses: `workday` (`tenant`, `wd`, `site` from its myworkdayjobs.com URL), `greenhouse`
(`board`), `eightfold` (`host`, `domain`), or the built-in `amazon`, `google`, `apple`. Meta has no public
listing feed, so it isn't included. Careers sites rate-limit hard, so companies are searched one at a time.

**Indeed, Glassdoor, ZipRecruiter, Dice** block automated access, so the report has one-click
pre-filtered searches for them around your city and for remote (plus Google Jobs, Built In, Wellfound,
Handshake and USAJobs) at the top.

## Settings

`profile.json` (made by `npm start`, private): home city and coordinates, `maxMiles`, resume
`skills` (skill → weight 1–10), `gpa` and `extraQueries`. Search terms are built from your strongest
language/framework skills (e.g. "react developer") on top of the shared ones.

`config.json` (shared tool settings):

- `maxAgeDays`: how far back to look
- `minScore`: hide weak matches (0–100)
- `maxYearsRequired`: drop postings asking for more years than this
- `maxGpaRequired`: fallback GPA for the report's **Hide GPA above** toggle when the profile has none
- `includeInternships`: `false` by default
- `linkedin.queries` / `remoteBoardQueries`: shared computer-science search terms; `experienceLevels` `1,2,3` = internship, entry, associate
- `titleInclude` / `titleExclude`: regexes on the job title (drops senior/staff/lead/manager, IT help desk, sales engineering and non-software engineering)
- `watchlist`: companies to flag (see the scam check below)

The skill dictionary (about 170 CS skills and their aliases, e.g. "k8s" → kubernetes) is in
`src/skills.js`. US city coordinates come from the US Census Gazetteer (public domain), rebuilt with
`node tools/build-places.mjs`.

## Applied tab

Click **✓ Applied** on a job to move it to the **Applied** tab. Applications are grouped into
🟢 **Interviewing**, ⏳ **Waiting to hear back** and 🔴 **Denied**. Change a status with the dropdown on
each row. The daily email check also updates `data/applied.json` automatically when an interview
invite, coding test, offer or rejection arrives, and rebuilds the report. Rebuild by hand with
`node build-report.js --open`.

## Distance + strictly remote rule

On-site and hybrid jobs are kept only within your `maxMiles` (straight-line miles) of home, in **any state**:
from Lexington, KY a 100-mile radius takes in Cincinnati and Louisville; from Austin, TX a 40-mile radius
takes in Round Rock but not San Antonio. Distances use about 32,000 US places from the Census Gazetteer. A
location in your home state that can't be placed is kept and marked "distance unknown". The report's
**Within N mi** box narrows the radius further without searching again.

Outside the radius, a job must be **fully remote**. The tool reads each description for the real
arrangement (it doesn't trust board labels, since LinkedIn's "remote" filter lets on-site jobs through):

- **Dropped:** "hybrid", "3 days a week in office", "in-office/on-site role", "must relocate",
  "(Hybrid)" in the title/location, "not remote"
- **Kept:** "fully/100% remote", "remote-first", "remote within the US", "work from home", or
  postings from remote-only boards (Remotive, RemoteOK, Himalayas, Jobicy, We Work Remotely)
- LinkedIn jobs tied to a city that never say they're remote are dropped.
- Nearby jobs may be hybrid or on-site; the report labels them "In-person (hybrid)" etc. and shows the miles.
- Each card shows the exact phrase that decided the arrangement, under "Work arrangement".

## Scam / reliability check

Every run screens each posting and shows a badge: **✓ Looks legit**, **⚠ Check first**, or
**✕ Possible scam**. Risky ones are hidden by default ("Hide risky" toggle). Postings whose links
are dead or "no longer accepting applications" are removed automatically.

- **Risky:** contact via Telegram/WhatsApp, equipment-purchase/check-deposit scams, upfront fees,
  crypto/gift-card pay, reshipping, asking for SSN/bank info, train-and-place repayment programs,
  word-for-word text reused by a different company, entry-level pay far above normal (about $175k+/yr
  or $85+/hr for a junior / new-grad title), several warning signs at once, or watchlist entries starting with `!`
- **Caution:** free-email recruiters, "no experience needed", urgency pressure, AI-training gig
  work, talent-pool/future postings, unnamed companies, recruiters posting for an unnamed client,
  entry-level pay that's unusually high ($140k+), Google-Form applications, watchlist entries
- **Info only:** staffing agencies (real jobs through a middleman), thin descriptions, descriptions that
  never name the company, and mass posters (`massPosterMin`, default 8 listings in one search). These
  don't change the badge alone, but they push a posting to risky when combined with other warning signs.
- `node build-report.js` re-runs these checks on the saved results, so rule and watchlist changes apply without a new search.
- Anti-scam disclaimers ("we will never contact you on WhatsApp") are recognized and not flagged.
- Add companies to `watchlist` in `config.json` (regex → reason; prefix the reason with `!` to mark it risky).
- `node recheck.js --open` re-screens the last results without searching again.

No automated check is perfect. Before giving anyone personal info, confirm the job is also on the
company's own careers page and that recruiter emails come from the company's domain.

## How scoring works (0–100)

- up to 45 pts for resume skills found in the posting (Laravel, Angular, TypeScript, PHP weigh most)
- up to 25 pts for title fit (software/full-stack/web developer; your stack named in the title)
- +20 for an entry/junior/new-grad/associate title (only +5 if it still asks for 3+ years); −10 for "Mid-Senior"
- required years graded separately: ≤1 yr +8, 2 yrs 0, 3 yrs −15, 4+ yrs −25 ("preferred" years count much less)
- GPA minimums don't affect the score. Each card shows a "Requires/Prefers X GPA" chip (orange when above your GPA), and the report's **Hide GPA above** toggle hides jobs that require more than the GPA you enter
- +5 for jobs within the radius; −10 for remote roles that seem limited to specific other states

## Agent workflow (Claude Code + MCP)

The search itself is plain, deterministic Node.js: the same listing always gets the same score.
On top of it, Claude Code runs a few scheduled and on-demand jobs:

- **Daily search:** runs `search.js` and `build-report.js`, then summarizes the new matches.
- **Inbox check (Gmail via MCP, read-only):** reads replies from employers and updates
  `data/applied.json` (interviewing / waiting / denied).
- **Application helper (Chrome via MCP):** fills out application forms from a private profile file
  of approved answers. See `APPLYING.md`.

Guardrails are hard rules, not suggestions: email access is read-only, the agent **never clicks
Submit**, it only enters answers that exist in the profile, and it leaves consent and
self-identification questions to the person applying.

## Privacy

Personal files (the application profile, cover letters, search results and reports) are listed in
`.gitignore` and are not part of this repo.
