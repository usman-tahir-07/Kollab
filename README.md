<h1 align="center">Kollab</h1>

<p align="center">
  <strong>A Campus Skill-Networking and Collaboration Platform</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo-1B1F23?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Stripe-626CD9?style=for-the-badge&logo=Stripe&logoColor=white" alt="Stripe" />
  <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

---

## 📖 About Kollab

**Kollab** is a mobile application built for university students to connect, network, and collaborate on projects. Built as a final year project, it provides a centralized platform for students to showcase their skills, post project requirements, and find teammates. 

With verified university emails, real-time messaging, map-based nearby collaborator discovery, and paid post boosting, Kollab ensures a trusted and dynamic environment for academic and extracurricular collaborations.

---

## 🚀 Key Features

* **🔐 Role-Based Access Control (RBAC)**: Secure separation between `STUDENT` and `ADMIN` roles.
* **🎓 Verified Networking**: Automatic email domain validation ensures only verified university students can join the platform.
* **👥 Skill Profiles**: Build robust profiles, showcase skills, upload resumes/portfolios, and receive ratings/endorsements from peers.
* **💬 Real-Time Chat**: Live messaging system built on Supabase Realtime for instant communication.
* **📍 Nearby Collaborators**: Discover opted-in students around your campus using GPS and interactive maps.
* **🌤️ Live Weather API**: Integrated OpenWeather API displaying current campus weather and adapting based on live location.
* **💳 Post Boosting (Stripe)**: Students can purchase "Basic" or "Pro" boosts to pin their collaboration posts to the top of the feed using a secure Stripe Edge Function integration.
* **🌗 Modern UI/UX**: Fluid gestures, glassmorphism design, skeleton loading states, and a fully integrated Dark/Light mode powered by NativeWind and Reanimated.

---

## 🛠 Tech Stack

### Frontend (Mobile App)
* **Framework**: React Native + Expo
* **Language**: TypeScript
* **Routing**: Expo Router (File-based navigation)
* **Styling**: NativeWind (TailwindCSS)
* **Animations**: React Native Reanimated & Gesture Handler
* **Lists**: `@shopify/flash-list` and `@legendapp/list` for high-performance variable-height rendering

### Backend as a Service (Supabase)
* **Database**: PostgreSQL with Row-Level Security (RLS)
* **Authentication**: Supabase Auth (Email/Password, Magic Link, Google OAuth)
* **Storage**: Supabase Storage (Buckets for Avatars and Resumes)
* **Realtime**: Supabase Realtime subscriptions
* **Serverless**: Deno Edge Functions (Stripe Payment Intents & Webhooks)

---

## 💻 Installation & Local Setup

### 1. Prerequisites
* Node.js (v18 or newer)
* Expo CLI (`npm install -g expo-cli`)
* EAS CLI (`npm install -g eas-cli`)
* A Supabase account and project
* A Stripe developer account

### 2. Clone the Repository
```bash
git clone https://github.com/your-username/kollab.git
cd kollab
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Environment Variables
Create a `.env` file in the root directory based on the `.env.example` file:
```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
EXPO_PUBLIC_WEATHER_API_KEY=your_openweather_api_key
```

### 5. Start the Development Server
```bash
npx expo start -c
```
You can now scan the QR code using the **Expo Go** app on your physical device, or press `a` or `i` to open it in an Android/iOS emulator.

---

## ☁️ Supabase Edge Functions (For Stripe)

This project uses Supabase Edge Functions to securely communicate with Stripe without exposing secret keys to the client app.

1. **Deploy the functions**:
   ```bash
   supabase functions deploy create-payment-intent
   supabase functions deploy stripe-webhook
   ```
2. **Set the environment secrets** in your Supabase dashboard (or via CLI):
   ```bash
   supabase secrets set STRIPE_SECRET_KEY=sk_test_...
   supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
   ```

---

## 📦 Building the APK (Production)

This project uses Expo Application Services (EAS) for cloud builds. 

1. Login to your Expo account:
   ```bash
   eas login
   ```
2. Start an Android APK build:
   ```bash
   eas build -p android --profile preview
   ```
Once the build is complete, you can download the generated `.apk` file directly from your Expo dashboard.

---

## 📄 License
This project is for educational purposes. Feel free to fork and adapt for your own campus!
