-- Run this in your Supabase project → SQL Editor → New Query

-- 1. Create the invoice tracking table
CREATE TABLE user_invoices (
    user_id       UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    daily_date    DATE        NOT NULL DEFAULT CURRENT_DATE,
    daily_count   INTEGER     NOT NULL DEFAULT 0,
    paid_remaining INTEGER    NOT NULL DEFAULT 0,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Enable Row Level Security
ALTER TABLE user_invoices ENABLE ROW LEVEL SECURITY;

-- 3. RLS policies — each user can only access their own row
CREATE POLICY "Users can read own row"
    ON user_invoices FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own row"
    ON user_invoices FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own row"
    ON user_invoices FOR UPDATE
    USING (auth.uid() = user_id);

-- 4. Site-wide stats counter (public, single row)
CREATE TABLE site_stats (
    id              INTEGER     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    total_invoices  INTEGER     NOT NULL DEFAULT 0
);

INSERT INTO site_stats (id, total_invoices) VALUES (1, 0);

-- Everyone can read the counter
ALTER TABLE site_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read stats"
    ON site_stats FOR SELECT
    USING (true);

-- Only authenticated users can increment
CREATE POLICY "Authenticated users can update stats"
    ON site_stats FOR UPDATE
    USING (auth.role() = 'authenticated');
