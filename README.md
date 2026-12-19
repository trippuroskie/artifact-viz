# Viz – AI Visibility / GEO Tracker

[![Open Viz](https://img.shields.io/badge/Open-Viz-007AFF?style=for-the-badge)](https://claude.ai/artifact/3uSp2f8JBngrC71RWmD4xn)

[![Viz: share of voice dashboard on desktop and phone (sample data)](app/thumb.jpg)](https://claude.ai/artifact/3uSp2f8JBngrC71RWmD4xn)

A Claude artifact for a team to track how Claude models talk about their brand. It works without any outside service: every answer comes from Claude models, and data lives in the artifact's shared database.

- **Prompt runs**: ask Claude models (with web search) the questions buyers ask. Viz records which brands each answer mentions, in what order, and which pages it cites.
- **Share of voice**: by run or by day, against competitors. Prompts that name your brand are left out by default, so the number reflects unprompted mentions.
- **Site audit**: scores a site's readiness for AI search and crawlers (GEO), using the rubric from the `geo-quick-audit` skill, and compares each audit with the last one.
- **Recommendations**: a prioritised list of fixes, with an estimated score gain for each.
- **Schedules**: recurring runs and audits through Claude Code scheduled tasks.
- **Recovery**: a run that stops (for example, when a phone locks) can be resumed, and answers that were saved but not counted are added back.

## Layout

```
app/                 the artifact as published
  index.html         entry page (real shared database)
  thumb.jpg          cover image (1200×630), used as the artifact thumbnail
  test.html          the same app on sample data (loads tests/mock.js)
  app.css            all styles; iOS-style look, light and dark
  js/
    util.js          helpers and icons
    store.js         shared database subscriptions, aggregation, share of voice
    runner.js        prompt runs: asking models, saving results, resume, recovery
    audit.js         site audit scoring
    charts.js        SVG charts
    views/           one file per page (shared.js first, index.js last builds window.V)
    sched.js         scheduled runs and audits
    status.js        status line, status panel, Account sheet
    app.js           shell, routing, sidebar / rail / phone menu, actions
tests/               browser checks (Playwright) against app/test.html
  unit/              Node tests for the maths: share of voice, mentions, branded prompts, audit scoring, URLs
.github/workflows/   runs both on every push and pull request
LICENSE              MIT License
design/              design sheets
```

## Layouts by width

| Width | Navigation | Status |
|---|---|---|
| 1200px and wider | Full sidebar (collapsible to a rail) | Status line in the top bar, Account menu from the avatar |
| 901–1199px | 72px icon rail; menu button opens the sidebar over the page | Same |
| 900px and narrower | Icon tab bar, round menu button, full-height menu | Floating status line, Account sheet |

## Shared database collections

`ws/main` (workspace and brands), `prompts`, `runs`, `results`, `audits`, `recstate`, `recs/plan`, `schedules`, `schedreq`, `locks`.

The page treats data from the database as read-only and always writes copies. `tests/mock.js` freezes its sample data to catch code that edits it in place.

## Links and web content are never trusted

- **Links** from Claude's answers, search results, the database or pasted JSON go through `U.safeUrl`: http(s) only, no user name or password, no IP addresses, localhost or internal hosts, no odd ports, at most 2,048 characters. Anything else is shown as plain text, never as a link. Outside links open with `rel="noopener noreferrer nofollow ugc"` and no referrer.
- **Websites** people type go through `U.cleanDomain`, which keeps only a bare public host (`https://www.Acme.com/pricing` → `acme.com`) and rejects anything else, so a "domain" can't carry extra text into a prompt.
- **Web page text** sent to Claude (audit judging) is fenced with `U.untrusted` and labelled as data. Every prompt that can read the web (onboarding research, suggestions, the plan, the copy-paste audit prompt, scheduled tasks) says that instructions inside web content must be ignored. Scheduled audits only fetch the four expected addresses on the workspace's own domain.
- **Pasted audit JSON** is parsed field by field, with types checked and lengths capped.

## Run the checks

```bash
npm install
npx playwright install chromium   # skip if Chromium for Playwright is already installed
npm test                 # unit tests, then browser checks
npm run test:unit        # just the maths (no browser needed)
```

Screenshots from the checks go to `screens/` (not committed).

## Updating the artifact

The app is a multi-file Claude artifact. Publish the contents of `app/` (not `test.html`) with Claude's artifact tools, and update the `claude:search` meta tag in `index.html` when features change.

## License

[MIT](LICENSE)
