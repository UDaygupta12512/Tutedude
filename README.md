# 🌌 Virtual Cosmos

A 2D virtual environment ("Cosmos") where users can move around and interact with each other in real time through proximity-based chat.

![Tech Stack](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![PixiJS](https://img.shields.io/badge/PixiJS-E72264?style=for-the-badge&logo=pixiv&logoColor=white)

## ✨ Features

### Core Features
- **🎮 User Movement** – Move freely in a 2D cosmos using WASD or Arrow keys
- **👥 Real-Time Multiplayer** – See other users moving in real time
- **📡 Proximity Detection** – Automatic detection when users come within range
- **💬 Proximity Chat** – Chat connects when close, disconnects when far
- **🗺️ Minimap** – Bird's eye view of the entire cosmos

### UI/UX
- 🌌 Cosmic dark theme with nebulae and stars
- ✨ Glassmorphism design with subtle animations
- 🎨 Unique avatar colors per user
- 📊 HUD with user info, online counter, and connection status
- ⌨️ Visual keyboard controls guide
- 💫 Smooth camera following and player interpolation

### Technical
- Server-authoritative proximity detection
- Throttled position updates (~30fps)
- Smooth client-side interpolation for other players
- Auto-reconnection handling
- MongoDB session persistence
- Typing indicators

## ✅ Assignment Compliance Checklist

### 1. User Movement
- PixiJS-rendered 2D world with player avatars.
- Keyboard movement supported: `W/A/S/D` and arrow keys.

### 2. Real-Time Multiplayer
- Multiple online users are rendered simultaneously.
- Positions are synchronized in real time through Socket.IO events.

### 3. Proximity Detection (Core Logic)
- Radius-based distance check runs on server.
- `distance < PROXIMITY_RADIUS` triggers connect.
- `distance >= PROXIMITY_RADIUS` triggers disconnect.

### 4. Chat System
- On proximity connect: both users auto-join the same room.
- Chat panel is enabled only when at least one active connection exists.
- On proximity disconnect: users leave room and chat is disabled/hidden.
- Server validates room usage so post-disconnect messages are blocked.

### 5. UI/UX Requirements
- Displays avatars, active connections, and chat panel only while connected.
- Includes functional proximity status feedback for connect/disconnect behavior.

### Backend Tracking Requirements
- Tracks: `userId` (`socketId`), `position` (`x`, `y`), and active connections.
- Socket.IO handles: movement updates, connect/disconnect events, chat messaging.

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19 + Vite |
| **Canvas Rendering** | PixiJS v7 |
| **Styling** | Tailwind CSS v4 |
| **Backend** | Node.js + Express |
| **Real-time** | Socket.IO |
| **Database** | MongoDB + Mongoose |

## 🚀 Getting Started

### Prerequisites
- Node.js v18+ 
- MongoDB running locally (or use MongoDB Atlas)
- npm

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd virtual-cosmos
   ```

2. **Install all dependencies**
   ```bash
   npm run install-all
   ```

3. **Configure environment variables**
   
   Edit `server/.env`:
   ```env
   PORT=3001
   MONGODB_URI=mongodb://localhost:27017/virtual-cosmos
   CLIENT_URL=http://localhost:5173
   PROXIMITY_RADIUS=150
   ```

4. **Start the application**
   ```bash
   npm run dev
   ```
   This starts both the backend (port 3001) and frontend (port 5173) concurrently.

5. **Open multiple browser tabs** to `http://localhost:5173` to test multiplayer!

### Running Individually

```bash
# Start backend only
npm run server

# Start frontend only  
npm run client
```

## 📂 Project Structure

```
virtual-cosmos/
├── client/                      # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Canvas.jsx       # PixiJS canvas wrapper
│   │   │   ├── ChatPanel.jsx    # Proximity chat UI
│   │   │   ├── HUD.jsx          # Heads-up display overlay
│   │   │   └── Login.jsx        # Username entry screen
│   │   ├── game/
│   │   │   ├── Game.js          # Core game engine (PixiJS)
│   │   │   ├── Player.js        # Player avatar graphics
│   │   │   └── World.js         # World background & minimap
│   │   ├── hooks/
│   │   │   └── useSocket.js     # Socket.IO React hook
│   │   ├── App.jsx              # Main app component
│   │   ├── main.jsx             # Entry point
│   │   └── index.css            # Global styles & design system
│   ├── index.html
│   └── vite.config.js
├── server/                      # Node.js backend
│   ├── models/
│   │   └── User.js              # MongoDB user schema
│   ├── socket/
│   │   ├── handlers.js          # Socket.IO event handlers
│   │   └── proximity.js         # Proximity detection algorithm
│   ├── index.js                 # Server entry point
│   └── .env                     # Environment config
├── package.json                 # Root scripts
└── README.md
```

## 🎯 How It Works

### User Flow
1. User opens the app and enters a username
2. Spawns at a random position in the cosmos
3. Uses WASD/Arrow keys to move around
4. Sees other users as colored avatars
5. **Moving close** → dashed proximity circle overlaps → chat panel appears
6. **Moving away** → chat panel disappears → connection terminated

### Proximity Detection Algorithm
```
distance = sqrt((x1-x2)² + (y1-y2)²)

if distance < PROXIMITY_RADIUS → CONNECT
if distance ≥ PROXIMITY_RADIUS → DISCONNECT
```

The server checks proximity after every position update and emits `proximityConnect` / `proximityDisconnect` events to the relevant clients.

### Architecture
```
┌──────────────┐     WebSocket      ┌──────────────┐
│   Client 1   │◄──────────────────►│              │
│  (React +    │                    │   Server     │
│   PixiJS)    │                    │  (Express +  │
└──────────────┘                    │  Socket.IO)  │──► MongoDB
                                    │              │
┌──────────────┐     WebSocket      │              │
│   Client 2   │◄──────────────────►│              │
│  (React +    │                    └──────────────┘
│   PixiJS)    │
└──────────────┘
```

## 🎮 Controls

| Key | Action |
|-----|--------|
| `W` / `↑` | Move Up |
| `A` / `←` | Move Left |
| `S` / `↓` | Move Down |
| `D` / `→` | Move Right |

## 📝 Design Decisions

1. **PixiJS for rendering** – WebGL-accelerated 2D rendering provides smooth performance even with many users and visual effects
2. **Server-side proximity detection** – Prevents cheating and ensures consistent behavior across clients
3. **Socket.IO rooms for chat** – Leverages Socket.IO's built-in room system for efficient message routing
4. **In-memory + MongoDB** – Fast in-memory Map for real-time operations, MongoDB for persistence
5. **Throttled position updates** – Sends position at ~30fps to balance smoothness vs. bandwidth
6. **Client-side interpolation** – Lerps other player positions for smooth visual movement

## 📄 License

MIT License
