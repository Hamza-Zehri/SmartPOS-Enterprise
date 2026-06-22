import { useState, useEffect } from 'react';
import { Package, AlertTriangle, ArrowUpRight, ArrowDownRight, Plus, RefreshCw, ShoppingBag } from 'lucide-react';
import api from '../utils/api';
import { PKR, PKR_SHORT } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, StatCard, Table, Tr, Td, Spinner, EmptyState, Alert, PageHeader, SearchInput, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [showAdjust, setShowAdjust] = useState(false);
  const [adjustSearch, setAdjustSearch] = useState('');
  const [adjProduct, setAdjProduct] = useState('');
  const [adjType, setAdjType] = useState('add');
  const [adjQty, setAdjQty] = useState('');
  const [adjReason, setAdjReason] = useState('count');
  const [adjNotes, setAdjNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get('/products?limit=500');
      setProducts(r.data.data || []);
    } catch { toast.error('Failed to load'); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const doAdjust = async () => {
    if (!adjProduct || !adjQty) { toast.error('Select product and enter quantity'); return; }
    setSaving(true);
    try {
      await api.post('/products/stock-adjust', { product_id: +adjProduct, type: adjType, qty: +adjQty, reason: adjReason, notes: adjNotes });
      toast.success('Stock adjusted successfully');
      setShowAdjust(false); setAdjustSearch(''); setAdjProduct(''); setAdjQty(''); setAdjNotes('');
      load();
    } catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const closeAdjust = () => {
    if (saving) return;
    setShowAdjust(false);
    setAdjustSearch('');
  };

  const matchesSearch = (product, term) => {
    const q = term.trim().toLowerCase();
    if (!q) return true;
    return [product.name, product.sku, product.barcode, product.category_name]
      .filter(Boolean)
      .some(value => value.toString().toLowerCase().includes(q));
  };

  const lowStock = products.filter(p => p.current_stock <= p.min_stock && p.current_stock > 0);
  const outOfStock = products.filter(p => p.current_stock <= 0);
  const totalValue = products.reduce((s, p) => s + p.current_stock * p.cost_price, 0);
  const tabProducts = tab === 'low-stock' ? lowStock : tab === 'out-of-stock' ? outOfStock : products;
  const filteredProducts = tabProducts.filter(p => matchesSearch(p, search));
  const selectedAdjustProduct = products.find(p => p.id.toString() === adjProduct);
  const filteredAdjustProducts = products.filter(p => matchesSearch(p, adjustSearch));
  const adjustProducts = selectedAdjustProduct && !filteredAdjustProducts.some(p => p.id === selectedAdjustProduct.id)
    ? [selectedAdjustProduct, ...filteredAdjustProducts]
    : filteredAdjustProducts;

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Inventory Management" subtitle="Real-time stock tracking" actions={
        <><Btn variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Refresh</Btn>
          <Btn size="sm" icon={Plus} onClick={() => setShowAdjust(true)}>Stock Adjustment</Btn></>
      }/>

      <div className="grid grid-cols-4 gap-4">
        <StatCard title="Total Products" value={products.length.toString()} sub="Active products" icon={Package} color="blue"/>
        <StatCard title="Stock Value" value={PKR_SHORT(totalValue)} sub="At cost price" icon={Package} color="indigo"/>
        <StatCard title="Low Stock" value={lowStock.length.toString()} sub="Need reorder soon" icon={AlertTriangle} color="amber"/>
        <StatCard title="Out of Stock" value={outOfStock.length.toString()} sub="Urgent reorder" icon={AlertTriangle} color="red"/>
      </div>

      <div className="flex gap-1 bg-muted rounded-xl p-1 w-fit">
        {['overview','low-stock','out-of-stock'].map(t => (
          <button key={t} onClick={() => setTab(t)} className={cn('px-4 py-2 rounded-lg text-xs font-semibold capitalize transition-all', tab===t ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {t === 'low-stock' ? `Low Stock (${lowStock.length})` : t === 'out-of-stock' ? `Out of Stock (${outOfStock.length})` : 'All Products'}
          </button>
        ))}
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div> : (
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="p-4 border-b border-border">
            <SearchInput value={search} onChange={setSearch} placeholder="Search by product name, SKU, barcode, category..."/>
          </div>
          {filteredProducts.length === 0 ? (
            <EmptyState icon={Package} title="No products found" description="Try a different product name, SKU, barcode, or category."/>
          ) : (
          <Table headers={['Product','Category',{label:'Current Stock',align:'center'},{label:'Min Level',align:'center'},{label:'Stock Value',align:'right'},'Status','Actions']}>
            {filteredProducts.map(p => {
              const pct = Math.min(100, (p.current_stock / Math.max(1, p.min_stock * 3)) * 100);
              return (
                <Tr key={p.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-muted flex-shrink-0 overflow-hidden">
                        {p.image_path ? <img src={`http://127.0.0.1:4321${p.image_path}`} alt={p.name} className="w-full h-full object-cover"/> : <Package className="w-4 h-4 m-2 text-muted-foreground opacity-40"/>}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-foreground">{p.name}</p>
                        <div className="w-20 h-1.5 bg-muted rounded-full mt-1 overflow-hidden">
                          <div className={cn('h-full rounded-full transition-all', pct < 30 ? 'bg-red-500' : pct < 60 ? 'bg-amber-500' : 'bg-emerald-500')} style={{width:`${pct}%`}}/>
                        </div>
                      </div>
                    </div>
                  </Td>
                  <Td>{p.category_name || '—'}</Td>
                  <Td align="center" className="font-bold">{p.current_stock} {p.unit}</Td>
                  <Td align="center" className="text-muted-foreground">{p.min_stock}</Td>
                  <Td align="right">{PKR(p.current_stock * p.cost_price)}</Td>
                  <Td><Badge variant={p.current_stock<=0?'danger':p.current_stock<=p.min_stock?'warning':'success'}>{p.current_stock<=0?'Out of Stock':p.current_stock<=p.min_stock?'Low Stock':'In Stock'}</Badge></Td>
                  <Td>
                    <Btn size="sm" variant="ghost" icon={Plus} onClick={() => { setAdjProduct(p.id.toString()); setAdjType('add'); setShowAdjust(true); }}>Adjust</Btn>
                  </Td>
                </Tr>
              );
            })}
          </Table>
          )}
        </div>
      )}

      {lowStock.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3"><AlertTriangle className="w-4 h-4 text-amber-600"/>
            <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-400">Reorder Recommendation</h4></div>
          <p className="text-xs text-amber-700 dark:text-amber-400 mb-3">{lowStock.length} products need restocking soon.</p>
          <Btn variant="warning" size="sm" icon={ShoppingBag}>Create Purchase Order</Btn>
        </div>
      )}

      <Modal open={showAdjust} onClose={closeAdjust} title="Stock Adjustment" size="md"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={closeAdjust} disabled={saving}>Cancel</Btn><Btn loading={saving} onClick={doAdjust}>Apply Adjustment</Btn></div>}>
        <div className="space-y-4">
          <Alert type="warning">Stock adjustments are permanently logged to the audit trail.</Alert>
          <SearchInput value={adjustSearch} onChange={setAdjustSearch} placeholder="Search product to adjust..."/>
          <Select label="Product *" required options={[{value:'',label:adjustProducts.length ? 'Select Product' : 'No matching products'},...adjustProducts.map(p=>({value:p.id.toString(),label:`${p.name} (Stock: ${p.current_stock} ${p.unit})`}))]} value={adjProduct} onChange={setAdjProduct}/>
          <Select label="Adjustment Type *" required options={[{value:'add',label:'Add to Stock'},{value:'remove',label:'Remove from Stock'},{value:'set',label:'Set to Exact Quantity'}]} value={adjType} onChange={setAdjType}/>
          <Input label="Quantity *" type="number" min="0" placeholder="Enter quantity" value={adjQty} onChange={setAdjQty} required/>
          <Select label="Reason *" required options={[{value:'count',label:'Physical Count Correction'},{value:'purchase',label:'New Purchase / Received'},{value:'damage',label:'Damaged / Expired'},{value:'theft',label:'Theft / Loss'},{value:'return',label:'Customer Return'},{value:'other',label:'Other'}]} value={adjReason} onChange={setAdjReason}/>
          <Input label="Notes (Optional)" placeholder="Additional details..." value={adjNotes} onChange={setAdjNotes} rows={2}/>
          {adjProduct && adjQty && products.find(p=>p.id.toString()===adjProduct) && (
            <div className="bg-muted/50 rounded-xl p-3 text-xs">
              {(() => { const p = products.find(x=>x.id.toString()===adjProduct); const after = adjType==='add'?p.current_stock + +adjQty : adjType==='remove'?Math.max(0,p.current_stock - +adjQty) : +adjQty; return <p>Stock will change: <strong>{p.current_stock}</strong> → <strong className={after<p.min_stock?'text-red-500':'text-emerald-600'}>{after} {p.unit}</strong></p>; })()}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
