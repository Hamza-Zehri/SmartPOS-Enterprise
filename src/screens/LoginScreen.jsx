import { useState, useRef, useEffect } from 'react';
import { Store, Lock, KeyRound } from 'lucide-react';
import api from '../utils/api';
import useAuthStore from '../store/authStore';
import { Btn, Alert } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function LoginScreen({ onLogin }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);
  const inputRef = useRef(null);
  const { login } = useAuthStore();

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 300);
  }, []);

  const handleLogin = async (e) => {
    e?.preventDefault();
    if (!password.trim()) { setError('Please enter your password'); return; }
    setLoading(true); setError('');
    try {
      const res = await api.post('/auth/login-password', { password });
      if (res.data.success) {
        login(res.data.data.user, res.data.data.token);
        toast.success(`Welcome back, ${res.data.data.user.name}!`);
        onLogin();
      }
    } catch (e) {
      setError(e.response?.data?.error || 'Incorrect password. Please try again.');
      setPassword('');
      inputRef.current?.focus();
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
          <p className="text-blue-200/70 text-lg mb-2">Pakistan's complete POS &amp; business management</p>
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
          {/* Logo */}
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
          <p className="text-slate-500 text-sm mb-8">Enter your password to sign in</p>

          <form onSubmit={handleLogin} className="flex flex-col gap-5">
            {error && <Alert type="danger">{error}</Alert>}

            {/* Password-only field */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  ref={inputRef}
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-12 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                  tabIndex={-1}
                >
                  <KeyRound className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Each staff account has a unique password — the system will identify you automatically.
              </p>
            </div>

            <Btn
              type="submit"
              loading={loading}
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg shadow-blue-500/25 mt-1"
            >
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
