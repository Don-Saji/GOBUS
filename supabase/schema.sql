-- ============================================
-- GOBUS Database Schema for Supabase
-- COMPLETE FRESH START SCRIPT
-- ============================================

-- 0. CLEANUP EXISTING TABLES (To allow a fresh start)
DROP TABLE IF EXISTS passengers CASCADE;
DROP TABLE IF EXISTS bookings CASCADE;
DROP TABLE IF EXISTS seat_map CASCADE;
DROP TABLE IF EXISTS schedules CASCADE;
DROP TABLE IF EXISTS routes CASCADE;
DROP TABLE IF EXISTS buses CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. PROFILES TABLE
-- ============================================
CREATE TABLE profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'user'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Safely recreate the trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- 2. BUSES TABLE
-- ============================================
CREATE TABLE buses (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  bus_number TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('sleeper', 'seater', 'AC', 'non-AC')),
  total_seats INTEGER NOT NULL DEFAULT 40,
  amenities JSONB DEFAULT '[]'::jsonb,
  operator_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 3. ROUTES TABLE
-- ============================================
CREATE TABLE routes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  distance_km NUMERIC NOT NULL DEFAULT 0,
  base_price NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 4. SCHEDULES TABLE
-- ============================================
CREATE TABLE schedules (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  bus_id UUID NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
  route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  departure_time TIMESTAMPTZ NOT NULL,
  arrival_time TIMESTAMPTZ NOT NULL,
  travel_date DATE NOT NULL,
  available_seats INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 5. SEAT MAP TABLE
-- ============================================
CREATE TABLE seat_map (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  schedule_id UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  seat_number TEXT NOT NULL,
  seat_type TEXT NOT NULL DEFAULT 'window' CHECK (seat_type IN ('window', 'aisle')),
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'locked', 'booked')),
  locked_by UUID REFERENCES auth.users(id),
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(schedule_id, seat_number)
);

-- ============================================
-- 6. BOOKINGS TABLE
-- ============================================
CREATE TABLE bookings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  schedule_id UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  seats JSONB NOT NULL DEFAULT '[]'::jsonb,
  passenger_details JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_price NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  booking_reference TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 7. PASSENGERS TABLE
-- ============================================
CREATE TABLE passengers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  age INTEGER NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female', 'other')),
  seat_number TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_schedules_travel_date ON schedules(travel_date);
CREATE INDEX IF NOT EXISTS idx_schedules_route_id ON schedules(route_id);
CREATE INDEX IF NOT EXISTS idx_schedules_bus_id ON schedules(bus_id);
CREATE INDEX IF NOT EXISTS idx_seat_map_schedule_id ON seat_map(schedule_id);
CREATE INDEX IF NOT EXISTS idx_seat_map_status ON seat_map(status);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_schedule_id ON bookings(schedule_id);
CREATE INDEX IF NOT EXISTS idx_bookings_reference ON bookings(booking_reference);
CREATE INDEX IF NOT EXISTS idx_passengers_booking_id ON passengers(booking_id);
CREATE INDEX IF NOT EXISTS idx_routes_origin ON routes(origin);
CREATE INDEX IF NOT EXISTS idx_routes_destination ON routes(destination);

-- ============================================
-- ADMIN CHECK FUNCTION (avoids RLS recursion)
-- ============================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================
-- RLS POLICIES
-- ============================================

-- Profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT USING (public.is_admin());

-- Buses (public read, admin write)
ALTER TABLE buses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view buses" ON buses FOR SELECT USING (true);
CREATE POLICY "Admins can manage buses" ON buses FOR ALL USING (public.is_admin());

-- Routes (public read, admin write)
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view routes" ON routes FOR SELECT USING (true);
CREATE POLICY "Admins can manage routes" ON routes FOR ALL USING (public.is_admin());

-- Schedules (public read, admin write)
ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view active schedules" ON schedules FOR SELECT USING (true);
CREATE POLICY "Admins can manage schedules" ON schedules FOR ALL USING (public.is_admin());

-- Seat map (public read, authenticated write for locking)
ALTER TABLE seat_map ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view seat map" ON seat_map FOR SELECT USING (true);
CREATE POLICY "Authenticated users can lock seats" ON seat_map FOR UPDATE USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins can manage seat map" ON seat_map FOR ALL USING (public.is_admin());

-- Bookings
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own bookings" ON bookings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create bookings" ON bookings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own bookings" ON bookings FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all bookings" ON bookings FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can manage bookings" ON bookings FOR ALL USING (public.is_admin());

-- Passengers
ALTER TABLE passengers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own passengers" ON passengers FOR SELECT USING (
  EXISTS (SELECT 1 FROM bookings WHERE bookings.id = passengers.booking_id AND bookings.user_id = auth.uid())
);
CREATE POLICY "Users can insert passengers" ON passengers FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM bookings WHERE bookings.id = passengers.booking_id AND bookings.user_id = auth.uid())
);
CREATE POLICY "Admins can view all passengers" ON passengers FOR SELECT USING (public.is_admin());

-- ============================================
-- SEED DATA
-- ============================================

-- Insert sample buses
INSERT INTO buses (name, bus_number, type, total_seats, amenities, operator_name) VALUES
  ('Volvo Multi-Axle', 'KA-01-AB-1234', 'AC', 40, '["WiFi", "Charging Point", "Blanket", "Water Bottle"]', 'VRL Travels'),
  ('Scania Sleeper', 'KA-02-CD-5678', 'sleeper', 30, '["WiFi", "Charging Point", "Blanket", "Pillow", "Reading Light"]', 'SRS Travels'),
  ('Ashok Leyland Seater', 'KA-03-EF-9012', 'seater', 50, '["Water Bottle"]', 'KSRTC'),
  ('Mercedes Benz', 'KA-04-GH-3456', 'AC', 36, '["WiFi", "Charging Point", "Blanket", "Entertainment System", "Snacks"]', 'Orange Travels'),
  ('Tata Ultra', 'TN-01-IJ-7890', 'non-AC', 45, '["Water Bottle", "First Aid"]', 'KPN Travels'),
  ('Volvo 9600', 'MH-01-KL-2345', 'AC', 40, '["WiFi", "Charging Point", "Blanket", "GPS Tracking"]', 'Neeta Travels'),
  ('Scania Multi-Axle', 'KA-05-MN-6789', 'sleeper', 28, '["WiFi", "Charging Point", "Blanket", "Pillow", "Personal TV"]', 'Sugama Travels'),
  ('Eicher Skyline', 'AP-01-OP-0123', 'seater', 48, '["Water Bottle", "Charging Point"]', 'APSRTC');

-- Insert sample routes
INSERT INTO routes (origin, destination, distance_km, base_price) VALUES
  ('Bangalore', 'Chennai', 350, 800),
  ('Bangalore', 'Hyderabad', 570, 1200),
  ('Bangalore', 'Mumbai', 980, 1800),
  ('Chennai', 'Hyderabad', 630, 1300),
  ('Mumbai', 'Pune', 150, 400),
  ('Delhi', 'Jaipur', 280, 600),
  ('Bangalore', 'Goa', 560, 1100),
  ('Hyderabad', 'Mumbai', 710, 1500),
  ('Chennai', 'Bangalore', 350, 800),
  ('Mumbai', 'Bangalore', 980, 1800),
  ('Pune', 'Goa', 450, 900),
  ('Delhi', 'Agra', 230, 500);

-- Insert sample schedules (dates relative - next 7 days)
INSERT INTO schedules (bus_id, route_id, departure_time, arrival_time, travel_date, available_seats, status)
SELECT 
  b.id, r.id,
  (CURRENT_DATE + i * INTERVAL '1 day' + '06:00:00'::TIME)::TIMESTAMPTZ,
  (CURRENT_DATE + i * INTERVAL '1 day' + '12:00:00'::TIME)::TIMESTAMPTZ,
  CURRENT_DATE + i * INTERVAL '1 day',
  b.total_seats,
  'active'
FROM buses b
CROSS JOIN routes r
CROSS JOIN generate_series(1, 7) AS i
WHERE (b.bus_number = 'KA-01-AB-1234' AND r.origin = 'Bangalore' AND r.destination = 'Chennai')
   OR (b.bus_number = 'KA-02-CD-5678' AND r.origin = 'Bangalore' AND r.destination = 'Hyderabad')
   OR (b.bus_number = 'KA-03-EF-9012' AND r.origin = 'Bangalore' AND r.destination = 'Mumbai')
   OR (b.bus_number = 'KA-04-GH-3456' AND r.origin = 'Chennai' AND r.destination = 'Hyderabad')
   OR (b.bus_number = 'TN-01-IJ-7890' AND r.origin = 'Mumbai' AND r.destination = 'Pune')
   OR (b.bus_number = 'MH-01-KL-2345' AND r.origin = 'Delhi' AND r.destination = 'Jaipur')
   OR (b.bus_number = 'KA-05-MN-6789' AND r.origin = 'Bangalore' AND r.destination = 'Goa')
   OR (b.bus_number = 'AP-01-OP-0123' AND r.origin = 'Hyderabad' AND r.destination = 'Mumbai');

-- Additional morning schedules
INSERT INTO schedules (bus_id, route_id, departure_time, arrival_time, travel_date, available_seats, status)
SELECT 
  b.id, r.id,
  (CURRENT_DATE + i * INTERVAL '1 day' + '21:00:00'::TIME)::TIMESTAMPTZ,
  (CURRENT_DATE + (i+1) * INTERVAL '1 day' + '05:00:00'::TIME)::TIMESTAMPTZ,
  CURRENT_DATE + i * INTERVAL '1 day',
  b.total_seats,
  'active'
FROM buses b
CROSS JOIN routes r
CROSS JOIN generate_series(1, 7) AS i
WHERE (b.bus_number = 'KA-01-AB-1234' AND r.origin = 'Chennai' AND r.destination = 'Bangalore')
   OR (b.bus_number = 'KA-02-CD-5678' AND r.origin = 'Bangalore' AND r.destination = 'Goa')
   OR (b.bus_number = 'MH-01-KL-2345' AND r.origin = 'Mumbai' AND r.destination = 'Bangalore');

-- Generate seat maps for all schedules
INSERT INTO seat_map (schedule_id, seat_number, seat_type, status)
SELECT 
  s.id,
  'S' || LPAD(seat_num::TEXT, 2, '0'),
  CASE 
    WHEN seat_num % 4 IN (1, 0) THEN 'window'
    ELSE 'aisle'
  END,
  'available'
FROM schedules s
CROSS JOIN generate_series(1, (
  SELECT total_seats FROM buses WHERE buses.id = s.bus_id
)) AS seat_num;

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to auto-release expired seat locks
CREATE OR REPLACE FUNCTION release_expired_locks()
RETURNS void AS $$
BEGIN
  UPDATE seat_map 
  SET status = 'available', locked_by = NULL, locked_until = NULL
  WHERE status = 'locked' AND locked_until < NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to generate a booking reference
CREATE OR REPLACE FUNCTION generate_booking_reference()
RETURNS TEXT AS $$
DECLARE
  ref TEXT;
  exists_already BOOLEAN;
BEGIN
  LOOP
    ref := 'GB' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6));
    SELECT EXISTS(SELECT 1 FROM bookings WHERE booking_reference = ref) INTO exists_already;
    EXIT WHEN NOT exists_already;
  END LOOP;
  RETURN ref;
END;
$$ LANGUAGE plpgsql;

-- Prevent error if publication already exists, otherwise create or alter it
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime FOR TABLE seat_map;
  ELSE
    ALTER PUBLICATION supabase_realtime ADD TABLE seat_map;
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Ignore duplicate object errors
END $$;
