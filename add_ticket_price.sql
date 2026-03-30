-- ============================================
-- ADD TICKET PRICE OVERRIDE CAPABILITIES
-- Run this in your Supabase SQL Editor
-- ============================================

-- 1. Add the column to schedules
ALTER TABLE schedules ADD COLUMN IF NOT EXISTS ticket_price NUMERIC;

-- 2. Sync existing rows from routes to prevent null constraints
UPDATE schedules
SET ticket_price = routes.base_price
FROM routes
WHERE schedules.route_id = routes.id
  AND schedules.ticket_price IS NULL;

-- 3. Set the column constraints natively
ALTER TABLE schedules ALTER COLUMN ticket_price SET NOT NULL;
ALTER TABLE schedules ALTER COLUMN ticket_price SET DEFAULT 0;
