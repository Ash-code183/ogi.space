# ogi.space

Static site plus one Vercel function. No build step and no dependencies.

| File | What it does |
| --- | --- |
| `index.html`, `site.css`, `app.js` | Home page: the Helix demo, the team tool, early access |
| `engine.js` | The paper's model (equation 8) as pure functions |
| `access-form.js`, `api/access.js` | Sign-up form and the function that stores it |
| `whitepaper.html`, `preorder.html` | The paper and the Mk I concept |

Run the tests with `npm test`. Run the site with `vercel dev`.

## Turn on sign-up storage

Connect an Upstash Redis store to the Vercel project (Storage tab). It sets
`KV_REST_API_URL` and `KV_REST_API_TOKEN`. Leads land in the hash `ogi:leads`.
Until then the form says the details were not saved and offers an email instead.
