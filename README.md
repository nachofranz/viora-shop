# VIORA Shop — Firebase + Cloudinary

A single-seller online shop. Customers browse, add to cart, check out with **COD or GCash (QR)**, track order status, get notifications and chat with the seller. The seller manages products, orders, chats, announcements and shop settings in **Seller Center**.

- **Firebase Authentication** — Google or email/password sign-in
- **Cloud Firestore** — products, carts, orders, chats, announcements (live updates, no refresh needed)
- **Cloudinary** — product photos, your GCash QR, customers' payment screenshots
- **Firebase Hosting** — serves the site (free `your-project.web.app` address)

Everything here works on Firebase's free **Spark** plan (no card needed).

```
viora-firebase/
├─ public/
│  ├─ index.html     page + styles
│  ├─ app.js         all app logic
│  └─ config.js      ← you paste your keys here
├─ firestore.rules   security rules (who can read/write what)
├─ firebase.json     hosting + rules config
└─ .firebaserc       ← you put your project ID here
```

---

## 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> → **Add project** (Google Analytics is optional).
2. **Build → Firestore Database → Create database** → *Start in production mode* → location **asia-southeast1 (Singapore)**, which is the closest to the Philippines. The location can't be changed later.
3. **Build → Authentication → Get started** → enable **Google** and **Email/Password**.
4. **Project settings (gear) → Your apps → Web (`</>`)** → register an app (you don't need to tick Hosting here) → copy the `firebaseConfig` object.
5. Paste those values into `public/config.js`.
6. Put your project ID (e.g. `viora-shop-1a2b3`) in `.firebaserc` in place of `your-project`.

## 2. Set up Cloudinary

1. Sign up free at <https://cloudinary.com>. Your **Cloud name** is on the dashboard.
2. **Settings → Upload → Upload presets → Add upload preset**
   - **Signing mode: Unsigned**
   - Asset folder: `viora` (optional)
   - Under the preset's upload controls (if shown): allowed formats `jpg, png, webp`; a max file size of about 5 MB
3. Put the cloud name and preset name in `public/config.js`.

> Unsigned presets let the browser upload directly without a server. Anyone who reads your page source can see the preset name, so restricting formats and size is your protection against abuse.

## 3. Deploy

You need Node.js installed.

```bash
npm install -g firebase-tools
firebase login
cd viora-firebase
firebase deploy          # uploads the site AND the security rules
```

It prints your link, e.g. `https://viora-shop-1a2b3.web.app`. Run `firebase deploy` again any time you change files.

**Test locally first (optional):** `firebase serve --only hosting` → open <http://localhost:5000>. Sign-in works on localhost by default. Note that this still uses your real Firestore data.

## 4. Make yourself the seller

1. Open your site, go to **Me → Sign in**, and create your account.
2. Firebase console → **Authentication → Users** → copy your **User UID**.
3. **Firestore → Start collection** → Collection ID `admins` → Document ID = *your UID* → add a field `role` (string) `owner` → Save.
4. Reload the site. **Me → Seller Center** now appears.

Only UIDs listed in `admins` can manage the shop. The rules block anyone from adding themselves.

## 5. Set up the shop (in Seller Center)

1. **Gear icon → Shop settings**
   - Shop name, shipping fee, free-shipping minimum
   - **GCash QR:** in the GCash app go to **QR → Receive money / Generate QR**, screenshot or save it, then tap **Upload GCash QR**. Optionally add your GCash number and a masked name.
   - Chat quick replies (up to 4 FAQ answers sent automatically)
   - Tap **Save settings**
2. **Products → Add** — photos, name, description, category, price, original price (shows a discount badge), stock, variations.
3. **Posts** — announcements. Every signed-in customer gets a notification.

## How GCash payment works

1. At checkout the customer picks **GCash** and sees your QR and the exact amount.
2. They scan it with GCash (**Pay QR**). If they're shopping on the same phone, they tap **Save QR image**, then in GCash use **Pay QR → Upload QR**.
3. They type the 13-digit **reference number** (required) and can attach a payment screenshot (optional).
4. In **Seller Center → Orders**, check the reference number against your GCash transaction history, then tap **Verify payment & confirm**. The order is then marked as paid.

## Order flow

`Placed → Confirmed → Preparing → Out for delivery → Delivered`

- The seller moves an order forward one step at a time, and the customer gets a notification at each step.
- The customer can cancel while it's **Placed**, and tap **Order received** when it's out for delivery.
- Cancelling puts the stock back.

---

## Limits to know

- **Free quota:** Firestore's free tier gives 50,000 reads and 20,000 writes per day, which is plenty for a small shop. Each visitor reads every product once per visit. If you grow to hundreds of products, add pagination.
- **Trust:** prices and stock are checked when the order is placed, and the rules stop customers from changing prices, other people's orders or order status. However, a technically skilled user could still send a fake total, so always compare the order total with what you received. Full server-side checks need Cloud Functions, which require the Blaze plan.
- **Deleting products** doesn't delete their photos from Cloudinary. Clean up in Cloudinary's Media Library if you need the space.
- **Notifications** appear inside the site (the Updates tab and badges). Phone push notifications would need Firebase Cloud Messaging; that can be added later.

## Firestore collections (for reference)

| Collection | What's in it |
|---|---|
| `settings/shop` | shop name, shipping, GCash QR/number, FAQs |
| `products/{id}` | title, desc, cat, price, orig, stock, sold, variants[], imgs[] |
| `users/{uid}` | name, phone, address, cart[], notifSeen |
| `orders/{id}` | uid, name, phone, address, items[], sub, ship, total, pay, ref, proof, paid, status, history[] |
| `chats/{uid}` + `/messages` | one thread per customer; unreadS / unreadC counters |
| `posts/{id}` | announcements |
| `notifs/{id}` | `uid` = customer UID, or `*` for everyone |
| `admins/{uid}` | seller accounts (created by hand) |
