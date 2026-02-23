---
description: How to set up Firebase for the EEJ PWA
---

# Setting up Firebase

Follow these steps to create your database and get the necessary keys.

1.  **Go to Firebase Console**
    *   Open [console.firebase.google.com](https://console.firebase.google.com/).
    *   Log in with your Google account.

2.  **Create a Project**
    *   Click **"Add project"**.
    *   Name it `EEJ-System` (or similar).
    *   Acknowledge terms and click **Continue**.
    *   Disable Google Analytics (not strictly needed for now) and click **Create project**.

3.  **Register the Web App**
    *   Once the project is ready, click the **Web icon (`</>`)** on the dashboard.
    *   App nickname: `EEJ-PWA`.
    *   Check "Also set up Firebase Hosting" (Optional, but good for later).
    *   Click **Register app**.

4.  **Copy Configuration**
    *   You will see a code block with `firebaseConfig`.
    *   **COPY the entire `firebaseConfig` object**. It looks like this:
        ```javascript
        const firebaseConfig = {
          apiKey: "AIzaSy...",
          authDomain: "...",
          projectId: "...",
          storageBucket: "...",
          messagingSenderId: "...",
          appId: "..."
        };
        ```
    *   **PASTE this configuration back to me in the chat.**

5.  **Enable Authentication**
    *   Go to **Build > Authentication** in the sidebar.
    *   Click **Get Started**.
    *   Select **Email/Password**.
    *   Enable **Email/Password** and click **Save**.

6.  **Enable Firestore Database**
    *   Go to **Build > Firestore Database** in the sidebar.
    *   Click **Create database**.
    *   Choose a location (e.g., `asia-southeast1` if you are in PH).
    *   Start in **Test mode** (for easier development now) or Production mode.
    *   Click **Create**.
