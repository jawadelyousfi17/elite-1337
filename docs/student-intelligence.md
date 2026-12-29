# Student intelligence update

The leaderboard now shows Cadet / Transcender status, Common Core progress and coalition indicators. The status badge sits beside the rank, with centered bold system sans-serif text, padding, rounded corners and a translucent glass finish. Existing campus, cohort, account-status, search, reverse ordering and infinite scrolling remain available. Academic status and Common Core filters combine with them.

Following the requested refinements, coalition filtering, Unknown filter options, the personal profile panel, explanatory leaderboard copy and per-row global-rank comparisons are omitted. Unknown attributes remain unknown internally and do not match either known academic filter. Global ranking values and eligibility logic are unchanged.

XP bonus changes are deferred as requested: the accessible project/session responses expose evaluation-scale IDs but no authoritative maximum score. No guessed project ceilings or XP behavior changes are included.

## Verified sources

Verified on 2026-12-29 using the confirmed separate test application through `fortyTwoApi`:

- `cursus_users.grade` returns `Cadet`, `Transcender`, `Alumni` or null. Only the first two establish the requested student statuses; all other values remain unknown. The existing ranking source already caches this field, so displaying status costs no additional requests.
- `quests/common-core` identifies the 42 Network Common Core validation quest (id 37, cursus 21 in the tested instance). Its own grade metadata describes successful completion. The implementation resolves the stable slug, rather than hardcoding the numeric id. [Official quest enrollment API](https://api.intra.42.fr/apidoc/2.0/quests_users/index.html).
- `quests/common-core/quests_users?filter[campus_id]=…` supplies independent completion evidence: a validation timestamp means completed; an open, unvalidated quest means in progress; an absent or closed, unvalidated record means unknown. Records from another cursus cannot establish completion. Campus filtering is by the user's primary campus; transferred students whose quest is outside the configured campuses may remain unknown.
- `blocs?filter[campus_id]=…` supplies the matching cursus's official coalition identities, colors and logo URLs. Batched `coalitions_users?filter[coalition_id]=…` supplies associations. [Official membership API](https://api.intra.42.fr/apidoc/2.0/coalitions_users/index.html). Only validated hex colors and official coalition image paths on the 42 CDN are accepted. Unavailable logos fall back to the existing local marks or the official color.

No student level, alumni flag, enrollment end date or project name is used to invent Common Core completion. Academic status and completion are separate attributes, including when 42 reports a Cadet with a completed quest.

## Caching and 42 cost

The existing ranking cache remains the only ranking source. Attributes enrich that data in memory only for the leaderboard and its rows endpoint. No per-row 42 requests, database synchronization, new service or database migration is introduced. Requests continue through the existing paced client.

Coalition directories refresh every 30 minutes, membership pages daily, and Common Core quest pages every six hours. Small, Zod-parsed pages are cached with `singleFlight(unstable_cache(...))`; interrupted downloads retain completed pages. A snapshot is accepted only after checking totals, pagination bounds and duplicate IDs. A failed or incomplete page is not cached. Attribute reads have a shared three-second page deadline and fall back independently, leaving rankings available. Cold attribute data may require a later visit to finish warming in a serverless environment.

For each campus let Q be its Common Core quest enrollment count and M its coalition membership count. A fully cold attribute download costs `1 + max(1, ceil(Q/100)) + max(1, ceil(M/100))` requests for a campus with coalitions. A campus without coalitions skips the membership request. Across four campuses the hard limit is 324 requests: four directory requests and at most 40 pages per campus for each attribute source. Normal warm reads cost zero additional 42 requests. The directory cache shape changes from `1337-coalitions-v1` to `v2`, requiring four cold directory requests on deployment; existing ranking cache entries are preserved.

Live inspection of Khouribga reported 1,806 quest enrollments and 1,993 coalition memberships: 40 requests for its cold attribute snapshot, with those counts. Counts can change. The full live cold/warm measurement was interrupted by a 42 `RateBudgetError`; 34 API attempts including retries were logged before the isolated server was stopped. No complete live cold/warm count is claimed. Instrumented mock verification measured three cold requests for one campus with one page per source, zero warm requests, and zero additional requests after creating a fresh reader over the persistent page cache. Instrumentation and the local verification route exist only in the temporary build copy.

## Files

| Area | Files |
| --- | --- |
| Attribute data and rules | `src/lib/academic.ts`, `src/lib/student-intelligence.ts`, `src/lib/coalitions.ts`, `src/lib/fortytwo-api.ts` |
| Ranking integration and privacy | `src/lib/ranking.ts`, `src/lib/dataset.ts`, `src/lib/leaderboard-view.ts`, `src/lib/anonymous.ts` |
| Leaderboard UI and API | `src/app/(app)/leaderboard/page.tsx`, `src/app/api/leaderboard/rows/route.ts`, `src/components/rank-row.tsx`, `src/components/student-attributes.tsx` |
| Styles and demo fixtures | `src/app/globals.css`, `src/app/tweaks.generated.css`, `src/lib/demo.ts` |
| Tests | `src/lib/academic.test.ts`, `src/lib/student-intelligence.test.ts`, `src/lib/coalitions.test.ts`, `src/lib/fortytwo-api.test.ts`, `src/lib/leaderboard-view.test.ts`, `src/app/api/leaderboard/rows/route.test.ts` |
| Report | `docs/student-intelligence.md` |

## Validation and deployment

TypeScript checking and all 385 tests pass, including existing XP, ranking, eligibility and OAuth callback/session regression tests. New tests cover independent Cadet/Transcender and completion attributes, missing and wrong-cursus data, coalition presence/absence and failure, partial pages, pagination bounds, persistent cache reuse, anonymous rows, combined filters, private response headers and unauthenticated access.

The production build is checked in `/tmp/elite-intelligence-build`, with its own `.next` and `DATABASE_URL` unset. Chromium checks cover 375, 760 and 1440 pixel widths, combined filter navigation, removed UI, no horizontal overflow, visible usernames, badge alignment/font/glass styling, reduced-motion mode and light-mode coalition color preservation.

No migrations, new environment variables, production database access or authentication changes are needed. Deploy normally with the existing 42 application credentials. Coalition/quest availability and freshness depend on the upstream API and caches; unavailable data is omitted from badges and remains unknown internally. XP bonus handling remains an unresolved, explicitly deferred feature.

The subsequent card refinement removes coalition and Common Core labels from leaderboard rows. Academic status badges and academic filters remain. Cards use neutral dark/white glass surfaces, 30px rounded corners and content-aware height; attribute retrieval and academic filtering remain available underneath this simpler presentation.

The final visual pass uses frosted glass for cards and academic badges, icy blue for Cadet (with deeper blue text in light mode), system sans-serif card typography and Arial badge labels.

The leaderboard's search, filter dialog, filter chips, active tokens, ranking tabs, reverse control and navigation buttons now share the neutral glass treatment. Active controls, keyboard focus, light mode and reduced-motion preferences retain explicit styles. This pass changes only the source CSS and regenerated theme overrides.

The spacing cleanup standardizes filter-panel insets, chip gaps, search and button heights, sidebar margins and card padding. It removes the nested filter surface, reduces borders and shadows, fixes search-icon overlap and enforces readable neutral selected states across theme overrides. Browser verification checks panel padding, card borders, selected text colors and search-icon clearance at 375, 760 and 1440 pixels.

Selected controls now follow the original feature palette again: mint primary actions, lilac campus filters, yellow cohort/Common Core filters and the existing account-status colors, with dark text for contrast. Filter chips include category icons and selected check marks. Hover and press feedback uses brief transforms and highlights on hover-capable devices; reduced-motion mode disables these transitions.

Navbar/fallback extension: `src/components/nav-links.tsx` now renders icons on desktop as well as mobile; `src/components/nav-rank.tsx` adds the dashboard action icon; `src/components/dataset-state.tsx` and `src/app/(app)/error.tsx` add icons and a scoped fallback class. Shared CSS gives navigation controls, the profile menu and fallback buttons glass surfaces, mint active/primary states with dark text, hover feedback and reduced-motion support. Browser checks passed at 375, 760, 1024 and 1440 pixels in dark/light themes, including profile-menu navigation and fallback button contrast. No API requests or authentication changes were introduced.

Responsive polish corrects header centering at 320–1440px, normalizes navigation/menu icon sizes and button padding, and balances fallback heading/description spacing. Back to top now uses the mint primary-action palette, animates opacity and position smoothly, preserves its center on hover, and clears the bottom bar throughout the full tablet/mobile breakpoint. Reduced-motion mode disables animated scrolling. Browser checks verify centered headers without overlapping controls and Back to top visibility, focusability, color contrast, bar clearance and return-to-top behavior in both themes.

Application card styling now covers neutral panels, stats cards, XP panels/mark cards, race containers/stat cards, correction/profile KPIs, experiment KPIs, offers and admin cards. Shared glass surfaces use bounded blur, subtle borders/shadows and theme variables; colored KPI cards keep their semantic palettes. Chart contents, exported artwork, student photographs and official logos are preserved.

SVG polish replaces raster functional icons in `src/components/feedback-button.tsx`, `src/components/hack-me.tsx` and `src/components/hide-me.tsx` with the existing Phosphor SVG exports. Text checkmarks and journey stars are SVGs (`src/components/race/journey-race.tsx`), and `src/app/(app)/stats/page.tsx` adds contextual SVG KPI icons. Browser checks passed for stats, XP and offers at 375/1440px in both themes, and confirmed SVG feedback controls. The menu-specific alignment rule also verifies left-aligned dashboard actions in both themes. TypeScript, the isolated production build and all 385 tests pass. These UI changes introduce zero additional 42 requests or database changes.
