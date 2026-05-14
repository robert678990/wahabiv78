import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Plus, Power, RefreshCw, LogOut, Users, Building2, Calendar, AlertCircle, CheckCircle, XCircle, Loader2, Eye, EyeOff } from 'lucide-react';
import { cn } from './lib/utils';
import { hashPassword } from './lib/utils';
import { toast } from 'sonner';
import { Toaster } from 'sonner';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export default function SuperAdmin() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tenants, setTenants] = useState<any[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTenant, setNewTenant] = useState({
    name: '', code: '', adminUsername: 'admin', adminPassword: '', months: 1
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const hash = await hashPassword(password);
      const { data, error } = await supabase
        .from('super_admins')
        .select('*')
        .eq('username', username)
        .eq('password_hash', hash)
        .single();
      if (error || !data) { toast.error('بيانات غير صحيحة'); return; }
      setIsLoggedIn(true);
      fetchTenants();
    } finally { setLoading(false); }
  };

  const fetchTenants = async () => {
    const { data } = await supabase.from('tenants').select('*').order('created_at', { ascending: false });
    if (data) setTenants(data);
  };

  const toggleTenant = async (id: string, current: boolean) => {
    await supabase.from('tenants').update({ is_active: !current }).eq('id', id);
    fetchTenants();
    toast.success(current ? 'تم إيقاف الكليان' : 'تم تفعيل الكليان');
  };

  const renewTenant = async (id: string, currentEnd: string, months: number) => {
    const base = new Date(currentEnd) > new Date() ? new Date(currentEnd) : new Date();
    base.setMonth(base.getMonth() + months);
    await supabase.from('tenants').update({ subscription_end_date: base.toISOString(), is_active: true }).eq('id', id);
    fetchTenants();
    toast.success(`تم تجديد الاشتراك ${months === 12 ? 'سنة' : months + ' شهر'}`);
  };

  const addTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + newTenant.months);

      const { data: tenant, error } = await supabase.from('tenants').insert({
        name: newTenant.name,
        code: newTenant.code.toLowerCase().trim(),
        is_active: true,
        subscription_end_date: endDate.toISOString()
      }).select().single();

      if (error) { toast.error('خطأ: ' + error.message); return; }

      const hash = await hashPassword(newTenant.adminPassword);
      await supabase.from('tenant_users').insert({
        tenant_id: tenant.id,
        username: newTenant.adminUsername,
        password_hash: hash,
        name: 'مدير',
        role: 'admin'
      });

      toast.success('تم إضافة الكليان بنجاح! 🎉');
      setShowAddModal(false);
      setNewTenant({ name: '', code: '', adminUsername: 'admin', adminPassword: '', months: 1 });
      fetchTenants();
    } finally { setLoading(false); }
  };

  const getStatus = (t: any) => {
    if (!t.is_active) return { label: 'موقوف', color: 'text-slate-500', icon: XCircle };
    if (new Date(t.subscription_end_date) < new Date()) return { label: 'منتهي', color: 'text-rose-500', icon: AlertCircle };
    const daysLeft = Math.ceil((new Date(t.subscription_end_date).getTime() - new Date().getTime()) / (1000 * 3600 * 24));
    if (daysLeft <= 7) return { label: `${daysLeft} أيام`, color: 'text-amber-500', icon: AlertCircle };
    return { label: 'نشط', color: 'text-emerald-500', icon: CheckCircle };
  };

  if (!isLoggedIn) return (
    <div className="h-screen w-full flex items-center justify-center bg-slate-900" dir="rtl">
      <Toaster position="top-center" richColors />
      <div className="bg-white/10 backdrop-blur-xl p-10 rounded-3xl border border-white/20 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-2xl shadow-indigo-500/30">
            <Building2 className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-black text-white">Super Admin</h1>
          <p className="text-slate-400 mt-1">لوحة إدارة الكليانات</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <input value={username} onChange={e => setUsername(e.target.value)} placeholder="اسم المستخدم"
            className="w-full bg-white/10 border border-white/20 rounded-2xl px-4 py-3 text-white placeholder-slate-400 outline-none focus:border-indigo-400" />
          <div className="relative">
            <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="كلمة المرور"
              className="w-full bg-white/10 border border-white/20 rounded-2xl px-4 py-3 text-white placeholder-slate-400 outline-none focus:border-indigo-400" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          <button type="submit" disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-3 rounded-2xl transition-colors flex items-center justify-center gap-2">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'دخول'}
          </button>
        </form>
      </div>
    </div>
  );

  const active = tenants.filter(t => t.is_active && new Date(t.subscription_end_date) > new Date()).length;
  const expired = tenants.filter(t => new Date(t.subscription_end_date) < new Date()).length;
  const stopped = tenants.filter(t => !t.is_active).length;

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <Toaster position="top-center" richColors />
      <div className="bg-slate-900 text-white px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Building2 className="w-8 h-8 text-indigo-400" />
          <div>
            <h1 className="text-xl font-black">Super Admin — العروسي</h1>
            <p className="text-slate-400 text-xs">إدارة الكليانات</p>
          </div>
        </div>
        <button onClick={() => setIsLoggedIn(false)} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
          <LogOut className="w-5 h-5" /> خروج
        </button>
      </div>

      <div className="p-8 space-y-8">
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: 'إجمالي الكليانات', value: tenants.length, color: 'bg-indigo-500', icon: Users },
            { label: 'نشطين', value: active, color: 'bg-emerald-500', icon: CheckCircle },
            { label: 'منتهي الاشتراك', value: expired, color: 'bg-rose-500', icon: AlertCircle },
            { label: 'موقوفين', value: stopped, color: 'bg-slate-500', icon: XCircle },
          ].map((s, i) => (
            <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
              <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center mb-4", s.color)}>
                <s.icon className="w-6 h-6 text-white" />
              </div>
              <div className="text-3xl font-black text-slate-800">{s.value}</div>
              <div className="text-slate-500 font-bold mt-1">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-xl font-black text-slate-800">قائمة الكليانات</h2>
            <div className="flex gap-3">
              <button onClick={fetchTenants} className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                <RefreshCw className="w-4 h-4" /> تحديث
              </button>
              <button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-500 transition-colors">
                <Plus className="w-4 h-4" /> كليان جديد
              </button>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {tenants.map(t => {
              const status = getStatus(t);
              return (
                <div key={t.id} className="p-6 flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center font-black text-indigo-600 text-lg">
                    {t.name[0]}
                  </div>
                  <div className="flex-1">
                    <div className="font-black text-slate-800 text-lg">{t.name}</div>
                    <div className="text-slate-400 text-sm font-bold font-mono">كود: {t.code}</div>
                  </div>
                  <div className={cn("flex items-center gap-1 font-bold text-sm", status.color)}>
                    <status.icon className="w-4 h-4" /> {status.label}
                  </div>
                  <div className="flex items-center gap-1 text-slate-500 font-bold text-sm">
                    <Calendar className="w-4 h-4" />
                    {new Date(t.subscription_end_date).toLocaleDateString('ar-MA')}
                  </div>
                  <div className="flex gap-2">
                    {[1, 3, 12].map(m => (
                      <button key={m} onClick={() => renewTenant(t.id, t.subscription_end_date, m)}
                        className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-lg font-bold text-sm hover:bg-emerald-100 transition-colors">
                        +{m === 12 ? 'سنة' : `${m}ش`}
                      </button>
                    ))}
                    <button onClick={() => toggleTenant(t.id, t.is_active)}
                      className={cn("p-2 rounded-xl transition-colors", t.is_active ? "bg-rose-50 text-rose-500 hover:bg-rose-100" : "bg-emerald-50 text-emerald-500 hover:bg-emerald-100")}>
                      <Power className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
            {tenants.length === 0 && (
              <div className="p-12 text-center text-slate-400 font-bold">ما كاين حتى كليان بعد — زيد أول واحد! 🚀</div>
            )}
          </div>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" dir="rtl">
          <div className="bg-white rounded-3xl p-8 w-full max-w-md">
            <h2 className="text-2xl font-black text-slate-800 mb-6">إضافة كليان جديد</h2>
            <form onSubmit={addTenant} className="space-y-4">
              <div>
                <label className="text-sm font-black text-slate-500 mb-1 block">اسم المتجر</label>
                <input value={newTenant.name} onChange={e => setNewTenant({...newTenant, name: e.target.value})} required
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-indigo-400" placeholder="محل الحسن" />
              </div>
              <div>
                <label className="text-sm font-black text-slate-500 mb-1 block">الكود الفريد</label>
                <input value={newTenant.code} onChange={e => setNewTenant({...newTenant, code: e.target.value})} required
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-indigo-400 font-mono" placeholder="hassan-shop" dir="ltr" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-black text-slate-500 mb-1 block">username المدير</label>
                  <input value={newTenant.adminUsername} onChange={e => setNewTenant({...newTenant, adminUsername: e.target.value})} required
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-indigo-400" dir="ltr" />
                </div>
                <div>
                  <label className="text-sm font-black text-slate-500 mb-1 block">كلمة المرور</label>
                  <input type="password" value={newTenant.adminPassword} onChange={e => setNewTenant({...newTenant, adminPassword: e.target.value})} required
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-indigo-400" dir="ltr" />
                </div>
              </div>
              <div>
                <label className="text-sm font-black text-slate-500 mb-1 block">مدة الاشتراك</label>
                <select value={newTenant.months} onChange={e => setNewTenant({...newTenant, months: Number(e.target.value)})}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-indigo-400">
                  <option value={1}>شهر واحد</option>
                  <option value={3}>3 أشهر</option>
                  <option value={6}>6 أشهر</option>
                  <option value={12}>سنة كاملة</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowAddModal(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-2xl font-black hover:bg-slate-200 transition-colors">إلغاء</button>
                <button type="submit" disabled={loading}
                  className="flex-1 py-3 bg-indigo-600 text-white rounded-2xl font-black hover:bg-indigo-500 transition-colors flex items-center justify-center gap-2">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Plus className="w-5 h-5" /> إضافة</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
