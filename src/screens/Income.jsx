import { useState, useEffect } from 'react';
import { DollarSign, Plus, Trash2, TrendingUp } from 'lucide-react';
import api from '../utils/api';
import { PKR, PKR_SHORT, fmtDate } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, StatCard, Table, Tr, Td, PageHeader, Spinner, EmptyState } from '../components/shared/UI';
import toast from 'react-hot-toast';

const CATS = [{value:'commission',label:'Commission'},{value:'service',label:'Service Revenue'},{value:'rental',label:'Rental Income'},{value:'interest',label:'Interest'},{value:'other',label:'Other'}];
const EMPTY = { title:'', category:'commission', amount:'', payment_method:'cash', notes:'', income_date: new Date().toISOString().split('T')[0] };

export default function Income() {
  const [income, setIncome] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async () => { setLoading(true); try { const r = await api.get('/income'); setIncome(r.data.data || []); } catch {} setLoading(false); };
  useEffect(() => { load(); }, []);

  const f = k => v => setForm(p => ({ ...p, [k]: v }));
  const save = async () => {
    if (!form.title || !form.amount) { toast.error('Title and amount required'); return; }
    setSaving(true);
    try { await api.post('/income', { ...form, amount: +form.amount }); toast.success('Income added'); setShowAdd(false); load(); }
    catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const del = async (id) => { if (!confirm('Delete?')) return; await api.delete(`/income/${id}`); load(); };
  const total = income.reduce((s, i) => s + i.amount, 0);

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Other Income" subtitle="Non-sale income — commissions, services, rentals" actions={<Btn size="sm" icon={Plus} onClick={() => { setForm(EMPTY); setShowAdd(true); }}>Add Income</Btn>}/>
      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Total This Month" value={PKR_SHORT(total)} sub={`${income.length} entries`} icon={TrendingUp} color="emerald"/>
        <StatCard title="Commission" value={PKR_SHORT(income.filter(i=>i.category==='commission').reduce((s,i)=>s+i.amount,0))} icon={DollarSign} color="blue"/>
        <StatCard title="Service Revenue" value={PKR_SHORT(income.filter(i=>i.category==='service').reduce((s,i)=>s+i.amount,0))} icon={DollarSign} color="indigo"/>
      </div>
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        {loading ? <div className="flex justify-center py-12"><Spinner/></div> : income.length === 0 ? <EmptyState icon={DollarSign} title="No income entries" action={<Btn size="sm" icon={Plus} onClick={() => setShowAdd(true)}>Add Income</Btn>}/> : (
          <Table headers={['Title','Category','Amount','Method','Date','']}>
            {income.map(i => (
              <Tr key={i.id}>
                <Td className="font-semibold">{i.title}</Td>
                <Td><Badge variant="success">{i.category}</Badge></Td>
                <Td className="font-bold text-emerald-600 dark:text-emerald-400">{PKR(i.amount)}</Td>
                <Td className="text-xs text-muted-foreground">{i.payment_method}</Td>
                <Td className="text-xs text-muted-foreground">{fmtDate(i.income_date)}</Td>
                <Td><button onClick={() => del(i.id)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-red-100 dark:hover:bg-red-900/20 text-red-600"><Trash2 className="w-3.5 h-3.5"/></button></Td>
              </Tr>
            ))}
          </Table>
        )}
      </div>
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Income Entry" size="sm"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Btn><Btn loading={saving} onClick={save}>Save</Btn></div>}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Input label="Title *" placeholder="e.g. Commission — Apple Products" value={form.title} onChange={f('title')} required/></div>
          <Select label="Category *" options={CATS} value={form.category} onChange={f('category')}/>
          <Input label="Amount (Rs.) *" type="number" placeholder="0" value={form.amount} onChange={f('amount')} required/>
          <Input label="Date *" type="date" value={form.income_date} onChange={f('income_date')}/>
          <Select label="Payment Method" options={[{value:'cash',label:'Cash'},{value:'bank',label:'Bank Transfer'},{value:'easypaisa',label:'Easypaisa'},{value:'jazzcash',label:'JazzCash'}]} value={form.payment_method} onChange={f('payment_method')}/>
          <div className="col-span-2"><Input label="Notes" placeholder="Optional" value={form.notes} onChange={f('notes')} rows={2}/></div>
        </div>
      </Modal>
    </div>
  );
}
