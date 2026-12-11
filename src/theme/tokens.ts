/**
 * Design v3 tokens — "a lamp in still air" (Gita 6.19).
 *
 * Two themes share one layout: Night (dark, the brand default) and Morning
 * paper (warm ivory light). Semantic names match the website's CSS variables
 * (`textSoft` → `--text-soft`). See claude/design-v3-handoff.md §1.
 */
export type ThemeMode = "dark" | "light";
/** What the person picked in Settings → Appearance. */
export type AppearancePreference = "system" | ThemeMode;

export type ThemeColors = {
  void: string;
  field: string;
  mist: string;
  text: string;
  textSoft: string;
  textMuted: string;
  brass: string;
  brassSoft: string;
  tealGlow: string;
  onBrass: string;
  line: string;
  surface: string;
  surfaceHover: string;
  panel: string;
  panelStrong: string;
  glass: string;
  inputBg: string;
  hairline: string;
  scrim: string;
  danger: string;
  dangerBg: string;
  navBg: string;
  onMedia: string;
  onMediaMuted: string;
  atmosphereTeal: string;
  atmosphereBrass: string;
  /** Raised fill: tint buttons, selected segment, banners. */
  raised: string;
  /** Selected chips, citation chips, active tab pill. */
  brassTint: string;
  /** Selected outline, lamp card outline. */
  brassOutline: string;
  /** Icon tiles behind teal icons. */
  tealTint: string;
  /** Thin progress bars in brass (deeper in light for contrast). */
  brassBar: string;
  /** Brass text set on a painting (paintings stay dark in both themes). */
  onPaintingBrass: string;
  /** Primary button shadow colour. */
  brassShadow: string;
  /** Session / player ground (black at night, soft paper by day). */
  session: string;
  /** Segmented-control track; also painting thumbnails before they load. */
  track: string;
  /** Selected segment fill. */
  segmentOn: string;
  /** The 1px inset edge on cards and groups. */
  cardEdge: string;
  /** Danger button outline. */
  dangerLine: string;
  /** Bottom sheets and dialogs. */
  sheet: string;
};

export const darkColors: ThemeColors = {
  void: "#07090f",
  field: "#0f181e",
  mist: "#1f2e37",
  text: "#f3f0e9",
  textSoft: "#c8cdca",
  textMuted: "#97a5a4",
  brass: "#c9a227",
  brassSoft: "#e2c45a",
  tealGlow: "#7cc0ae",
  onBrass: "#07090f",
  line: "rgba(214, 232, 226, 0.17)",
  surface: "#0f181e",
  surfaceHover: "#16222a",
  panel: "rgba(15, 24, 30, 0.72)",
  panelStrong: "rgba(15, 24, 30, 0.9)",
  glass: "rgba(22, 34, 42, 0.88)",
  inputBg: "#0f181e",
  hairline: "rgba(214, 232, 226, 0.08)",
  scrim: "rgba(3, 5, 8, 0.72)",
  danger: "#f0c4c8",
  dangerBg: "rgba(140, 60, 70, 0.24)",
  navBg: "rgba(9, 13, 17, 0.92)",
  onMedia: "#f6f3ec",
  onMediaMuted: "rgba(246, 243, 236, 0.82)",
  atmosphereTeal: "rgba(40, 96, 92, 0.40)",
  atmosphereBrass: "rgba(201, 162, 39, 0.10)",
  raised: "#16222a",
  brassTint: "rgba(201, 162, 39, 0.14)",
  brassOutline: "rgba(201, 162, 39, 0.40)",
  tealTint: "rgba(86, 160, 142, 0.16)",
  brassBar: "#c9a227",
  onPaintingBrass: "#e9cd6a",
  brassShadow: "rgba(201, 162, 39, 0.18)",
  session: "#07090f",
  track: "#0c1418",
  segmentOn: "#1f2e37",
  cardEdge: "rgba(214, 232, 226, 0.07)",
  dangerLine: "rgba(240, 196, 200, 0.35)",
  sheet: "#121c23",
};

export const lightColors: ThemeColors = {
  void: "#f5f0e6",
  field: "#fffcf7",
  mist: "#ebe2d0",
  text: "#19212b",
  textSoft: "#3a4550",
  textMuted: "#5c6670",
  brass: "#c9a227",
  brassSoft: "#7a580c",
  tealGlow: "#2c6b5f",
  onBrass: "#19212b",
  line: "rgba(74, 56, 24, 0.21)",
  surface: "#fffcf7",
  surfaceHover: "#efe7d7",
  panel: "rgba(255, 252, 247, 0.82)",
  panelStrong: "rgba(255, 252, 247, 0.94)",
  glass: "rgba(255, 252, 247, 0.86)",
  inputBg: "#fffcf7",
  hairline: "rgba(74, 56, 24, 0.11)",
  scrim: "rgba(25, 33, 43, 0.34)",
  danger: "#9f1239",
  dangerBg: "rgba(159, 18, 57, 0.08)",
  navBg: "rgba(250, 246, 239, 0.94)",
  onMedia: "#f6f3ec",
  onMediaMuted: "rgba(246, 243, 236, 0.82)",
  atmosphereTeal: "rgba(44, 107, 95, 0.10)",
  atmosphereBrass: "rgba(201, 162, 39, 0.18)",
  raised: "#efe7d7",
  brassTint: "rgba(201, 162, 39, 0.17)",
  brassOutline: "rgba(138, 100, 16, 0.42)",
  tealTint: "rgba(44, 107, 95, 0.10)",
  brassBar: "#a37d12",
  onPaintingBrass: "#e9cd6a",
  brassShadow: "rgba(138, 100, 16, 0.22)",
  session: "#ebe3d3",
  track: "#ebe2d0",
  segmentOn: "#ffffff",
  cardEdge: "rgba(74, 56, 24, 0.09)",
  dangerLine: "rgba(159, 18, 57, 0.28)",
  sheet: "#fffcf7",
};

/** Primary button fill (top → bottom), the same in both themes. */
export const brassGradient = ["#d8b33c", "#c9a227", "#bf981f"] as const;
export const brassGradientStops = [0, 0.52, 1] as const;

/** App mood colours, used as 8px dots on mood chips. */
export const moodDots: Record<string, string> = {
  anxious: "#5d8fa6",
  hopeful: "#d4a84a",
  confused: "#9a8450",
  grateful: "#2f8a6a",
  lonely: "#6b8fc9",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  /** Side padding on a 390-wide phone. */
  page: 20,
  /** Ask Madhav badge diameter. */
  fab: 76,
  /** Tab bar row above the home indicator (90 including a 34 indicator). */
  tabBar: 56,
  /** Badge sits 16 from the right edge. */
  fabInset: 16,
  /** Badge bottom over a tab bar (from the screen's bottom edge). */
  fabOverTabs: 104,
  /** Badge bottom without a tab bar. */
  fabNoTabs: 32,
  /** Content keeps clear of the badge: over a tab bar. */
  contentBottom: 204,
  /** Content keeps clear of the badge: no tab bar. */
  contentBottomNoTabs: 132,
  /** Minimum touch target. */
  target: 44,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  card: 24,
  sheet: 28,
  field: 16,
  button: 28,
  fab: 38,
} as const;

export const motion = {
  enterMs: 700,
  riseY: 18,
  staggerMs: 120,
  fabPulseMs: 700,
} as const;

/**
 * Paintings stay dark in both themes so `onMedia` type stays readable.
 * Veils are bottom, mid or full gradients of rgba(7,9,15,…).
 */
export const mediaOverlay = {
  madhavBand: ["rgba(7, 9, 15, 0.9)", "rgba(7, 9, 15, 0.5)", "rgba(7, 9, 15, 0.28)"] as [
    string,
    string,
    string,
  ],
  coverTile: ["rgba(7, 9, 15, 0.1)", "rgba(7, 9, 15, 0.45)", "rgba(7, 9, 15, 0.92)"] as [
    string,
    string,
    string,
  ],
  madhavHero: ["rgba(7, 9, 15, 0.72)", "rgba(7, 9, 15, 0.88)", "rgba(7, 9, 15, 0.96)"] as [
    string,
    string,
    string,
  ],
  /** Behind a painting while it loads; paintings stay dark in both themes. */
  ground: "#0c1418",
  /** Painting cards with words at the foot (Practice, Gita, Jyotish, Sit together, journeys). */
  cardVeil: {
    colors: ["rgba(7, 9, 15, 0.10)", "rgba(7, 9, 15, 0.28)", "rgba(7, 9, 15, 0.86)"] as [string, string, string],
    locations: [0, 0.4, 1] as [number, number, number],
  },
  /** A painting with no words on it (onboarding's Kurukshetra). */
  pictureVeil: {
    colors: ["rgba(7, 9, 15, 0)", "rgba(7, 9, 15, 0)", "rgba(7, 9, 15, 0.45)", "rgba(7, 9, 15, 0.88)"] as [
      string,
      string,
      string,
      string,
    ],
    locations: [0, 0.4, 0.75, 1] as [number, number, number, number],
  },
  /** Today hero: darker at the top for the greeting and at the foot for the sky line. */
  heroVeil: [
    "rgba(7, 9, 15, 0.62)",
    "rgba(7, 9, 15, 0.18)",
    "rgba(7, 9, 15, 0.30)",
    "rgba(7, 9, 15, 0.78)",
  ] as [string, string, string, string],
  ivoryHairline: "rgba(246, 243, 236, 0.28)",
  voidSoft: "rgba(7, 9, 15, 0.34)",
  brassFill: "rgba(201, 162, 39, 0.22)",
  brassBorder: "rgba(201, 162, 39, 0.45)",
} as const;

/**
 * Type scale (English line heights). Hindi uses the taller `hi` line heights;
 * Devanagari is never uppercased or letter-spaced. 13px is the floor.
 */
export const typeScale = {
  poster: { size: 52, line: 58, hi: 76 },
  display: { size: 30, line: 36, hi: 44 },
  title: { size: 22, line: 28, hi: 36 },
  /** Section heading (Fraunces 19). */
  section: { size: 19, line: 26, hi: 32 },
  /** Compact heading: list rows, card titles (Sora 600 16). */
  subtitle: { size: 16, line: 22, hi: 28 },
  sanskrit: { size: 19, line: 34, hi: 34 },
  sanskritHero: { size: 23, line: 42, hi: 42 },
  body: { size: 16, line: 24, hi: 28 },
  soft: { size: 15, line: 22, hi: 26 },
  muted: { size: 13, line: 18, hi: 22 },
  label: { size: 13, line: 18, hi: 22 },
  link: { size: 14, line: 20, hi: 24 },
  /** Kept for old call sites; eyebrows are sentence case now (no uppercase). */
  eyebrow: { size: 13, line: 18, hi: 22 },
} as const;
