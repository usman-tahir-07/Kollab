# Kollab — Product Requirements Document
**SE4167 Final Project | React Native (Expo) + Supabase**

---

## 1. One-line Pitch
Kollab is a campus skill-networking and collaboration platform where verified university students build skill profiles, discover collaborators, post project requirements, chat in real time, build a rating-based reputation, and optionally boost their collaboration posts via paid promotion.

---

## 2. ✅ Decided: Hybrid Weather + Location Approach

Requirement **09** of the rubric is explicit by name:
> *"Integrate the OpenWeather API to show current weather... Display weather for one randomly selected city at a time from: Karachi, Lahore, Islamabad, Peshawar, Quetta."*

This is graded as a named, checklist item — not a generic "use any API" requirement. If we fully replace it with a location/maps API, a strict grader could mark 09 as **not met** even if something arguably better exists.

**Confirmed approach (what this PRD builds):**
- Keep a **small, required OpenWeather widget** on the Discovery Hub (satisfies 09 literally — minimal effort, ~1 screen component).
- Build bonus **09B** properly: `expo-location` grabs real GPS → fetch OpenWeather for actual coordinates → falls back to the 5-city rotation if permission is denied.
- Build your desired **"Nearby Collaborators"** feature using the *same* `expo-location` GPS data (no second paid API needed) — client-side distance sorting + an optional map view (`react-native-maps`) showing approximate (city-level, not exact pin) locations of other students. This satisfies your actual product idea without risking the explicit rubric line.

This way you get both: the checklist item is unambiguously satisfied, and the app still gets a real location-based collaboration feature.

---

## 3. Final Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | React Native + Expo (SDK latest), TypeScript strict | `npx expo install` for all native deps |
| Routing | **Expo Router** | Replaces React Navigation from original plan — required by rubric |
| Styling | NativeWind (Tailwind for RN) | Implements Light Modern Glassmorphism + Dark mode |
| State/Context | React Context + hooks | AuthContext, ThemeContext, ChatContext |
| Backend | Supabase (Postgres, Auth, Storage, Realtime, Edge Functions) | |
| HTTP | **axios** (centralized instance + interceptors) | No native `fetch` anywhere |
| Lists | **@shopify/flash-list** (fixed-height: Discovery cards, Applicants) / **LegendList** (variable-height: Feed posts, Chat bubbles, Notifications) | No FlatList |
| Animation | **react-native-reanimated** + **react-native-gesture-handler** | No built-in `Animated` |
| Charts | `react-native-chart-kit` (Analytics screen only — doesn't conflict with list rule, it's not a list) | |
| Maps | `react-native-maps` | Nearby Collaborators feature |
| Location | `expo-location` | Required for 09B + Nearby Collaborators |
| Weather | OpenWeather API | Required item 09 |
| Image/Doc upload | `expo-image-picker`, `expo-document-picker` | Avatar + portfolio/resume |
| Payments | `@stripe/stripe-react-native` + Supabase Edge Function | Post Boost bonus feature |
| Session storage | `@react-native-async-storage/async-storage` | Supabase session adapter fix |
| Auth (social) | `expo-auth-session` (Google OAuth) | + post-auth university domain check |

---

## 4. User Roles

### ADMIN
- Manage users (suspend / soft-delete, view profiles)
- Review & resolve reported posts/profiles
- Manage skill categories (CRUD)
- View platform-wide analytics

### STUDENT
- Create/edit skill profile (university-verified email only)
- Browse Discovery Hub, search/filter
- Post, edit, close own collaboration requirements
- Apply to others' posts; accept/reject applicants on own posts
- Message other students in real time
- Give/receive ratings, feedback, and skill endorsements
- View general analytics/trends
- Purchase a "Post Boost" to promote a collaboration post

RLS enforces all of the above at the database level; frontend role checks are UX-only.

---

## 5. University Email Verification

- Signup form validates email against a single **exact allowed domain: `skt.umt.edu.pk`** (e.g. `23018020016@skt.umt.edu.pk`), defined in `src/constants/allowedDomains.ts` as `['skt.umt.edu.pk']` (kept as an array so it's a one-line change later if needed), rejecting personal Gmail/Yahoo/etc. and any other UMT campus domain before calling Supabase.
- Supabase **email confirmation** stays enabled — student must click the verification link before first login (this is the "verified" part).
- **Google OAuth caveat (important):** Google's `hd` (hosted domain) parameter only restricts sign-in if the university's email is on Google Workspace — likely not the case for `umt.edu.pk`. So we cannot block personal Gmail accounts *at the Google login screen*. Mitigation: after OAuth callback succeeds, check `user.email` against the allow-list server-side (Postgres trigger on `profiles` insert, or an Edge Function); if it doesn't match, immediately sign the session out and show "Please sign in with your university Google account" — and never create a `profiles` row for that user.
- Magic Link (OTP) signup field uses the same domain validation before Supabase sends the email.

---

## 6. Information Architecture

```
app/
├── (auth)/
│   ├── splash
│   ├── login
│   ├── signup
│   ├── magic-link
│   ├── forgot-password
│   └── oauth-callback
├── (user)/                     ← STUDENT role
│   ├── (tabs)/
│   │   ├── discovery           (Discovery Hub)
│   │   ├── feed                (Collaboration Feed)
│   │   ├── messages            (Conversations list)
│   │   ├── analytics           (Trends — visible to everyone)
│   │   └── profile             (My Profile)
│   ├── skill-detail/[id]
│   ├── post-detail/[id]
│   ├── create-post
│   ├── chat/[conversationId]
│   ├── edit-profile
│   ├── settings                (theme override)
│   ├── notifications
│   ├── boost-checkout
│   ├── transaction-history
│   └── nearby-collaborators    (map view)
└── (admin)/                    ← ADMIN role
    ├── (tabs)/
    │   ├── dashboard            (platform stats)
    │   ├── users                (user management)
    │   ├── reports              (moderation queue)
    │   └── categories           (skill category CRUD)
    └── profile

src/
├── components/   (UserCard, PostCard, SkeletonCard, RatingStars, WeatherWidget, ...)
├── hooks/        (useTheme, useAuth, useDebounce, usePagination, ...)
├── services/     (api.ts [axios], supabase.ts, stripe.ts, weather.ts, location.ts)
├── utils/        (validators, formatters, haversineDistance)
├── types/        (database types, navigation types)
├── constants/    (theme tokens, allowedDomains, skillCategories fallback)
└── context/      (AuthContext, ThemeContext, ChatContext)
```

Route guards: `(user)/_layout.tsx` and `(admin)/_layout.tsx` check `session` + `profile.role` via `onAuthStateChange`; unauthenticated → redirect to `(auth)`; wrong role → redirect to own area.

---

## 7. Screen-by-Screen Spec

### 7.1 Splash
Logo + tagline, Reanimated fade/scale-in, checks existing Supabase session → routes to Login or Discovery.

### 7.2 Auth Screens
- **Login**: email + password, "Forgot password?", "Use magic link instead", "Continue with Google", inline validation errors.
- **Signup**: Name, University Email (domain-validated live), Password, Main Skill Category (dropdown from `skill_categories`), Bio, Contact Number.
- **Magic Link**: email-only OTP flow.
- **Forgot Password**: sends reset email, deep link reopens app at a "set new password" screen.
- **OAuth Callback**: handles Google redirect, runs domain check.

### 7.3 Discovery Hub (Home Tab)
- Search bar (debounced), category filter chips
- **OpenWeather widget** at top (current random-city or GPS-based weather card)
- FlashList of **User Cards** (`estimatedItemSize` set accurately): avatar, name, role/category, availability badge, top skills, ⭐ rating, "View Profile" / "Contact" buttons
- Pull-to-refresh, infinite scroll (`.range()` pagination), skeleton shimmer while loading, empty state ("No collaborators match your search yet")
- FAB → "Nearby Collaborators" map screen

### 7.4 Skill Detail Screen
Full profile: image, bio, category, all skills + endorsement counts, availability, rating breakdown + reviews list, "Message" / "Call" / "Email" / "WhatsApp" contact actions, "Report" option.

### 7.5 Collaboration Feed
- LegendList (variable-height post cards), pull-to-refresh, infinite scroll, skeleton, empty state
- Each post: title, description, category, required skills (chips), team size, deadline, status badge (Open/Closed/In Progress), applicant count, **"Boosted" badge** for paid posts (sorted to the top of the feed while active), "Apply" button (or "Manage Applicants" if you're the author, plus a "Boost this post" button)
- FAB → Create Post
- Swipe-to-delete gesture on your own post (Reanimated + gesture-handler)
- Realtime: new posts append live without refresh

### 7.6 Create / Edit Post
Title, description, category, required skills (multi-select), team size, deadline picker, optional location tag.

### 7.7 Post Detail / Applicants Management
Post owner sees list of applicants (FlashList) with Accept/Reject actions; applicants see their own application status.

### 7.8 Messages (Conversations List)
FlashList of conversations: other user's avatar, last message preview, timestamp, unread badge. Tapping opens Chat.

### 7.9 Chat Screen
LegendList (variable bubble height) of messages, realtime subscription (Supabase Realtime on `messages` table), text input, read receipts, typing indicator (optional polish).

### 7.10 Analytics (visible to all users)
Pie/bar charts (react-native-chart-kit): top skill categories, most requested skills this month, user distribution, total open collaborations. Same screen reused (richer detail) for Admin Dashboard.

### 7.11 Profile Management
Edit bio/availability/category, change avatar (image-picker + upload progress bar), reputation summary (rating, projects completed, endorsements), link to "My Boosted Posts" / Transaction History, Delete Account (soft delete).

### 7.12 Boost Post Checkout (Bonus)
Entry point: "Boost this post" button on your own post (Feed/Post Detail). Two simple tiers (Stripe test mode):

| Tier | Duration | Price (PKR, test) | Effect |
|---|---|---|---|
| Basic | 3 days | Rs. 199 | `is_boosted = true`, badge + bump to top of feed within its category |
| Pro | 7 days | Rs. 399 | Same, but pinned to the very top of the global feed regardless of category |

Flow: pick tier → app calls Supabase Edge Function `create-payment-intent` (post_id, tier) → Stripe secret key lives server-side in the Edge Function, never in the app → client confirms with Stripe React Native SDK using the test card (4242 4242 4242 4242, 12/34, 123) → on success, Edge Function (or a Stripe webhook calling another Edge Function) sets `collaboration_posts.is_boosted/boosted_until` and inserts a `post_boosts` row → confirmation screen.

### 7.13 Transaction History (Bonus)
List of past boost purchases: which post, tier, amount, status, date — pulled from `post_boosts` filtered to the current user.

### 7.14 Nearby Collaborators (Map)
`expo-location` GPS → city-level markers of other opted-in students on `react-native-maps`, plus a distance-sorted list view toggle.

### 7.15 Settings
Theme: Light / Dark / System, persisted (AsyncStorage), live response to `useColorScheme()`.

### 7.16 Notifications
LegendList of notifications (new application, new message, post status change, endorsement received, report resolved), swipe-to-dismiss gesture.

### 7.17 Admin Screens
- **Dashboard**: platform-wide stats (users, posts, reports pending, boost revenue) with charts
- **Users**: searchable/paginated list, view profile, suspend (soft delete) / reinstate
- **Reports**: moderation queue — view reported post/profile + reason, Resolve (e.g. remove content) / Dismiss, admin notes
- **Categories**: CRUD for `skill_categories`

---

## 8. Database Schema

All tables: `id UUID DEFAULT gen_random_uuid() PRIMARY KEY`, plus audit fields `created_at, created_by, updated_at, updated_by, deleted_at, deleted_by` (soft delete — every query filters `.is('deleted_at', null)`). RLS enabled on every table.

| Table | Key Columns | Notes |
|---|---|---|
| **profiles** | user_id (FK→auth.users), full_name, email, role (ADMIN/STUDENT), bio, skill_category_id (FK), contact_number, avatar_url, resume_url, availability_status, rating_avg, rating_count, projects_completed, university_verified | 1:1 with auth.users |
| **skill_categories** | name, icon | Admin-managed lookup |
| **profile_skills** | profile_id (FK), skill_name, endorsement_count | Many-per-profile |
| **collaboration_posts** | author_id (FK), title, description, category_id (FK), required_skills (jsonb), team_size, deadline, status (OPEN/IN_PROGRESS/CLOSED), location_lat, location_lng, is_boosted, boosted_until | Realtime-enabled |
| **post_applications** | post_id (FK), applicant_id (FK), message, status (PENDING/ACCEPTED/REJECTED) | |
| **endorsements** | endorser_id (FK), endorsed_id (FK), skill_name | Unique (endorser, endorsed, skill) |
| **ratings_reviews** | reviewer_id (FK), reviewee_id (FK), post_id (FK, nullable), rating (1–5), feedback | Drives `rating_avg` |
| **conversations** | participant_one_id (FK), participant_two_id (FK), last_message_at | |
| **messages** | conversation_id (FK), sender_id (FK), content, is_read | **Realtime-enabled** |
| **reports** | reporter_id (FK), reported_post_id (FK, nullable), reported_profile_id (FK, nullable), reason, status (PENDING/RESOLVED/DISMISSED), admin_notes | Admin-only select/update |
| **notifications** | user_id (FK), type, title, body, related_id, is_read | |
| **uploaded_files** | profile_id (FK), file_url, file_type, related_post_id (FK, nullable) | Storage metadata |
| **post_boosts** | post_id (FK), purchaser_id (FK), tier (BASIC_3DAY/PRO_7DAY), stripe_payment_intent_id, amount, currency, status, boost_start, boost_end | Bonus payments — boosts a specific post, not a profile |

That's **13 tables** (rubric minimum is 6).

### Key RLS Rules
- `profiles`: anyone authenticated can `select` non-deleted rows (public discovery); `update`/`delete` only own row or admin.
- `collaboration_posts` / `post_applications`: select all non-deleted; insert as self; update/delete own rows or admin.
- `messages`/`conversations`: select/insert only if `auth.uid()` is a participant.
- `reports`/`post_boosts` writes (status changes, payment confirmation): admin or service role (Edge Function) only.
- `endorsements`/`ratings_reviews`: insert by authenticated users, can't rate/endorse yourself (check constraint).

---

## 9. File Storage

- Bucket `avatars` (public-read, signed write) — image-picker, upload progress bar via axios `onUploadProgress`.
- Bucket `resumes` (private) — document-picker, **signed URLs** for view/download.
- Bucket `post-attachments` (private, optional) for collaboration post files.

---

## 10. Lists, Theming, Animation — Compliance Notes

- **Lists**: FlashList for Discovery (fixed card height), Applicants list; LegendList for Feed posts, Chat, Notifications (variable height). All four list requirements (pull-to-refresh, infinite scroll, skeleton, empty state) implemented per list.
- **Theming**: Light Modern Glassmorphism (frosted cards, blue/purple accents) **plus a matching Dark mode** — both driven by one `theme.ts` token file, `ThemeContext` + `useTheme()`, System default on first launch, override persisted, `useColorScheme()` for live updates, `SafeAreaView`/`useSafeAreaInsets` everywhere.
- **Animations**: Splash entry, screen transitions, skeleton shimmer (`withRepeat`+`withSequence`) on Discovery/Feed loading, swipe-to-delete (own post) + swipe-to-dismiss (notification) + button press scale as gesture-driven interactions, all via Reanimated + gesture-handler.

---

## 11. Requirements Compliance Matrix

| # | Requirement | Status | Where |
|---|---|---|---|
| 01 | Project structure, TS, env, Expo Router | ✅ | Sec. 6 |
| 02 | Email/Pwd, Magic Link, Forgot Pwd, Google OAuth, protected routes | ✅ | Sec. 5, 7.2 |
| 03 | RBAC (ADMIN/STUDENT), UI + route + RLS | ✅ | Sec. 4, 8 |
| 04 | 6+ tables, UUID, audit fields, soft delete, RLS, Realtime | ✅ (13 tables) | Sec. 8 |
| 05 | Upload + progress bar, signed URLs | ✅ | Sec. 9 |
| 06 | FlashList/LegendList, pagination, refresh, skeleton, empty | ✅ | Sec. 10 |
| 07 | Light/Dark/System theme, centralized tokens | ✅ | Sec. 10 |
| 08 | Reanimated transitions, shimmer, gesture | ✅ | Sec. 10 |
| 09 | Axios, OpenWeather, 5 PK cities, error handling | ✅ | Sec. 7.3, flag in Sec. 2 |
| 09B | Real GPS weather (bonus) | ✅ | Sec. 2, 7.3 |
| 10 | Stripe/Razorpay + Edge Function + history (bonus) | ✅ | Sec. 7.12–7.13 |

---

## 12. Build Roadmap

| Phase | Scope |
|---|---|
| 1 | Expo setup, Expo Router, folder structure, Supabase project + env, NativeWind, ThemeContext |
| 2 | Auth: email/pwd, magic link, forgot password, Google OAuth, domain verification, AuthContext + route guards |
| 3 | Database schema + RLS for all 13 tables, seed skill_categories |
| 4 | Discovery Hub + Skill Detail + Profile Management (incl. avatar/resume upload) |
| 5 | Collaboration Feed + Create Post + Applications |
| 6 | Messaging (conversations + realtime chat) |
| 7 | Ratings/Reviews + Endorsements, Analytics screen |
| 8 | OpenWeather widget + GPS bonus + Nearby Collaborators map |
| 9 | Admin area: Dashboard, Users, Reports, Categories |
| 10 | Post Boost: Stripe Edge Function, checkout (2 tiers), transaction history |
| 11 | Theming polish (dark mode pass), Reanimated animations/gestures pass |
| 12 | QA pass against Sec. 11 compliance matrix, demo prep |

---

## 13. Decisions Locked In
1. **Allowed email domain**: `skt.umt.edu.pk` only (single exact match).
2. **Weather/location**: hybrid confirmed — required OpenWeather widget stays, plus GPS-based 09B bonus and the Nearby Collaborators map, all sharing the same `expo-location` permission flow.
3. **Pricing model**: Post Boost only (no profile-level premium) — Basic (3-day, Rs. 199) and Pro (7-day, Rs. 399) tiers, detailed in Sec. 7.12. Adjust the actual prices anytime before building Phase 10; they're placeholders for the test-mode flow.

All open items are resolved — ready to start Phase 1 in Antigravity whenever you are.
