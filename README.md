# ogi.space

Static site plus one Vercel function. No build step and no dependencies.

| File | What it does |
| --- | --- |
| `index.html`, `site.css`, `app.js` | Home page: the Helix demo, the team tool, early access |
| `engine.js` | The paper's model (equation 8) as pure functions |
| `access-form.js`, `api/access.js` | Sign-up form and the function that stores it |
| `whitepaper.html`, `preorder.html` | The paper and the Mk I concept |
| `research/` | Scripts behind every number in the paper |

Run the tests with `npm test`. Run the site with `vercel dev`.

## Sign-up storage

Sign-ups go to the Upstash Redis database `ogi-signups` (free plan, auto-upgrade
off), connected through the Vercel project's Storage tab. They land in the hash
`ogi:leads`, one field per form and email. If the database is missing or down,
the form says the details were not saved.

Upstash deletes a free database after about 30 days without requests, so Vercel
Cron checks it once a day (`crons` in `vercel.json`, protected by `CRON_SECRET`)
and writes the time to `ogi:last-check`.

A timer on the levio server (`ogi-check.timer`, 07:30 UTC, files in
`~/ops/ogi-check`) reads that time and posts one alert to the owner's Telegram
#CEO topic when the check has failed two days running.

The development environment uses the same database, so a sign-up made under
`vercel dev` lands in the real list.

## Form opens

The first time someone enters a field, the form adds one to today's count in the
hash `ogi:opens` (field `YYYY-MM-DD:access` or `YYYY-MM-DD:mk1`, UTC). It counts
once per page view, skips automated browsers, and saves nothing about the visitor
in the count. As with sign-ups, a network address is held for an hour to limit
repeats. Print opens by day and the sign-up total:

```
vercel env run -e development -- node scripts/funnel.mjs
```

## Reproduce the paper's numbers

```
node research/helix.mjs
node research/awareness.mjs
node research/trust-networks.mjs <data folder>
node research/trust-networks-followup.mjs <data folder>
```

The header of `trust-networks.mjs` says where to download the data. After you
edit the paper, print it to `ogi-working-paper-v0.5.pdf` again (A4).
