<div align="center">

![Header](https://capsule-render.vercel.app/api?type=waving&color=7B2FBE&height=200&section=header&text=Perry%20Chat&fontSize=50&fontColor=ECE6F4&animation=fadeIn&fontAlignY=35&desc=Real-time%20Chat%20Application)

[![GitHub](https://img.shields.io/badge/GitHub-revolover00-7B2FBE?style=for-the-badge&logo=github&logoColor=white)](https://github.com/revolover00/perry-chat)
[![License](https://img.shields.io/badge/License-MIT-CC00FF?style=for-the-badge)](LICENSE)

</div>

---

## 👤 About

**Perry Chat** is a modern, real-time chat application built with cutting-edge web technologies. Experience seamless messaging with beautiful UI components and instant synchronization powered by Supabase.

---

## ✨ Features

### 💬 Messaging

- **Real-time Messaging** — instant delivery via Supabase Realtime (DMs + groups)
- **Reply, Edit, Reactions** — thread context, edit window, emoji + **custom image emoji** reactions
- **Forward** any message to another conversation · **Pin** messages · **Save** messages to a personal list
- **Voice messages** and rich media (images, video, audio, files, GIFs, stickers)
- **Read receipts** with delivery/seen tooltips · typing indicators
- **Typing translate** — translate a chat draft to your partner's language
- **Polls** with live results · **Scheduled messages** (send later) · **Disappearing messages** (1h/24h/7d)
- **View-once media** — the receiver can reveal it exactly once
- **Memories** — "on this day" revisits of your past messages

### 👥 Social

- **Friend requests** with an optional note · close-friends list · blocking
- **Stories** with audience controls (close-friends / exclude) and view tracking
- **Groups** — roles, member management, per-group permissions, and **invite links** (`?join=CODE`)
- **Notifications center** — realtime bell for requests, accepts, and group invites
- **Leaderboard** — top friends by messages sent
- **User profiles** — banner, avatar, status emoji + text, presence, Spotify "now playing"
- **Report users** with reasons (rate-limited, moderation log)

### 🎨 Personalization

- **12 color themes** + dark/light mode · chat wallpapers per conversation
- **Shop** — earn coins, buy & equip **avatar frames**, demo **Nitro** (badge + coin grant)
- **Custom emoji** — upload your own (up to 12) and use them as reactions
- **Profile status** — set an emoji + short text shown on your profile

### 📞 Calls & More

- **Voice/video calls** powered by LiveKit with a full-screen call UI and **call history**
- **People & message search** · onboarding flow · Lite settings page
- **MCP endpoints** (`/mcp`) so AI agents can interact with your chats (OAuth-protected)

---

## 🛠️ Tech Stack

<div align="center">

![React](https://img.shields.io/badge/React-19-CC00FF?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-7B2FBE?style=for-the-badge&logo=typescript&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack%20Start-Modern-CC00FF?style=for-the-badge&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-2-7B2FBE?style=for-the-badge&logo=supabase&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)
![LiveKit](https://img.shields.io/badge/LiveKit-Calls-FF6B6B?style=for-the-badge&logo=livekit&logoColor=white)

</div>

**Frontend:** React 19 · TypeScript · TanStack Start (SSR + server functions) · TailwindCSS v4 · shadcn/ui + Radix · Framer Motion · Sonner

**Backend:** Supabase (PostgreSQL + Auth + Realtime + Storage) with Row Level Security on every table · LiveKit for calls · Vercel for hosting

**Tooling:** Bun · ESLint + Prettier · GitHub Actions-ready scripts

---

## 🚀 Getting Started

### Prerequisites

- [Bun](https://bun.sh) (or Node.js 18+)
- A [Supabase](https://supabase.com) project

### Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/revolover00/perry-chat.git
   cd perry-chat
   ```

2. **Install dependencies:**

   ```bash
   bun install
   ```

3. **Configure environment variables** — create a `.env` file in the root:

   ```env
   # Supabase (client + SSR)
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_PUBLISHABLE_KEY=your_publishable_key
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key   # server functions only — never expose to the client

   # LiveKit (voice/video calls)
   VITE_LIVEKIT_URL=wss://your-project.livekit.cloud
   LIVEKIT_API_KEY=your_api_key
   LIVEKIT_API_SECRET=your_api_secret
   ```

   > Never commit `.env` — it is git-ignored. In production, set these as environment variables in your hosting dashboard (e.g. Vercel → Project → Settings → Environment Variables).

4. **Set up the database** — apply every migration in [`supabase/migrations/`](supabase/migrations) to your project (Supabase Dashboard → SQL Editor, or `supabase db push`).

5. **Start the development server:**

   ```bash
   bun run dev
   ```

6. **Open in browser** — `http://localhost:8080`

---

## 🗄️ Database Setup

### Migrations

All schema changes live as versioned SQL in `supabase/migrations/`. Each file is idempotent where practical and includes its matching row-level security policies.

### Row Level Security

Every table is protected:

- **Per-user data** (messages, notifications, saved items, reports…) is only visible to its owner/participants via `current_profile_id()` policies
- **Group data** is gated by membership/admin checks
- **Rate-limit triggers** guard message sends, notifications, reports, and saved items
- **SECURITY DEFINER** helper functions always set `search_path` and are revoked from `anon`

---

## 📂 Project Structure

```
src/
├── components/
│   ├── perry/          # App UI (chat, settings, stories, calls, shop, …)
│   └── ui/             # shadcn/ui primitives
├── integrations/
│   └── supabase/       # Client, admin client, auth middleware, generated types
├── lib/                # Server functions, friends, security, i18n context
└── routes/             # TanStack Start routes (/, /chat, /profile, /calls, /mcp, …)
supabase/
└── migrations/         # Versioned SQL schema + RLS policies
```

---

## 💻 Development

```bash
bun run dev        # dev server on :8080
bunx tsc -b --noEmit   # type-check (must be clean)
bunx eslint src        # lint (0 errors)
bunx prettier --write . # format
```

**Deployment:** push to `main` → Vercel builds and deploys automatically (nitro `vercel` preset, SSR + server functions).

---

## 🔐 Security

- RLS policies on **every** table; no public write paths
- Server-side validation for invite codes, purchase atomicity, and dispatch loops
- Rate limiting at the database layer (messages, notifications, reports, saves)
- Input sanitization helpers (`src/lib/security.ts`) against control/bidi spoofing characters
- Secrets live only in environment variables — never in the repository

---

## 🤝 Contributing

Contributions are welcome! Open an issue first to discuss what you would like to change, then send a PR against `main`.

---

## 📄 License

MIT — see [LICENSE](LICENSE).

---

## 🔗 Connect

- **Repository:** https://github.com/revolover00/perry-chat
- **Issues:** https://github.com/revolover00/perry-chat/issues
