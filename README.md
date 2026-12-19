# Viz – AI Visibility / GEO Tracker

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
  test.html          the same app on sample data (loads tests/mock.js)
  app.css            all styles; iOS-style look, light and dark
  js/
    util.js          helpers and icons
    store.js         shared database subscriptions, aggregation, share of voice
    runner.js        prompt runs: asking models, saving results, resume, recovery
    audit.js         site audit scoring
    charts.js        SVG charts
    views.js         every page
    sched.js         scheduled runs and audits
    status.js        status line, status panel, Account sheet
    app.js           shell, routing, sidebar / rail / phone menu, actions
tests/               browser checks (Playwright) against app/test.html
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

## Run the checks

```bash
npm install
npx playwright install chromium   # skip if Chromium for Playwright is already installed
npm test
```

Screenshots from the checks go to `screens/` (not committed).

## Updating the artifact

The app is a multi-file Claude artifact. Publish the contents of `app/` (not `test.html`) with Claude's artifact tools, and update the `claude:search` meta tag in `index.html` when features change.
