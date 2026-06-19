import { useState, useEffect } from 'react';
import { RotateCcw, Plus, Search } from 'lucide-react';
import api from '../utils/api';
import { PKR, fmtDate } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, Table, Tr, Td, PageHeader, Spinner, EmptyState, Alert } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function Returns() {
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [invoiceNum, setInvoiceNum] = useState('');
  const [saleData, setSaleData] = useState(null);
  const [selectedItems, setSelectedItems] = useState({});
  const [returnType, setReturnType] = useState('return');
  const [reason, setReason] = useState('defective');
  const [notes, setNotes] = useState('');
  const [refundMethod, setRefundMethod] = useState('cash');
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try { const r = await api.get('/returns'); setReturns(r.data.data || []); }
    catch { toast.error('Failed to load returns'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const findInvoice = async () => {
    if (!invoiceNum) { toast.error('Enter invoice number'); return; }
    setSearching(true);
    try {
      const r = await api.get(`/sales?search=${invoiceNum}&limit=1`);
      const sale = r.data.data?.[0];
      if (!sale) { toast.error('Invoice not found'); setSaleData(null); setSearching(false); return; }
      const detail = await api.get(`/sales/${sale.id}`);
      setSaleData(detail.data.data);
      setSelectedItems({});
    } catch { toast.error('Failed to find invoice'); }
    setSearching(false);
  };

  const toggleItem = (itemId, qty) => {
    setSelectedItems(prev => prev[itemId] ? { ...prev, [itemId]: undefined } : { ...prev, [itemId]: qty });
  };

  const processReturn = async () => {
    const items = Object.entries(selectedItems).filter(([_, qty]) => qty > 0).map(([sale_item_id, qty]) => ({ sale_item_id: +sale_item_id, qty: +qty }));
    if (!items.length) { toast.error('Select at least one item'); return; }
    setSaving(true);
    try {
      await api.post('/returns', { sale_id: saleData.id, items, type: returnType, reason, notes, refund_method: refundMethod });
      toast.success('Return processed!'); setShowAdd(false); setSaleData(null); setInvoiceNum(''); setSelectedItems({}); load();
    } catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const returnTotal = saleData ? Object.entries(selectedItems).filter(([_,q])=>q>0).reduce((s,[id,qty]) => { const item = saleData.items?.find(i=>i.id===+id); return s + (item ? item.unit_price * qty : 0); }, 0) : 0;

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Returns & Exchanges" subtitle={`${returns.length} returns processed`} actions={<Btn size="sm" icon={Plus} onClick={() => setShowAdd(true)}>Process Return</Btn>}/>

      {loading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div> : returns.length === 0 ? (
        <EmptyState icon={RotateCcw} title="No returns yet" action={<Btn size="sm" icon={Plus} onClick={() => setShowAdd(true)}>Process Return</Btn>}/>
      ) : (
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <Table headers={['Return #','Original Invoice','Customer','Type','Amount','Reason','Date']}>
            {returns.map(r => (
              <Tr key={r.id}>
                <Td className="font-mono font-semibold text-blue-600 dark:text-blue-400">{r.return_number}</Td>
                <Td className="font-mono text-xs text-muted-foreground">{r.sale_id}</Td>
                <Td>{r.customer_name || 'Walk-in'}</Td>
                <Td><Badge variant={r.type==='return'?'warning':r.type==='exchange'?'info':'danger'}>{r.type}</Badge></Td>
                <Td className="font-bold">{PKR(r.total_amount)}</Td>
                <Td className="text-xs text-muted-foreground capitalize">{r.reason || '—'}</Td>
                <Td className="text-xs text-muted-foreground">{fmtDate(r.return_date)}</Td>
              </Tr>
            ))}
          </Table>
        </div>
      )}

      <Modal open={showAdd} onClose={() => !saving && setShowAdd(false)} title="Process Return / Exchange" size="lg"
        footer={saleData && <div className="flex gap-3 justify-end"><Btn variant="ghost" onClick={() => setShowAdd(false)} disabled={saving}>Cancel</Btn><Btn loading={saving} onClick={processReturn} icon={RotateCcw}>Process Return</Btn></div>}>
        <div className="space-y-4">
          <div className="flex gap-3">
            <div className="flex-1"><Input label="Original Invoice Number" placeholder="INV-2026-XXXXX" value={invoiceNum} onChange={setInvoiceNum}/></div>
            <div className="flex items-end"><Btn loading={searching} onClick={findInvoice} icon={Search}>Find Invoice</Btn></div>
          </div>

          {saleData && (
            <>
              <div className="bg-muted/50 rounded-xl p-3">
                <p className="text-xs font-semibold text-foreground">{saleData.invoice_number} · {saleData.customer_name || 'Walk-in'} · {fmtDate(saleData.sale_date)} · {PKR(saleData.total_amount)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-muted-foreground mb-2">SELECT ITEMS TO RETURN</p>
                <div className="border border-border rounded-xl overflow-hidden">
                  {saleData.items?.map(item => (
                    <div key={item.id} className="flex items-center gap-3 p-3 border-b border-border last:border-0">
                      <input type="checkbox" checked={!!selectedItems[item.id]} onChange={() => toggleItem(item.id, item.qty)} className="w-4 h-4 rounded accent-blue-600"/>
                      <div className="flex-1"><p className="text-xs font-semibold text-foreground">{item.product_name}</p><p className="text-[10px] text-muted-foreground">Qty: {item.qty} · {PKR(item.unit_price)} each</p></div>
                      {selectedItems[item.id] && (
                        <input type="number" min="1" max={item.qty} value={selectedItems[item.id] || 1} onChange={e => setSelectedItems(p => ({...p,[item.id]:+e.target.value}))}
                          className="w-16 bg-input-background border border-border rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary/30"/>
                      )}
                      <p className="text-xs font-bold text-foreground">{PKR(item.unit_price * item.qty)}</p>
                    </div>
                  ))}
                </div>
              </div>
              {returnTotal > 0 && <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/30 rounded-xl p-3 flex justify-between"><span className="text-xs font-semibold text-blue-700 dark:text-blue-300">Return Amount:</span><span className="text-sm font-bold text-blue-700 dark:text-blue-300">{PKR(returnTotal)}</span></div>}
              <div className="grid grid-cols-2 gap-4">
                <Select label="Return Type" options={[{value:'return',label:'Return to Stock'},{value:'exchange',label:'Product Exchange'},{value:'refund',label:'Cash Refund'}]} value={returnType} onChange={setReturnType}/>
                <Select label="Reason" options={[{value:'defective',label:'Defective / Not Working'},{value:'wrong',label:'Wrong Item'},{value:'size',label:'Size / Color Issue'},{value:'changed_mind',label:'Changed Mind'},{value:'other',label:'Other'}]} value={reason} onChange={setReason}/>
                {returnType !== 'exchange' && <Select label="Refund Method" options={[{value:'cash',label:'Cash'},{value:'easypaisa',label:'Easypaisa'},{value:'jazzcash',label:'JazzCash'},{value:'bank',label:'Bank Transfer'}]} value={refundMethod} onChange={setRefundMethod}/>}
                <Input label="Notes" placeholder="Additional details..." value={notes} onChange={setNotes}/>
              </div>
            </>
          )}
          {!saleData && <Alert type="info">Enter the original invoice number above and click "Find Invoice" to load items.</Alert>}
        </div>
      </Modal>
    </div>
  );
}
