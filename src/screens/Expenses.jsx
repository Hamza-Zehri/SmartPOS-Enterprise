import { useState, useEffect } from 'react';
import { Receipt, Plus, Edit2, Trash2, TrendingDown } from 'lucide-react';
import api from '../utils/api';
import { PKR, PKR_SHORT, fmtDate } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, StatCard, Table, Tr, Td, PageHeader, Spinner, EmptyState } from '../components/shared/UI';
import toast from 'react-hot-toast';

const CATS = [{value:'rent',label:'Rent'},{value:'utilities',label:'Utilities'},{value:'payroll',label:'Payroll/Salaries'},{value:'supplies',label:'Supplies'},{value:'marketing',label:'Marketing'},{value:'maintenance',label:'Maintenance'},{value:'transport',label:'Transport'},{value:'other',label:'Other'}];
const METHODS = [{value:'cash',label:'Cash'},{value:'bank',label:'Bank Transfer'},{value:'easypaisa',label:'Easypaisa'},{value:'jazzcash',label:'JazzCash'}];
const EMPTY = { title:'', category:'rent', amount:'', payment_method:'cash', reference:'', notes:'', expense_date: new Date().toISOString().split('T')[0] };

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [dateFrom] = useState(new Date(new Date().setDate(1)).toISOString().split('T')[0]);
  const [dateTo] = useState(new Date().toISOString().split('T')[0]);

  const load = async () => {
    setLoading(true);
    try { const r = await api.get(`/expenses?date_from=${dateFrom}&date_to=${dateTo}`); setExpenses(r.data.data || []); }
    catch { toast.error('Failed to load'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const f = k => v => setForm(p => ({ ...p, [k]: v }));
  const openAdd = () => { setForm(EMPTY); setEditing(null); setShowAdd(true); };
  const openEdit = (e) => { setForm({ title:e.title, category:e.category, amount:e.amount, payment_method:e.payment_method, reference:e.reference||'', notes:e.notes||'', expense_date:e.expense_date }); setEditing(e); setShowAdd(true); };

  const save = async () => {
    if (!form.title || !form.amount) { toast.error('Title and amount required'); return; }
    setSaving(true);
    try {
      if (editing) await api.put(`/expenses/${editing.id}`, { ...form, amount: +form.amount });
      else await api.post('/expenses', { ...form, amount: +form.amount });
      toast.success(editing ? 'Expense updated' : 'Expense added');
      setShowAdd(false); load();
    } catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const del = async (id) => {
    if (!confirm('Delete this expense?')) return;
    await api.delete(`/expenses/${id}`); toast.success('Deleted'); load();
  };

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCat = expenses.reduce((acc, e) => { acc[e.category] = (acc[e.category] || 0) + e.amount; return acc; }, {});

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Expense Management" subtitle="Track all business expenses" actions={<Btn size="sm" icon={Plus} onClick={openAdd}>Add Expense</Btn>}/>
      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Total This Month" value={PKR_SHORT(total)} sub={`${expenses.length} entries`} icon={TrendingDown} color="red"/>
        <StatCard title="Largest Expense" value={expenses.length ? PKR_SHORT(Math.max(...expenses.map(e=>e.amount))) : 'Rs. 0'} icon={Receipt} color="amber"/>
        <StatCard title="Categories" value={Object.keys(byCat).length.toString()} icon={Receipt} color="blue"/>
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-8 bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          {loading ? <div className="flex justify-center py-12"><Spinner/></div> : expenses.length === 0 ? (
            <EmptyState icon={Receipt} title="No expenses this month" action={<Btn size="sm" icon={Plus} onClick={openAdd}>Add Expense</Btn>}/>
          ) : (
            <Table headers={['Title','Category','Amount','Date','Method','Actions']}>
              {expenses.map(e => (
                <Tr key={e.id}>
                  <Td><p className="font-semibold">{e.title}</p>{e.notes&&<p className="text-[10px] text-muted-foreground">{e.notes}</p>}</Td>
                  <Td><Badge variant="secondary">{e.category}</Badge></Td>
                  <Td className="font-bold text-red-600 dark:text-red-400">{PKR(e.amount)}</Td>
                  <Td className="text-xs text-muted-foreground">{fmtDate(e.expense_date)}</Td>
                  <Td className="text-xs text-muted-foreground">{e.payment_method}</Td>
                  <Td><div className="flex gap-1">
                    <button onClick={() => openEdit(e)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-amber-100 dark:hover:bg-amber-900/20 text-amber-600"><Edit2 className="w-3.5 h-3.5"/></button>
                    <button onClick={() => del(e.id)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-red-100 dark:hover:bg-red-900/20 text-red-600"><Trash2 className="w-3.5 h-3.5"/></button>
                  </div></Td>
                </Tr>
              ))}
            </Table>
          )}
        </div>
        <div className="col-span-12 lg:col-span-4 bg-card rounded-2xl border border-border shadow-sm p-5">
          <h3 className="font-semibold text-foreground mb-4">By Category</h3>
          {Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt]) => {
            const pct = total > 0 ? Math.round(amt/total*100) : 0;
            return (
              <div key={cat} className="mb-3">
                <div className="flex justify-between text-xs mb-1"><span className="font-medium capitalize">{cat}</span><div className="flex gap-2"><span className="text-muted-foreground">{pct}%</span><span className="font-bold">{PKR(amt)}</span></div></div>
                <div className="h-2 bg-muted rounded-full"><div className="h-full bg-red-500 rounded-full" style={{width:`${pct}%`}}/></div>
              </div>
            );
          })}
          {total > 0 && <div className="mt-4 pt-4 border-t border-border flex justify-between"><span className="text-sm font-semibold">Total</span><span className="text-base font-bold text-red-600 dark:text-red-400">{PKR(total)}</span></div>}
        </div>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={editing ? 'Edit Expense' : 'Add Expense'} size="md"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Btn><Btn loading={saving} onClick={save}>{editing ? 'Update' : 'Save Expense'}</Btn></div>}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Input label="Expense Title *" placeholder="e.g. Shop Rent — July 2026" value={form.title} onChange={f('title')} required/></div>
          <Select label="Category *" options={CATS} value={form.category} onChange={f('category')}/>
          <Input label="Amount (Rs.) *" type="number" placeholder="0" value={form.amount} onChange={f('amount')} required/>
          <Input label="Date *" type="date" value={form.expense_date} onChange={f('expense_date')}/>
          <Select label="Payment Method" options={METHODS} value={form.payment_method} onChange={f('payment_method')}/>
          <div className="col-span-2"><Input label="Reference / Receipt No." placeholder="Optional" value={form.reference} onChange={f('reference')}/></div>
          <div className="col-span-2"><Input label="Notes" placeholder="Additional details..." value={form.notes} onChange={f('notes')} rows={2}/></div>
        </div>
      </Modal>
    </div>
  );
}
