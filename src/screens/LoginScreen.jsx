import { useState } from 'react';
import { Store, User, Lock } from 'lucide-react';
import api from '../utils/api';
import useAuthStore from '../store/authStore';
import { Input, Btn, Alert } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuthStore();

  const handleLogin = async (e) => {
    e?.preventDefault();
    if (!username || !password) { setError('Please enter username and password'); return; }
    setLoading(true); setError('');
    try {
      const res = await api.post('/auth/login', { username, password });
      if (res.data.success) {
        login(res.data.data.user, res.data.data.token);
        toast.success(`Welcome back, ${res.data.data.user.name}!`);
        onLogin();
      }
    } catch (e) {
      setError(e.response?.data?.error || 'Login failed. Check credentials.');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 flex">
      {/* Left branding panel */}
      <div className="hidden lg:flex flex-1 flex-col items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/40 via-transparent to-transparent" />
        <div className="relative z-10 text-center max-w-md">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-blue-500/30">
            <Store className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-3">SmartPOS Enterprise</h1>
          <p className="text-blue-200/70 text-lg mb-2">Pakistan's complete POS & business management</p>
          <p className="text-blue-300/60 text-sm mb-10">Rs. · Easypaisa · JazzCash · +92 · GST Ready</p>
          <div className="grid grid-cols-2 gap-4 text-left">
            {[
              { title: 'Lightning Fast Billing', desc: 'Process sales in seconds with barcode scanner' },
              { title: 'Loan / Udhari System', desc: 'Track customer credit the Pakistani way' },
              { title: 'Encrypted Backups', desc: '.shopbackup disaster recovery' },
              { title: 'WhatsApp Invoices', desc: 'Share receipts instantly via WhatsApp' },
            ].map(({ title, desc }) => (
              <div key={title} className="bg-white/5 backdrop-blur rounded-xl p-4 border border-white/10">
                <p className="text-white text-xs font-semibold">{title}</p>
                <p className="text-white/50 text-[10px] mt-0.5">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right login form */}
      <div className="w-full lg:w-[440px] flex items-center justify-center p-8 bg-white dark:bg-slate-900">
        <div className="w-full max-w-sm">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">SmartPOS Enterprise</p>
              <p className="text-[10px] text-slate-400">v1.0.0 · Pakistan Edition</p>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">Welcome back</h2>
          <p className="text-slate-500 text-sm mb-8">Sign in to your dashboard</p>
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            {error && <Alert type="danger">{error}</Alert>}
            <Input label="Username" placeholder="Enter your username" value={username} onChange={setUsername} icon={User} required />
            <Input label="Password" type="password" placeholder="Enter your password" value={password} onChange={setPassword} icon={Lock} required />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 rounded border-slate-300 accent-blue-600" />
                <span className="text-xs text-slate-600 dark:text-slate-400">Remember me</span>
              </label>
            </div>
            <Btn type="submit" loading={loading} className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg shadow-blue-500/25 mt-1">
              Sign In to SmartPOS
            </Btn>
          </form>
          <p className="text-center text-[10px] text-slate-400 mt-6">© 2026 SmartPOS Enterprise · Pakistan</p>
          <p className="text-center text-[10px] text-blue-500/80 font-medium mt-1">Developed by: Engr. Hamza Asad (03357981318)</p>
        </div>
      </div>
    </div>
  );
}
