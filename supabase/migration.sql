-- ============================================================================
-- Panchi Beauty Studio — Supabase PostgreSQL Migration & Seed Script
-- 100% Idempotent script using pg_policies checks to prevent any 42710 policy errors.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Profiles table
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- 2. Helper function: checks if authenticated user is admin
create or replace function public.is_studio_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
    or lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'panchibridalstudio@gmail.com',
      lower(coalesce(current_setting('app.admin_email', true), ''))
    );
$$;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'users_read_own_profile') then
    create policy "users_read_own_profile" on public.profiles for select using (auth.uid() = id);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'users_insert_own_profile') then
    create policy "users_insert_own_profile" on public.profiles for insert with check (auth.uid() = id and role = 'customer');
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'admin_read_all_profiles') then
    create policy "admin_read_all_profiles" on public.profiles for select using (public.is_studio_admin());
  end if;
end $$;

-- 3. Bookings table
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  full_name text not null,
  phone text not null,
  service_name text not null,
  service_price numeric not null check (service_price >= 0),
  booking_date date not null,
  time_slot text not null,
  notes text default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.bookings enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'bookings' and policyname = 'insert_own_booking') then
    create policy "insert_own_booking" on public.bookings for insert to authenticated with check (auth.uid() = user_id and status = 'pending');
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'bookings' and policyname = 'select_own_booking') then
    create policy "select_own_booking" on public.bookings for select to authenticated using (auth.uid() = user_id or public.is_studio_admin());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'bookings' and policyname = 'customer_cancel_own_booking') then
    create policy "customer_cancel_own_booking" on public.bookings for update to authenticated using (auth.uid() = user_id and status in ('pending', 'confirmed')) with check (auth.uid() = user_id and status = 'cancelled');
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'bookings' and policyname = 'admin_update_bookings') then
    create policy "admin_update_bookings" on public.bookings for update to authenticated using (public.is_studio_admin()) with check (public.is_studio_admin());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'bookings' and policyname = 'admin_delete_bookings') then
    create policy "admin_delete_bookings" on public.bookings for delete to authenticated using (public.is_studio_admin());
  end if;
end $$;

-- 4. Reviews table (public live reviews with Realtime)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_name text not null check (char_length(trim(reviewer_name)) between 2 and 80),
  rating integer not null check (rating between 1 and 5),
  service_name text not null default '' check (char_length(service_name) <= 120),
  comment text not null check (char_length(trim(comment)) between 6 and 800),
  created_at timestamptz not null default now()
);

alter table public.reviews enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'reviews' and policyname = 'public_read_reviews') then
    create policy "public_read_reviews" on public.reviews for select using (true);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'reviews' and policyname = 'public_insert_reviews') then
    create policy "public_insert_reviews" on public.reviews for insert with check (char_length(trim(reviewer_name)) between 2 and 80 and rating between 1 and 5 and char_length(trim(comment)) between 6 and 800);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'reviews' and policyname = 'admin_delete_reviews') then
    create policy "admin_delete_reviews" on public.reviews for delete to authenticated using (public.is_studio_admin());
  end if;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.reviews;
exception when duplicate_object then
  null;
end $$;

-- 5. Services table
create table if not exists public.services (
  id text primary key,
  sort_order integer not null,
  category text not null,
  name text not null,
  price numeric not null check (price >= 0),
  description text not null
);

alter table public.services enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'services' and policyname = 'public_read_services') then
    create policy "public_read_services" on public.services for select using (true);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'services' and policyname = 'admin_manage_services') then
    create policy "admin_manage_services" on public.services for all to authenticated using (public.is_studio_admin()) with check (public.is_studio_admin());
  end if;
end $$;

-- 6. Non-destructive upgrades for existing databases (preserves all existing bookings/reviews/profiles)
alter table public.bookings add column if not exists customer_email text default '';
alter table public.bookings add column if not exists confirmed_at timestamptz;
alter table public.bookings add column if not exists completed_at timestamptz;

create or replace function public.handle_booking_completion()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'confirmed' then
    if tg_op = 'INSERT' or old.status is distinct from 'confirmed' or new.confirmed_at is null then
      new.confirmed_at := now();
    end if;
    new.completed_at := null;
  elsif new.status = 'completed' then
    if tg_op = 'INSERT' then
      new.confirmed_at := coalesce(new.confirmed_at, now());
      new.completed_at := coalesce(new.completed_at, now());
    else
      new.confirmed_at := coalesce(old.confirmed_at, new.confirmed_at, now());
      if old.status is distinct from 'completed' or new.completed_at is null then
        new.completed_at := now();
      end if;
    end if;
  elsif new.status = 'pending' then
    new.confirmed_at := null;
    new.completed_at := null;
  else
    new.completed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_booking_completion_timestamp on public.bookings;
create trigger trg_booking_completion_timestamp
before insert or update on public.bookings
for each row execute function public.handle_booking_completion();

-- Backfill confirmed_at & completed_at for any existing rows safely
update public.bookings
set confirmed_at = coalesce(confirmed_at, created_at)
where status in ('confirmed', 'completed') and confirmed_at is null;

update public.bookings
set completed_at = coalesce(completed_at, created_at)
where status = 'completed' and completed_at is null;

-- Separate PostgreSQL views so Active vs Completed appointments can also be browsed cleanly in Supabase
create or replace view public.active_bookings_view as
select * from public.bookings
where status in ('pending', 'confirmed')
order by booking_date asc, created_at desc;

create or replace view public.completed_bookings_view as
select * from public.bookings
where status = 'completed'
order by coalesce(completed_at, created_at) desc;

-- 6b. Dedicated Long-Distance / Outstation Marriage Appointments table
create table if not exists public.outstation_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  customer_email text default '',
  full_name text not null,
  phone text not null,
  service_name text not null,
  base_price numeric not null default 0 check (base_price >= 0),
  looks_count integer not null default 1 check (looks_count >= 1),
  travel_allowance numeric not null default 0 check (travel_allowance >= 0),
  service_price numeric not null check (service_price >= 0),
  destination_city text not null,
  approx_km text default '',
  distance_band text not null,
  venue_address text not null,
  ceremonies text[] not null default '{}',
  travel_arrangement text not null,
  booking_date date not null,
  time_slot text not null,
  notes text default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  confirmed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.outstation_bookings add column if not exists confirmed_at timestamptz;
alter table public.outstation_bookings enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'outstation_bookings' and policyname = 'insert_own_outstation_booking') then
    create policy "insert_own_outstation_booking" on public.outstation_bookings for insert to authenticated with check (auth.uid() = user_id and status = 'pending');
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'outstation_bookings' and policyname = 'select_own_outstation_booking') then
    create policy "select_own_outstation_booking" on public.outstation_bookings for select to authenticated using (auth.uid() = user_id or public.is_studio_admin());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'outstation_bookings' and policyname = 'customer_cancel_own_outstation_booking') then
    create policy "customer_cancel_own_outstation_booking" on public.outstation_bookings for update to authenticated using (auth.uid() = user_id and status in ('pending', 'confirmed')) with check (auth.uid() = user_id and status = 'cancelled');
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'outstation_bookings' and policyname = 'admin_update_outstation_bookings') then
    create policy "admin_update_outstation_bookings" on public.outstation_bookings for update to authenticated using (public.is_studio_admin()) with check (public.is_studio_admin());
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'outstation_bookings' and policyname = 'admin_delete_outstation_bookings') then
    create policy "admin_delete_outstation_bookings" on public.outstation_bookings for delete to authenticated using (public.is_studio_admin());
  end if;
end $$;

drop trigger if exists trg_outstation_completion_timestamp on public.outstation_bookings;
create trigger trg_outstation_completion_timestamp
before insert or update on public.outstation_bookings
for each row execute function public.handle_booking_completion();

create or replace view public.active_outstation_bookings_view as
select * from public.outstation_bookings
where status in ('pending', 'confirmed')
order by booking_date asc, created_at desc;

create or replace view public.completed_outstation_bookings_view as
select * from public.outstation_bookings
where status = 'completed'
order by coalesce(completed_at, created_at) desc;

-- 6c. Reception Desk Single Booking ID Verification RPC (No Owner Password needed at Reception)
create or replace function public.lookup_reception_booking(p_code text)
returns table (
  booking_id uuid,
  booking_code text,
  booking_kind text,
  full_name text,
  service_name text,
  service_price numeric,
  booking_date date,
  time_slot text,
  status text,
  completed_at timestamptz,
  created_at timestamptz,
  destination_city text,
  distance_band text,
  venue_address text,
  ceremonies text[],
  looks_count integer,
  travel_arrangement text,
  notes text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  cleaned text := upper(regexp_replace(coalesce(p_code, ''), '^(#|PB-)', '', 'i'));
  hex8 text;
begin
  cleaned := trim(cleaned);
  if cleaned ~* '^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$' then
    return query
      select
        b.id,
        upper(substr(replace(b.id::text, '-', ''), 1, 8)),
        'studio'::text,
        b.full_name,
        b.service_name,
        b.service_price,
        b.booking_date,
        b.time_slot,
        b.status,
        b.completed_at,
        b.created_at,
        null::text,
        null::text,
        null::text,
        null::text[],
        1::integer,
        null::text,
        b.notes
      from public.bookings b
      where b.id = cleaned::uuid
      limit 1;

    if not found then
      return query
        select
          o.id,
          upper(substr(replace(o.id::text, '-', ''), 1, 8)),
          'outstation'::text,
          o.full_name,
          o.service_name,
          o.service_price,
          o.booking_date,
          o.time_slot,
          o.status,
          o.completed_at,
          o.created_at,
          o.destination_city,
          o.distance_band,
          o.venue_address,
          o.ceremonies,
          o.looks_count,
          o.travel_arrangement,
          o.notes
        from public.outstation_bookings o
        where o.id = cleaned::uuid
        limit 1;
    end if;
    return;
  end if;

  hex8 := upper(substr(replace(cleaned, '-', ''), 1, 8));
  if length(hex8) <> 8 or hex8 !~ '^[0-9A-F]{8}$' then
    return;
  end if;

  return query
    select
      b.id,
      upper(substr(replace(b.id::text, '-', ''), 1, 8)),
      'studio'::text,
      b.full_name,
      b.service_name,
      b.service_price,
      b.booking_date,
      b.time_slot,
      b.status,
      b.completed_at,
      b.created_at,
      null::text,
      null::text,
      null::text,
      null::text[],
      1::integer,
      null::text,
      b.notes
    from public.bookings b
    where upper(substr(replace(b.id::text, '-', ''), 1, 8)) = hex8
    limit 1;

  if not found then
    return query
      select
        o.id,
        upper(substr(replace(o.id::text, '-', ''), 1, 8)),
        'outstation'::text,
        o.full_name,
        o.service_name,
        o.service_price,
        o.booking_date,
        o.time_slot,
        o.status,
        o.completed_at,
        o.created_at,
        o.destination_city,
        o.distance_band,
        o.venue_address,
        o.ceremonies,
        o.looks_count,
        o.travel_arrangement,
        o.notes
      from public.outstation_bookings o
      where upper(substr(replace(o.id::text, '-', ''), 1, 8)) = hex8
      limit 1;
  end if;
end;
$$;

-- 6d. Dynamic Photo Gallery table (unlimited Studio Owner uploads & removals)
create table if not exists public.gallery_photos (
  id text primary key,
  sort_order integer not null default 0,
  title text not null,
  category text not null check (category in ('Signature Makeup', 'Hairstyles', 'Haldi & Festive', 'Studio & Team')),
  caption text not null default '',
  image_url text not null,
  storage_path text default '',
  created_at timestamptz not null default now()
);

alter table public.gallery_photos enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'gallery_photos' and policyname = 'public_read_gallery_photos') then
    create policy "public_read_gallery_photos" on public.gallery_photos for select using (true);
  end if;

  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'gallery_photos' and policyname = 'admin_manage_gallery_photos') then
    create policy "admin_manage_gallery_photos" on public.gallery_photos for all to authenticated using (public.is_studio_admin()) with check (public.is_studio_admin());
  end if;
end $$;

-- Seed default 14 gallery items ONLY when gallery_photos is completely empty
insert into public.gallery_photos (id, sort_order, title, category, caption, image_url)
select v.id, v.sort_order, v.title, v.category, v.caption, v.image_url
from (values
  ('emerald-kundan', 101, 'Royal Emerald Kundan Look', 'Signature Makeup', 'Bold berry lips, sculpted eyes, and traditional kundan styling.', '/assets/aistudio/1_c731a403.webp'),
  ('ivory-outdoor', 102, 'Daylight Ivory Wedding Look', 'Signature Makeup', 'Soft natural daylight HD finish with full festive mehendi.', '/assets/aistudio/11_128359ac.webp'),
  ('maroon-velvet', 103, 'Maroon Velvet Wedding Look', 'Signature Makeup', 'Classic maroon velvet wedding look with gold kaleere and choker.', '/assets/aistudio/6_95b3cd77.webp'),
  ('bun-red', 104, 'Celosia & Kundan Floral Bun', 'Hairstyles', 'Structured low bun accented with deep crimson blooms and chandbali pin.', '/assets/aistudio/3_dd894fc2.webp'),
  ('bun-white', 105, 'Rose & Baby’s Breath Updo', 'Hairstyles', 'Fresh red roses framed by delicate white gypsophila.', '/assets/aistudio/4_8df0402e.webp'),
  ('floral-waves', 106, 'Cascading Floral Waves', 'Hairstyles', 'Soft curled length finished with layered haldi & mehendi florals.', '/assets/aistudio/14_a7bee77f.webp'),
  ('haldi-bride', 107, 'Haldi & Mehendi Glow', 'Haldi & Festive', 'Fresh dewy makeup matched with handcrafted pink and lavender floral jewelry.', '/assets/aistudio/7_99ed313.webp'),
  ('yellow-jacket', 108, 'Festive Mustard Jacket Look', 'Haldi & Festive', 'Soft glam party makeup paired with voluminous half-tied curls.', '/assets/aistudio/5_4dfdef30.webp'),
  ('green-patola', 109, 'Gujarati Patola Draping', 'Signature Makeup', 'Authentic Gharchola/Patola saree draping with traditional gold jewellery.', '/assets/aistudio/10_62fcca8a.webp'),
  ('red-twirl', 110, 'Bandhani Reception Twirl', 'Haldi & Festive', 'Joyful festive glam captured at Panchi Beauty Studio.', '/assets/aistudio/12_bfaa36aa.webp'),
  ('panetar-collage', 111, 'Panetar Draping & Close-Up', 'Signature Makeup', 'Detailed eye shimmer, nath placement, and crisp Gujarati Panetar pleats.', '/assets/aistudio/13_f489e8bd.webp'),
  ('maroon-floral', 112, 'Evening Reception Glam', 'Signature Makeup', 'Luminous contour and deep wine lips against our floral studio backdrop.', '/assets/aistudio/15_2cabb6e1.webp'),
  ('artist-work', 113, 'Live Studio Prep', 'Studio & Team', 'Precision eye makeup artistry during a live studio makeup session.', '/assets/aistudio/9_b8360612.webp'),
  ('studio-storefront', 114, 'Our Godhra Studio', 'Studio & Team', 'Find us at Shala Pol, Kachhiyawad, Godhra — Hair, Make-Up, Nail Art & Skin.', '/assets/aistudio/2_fa0f4784.webp')
) as v(id, sort_order, title, category, caption, image_url)
where not exists (select 1 from public.gallery_photos);

-- 7. Explicit table & schema GRANTs (prevents "permission denied for table ..." errors)
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.bookings to authenticated;
grant select on public.active_bookings_view to authenticated;
grant select on public.completed_bookings_view to authenticated;
grant select, insert, update, delete on public.outstation_bookings to authenticated;
grant select on public.active_outstation_bookings_view to authenticated;
grant select on public.completed_outstation_bookings_view to authenticated;
grant select, insert on public.reviews to anon, authenticated;
grant delete on public.reviews to authenticated;
grant select on public.services to anon, authenticated;
grant insert, update, delete on public.services to authenticated;
grant select on public.gallery_photos to anon, authenticated;
grant insert, update, delete on public.gallery_photos to authenticated;
grant execute on function public.is_studio_admin() to anon, authenticated;
grant execute on function public.lookup_reception_booking(text) to anon, authenticated;

-- Seed all 100 services
insert into public.services (id, sort_order, category, name, price, description) values
  ('haircut-for-men', 1, 'Men''s Grooming', 'Haircut For Men', 300, 'Classic haircut with clean fade and styling tailored to your look.'),
  ('head-massage', 2, 'Men''s Grooming', 'Head Massage', 290, 'Relaxing head massage with warm oil to reduce stress and boost hair health.'),
  ('beard-trimming-styling', 3, 'Men''s Grooming', 'Beard Trimming & Styling', 220, 'Beard shaping and clean trimming for a sharp, well-groomed look.'),
  ('beard-colour-only-application', 4, 'Men''s Grooming', 'Beard Colour (Only Application)', 200, 'Precise beard colouring application service using your own product.'),
  ('beard-colour-with-product', 5, 'Men''s Grooming', 'Beard Colour (With Product)', 200, 'Even, natural-looking beard colour service with studio product included.'),
  ('feet-nail-cut-file-men', 6, 'Men''s Grooming', 'Feet Nail Cut & File for Men', 100, 'Hygienic basic nail cutting and shaping for neat, comfortable feet.'),
  ('nose-blackhead-removal-men', 7, 'Men''s Grooming', 'Nose Blackhead Removal for Men', 400, 'Deep pore cleansing to gently remove blackheads and buildup around the nose.'),
  ('blackheads-removal-men', 8, 'Men''s Grooming', 'Blackheads Removal for Men', 400, 'Targeted blackhead extraction to leave skin visibly clearer and smoother.'),
  ('o3-skin-brightening-facial-men', 9, 'Men''s Grooming', 'O3+ Skin Brightening Facial for Men', 2100, 'Professional O3+ brightening facial designed to reduce tan and even skin tone.'),
  ('beardo-golden-glow-facial-men', 10, 'Men''s Grooming', 'Beardo Golden Glow Facial for Men', 1600, 'Energising golden glow facial formulated specially for men''s skin texture.'),
  ('skin-brightening-facial-men', 11, 'Men''s Grooming', 'Skin Brightening Facial for Men', 1410, 'Instant freshness and skin brightening facial for tired, dull skin.'),
  ('repechage-skin-brightening-facial-men', 12, 'Men''s Grooming', 'Repechage Skin Brightening Facial for Men', 2100, 'Restorative Repechage facial treatment for clear, healthy skin radiance.'),
  ('luxe-glam-up-makeup-women', 13, 'Makeup', 'Luxe Glam-Up Make Up for Women', 3000, 'Full glam makeup with premium long-wear products for weddings and grand events.'),
  ('hd-finish-makeup-women', 14, 'Makeup', 'HD Finish Make Up for Women', 2500, 'HD camera-ready makeup offering a luminous, flawless finish in every light.'),
  ('party-makeup-women', 15, 'Makeup', 'Party Makeup For Women', 1600, 'Soft, graceful party makeup perfect for receptions, sangeet, and family functions.'),
  ('o3-wedding-glow-facial-women', 16, 'Facials & Skin Care (Women)', 'O3+ Wedding Glow Facial for Women', 2000, 'Bridal-grade O3+ glow facial to brighten and prep skin before wedding ceremonies.'),
  ('aroma-magic-instant-glow-facial-women', 17, 'Facials & Skin Care (Women)', 'Aroma Magic Instant Glow Facial for Women', 870, 'Quick revitalising glow facial enriched with calming aromatherapy botanicals.'),
  ('signature-brightening-facial-women', 18, 'Facials & Skin Care (Women)', 'Signature Brightening Facial for Women', 2500, 'Deep brightening facial crafted to revive dull, uneven complexion naturally.'),
  ('korean-sea-algae-hydra-boost-facial-women', 19, 'Facials & Skin Care (Women)', 'Korean Sea-Algae Hydra-Boost Facial for Women', 2300, 'Mineral-rich seaweed hydrating facial for deeply nourished, soft, supple skin.'),
  ('korean-glass-skin-facial-women', 20, 'Facials & Skin Care (Women)', 'Korean Glass Skin Facial for Women', 2100, 'K-beauty glass skin facial delivering intense moisture and a translucent dewy sheen.'),
  ('korean-plant-peptide-brightening-facial-women', 21, 'Facials & Skin Care (Women)', 'Korean Plant-Peptide Brightening Facial for Women', 1850, 'Plant-peptide brightening ritual that improves skin clarity and balanced tone.'),
  ('k-glow-age-rewind-facial-women', 22, 'Facials & Skin Care (Women)', 'K-Glow Age-Rewind Facial for Women', 1900, 'Rejuvenating anti-ageing K-beauty facial for firmer, youthful-looking skin.'),
  ('ceramides-hydration-derma-facial-women', 23, 'Facials & Skin Care (Women)', 'Ceramides Hydration Derma Facial for Women', 1990, 'Barrier-repairing ceramide derma facial for deep, lasting skin hydration.'),
  ('salicylic-acne-clarifying-derma-facial-women', 24, 'Facials & Skin Care (Women)', 'Salicylic Acne Clarifying Derma Facial For Women', 2070, 'Targeted salicylic acid facial to calm breakouts and clarify congested pores.'),
  ('o3-power-brightening-facial-women', 25, 'Facials & Skin Care (Women)', 'O3+ Power Brightening Facial for Women', 2060, 'Intensive O3+ brightening treatment to lift dullness and restore radiance.'),
  ('sara-lightening-glow-facial-women', 26, 'Facials & Skin Care (Women)', 'Sara Lightening Glow Facial for Women', 980, 'Gentle everyday glow facial that brightens tired skin at an accessible price.'),
  ('o3-shine-glow-facial-women', 27, 'Facials & Skin Care (Women)', 'O3+ Shine & Glow Facial for Women', 1750, 'Shine-enhancing O3+ facial giving skin a fresh, festive luminosity.'),
  ('remy-laure-eternal-radiance-treatment-women', 28, 'Facials & Skin Care (Women)', 'Remy Laure Eternal Radiance Treatment for Women', 5000, 'Luxury French-inspired radiance treatment for deep skin renewal and bridal glow.'),
  ('o3-kumkumadi-ayurvedic-facial-women', 29, 'Facials & Skin Care (Women)', 'O3+ Kumkumadi Ayurvedic Facial for Women', 1750, 'Traditional kumkumadi saffron facial blended for natural Ayurvedic nikhaar.'),
  ('hydraboost-facial-women', 30, 'Facials & Skin Care (Women)', 'Hydraboost Facial for Women', 2840, 'Deep moisture infusion facial that plumps dry skin for a silky finish.'),
  ('korean-glass-hydration-facial-women', 31, 'Facials & Skin Care (Women)', 'Korean Glass Hydration Facial for Women', 1680, 'Hydrating K-beauty facial focused on restoring bounce and soft dewiness.'),
  ('korean-glow-facial-women', 32, 'Facials & Skin Care (Women)', 'Korean Glow Facial for Women', 1330, 'Radiance-enhancing Korean facial for visibly brighter, smoother skin.'),
  ('kumkumadi-ubtan-hydration-facial-women', 33, 'Facials & Skin Care (Women)', 'Kumkumadi Ubtan Hydration Facial for Women', 1220, 'Traditional ubtan and kumkumadi hydration facial ideal for festive prep.'),
  ('casmara-brightening-facial-women', 34, 'Facials & Skin Care (Women)', 'Casmara Brightening Facial for Women', 3970, 'Premium Casmara brightening ritual with peel-off mask for luminous skin tone.'),
  ('o3-radiance-luxury-facial-women', 35, 'Facials & Skin Care (Women)', 'O3+ Radiance Luxury Facial for Women', 1660, 'Soothing luxury O3+ facial delivering balanced tone and lasting radiance.'),
  ('casmara-hydration-facial-women', 36, 'Facials & Skin Care (Women)', 'Casmara Hydration Facial for Women', 3040, 'Premium hydrating Casmara facial to deeply replenish moisture and softness.'),
  ('soundarya-24k-gold-age-defying-facial-women', 37, 'Facials & Skin Care (Women)', 'Soundarya 24K Gold Age-Defying Facial for Women', 6000, 'Indulgent 24K gold luxury facial crafted for bridal firmness and golden glow.'),
  ('instant-glow-facials-women', 38, 'Facials & Skin Care (Women)', 'Instant Glow Facials For Women', 620, 'Quick instant glow facial for refreshed, photo-ready skin before outings.'),
  ('casmara-anti-ageing-facial-women', 39, 'Facials & Skin Care (Women)', 'Casmara Anti Ageing Facial for Women', 3940, 'Premium anti-ageing Casmara treatment to smooth fine lines and firm skin.'),
  ('firming-wine-glow-facial-women', 40, 'Facials & Skin Care (Women)', 'Firming Wine Glow Facial for Women', 1140, 'Antioxidant-rich wine facial for firmer texture and a healthy rosy glow.'),
  ('varuna-neem-balancing-facial-massage-women', 41, 'Facials & Skin Care (Women)', 'Varuna Neem Balancing Facial & Massage for Women', 5000, 'Purifying neem balancing facial paired with a restorative facial massage.'),
  ('sundari-desi-gulab-hydrating-facial-women', 42, 'Facials & Skin Care (Women)', 'Sundari Desi Gulab Hydrating Facial for Women', 5500, 'Rose-infused hydrating facial with desi gulab extracts for velvet-soft skin.'),
  ('hydration-facial-clean-up-women', 43, 'Facials & Skin Care (Women)', 'Hydration Facial & Clean Up for Women', 350, 'Gentle everyday hydration clean-up to remove impurities and refresh pores.'),
  ('multi-peptide-anti-ageing-facial-women', 44, 'Facials & Skin Care (Women)', 'Multi-Peptide Anti Ageing Facial for Women', 3260, 'Advanced peptide anti-ageing facial designed to nourish and restore elasticity.'),
  ('gel-nail-polish-removal-women', 45, 'Nails (Women)', 'Gel Nail Polish Removal for Women', 250, 'Safe, gentle gel polish removal that protects your natural nail plate.'),
  ('gel-nail-extension-overlays-removal-women', 46, 'Nails (Women)', 'Gel Nail Extension/Overlays Removal for Women', 500, 'Careful studio removal of gel extensions and overlays with nail conditioning.'),
  ('feet-nail-extension-women', 47, 'Nails (Women)', 'Feet Nail Extension for Women', 1400, 'Durable, natural-looking toe nail extensions shaped to your preference.'),
  ('feet-nail-overlay-women', 48, 'Nails (Women)', 'Feet Nail Overlay for Women', 1400, 'Strengthening gel overlay on toes for a smooth, polished bridal finish.'),
  ('nail-extension-refilling-women', 49, 'Nails (Women)', 'Nail Extension Refilling for Women', 1000, 'Maintenance refill to refresh existing nail extensions cleanly and seamlessly.'),
  ('nail-extension-repair-per-tip-women', 50, 'Nails (Women)', 'Nail Extension Repair (Per Tip) for Women', 100, 'Quick single-tip extension repair to restore balance and strength.'),
  ('feet-nail-gel-polish-women', 51, 'Nails (Women)', 'Feet Nail Gel Polish for Women', 600, 'High-shine, chip-resistant gel polish application on toes.'),
  ('both-hands-nail-gel-polish-women', 52, 'Nails (Women)', 'Both Hands Nail Gel Polish for Women', 600, 'Long-lasting glossy gel polish on both hands in your chosen shade.'),
  ('press-on-nail-application-women', 53, 'Nails (Women)', 'Press On Nail Application for Women', 350, 'Neat press-on nail fitting and shaping for effortless event-ready hands.'),
  ('both-hands-nail-extension-women', 54, 'Nails (Women)', 'Both Hands Nail Extension for Women', 1400, 'Full-hand custom nail extensions sculpted for elegant bridal hands.'),
  ('both-hands-nail-overlays-women', 55, 'Nails (Women)', 'Both Hands Nail Overlays for Women', 1400, 'Full-hand protective overlays to keep natural nails strong and glossy.'),
  ('crystal-rose-pedicure-women', 56, 'Manicure & Pedicure', 'Crystal Rose Pedicure for Women', 700, 'Soothing rose-infused pedicure with gentle exfoliation and relaxing soak.'),
  ('candle-spa-manicure-women', 57, 'Manicure & Pedicure', 'Candle Spa Manicure for Women', 890, 'Warm nourishing candle spa manicure that leaves hands silky and moisturised.'),
  ('candle-spa-pedicure-women', 58, 'Manicure & Pedicure', 'Candle Spa Pedicure for Women', 1130, 'Indulgent warm candle massage pedicure for soft, deeply pampered feet.'),
  ('feet-nail-cut-file-polish-women', 59, 'Manicure & Pedicure', 'Feet Nail Cut, File & Polish for Women', 270, 'Basic toe nail trim, smooth filing, and neat polish finish.'),
  ('hands-nail-cut-file-polish-women', 60, 'Manicure & Pedicure', 'Hands Nail Cut, File & Polish for Women', 220, 'Basic hand nail shaping, filing, and fresh polish application.'),
  ('deluxe-pedicure-women', 61, 'Manicure & Pedicure', 'Deluxe Pedicure for Women', 500, 'Deluxe pedicure featuring soothing scrub, heel care, and relaxing massage.'),
  ('deluxe-manicure-women', 62, 'Manicure & Pedicure', 'Deluxe Manicure for Women', 400, 'Deluxe manicure with cuticle grooming, exfoliation, and hand massage.'),
  ('ice-cream-delight-manicure-women', 63, 'Manicure & Pedicure', 'Ice Cream Delight Manicure for Women', 1300, 'Pampering ice-cream themed spa manicure for soft, fragrant hands.'),
  ('ice-cream-delight-pedicure-women', 64, 'Manicure & Pedicure', 'Ice Cream Delight Pedicure for Women', 1600, 'Luxurious ice-cream themed spa pedicure for smooth, rejuvenated feet.'),
  ('rejuvenating-crystal-spa-pedicure-women', 65, 'Manicure & Pedicure', 'Rejuvenating Crystal Spa Pedicure for Women', 1280, 'Deeply calming crystal spa pedicure to relieve tired feet and soften skin.'),
  ('soakless-pineapple-pedicure-women', 66, 'Manicure & Pedicure', 'Soakless Pineapple Pedicure for Women', 910, 'Hygienic soakless pineapple pedicure designed for bright, fresh skin.'),
  ('soakless-pineapple-manicure-women', 67, 'Manicure & Pedicure', 'Soakless Pineapple Manicure for Women', 650, 'Waterless pineapple enzymatic manicure for gentle brightening and care.'),
  ('british-rose-manicure-women', 68, 'Manicure & Pedicure', 'British Rose Manicure for Women', 580, 'Delicately scented British rose manicure leaving hands supple and glowing.'),
  ('basic-blow-dry-hair-styling-women', 69, 'Hair Services', 'Basic Blow Dry Hair Styling for Women', 450, 'Polished blow dry and light styling for effortless volume and bounce.'),
  ('blow-dry-for-women', 70, 'Hair Services', 'Blow Dry For Women', 400, 'Simple, clean salon blow dry for smooth, neat everyday hair.'),
  ('in-out-curl-hair-blow-dry-women', 71, 'Hair Services', 'In/Out Curl Hair Blow-Dry for Women', 400, 'Soft inward or outward curled blow-dry styling for graceful movement.'),
  ('straight-smooth-blow-dry-women', 72, 'Hair Services', 'Straight & Smooth Blow-Dry For Women', 400, 'Sleek straight blow dry designed to tame frizz and add natural shine.'),
  ('hair-cutting-for-women', 73, 'Hair Services', 'Hair Cutting for Women', 650, 'Custom women''s haircut with precision shaping and finished styling.'),
  ('hair-cut-for-girls', 74, 'Hair Services', 'Hair Cut For Girls', 650, 'Comfortable, stylish haircut tailored gently for young girls.'),
  ('hair-cut-for-mom-daughter', 75, 'Hair Services', 'Hair Cut for Mom & Daughter', 1220, 'Special combo haircut session designed for mom and daughter together.'),
  ('root-touch-up-for-women', 76, 'Hair Services', 'Root Touch-Up For Women', 250, 'Neat root touch-up application for seamless colour maintenance.'),
  ('hair-colour-application-only-women', 77, 'Hair Services', 'Hair Colour (Application Only) For Women', 400, 'Professional hair colour application service (product not included).'),
  ('hair-colour-mehndi-application-women', 78, 'Hair Services', 'Hair Colour/Mehndi Application for Women', 270, 'Even section-by-section mehndi or hair colour application service.'),
  ('henna-mehndi-application-women', 79, 'Hair Services', 'Henna/Mehndi Application for Women', 200, 'Pure traditional henna/mehndi application for natural conditioning and tint.'),
  ('loreal-root-touch-up-women', 80, 'Hair Services', 'L''Oreal Root Touch Up for Women', 1000, 'Reliable L''Oreal root touch-up for rich, uniform grey coverage.'),
  ('loreal-inoa-global-hair-colour-women', 81, 'Hair Services', 'L''Oreal Inoa Global Hair Colour for Women', 2700, 'Ammonia-free L''Oreal Inoa global colour for glossy, gentle results.'),
  ('loreal-inoa-hair-colour-women', 82, 'Hair Services', 'L''Oreal Inoa Hair Colour For Women', 3000, 'Premium L''Oreal Inoa hair colour for luminous, long-lasting shade depth.'),
  ('loreal-inoa-hair-root-touch-up-women', 83, 'Hair Services', 'L''Oreal Inoa Hair Root Touch Up for Women', 1420, 'Gentle ammonia-free L''Oreal Inoa root touch-up with natural shine.'),
  ('loreal-majirel-hair-root-touch-up-women', 84, 'Hair Services', 'L''Oreal Majirel Hair Root Touch Up for Women', 1170, 'Rich L''Oreal Majirel root touch-up delivering reliable salon coverage.'),
  ('loreal-majirel-hair-colour-women', 85, 'Hair Services', 'L''Oreal Majirel Hair Colour for Women', 2600, 'Vibrant L''Oreal Majirel full colour with caring conditioning finish.'),
  ('loreal-majirel-global-colour-women', 86, 'Hair Services', 'L''Oreal Majirel Global Colour for Women', 2400, 'Uniform L''Oreal Majirel global shade tailored to complement your skin tone.'),
  ('loreal-global-hair-colour-women', 87, 'Hair Services', 'L''Oreal Global Hair Colour for Women', 2400, 'Full-head L''Oreal global hair colour for smooth, luminous depth.'),
  ('loreal-global-fashion-hair-colour-women', 88, 'Hair Services', 'L''Oreal Global Fashion Hair Colour for Women', 2600, 'Modern fashion shade transformation with L''Oreal professional formulas.'),
  ('loreal-hair-highlights-women', 89, 'Hair Services', 'L''Oreal Hair Highlights for Women', 3500, 'Dimensional L''Oreal highlights crafted to frame the face softly.'),
  ('loreal-balayage-ombre-hair-colour-women', 90, 'Hair Services', 'L''Oreal Balayage/Ombre Hair Colour for Women', 3900, 'Hand-painted L''Oreal balayage or ombre for seamless, sun-kissed colour.'),
  ('hair-straightening-for-women', 91, 'Hair Services', 'Hair Straightening For Women', 550, 'Smooth salon hair straightening for sleek, frizz-free occasion styling.'),
  ('hair-keratin-for-women', 92, 'Hair Services', 'Hair Keratin For Women', 4000, 'Intensive keratin smoothing treatment for silky, manageable, glossy hair.'),
  ('body-shop-scalp-detox-hair-ritual-women', 93, 'Hair Services', 'The Body Shop Scalp Detox & Hair Ritual for Women', 1000, 'Refreshing scalp detox ritual using nourishing The Body Shop hair care.'),
  ('body-shop-scalp-detox-hair-care-women', 94, 'Hair Services', 'The Body Shop Scalp Detox & Hair Care for Women', 1000, 'Deep cleansing scalp care session to restore balance and hair lightness.'),
  ('bhringraj-holistic-crown-hair-ritual-women', 95, 'Hair Services', 'Bhringraj Holistic Crown Hair Ritual for Women', 1250, 'Traditional bhringraj herbal ritual to strengthen roots and promote shine.'),
  ('face-neck-bleach-women', 96, 'Bleach / D-Tan / Body', 'Face & Neck Bleach for Women', 350, 'Gentle face and neck bleach to brighten complexion and even facial tone.'),
  ('d-tan-body-polish-women', 97, 'Bleach / D-Tan / Body', 'D-Tan Body Polish for Women', 1900, 'Full-body D-Tan polishing treatment to remove sun tan and soften skin.'),
  ('stretch-therapy', 98, 'Bleach / D-Tan / Body', 'Stretch Therapy', 380, 'Soothing guided stretch therapy session to ease tension and relax muscles.'),
  ('bikini-line-waxing', 99, 'Waxing', 'Bikini Line Waxing', 320, 'Hygienic, discreet bikini line waxing performed with gentle skin care.'),
  ('brazilian-stripless-bikini-waxing', 100, 'Waxing', 'Brazilian Stripless Bikini Waxing', 1660, 'Comfort-focused stripless Brazilian wax designed for smooth, delicate skin.')
on conflict (id) do update set
  sort_order = excluded.sort_order,
  category = excluded.category,
  name = excluded.name,
  price = excluded.price,
  description = excluded.description;
