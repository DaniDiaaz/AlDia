-- Estructura de la base de datos de AlDía.
--
-- Sirve para crear las tablas en una base de datos nueva. No contiene datos ni borra nada:
-- las tablas que ya existan se dejan como están.

SET client_encoding = 'UTF8';

BEGIN;

-- Categorías y subcategorías.
CREATE TABLE IF NOT EXISTS public.categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(10) NOT NULL,
    color VARCHAR(7) NOT NULL DEFAULT '#64748b',
    icon VARCHAR(50),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    parent_id INTEGER,
    CONSTRAINT categories_type_check CHECK (type IN ('income', 'expense')),
    CONSTRAINT unique_category_name_type UNIQUE (name, type),
    CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id)
        REFERENCES public.categories (id) ON DELETE RESTRICT
);

-- Ingresos y gastos.
CREATE TABLE IF NOT EXISTS public.transactions (
    id SERIAL PRIMARY KEY,
    type VARCHAR(10) NOT NULL,
    description VARCHAR(255) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    category_id INTEGER NOT NULL,
    transaction_date DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT transactions_amount_check CHECK (amount > 0),
    CONSTRAINT transactions_type_check CHECK (type IN ('income', 'expense')),
    CONSTRAINT transactions_category_id_fkey FOREIGN KEY (category_id)
        REFERENCES public.categories (id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_transactions_category ON public.transactions (category_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.transactions (transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON public.transactions (type);

-- Presupuestos mensuales. El mes se guarda siempre como su primer día.
CREATE TABLE IF NOT EXISTS public.budgets (
    id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL,
    budget_month DATE NOT NULL,
    monthly_limit NUMERIC(12, 2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT budgets_budget_month_check CHECK (EXTRACT(DAY FROM budget_month) = 1),
    CONSTRAINT budgets_monthly_limit_check CHECK (monthly_limit > 0),
    CONSTRAINT unique_category_budget_month UNIQUE (category_id, budget_month),
    CONSTRAINT budgets_category_id_fkey FOREIGN KEY (category_id)
        REFERENCES public.categories (id) ON DELETE RESTRICT
);

-- Contraseña de administrador (una sola fila con id = 1). Si está vacía, el servidor la crea
-- en el primer inicio de sesión a partir de ADMIN_PASSWORD_HASH.
CREATE TABLE IF NOT EXISTS public.admin_credentials (
    id INTEGER PRIMARY KEY,
    password_hash TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

COMMIT;
