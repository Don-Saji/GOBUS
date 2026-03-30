-- =============================================
-- GOBUS RLS Fix - Run ONLY this file
-- (The tables already exist, this just fixes policies)
-- =============================================

-- 1. Create admin check function (SECURITY DEFINER bypasses RLS)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 2. Fix profiles policies
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT USING (public.is_admin());

-- 3. Fix buses policies
DROP POLICY IF EXISTS "Admins can manage buses" ON buses;
CREATE POLICY "Admins can manage buses" ON buses FOR ALL USING (public.is_admin());

-- 4. Fix routes policies
DROP POLICY IF EXISTS "Admins can manage routes" ON routes;
CREATE POLICY "Admins can manage routes" ON routes FOR ALL USING (public.is_admin());

-- 5. Fix schedules policies
DROP POLICY IF EXISTS "Admins can manage schedules" ON schedules;
CREATE POLICY "Admins can manage schedules" ON schedules FOR ALL USING (public.is_admin());

-- 6. Fix seat_map policies
DROP POLICY IF EXISTS "Admins can manage seat map" ON seat_map;
CREATE POLICY "Admins can manage seat map" ON seat_map FOR ALL USING (public.is_admin());

-- 7. Fix bookings policies
DROP POLICY IF EXISTS "Admins can view all bookings" ON bookings;
CREATE POLICY "Admins can view all bookings" ON bookings FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage bookings" ON bookings;
CREATE POLICY "Admins can manage bookings" ON bookings FOR ALL USING (public.is_admin());

-- 8. Fix passengers policies
DROP POLICY IF EXISTS "Admins can view all passengers" ON passengers;
CREATE POLICY "Admins can view all passengers" ON passengers FOR SELECT USING (public.is_admin());
