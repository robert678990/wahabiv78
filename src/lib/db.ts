/**
 * Supabase wrapper that mimics Firestore API
 * Allows components to work with Supabase without changing their code
 */
import { supabase, getTenantId } from './supabaseClient';

// Timestamp equivalent
export const serverTimestamp = () => new Date().toISOString();
export class Timestamp {
  static now() { return { toDate: () => new Date() }; }
  static fromDate(d: Date) { return { toDate: () => d }; }
}

// Convert Supabase data to Firestore-like format
function toDoc(data: any, tableName?: string) {
  if (!data) return null;
  const docId = data.id;
  return {
    id: docId,
    ref: { id: docId, parent: { id: tableName || 'unknown' } },
    data: () => {
      const { id, tenant_id, created_at, updated_at, ...rest } = data;
      // Convert snake_case to camelCase
      const converted = convertKeys(rest);
      // Also add id back for convenience
      converted.id = docId;
      return converted;
    },
    exists: () => true,
    get: (field: string) => {
      const d = data;
      return d[field] ?? d[toSnakeCase ? field : field];
    }
  };
}

function convertKeys(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(convertKeys);
  
  const result: any = {};
  for (const key of Object.keys(obj)) {
    const camel = key.replace(/_([a-z])/g, (_, l) => l.toUpperCase());
    result[camel] = convertKeys(obj[key]);
  }
  return result;
}

function toSnakeCase(key: string): string {
  return key.replace(/([A-Z])/g, '_$1').toLowerCase();
}

function convertToSnake(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(convertToSnake);
  
  const result: any = {};
  for (const key of Object.keys(obj)) {
    const snake = toSnakeCase(key);
    let val = obj[key];
    // Handle Firestore Timestamp-like objects
    if (val && typeof val === 'object' && val.toDate) {
      val = val.toDate().toISOString();
    }
    result[snake] = convertToSnake(val);
  }
  return result;
}

// Query builder
class Query {
  private _table: string;
  private _filters: any[] = [];
  private _orderBy: any[] = [];
  private _limit: number | null = null;
  private _tenantId: string;

  constructor(table: string) {
    this._table = table;
    this._tenantId = getTenantId();
  }

  where(field: string, op: string, value: any) {
    this._filters.push({ field: toSnakeCase(field), op, value });
    return this;
  }

  orderBy(field: string, direction: 'asc' | 'desc' = 'asc') {
    this._orderBy.push({ field: toSnakeCase(field), direction });
    return this;
  }

  limit(n: number) {
    this._limit = n;
    return this;
  }

  async get() {
    let q = supabase.from(this._table).select('*').eq('tenant_id', this._tenantId);

    for (const f of this._filters) {
      if (f.op === '==') q = q.eq(f.field, f.value);
      else if (f.op === '>') q = q.gt(f.field, f.value);
      else if (f.op === '<') q = q.lt(f.field, f.value);
      else if (f.op === '>=') q = q.gte(f.field, f.value);
      else if (f.op === '<=') q = q.lte(f.field, f.value);
      else if (f.op === '!=') q = q.neq(f.field, f.value);
      else if (f.op === 'in') q = q.in(f.field, f.value);
    }

    for (const o of this._orderBy) {
      q = q.order(o.field, { ascending: o.direction === 'asc' });
    }

    if (this._limit) q = q.limit(this._limit);

    const { data, error } = await q;
    if (error) throw error;

    return {
      docs: (data || []).map((d: any) => toDoc(d, this._table)),
      empty: !data || data.length === 0,
      forEach: (cb: any) => (data || []).map((d: any) => toDoc(d, this._table)).forEach(cb),
      size: (data || []).length
    };
  }

  get table() { return this._table; }

  onSnapshot(callback: (snapshot: any) => void) {
    // Initial fetch
    this.get().then(snapshot => callback(snapshot)).catch(console.error);

    // Listen to manual refresh events
    const handleDbChange = (e: any) => {
      if (e.detail?.table === this._table) {
        this.get().then(snapshot => callback(snapshot)).catch(console.error);
      }
    };
    window.addEventListener('db-change', handleDbChange);

    // Real-time subscription via Supabase
    const channelName = `${this._table}_${this._tenantId}_${Math.random().toString(36).substr(2,9)}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes' as any, {
        event: '*',
        schema: 'public',
        table: this._table,
        filter: `tenant_id=eq.${this._tenantId}`
      }, () => {
        this.get().then(snapshot => callback(snapshot)).catch(console.error);
      })
      .subscribe();

    return () => {
      window.removeEventListener('db-change', handleDbChange);
      supabase.removeChannel(channel);
    };
  }
}

// Collection reference
class CollectionRef {
  constructor(public table: string) {}

  doc(id?: string) {
    return new DocRef(this.table, id);
  }
}

// Document reference
class DocRef {
  constructor(public table: string, public id?: string) {}

  async get() {
    if (!this.id) return { exists: () => false, data: () => null };
    try {
      // settings table has composite PK (tenant_id, id)
      let q = supabase.from(this.table).select('*');
      if (this.table === 'settings') {
        q = q.eq('id', this.id).eq('tenant_id', getTenantId());
      } else {
        q = q.eq('id', this.id).eq('tenant_id', getTenantId());
      }
      const { data, error } = await q.maybeSingle();
      if (error) { console.error(`DocRef.get error [${this.table}]:`, error.message); return { exists: () => false, data: () => null }; }
      return toDoc(data) || { exists: () => false, data: () => null };
    } catch(e) { return { exists: () => false, data: () => null }; }
  }

  onSnapshot(callback: (doc: any) => void) {
    this.get().then(doc => callback(doc));
    const channel = supabase
      .channel(`${this.table}_${this.id}_${Math.random().toString(36).substr(2,9)}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: this.table,
        filter: this.id ? `id=eq.${this.id}` : `tenant_id=eq.${getTenantId()}`
      }, () => {
        this.get().then(doc => callback(doc));
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  }
}

// Main db object - mimics Firestore
export const db = {
  collection: (name: string) => new CollectionRef(name),
};

// Firestore-like functions
// Tables that have timestamp column
const TABLES_WITH_TIMESTAMP = ['sales', 'purchases', 'expenses', 'transactions', 
  'supplier_transactions', 'box_transactions', 'logs', 'sales_returns', 
  'purchase_returns', 'damaged_products_log'];

export async function addDoc(ref: CollectionRef, data: any): Promise<{ id: string }> {
  const snakeData = convertToSnake(data);
  const { timestamp, serverTimestamp: _st, ...cleanData } = snakeData;
  
  const hasTimestamp = TABLES_WITH_TIMESTAMP.includes(ref.table);
  
  // Convert empty strings to null for date/uuid fields
  const sanitizedData = Object.fromEntries(
    Object.entries(cleanData).map(([k, v]) => {
      // Date fields: convert "" to null
      if (v === '' && (k.includes('date') || k.includes('_at') || k.includes('_id') && k !== 'tenant_id')) {
        return [k, null];
      }
      // Also handle nested objects (like batches)
      if (Array.isArray(v)) {
        return [k, v.map((item: any) => {
          if (typeof item === 'object' && item !== null) {
            return Object.fromEntries(
              Object.entries(item).map(([ik, iv]) => {
                if (iv === '' && ik.includes('date')) return [ik, null];
                if (typeof iv === 'object' && iv !== null && !Array.isArray(iv) && Object.keys(iv).length === 0) return [ik, null];
                return [ik, iv];
              })
            );
          }
          return item;
        })];
      }
      return [k, v];
    })
  );

  // Remove updated_at from inserts (only for updates)
  const { updated_at: _uat, ...cleanForInsert } = sanitizedData;
  
  const insertData: any = {
    ...cleanForInsert,
    tenant_id: getTenantId(),
    created_at: new Date().toISOString()
  };
  
  if (hasTimestamp && timestamp) {
    insertData.timestamp = timestamp;
  } else if (hasTimestamp) {
    insertData.timestamp = new Date().toISOString();
  }

  const { data: result, error } = await supabase
    .from(ref.table)
    .insert(insertData)
    .select()
    .single();

  if (error) {
    console.error(`❌ addDoc error on table [${ref.table}]:`, error.message, error.details, error.hint);
    console.error('Data sent:', JSON.stringify(insertData, null, 2));
    // Show toast if available
    try { (window as any).__toast?.error?.(`خطأ في حفظ البيانات: ${error.message}`); } catch(e) {}
    throw new Error(`خطأ في حفظ البيانات: ${error.message}`);
  }
  // Trigger manual refresh event for components listening
  window.dispatchEvent(new CustomEvent('db-change', { detail: { table: ref.table } }));
  return { id: result.id };
}

export async function setDoc(ref: DocRef, data: any, options?: any): Promise<void> {
  const snakeData = convertToSnake(data);
  const insertData = {
    ...snakeData,
    id: ref.id,
    tenant_id: getTenantId(),
    updated_at: new Date().toISOString()
  };

  if (options?.merge) {
    const { error } = await supabase.from(ref.table).upsert(insertData);
    if (error) throw error;
  } else {
    const { error } = await supabase.from(ref.table).upsert(insertData);
    if (error) throw error;
  }
}

const TABLES_WITH_UPDATED_AT = ['settings', 'categories'];

export async function updateDoc(ref: DocRef, data: any): Promise<void> {
  const snakeData = convertToSnake(data);
  const updateData: any = { ...snakeData };
  if (TABLES_WITH_UPDATED_AT.includes(ref.table)) {
    updateData.updated_at = new Date().toISOString();
  }
  const { error } = await supabase
    .from(ref.table)
    .update(updateData)
    .eq('id', ref.id!)
    .eq('tenant_id', getTenantId());
  if (error) throw error;
}

export async function deleteDoc(ref: DocRef): Promise<void> {
  const { error } = await supabase
    .from(ref.table)
    .delete()
    .eq('id', ref.id!)
    .eq('tenant_id', getTenantId());
  if (error) throw error;
}

export async function getDocs(q: Query | CollectionRef) {
  if (q instanceof CollectionRef) {
    const query = new Query(q.table);
    return query.get();
  }
  return (q as Query).get();
}

export async function getDoc(ref: DocRef) {
  return ref.get();
}

export function onSnapshot(ref: DocRef | Query | CollectionRef, callback: (data: any) => void) {
  if (ref instanceof DocRef) return ref.onSnapshot(callback);
  if (ref instanceof Query) return ref.onSnapshot(callback);
  // CollectionRef
  const q = new Query((ref as CollectionRef).table);
  return q.onSnapshot(callback);
}

export function collection(db: any, name: string): CollectionRef {
  return new CollectionRef(name);
}

export function doc(dbOrRef: any, tableOrId?: string, id?: string): DocRef {
  if (typeof tableOrId === 'string' && id) {
    return new DocRef(tableOrId, id);
  }
  if (dbOrRef instanceof CollectionRef) {
    return new DocRef(dbOrRef.table, tableOrId);
  }
  return new DocRef(tableOrId || '', id);
}

export function query(ref: CollectionRef | Query, ...constraints: any[]): Query {
  const q = ref instanceof CollectionRef ? new Query(ref.table) : ref;
  for (const c of constraints) {
    if (c.type === 'where') q.where(c.field, c.op, c.value);
    else if (c.type === 'orderBy') q.orderBy(c.field, c.direction);
    else if (c.type === 'limit') q.limit(c.n);
  }
  return q;
}

export function where(field: string, op: string, value: any) {
  return { type: 'where', field, op, value };
}

export function orderBy(field: string, direction: 'asc' | 'desc' = 'asc') {
  return { type: 'orderBy', field, direction };
}

export function limit(n: number) {
  return { type: 'limit', n };
}

export function increment(n: number) {
  return { __increment: n };
}

export async function runTransaction(db: any, fn: (t: any) => Promise<void>) {
  // Simplified transaction
  const transaction = {
    get: async (ref: DocRef) => ref.get(),
    set: async (ref: DocRef, data: any) => setDoc(ref, data),
    update: async (ref: DocRef, data: any) => updateDoc(ref, data),
    delete: async (ref: DocRef) => deleteDoc(ref),
  };
  await fn(transaction);
}

export function writeBatch(db: any) {
  const ops: any[] = [];
  return {
    set: (ref: DocRef, data: any) => ops.push({ type: 'set', ref, data }),
    update: (ref: DocRef, data: any) => ops.push({ type: 'update', ref, data }),
    delete: (ref: DocRef) => ops.push({ type: 'delete', ref }),
    commit: async () => {
      for (const op of ops) {
        if (op.type === 'set') await setDoc(op.ref, op.data);
        else if (op.type === 'update') await updateDoc(op.ref, op.data);
        else if (op.type === 'delete') await deleteDoc(op.ref);
      }
    }
  };
}

// Auth compatibility - reads from localStorage session
export const auth = {
  get currentUser() {
    try {
      const saved = localStorage.getItem('pos_user');
      if (!saved) return null;
      const user = JSON.parse(saved);
      return {
        email: user.username || '',
        displayName: user.name || '',
        photoURL: null,
        uid: user.username || ''
      };
    } catch { return null; }
  },
  signOut: () => {
    localStorage.removeItem('pos_user');
    localStorage.removeItem('pos_tenant');
    localStorage.removeItem('tenant_id');
    window.location.reload();
  }
};
