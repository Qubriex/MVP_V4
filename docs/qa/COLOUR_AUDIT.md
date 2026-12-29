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
## 5. After the change (Phase 4b)

Captured again on the same 82 pages after the change: `proof/colours/after/` (1280 px full page and 360 px) and `proof/colours/audit-after.json`. The website pages in `before/` were re-shot with the old build so that both sets scroll the page first (scroll-in sections and lazy images drawn).

### Distinct values per element, before → after

| Element | Before | After | What is left, and why |
|---|---|---|---|
| Page | 2 | 1 | One cream page colour everywhere. |
| Header | 4 | 3 | Website legal pages use the same cream at 86% (frosted header). The voice session header is white on purpose (it sits over the raised stage). |
| Sidebar | 2 | 2 | Raised cream sidebar everywhere; the voice session side panel is white (the transcript). |
| Heading | 2 | 1 | — |
| Body text | 8 | 3 | Body text and muted text (two text tokens). The website’s first paragraph found is a red kicker. |
| Main button | 3 | 2 | Red button with white text. The grey/grey pair is the disabled state of the main button (“Ask” before anything is typed). |
| Second button | 4 | 2 | White, dark text, strong border. Grey/grey is the disabled state. |
| Link | 4 | 2 | Red. “#FFFFFF” on the website is the red “Open the live demo” button-link (white text on red), not a text link. |
| Card | 7 | 4 | White cards. Cream “cards” on legal/developer pages are the page’s <article> wrapper, not a card. Raised cream cards sit on the white band on the website. The warm orange-tint card is the “Start here” highlight card. |
| Card border | 6 | 3 | One border colour; gold only on the Passport card; “none” = cards without a border line. |
| Input | 5 | 4 | White inputs. Dark ink = the demo bar’s persona picker (on the dark demo bar). The code editor uses the code-block cream; the profile uses raised cream. |
| Input border | 4 | 3 | Strong border on inputs. The cream 45% line is the demo bar picker; “none” = borderless search boxes inside a bordered wrapper. |
| Badge | 10 | 10 | Status colours (success, info, warning, neutral) are meant to differ. Brand kickers are red on cream. |

### Contrast of every text/background pair found on the 82 pages (after)

| Element | Text | Background | Ratio | Pages | AA 4.5:1 |
|---|---|---|---|---|---|
| h1 | #1f1e1d | #faf9f5 | 15.80:1 | 77 | ✓ |
| primary | #ffffff | #c4302a | 5.52:1 | 54 | ✓ |
| secondary | #1f1e1d | #ffffff | 16.64:1 | 50 | ✓ |
| link | #c4302a | #faf9f5 | 5.24:1 | 49 | ✓ |
| text | #5e5d59 | #faf9f5 | 6.26:1 | 37 | ✓ |
| text | #1f1e1d | #faf9f5 | 15.80:1 | 30 | ✓ |
| tag | #c4302a | #faf9f5 | 5.24:1 | 12 | ✓ |
| tag | #287045 | #e6f3eb | 5.26:1 | 12 | ✓ |
| primary | #5e5d59 | #f0eee6 | 5.67:1 | 9 | ✓ (also the disabled state) |
| tag | #2f5f8a | #e6eef6 | 5.74:1 | 5 | ✓ |
| text | #c4302a | #faf9f5 | 5.24:1 | 4 | ✓ |
| tag | #1f1e1d | #f0eee6 | 14.33:1 | 4 | ✓ |
| tag | #9a5b00 | #fbf0dd | 4.81:1 | 4 | ✓ |
| link (button-link) | #ffffff | #c4302a (its own red fill; the page behind is #faf9f5) | 5.52:1 | 3 | ✓ |
| secondary | #5e5d59 | #f0eee6 | 5.67:1 | 3 | ✓ (also the disabled state) |
| tag | #c4302a | #ffffff | 5.52:1 | 1 | ✓ |
| tag | #9e1a33 | #fbeae6 | 6.80:1 | 1 | ✓ |
| tag | #7a5a24 | #f5ecd9 | 5.39:1 | 1 | ✓ |
| tag | #1f1e1d | #ffffff | 16.64:1 | 1 | ✓ |
### Where the colours are defined now

- **App:** `frontend/src/styles/tokens.css`, block "QX palette". All `--qx-*` tokens are defined once there. The older names (`--brand-*`, `--accent-*`, `--ink-*`, `--color-*`) now point at them, so existing components follow without being rewritten.
- **Website:** `packages/brand/styles/brand.css`, block `[data-brand="qubirex"]`, has the same `--qx-*` values. The shared component names (`--accent`, `--primary`, `--s0…--s3`, `--text`, `--muted`, `--line`) point at them. Keep the two files in step; the comment in both says so.
- **Inferexaa site:** unchanged. It keeps its own dark phoenix palette (`:root` in brand.css).

| Token | Value | Use |
|---|---|---|
| --qx-bg | #FAF9F5 | page |
| --qx-card | #FFFFFF | cards, inputs, second button |
| --qx-raised / --qx-raised-2 | #F0EEE6 / #E8E5DB | sidebar, voice stage, raised areas / hover |
| --qx-border / --qx-border-strong | #E5E2D9 / #8D897E | card lines / input and second-button borders (3.3:1, WCAG 1.4.11) |
| --qx-text / --qx-muted / --qx-faint | #1F1E1D / #5E5D59 / #6F6D67 | text |
| --qx-primary / -hover / -press | #C4302A / #BC1F3D / #9E1A33 | text, links, main button |
| --qx-primary-tint | #FBEAE6 | selected nav item, pressed chips |
| --qx-accent, --qx-accent-tint, --qx-accent-tint-2 | #F89833, #FDF0E2, #FBE0C2 | orange: fills and washes only |
| --qx-gold, --qx-gold-bg, --qx-gold-ink | #C79A57, #F5ECD9, #7A5A24 | Passport card and Verified badge only |
| --qx-gradient | #F89833 → #F1592D → #BC1F3D | fills (progress bars, the share-card band) |
| --qx-gradient-text | #F1592D → #BC1F3D | large headline words only |
| --danger / --danger-bg | #8A2C0D / #FBECE4 | errors: a rust red, darker than the brand red, always with an icon |
| --ok, --info, --warn | unchanged | status colours, distinct from the brand |

### Components made the same

- **Main button:** one style everywhere (`.ln-btn-primary`, `.ui-btn-primary`, `.btn-primary`, and the website `.btn-primary`, `.book` and `.b1`): flat #C4302A with white text, hover #BC1F3D, soft shadow. The gradient and orange glow on buttons are gone.
- **Second button:** one style (`.ln-btn`, `.ln-btn-secondary`, `.ln-btn-outline-accent`, `.ui-btn-secondary`, `.btn-secondary`, and the website `.btn-secondary` and `.b2`): white, dark text, #8D897E border.
- **Badges:** status badges unchanged. New `ln-tag-verified` / `badge-verified` (gold) is used for Verified skills, proven skills on Readiness, employer-verified requests and the Passport "Valid" badge.
- **Sidebar, college sidebar, lesson stage, voice session, topic feature card, dashboard "continue" card, interview card:** dark ink → raised cream with dark text. The logo there is now the dark-wordmark version (`tone="auto"`).
- **Tooltips:** dark text bubble (#1F1E1D with cream text).
- **Toasts, guided-tour card, pop-overs:** white card with a border and a soft shadow.
- **Focus rings:** orange (2.1:1, too faint) → #C4302A (5.2:1).
- **Code blocks and the practice editor:** near-black → code cream #F4F2EC.
- **Demo bar:** teal → wordmark ink #1F1E1D with a flame-orange top edge. It stays clearly "not the app".
- **Website:** glass header, showcase stage, browser frame, Passport hero card, Journey and Professor sections all moved to cream tokens. Dark-wordmark logo added (`packages/brand/assets/qubirex-logo.png/.webp`, from the app's logo files; the flame is not recoloured).
- **Pictures of the app:** the app's home-page screenshots (`frontend/public/screens/*.png`) and the 14 website showcase images (5 screens × 3 languages) were re-shot from the cream app with sample data. The website's social-share image `og-qubirex.png` was redrawn in cream. **The old image showed the misspelt domain from Fault 3; the new one shows no domain.**

### Hard-coded colours removed

- **App CSS** (learner.css, ui.css, shared.css, institution.css, global.css): about 60 hex values and about 40 rgba() values outside dark-mode rules → 0. Each now uses a token.
- **App JS:**
  - Resume.js: 7 → 0.
  - Session.js, Interview.js, Standing.js, Passport.js, Dashboard.js, Topics.js: inline orange text → tokens.
  - shareCard.js: 11 → read from tokens.
  - meta theme-color, manifest.json and 404.html: moved to palette values.
- **Website** (brand.css Qubirex block, QxHeader, QxShowcase, PassportHero, Journey, BrandSheet, tokens.js): about 85 → 0 colour values outside the token block.

**Kept on purpose (exceptions):**

- `QrCode.js`: white #FFFFFF, because QR codes need a white quiet zone.
- `shareCard.js`: one fixed cream set used only when the page is in dark mode, so the downloaded card is always cream. A canvas cannot read the light tokens while dark mode is on.
- `Base.astro` theme-color: needs a literal value.
- The `#000` values in the QxHeader mask: not colours, part of the CSS mask technique.
- `--qx-dev-*`: the /dev developer bar keeps its indigo-and-amber colours, on purpose, so a developer session is never mistaken for the app. It is only used on /dev.
- Dark mode (theme toggle, opt-in, off by default): its values moved from blue-dark #121A21 / #17222B / #22303B to warm near-black #1A1917 / #262422 / #2E2C29. Dark mode was not re-audited page by page.

### Checks run after the change

- Frontend: `CI=true npm run build` compiled; unit tests 31/31 passed; `i18n:check` OK (no text changed).
- e2e: `fault-07-session-layout` passed; `fault-12-mic-blocked` passed.
- Website: build OK (7 pages); `npm test` 8/8 passed.
- Secret scan: run before commit.
