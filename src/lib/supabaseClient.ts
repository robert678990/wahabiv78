import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.error('⚠️ Supabase credentials missing! Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co', 
  supabaseKey || 'placeholder'
);

// Current tenant ID - set after login
let currentTenantId: string | null = null;

export function setTenantId(id: string) {
  currentTenantId = id;
  localStorage.setItem('tenant_id', id);
}

export function getTenantId(): string {
  if (currentTenantId) return currentTenantId;
  const saved = localStorage.getItem('tenant_id');
  if (saved) {
    currentTenantId = saved;
    return saved;
  }
  return '';
}

export function clearTenantId() {
  currentTenantId = null;
  localStorage.removeItem('tenant_id');
}

// Helper - get all records for current tenant
export async function tenantQuery(table: string) {
  return supabase
    .from(table)
    .select('*')
    .eq('tenant_id', getTenantId());
}

// Helper - insert with tenant_id
export async function tenantInsert(table: string, data: any) {
  return supabase
    .from(table)
    .insert({ ...data, tenant_id: getTenantId() })
    .select()
    .single();
}

// Helper - update with tenant check
export async function tenantUpdate(table: string, id: string, data: any) {
  return supabase
    .from(table)
    .update(data)
    .eq('id', id)
    .eq('tenant_id', getTenantId());
}

// Helper - delete with tenant check
export async function tenantDelete(table: string, id: string) {
  return supabase
    .from(table)
    .delete()
    .eq('id', id)
    .eq('tenant_id', getTenantId());
}

// Real-time subscription for tenant
export function tenantSubscribe(
  table: string,
  callback: (payload: any) => void
) {
  return supabase
    .channel(`${table}_${getTenantId()}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: table,
        filter: `tenant_id=eq.${getTenantId()}`
      },
      callback
    )
    .subscribe();
}
