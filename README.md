# PulseChat

A real-time web chat application supporting **1-on-1 direct messages** and **group rooms**, built with **React.js (Vite + Tailwind CSS)**, **Node.js (Express + Socket.io)**, and **Firebase (Auth + Cloud Firestore)**.

## Prerequisites
- Node.js 20+
- A Firebase project with:
  1. **Authentication** -> **Email/Password** provider enabled
  2. **Cloud Firestore** database created

## Setup

### 1. Server (`server/`)
```bash
cd server
cp .env.example .env
```
Add your Firebase Admin Service Account JSON as `server/serviceAccountKey.json` (or fill in `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in `server/.env`).

Start the backend:
```bash
npm run dev
```

### 2. Client (`client/`)
```bash
cd client
cp .env.example .env
```
Fill in your Firebase Web App credentials (`VITE_FIREBASE_*`) in `client/.env`.

Start the frontend:
```bash
npm run dev
```

Open `http://localhost:5173` in two browser windows (or an incognito window) to test real-time 1-on-1 DMs and group chats.
