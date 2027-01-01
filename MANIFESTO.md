# Project Overview: Earnest Page

## 1. Core Vision: "Mainstream Social Media for Self-Actualization"
**Earnest Page is designed to feel like Instagram or TikTok, but built to function like a Character Editor for Reality.**
*   **The Aesthetic:** "Mainstream Social" UI/UX. It uses the familiar visual language of top-tier apps (Insta/TikTok/Twitter) to ensure immediate adoption and intuitive use.
*   **The Hook:** It leverages the same powerful dopamine loops and frictionless interactions of addictive social media, but redirects them toward **Self-Correction** and **Growth** rather than distraction.
*   **The Ethical North Star:** Our metric for success is NOT "Time on App," but "User Empowerment." We win when the user feels happier, stronger, and more capable *offline*.

## 2. The Philosophical Engine: Reality Rules
The AI does not improvise a worldview. It operates within a strict set of 26 "Universal Laws of Reality" — the physics engine of the character simulation. These rules govern every AI response across Mirror Chat and Ghost-Writing.

**Key principles:**
*   All feelings come from beliefs, never from external circumstances. The world provides circumstances; the character provides the meaning.
*   Feelings are messages from a higher self — negative feelings indicate a disempowering belief; positive feelings and excitement mean the character is on the right path.
*   In any given moment, pick the most exciting available choice that can be acted on with integrity. Follow it as far as possible. Surprises happen.
*   Fear is 100% trust in a negative outcome. Frustration is focus on what's unavailable rather than what is. Anger beyond a few seconds becomes self-invalidation.
*   All truths are true for the character who believes them. Two characters can hold opposing truths and both be correct.
*   A character changes its thoughts by changing what it feels: it feels the new belief now, through imagination, and thoughts and actions follow from that feeling. A belief is a decision it is making right now, usually without noticing.
*   Every fundamental belief is about oneself, and at the root of every negative feeling is some form of "I am powerless", one of the core characteristics below denied. The preferred belief is its most positive opposite.
*   Focus decides which reality a character experiences. It changes by turning toward what the character prefers and acting on it.
*   A belief shows in what others can see a character do.
*   Every circumstance labeled negative is also a gift: a practical, physical benefit anyone could point to, seen once the new belief is in place. When it hasn't shown itself yet, the character says so.
*   The ideal self knows what it needs to know when it needs to know it, and says it plainly.

**Core Characteristics (every character has these):** Powerful (creates their reality), free, enjoys life, good, loves themselves unconditionally, deserves to exist, whole and perfect as they are, abundant.

The Reality Rules live in `functions/src/lib/constants/realityRules.ts` (the Mirror and bible compile both run on Cloud Functions).

## 3. Visual Aesthetic (Strict Adherence)
**North Star:** "Premium Native Mobile Social."
**Design Philosophy:** "Radical Familiarity" — the app must look indistinguishable from Instagram, X (Twitter), or TikTok.
*   **Color Palette:** Monochromatic. Deep blacks (`bg-black`, `bg-zinc-950`), zinc grays for surfaces, `text-zinc-100` through `text-zinc-500` for hierarchy. No brand color. Accents are used only to carry meaning: amber for the spoken subtitle word, warnings and the My Life editors; emerald for confirmations, live indicators, following and the score pill. A little color for contrast is welcome; the app need not be strictly monochrome.
*   **Ticks:** Every checklist ticks the same way, the My Life editors included: an empty zinc circle that fills emerald with a black check. Round, like Apple Reminders. A ticked item stays where it is with its text dimmed: no strikethrough, no moving to the bottom. What a person has done or received stays in view. (Option checkboxes in forms, like onboarding's, are selections, not ticks.)
*   **Surfaces:** Thin borders (`border-white/10`), not heavy background fills. Cards separated by subtle lines.
*   **Typography:** HK Grotesk (sans-serif), bold, tight tracking. `uppercase tracking-widest` for labels. 16px base.
*   **Interactions:** Pill buttons (`rounded-full`), snappy 150-200ms transitions. No sci-fi, no dashboards, no cinematic hero sections.

### Copywriting & Brand Voice: "Executive Dossier"
The app functions as a "Character Editor," but the UI uses commanding, professional language — not therapy or developer jargon.

Avoid developer and machine words in the UI (code, operating system, bug, debug, fix, protocol, algorithm) and coaching or therapy words (coach, mentor, life coach, therapy).

## 4. Conceptual Function (The Logic Only)
**Metaphor:** "Character Editor."
*   **Note:** This is purely how the *backend and data* function. The user is "editing their character" (Data), but the UI remains a standard social feed (View).
*   **The Magic:** The "gameplay" is in the text/content, not the buttons.

## 5. Authentication
**Phone-only authentication via Twilio Verify.** No emails, no passwords.
*   **Flow:** User enters a phone number on the Landing Page → `/api/auth/send-code` sends an OTP via Twilio (protected by a Cloudflare Turnstile check) → user enters the 6-digit code → `/api/auth/verify-code` validates it and returns a Firebase custom token → client signs in with `signInWithCustomToken`.
*   **Dial Code Detection:** The landing page detects the user's timezone and pre-fills the matching country dial code.
*   **Phone numbers live only in Firebase Auth.** Firestore and posts hold only a salted hash, used for matching.

## 6. The Mechanics (The Toolkit)

### A. Mirror Chat (The Primary Interaction)
The conversational AI interface. Users talk to a simulation of their "Ideal Self", a character built from their Character Bible.
*   **How it works:** User opens chat from the floating action button → converses with their character (replies come from the `mirrorReply` Cloud Function) → closes chat → the `processChat` Cloud Function turns it into a post and updates the dossier.
*   **One order for every session:** They say everything, problems and wants together → the fundamental beliefs underneath → how they would feel if they had what they want → all the positive beliefs as one group → feeling them, the heart of the session → how their situation looks from there, and the gift in it → what they will do. The character goes first with what it would do in their place, then the person decides. It teaches how this works as it goes, so they can live it without the app.
*   **Session Routing:** Each session is set to Private ledger or Burn on close (deleted with no processing). Every post starts private; the author makes it public, or shares it by link, from the feed after reading it. Only then are the anonymous rewrite, images and audio made.
*   **Session Limits:** Up to 5 sessions per day; each session is capped at 30 exchanges and 3 hours. A session idle for 60 minutes is closed (the sweep runs every 15 minutes). See §8.

### B. The Character Bible (The Config File)
The core profile, stored at `users/{uid}`.
*   **Identity:** Who You Are, Gender, Age, Key People, What You Love, Wants, Dream. People, interests and Who You Are are edited only by the user.
*   **Who You Are:** Who the person decided to be: one or two sentences that start with "I am", in the present tense, short enough to hold in mind. A decision, not a description, and the anchor the rest comes back to: remembering it is how they live it. Private; a short title made from it signs their posts and comments. Started from the three words chosen at sign-up and edited only by the person, in My Life → Dream. The character's Bible is compiled from it, so the character carries it into every session; for now, sessions don't bring it up or suggest new wording. Honed deliberately, never rewritten on its own: a decision that keeps shifting makes life feel random.
*   **Dossier:** AI-maintained file of present-tense facts, rewritten after every session. Stable facts plus clearly marked transient to-dos. No commentary or analysis of the user's beliefs.
*   **My Actions:** Every action the person decided to take in their sessions, everyday ones included: ones they named themselves and ones the character offered that they accepted. Every action is something someone could see them do. A day plan counts even when it came up while imagining, and so does a way of acting they want to live by. Who they want to be stays off the list: that is who they decided to be. Two kinds: every day, a way of being they live by (a trait or a routine: rest when tired), and once, a specific thing to do. Hours later, away from the session, a small visible action regrounds the person in who they want to be, and doing it tells them they are being that person. What they only said they might do stays off. Taken from the conversation itself (no button to generate them), without judging which actions matter, and kept private in a drawer behind the score pill in the header: "Be" and the lifetime score, a point for every tick. The drawer shows who they decided to be, then the every-day actions, then the once ones. The pill pulses when a session has added actions they haven't seen. Actions, not choices: a choice is made real through action, a choice without action is not a choice, and one choice can take many actions. Not a productivity list: the person acts because living as the person they want to be pleases them. The list reminds them of what they decided, and ticking an action off reinforces that they are being that person. The score only grows: unticking takes back that day's point, and a day without ticks costs nothing. Compact for small phones: one line per action, in as few words as it takes, worded the way people write their own lists (starting with the verb, no "I"), no date shown (the date is stored, for the character and for telling when an action is old). A tick counts for its day: every-day actions start open each day, and a ticked once action leaves after its day. A session never removes an action; only the person deletes one. Each session merges actions that are one action (the same thing in other words, or every-day ones living the same trait in different situations), shortens wordy ones, ticks the ones the person says they did and adds the new ones. The character sees the list, today's ticks included, at the start of every session.
*   **Compiled Output:** AI-generated character sections and avatar, compiled from the source identity by Cloud Functions (`buildCharacter`, rebuilt automatically after the user edits).

### C. The Social Feed ("Dear Earnest" Column)
An anonymous advice column powered by real conversations.
*   **Post Creation:** When a Mirror Chat closes, `processChat` synthesizes it into an anonymous "Dear [Archetype]" post. Images (one per message), narrated audio and a downloadable video are generated in the background; the post is published once its images and audio exist.
*   **Feed Structure:** Chronological (newest first), merging the user's own posts, followed authors' posts, and new public posts.
*   **Post Features:** Like (private, doubles as a bookmark; liked posts appear on the profile), AI-generated and personal comments, follow authors, delete or change the visibility of your own posts.

### D. Daily Digest (Automated Reflection Card)
*   **Schedule:** The `dailyDigest` Cloud Function runs at 4:00 AM UTC for users active in the last day who have a compiled Character Bible, with retries at about 6 and 8 AM.
*   **Content:** A card built from a section of the user's Character Bible, with images and narration, saved to `users/{uid}.daily_digest` and shown in the feed.

### E. Support Chat
*   **Component:** Floating help button (bottom-right) opens a chat panel backed by `/api/support`.
*   **Rules:** 2-3 sentence responses. No markdown. Never describes Earnest Page as "AI-powered", a "language model" or a "chatbot"; uses "your Ideal Self" or "your character." Never exposes technical details. Redirects personal questions to Mirror Chat.
*   **Rate limited:** 10 messages per 5 minutes per user (or per IP when signed out).

## 7. Security & Privacy

### A. The "Raw vs. Public" Architecture
Every post has two versions:
1.  **Raw Version (Private):** The actual chat transcript, with specific details, names and situations. **Never returned to anyone but the author.** Stored as `content_raw`.
2.  **Public Version (Ghost-Written):** AI-synthesized "Dear [Archetype]" letter and response, anonymized with pseudonyms. Stored as `public_post`.

### B. Likes & Social Metrics
*   **No real popularity metrics.** Likes are anonymous karma: each like adds +1 to a random recent public post by someone else, so a post's like count is not a measure of its popularity. Follower counts are never shown. Comment counts are shown.
*   **Like state is private.** A user can only see whether *they* have liked a post.

### C. Security Vault
A security panel on the user profile for full account deletion.

## 8. Access Model

Earnest Page is priced on value, not cost, and quality is never traded for margin: the Mirror's model, effort and turn count don't change to protect a price. A high price is part of the product. It asks for commitment, and people who commit do the work.

| | What it is | Price |
|---|---|---|
| **Free sessions** | 5 per account year, counted from signup. Onboarding is free on top. | Free |
| **One session** | A founding price, stated as one. It rises as the product proves itself. | $100 |
| **Three sessions** | For people who have already decided. | $250 |
| **Membership** | A session every day, for people who make it a practice. | $1,000 / month |

*   **The free sessions are a way in, not a trial.** They exist for the teenager, the person who is broke right now, and the person in a hard moment. They renew every year, so nobody is ever locked out. Present them as a gift with its value stated, never as a free tier.
*   **Order of use:** membership first, then free sessions, then purchased sessions. Purchased sessions never expire.
*   **Limits for everyone:** 5 sessions a day, 30 exchanges and 3 hours per session. These are product philosophy ("go live it"), not cost control.
*   **No fake anchors.** Every price shown is a real price someone pays. No "was $250" prices.
*   **Everything is in-house.** Payment, card updates, cancellation and refunds happen inside the app (Stripe Payment Element). No Stripe-hosted pages.

### Refunds
Self-serve and no questions asked, so no support is ever needed:
*   **Unused sessions:** refundable anytime.
*   **A used session:** refundable within 7 days. One refund per 5 paid sessions (the first is always allowed), and at most 3 a year. Sessions from a 3-pack refund at the pack's per-session price.
*   **Membership:** a first membership is fully refundable within 7 days if 3 sessions or fewer were used. Once per account. Cancelling otherwise ends it at the end of the paid month.
*   Free sessions can't be refunded.

The rules live in one place, `functions/src/lib/access/sessionAccess.ts`, used by the website routes and the Mirror functions alike.

### Abuse Prevention
*   **Phone authentication:** One phone number = one account.
*   **On their side, not an assistant:** The character helps with the person's life, including everyday choices, but does not do their work for them (code, essays, homework, long documents). It turns the conversation back to the person instead.
*   **Rate limiting** on AI and auth endpoints.
*   **Acceptable Use Policy:** Prohibits bots, scrapers, and circumvention of platform features.

## 9. Admin & Reporting
*   **Daily Admin Report:** The `dailyReport` Cloud Function emails platform and funnel metrics to the admin at 8:00 AM UTC (Gmail via nodemailer).
*   **New post alerts:** `processChat` emails the admin when a post is created.

## 10. Technical Architecture
*   **Website:** Next.js (App Router), React, TypeScript, Tailwind CSS v4, next-intl (en, es, pt, fr, de). Hosted on Vercel.
*   **Background work:** Firebase Cloud Functions (Firestore triggers, schedules, task queues, callables).
*   **Data:** Firestore and Firebase Storage.
*   **Auth:** Twilio Verify (OTP) → Firebase custom tokens.
*   **AI:** Anthropic Claude for conversation and writing, Google Gemini for images, ElevenLabs for voices. Model ids are in `functions/src/lib/ai/models.ts`.

For the code layout, conventions and commands, see [CLAUDE.md](CLAUDE.md).
