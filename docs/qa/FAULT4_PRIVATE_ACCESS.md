# Fault 4: keep the app and both websites private

Sasi's fix list, 26 December 2026. Approved by Sasi: until publication is
approved, only Sasi and Ganesh can open the three projects.

| Project | Address today | Vercel project |
|---|---|---|
| App and demo | https://mvp-v4.vercel.app | `mvp-v4` |
| Qubirex website | https://qubirex-website.vercel.app | `qubirex-website` |
| Inferexaa website | https://inferexaa-official-website.vercel.app | `inferexaa-official-website` |

## What is already done in code (branch `fix/sasi-list-dec26`)

- **Not indexed:** all three send `X-Robots-Tag: noindex, nofollow` on every
  page. They also have a `robots.txt` that disallows everything and a
  `noindex` meta tag on every page. Search engines will not list them.
- **An access-code gate in our own code, OFF until you turn it on:**
  `middleware.js` in each project. With the gate on, every page shows a small
  "Private preview" form. The right code lets that browser in for 30 days. Each
  phone and laptop enters the code once.
  - The cookie holds a fingerprint of the code, never the code itself.
  - Changing the code signs everyone out.
  - In the app, only the machine-only addresses stay open: the Passport issuer
    (`/.well-known/did.json`), Passport status lists, health check and nightly
    job.

## Why not Vercel's own protection

The three projects are on Vercel's **Hobby** plan. There:

- Vercel Authentication ("Standard Protection", already on) protects preview
  links. It does **not** protect the main `….vercel.app` addresses, which is why
  all three opened in a private window.
- Only the account owner can sign in. A Hobby account cannot add a second
  member, which is likely why Vercel refused Sasi's login on 26 December.
- Password Protection is a paid add-on. Protecting every address and adding
  Sasi as a member needs the paid Pro plan, charged per member. See
  vercel.com/pricing.

These options cost money, so I have not used them (rule 3). The code gate is
free: it runs inside the plan you already have.

## Steps for you (about 10 minutes, laptop)

Do this **after** the branch is merged and deployed. Without the new code,
the setting does nothing.

1. Choose an access code: 16 or more random characters, for example from a
   password manager. Do not reuse a password. Do not put it in the repo, a
   chat with Claude, or a screenshot.
2. For **each** of the 3 projects in Vercel:
   1. Open the project, then **Settings → Environment Variables**.
   2. **Add New**. Key: `ACCESS_GATE_CODE`. Value: the code. Environments:
      **Production** and **Preview**. Turn on **Sensitive**. **Save**.
   3. Open **Deployments**, open the latest Production deployment, then
      **⋯ → Redeploy**.

   You can use one code for all three, or a different code each.
3. Give the code to Sasi privately, in person or by phone.
4. **Check it yourself:**
   1. In a private or incognito window, open each of the 3 addresses. Each must
      show "Private preview" and nothing else.
   2. Enter the code. The page opens.
   3. In the app, try the demo to confirm it still works behind the gate.
5. **Sasi** opens the 3 addresses on his phone and his laptop, and enters the
   code once in each browser. That is the pass test.

**If the code leaks:** change `ACCESS_GATE_CODE` and redeploy. Everyone has to
enter the new code.

**To turn the gate off:** delete `ACCESS_GATE_CODE` and redeploy.

## Also do

- **Remove the misspelt domain** from the `mvp-v4` project (fault 3):
  Settings → Domains → the misspelt `.com` → Remove.
- **Preview links:** while previews are behind Vercel Authentication, only the
  Vercel account owner can open them. To show Sasi a preview, use the
  **Share** button on that deployment, if your plan offers it, or check the
  change on the main address after it is deployed.

## Flag: privacy page

The Inferexaa (and Qubirex) privacy and terms pages say **"Draft for legal
review"**, while the contact form on both sites is live and collects names,
emails and phone numbers. I have not changed any legal text. Choose one:

- (a) get the lawyer's sign-off before publication, then remove the banner; or
- (b) keep the gate on, which keeps the form private, until (a) is done.

## When publication is approved

1. Delete `ACCESS_GATE_CODE` in all 3 projects.
2. On both website projects, set `PUBLIC_ALLOW_INDEXING=true`.
3. In code, one commit:
   - remove the `X-Robots-Tag` header from the three `vercel.json` files;
   - change the app's `frontend/public/robots.txt`;
   - remove the `noindex` meta tag in `frontend/public/index.html`.
4. Redeploy all three.
