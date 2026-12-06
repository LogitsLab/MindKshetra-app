# MindKshetra mobile architecture

Expo client for MindKshetra. The **system-wide** architecture (API, astrology engine, chat, deploy) lives in the web repo:

→ **[MindKshetra ARCHITECTURE.md](https://github.com/LogitsLab/MindKshetra/blob/main/ARCHITECTURE.md)**

This document covers how the **mobile app** is structured and how it consumes that backend.

---

## Role in the system

```mermaid
flowchart LR
  App[Expo app] -->|HTTPS + Bearer JWT| API[mind.logitslab.com /api]
  App -->|Auth| SB[Supabase Auth]
  API --> Engine[Astrology + Groq + content]
```

- No Swiss Ephemeris on device — charts come from `POST /api/astrology/compute`  
- Madhav streams from `POST /api/chat` (SSE)  
- Same Supabase project as web for identity

---

## App structure

```
app/                      # Expo Router
  _layout.tsx             # Providers, fonts, Madhav FAB
  (tabs)/                 # Home, Practise, Path, Profile
  madhav.tsx              # Modal chat
  astrology/              # Incognito + members flows
  account/                # Profile, auth, reflections
  sloka/[id].tsx          # Verse detail
  …

src/
  api/client.ts           # apiFetch + streamChat (expo/fetch)
  api/endpoints.ts        # Typed API wrappers
  auth/                   # Supabase client + redirects
  context/                # Auth, Madhav, Language, Theme, TextScale, Onboarding
  components/astrology/   # ChartDesk, birth form, time + agreements, panels
  i18n/                   # en / hi
  theme/                  # Tokens aligned with web DESIGN.md
  storage/local.ts        # AsyncStorage
  types/astrology.ts      # Chart / predictionsText helpers
```

**Navigation:** tabs = Home · Practise · Path · Profile. Explore, Mood, and Astrology are stacked off-tab from Home. Madhav = FAB → modal (not a tab).

**Provider order:** Theme → TextScale → Language → Onboarding → Auth → Madhav.

---

## API client

| Piece | Behavior |
|-------|----------|
| Base URL | `EXPO_PUBLIC_API_URL` (prod default `https://mind.logitslab.com`) |
| Auth | `Authorization: Bearer <supabase access_token>` when session exists |
| JSON APIs | `apiFetch` in `src/api/client.ts` |
| Madhav | `streamChat` — SSE over `expo/fetch` `ReadableStream` |

Chat may send `memberId`, `chartSessionId`, and/or `birth` so the server builds an astrology-grounded system prompt.

---

## Astrology UX flow

```
Astrology hub
  ├─ Incognito → geocode → compute → Overview | Dasha | Predictions → Ask Madhav
  └─ Members (signed-in)
        ├─ Create member
        └─ Member detail → chart (cached or compute) → same tabs → Ask Madhav
```

Predictions normalize `chart.predictionsText` from the API (not a top-level `predictions` field).  
Madhav context clears the opposite of `memberId` / `chartSessionId` to avoid cross-leaks.

### Birth time and what the chart can show

The server decides what a chart can read; the app only shows it. How the
engine works: [web ARCHITECTURE.md §8](https://github.com/LogitsLab/MindKshetra/blob/main/ARCHITECTURE.md#8-astrology-pipeline).

| Piece | Where | Behavior |
|-------|-------|----------|
| Birth form | `BirthDetailsForm.tsx`, `birthDetails.ts` | "I know it" / "Not sure". Under "Not sure", optional "Roughly when?" chips: six 4-hour parts of the day (±120 min), "Around a time…" (±30 min, picker), "No idea". Sends `tobPrecision` + `tobWindowMinutes`; older servers still get `tobUnknown`. |
| Reading the payload | `timeCertainty.ts` (pure) | `timeCertaintyOf(chart)`, `factKnown(chart, key)`, `claimsOf(chart)`. A value is shown only when its fact is `fixed`; charts without `timeCertainty` fall back to `tobUnknown`. |
| Chart screen | `ChartDesk.tsx` | Overview hides the ascendant, a varying Moon sign and unknown dasha lords; dasha dates that can still move show "can move by up to N months" instead of a range. Houses, dasha, yogas and vargas tabs show a lock banner when their facts vary. |
| Time panel + agreements | `TimeAndAgreements.tsx` | "What this chart can show" (known / locked, the Moon's change time, "Add an approximate time"); "What the chart agrees on" per area with one / two / several labels; a Why sheet (supports, pulls the other way, locked, "not a probability" footer). Scores are never shown. |
| Pressure card | `PressurePracticeCard.tsx` | Uses `factHi` in Hindi. |

Guest charts keep their precision through sign-in: `PendingAstroSave` in
`src/storage/local.ts` carries `tobPrecision` and `tobWindowMinutes`.

---

## Auth & storage

| Concern | Implementation |
|---------|----------------|
| Session | Supabase JS + AsyncStorage |
| Methods | Anonymous, Google, email OTP |
| Deep link | `mindkshetra://auth/callback` |
| Guest merge | On upgrade: merge chat session + guest progress via API |
| Local prefs | Theme, language, text scale, onboarding flag, chat session id |

---

## Release pipeline

1. Marketing version in `app.json` (`expo.version`)  
2. Optional notes in `store/release-notes/<version>.md`  
3. On version change to `main` (or manual Action): EAS `production` build  
4. Auto-submit: TestFlight + Play **internal** (see `eas.json`)  

Native build numbers auto-increment on EAS (`appVersionSource: remote`).  
Supabase public env for builds: Expo dashboard / EAS env (not committed in `eas.json`).

---

## Env

```bash
EXPO_PUBLIC_API_URL=
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

See [`.env.example`](.env.example). Never commit `.env` or `google-service-account.json`.

---

## Related

- [README.md](README.md) — quick start  
- [CONTRIBUTING.md](CONTRIBUTING.md) — issues & PRs  
- [store/listing.json](store/listing.json) — store copy  

Ideas or bugs? [Open an issue](https://github.com/LogitsLab/MindKshetra-app/issues) with details.
