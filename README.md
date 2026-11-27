# Taste of Food 🍲 | Dehradun

> **Ghar Jaisa Khana, Ab Dehradun Mein!**  
> Affordable, hygienic, and authentic home-style meal ordering, weekly/monthly tiffin subscriptions, and student birthday party catering across Dehradun, Uttarakhand.

[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.x-purple.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v4-38bdf8.svg)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%7C%20Firestore%20%7C%20Storage-orange.svg)](https://firebase.google.com/)

---

## 📌 Business Overview

- **Brand:** Taste of Food (Dehradun)
- **Founder / Owner:** Sonakshi Sharma
- **Contact:** +91 6396049872 | sonakshisharma1401@gmail.com
- **Central Kitchen:** Rajpur Road / Jakhan, Dehradun, Uttarakhand, India
- **Currency:** Indian Rupee (₹)
- **GitHub Repository:** `https://github.com/sonakshisharma1401-netizen/Taste-Of-Food.git`
- **Target Vercel Domain:** `https://taste-of-food.vercel.app` *(Configure and verify in Vercel Dashboard before going live)*
- **Primary Audience:** College students (UPES, Graphic Era, DIT, IMS Unison, Uttaranchal Univ), PG residents, and young working professionals.

---

## ✨ Features

### 1. Student Special Thali & Menu Ordering
- **Homestyle Thalis:** Daily changing lunch and dinner menus with real ghar-ka-swad (zero soda, fresh Himalayan ingredients, low oil).
- **Categories:** Thali, Meals, Snacks, Beverages, and Student Combos.
- **Dietary & Spice Filters:** Pure Veg and Non-Veg indicators, spice level ratings (Mild, Medium, Spicy), and nutritional breakdowns.
- **Cart & Dynamic Pricing:** Dynamic Dehradun campus delivery calculation (configured via Business Settings, default free above ₹199, else ₹20), optional GST support, and student discount promo codes (`STUDENT99`, `DEHRADUN50`, `SONAKSHI10`).

### 2. Tiffin Subscriptions
- **Flexible Plans:** 7-Day Weekly, 30-Day Monthly, and Custom-day subscriptions.
- **Meal Slots:** Lunch, Dinner, or Both Meals with doorstep hostel gate delivery.
- **Student Pause Feature:** Students can pause and resume active subscriptions directly from their dashboard.

### 3. Birthday Party & Event Catering
- **Tiered Packages:** Basic Birthday Treat (₹299/plate), Standard Campus Feast (₹449/plate), and Royal Celebration Banquet (₹649/plate).
- **Interactive Customizer:** Live guest count slider, customized starter/main/bread/dessert pickers, and automated budget calculation.
- **Enquiry Dispatch:** Stores catering requests directly in Cloud Firestore for the owner to review and confirm.

### 4. Customer Experience
- **Authentication:** Google Sign-In and Email/Password authentication via Firebase Auth (with password reset).
- **Order Tracking:** Real-time visual status timeline (`Pending` ➔ `Accepted` ➔ `Preparing` ➔ `Out for Delivery` ➔ `Delivered`).
- **Digital Tax Invoice:** Formatted official bill with itemization, delivery coordinates, GST/discount details, and print support.
- **One-Click Reorder:** Repeat favorite meals directly from past order history.

### 5. Owner Operations Dashboard (`/admin`)
Strictly protected via Firebase Authentication + Firestore `/admins` & verified owner email RBAC (`sonakshisharma1401@gmail.com`):
- **Owner Overview:** Real-time Firestore metrics for Total Revenue, Today's Sales, Total Orders, Pending Orders, Completed Orders, Cancelled Orders, Total Registered Customers, and Active Meal Subscriptions.
- **Order Management:** Filter and search orders; view customer name, phone, hostel, room/address; transition statuses (`Pending`, `Accepted`, `Preparing`, `Out for Delivery`, `Delivered`, `Cancelled`); inspect payment status and print receipts.
- **Food & Menu Management:** Add, edit, toggle sold-out/in-stock availability, manage Veg/Non-Veg categories, highlight Student Special Thalis, and upload/replace/delete dish photos via Firebase Storage.
- **Revenue & Analytics:** Live Daily, Weekly, and Monthly sales charts computed directly from Firestore records, Best-Selling Food Items leaderboard, customer growth, and subscription analytics.
- **Customer Management:** Browse registered customers from Firestore `/users`, inspect individual customer order histories, and assign/manage student offers and referral discounts.
- **Business Settings:** Update restaurant name, contact info, delivery charges, free delivery threshold, GST rate/toggle, promotional coupons, and Dehradun hostel delivery areas (persisted in Firestore `/settings/business`).

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, React Router DOM v7 |
| **Styling & Icons** | Tailwind CSS v4, Lucide React, Canvas Confetti |
| **Authentication** | Firebase Authentication (Google Auth + Email/Password) |
| **Database** | Cloud Firestore (Real-time NoSQL with `onSnapshot`) |
| **Media Storage** | Firebase Cloud Storage (Food photography & dish uploads) |
| **Build & Tooling** | Vite 8, Bun / npm, TypeScript Compiler (`tsc`) |

---

## 📁 Project Structure

```
Taste-Of-Food/
├── .env.example                 # Environment variables template
├── .gitignore                   # Git exclusions (dist, env, credentials)
├── vercel.json                  # Vercel SPA rewrite configuration
├── firestore.rules              # Cloud Firestore security rules
├── storage.rules                # Firebase Storage security rules
├── firebase-blueprint.json      # Firestore collections schema definitions
├── firebase-applet-config.json  # Web applet Firebase configuration
├── index.html                   # HTML entry point with canonical URL & meta tags
├── metadata.json                # Project identity and capability definitions
├── package.json                 # Dependencies and build scripts
├── tsconfig.json                # TypeScript compiler configuration
├── vite.config.ts               # Vite configuration with Tailwind CSS v4
└── src/
    ├── main.tsx                 # React entry point
    ├── App.tsx                  # Main app layout, routing, toast notifications
    ├── index.css                # Global stylesheet & Tailwind directives
    ├── components/              # Reusable UI components
    │   ├── Navbar.tsx           # Responsive navigation with cart badge & user menu
    │   ├── Footer.tsx           # Footer with business details & quick links
    │   ├── FoodCard.tsx         # Menu item card with details modal & quick add
    │   └── AuthModal.tsx        # Firebase Auth Login, Signup & Reset modal
    ├── context/
    │   └── AppContext.tsx       # Global application state & Firestore listeners
    ├── data/
    │   └── mockData.ts          # Baseline menu catalog, Dehradun areas & reviews
    ├── pages/                   # Application pages
    │   ├── Home.tsx             # Hero section, featured thalis, reviews, CTA
    │   ├── MenuPage.tsx         # Filterable food menu catalog
    │   ├── SubscriptionsPage.tsx# Tiffin subscription builder & FAQs
    │   ├── CateringPage.tsx     # Birthday & catering package customizer
    │   ├── CartPage.tsx         # Shopping cart review, GST & coupon discounts
    │   ├── CheckoutPage.tsx     # Delivery details & COD / Razorpay checkout
    │   ├── DashboardPage.tsx    # Customer orders, invoice modal, profile
    │   ├── AdminPage.tsx        # Complete Owner Operations Dashboard
    │   ├── AboutPage.tsx        # Story, kitchen hygiene, Dehradun hubs
    │   └── ContactPage.tsx      # Contact form, phone, WhatsApp, direct support
    ├── services/                # External integrations
    │   ├── firebase.ts          # Firebase SDK initialization & error handling
    │   ├── firebaseSync.ts      # Data seeding, health check, test cleanup
    │   └── storageService.ts    # Firebase Storage food image upload service
    └── types/
        └── index.ts             # TypeScript domain interfaces & types
```

---

## 🚀 Installation & Local Development

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm** (v9+) or **bun**

### 2. Clone Repository
```bash
git clone https://github.com/sonakshisharma1401-netizen/Taste-Of-Food.git
cd Taste-Of-Food
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables
Copy the environment template to `.env`:
```bash
cp .env.example .env
```
Fill in your Firebase project keys in `.env`:
```ini
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
VITE_FIREBASE_FIRESTORE_DATABASE_ID="default"

# Optional: Razorpay Public Key ID (for online payments)
VITE_RAZORPAY_KEY_ID="rzp_test_your_key_id"
```

> **Security Reminder:** Never commit `.env` or any files containing private keys or secret keys to GitHub. Only public client identifiers are allowed in `.env`.

### 5. Start Local Development Server
```bash
npm run dev
```
Open your browser at `http://localhost:3000`.

---

## 🔒 Firebase Security Rules Setup

This repository includes audited and hardened security rules:

### Firestore Rules (`firestore.rules`)
Enforces:
- Public read access for menu products, reviews, and store delivery/GST settings.
- Owner-only access for personal profile and orders; normal customers cannot elevate themselves to `admin`.
- Tamper-proof validation on subscription pricing fields.
- Verified email checks (`request.auth.token.email_verified == true`) and `/admins/{uid}` verification for owner operations.

Deploy using Firebase CLI:
```bash
firebase deploy --only firestore:rules
```

### Storage Rules (`storage.rules`)
Enforces:
- Public read access for menu photos.
- Admin-only write and delete permissions with 5MB file size limit and MIME-type verification.

Deploy using Firebase CLI:
```bash
firebase deploy --only storage
```

---

## 📦 Production Build & Testing

### TypeScript Check & Lint
```bash
npm run lint
```

### Production Build
```bash
npm run build
```
The optimized production bundle is compiled into the `dist/` directory.

### Preview Production Build Locally
```bash
npm run preview
```

---

## 🌐 Vercel Deployment & Domain Verification Guide (`taste-of-food.vercel.app`)

1. Push your code to GitHub (`https://github.com/sonakshisharma1401-netizen/Taste-Of-Food.git`).
2. Import the `Taste-Of-Food` repository in [Vercel](https://vercel.com) (or open your existing Vercel project).
3. Verify build settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Configure **Settings > Environment Variables** in Vercel:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_FIRESTORE_DATABASE_ID`
   - `VITE_RAZORPAY_KEY_ID` (optional)
   - `APP_URL=https://taste-of-food.vercel.app`
5. **Add & Verify `taste-of-food.vercel.app` Domain in Vercel:**
   - Open your project in Vercel Dashboard &rarr; **Settings** &rarr; **Domains**.
   - Click **Add**, enter `taste-of-food.vercel.app`, and confirm assignment (if `tate-of-food.vercel.app` was previously assigned due to a typo, you can remove or redirect it).
   - Wait until Vercel displays a green **Valid Configuration** badge confirming SSL and domain activation.
6. **Add Domain to Firebase Authorized Domains (Required for Google Sign-In):**
   - Go to **Firebase Console** &rarr; **Authentication** &rarr; **Settings** &rarr; **Authorized domains**.
   - Click **Add domain** and add `taste-of-food.vercel.app`.

---

## 📄 License & Attribution

Designed and developed for **Taste of Food**, Dehradun, Uttarakhand, India.  
Copyright © 2026 Taste of Food. All rights reserved.
