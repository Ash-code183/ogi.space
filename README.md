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

## Turn on sign-up storage

Connect an Upstash Redis store to the Vercel project (Storage tab). It sets
`KV_REST_API_URL` and `KV_REST_API_TOKEN`. Leads land in the hash `ogi:leads`.
Until then the form says the details were not saved and offers an email instead.

## Reproduce the paper's numbers

```
node research/helix.mjs
node research/awareness.mjs
node research/trust-networks.mjs <data folder>
node research/trust-networks-followup.mjs <data folder>
```

The header of `trust-networks.mjs` says where to download the data. After you
edit the paper, print it to `ogi-working-paper-v0.5.pdf` again (A4).
