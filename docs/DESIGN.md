@"
DESIGN BRIEF: BriefReady
Personality: a calm, trustworthy "evidence desk". Confident and precise, not playful. The product's promise is honesty, so the UI must feel exact and never fake.

LOOK
- Surfaces: warm off-white (light) and deep ink (dark), generous whitespace, 8px grid, rounded corners 12-16px, soft layered shadows, 1px hairline borders.
- One accent colour (indigo or teal; pick one and keep it). State colours are muted: Confirmed = green, Unclear = amber, Missing = red/grey. Every state ALSO has an icon and a text label.
- Type: Inter or Geist for Latin, Noto Sans Devanagari and Noto Sans Telugu for Indic. Quotes use the body font, never monospace. Numbers and hashes may use mono. Strong type scale; large confident headings on the landing page.
- Landing hero: big headline, one clear call to action, a subtle CSS-only animated background, and an "Example (illustration)" card showing a messy message turning into tagged items. It MUST be labelled as an illustration and must never look like real output.

MOTION (use the `motion` package, lazy-loaded; CSS where enough)
- Only animate transform and opacity. Micro-interactions 150-250 ms, transitions 300-450 ms, nothing over 600 ms. Ease-out entering, ease-in leaving.
- Page and tab transitions: fade and 8px slide. Tab indicator slides between tabs.
- Lists reveal with a short stagger (max 8 items animated).
- Quote highlighting: a soft background sweep when an item is selected, then a stable highlight; smooth scroll into view.
- Loading: skeleton shimmer shaped like the real content. Analysis shows an INDETERMINATE treatment plus elapsed time. Never fake stages, percentages or counters.
- Numbers returned by the API may count up once on first display. The frontend never changes the value.
- Buttons: press and hover feedback. Toasts for copy and export success.
- Respect prefers-reduced-motion.
- No infinite animations except skeleton shimmer and one subtle ambient background on the landing page.

QUALITY BARS (measure and report real numbers)
- Lighthouse on the landing page: performance >= 90, accessibility >= 95.
- No layout shift. Keyboard accessible everywhere. Contrast AA.
- Empty, loading and error states are designed, not default.
"@ | Set-Content -Path docs\DESIGN.md -Encoding UTF8

git add docs\DESIGN.md
git commit -m "docs: add design brief"