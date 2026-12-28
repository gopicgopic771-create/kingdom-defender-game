# Kingdom Defender

A mobile-first 3D fantasy tower defense game built with **Three.js**, **React**, **Vite**, **Tailwind CSS**, and **Firebase (Anonymous Authentication + Realtime Database)**. Designed with landscape mobile ergonomics and Capacitor configuration so it can be packaged directly as an Android APK.

## Features

- **3D Medieval Kingdom**: Procedural sunlit castle with corner turrets, drawbridge, waving banners, flickering braziers, east moat stream, winding cobblestone road, instanced pine forests, snow-capped mountains, and west dark spawn portal.
- **Four Upgradeable Towers (Levels 1–3)**:
  - **Archer**: Swift single-target crossbow tower.
  - **Cannon**: Heavy splash-damage mortar with shockwave blasts.
  - **Magic**: High-damage piercing arcane spire.
  - **Ice Spire**: Frost shard tower that slows enemies along the path.
- **10 Escalating Siege Waves**: Goblins, Orc Brutes, Dark Knights, Ash Wyrmlings, plus **Siege Golem (Wave 5 & 9)** and **Shadow Dragon Lord (Wave 10)** boss encounters.
- **Touch-Friendly Controls**: Drag to pan, pinch/scroll to zoom, tap stone pads to build or tap placed towers to upgrade/sell with live range preview rings.
- **Procedural Audio**: Web Audio API synthesized combat, wave horn, coin, build, upgrade, and victory/defeat sounds (no external audio assets required).
- **Honest Firebase Multiplayer**: Real 2-player private rooms using 6-character room codes, Firebase Anonymous Sign-In, ready status, host-authoritative wave/enemy/castle sync, and shared co-op defense.
- **Local Demo Mode**: When Firebase is not configured, you can immediately play **Solo** or **Local 2P Demo** (switch between P1 & P2 purses on one device to preview co-op tower ownership) without faking online multiplayer.

---

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

---

## Firebase Online Multiplayer Setup

Online multiplayer is **disabled** until you connect your own Firebase project (the app will clearly inform you inside the Co-op Lobby rather than faking online connections).

### 1. Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. Add a **Web App** to your project and copy its config object.

### 2. Enable Anonymous Authentication
1. Open **Build → Authentication → Sign-in method**.
2. Enable **Anonymous** sign-in and save.

### 3. Create a Realtime Database
1. Open **Build → Realtime Database** and click **Create Database**.
2. Choose a region near your players and start in **locked mode**.

### 4. Deploy Secure Database Rules
1. Open **Realtime Database → Rules**.
2. Paste the contents of [`database.rules.json`](./database.rules.json) and click **Publish**.

Key security guarantees in `database.rules.json`:
- Requires authenticated users (`auth != null`) for all reads and writes.
- Restricts room reads to room members (or lobbies with open space for joining).
- Allows **only the room host** to mutate authoritative `gameState` (wave, castle HP, score, enemies) and room status.
- Validates room code format (`^[A-Z0-9]{6}$`), max 2 players, valid tower types, level bounds (`1..3`), and bounded numeric values.

### 5. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:

```env
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
VITE_FIREBASE_DATABASE_URL="https://your-project-default-rtdb.firebaseio.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project.appspot.com"
VITE_FIREBASE_MESSAGING_SENDER_ID="1234567890"
VITE_FIREBASE_APP_ID="1:1234567890:web:abcdef"
```

Restart the dev server (or rebuild) after updating `.env`. The Main Menu will update to show **Online Multiplayer Ready**.

---

## Packaging as an Android APK with Capacitor

The project already includes [`capacitor.config.json`](./capacitor.config.json) configured for `dist/` output and landscape orientation.

```bash
# 1. Install Capacitor packages
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli

# 2. Build the production web bundle
npm run build

# 3. Add the Android project (run once)
npx cap add android

# 4. Sync web assets into Android
npx cap sync android

# 5. Open in Android Studio to build the APK / AAB
npx cap open android
```

To lock Android screen orientation to landscape in `android/app/src/main/AndroidManifest.xml`, add `android:screenOrientation="sensorLandscape"` to your `<activity>`.

---

## Project Structure

```
├── capacitor.config.json      # Android APK packaging config
├── database.rules.json        # Hardened Firebase RTDB security rules
├── .env.example               # Firebase env var template
├── src/
│   ├── App.tsx                # Root app shell & multiplayer orchestration
│   ├── index.css              # Tailwind v4 theme & mobile safe-area helpers
│   ├── game/
│   │   ├── audio.ts           # Procedural Web Audio API sound effects
│   │   ├── constants.ts       # Tower/enemy stats, waves, path & build pads
│   │   ├── engine.ts          # Three.js renderer, simulation loop & touch input
│   │   ├── models.ts          # Composite 3D castle, towers, portal & monsters
│   │   └── textures.ts        # Procedural canvas PBR textures
│   ├── multiplayer/
│   │   ├── firebaseConfig.ts  # Lazy Firebase SDK init & config detection
│   │   ├── multiplayerService.ts # Anonymous auth, rooms, sync & presence
│   │   └── types.ts           # Shared multiplayer data contracts
│   └── components/
│       ├── GameHud.tsx        # Landscape mobile HUD & collapsible tower dock
│       ├── GameOverlays.tsx   # Pause & Victory/Defeat overlays
│       ├── MainMenu.tsx       # Floating menu over live 3D castle scene
│       └── MultiplayerLobby.tsx # Create/join room & honest setup instructions
```

## License & Assets

All 3D models, textures, and sound effects are procedurally generated in code—zero paid APIs and zero copyrighted external game assets.
