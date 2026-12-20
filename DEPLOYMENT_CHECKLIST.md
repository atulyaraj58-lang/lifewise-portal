# Zero-Mistake Publishing, Bank Payout & Google Search Checklist

Follow these steps in order so everything works smoothly for **$0 upfront**.

---

## 1. Publish This Entire Folder Online for Free

Because LIFEWISE Portal runs a lightweight Python + SQLite server (`server.py` with zero external dependencies), deploy this **`lifewise-portal`** folder to a host that supports Python web services:
- **Option A (Render / Koyeb / Railway free tier):**
  1. Push `lifewise-portal/` to a GitHub repository.
  2. Create a new **Web Service** linked to that repo.
  3. Set Start Command: `HOST=0.0.0.0 python3 server.py` (already in `Procfile`).
  4. Set Environment Variables:
     - `LIFEWISE_SECRET_KEY` = a long random string (32+ chars)
     - `ADMIN_EMAIL` & `ADMIN_PASSWORD` = your private admin login
     - `SITE_BASE_URL` = your live HTTPS link (e.g., `https://lifewise-portal.onrender.com`)
- **Option B (PythonAnywhere free beginner tier):** Upload `lifewise-portal/` or link WSGI/server.

> **Important Note on Free Hosting Sleep / Disk:** Free tiers on Render sleep after inactivity (first visit wakes in ~30 seconds) and ephemeral disks reset on redeploy unless you attach a persistent volume or switch DB to Supabase/Postgres later.

---

## 2. Receive Subscription Money in Your Bank Account

Never put live bank credentials before testing!

1. **Test Mode First (Already Active by Default):**
   - With `RAZORPAY_*` and `STRIPE_*` blank, the portal runs in **Sandbox Test Mode (₹0 charged)** so you can test subscribing, webhook verification, and Pro access in `/app/` and `/game/`.
2. **Go Live with Razorpay (Best for India / UPI / Cards / NetBanking):**
   - Create a free Razorpay account (`dashboard.razorpay.com`).
   - Complete **KYC & Bank Account linking** (that is how Razorpay deposits payouts to your bank).
   - Copy **Key ID**, **Key Secret**, and create a **Webhook** pointing to:
     `https://YOUR-LIVE-DOMAIN/api/billing/webhook/razorpay`
     (select events: `payment_link.paid`, `subscription.charged`).
   - Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` to your host's Environment Variables (never commit keys to GitHub!).
3. **Or Go Live with Stripe:**
   - Add `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` pointing to `https://YOUR-LIVE-DOMAIN/api/billing/webhook/stripe`.

---

## 3. Make Friends & Employees Find It on Google Search

1. Set `SITE_BASE_URL` (or edit it in **Portal → Owner Dashboard**) to your live `https://...` URL so `/sitemap.xml` and `/robots.txt` use your real domain.
2. Open **Google Search Console** (`search.google.com/search-console`, free).
3. Add your live URL property and verify ownership (HTML tag or file).
4. Submit `https://YOUR-LIVE-DOMAIN/sitemap.xml` under **Sitemaps**, then click **Request Indexing** on your home URL.
5. Share the direct link immediately with friends and employees while Google finishes indexing (typically a few days to two weeks).
