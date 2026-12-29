# Colour audit — before (Phase 4a)

Captured 29 Dec 2026 from the local build of branch `fix/sasi-list-dec26` (app) and the static build of `apps/qubirex` (website).
82 pages: website 7, public app pages 20, learner 23, placement officer 17, professor 3, employer 12.
Each page was saved at 1280 px (full page) and 360 px (first screen) in `proof/colours/before/`.
The raw computed colours per page are in `proof/colours/audit-before.json` (script: `audit.mjs`, read from the live DOM with `getComputedStyle`).
Nothing has been changed yet.

## 1. Colours in the logo (sampled from the PNG files)

| Part of logo | Sampled | Starting guess in the brief |
|---|---|---|
| Flame top (yellow) | #FDC910 | — |
| Flame middle (orange) | #FD900E | #f89833 |
| Flame lower (orange-red) | #EF512E / #FC6F0F | #f1592d |
| Flame core (red) | ≈ #F80010 | — |
| "X" crimson | #C11E41 | #bc1f3d |
| Dark red shadow | #9A0004 | — |
| Wordmark (dark logo) | #16202A | — |

The guesses are close. The proposal keeps them: #c4302a for text, links and buttons, #bc1f3d for hover and pressed states, and the #f89833 → #f1592d → #bc1f3d flame only as fills. The flame in the logo is never recoloured.

## 2. Summary: what is inconsistent today

| # | Element | What we found | Pages |
|---|---|---|---|
| 1 | **Whole website** | Dark theme: page #121A21, cards #1B252E / #17222B, text #F5F1EC, muted #A9B4BD. The app is light (#FAF8F6). Clicking "Try the demo" jumps from dark to light. | all 7 website pages |
| 2 | **Body text on the website** | Orange #F89833 used as text (fails the "orange is a fill only" rule; on cream it would be 2.1:1). | website /, /te/, /hi/ |
| 3 | **App sidebar** | Dark #16212A sidebar on a light page. | 58 app pages |
| 4 | **Voice session stage** | Dark stage #16212A with peach text #FBC9A3; white sidebar. | /learn/session (both modes) |
| 5 | **Code editor** | Near-black #10131A box. | /learn/modules/py-m2/project |
| 6 | **Demo bar** | Teal #0B5F57 bar and select with a mint accent #7FE3D3. Not a brand colour. | every demo page (26 counted as an "input") |
| 7 | **Page background** | App #FAF8F6 vs the brief's cream #FAF9F5. Close, but not the same token. | all app pages |
| 8 | **Heading / text colour** | Blue-black #17222B and blue-grey #5B6670 (the old dark palette). The brief asks for warm #1F1E1D / #5E5D59. Résumé page uses #3A3833. | all app pages |
| 9 | **Links** | #A8203C in the app, #121A21 / #F89833 on the website, #17222B on two cohort pages. Three different "link reds" exist: #A8203C, #C4302A, #BC1F3D. | mixed |
| 10 | **Main button** | Red #C4302A with cream text #FEF3EA in the app; red with white text on the website. On 9 pages the most prominent button is a grey #F0EBE5 one, so there is no clear main action. | 9 grey, 5 white text |
| 11 | **Second button** | Four styles: white/dark, cream/red (public pages), dark/cream (website), grey/grey. | mixed |
| 12 | **Cards** | White in most places; #FAF8F6 on /developers and the legal pages (card is the same as the page); peach #FEF3EA on the dashboard and courses; dark #16212A on the passport. Card border #E6E0D9 vs #17222B (legal pages) vs #FBC9A3. | mixed |
| 13 | **Inputs** | White in most places; #F3EFEA on the profile. Border #D3CBC2 vs #17222B (dark 1px) on 15 pages. | mixed |
| 14 | **Badges** | 10 different pairs. Success green #287045/#E6F3EB, info blue #2F5F8A/#E6EEF6, warning #9A5B00/#FBF0DD and neutral are fine to keep as status colours. Brand kickers use #A8203C on cream. There is no gold "verified" badge style yet. | mixed |
| 15 | **Hard-coded hex values** | App: learner.css 25, ui.css 26, shared.css 5, institution.css 4, plus shareCard.js 11, Resume.js 7, QrCode.js 1. Website: brand.css 40, tokens.js 32, QxShowcase 8, PassportHero 3, Base.astro 2. | — |
| 16 | **Logo** | The website only has the "on-dark" logo; the app has both. A cream site needs the dark-wordmark logo. | website |

## 3. Contrast now and with the proposed palette (WCAG AA needs 4.5:1)

| Pair | Ratio |
|---|---|
| Now: app muted #5B6670 on #FAF8F6 | 5.54 ✓ |
| Now: app link #A8203C on #FAF8F6 | 6.75 ✓ |
| Now: cream text #FEF3EA on button #C4302A | 5.05 ✓ |
| Now: warning badge #9A5B00 on #FBF0DD | 4.81 ✓ |
| Proposed: text #1F1E1D on cream #FAF9F5 | 15.80 ✓ |
| Proposed: muted #5E5D59 on cream | 6.26 ✓ |
| Proposed: muted #5E5D59 on raised #F0EEE6 | 5.67 ✓ |
| Proposed: link #C4302A on cream / on white | 5.24 / 5.52 ✓ |
| Proposed: hover #BC1F3D on cream | 5.86 ✓ |
| Proposed: white on button #C4302A | 5.52 ✓ |
| Proposed: verified badge #7A5A24 on #F5ECD9 | 5.39 ✓ |
| Banned: orange #F89833 as text on cream | 2.09 ✗ |
| Banned: gold #C79A57 as text on cream | 2.43 ✗ |
| Gradient headline: #F1592D end on cream | 3.21: passes only for large text (≥ 24 px, 3:1). Small gradient text will not be used. |

## 4. Per-page table

Values that differ from the most common value in the app are **bold** with ⚠. The website differs everywhere because it is dark.
"Text" is the first paragraph on the page; "Main btn" and "2nd btn" are background/text.

| Area | Route | Page | Header | Sidebar | H1 | Text | Main btn | 2nd btn | Link | Card | Card border | Input | Input border |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| website | `/` | **#121a21** ⚠ | **#121a21** ⚠ | – | **#f5f1ec** ⚠ | **#f89833** ⚠ | **#c4302a/#ffffff** ⚠ | **#121a21/#f5f1ec** ⚠ | **#121a21** ⚠ | **#1b252e** ⚠ | **#ffffff/8%** ⚠ | **#17222b** ⚠ | **#ffffff/15%** ⚠ |
| website | `/te/` | **#121a21** ⚠ | **#121a21** ⚠ | – | **#f5f1ec** ⚠ | **#f89833** ⚠ | **#c4302a/#ffffff** ⚠ | **#121a21/#f5f1ec** ⚠ | **#121a21** ⚠ | **#1b252e** ⚠ | **#ffffff/8%** ⚠ | **#17222b** ⚠ | **#ffffff/15%** ⚠ |
| website | `/hi/` | **#121a21** ⚠ | **#121a21** ⚠ | – | **#f5f1ec** ⚠ | **#f89833** ⚠ | **#c4302a/#ffffff** ⚠ | **#121a21/#f5f1ec** ⚠ | **#121a21** ⚠ | **#1b252e** ⚠ | **#ffffff/8%** ⚠ | **#17222b** ⚠ | **#ffffff/15%** ⚠ |
| website | `/privacy/` | **#121a21** ⚠ | **#000000/86%** ⚠ | – | **#f5f1ec** ⚠ | **#a9b4bd** ⚠ | – | – | **#f89833** ⚠ | **#121a21** ⚠ | **#f5f1ec** ⚠ | – | – |
| website | `/terms/` | **#121a21** ⚠ | **#000000/86%** ⚠ | – | **#f5f1ec** ⚠ | **#a9b4bd** ⚠ | – | – | **#f89833** ⚠ | **#121a21** ⚠ | **#f5f1ec** ⚠ | – | – |
| website | `/brand/` | **#121a21** ⚠ | **#000000/86%** ⚠ | – | – | **#f5f1ec** ⚠ | **#c4302a/#ffffff** ⚠ | **#121a21/#f5f1ec** ⚠ | – | **#17222b** ⚠ | **#ffffff/8%** ⚠ | – | – |
| website | `/404.html` | **#121a21** ⚠ | **#000000/86%** ⚠ | – | **#f5f1ec** ⚠ | **#f5f1ec** ⚠ | **#c4302a/#ffffff** ⚠ | – | – | – | – | – | – |
| public | `/` | #faf8f6 | #faf8f6 | – | #17222b | **#a8203c** ⚠ | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | #ffffff | #e6e0d9 | – | – |
| public | `/pricing` | #faf8f6 | #faf8f6 | – | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | #ffffff | #e6e0d9 | – | – |
| public | `/topics` | #faf8f6 | #faf8f6 | – | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | – | #ffffff | #e6e0d9 | – | – |
| public | `/topics/sample/py-m2-l2` | #faf8f6 | #faf8f6 | – | – | – | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | – | – | – | – |
| public | `/learners` | #faf8f6 | #faf8f6 | – | #17222b | #5b6670 | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | – | #ffffff | #e6e0d9 | – | – |
| public | `/colleges` | #faf8f6 | #faf8f6 | – | #17222b | #5b6670 | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | – | #ffffff | #e6e0d9 | – | – |
| public | `/employers` | #faf8f6 | #faf8f6 | – | #17222b | #5b6670 | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | – | #ffffff | #e6e0d9 | – | – |
| public | `/developers` | #faf8f6 | #faf8f6 | – | #17222b | #5b6670 | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | **#faf8f6** ⚠ | **#17222b** ⚠ | – | – |
| public | `/demo` | #faf8f6 | #faf8f6 | – | #17222b | #5b6670 | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | #ffffff | #e6e0d9 | – | – |
| public | `/signin` | #faf8f6 | #faf8f6 | – | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| public | `/legal/privacy` | #faf8f6 | #faf8f6 | – | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | **#faf8f6** ⚠ | **#17222b** ⚠ | – | – |
| public | `/legal/terms` | #faf8f6 | #faf8f6 | – | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | **#faf8f6** ⚠ | **#17222b** ⚠ | – | – |
| public | `/verify` | #faf8f6 | #faf8f6 | – | #17222b | #5b6670 | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| public | `/login` | #faf8f6 | – | #16212a | **#f5f1ec** ⚠ | #5b6670 | #c4302a/#fef3ea | – | #a8203c | – | – | #ffffff | **#d3cbc2** ⚠ |
| public | `/learner-login` | #faf8f6 | – | #16212a | **#f5f1ec** ⚠ | #5b6670 | #c4302a/#fef3ea | – | #a8203c | – | – | #ffffff | **#d3cbc2** ⚠ |
| public | `/employer/login` | #faf8f6 | – | #16212a | **#f5f1ec** ⚠ | #5b6670 | #c4302a/#fef3ea | – | #a8203c | – | – | #ffffff | **#d3cbc2** ⚠ |
| public | `/employer/register` | #faf8f6 | – | #16212a | **#f5f1ec** ⚠ | #5b6670 | #c4302a/#fef3ea | – | #a8203c | – | – | #ffffff | **#d3cbc2** ⚠ |
| public | `/admin/login` | #faf8f6 | – | #16212a | – | – | #c4302a/#fef3ea | – | #a8203c | – | – | #ffffff | **#d3cbc2** ⚠ |
| public | `/no-such-page` | #faf8f6 | #faf8f6 | – | #17222b | #5b6670 | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | – | – | – | – | – |
| learner | `/learn/dashboard` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | **#f0ebe5/#5b6670** ⚠ | **#f0ebe5/#5b6670** ⚠ | #a8203c | **#fef3ea** ⚠ | **#fbc9a3** ⚠ | #ffffff | **#17222b** ⚠ |
| learner | `/learn/welcome` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| learner | `/learn/record` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/courses` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | – | #ffffff/#17222b | #a8203c | **#fef3ea** ⚠ | **#fbc9a3** ⚠ | #ffffff | **#17222b** ⚠ |
| learner | `/learn/courses/python` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| learner | `/learn/lesson/py-m2-l2` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| learner | `/learn/modules/py-m2/test` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | **#f0ebe5/#5b6670** ⚠ | – | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/modules/py-m2/project` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#10131a** ⚠ | **#d3cbc2** ⚠ |
| learner | `/learn/session` | #faf8f6 | **#ffffff** ⚠ | **#ffffff** ⚠ | – | **#fbc9a3** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | – | – | – | #ffffff | **#17222b** ⚠ |
| learner | `/learn/session?mode=type` | #faf8f6 | **#ffffff** ⚠ | **#ffffff** ⚠ | – | **#fbc9a3** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | – | – | – | #ffffff | **#17222b** ⚠ |
| learner | `/learn/reviews` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | – | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| learner | `/learn/passport` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | – | #ffffff/#17222b | #a8203c | **#16212a** ⚠ | **#16212a** ⚠ | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/baseline` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/history` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | – | – | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/readiness` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | – | – | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/assigned` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | – | – | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/dayone` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | – | – | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/jobs` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/profile` | #faf8f6 | – | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#f3efea** ⚠ | **#d3cbc2** ⚠ |
| learner | `/learn/resume` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#3a3833** ⚠ | #c4302a/#fef3ea | **#f0ebe5/#5b6670** ⚠ | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| learner | `/learn/settings` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | – | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| learner | `/learn/notifications` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | – | – | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| learner | `/learn/skill/dmx83xhkdunp-n1-1` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | – | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| public | `/verify/QBX-XW5CYF68C8AZ` | #faf8f6 | #faf8f6 | – | #17222b | #5b6670 | #c4302a/#fef3ea | **#faf8f6/#a8203c** ⚠ | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| placement | `/institution/home` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| placement | `/institution/team` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | #ffffff/#17222b | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| placement | `/institution/students` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | #c4302a/#fef3ea | – | – | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| placement | `/institution/students/add` | #faf8f6 | – | #16212a | #17222b | #5b6670 | **#f0ebe5/#5b6670** ⚠ | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| placement | `/institution/cohorts` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | #c4302a/#fef3ea | – | **#17222b** ⚠ | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| placement | `/institution/cohorts/new` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| placement | `/institution/curriculum` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | #ffffff/#17222b | – | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| placement | `/institution/topics` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | – | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| placement | `/institution/benchmark` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | – | #ffffff/#17222b | – | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| placement | `/institution/review` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | **#f0ebe5/#5b6670** ⚠ | #ffffff/#17222b | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| placement | `/institution/bridges` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | – | – | – | – | **#0b5f57** ⚠ | #ffffff/40% |
| placement | `/institution/placements` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | – | – | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| placement | `/institution/board-report` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | #ffffff/#17222b | – | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| placement | `/institution/profile` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | **#f0ebe5/#5b6670** ⚠ | #ffffff/#17222b | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| placement | `/institution/cohorts/dmx83xhkdunp-eng-te` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | – | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| placement | `/institution/cohorts/dmx83xhkdunp-eng-te/live` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | – | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| placement | `/institution/cohorts/dmx83xhkdunp-eng-te/report` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| professor | `/institution/home` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | **#f0ebe5/#5b6670** ⚠ | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| professor | `/institution/review` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | **#f0ebe5/#5b6670** ⚠ | #ffffff/#17222b | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| professor | `/institution/cohorts` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | – | – | **#17222b** ⚠ | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| employer | `/employer/home` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | **#f0ebe5/#5b6670** ⚠ | – | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#17222b** ⚠ |
| employer | `/employer/roles` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | #c4302a/#fef3ea | – | #a8203c | – | – | **#0b5f57** ⚠ | #ffffff/40% |
| employer | `/employer/pipeline` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | – | **#f0ebe5/#5b6670** ⚠ | – | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| employer | `/employer/colleges` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | – | – | – | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| employer | `/employer/sponsor` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | – | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| employer | `/employer/verify-bulk` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | **#f0ebe5/#5b6670** ⚠ | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| employer | `/employer/templates` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | – | – | – | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| employer | `/employer/company` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | #c4302a/#fef3ea | – | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| employer | `/employer/team` | #faf8f6 | #faf8f6 | #16212a | #17222b | – | #c4302a/#fef3ea | – | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| employer | `/employer/api-keys` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | #ffffff/#17222b | – | #ffffff | #e6e0d9 | #ffffff | **#d3cbc2** ⚠ |
| employer | `/employer/billing` | #faf8f6 | #faf8f6 | #16212a | #17222b | **#17222b** ⚠ | – | – | – | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |
| employer | `/employer/roles/dmx83xhkdunp-e1-r2` | #faf8f6 | #faf8f6 | #16212a | #17222b | #5b6670 | #c4302a/#fef3ea | #ffffff/#17222b | #a8203c | #ffffff | #e6e0d9 | **#0b5f57** ⚠ | #ffffff/40% |