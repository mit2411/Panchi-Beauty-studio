# Panchi Beauty Studio

**Bridal & Beauty Studio in Godhra · 4.3★ Google Rating**  
Address: Panchi Beauty Studio, 1 423 1, Shala Pol, Kachhiyawad, Godhra, Godhra-389001, Gujarat  
Phone: 8511284869 · 9328428856 · 8460206567  
Email: panchibridalstudio@gmail.com  
Timings: Open Daily, 10:00 AM – 8:00 PM

## Routes
- `/` — Home (hero with real studio photos, 4.3★ Google rating, about preview, featured services, why choose us, gallery preview, live reviews preview, contact & Google Maps)
- `/services` — All 100 services grouped across 8 categories with live search and category filter tabs
- `/gallery` — 14 real Panchi Beauty Studio photographs with category filters and lightbox preview
- `/reviews` — Live public reviews page (anyone can write a review and it broadcasts in real time to all visitors)
- `/about` — Real studio storefront & behind-the-scenes artist story, pillars, timings, and location map
- `/login` — Supabase Email & Password Sign In / Create Account tabs
- `/booking` — Protected appointment form saved straight into Supabase `bookings`
- `/my-bookings` — Protected customer booking history (shows all bookings for the signed-in user)
- `/admin` — Admin Portal with inline Supabase Email & Password login, KPI summary cards, filters, search, booking status controls, and reviews moderation

## Supabase Setup (Required)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the entire contents of `/supabase/migration.sql`, and click **Run**.
   This creates:
   - `public.profiles` (user roles)
   - `public.bookings` (with RLS so customers see only their own bookings and admin sees all)
   - `public.reviews` (public read/insert, admin delete, Supabase Realtime enabled)
   - `public.services` (seeded with all 100 studio services)
3. In **Authentication → Providers**, keep **Email** enabled. (Optionally turn off "Confirm email" if you want instant login right after creating a user in Supabase.)
4. To grant Admin access to your email, create that user in **Authentication → Users** (or sign up on `/login`), then run in **SQL Editor**:
   ```sql
   insert into public.profiles (id, email, full_name, role)
   select id, email, 'Studio Admin', 'admin'
   from auth.users
   where email = 'panchibridalstudio@gmail.com'
   on conflict (id) do update set role = 'admin';
   ```
5. Copy your **Project URL** and **Anon Key** from **Project Settings → API** and set:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   VITE_ADMIN_EMAIL=panchibridalstudio@gmail.com
   ```

## Local Development & Vercel Deploy
```bash
npm install
npm run dev      # port 3000
npm run build    # outputs to dist/
```
Add the same `VITE_*` variables in your Vercel project settings and deploy using `vercel.json`.
