import { useState, useEffect } from 'react';
import { ShoppingBag, Plus, Eye, CheckCircle2, DollarSign } from 'lucide-react';
import api from '../utils/api';
import { PKR, PKR_SHORT, fmtDate } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, StatCard, Table, Tr, Td, PageHeader, Spinner, EmptyState, Alert } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [payStatus, setPayStatus] = useState('received');
  const [payMethod, setPayMethod] = useState('cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [items, setItems] = useState([{ product_id: '', qty: '', unit_cost: '', sale_price: '' }]);

  const [showPayModal, setShowPayModal] = useState(false);
  const [recordAmount, setRecordAmount] = useState('');
  const [recordMethod, setRecordMethod] = useState('cash');
  const [recordRef, setRecordRef] = useState('');
  const [recordNotes, setRecordNotes] = useState('');
  const [paying, setPaying] = useState(false);

  const openRecordPayment = (po) => {
    setRecordAmount(po.due_amount.toString());
    setRecordMethod('cash');
    setRecordRef('');
    setRecordNotes('');
    setShowPayModal(true);
  };

  const submitPayment = async () => {
    if (!recordAmount || +recordAmount <= 0) { toast.error('Enter valid amount'); return; }
    if (+recordAmount > viewing.due_amount) { toast.error(`Amount exceeds due amount of ${PKR(viewing.due_amount)}`); return; }
    setPaying(true);
    try {
      await api.post(`/purchases/${viewing.id}/payment`, {
        amount: +recordAmount,
        payment_method: recordMethod,
        reference: recordRef || null,
        notes: recordNotes || null
      });
      toast.success('Payment recorded!');
      setShowPayModal(false);
      await viewPO(viewing.id);
      load();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to record payment');
    }
    setPaying(false);
  };

  const load = async () => {
    setLoading(true);
    try {
      const [p, s, pr] = await Promise.all([api.get('/purchases?limit=100'), api.get('/suppliers'), api.get('/products?limit=500')]);
      setPurchases(p.data.data || []); setSuppliers(s.data.data || []); setProducts(pr.data.data || []);
    } catch { toast.error('Failed to load'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const addItem = () => setItems(i => [...i, { product_id: '', qty: '', unit_cost: '', sale_price: '' }]);
  const removeItem = (idx) => setItems(i => i.filter((_, j) => j !== idx));
  const updateItem = (idx, key, val) => setItems(i => i.map((it, j) => j === idx ? { ...it, [key]: val } : it));

  const itemTotal = items.reduce((s, i) => s + ((+i.qty || 0) * (+i.unit_cost || 0)), 0);

  const save = async () => {
    if (!supplierId) { toast.error('Select supplier'); return; }
    const validItems = items.filter(i => i.product_id && i.qty && i.unit_cost);
    if (!validItems.length) { toast.error('Add at least one item'); return; }
    setSaving(true);
    try {
      await api.post('/purchases', { supplier_id: +supplierId, items: validItems.map(i => ({ product_id: +i.product_id, qty: +i.qty, unit_cost: +i.unit_cost, sale_price: i.sale_price ? +i.sale_price : null })), payment_method: payMethod, paid_amount: +paidAmount || 0, reference, notes, purchase_date: purchaseDate });
      toast.success('Purchase order created!'); setShowAdd(false); load();
    } catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const viewPO = async (id) => {
    try { const r = await api.get(`/purchases/${id}`); setViewing(r.data.data); } catch { toast.error('Failed to load'); }
  };

  const totals = { total: purchases.reduce((s, p) => s + p.total_amount, 0), paid: purchases.reduce((s, p) => s + p.paid_amount, 0), due: purchases.reduce((s, p) => s + p.due_amount, 0) };

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Purchase Orders" subtitle={`${purchases.length} orders`} actions={<Btn size="sm" icon={Plus} onClick={() => setShowAdd(true)}>New Purchase Order</Btn>}/>
      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Total Purchases" value={PKR_SHORT(totals.total)} sub={`${purchases.length} orders`} icon={ShoppingBag} color="blue"/>
        <StatCard title="Total Paid" value={PKR_SHORT(totals.paid)} icon={CheckCircle2} color="emerald"/>
        <StatCard title="Outstanding Payable" value={PKR_SHORT(totals.due)} sub="To pay suppliers" icon={ShoppingBag} color="red"/>
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div> : purchases.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No purchase orders" action={<Btn size="sm" icon={Plus} onClick={() => setShowAdd(true)}>New PO</Btn>}/>
      ) : (
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <Table headers={['PO Number','Supplier','Items',{label:'Total',align:'right'},{label:'Paid',align:'right'},{label:'Due',align:'right'},'Status','Date','']}>
            {purchases.map(p => (
              <Tr key={p.id}>
                <Td className="font-mono font-semibold text-blue-600 dark:text-blue-400">{p.purchase_number}</Td>
                <Td>{p.supplier_name}</Td>
                <Td className="text-muted-foreground">{p.items?.length || '—'}</Td>
                <Td align="right" className="font-bold">{PKR(p.total_amount)}</Td>
                <Td align="right" className="text-emerald-600">{PKR(p.paid_amount)}</Td>
                <Td align="right" className="text-red-600">{PKR(p.due_amount)}</Td>
                <Td><Badge variant={p.status==='received'?'success':p.status==='partial'?'warning':'secondary'}>{p.status}</Badge></Td>
                <Td className="text-muted-foreground text-xs">{fmtDate(p.purchase_date)}</Td>
                <Td><Btn size="sm" variant="ghost" icon={Eye} onClick={() => viewPO(p.id)}>View</Btn></Td>
              </Tr>
            ))}
          </Table>
        </div>
      )}

      <Modal open={showAdd} onClose={() => !saving && setShowAdd(false)} title="New Purchase Order" size="xl"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Btn><Btn loading={saving} onClick={save}>Save Purchase Order</Btn></div>}>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <Select label="Supplier *" required options={[{value:'',label:'Select Supplier'},...suppliers.map(s=>({value:s.id.toString(),label:s.name}))]} value={supplierId} onChange={setSupplierId}/>
            <Input label="Purchase Date" type="date" value={purchaseDate} onChange={setPurchaseDate}/>
            <Input label="Supplier Invoice Ref" placeholder="Optional" value={reference} onChange={setReference}/>
          </div>
          <div className="border border-border rounded-xl overflow-hidden">
            <div className="p-3 bg-muted/50 flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">ITEMS</span>
              <Btn size="sm" variant="ghost" icon={Plus} onClick={addItem}>Add Item</Btn>
            </div>
            <table className="w-full text-xs">
              <thead><tr className="border-t border-border bg-muted/30">{['Product','Qty','Unit Cost (Rs.)','New Sale Price (Rs.)','Total',''].map(h=><th key={h} className="text-left p-3 font-semibold text-muted-foreground">{h}</th>)}</tr></thead>
              <tbody>
                {items.map((item, idx) => {
                  const lineTotal = (+item.qty || 0) * (+item.unit_cost || 0);
                  return (
                    <tr key={idx} className="border-t border-border">
                      <td className="p-2"><select value={item.product_id} onChange={e => updateItem(idx,'product_id',e.target.value)} className="w-full bg-input-background border border-border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary/30">
                        <option value="">Select Product</option>
                        {products.map(p=><option key={p.id} value={p.id}>{p.name} (Stock: {p.current_stock})</option>)}
                      </select></td>
                      <td className="p-2"><input type="number" min="1" value={item.qty} onChange={e=>updateItem(idx,'qty',e.target.value)} placeholder="0" className="w-16 bg-input-background border border-border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary/30"/></td>
                      <td className="p-2"><input type="number" min="0" value={item.unit_cost} onChange={e=>updateItem(idx,'unit_cost',e.target.value)} placeholder="0" className="w-24 bg-input-background border border-border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary/30"/></td>
                      <td className="p-2"><input type="number" min="0" value={item.sale_price} onChange={e=>updateItem(idx,'sale_price',e.target.value)} placeholder="Optional" className="w-24 bg-input-background border border-border rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary/30"/></td>
                      <td className="p-2 font-bold text-foreground">{PKR(lineTotal)}</td>
                      <td className="p-2"><button onClick={()=>removeItem(idx)} className="text-red-500 hover:text-red-700 text-sm font-bold">×</button></td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr className="border-t-2 border-border bg-muted/30"><td colSpan="4" className="p-3 text-right font-bold text-xs">Total:</td><td className="p-3 font-bold text-primary">{PKR(itemTotal)}</td><td/></tr></tfoot>
            </table>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Select label="Payment Status" options={[{value:'received',label:'Fully Paid'},{value:'partial',label:'Partial Payment'},{value:'ordered',label:'On Credit'}]} value={payStatus} onChange={setPayStatus}/>
            <Input label="Paid Amount (Rs.)" type="number" placeholder="0" value={paidAmount} onChange={setPaidAmount}/>
            <Select label="Payment Method" options={[{value:'cash',label:'Cash'},{value:'bank',label:'Bank Transfer'},{value:'easypaisa',label:'Easypaisa'},{value:'jazzcash',label:'JazzCash'}]} value={payMethod} onChange={setPayMethod}/>
          </div>
          <Input label="Notes" placeholder="Any notes about this purchase..." value={notes} onChange={setNotes} rows={2}/>
        </div>
      </Modal>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={`Purchase Order: ${viewing?.purchase_number}`} size="lg">
        {viewing && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[{label:'Supplier',value:viewing.supplier_name},{label:'Date',value:fmtDate(viewing.purchase_date)},{label:'Status',value:viewing.status}].map(({label,value})=>(
                <div key={label} className="bg-muted/50 rounded-xl p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-sm font-bold mt-0.5">{value}</p></div>
              ))}
            </div>
            <Table headers={['Product','Qty',{label:'Unit Cost',align:'right'},{label:'Total',align:'right'}]}>
              {(viewing.items || []).map((item, i) => (
                <Tr key={i}><Td>{item.product_name}</Td><Td>{item.qty} {item.unit||'Pcs'}</Td><Td align="right">{PKR(item.unit_cost)}</Td><Td align="right" className="font-bold">{PKR(item.line_total)}</Td></Tr>
              ))}
            </Table>
            <div className="flex justify-between items-center bg-muted/50 rounded-xl p-4">
              <span className="font-semibold">Total: {PKR(viewing.total_amount)}</span>
              <span className="text-emerald-600 font-semibold">Paid: {PKR(viewing.paid_amount)}</span>
              <div className="flex items-center gap-3">
                {viewing.due_amount > 0 ? (
                  <>
                    <span className="text-red-600 font-semibold">Due: {PKR(viewing.due_amount)}</span>
                    <Btn size="sm" variant="success" onClick={() => openRecordPayment(viewing)}>Record Payment</Btn>
                  </>
                ) : (
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">✓ Fully Paid</span>
                )}
              </div>
            </div>

            {viewing.payments && viewing.payments.length > 0 && (
              <div className="space-y-2 mt-4">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase">Payment History</h4>
                <div className="border border-border rounded-xl overflow-hidden text-xs">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-muted/50 border-b border-border text-[10px] text-muted-foreground uppercase font-semibold">
                        <th className="text-left p-2.5">Date</th>
                        <th className="text-left p-2.5">Paid By</th>
                        <th className="text-left p-2.5">Method</th>
                        <th className="text-left p-2.5">Reference</th>
                        <th className="text-right p-2.5">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {viewing.payments.map((p, idx) => (
                        <tr key={idx} className="hover:bg-muted/20">
                          <td className="p-2.5 text-muted-foreground">{fmtDate(p.payment_date)}</td>
                          <td className="p-2.5">{p.paid_by}</td>
                          <td className="p-2.5 capitalize">{p.payment_method}</td>
                          <td className="p-2.5 text-muted-foreground">{p.reference || '—'}</td>
                          <td className="p-2.5 text-right font-bold text-emerald-600">{PKR(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={showPayModal} onClose={() => !paying && setShowPayModal(false)} title="Record Purchase Payment" size="sm">
        {viewing && (
          <div className="space-y-4">
            <div className="bg-muted/50 rounded-xl p-4">
              <p className="text-sm font-bold text-foreground">{viewing.supplier_name}</p>
              <p className="text-xs text-muted-foreground font-mono">PO: {viewing.purchase_number}</p>
              <div className="flex gap-4 mt-3">
                <div><p className="text-xs text-muted-foreground">Total</p><p className="text-sm font-bold">{PKR(viewing.total_amount)}</p></div>
                <div><p className="text-xs text-muted-foreground">Paid</p><p className="text-sm font-bold text-emerald-600">{PKR(viewing.paid_amount)}</p></div>
                <div><p className="text-xs text-muted-foreground">Due</p><p className="text-sm font-bold text-red-600">{PKR(viewing.due_amount)}</p></div>
              </div>
            </div>
            <Input label="Payment Amount (Rs.) *" type="number" value={recordAmount} onChange={setRecordAmount} placeholder={viewing.due_amount.toString()}/>
            <Select label="Payment Method *" options={[{value:'cash',label:'Cash'},{value:'bank',label:'Bank Transfer'},{value:'easypaisa',label:'Easypaisa'},{value:'jazzcash',label:'JazzCash'}]} value={recordMethod} onChange={setRecordMethod}/>
            <Input label="Transaction Reference (Optional)" placeholder="TRN ID or check number" value={recordRef} onChange={setRecordRef}/>
            <Input label="Notes (Optional)" placeholder="Any payment notes..." value={recordNotes} onChange={setRecordNotes} rows={2}/>
            <div className="flex gap-3 pt-2">
              <Btn variant="ghost" onClick={() => setShowPayModal(false)} className="flex-1" disabled={paying}>Cancel</Btn>
              <Btn variant="success" className="flex-1" icon={DollarSign} loading={paying} onClick={submitPayment}>Record Payment</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
