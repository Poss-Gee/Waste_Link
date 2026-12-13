# WasteLink Ghana — Firebase Production Setup Guide

Your WasteLink Ghana app is pre-wired for **Firebase Authentication**, **Cloud Firestore** (real-time multi-device sync + offline persistence), and **Cloudinary** (waste & completion proof photos).

When `.env.local` is not configured, the app automatically runs in **Local Demo Mode** (`localStorage` + `BroadcastChannel`). As soon as you add your Firebase and Cloudinary keys, it automatically switches to live cloud services.

## Step 1: Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and click **Add project** (`wastelink-ghana`).
2. Inside the project, click **Web (`</>`)** to register a web app and copy the `firebaseConfig` values.

## Step 2: Enable Firebase Auth & Firestore
1. **Authentication → Sign-in method:** Enable **Email/Password** (and optionally **Phone** for `+233` OTP later).
2. **Firestore Database → Create database:** Start in **Production mode**, choose a nearby region (e.g. `europe-west1` or `eur3`), and publish the rules from `firestore.rules`.

## Step 3: Set Up Cloudinary Image Storage
1. Log in to [Cloudinary Console](https://console.cloudinary.com/) and copy your **Cloud Name**.
2. Go to **Settings → Upload → Upload presets → Add upload preset**.
3. Set **Signing Mode** to **Unsigned**, optionally set folder to `wastelink-ghana`, and save the preset name.

## Step 4: Add `.env.local`
Copy `.env.example` to `.env.local` in the project root and paste your keys:

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=...
NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=...
```

## Step 5: Seed Initial Demo Data (Optional)
1. Restart `npm run dev` so Next.js loads `.env.local`.
2. Open **Demo Controls** (bottom-left) and click **Seed Firestore** to populate the initial Ghanaian households, collectors, requests, complaints, and logs into your Firestore database.

