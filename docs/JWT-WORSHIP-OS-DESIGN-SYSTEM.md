# JWT Worship OS — Brand & Design System

**Status:** Approved direction; implementation baseline  
**Product:** JWT Worship OS  
**Organisation context:** Jerusalem Worship Team, TAG Jerusalem Revival Centre  
**Brand line:** One Ministry. One Platform. Every Worship Moment.

## 1. Product positioning
JWT Worship OS is the shared digital operating platform for the worship ministry—not a Music Director-only utility and not a replacement for Android or Windows. It brings together song resources, service preparation, musicians, projection, computer-based presentation and authorised ministry administration.

## 2. Product scope and approved design decisions

### Current release: JWT-only
The current product is being designed and developed specifically for **Jerusalem Worship Team (JWT), TAG Jerusalem Revival Centre**. The interface, language, roles, workflows, login experience, documentation and initial Play Store listing should use JWT identity. Do not add public church registration, tenant selection, generic church branding or multi-church onboarding to the current release.

### Future direction: church self-registration platform
A later product phase may evolve the underlying platform into a multi-church service. Each church could register its church/ministry name and establish its own workspace, with its own authorised administrators, members, songs, programmes and visual identity. The proposed free name-registration idea is a future product concept only; pricing, eligibility, verification and operating model are not yet decided and must not be advertised as a promise.

Prepare for this future direction without building it prematurely:
- Keep JWT organisation identity and display labels configurable rather than scattering hard-coded names throughout future code.
- Separate organisation/tenant identity from individual member identity in the eventual data model.
- Plan strict tenant isolation for songs, programmes, members, files and permissions before onboarding any other church.
- Design future church registration with name uniqueness checks, ownership verification, administrator invitation and abuse prevention.
- Preserve JWT as the first reference deployment and avoid changing its current user experience into a generic onboarding flow.
- Treat the future multi-church platform as a separately approved architecture and security project, including data migration and privacy review.

### Approved design decisions
- **Visual personality:** Hybrid — forest/emerald brand atmosphere with clean, high-clarity working screens.
- **Navigation:** Adaptive — compact bottom navigation on phones; persistent side navigation or workspace rail on wider screens.
- **Distribution ownership:** Personal Google Play developer account, as selected by the product owner. The developer account holder remains legally responsible for the listing, policy declarations, support contact and releases. The public developer name can be a product/brand name where Google permits, but it does not make the church the legal account owner.
- **Release review:** Build the actual APK, install it in an Android emulator/device, capture genuine screen images, review and polish before distributing the APK. Never substitute design mockups for real build screenshots.

## 3. Brand and visual tokens
### Core palette
| Token | Hex | Role |
|---|---|---|
| Forest 950 | #0D211A | Deepest background / premium dark surfaces |
| Forest 900 | #10271F | Primary brand background |
| Forest 800 | #17382B | Elevated dark surfaces |
| Emerald 700 | #1D4937 | Primary brand/action |
| Emerald 600 | #286047 | Hover/secondary emphasis |
| Sage 300 | #C6D9A9 | Brand highlight / selected states |
| Gold 400 | #D6B66F | Warm emphasis; use sparingly |
| Mist Blue 300 | #9CBAC6 | Restrained atmospheric accent |
| Ivory 100 | #E9EEE8 | Light-surface text / soft neutral |
| Paper | #F5F6F1 | Light work surfaces |
| Ink | #182720 | Primary light-theme text |
| Muted | #69766F | Secondary text |

**Usage ratio:** emerald/forest remains dominant; paper/ivory supports reading; sage and gold are accents; mist-blue is a small atmospheric accent, not a competing primary colour. Maintain contrast for text and controls.

### Typography
- **UI/body:** Inter, with Segoe UI / Roboto / Arial fallbacks.
- **Display/headings:** Manrope, with Segoe UI / Arial fallbacks.
- **Editorial accents only:** Playfair Display, falling back to Georgia.
- Bundle licensed font files locally before production if custom fonts are adopted. Until then, use system-local fallbacks so offline screens never depend on a remote font download.
- Use display type for screen titles, UI type for controls and metadata, editorial serif only for short expressive moments—not dense data or controls.

### Shape, depth and motion
- Small controls: 10px radius; standard cards: 16px; hero/workspace surfaces: 22px.
- Use restrained glass/translucent layers for atmosphere, but keep text, forms and operational controls on solid or high-opacity surfaces.
- Soft shadows; fine borders; subtle transitions. Respect reduced-motion settings.
- Use consistent icon stroke weight and optical sizing. Avoid mixing emoji and unrelated icon families as primary navigation.

## 4. Layout system
### Responsive navigation
- **Phone (narrow):** bottom navigation for primary destinations; secondary actions inside each module; respect Android safe areas and keyboard.
- **Tablet/desktop:** persistent left rail/sidebar with clear active state; content workspace to the right; contextual actions near their content.
- Breakpoints are implementation choices to validate on real devices; do not assume one breakpoint fits every screen.
- Keep navigation labels visible where space allows; icon-only navigation must have accessible labels.

### Screen hierarchy
1. Global brand / account context.
2. Page title and concise purpose statement.
3. Primary action(s).
4. Main working content.
5. Secondary tools, status and help.
6. Persistent navigation appropriate to viewport.

### Module personalities
- **Home:** ministry launchpad; asymmetric editorial cards and useful shortcuts. No fabricated activity or metrics.
- **Song Library:** discovery/search-first collection; cover flow is supplementary, list remains efficient; metadata and lyrics/chords editing remain clear.
- **Service Planner:** service/programme timeline with song order, dates, theme, approval state and explicit edit controls.
- **Projection Operator:** focused launch desk; approved programme selection and sequence preview; minimal distractions.
- **Musician Studio:** rehearsal-first workspace; lyrics/chords readable at distance, transpose/key and musician controls grouped logically.
- **Computer Studio:** dense production workspace; programme/slide navigation, preview and contextual controls.
- **Music Director:** ministry command centre; official song-library authority, programme approval and delegated permissions clearly distinguished.
- **Team/member area:** personal access, shared resources and role-appropriate tools; no privileged controls for ordinary members.

## 5. Interaction, accessibility and content rules
- Use consistent primary, secondary, destructive and disabled button states.
- Provide visible keyboard focus, accessible labels, semantic headings and meaningful status announcements.
- Maintain readable contrast, scalable text and touch targets appropriate for phones.
- Empty states explain the next useful action. Error states explain recovery. Confirm destructive actions.
- Never show invented counts, fake recent activity, or sample records as live data.
- Preserve existing song/programme IDs, storage keys, event handlers and workflows during visual refactors unless a separately tested migration is approved.
- Keep critical offline functions independent of network fonts and remote image assets.

## 6. Theme strategy
Retain the existing eight selectable themes (Emerald Glass, Ocean Blue, Royal Violet, Sunset Ember, Rose Quartz, Mono Studio, Golden Hour and Forest Mist) as user presentation preferences. The JWT Worship OS brand remains recognisable across themes: logo, typography roles, spacing, interaction states and information hierarchy remain consistent. Forest Mist is the flagship brand presentation; other themes must still meet contrast and accessibility standards.

## 7. Security and role model
- Music Director remains the authority for official song-library editing.
- Super Admin may edit official songs only during an explicit, time-limited delegation from the Music Director; Super Admin does not manage song locks.
- Members receive role-appropriate access.
- Online membership state and offline cached state must be distinguished. Do not describe cached Firebase data as revocation-safe offline authentication. Define and test a signed, expiring offline credential before relying on privileged offline access.
- Keep secrets and private member data out of public repositories, screenshots and store listing assets.

## 8. Implementation roadmap
### Phase 0 — Baseline and release safety
- Confirm branch/PR baseline and preserve all existing behaviours.
- Audit screen IDs, scripts, localStorage keys, Firebase auth, service worker and APK packaging.
- Add screenshot automation to the Android build pipeline; use an emulator, deterministic demo data and a test-only account. Never expose real member data or credentials in screenshots.

### Phase 1 — Shared design foundation
- Introduce shared design tokens and typography roles across the PWA and Computer Studio.
- Apply common focus, motion, radius, elevation and responsive rules.
- Update product naming consistently in page titles, PWA manifest, native app label, login and dashboard.
- Verify all eight themes against the shared component rules.

### Phase 2 — Screen-by-screen redesign
1. Home dashboard (already redesigned; align to final brand).
2. Song Library (editorial collection; existing data and quality tools retained).
3. Service Planner (timeline; programme ordering and approval retained).
4. Projection Operator (launch desk; presentation behaviour retained).
5. Transfer & Backup (safe export/import, validation, checksum and recovery states).
6. Musician Studio.
7. Computer Studio.
8. Music Director and member/admin experiences.

### Phase 3 — Functional and device QA
- Test online sign-in, sign-out, role enforcement and delegated access.
- Test offline launch, cached assets, local song/programme operations, backup/restore and reconnect/sync behaviour.
- Test projector presentation, navigation, fullscreen, file import and supported device/browser combinations.
- Test small Android screens, tablets and desktop breakpoints; inspect touch targets, overflow, contrast and accessibility.
- Capture actual emulator screenshots for every principal screen and theme. Review screenshots with the product owner; polish and rebuild until approved.

### Phase 4 — Google Play readiness (personal developer account)
- Register/verify the personal Play Console account; pay Google's one-time US$25 registration fee.
- Understand public developer-profile/contact disclosures and identity verification before registration. A personal account means the individual is the developer-account holder even if the app is branded JWT.
- Upgrade the current Android build target from API 35 to API 36 for new-app submission under the current Google Play target API policy (as of 22 December 2026); test Android 16 behaviour while retaining the intended minimum supported Android version.
- Produce a signed Android App Bundle (.aab), protect the upload key, configure Play App Signing, versioning and release tracks.
- Prepare privacy policy, Data safety declarations, app access instructions, content rating, target audience, permissions declarations, store description, icon, feature graphic and genuine screenshots.
- For personal accounts created after 13 November 2023, complete the required closed test with at least 12 opted-in testers continuously for 14 days, then apply for production access.
- Start with internal testing, then closed testing, then staged production rollout. Do not publish until all policy and operational checks pass.

### Phase 5 — Launch and maintenance
- Publish release notes, support contact and privacy policy.
- Monitor crashes, ANRs, reviews, adoption and reported defects.
- Maintain a release checklist, backups, dependency updates and periodic access/security reviews.

## 9. Definition of done
A screen is not complete because its CSS looks finished. It is complete only when existing workflows still work, responsive states are tested, accessibility basics are checked, the actual APK has been installed, genuine screenshots have been reviewed, and no known critical regression remains.
