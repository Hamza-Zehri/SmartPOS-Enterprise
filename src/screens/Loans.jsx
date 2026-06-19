import { useState, useEffect } from 'react';
import { CreditCard, DollarSign, MessageSquare, Check, Plus, RefreshCw, Phone, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../utils/api';
import { PKR, PKR_SHORT, fmtDate } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, StatCard, Table, Tr, Td, Spinner, EmptyState, Alert, PageHeader, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function Loans() {
  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('active');
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [showPayment, setShowPayment] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payRef, setPayRef] = useState('');
  const [paying, setPaying] = useState(false);
  const [settings, setSettings] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get(`/loans?status=${filter}&limit=100`);
      setLoans(r.data.data || []);
      setSummary(r.data.summary || {});
    } catch { toast.error('Failed to load loans'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, [filter]);

  useEffect(() => {
    api.get('/settings').then(r => setSettings(r.data.data)).catch(() => {});
  }, []);

  const openPayment = (loan) => { setSelectedLoan(loan); setPayAmount(loan.remaining_amount.toString()); setPayMethod('cash'); setPayRef(''); setShowPayment(true); };

  const collectPayment = async () => {
    if (!payAmount || +payAmount <= 0) { toast.error('Enter valid amount'); return; }
    setPaying(true);
    try {
      await api.post(`/loans/${selectedLoan.id}/payment`, { amount: +payAmount, payment_method: payMethod, reference: payRef || null });
      toast.success('Payment recorded!');
      setShowPayment(false);
      load();
    } catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setPaying(false);
  };

  const sendReminder = (loan) => {
    const bizName = settings?.name || 'Hamari shop';
    const msg = `Assalam-o-Alaikum ${loan.customer_name},\n\nUmeed hai aap khariat se honge. Aap ke account ka outstanding credit balance *${PKR(loan.remaining_amount)}* hai.\n\nBara-e-mahrbani is payment ko jald az jald clear karwa dein taake transaction record barkarar rahe. Agar aap pehle hi payment jama karwa chuke hain to is message ko nazar-andaz karen.\n\nShukriya,\n*${bizName}*`;
    window.electronAPI?.openWhatsApp({ phone: loan.customer_phone, message: msg });
  };

  const chartData = [
    { month:'Jan', collected:38000, outstanding:45000 },{ month:'Feb', collected:52000, outstanding:38000 },
    { month:'Mar', collected:41000, outstanding:52000 },{ month:'Apr', collected:67000, outstanding:41000 },
    { month:'May', collected:55000, outstanding:34000 },{ month:'Jun', collected:+payAmount||42800, outstanding:summary.total_outstanding||27700 },
  ];

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Loans / Udhari Management" subtitle="Track and collect customer credit balances" actions={
        <><Btn variant="secondary" size="sm" icon={MessageSquare} onClick={() => toast('Select a loan to send reminder')}>Send Reminders</Btn></>
      }/>

      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Total Outstanding" value={PKR_SHORT(summary.total_outstanding||0)} sub={`${summary.total_count||0} loans`} icon={CreditCard} color="red"/>
        <StatCard title="Overdue Amount" value={PKR_SHORT(summary.overdue_amount||0)} sub="Past due date" icon={AlertTriangle} color="amber"/>
        <StatCard title="Total Collected" value="Rs. 0" sub="All time" icon={DollarSign} color="emerald"/>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-8 bg-card rounded-2xl border border-border shadow-sm">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Outstanding Balances</h3>
            <div className="flex gap-1 bg-muted rounded-xl p-1">
              {['active','overdue','paid'].map(s=>(
                <button key={s} onClick={()=>setFilter(s)} className={cn('px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all',filter===s?'bg-card shadow-sm text-foreground':'text-muted-foreground hover:text-foreground')}>{s}</button>
              ))}
            </div>
          </div>
          {loading ? <div className="flex justify-center py-12"><Spinner/></div> : loans.length === 0 ? (
            <EmptyState icon={CreditCard} title={`No ${filter} loans`} description="All clear!"/>
          ) : (
            <div className="divide-y divide-border">
              {loans.map(loan => (
                <div key={loan.id} className="flex items-center gap-4 p-4">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">{loan.customer_name?.charAt(0)||'?'}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{loan.customer_name}</p>
                    <div className="flex items-center gap-3 mt-0.5">
                      {loan.customer_phone && <p className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3"/>{loan.customer_phone}</p>}
                      {loan.cnic && <p className="text-xs text-muted-foreground">CNIC: {loan.cnic}</p>}
                    </div>
                    {loan.due_date && <p className="text-[10px] text-muted-foreground mt-0.5">Due: {fmtDate(loan.due_date)}</p>}
                  </div>
                  <div className="text-center px-3 flex-shrink-0">
                    <p className="text-xs text-muted-foreground">Outstanding</p>
                    <p className="text-lg font-bold text-red-600 dark:text-red-400">{PKR(loan.remaining_amount)}</p>
                    <p className="text-[10px] text-muted-foreground">of {PKR(loan.principal_amount)}</p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    {loan.status !== 'paid' && <Btn size="sm" variant="success" icon={DollarSign} onClick={() => openPayment(loan)}>Collect</Btn>}
                    {loan.customer_phone && <Btn size="sm" variant="ghost" icon={MessageSquare} onClick={() => sendReminder(loan)}>WhatsApp</Btn>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="col-span-12 lg:col-span-4 bg-card rounded-2xl border border-border shadow-sm p-5">
          <h3 className="font-semibold text-foreground mb-4">Collection Analytics</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} margin={{top:5,right:5,bottom:5,left:0}}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)"/>
              <XAxis dataKey="month" tick={{fontSize:10}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fontSize:10}} axisLine={false} tickLine={false} tickFormatter={v=>`Rs.${(v/1000).toFixed(0)}k`}/>
              <Tooltip formatter={v=>[PKR(v),'']}/><Legend wrapperStyle={{fontSize:'11px'}}/>
              <Bar dataKey="collected" name="Collected" fill="#10B981" radius={[3,3,0,0]}/>
              <Bar dataKey="outstanding" name="Outstanding" fill="#EF4444" radius={[3,3,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <Modal open={showPayment} onClose={() => !paying && setShowPayment(false)} title="Collect Loan Payment" size="sm">
        {selectedLoan && (
          <div className="space-y-4">
            <div className="bg-muted/50 rounded-xl p-4">
              <p className="text-sm font-bold text-foreground">{selectedLoan.customer_name}</p>
              {selectedLoan.customer_phone && <p className="text-xs text-muted-foreground">{selectedLoan.customer_phone}</p>}
              <div className="flex gap-4 mt-3">
                <div><p className="text-xs text-muted-foreground">Total Loan</p><p className="text-sm font-bold">{PKR(selectedLoan.principal_amount)}</p></div>
                <div><p className="text-xs text-muted-foreground">Paid</p><p className="text-sm font-bold text-emerald-600">{PKR(selectedLoan.paid_amount)}</p></div>
                <div><p className="text-xs text-muted-foreground">Outstanding</p><p className="text-sm font-bold text-red-600">{PKR(selectedLoan.remaining_amount)}</p></div>
              </div>
            </div>
            <Input label="Payment Amount (Rs.) *" type="number" value={payAmount} onChange={setPayAmount} placeholder={selectedLoan.remaining_amount.toString()}/>
            <Select label="Payment Method *" options={[{value:'cash',label:'Cash'},{value:'easypaisa',label:'Easypaisa'},{value:'jazzcash',label:'JazzCash'},{value:'bank',label:'Bank Transfer'}]} value={payMethod} onChange={setPayMethod}/>
            <Input label="Transaction Reference (Optional)" placeholder="TRN ID or receipt number" value={payRef} onChange={setPayRef}/>
            <div className="flex gap-3">
              <Btn variant="ghost" onClick={() => setShowPayment(false)} className="flex-1" disabled={paying}>Cancel</Btn>
              <Btn variant="success" className="flex-1" icon={Check} loading={paying} onClick={collectPayment}>Record Payment</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
