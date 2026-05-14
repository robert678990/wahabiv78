import React, { useState, useEffect } from 'react';
import POS from './components/POS';
import Inventory from './components/Inventory';
import Customers from './components/Customers';
import Queries from './components/Queries';
import Suppliers from './components/Suppliers';
import Expenses from './components/Expenses';
import Box from './components/Box';
import SalesHistory from './components/SalesHistory';
import Settings from './components/Settings';
import AdvancedProcessing from './components/AdvancedProcessing';
import Sidebar from './components/Sidebar';
import SuperAdmin from './SuperAdmin';
import { Loader2, Building2, ShoppingCart, Package, Users, BarChart2, Truck, DollarSign, Archive, History, Settings as SettingsIcon, Zap } from 'lucide-react';
import { hashPassword } from './lib/utils';
import { NotificationProvider } from './contexts/NotificationContext';
import { Toaster, toast } from 'sonner';
import { supabase, setTenantId, clearTenantId } from './lib/supabaseClient';

type Tab = 'home' | 'pos' | 'inventory' | 'customers' | 'reports' | 'suppliers' | 'expenses' | 'box' | 'sales_history' | 'settings' | 'advanced';
type LoginStep = 'tenant' | 'user';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loginStep, setLoginStep] = useState<LoginStep>('tenant');
  const [tenantCode, setTenantCode] = useState('');
  const [tenantInfo, setTenantInfo] = useState<any>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (window.location.pathname === '/super-admin') {
    return <SuperAdmin />;
  }

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem('pos_user');
      const savedTenant = localStorage.getItem('pos_tenant');
      if (savedUser && savedTenant) {
        const tenant = JSON.parse(savedTenant);
        setTenantId(tenant.tenantId);
        setUser(JSON.parse(savedUser));
        setTenantInfo(tenant);
      }
    } catch (error) {
      console.error('Session restore error:', error);
      localStorage.removeItem('pos_user');
      localStorage.removeItem('pos_tenant');
      localStorage.removeItem('tenant_id');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleTenantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    try {
      const { data, error } = await supabase
        .from('tenants')
        .select('*')
        .eq('code', tenantCode.trim().toLowerCase())
        .single();

      if (error || !data) { toast.error('كود المتجر غير صحيح'); return; }
      if (!data.is_active) { toast.error('هاد المتجر موقوف'); return; }
      if (new Date(data.subscription_end_date) < new Date()) { toast.error('انتهى الاشتراك'); return; }

      setTenantInfo({ tenantId: data.id, tenantName: data.name, code: data.code });
      setTenantId(data.id);
      setLoginStep('user');
    } catch { toast.error('خطأ في الاتصال'); }
    finally { setIsLoggingIn(false); }
  };

  const handleUserLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    try {
      const hash = await hashPassword(password);
      const { data, error } = await supabase
        .from('tenant_users')
        .select('*')
        .eq('tenant_id', tenantInfo.tenantId)
        .eq('username', username.trim())
        .eq('password_hash', hash)
        .single();

      if (error || !data) { toast.error('اسم المستخدم أو كلمة المرور غير صحيحة'); return; }

      const loggedUser = { username: username.trim(), name: data.name, role: data.role };
      setUser(loggedUser);
      localStorage.setItem('pos_user', JSON.stringify(loggedUser));
      localStorage.setItem('pos_tenant', JSON.stringify(tenantInfo));
      toast.success(`مرحباً ${data.name}!`);
    } catch { toast.error('خطأ في تسجيل الدخول'); }
    finally { setIsLoggingIn(false); }
  };

  const handleLogout = () => {
    localStorage.removeItem('pos_user');
    localStorage.removeItem('pos_tenant');
    clearTenantId();
    setUser(null);
    setTenantInfo(null);
    setLoginStep('tenant');
    setTenantCode('');
    setUsername('');
    setPassword('');
    setActiveTab('home');
  };

  if (loading) return (
    <div className="h-screen w-full flex items-center justify-center bg-slate-50">
      <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
    </div>
  );

  if (!user) return (
    <div className="h-screen w-full flex items-center justify-center bg-slate-900 overflow-hidden relative" dir="rtl">
      <div className="absolute inset-0 opacity-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500 rounded-full blur-[120px]"></div>
      </div>
      <div className="bg-white/10 backdrop-blur-2xl p-10 rounded-[50px] border border-white/20 shadow-2xl w-full max-w-md text-center relative z-10">
        <div className="bg-indigo-600 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-indigo-500/30">
          <Building2 className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-4xl font-black text-white mb-1">العروسي</h1>
        <p className="text-slate-400 font-bold mb-8">نظام إدارة المبيعات والمخزون</p>

        {loginStep === 'tenant' ? (
          <form onSubmit={handleTenantSubmit} className="space-y-4 text-right">
            <div>
              <label className="text-slate-300 font-bold text-sm block mb-1">كود المتجر</label>
              <input value={tenantCode} onChange={e => setTenantCode(e.target.value)}
                placeholder="مثال: hassan-shop" required dir="ltr"
                className="w-full bg-white/10 border border-white/20 rounded-2xl px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-indigo-400 text-center font-mono text-lg" />
            </div>
            <button type="submit" disabled={isLoggingIn}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-2xl transition-colors flex items-center justify-center gap-2">
              {isLoggingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : 'متابعة →'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleUserLogin} className="space-y-4 text-right">
            <div className="bg-emerald-500/20 border border-emerald-500/30 rounded-2xl p-3 text-center">
              <p className="text-emerald-300 font-black text-lg">{tenantInfo?.tenantName}</p>
              <button type="button" onClick={() => setLoginStep('tenant')} className="text-slate-400 text-xs hover:text-white mt-1">تغيير المتجر</button>
            </div>
            <div>
              <label className="text-slate-300 font-bold text-sm block mb-1">اسم المستخدم</label>
              <input value={username} onChange={e => setUsername(e.target.value)} required dir="ltr"
                className="w-full bg-white/10 border border-white/20 rounded-2xl px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-indigo-400" />
            </div>
            <div className="relative">
              <label className="text-slate-300 font-bold text-sm block mb-1">كلمة المرور</label>
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required dir="ltr"
                className="w-full bg-white/10 border border-white/20 rounded-2xl px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-indigo-400 pr-12" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute left-3 top-9 text-slate-400 text-lg">
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
            <button type="submit" disabled={isLoggingIn}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-2xl transition-colors flex items-center justify-center gap-2">
              {isLoggingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : 'دخول'}
            </button>
          </form>
        )}
      </div>
      <Toaster position="top-center" richColors />
    </div>
  );

  const menuItems = [
    { id: 'home', label: 'الرئيسية', icon: Building2 },
    { id: 'pos', label: 'نقطة البيع', icon: ShoppingCart },
    { id: 'inventory', label: 'المخزون', icon: Package },
    { id: 'customers', label: 'العملاء', icon: Users },
    { id: 'reports', label: 'التقارير', icon: BarChart2 },
    { id: 'suppliers', label: 'الموردين', icon: Truck },
    { id: 'expenses', label: 'المصروفات', icon: DollarSign },
    { id: 'box', label: 'الصندوق', icon: Archive },
    { id: 'sales_history', label: 'سجل المبيعات', icon: History },
    { id: 'advanced', label: 'عمليات متقدمة', icon: Zap },
    { id: 'settings', label: 'الإعدادات', icon: SettingsIcon },
  ];

  return (
    <NotificationProvider>
      <Toaster position="top-center" richColors />
      <div className="h-screen w-full flex overflow-hidden bg-slate-100" dir="rtl">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          user={user}
          onLogout={handleLogout}
          onClose={() => setIsSidebarOpen(false)}
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
          tenantName={tenantInfo?.tenantName}
          menuItems={menuItems}
        />
        <main className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-auto">
            {activeTab === 'home' && (
              <div className="p-8 h-full flex items-center justify-center" dir="rtl">
                <div className="text-center">
                  <div className="w-24 h-24 bg-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-indigo-500/30">
                    <Building2 className="w-12 h-12 text-white" />
                  </div>
                  <h1 className="text-4xl font-black text-slate-800 mb-2">{tenantInfo?.tenantName || 'العروسي'}</h1>
                  <p className="text-slate-400 font-bold">مرحباً، {user.name} 👋</p>
                </div>
              </div>
            )}
            {activeTab === 'pos' && <POS />}
            {activeTab === 'inventory' && <Inventory />}
            {activeTab === 'customers' && <Customers />}
            {activeTab === 'reports' && <Queries />}
            {activeTab === 'suppliers' && <Suppliers />}
            {activeTab === 'expenses' && <Expenses />}
            {activeTab === 'box' && <Box />}
            {activeTab === 'sales_history' && <SalesHistory />}
            {activeTab === 'settings' && <Settings user={user} />}
            {activeTab === 'advanced' && <AdvancedProcessing />}
          </div>
        </main>
      </div>
    </NotificationProvider>
  );
}
