-- Spice Villa PostgreSQL Seed Script
-- Safe to run multiple times (idempotent)

BEGIN;

-- 1. Roles
INSERT INTO public.roles (role_name)
VALUES
    ('admin'),
    ('receptionist')
ON CONFLICT (role_name) DO NOTHING;

-- 2. Initial Staff Account (admin)
-- Default dev password: password123 (bcrypt hash, 10 salt rounds)
INSERT INTO public.users (role_id, full_name, email, phone, password_hash, is_active)
SELECT
    r.role_id,
    'Malyka (Admin)',
    'malyka@spicevilla.pk',
    '03000000001',
    '$2b$10$rg3YQXYTvnw3/jIH.jXkjuN5BfdQE3wRa4/Aqao1CJYJhNpVEI.vK',
    true
FROM public.roles r
WHERE r.role_name = 'admin'
ON CONFLICT (email) DO NOTHING;

-- 3. Dining Areas
INSERT INTO public.dining_areas (area_name, description)
VALUES
    ('Indoor', 'Climate-controlled main dining hall with traditional decor'),
    ('Outdoor', 'Open-air courtyard and pergola seating under evening lights')
ON CONFLICT (area_name) DO NOTHING;

-- 4. Restaurant Tables
INSERT INTO public.restaurant_tables (table_code, area_id, capacity, status)
SELECT v.table_code, a.area_id, v.capacity, 'Available'
FROM (
    VALUES
        ('IN-01',  'Indoor',  2),
        ('IN-02',  'Indoor',  2),
        ('IN-03',  'Indoor',  4),
        ('IN-04',  'Indoor',  4),
        ('IN-05',  'Indoor',  6),
        ('IN-06',  'Indoor',  8),
        ('OUT-01', 'Outdoor', 2),
        ('OUT-02', 'Outdoor', 4),
        ('OUT-03', 'Outdoor', 4),
        ('OUT-04', 'Outdoor', 6),
        ('OUT-05', 'Outdoor', 6),
        ('OUT-06', 'Outdoor', 8)
) AS v(table_code, area_name, capacity)
JOIN public.dining_areas a ON a.area_name = v.area_name
ON CONFLICT (table_code) DO NOTHING;

-- 5. Menu Categories
INSERT INTO public.menu_categories (category_name, display_order, is_active)
VALUES
    ('Starters',          1, true),
    ('BBQ & Karahi',      2, true),
    ('Biryani & Rice',    3, true),
    ('Desserts & Drinks', 4, true)
ON CONFLICT (category_name) DO NOTHING;

-- 6. Menu Items (guarded with WHERE NOT EXISTS since item_name has no UNIQUE constraint)
INSERT INTO public.menu_items (category_id, item_name, description, price, image_url, is_available)
SELECT c.category_id, v.item_name, v.description, v.price, v.image_url, true
FROM (
    VALUES
        ('Starters',          'Lahori Fish Finger',           'Crispy spiced river fish served with tamarind chutney',                   950.00,  '/images/dishes/lahori-fish-finger.jpg'),
        ('BBQ & Karahi',      'Chicken Malai Boti',           'Creamy charcoal-grilled boneless chicken cubes',                          1100.00, '/images/dishes/chicken-malai-boti.jpg'),
        ('BBQ & Karahi',      'Mutton Shinwari Karahi (Half)','Traditional wok-cooked mutton with fresh tomatoes and green chilies',     2400.00, '/images/dishes/mutton-shinwari-karahi.jpg'),
        ('BBQ & Karahi',      'Chicken Makhni Handi',         'Rich butter and tomato gravy with tender boneless chicken',               1650.00, '/images/dishes/chicken-makhni-handi.jpg'),
        ('Biryani & Rice',    'Chicken Dum Biryani',          'Aromatic basmati rice layered with spiced chicken and saffron',           850.00,  '/images/dishes/chicken-dum-biryani.jpg'),
        ('Desserts & Drinks', 'Shahi Tukray',                 'Classic Mughlai bread pudding with rabri, saffron, and pistachios',       550.00,  '/images/dishes/shahi-tukray.jpg'),
        ('Desserts & Drinks', 'Mint Margarita',               'Refreshing blended mint, lime, and chilled soda',                         350.00,  '/images/dishes/mint-margarita.jpg')
) AS v(category_name, item_name, description, price, image_url)
JOIN public.menu_categories c ON c.category_name = v.category_name
WHERE NOT EXISTS (
    SELECT 1 FROM public.menu_items m WHERE m.item_name = v.item_name
);

COMMIT;
