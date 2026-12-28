# Panchi Bridal Studio

**Bridal & Beauty Studio in Godhra**  
Address: Panchhi Bridal Studio 1 423 1, Shala Pol, Kachhiyawad, Godhra, Godhra-389001, Gujarat  
Phone: 8511284869, 8460206567  
Email: panchibridalstudio@gmail.com  
Timings: Open Daily, 10:00 AM – 8:00 PM

## Routes
- `/` — Home (hero, about preview, 6 featured services, why choose us, gallery preview, contact & Google Maps)
- `/services` — All 100 services grouped across 8 categories with live search and category filters
- `/gallery` — Studio photography gallery with category filters and lightbox preview
- `/about` — Founder philosophy, studio pillars, timings, and location map
- `/login` — Sign In / Create Account tabs (Email + Password & Google Sign-In)
- `/booking` — Protected appointment request form with all 100 services and 30-minute time slots
- `/my-bookings` — Protected customer bookings history with cancellation option
- `/admin` — Protected admin dashboard with KPI cards, filters, search, and booking status controls

## Live Runtime (Firebase Auth & Firestore)
This workspace app runs on **Vite + React + Tailwind CSS** backed by **Firebase Authentication** and **Cloud Firestore**.
- Security rules live in `/firestore.rules`.
- Data schema lives in `/firebase-blueprint.json`.
- To enable Email & Password login alongside Google Sign-In, open your Firebase Console → **Authentication** → **Sign-in method** → enable **Email/Password**.
- Admin dashboard access is granted to verified accounts matching `VITE_ADMIN_EMAIL` (`panchibridalstudio@gmail.com` or your configured email) or accounts with a document in `/admins/{uid}`.

## Optional Supabase Migration Reference
For deploying separately with Supabase PostgreSQL, `/supabase/migration.sql` includes:
1. `profiles` table (with `role` column for admin access)
2. `bookings` table with Row Level Security policies
3. `services` table seeded with all 100 studio services (zero duplicates)

### Supabase Setup Steps
1. Create a project at [supabase.com](https://supabase.com).
2. Run `/supabase/migration.sql` in the **SQL Editor**.
3. Promote your admin account:
   ```sql
   update public.profiles set role = 'admin' where email = 'panchibridalstudio@gmail.com';
   ```
4. Configure environment variables (`.env.local` or Vercel project settings):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   ADMIN_EMAIL=panchibridalstudio@gmail.com
   VITE_ADMIN_EMAIL=panchibridalstudio@gmail.com
   ```

## Local Development & Deployment
```bash
npm install
npm run dev      # runs locally on port 3000
npm run build    # production build into dist/
```
Deploy directly to Vercel using the included `vercel.json` configuration.
