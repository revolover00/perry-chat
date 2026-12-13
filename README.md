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

- 💬 **Real-time Messaging** - Instant message delivery with Supabase real-time subscriptions
- 😊 **Emoji Picker** - Easy emoji selection for expressive communication
- 🎨 **Beautiful UI** - Clean, modern interface built with Radix UI components
- 📱 **Responsive Design** - Works flawlessly on mobile and desktop
- ⚡ **Lightning-fast Performance** - Optimized for speed and reliability
- 🌙 **Dark/Light Theme** - Comfortable viewing in any lighting condition
- 🔐 **Secure** - Built-in authentication and data protection

---

## 🛠️ Tech Stack

<div align="center">

![React](https://img.shields.io/badge/React-19-CC00FF?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-7B2FBE?style=for-the-badge&logo=typescript&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack%20Start-Modern-CC00FF?style=for-the-badge&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-2-7B2FBE?style=for-the-badge&logo=supabase&logoColor=white)
![Radix UI](https://img.shields.io/badge/Radix%20UI-Components-CC00FF?style=for-the-badge&logo=radix-ui&logoColor=white)

</div>

**Frontend:**

- React 19 with TypeScript
- TanStack Start framework
- Radix UI for accessible components
- TailwindCSS for styling

**Backend & Real-time:**

- Supabase PostgreSQL database
- Real-time subscriptions for instant messaging
- Row Level Security (RLS) for data protection

**Utilities:**

- Emoji picker library for rich expressions
- Responsive design system
- Performance-optimized rendering

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or higher
- npm or yarn package manager

### Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/revolover00/perry-chat.git
   cd perry-chat
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env.local` file in the root directory:

   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. **Start the development server:**

   ```bash
   npm run dev
   ```

5. **Open in browser:**
   Navigate to `http://localhost:5173`

---

## 🗄️ Database Setup

### Tables Structure

```sql
-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Messages table
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### Row Level Security

```sql
-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Allow users to read all messages
CREATE POLICY "Allow read messages"
ON messages FOR SELECT
TO authenticated
USING (true);

-- Allow users to insert their own messages
CREATE POLICY "Allow insert own messages"
ON messages FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());
```

---

## 📂 Project Structure

```
src/
├── components/
│   ├── ChatWindow.tsx      — Main chat interface
│   ├── MessageList.tsx     — Message display
│   ├── InputBar.tsx        — Message input with emoji picker
│   ├── UserList.tsx        — Online users
│   └── Navbar.tsx          — Application header
├── hooks/
│   ├── useMessages.ts      — Message management
│   ├── useUsers.ts         — User state management
│   └── useRealtimeChat.ts  — Real-time subscriptions
├── types/
│   └── chat.ts             — TypeScript interfaces
├── integrations/
│   └── supabase/
│       └── client.ts       — Supabase initialization
└── App.tsx                 — Root component
```

---

## 💻 Development

### Build for production:

```bash
npm run build
```

### Run tests:

```bash
npm run test
```

### Lint code:

```bash
npm run lint
```

---

## 🔐 Security Features

- ✅ **Row Level Security** - Data access control at database level
- ✅ **Real-time Encryption** - Messages transmitted securely
- ✅ **User Authentication** - Supabase auth integration
- ✅ **Input Validation** - Sanitized message content

---

## 🎯 Future Enhancements

- [ ] File/Image sharing support
- [ ] Video call integration
- [ ] Message reactions and threads
- [ ] User presence indicators
- [ ] Message search functionality
- [ ] Custom themes and UI customization

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

## 🔗 Connect

<div align="center">

[![LinkedIn](https://img.shields.io/badge/LinkedIn-revolover00-7B2FBE?style=for-the-badge&logo=linkedin&logoColor=white)](https://linkedin.com/in/revo-code-6181283b5)
[![GitHub](https://img.shields.io/badge/GitHub-@revolover00-CC00FF?style=for-the-badge&logo=github&logoColor=white)](https://github.com/revolover00)
[![YouTube](https://img.shields.io/badge/YouTube-@Revo--code-7B2FBE?style=for-the-badge&logo=youtube&logoColor=white)](https://youtube.com/@Revo-code)

</div>

---

<img src="https://capsule-render.vercel.app/api?type=waving&color=7B2FBE&height=120&section=footer" width="100%"/>
