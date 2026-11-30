-- ========================================================
-- PERMANENT FIX FOR SUPABASE PERMISSIONS (RUN THIS IN SQL EDITOR)
-- ========================================================

-- 1. Unlock site_config so Admin QR Settings (UPI ID & QR URL) save permanently
ALTER TABLE public.site_config DISABLE ROW LEVEL SECURITY;
UPDATE public.site_config SET value = 'atropine@ybl' WHERE key = 'upi_id';

-- 2. Unlock products and orders tables
ALTER TABLE public.products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders DISABLE ROW LEVEL SECURITY;

-- 3. Unlock payment-assets storage bucket for file uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('payment-assets', 'payment-assets', true, 52428800)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public can do all on payment-assets" ON storage.objects;
CREATE POLICY "Public can do all on payment-assets" ON storage.objects
FOR ALL TO public
USING (bucket_id = 'payment-assets')
WITH CHECK (bucket_id = 'payment-assets');
