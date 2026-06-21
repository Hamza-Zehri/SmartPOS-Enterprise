import { useState, useEffect } from 'react';
import { Building2, Phone, Mail, MapPin, Plus, Edit2, ShoppingBag, MessageSquare } from 'lucide-react';
import api from '../utils/api';
import { PKR, PKR_SHORT, fmtDate } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, StatCard, PageHeader, Spinner, EmptyState, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

const EMPTY = { name: '', contact_person: '', phone: '', whatsapp: '', email: '', address: '', city: 'karachi', ntn: '', notes: '' };
const CITIES = ['Khuzdar', 'Karachi', 'Lahore', 'Islamabad', 'Faisalabad', 'Rawalpindi', 'Multan', 'Peshawar'].map(c => ({ value: c.toLowerCase(), label: c }));

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try { const r = await api.get('/suppliers'); setSuppliers(r.data.data || []); }
    catch { toast.error('Failed to load'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const f = k => v => setForm(p => ({ ...p, [k]: v }));
  const openAdd = () => { setForm(EMPTY); setEditing(null); setShowAdd(true); };
  const openEdit = (s) => { setForm({ name: s.name, contact_person: s.contact_person || '', phone: s.phone || '', whatsapp: s.whatsapp || '', email: s.email || '', address: s.address || '', city: s.city || 'karachi', ntn: s.ntn || '', notes: s.notes || '' }); setEditing(s); setShowAdd(true); };

  const save = async () => {
    if (!form.name) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      if (editing) await api.put(`/suppliers/${editing.id}`, form);
      else await api.post('/suppliers', form);
      toast.success(editing ? 'Supplier updated' : 'Supplier added');
      setShowAdd(false); load();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const totalOutstanding = suppliers.reduce((s, sup) => s + (sup.outstanding_balance || 0), 0);
  const totalPurchases = suppliers.reduce((s, sup) => s + (sup.total_purchases || 0), 0);

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Suppliers" subtitle={`${suppliers.length} suppliers`} actions={<Btn size="sm" icon={Plus} onClick={openAdd}>Add Supplier</Btn>} />
      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Total Suppliers" value={suppliers.length.toString()} icon={Building2} color="blue" />
        <StatCard title="Total Purchases" value={PKR_SHORT(totalPurchases)} sub="All time" icon={ShoppingBag} color="emerald" />
        <StatCard title="Outstanding Payable" value={PKR_SHORT(totalOutstanding)} sub="To pay suppliers" icon={Building2} color="red" />
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner size="lg" /></div> : suppliers.length === 0 ? (
        <EmptyState icon={Building2} title="No suppliers" action={<Btn size="sm" icon={Plus} onClick={openAdd}>Add Supplier</Btn>} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map(s => (
            <div key={s.id} className="bg-card rounded-2xl border border-border shadow-sm p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-400 to-purple-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">{s.name.charAt(0)}</div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{s.name}</p>
                    {s.contact_person && <p className="text-xs text-muted-foreground">{s.contact_person}</p>}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(s)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mb-4">
                <div className="text-center p-2 bg-muted/50 rounded-xl">
                  <p className="text-[10px] text-muted-foreground">Total Purchases</p>
                  <p className="text-xs font-bold">{PKR_SHORT(s.total_purchases)}</p>
                </div>
                <div className={cn('text-center p-2 rounded-xl', s.outstanding_balance > 0 ? 'bg-red-50 dark:bg-red-900/10' : 'bg-emerald-50 dark:bg-emerald-900/10')}>
                  <p className={cn('text-[10px]', s.outstanding_balance > 0 ? 'text-red-500' : 'text-emerald-500')}>Outstanding</p>
                  <p className={cn('text-xs font-bold', s.outstanding_balance > 0 ? 'text-red-600' : 'text-emerald-600')}>{s.outstanding_balance > 0 ? PKR_SHORT(s.outstanding_balance) : 'Clear'}</p>
                </div>
                <div className="text-center p-2 bg-muted/50 rounded-xl">
                  <p className="text-[10px] text-muted-foreground">City</p>
                  <p className="text-xs font-bold capitalize">{s.city || '—'}</p>
                </div>
              </div>
              <div className="space-y-1.5 mb-4">
                {s.phone && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Phone className="w-3 h-3" />{s.phone}</div>}
                {s.email && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Mail className="w-3 h-3" />{s.email}</div>}
              </div>
              <div className="flex gap-2">
                <Btn variant="secondary" size="sm" icon={ShoppingBag} className="flex-1">New Order</Btn>
                {s.whatsapp && <Btn variant="ghost" size="sm" icon={MessageSquare} onClick={() => window.electronAPI?.openWhatsApp({ phone: s.whatsapp, message: `Hi ${s.name},` })}>WhatsApp</Btn>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={editing ? 'Edit Supplier' : 'Add Supplier'} size="md"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Btn><Btn loading={saving} onClick={save}>{editing ? 'Update' : 'Save Supplier'}</Btn></div>}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Input label="Business Name *" required placeholder="e.g. Samsung Pakistan Pvt Ltd" value={form.name} onChange={f('name')} icon={Building2} /></div>
          <Input label="Contact Person" placeholder="Name" value={form.contact_person} onChange={f('contact_person')} />
          <Input label="Phone" placeholder="0XX-XXXXXXXX" value={form.phone} onChange={f('phone')} icon={Phone} />
          <Input label="WhatsApp" placeholder="03XX-XXXXXXX" value={form.whatsapp} onChange={f('whatsapp')} icon={MessageSquare} />
          <Input label="Email" placeholder="email@company.com" value={form.email} onChange={f('email')} icon={Mail} />
          <Select label="City" options={CITIES} value={form.city} onChange={f('city')} />
          <Input label="NTN (Optional)" placeholder="NTN number" value={form.ntn} onChange={f('ntn')} />
          <div className="col-span-2"><Input label="Address" placeholder="Full address" value={form.address} onChange={f('address')} icon={MapPin} /></div>
          <div className="col-span-2"><Input label="Notes" placeholder="Any notes..." value={form.notes} onChange={f('notes')} rows={2} /></div>
        </div>
      </Modal>
    </div>
  );
}
