import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Phone, Mail, MapPin, Shield, Users, CreditCard, MessageSquare, Search } from 'lucide-react';
import api from '../utils/api';
import { PKR, fmtDate } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, PageHeader, Spinner, EmptyState, Alert, StatCard, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

const EMPTY = { name:'', phone:'', whatsapp:'', email:'', address:'', city:'lahore', cnic:'', loan_limit:'0', notes:'' };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('info');

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get(`/customers?limit=200${search ? '&search=' + search : ''}`);
      setCustomers(r.data.data || []);
    } catch { toast.error('Failed to load'); }
    setLoading(false);
  };

  const loadDetail = async (id) => {
    try {
      const r = await api.get(`/customers/${id}`);
      setSelected(r.data.data);
    } catch {}
  };

  useEffect(() => { load(); }, [search]);

  const f = k => v => setForm(p => ({ ...p, [k]: v }));
  const openAdd = () => { setForm(EMPTY); setEditing(null); setShowAdd(true); };
  const openEdit = (c) => { setForm({ name:c.name, phone:c.phone||'', whatsapp:c.whatsapp||'', email:c.email||'', address:c.address||'', city:c.city||'lahore', cnic:c.cnic||'', loan_limit:c.loan_limit||'0', notes:c.notes||'' }); setEditing(c); setShowAdd(true); };

  const save = async () => {
    if (!form.name) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      if (editing) await api.put(`/customers/${editing.id}`, { ...form, loan_limit: +form.loan_limit || 0 });
      else await api.post('/customers', { ...form, loan_limit: +form.loan_limit || 0 });
      toast.success(editing ? 'Customer updated' : 'Customer added');
      setShowAdd(false); load();
      if (selected?.id === editing?.id) loadDetail(editing.id);
    } catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const CITIES = ['Karachi','Lahore','Islamabad','Faisalabad','Rawalpindi','Multan','Peshawar','Quetta','Sialkot'].map(c=>({value:c.toLowerCase(),label:c}));

  const totalLoan = customers.reduce((s, c) => s + (c.loan_balance || 0), 0);
  const totalPurchases = customers.reduce((s, c) => s + (c.total_purchases || 0), 0);

  return (
    <div className="p-6 space-y-4">
      <PageHeader title="Customers" subtitle={`${customers.length} registered customers`} actions={
        <><Btn variant="ghost" size="sm" icon={Plus} onClick={openAdd}>Add Customer</Btn></>
      }/>
      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Total Customers" value={customers.length.toString()} icon={Users} color="blue"/>
        <StatCard title="Total Sales" value={PKR(totalPurchases)} icon={CreditCard} color="emerald"/>
        <StatCard title="Outstanding Loans" value={PKR(totalLoan)} icon={CreditCard} color="red"/>
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-5 bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="p-3 border-b border-border">
            <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or phone..."
                className="w-full bg-input-background border border-border rounded-xl px-3 py-2 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"/>
            </div>
          </div>
          {loading ? <div className="flex justify-center py-12"><Spinner/></div> : customers.length === 0 ? (
            <EmptyState icon={Users} title="No customers" description="Add your first customer" action={<Btn size="sm" icon={Plus} onClick={openAdd}>Add Customer</Btn>}/>
          ) : (
            <div className="divide-y divide-border max-h-[600px] overflow-y-auto">
              {customers.map(c => (
                <button key={c.id} onClick={() => { setSelected(null); loadDetail(c.id); setActiveTab('info'); }}
                  className={cn('w-full flex items-center gap-3 p-4 text-left hover:bg-muted/50 transition-colors', selected?.id === c.id && 'bg-primary/5 border-r-2 border-primary')}>
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">{c.name.charAt(0)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.phone || 'No phone'}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {c.loan_balance > 0 ? <Badge variant="danger" size="xs">{PKR(c.loan_balance)} loan</Badge> : <Badge variant="success" size="xs">Clear</Badge>}
                    <p className="text-[10px] text-muted-foreground mt-1">{c.loyalty_points || 0} pts</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="col-span-12 lg:col-span-7">
          {!selected ? (
            <div className="bg-card rounded-2xl border border-border shadow-sm h-64 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Users className="w-10 h-10 opacity-20"/><p className="text-sm">Select a customer to view profile</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-bold text-xl flex-shrink-0">{selected.name.charAt(0)}</div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-foreground">{selected.name}</h2>
                      <div className="flex gap-2">
                        <Btn variant="ghost" size="sm" icon={Edit2} onClick={() => openEdit(selected)}>Edit</Btn>
                        {(selected.whatsapp || selected.phone) && <Btn variant="ghost" size="sm" icon={MessageSquare} onClick={() => window.electronAPI?.openWhatsApp({ phone: selected.whatsapp || selected.phone, message: `Hello ${selected.name}!` })}>WhatsApp</Btn>}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      {[{icon:Phone,text:selected.phone||'—'},{icon:Mail,text:selected.email||'—'},{icon:MapPin,text:selected.address||'—'},{icon:Shield,text:selected.cnic||'—'}].map(({icon:I,text},i)=>(
                        <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground"><I className="w-3.5 h-3.5 flex-shrink-0"/><span className="truncate">{text}</span></div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-border">
                  {[{label:'Total Purchases',value:PKR(selected.total_purchases||0),cls:''},{label:'Loyalty Points',value:(selected.loyalty_points||0).toLocaleString(),cls:'text-amber-600'},{label:'Loan Balance',value:selected.loan_balance>0?PKR(selected.loan_balance):'Clear',cls:selected.loan_balance>0?'text-red-600':'text-emerald-600'}].map(({label,value,cls})=>(
                    <div key={label} className="text-center p-3 bg-muted/50 rounded-xl"><p className="text-xs text-muted-foreground">{label}</p><p className={cn('text-sm font-bold mt-0.5',cls)}>{value}</p></div>
                  ))}
                </div>
              </div>
              <div className="bg-card rounded-2xl border border-border shadow-sm">
                <div className="flex gap-1 p-3 border-b border-border">
                  {['info','purchases','loans'].map(tab=>(
                    <button key={tab} onClick={()=>setActiveTab(tab)} className={cn('px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all',activeTab===tab?'bg-primary text-primary-foreground':'text-muted-foreground hover:bg-muted')}>
                      {tab==='purchases'?'Purchase History':tab==='loans'?'Loan History':'Details'}
                    </button>
                  ))}
                </div>
                <div className="p-4">
                  {activeTab==='purchases' && (
                    selected.sales?.length ? (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {selected.sales.map(s=>(
                          <div key={s.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                            <div><p className="text-xs font-semibold text-foreground font-mono">{s.invoice_number}</p><p className="text-[10px] text-muted-foreground">{fmtDateTime(s.sale_date)}</p></div>
                            <div className="text-right"><p className="text-sm font-bold">{PKR(s.total_amount)}</p><Badge variant={s.status==='completed'?'success':'warning'} size="xs">{s.payment_method}</Badge></div>
                          </div>
                        ))}
                      </div>
                    ) : <p className="text-sm text-muted-foreground text-center py-4">No purchases yet.</p>
                  )}
                  {activeTab==='loans' && (
                    selected.loans?.length ? (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {selected.loans.map(l=>(
                          <div key={l.id} className="py-2 border-b border-border last:border-0">
                            <div className="flex justify-between">
                              <div><p className="text-xs font-semibold">{PKR(l.principal_amount)}</p><p className="text-[10px] text-muted-foreground">{fmtDate(l.created_at)}{l.due_date?` · Due: ${fmtDate(l.due_date)}`:''}</p></div>
                              <div className="text-right"><p className="text-xs text-red-600 font-bold">{PKR(l.remaining_amount)} left</p><Badge variant={l.status==='paid'?'success':l.status==='overdue'?'danger':'warning'} size="xs">{l.status}</Badge></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <p className="text-sm text-muted-foreground text-center py-4">No loan history.</p>
                  )}
                  {activeTab==='info' && (
                    <div className="grid grid-cols-2 gap-3">
                      {[{label:'City',value:selected.city||'—'},{label:'Credit Limit',value:PKR(selected.loan_limit||0)},{label:'Joined',value:fmtDate(selected.created_at)},{label:'Last Updated',value:fmtDate(selected.updated_at)}].map(({label,value})=>(
                        <div key={label} className="bg-muted/50 rounded-xl p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-sm font-medium mt-0.5">{value}</p></div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={editing ? 'Edit Customer' : 'Add Customer'} size="md"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Btn><Btn loading={saving} onClick={save}>{editing ? 'Update' : 'Save Customer'}</Btn></div>}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Input label="Full Name" required placeholder="e.g. Ahmad Ali Khan" value={form.name} onChange={f('name')}/></div>
          <Input label="Phone" placeholder="03XX-XXXXXXX" value={form.phone} onChange={f('phone')} icon={Phone}/>
          <Input label="WhatsApp" placeholder="03XX-XXXXXXX" value={form.whatsapp} onChange={f('whatsapp')} icon={MessageSquare}/>
          <Input label="Email" placeholder="email@example.com" value={form.email} onChange={f('email')} icon={Mail}/>
          <Input label="CNIC" placeholder="XXXXX-XXXXXXX-X" value={form.cnic} onChange={f('cnic')} icon={Shield}/>
          <div className="col-span-2"><Input label="Address" placeholder="Full address" value={form.address} onChange={f('address')} icon={MapPin}/></div>
          <Select label="City" options={CITIES} value={form.city} onChange={f('city')}/>
          <Input label="Credit Limit (Rs.)" type="number" placeholder="0" value={form.loan_limit} onChange={f('loan_limit')} icon={CreditCard}/>
          <div className="col-span-2"><Input label="Notes (Internal)" placeholder="Any notes..." value={form.notes} onChange={f('notes')} rows={2}/></div>
        </div>
      </Modal>
    </div>
  );
}
