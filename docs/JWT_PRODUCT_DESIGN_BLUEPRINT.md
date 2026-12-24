# JWT Worship OS — Product Design Blueprint
Version: 1.0
Status: Approved working direction for implementation
Target: Google Play Android release + responsive live web platform

## 1. Product design objective
JWT is a worship-team operating platform, not a collection of admin pages. The experience must support the full worship lifecycle: prepare, learn, rehearse, coordinate, lead, project, review and develop. Every role sees a coherent product with the right level of complexity and permission.

Design quality target: premium, calm, editorial, spiritually grounded, operationally clear. Avoid generic SaaS dashboards, excessive gradients, decorative glass cards without hierarchy, emoji-led navigation, and visual noise.

## 2. Art direction — “Stillwater Sanctuary”
The signature environment is a quiet, cinematic worship setting:
- A broad reflective glass/water plane anchors the lower visual field.
- Distant warm evening light creates depth and restrained rays; never a harsh sun flare.
- A low-contrast coconut-palm silhouette sits far in the background as a subtle East African contextual cue, not a foreground illustration.
- A small number of refined natural objects (a ceramic plate and fruit) may appear at the far edge of the scene, softly out of focus; never behind text or controls.
- The scene is photographic/realistic in character, not cartoon, vector, synthetic neon or busy wallpaper.
- The background must remain low contrast behind content, with a deliberate readability scrim.
- JWT / TAG identity is a quiet watermark at approximately 6–10% opacity, not a competing logo.
- Brand line: “Worship in Spirit and Truth.” Reference: John 4:23.

The scene should be implemented as a reusable art-directed background asset with CSS overlays for legibility. Do not attempt to simulate the complete scene with many gradients.

## 3. Color and theme system
Use semantic tokens, not per-page arbitrary colors. Theme selection changes the atmospheric environment and semantic accent while preserving contrast, component geometry and status colors.

Primary identity:
- Forest 950: #0B2119
- Forest 900: #102B20
- Emerald 700: #1F5942
- Sage 300: #C7D9B0
- Warm ivory: #F4F1E8
- Antique gold: #D8B978
- Mist blue: #A9C4C8

Semantic colors are invariant across themes:
- Success: #4F9A70
- Warning: #D5A34D
- Danger: #C45C55
- Information: #6EA7C2

Theme set:
1. Emerald Sanctuary — signature forest/emerald.
2. Ocean Glass — deep blue, mist and cool silver.
3. Violet Dusk — muted plum and lavender.
4. Sunset Amber — warm dusk and antique gold.
5. Rose Quartz — restrained rose and warm neutral.
6. Monochrome — charcoal, graphite and ivory.
7. Golden Hour — warm amber light.
8. Forest Mist — sage, moss and pale mist.
9. Light Linen — high-clarity warm light mode.

All modules must use the same theme IDs and persistence key. Legacy IDs must be mapped centrally; never create separate module-specific theme systems.

## 4. Typography and iconography
- Display: elegant editorial serif for selected hero statements only.
- Interface: modern, highly legible sans-serif; use local/system fallbacks for offline reliability.
- Numeric data: tabular figures.
- Use a consistent icon family and stroke weight. Icons must be understandable at small Android sizes.
- Never use emoji as the primary navigation icon set.
- Keep labels short, sentence case, and action-oriented.

## 5. Layout and component rules
- Establish a 4/8-point spacing rhythm.
- Use a restrained radius scale: 10 / 16 / 24 px.
- Surfaces: opaque or softly translucent based on context. Blur is an enhancement, never a dependency.
- Primary action: one visually dominant action per view.
- Secondary actions: quiet outline or text actions.
- Destructive actions: clearly separated and confirmed.
- Use consistent page header, breadcrumb/back affordance, context title, status and action placement.
- Data tables and editors prioritize clarity over glass effects.
- Empty, loading, offline, permission-denied, error and success states must be intentionally designed.
- Touch targets should be at least 44×44 CSS px; forms must work with Android keyboards and small screens.

## 6. Application information architecture
### Member experience
- Home / My Worship
- Personal Rehearsal (private practice, personal progress and private recordings)
- Assigned Programmes
- Learning / Voice Development
- Song Library
- Profile and settings

### Teacher / programme leader
- Assigned programmes and team
- Programme preparation and assignments
- Song and role allocation
- Rehearsal readiness and participation
- Requests to change programme songs (approval remains with MD)

### Music Director
- Ministry overview
- Programme calendar and programme lifecycle
- Rehearsal planning and assignments
- Song library and arrangement tools
- Teacher and leader coordination
- Member development signals and follow-up
- Projector / service handoff
- Governance, audit and settings

### Computer Studio / projector
- Programme builder
- Song and scripture content
- Slide editor
- Preview and output
- Projector connection state
- Live control must be visually distinct from preparation and preview.

## 7. Responsive behavior
- Android phone: task-first single column, compact persistent navigation, bottom actions where appropriate, no desktop sidebar squeezed onto mobile.
- Tablet: two-pane layouts where they improve editing and rehearsal.
- Desktop: generous work area, stable side navigation, multi-panel production workspaces.
- Projector: distraction-free, high-contrast full-screen presentation; never inherit decorative dashboard backgrounds.

## 8. Android and Google Play quality requirements
The Android app is a first-class release target, not merely a web page in a WebView.
- Verify application ID, signing configuration, versionCode/versionName, target SDK and supported Android versions.
- Provide adaptive launcher icon, splash screen, app name, privacy policy and support contact.
- Test authentication, offline mode, data persistence, file/voice permissions, notifications and external links on physical Android devices.
- Ensure accessible contrast, screen-reader labels, keyboard behavior and back navigation.
- Prepare Play Store screenshots, feature graphic, description, content rating, Data safety declarations and release notes.
- Confirm privacy/data handling for member recordings and role-based access before production release.
- Build and test a signed release artifact; a successful CI APK build alone is not Google Play readiness.

## 9. Implementation sequence
1. Audit current routes, roles, navigation, CSS, theme persistence and Android packaging.
2. Establish shared tokens, theme registry, component primitives and the reusable scene asset.
3. Redesign the entry/home experience and shared application shell.
4. Apply the system to Member, Musician, Teacher and Music Director workspaces.
5. Apply a separate high-contrast production design to Computer Studio and Projector.
6. Validate responsive behavior, accessibility, offline operation and regression tests.
7. Complete Android release engineering and Play Console assets.

## 10. Non-negotiable design acceptance criteria
- A user can identify their role, current workspace and primary next action immediately.
- Every module shares the same brand language, theme IDs, spacing and component behavior.
- Background art never compromises text or control readability.
- The same task is not represented by conflicting labels or navigation patterns across modules.
- Existing business logic, IDs, permissions and data contracts are preserved during visual refactors.
- No module is called finished based only on CSS loading; test real screens at phone, tablet and desktop widths.
