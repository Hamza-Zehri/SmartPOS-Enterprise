import { useState, useEffect, lazy, Suspense } from 'react';
import { LayoutDashboard, ShoppingCart, Package, Tag, Warehouse, Users, CreditCard, Truck, ShoppingBag, RotateCcw, BarChart3, Receipt, DollarSign, UserCheck, ClipboardList, HardDrive, Settings, Store, ChevronLeft, ChevronRight, Bell, Search, Moon, Sun, LogOut, ChevronDown, Clock, Maximize2, Minimize2, Check } from 'lucide-react';
import useAuthStore from '../store/authStore';
import useSettingsStore from '../store/settingsStore';
import api from '../utils/api';
import { cn, Spinner, Modal, Input, Select, Btn, Alert } from '../components/shared/UI';

import toast from 'react-hot-toast';
import { PKR } from '../utils/format';

const screens = {
  
  dashboard: lazy(() => import('./Dashboard')),
  pos: lazy(() => import('./POS')),
  register: lazy(() => import('./Register')),
  products: lazy(() => import('./Products')),
  categories: lazy(() => import('./Categories')),
  inventory: lazy(() => import('./Inventory')),
  customers: lazy(() => import('./Customers')),
  loans: lazy(() => import('./Loans')),
  suppliers: lazy(() => import('./Suppliers')),
  purchases: lazy(() => import('./Purchases')),
  returns: lazy(() => import('./Returns')),
  reports: lazy(() => import('./Reports')),
  expenses: lazy(() => import('./Expenses')),
  income: lazy(() => import('./Income')),
  employees: lazy(() => import('./Employees')),
  audit: lazy(() => import('./AuditLogs')),
  backup: lazy(() => import('./Backup')),
  settings: lazy(() => import('./AppSettings')),
};

const NAV = [
  { id:'dashboard', label:'Dashboard', icon:LayoutDashboard },
  { id:'pos', label:'POS Billing', icon:ShoppingCart },
  { id:'register', label:'End of Sale (X/Y)', icon:Clock },
  null, // divider
  { id:'products', label:'Products', icon:Package },
  { id:'categories', label:'Categories', icon:Tag },
  { id:'inventory', label:'Inventory', icon:Warehouse },
  { id:'purchases', label:'Purchases', icon:ShoppingBag },
  { id:'returns', label:'Returns', icon:RotateCcw },
  null, // divider
  {
    id: 'management',
    label: 'Management',
    icon: Settings,
    subItems: [
      { id:'customers', label:'Customers', icon:Users },
      { id:'loans', label:'Loans / Udhari', icon:CreditCard },
      { id:'suppliers', label:'Suppliers', icon:Truck },
      { id:'reports', label:'Reports & Analytics', icon:BarChart3 },
      { id:'expenses', label:'Expenses', icon:Receipt },
      { id:'income', label:'Income', icon:DollarSign },
      { id:'employees', label:'Employees & Roles', icon:UserCheck },
      { id:'audit', label:'Audit Logs', icon:ClipboardList },
      { id:'backup', label:'Backup & Restore', icon:HardDrive },
      { id:'settings', label:'Settings', icon:Settings },
    ]
  }
];

export default function MainLayout({ onLogout }) {
  const [page, setPage] = useState('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [notifications, setNotifications] = useState(0);
  const [settings, setSettings] = useState(null);
  const { user, logout } = useAuthStore();
  const { dark, setDark } = useSettingsStore();

  // Full screen states
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Management menu state
  const [managementOpen, setManagementOpen] = useState(false);
  const managementIds = ['customers', 'loans', 'suppliers', 'reports', 'expenses', 'income', 'employees', 'audit', 'backup', 'settings'];

  // Quick Loan Collection States
  const [showQuickLoan, setShowQuickLoan] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [quickSearching, setQuickSearching] = useState(false);
  const [quickResults, setQuickResults] = useState([]);
  const [quickCustomer, setQuickCustomer] = useState(null);
  const [loadingLoans, setLoadingLoans] = useState(false);
  const [quickLoans, setQuickLoans] = useState([]);
  const [selectedQuickLoan, setSelectedQuickLoan] = useState(null);
  const [quickAmount, setQuickAmount] = useState('');
  const [quickMethod, setQuickMethod] = useState('cash');
  const [quickRef, setQuickRef] = useState('');
  const [quickNotes, setQuickNotes] = useState('');
  const [submittingQuickPayment, setSubmittingQuickPayment] = useState(false);

  useEffect(() => {
    api.get('/settings').then(r => setSettings(r.data.data)).catch(() => {});
    api.get('/products/low-stock').then(r => setNotifications(r.data.data?.length || 0)).catch(() => {});

    // Check initial fullscreen state
    window.electronAPI?.isFullScreen().then(setIsFullscreen).catch(() => {});
  }, []);

  // Auto-expand management if sub-item is active
  useEffect(() => {
    if (managementIds.includes(page)) {
      setManagementOpen(true);
    }
  }, [page]);

  // Listen for global hotkey events from main process
  useEffect(() => {
    const handler = (event, action) => {
      if (action === 'openSettings') setPage('settings');
      else if (action === 'openReports') setPage('reports');
    };
    if (window.electronAPI?.onHotkey) {
      window.electronAPI.onHotkey(handler);
    }
    return () => {
      if (window.electronAPI?.removeHotkeyListener) {
        window.electronAPI.removeHotkeyListener(handler);
      }
    };
  }, []);

  const handleToggleFullscreen = async () => {
    if (window.electronAPI?.toggleFullScreen) {
      const fs = await window.electronAPI.toggleFullScreen();
      setIsFullscreen(fs);
    }
  };

  const handleQuickSearch = async (q) => {
    setQuickSearch(q);
    if (q.length < 2) { setQuickResults([]); return; }
    setQuickSearching(true);
    try {
      const r = await api.get(`/customers/search?q=${encodeURIComponent(q)}`);
      // Filter only customers with active loan_balance
      const filtered = (r.data.data || []).filter(c => c.loan_balance >= 0);
      setQuickResults(filtered);
    } catch {}
    setQuickSearching(false);
  };

  const selectQuickCustomer = async (c) => {
    setQuickCustomer(c);
    setQuickResults([]);
    setQuickSearch('');
    setLoadingLoans(true);
    try {
      const r = await api.get(`/loans?status=active&customer_id=${c.id}`);
      const activeLoans = r.data.data || [];
      setQuickLoans(activeLoans);
      if (activeLoans.length > 0) {
        setSelectedQuickLoan(activeLoans[0]);
        setQuickAmount(activeLoans[0].remaining_amount.toString());
      } else {
        setSelectedQuickLoan(null);
        setQuickAmount('');
      }
    } catch {
      toast.error('Failed to load active loans');
    }
    setLoadingLoans(false);
  };

  const submitQuickLoanPayment = async () => {
    if (!selectedQuickLoan) { toast.error('No loan record selected'); return; }
    if (!quickAmount || +quickAmount <= 0) { toast.error('Enter valid collection amount'); return; }
    if (+quickAmount > selectedQuickLoan.remaining_amount) {
      toast.error(`Amount exceeds loan balance of Rs.${selectedQuickLoan.remaining_amount}`);
      return;
    }
    setSubmittingQuickPayment(true);
    try {
      await api.post(`/loans/${selectedQuickLoan.id}/payment`, {
        amount: +quickAmount,
        payment_method: quickMethod,
        reference: quickRef || null,
        notes: quickNotes || null
      });
      toast.success('Loan collection recorded successfully!');
      setShowQuickLoan(false);
      setQuickCustomer(null);
      setQuickLoans([]);
      setQuickAmount('');
      setQuickRef('');
      setQuickNotes('');
      setSelectedQuickLoan(null);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to record loan payment');
    }
    setSubmittingQuickPayment(false);
  };

  const handleLogout = () => {
    api.post('/auth/logout').catch(() => {});
    logout();
    onLogout();
  };

  const Screen = screens[page] || screens.dashboard;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar */}
      <aside className={cn('flex flex-col bg-card border-r border-border h-full transition-all duration-300 flex-shrink-0', collapsed ? 'w-16' : 'w-56')}>
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
            <Store className="w-4 h-4 text-white"/>
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-foreground truncate">{settings?.name || 'SmartPOS'}</p>
              <p className="text-[10px] text-muted-foreground">Pakistan Edition</p>
            </div>
          )}
          <button onClick={() => setCollapsed(!collapsed)} className="p-1 rounded-lg hover:bg-muted text-muted-foreground flex-shrink-0">
            {collapsed ? <ChevronRight className="w-4 h-4"/> : <ChevronLeft className="w-4 h-4"/>}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
          {NAV.map((item, i) => {
            if (item === null) return <div key={i} className="h-px bg-border my-1 mx-2"/>;
            
            if (item.id === 'management') {
              const Icon = item.icon;
              if (collapsed) {
                // When collapsed, render subitems as individual items so they can click the icons directly
                return item.subItems.map(sub => {
                  const SubIcon = sub.icon;
                  return (
                    <button key={sub.id} onClick={() => setPage(sub.id)} title={sub.label}
                      className={cn('w-full flex items-center justify-center p-2 rounded-xl transition-all',
                        page === sub.id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                      <SubIcon className="w-4 h-4 flex-shrink-0"/>
                    </button>
                  );
                });
              }
              
              // Normal expanded view
              return (
                <div key={item.id} className="space-y-0.5">
                  <button onClick={() => setManagementOpen(!managementOpen)}
                    className={cn('w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all text-left text-muted-foreground hover:bg-muted hover:text-foreground')}>
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4 flex-shrink-0"/>
                      <span className="text-xs font-medium truncate">{item.label}</span>
                    </div>
                    {managementOpen ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground"/> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground"/>}
                  </button>
                  {managementOpen && (
                    <div className="pl-4 space-y-0.5 border-l border-border ml-5 mt-0.5">
                      {item.subItems.map(sub => {
                        const SubIcon = sub.icon;
                        return (
                          <button key={sub.id} onClick={() => setPage(sub.id)}
                            className={cn('w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg transition-all text-left',
                              page === sub.id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                            <SubIcon className="w-3.5 h-3.5 flex-shrink-0"/>
                            <span className="text-xs font-medium truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const Icon = item.icon;
            return (
              <button key={item.id} onClick={() => setPage(item.id)} title={collapsed ? item.label : undefined}
                className={cn('w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-all text-left',
                  page === item.id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                <Icon className="w-4 h-4 flex-shrink-0"/>
                {!collapsed && <span className="text-xs font-medium truncate">{item.label}</span>}
              </button>
            );
          })}

          {/* Quick Loan Collection Button */}
          <div className="h-px bg-border my-2 mx-2"/>
          {!collapsed ? (
            <div className="px-2 py-1">
              <button onClick={() => setShowQuickLoan(true)}
                className="w-full bg-gradient-to-r from-red-600 to-amber-600 hover:opacity-95 text-white rounded-xl py-2 px-3 text-xs font-bold shadow-md shadow-red-500/10 flex items-center justify-center gap-2 transition-all">
                <DollarSign className="w-4 h-4 font-bold" />
                Loan Collection
              </button>
            </div>
          ) : (
            <div className="px-2 py-1 flex justify-center">
              <button onClick={() => setShowQuickLoan(true)} title="Quick Loan Collection"
                className="w-10 h-10 bg-gradient-to-r from-red-600 to-amber-600 hover:opacity-95 text-white rounded-xl flex items-center justify-center shadow-md transition-all">
                <DollarSign className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="p-3 border-t border-border">
          <div className={cn('flex items-center gap-2.5', collapsed && 'justify-center')}>
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {user?.name?.charAt(0) || 'A'}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground truncate">{user?.name}</p>
                <p className="text-[10px] text-muted-foreground capitalize">{user?.roleDisplay || user?.role}</p>
                <p className="text-[9px] text-blue-500/70 font-medium mt-0.5 truncate" title="Engr. Hamza Asad (03357981318)">Dev: Engr. Hamza Asad</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Top bar */}
        <header className="flex items-center justify-between px-5 py-3 bg-card border-b border-border flex-shrink-0">
          <div>
            <h2 className="text-sm font-bold text-foreground capitalize">{page === 'pos' ? 'POS Billing' : page === 'audit' ? 'Audit Logs' : page.replace(/-/g, ' ')}</h2>
            <p className="text-[10px] text-muted-foreground">{settings?.name || 'SmartPOS'} · {settings?.city || 'Pakistan'}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground"/>
              <input placeholder="Global search..." className="bg-muted border border-transparent rounded-xl pl-9 pr-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:bg-card focus:border-border transition-all w-44"/>
            </div>
            <button onClick={() => setPage('inventory')} className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground relative">
              <Bell className="w-4 h-4"/>
              {notifications > 0 && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center">{notifications > 9 ? '9+' : notifications}</span>}
            </button>
            <button onClick={handleToggleFullscreen} title="Toggle Fullscreen" className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground">
              {isFullscreen ? <Minimize2 className="w-4 h-4"/> : <Maximize2 className="w-4 h-4"/>}
            </button>
            {/* Shortcut button: Settings */}
            <button onClick={() => setPage('settings')} title="Open Settings (Ctrl+Shift+S)" className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground">
              <Settings className="w-4 h-4"/>
            </button>
            {/* Shortcut button: Reports */}
            <button onClick={() => setPage('reports')} title="Open Reports (Ctrl+Shift+R)" className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground">
              <BarChart3 className="w-4 h-4"/>
            </button>
            <button onClick={() => setDark(!dark)} className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground">
              {dark ? <Sun className="w-4 h-4"/> : <Moon className="w-4 h-4"/>}
            </button>
            <div className="w-px h-6 bg-border"/>
            <div className="flex items-center gap-2 bg-muted rounded-xl px-3 py-2 cursor-pointer hover:bg-muted/80 transition-colors">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white text-xs font-bold">{user?.name?.charAt(0) || 'A'}</div>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold text-foreground leading-none">{user?.name}</p>
                <p className="text-[10px] text-muted-foreground capitalize">{user?.roleDisplay || user?.role}</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground"/>
            </div>
            <button onClick={handleLogout} className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-red-100 dark:hover:bg-red-900/20 text-muted-foreground hover:text-red-600 transition-colors">
              <LogOut className="w-4 h-4"/>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-background">
          <Suspense fallback={<div className="flex items-center justify-center h-64"><Spinner size="lg"/></div>}>
            <Screen onNavigate={setPage} />
          </Suspense>
        </main>
      </div>

      {/* Quick Loan Collection Modal */}
      <Modal open={showQuickLoan} onClose={() => { setShowQuickLoan(false); setQuickCustomer(null); setQuickLoans([]); setQuickAmount(''); setQuickRef(''); setQuickNotes(''); setSelectedQuickLoan(null); }} title="Quick Loan Collection" size="md">
        <div className="space-y-4">
          {!quickCustomer ? (
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Search Customer with Outstanding Loan</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input value={quickSearch} onChange={e => handleQuickSearch(e.target.value)} placeholder="Type name or phone..."
                  className="w-full bg-input-background border border-border rounded-xl pl-10 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30" />
                {quickSearching && <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />}
              </div>
              {quickResults.length > 0 && (
                <div className="bg-card border border-border rounded-xl shadow-xl max-h-96 overflow-y-auto divide-y divide-border mt-2 relative z-30">

                  {quickResults.map(c => (
                    <button key={c.id} onClick={() => selectQuickCustomer(c)}
                      className="w-full flex items-center justify-between p-3 hover:bg-muted text-left transition-colors">
                      <div>
                        <p className="text-xs font-semibold text-foreground">{c.name}</p>
                        <p className="text-[10px] text-muted-foreground">{c.phone}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold text-red-500">Rs. {c.loan_balance?.toLocaleString()}</span>
                        <p className="text-[9px] text-muted-foreground">Outstanding</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {quickSearch.length >= 2 && quickResults.length === 0 && !quickSearching && (
                <p className="text-xs text-muted-foreground text-center py-4 bg-muted/30 rounded-xl mt-2">No customers with active loans found.</p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-xl p-4 flex justify-between items-center border border-border">
                <div>
                  <p className="text-sm font-bold text-foreground">{quickCustomer.name}</p>
                  <p className="text-xs text-muted-foreground">{quickCustomer.phone}</p>
                </div>
                <div className="text-right flex items-center gap-4">
                  <div>
                    <span className="text-sm font-bold text-red-600">Rs. {quickCustomer.loan_balance?.toLocaleString()}</span>
                    <p className="text-[10px] text-muted-foreground">Outstanding</p>
                  </div>
                  <button onClick={() => { setQuickCustomer(null); setQuickLoans([]); setQuickAmount(''); setSelectedQuickLoan(null); }}
                    className="text-xs text-red-500 hover:text-red-600 bg-card border border-border rounded-lg px-2 py-1">Change</button>
                </div>
              </div>

              {loadingLoans ? (
                <div className="flex justify-center py-4"><Spinner /></div>
              ) : quickLoans.length === 0 ? (
                <Alert type="warning">No active loan records found.</Alert>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Select Loan Record</label>
                    <div className="space-y-2 mt-1">
                      {quickLoans.map(loan => (
                        <label key={loan.id} className={cn("flex items-center justify-between p-3 rounded-xl border-2 transition-all cursor-pointer",
                          selectedQuickLoan?.id === loan.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/25")}>
                          <div className="flex items-center gap-3">
                            <input type="radio" name="quickLoan" checked={selectedQuickLoan?.id === loan.id} onChange={() => setSelectedQuickLoan(loan)} className="accent-primary" />
                            <div>
                              <p className="text-xs font-semibold text-foreground">Loan ID #{loan.id}</p>
                              <p className="text-[10px] text-muted-foreground">Recorded: {new Date(loan.created_at).toLocaleDateString()}</p>
                              {loan.due_date && <p className="text-[9px] text-amber-600">Due: {new Date(loan.due_date).toLocaleDateString()}</p>}
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-bold text-red-500">{PKR(loan.remaining_amount)}</span>
                            <p className="text-[9px] text-muted-foreground">Remaining of {PKR(loan.principal_amount)}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  {selectedQuickLoan && (
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <Input label="Collection Amount (Rs.) *" type="number" value={quickAmount} onChange={setQuickAmount} placeholder={selectedQuickLoan.remaining_amount.toString()} />
                      <Select label="Payment Method *" options={[{value:'cash',label:'Cash'},{value:'easypaisa',label:'Easypaisa'},{value:'jazzcash',label:'JazzCash'},{value:'bank',label:'Bank Transfer'}]} value={quickMethod} onChange={setQuickMethod} />
                      <div className="col-span-2">
                        <Input label="Transaction Reference (Optional)" placeholder="TRN ID / Receipt Number" value={quickRef} onChange={setQuickRef} />
                      </div>
                      <div className="col-span-2">
                        <Input label="Notes (Optional)" placeholder="Add collection comments..." value={quickNotes} onChange={setQuickNotes} />
                      </div>
                      <div className="col-span-2 flex gap-3 pt-2">
                        <Btn variant="ghost" onClick={() => { setQuickCustomer(null); setQuickLoans([]); setSelectedQuickLoan(null); }} className="flex-1">Back</Btn>
                        <Btn variant="success" className="flex-1" icon={Check} loading={submittingQuickPayment} onClick={submitQuickLoanPayment}>Record Collection</Btn>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
