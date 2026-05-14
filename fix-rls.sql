-- Fix RLS policies to allow proper tenant operations

-- Products
DROP POLICY IF EXISTS tenant_isolation_policy ON products;
CREATE POLICY products_tenant_policy ON products
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Sales
DROP POLICY IF EXISTS tenant_isolation_policy ON sales;
CREATE POLICY sales_tenant_policy ON sales
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Customers
DROP POLICY IF EXISTS tenant_isolation_policy ON customers;
CREATE POLICY customers_tenant_policy ON customers
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Suppliers
DROP POLICY IF EXISTS tenant_isolation_policy ON suppliers;
CREATE POLICY suppliers_tenant_policy ON suppliers
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Expenses
DROP POLICY IF EXISTS tenant_isolation_policy ON expenses;
CREATE POLICY expenses_tenant_policy ON expenses
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Purchases
DROP POLICY IF EXISTS tenant_isolation_policy ON purchases;
CREATE POLICY purchases_tenant_policy ON purchases
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Categories
DROP POLICY IF EXISTS tenant_isolation_policy ON categories;
CREATE POLICY categories_tenant_policy ON categories
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Transactions
DROP POLICY IF EXISTS tenant_isolation_policy ON transactions;
CREATE POLICY transactions_tenant_policy ON transactions
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Supplier Transactions
DROP POLICY IF EXISTS tenant_isolation_policy ON supplier_transactions;
CREATE POLICY supplier_transactions_tenant_policy ON supplier_transactions
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Box Sessions
DROP POLICY IF EXISTS tenant_isolation_policy ON box_sessions;
CREATE POLICY box_sessions_tenant_policy ON box_sessions
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Box Transactions
DROP POLICY IF EXISTS tenant_isolation_policy ON box_transactions;
CREATE POLICY box_transactions_tenant_policy ON box_transactions
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Settings
DROP POLICY IF EXISTS tenant_isolation_policy ON settings;
CREATE POLICY settings_tenant_policy ON settings
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());

-- Logs
DROP POLICY IF EXISTS tenant_isolation_policy ON logs;
CREATE POLICY logs_tenant_policy ON logs
FOR ALL USING (tenant_id = get_tenant_id())
WITH CHECK (tenant_id = get_tenant_id());
