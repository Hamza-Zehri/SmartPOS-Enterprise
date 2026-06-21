import { useState, useEffect, useRef } from 'react';
import { Plus, Search, Edit2, Trash2, Eye, Package, Download, Upload, Hash, FileText, CheckCircle2, AlertTriangle, X, Image } from 'lucide-react';
import Papa from 'papaparse';
import api from '../utils/api';
import { PKR, margin, fmtDate } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, PageHeader, Table, Tr, Td, Spinner, EmptyState, SearchInput, Alert, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

const UNITS = [{value:'Pcs',label:'Pieces'},{value:'Kg',label:'Kilogram'},{value:'Ltr',label:'Litre'},{value:'Box',label:'Box'},{value:'Set',label:'Set'},{value:'Dozen',label:'Dozen'},{value:'Meter',label:'Meter'}];
const GST_RATES = [{value:'0',label:'0% (Exempt)'},{value:'5',label:'5%'},{value:'10',label:'10%'},{value:'17',label:'17% (Standard)'},{value:'25',label:'25%'}];
const EMPTY_FORM = { name:'', sku:'', barcode:'', category_id:'', description:'', sale_price:'', price_editable:0, cost_price:'', tax_rate:'17', unit:'Pcs', min_stock:'5', current_stock:'0', warranty_months:'0' };

// ─── CSV Template columns ─────────────────────────────────────────────────────
const CSV_COLUMNS = ['name','sku','barcode','category','description','cost_price','sale_price','price_editable','tax_rate','unit','current_stock','min_stock','warranty_months'];
const CSV_SAMPLE_ROWS = [
  ['Samsung Galaxy A54','SGA54','6934177777093','Electronics','Samsung Galaxy A54 5G Smartphone','42000','48000','0','17','Pcs','10','3','12'],
  ['Coca Cola 500ml','CC500','','Beverages','Coca Cola cold drink 500ml','60','80','0','0','Pcs','100','20','0'],
  ['Basmati Rice 5kg','RICE5KG','','Grocery','Super Kernel Basmati Rice','1200','1500','1','0','Kg','50','10','0'],
];

function downloadCSV(filename, rows) {
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formImage, setFormImage] = useState(null); // { preview, localPath }
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  // Import
  const [showImport, setShowImport] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [importErrors, setImportErrors] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importDone, setImportDone] = useState(null);
  const fileInputRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const [p, c] = await Promise.all([
        api.get(`/products?limit=500${search?'&search='+search:''}${filterCat?'&category='+filterCat:''}${filterStatus?'&status='+filterStatus:''}`),
        api.get('/categories')
      ]);
      setProducts(p.data.data || []);
      setCategories(c.data.data || []);
    } catch { toast.error('Failed to load products'); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [search, filterCat, filterStatus]);

  const f = k => v => setForm(p => ({ ...p, [k]: v }));

  const openAdd = () => { setForm(EMPTY_FORM); setEditing(null); setFormImage(null); setShowAdd(true); };
  const openEdit = (p) => {
    setForm({ name:p.name, sku:p.sku, barcode:p.barcode||'', category_id:p.category_id?.toString()||'', description:p.description||'', sale_price:p.sale_price, price_editable:+(p.price_editable||0), cost_price:p.cost_price, tax_rate:p.tax_rate?.toString()||'0', unit:p.unit||'Pcs', min_stock:p.min_stock, current_stock:p.current_stock, warranty_months:p.warranty_months||0 });
    setFormImage(p.image_path ? { preview: `http://127.0.0.1:4321${p.image_path}`, localPath: null } : null);
    setEditing(p);
    setShowAdd(true);
  };

  // ─── Product image picker (Electron dialog) ───────────────────────────────
  const pickImage = async () => {
    if (window.electronAPI?.selectImageFile) {
      const result = await window.electronAPI.selectImageFile();
      if (!result.canceled && result.filePaths?.[0]) {
        const localPath = result.filePaths[0];
        setFormImage({ preview: `file:///${localPath.replace(/\\/g,'/')}`, localPath });
      }
    } else {
      // Fallback for dev: use file input
      fileInputRef.current?.click();
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFormImage({ preview: url, file });
    e.target.value = '';
  };

  // Upload image and return path
  const uploadImage = async () => {
    if (!formImage) return null;
    try {
      if (formImage.localPath) {
        // Electron path — use upload-local
        const r = await api.post('/upload-local', { localPath: formImage.localPath, type: 'products' });
        return r.data.data.path;
      } else if (formImage.file) {
        // Web File input fallback
        const fd = new FormData();
        fd.append('file', formImage.file);
        fd.append('type', 'products');
        const r = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        return r.data.data.path;
      }
    } catch (e) {
      toast.error('Image upload failed: ' + (e.response?.data?.error || e.message));
    }
    return null;
  };

  const save = async () => {
    if (!form.name || !form.sku || !form.sale_price) { toast.error('Name, SKU, and sale price required'); return; }
    setSaving(true);
    try {
      let image_path = editing?.image_path || null;
      if (formImage?.localPath || formImage?.file) {
        const uploaded = await uploadImage();
        if (uploaded) image_path = uploaded;
      }
      const payload = { ...form, sale_price: +form.sale_price, price_editable: form.price_editable ? 1 : 0, cost_price: +form.cost_price||0, tax_rate: +form.tax_rate||0, min_stock: +form.min_stock||5, current_stock: +form.current_stock||0, warranty_months: +form.warranty_months||0, category_id: form.category_id||null, barcode: form.barcode||null, image_path };
      if (editing) await api.put(`/products/${editing.id}`, payload);
      else await api.post('/products', payload);
      toast.success(editing ? 'Product updated' : 'Product created');
      setShowAdd(false);
      load();
    } catch(e) { toast.error(e.response?.data?.error || 'Failed to save'); }
    setSaving(false);
  };

  const deleteProduct = async (id) => {
    try {
      await api.delete(`/products/${id}`);
      toast.success('Product deleted');
      setDeleting(null);
      load();
    } catch(e) { toast.error(e.response?.data?.error || 'Cannot delete'); }
  };

  // ─── EXPORT CSV ───────────────────────────────────────────────────────────
  const exportCSV = () => {
    if (!products.length) { toast.error('No products to export'); return; }
    const rows = [CSV_COLUMNS, ...products.map(p => [
      p.name, p.sku, p.barcode||'', p.category_name||'', p.description||'',
      p.cost_price, p.sale_price, +(p.price_editable||0), p.tax_rate, p.unit, p.current_stock, p.min_stock, p.warranty_months||0
    ])];
    downloadCSV(`SmartPOS_Products_${new Date().toISOString().slice(0,10)}.csv`, rows);
    toast.success(`Exported ${products.length} products`);
  };

  // ─── DOWNLOAD TEMPLATE ────────────────────────────────────────────────────
  const downloadTemplate = () => {
    downloadCSV('SmartPOS_Products_Template.csv', [CSV_COLUMNS, ...CSV_SAMPLE_ROWS]);
    toast.success('Template downloaded — fill it and import!');
  };

  // ─── IMPORT: parse CSV file ───────────────────────────────────────────────
  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data, errors }) => {
        if (errors.length) { toast.error('CSV parse error: ' + errors[0].message); return; }
        // Validate rows
        const validated = [];
        const errs = [];
        data.forEach((row, i) => {
          const rowNum = i + 2;
          const name = (row.name || row.Name || '').trim();
          const sku = (row.sku || row.SKU || '').trim();
          const sale_price = parseFloat(row.sale_price || row['Sale Price'] || 0);
          const priceEditableRaw = row.price_editable === undefined ? '' : String(row.price_editable).trim();
          if (!name) errs.push(`Row ${rowNum}: "name" is required`);
          if (!sku) errs.push(`Row ${rowNum}: "sku" is required`);
          if (!sale_price) errs.push(`Row ${rowNum}: "sale_price" must be > 0`);
          if (priceEditableRaw !== '1' && priceEditableRaw !== '0') errs.push(`Row ${rowNum}: price_editable must be 1 or 0`);
          if (name && sku && sale_price && (priceEditableRaw === '1' || priceEditableRaw === '0')) {
            validated.push({
              _rowNum: rowNum,
              name,
              sku,
              barcode: (row.barcode || '').trim() || null,
              category: (row.category || '').trim(),
              description: (row.description || '').trim() || null,
              cost_price: parseFloat(row.cost_price || 0) || 0,
              sale_price,
              price_editable: parseInt(priceEditableRaw, 10),
              tax_rate: parseFloat(row.tax_rate ?? 17) || 0,
              unit: (row.unit || 'Pcs').trim(),
              current_stock: parseInt(row.current_stock || 0) || 0,
              min_stock: parseInt(row.min_stock || 5) || 5,
              warranty_months: parseInt(row.warranty_months || 0) || 0,
            });
          }
        });
        setImportRows(validated);
        setImportErrors(errs);
        setImportDone(null);
        setShowImport(true);
      },
      error: (err) => toast.error('Failed to read file: ' + err.message),
    });
  };

  const runImport = async () => {
    if (!importRows.length) { toast.error('No valid rows to import'); return; }
    setImporting(true);
    let success = 0, failed = 0, skipped = 0;
    const newErrors = [...importErrors];

    // Build a quick map of category name → id
    const catMap = {};
    categories.forEach(c => { catMap[c.name.toLowerCase()] = c.id; });

    for (const row of importRows) {
      const category_id = catMap[row.category.toLowerCase()] || null;
      try {
        await api.post('/products', {
          name: row.name, sku: row.sku, barcode: row.barcode,
          category_id, description: row.description,
          cost_price: row.cost_price, sale_price: row.sale_price,
          tax_rate: row.tax_rate, unit: row.unit,
          current_stock: row.current_stock, min_stock: row.min_stock,
          warranty_months: row.warranty_months,
          price_editable: row.price_editable,
        });
        success++;
      } catch(e) {
        const msg = e.response?.data?.error || e.message;
        if (msg?.toLowerCase().includes('already exists')) {
          skipped++;
          newErrors.push(`Row ${row._rowNum} (${row.sku}): SKU already exists — skipped`);
        } else {
          failed++;
          newErrors.push(`Row ${row._rowNum} (${row.name}): ${msg}`);
        }
      }
    }
    setImportErrors(newErrors);
    setImportDone({ success, failed, skipped });
    setImporting(false);
    if (success > 0) { load(); toast.success(`Imported ${success} products!`); }
  };

  const closeImport = () => { setShowImport(false); setImportRows([]); setImportErrors([]); setImportDone(null); };

  return (
    <div className="p-6">
      {/* Hidden file input for CSV */}
      <input type="file" accept=".csv,text/csv" className="hidden" id="csv-import-input" onChange={handleImportFile}/>
      {/* Hidden file input for image fallback */}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileInputChange}/>

      <PageHeader title="Products" subtitle={`${products.length} products`} actions={
        <>
          <Btn variant="ghost" size="sm" icon={FileText} onClick={downloadTemplate}>Template</Btn>
          <Btn variant="ghost" size="sm" icon={Upload} onClick={() => document.getElementById('csv-import-input').click()}>Import CSV</Btn>
          <Btn variant="ghost" size="sm" icon={Download} onClick={exportCSV}>Export CSV</Btn>
          <Btn size="sm" icon={Plus} onClick={openAdd}>Add Product</Btn>
        </>
      }/>

      <div className="bg-card rounded-2xl border border-border shadow-sm">
        <div className="flex items-center gap-3 p-4 border-b border-border flex-wrap">
          <div className="flex-1 min-w-48"><SearchInput value={search} onChange={setSearch} placeholder="Search by name, SKU, barcode..."/></div>
          <Select options={[{value:'',label:'All Categories'},...categories.map(c=>({value:c.id.toString(),label:c.name}))]} value={filterCat} onChange={setFilterCat}/>
          <Select options={[{value:'',label:'All Status'},{value:'low',label:'Low Stock'},{value:'out',label:'Out of Stock'}]} value={filterStatus} onChange={setFilterStatus}/>
        </div>

        {loading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div> : products.length === 0 ? (
          <EmptyState icon={Package} title="No products found" description="Add your first product or import from CSV" action={
            <div className="flex gap-2">
              <Btn size="sm" variant="ghost" icon={Upload} onClick={() => document.getElementById('csv-import-input').click()}>Import CSV</Btn>
              <Btn size="sm" icon={Plus} onClick={openAdd}>Add Product</Btn>
            </div>
          }/>
        ) : (
          <Table headers={['Product','SKU / Barcode','Category','Cost Price',{label:'Sale Price',align:'right'},{label:'Margin',align:'center'},{label:'Stock',align:'center'},'Actions']}>
            {products.map(p => {
              const m = margin(p.sale_price, p.cost_price);
              return (
                <Tr key={p.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-muted flex-shrink-0 overflow-hidden">
                        {p.image_path ? <img src={`http://127.0.0.1:4321${p.image_path}`} alt={p.name} className="w-full h-full object-cover"/> : <Package className="w-5 h-5 m-2.5 text-muted-foreground opacity-40"/>}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{p.name}</p>
                        <p className="text-[10px] text-muted-foreground">{p.unit} · GST {p.tax_rate}%</p>
                      </div>
                    </div>
                  </Td>
                  <Td><p className="text-xs font-mono font-semibold">{p.sku}</p>{p.barcode&&<p className="text-[10px] font-mono text-muted-foreground">{p.barcode}</p>}</Td>
                  <Td>{p.category_name ? <Badge variant="secondary">{p.category_name}</Badge> : <span className="text-muted-foreground text-xs">—</span>}</Td>
                  <Td className="text-muted-foreground">{PKR(p.cost_price)}</Td>
                  <Td align="right" className="font-bold">{PKR(p.sale_price)}</Td>
                  <Td align="center"><Badge variant={m>25?'success':m>10?'warning':'danger'}>{m}%</Badge></Td>
                  <Td align="center"><Badge variant={p.current_stock<=0?'danger':p.current_stock<=p.min_stock?'warning':'success'}>{p.current_stock} {p.unit}</Badge></Td>
                  <Td>
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={() => setViewing(p)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-blue-100 dark:hover:bg-blue-900/20 text-blue-600 transition-colors" title="View"><Eye className="w-3.5 h-3.5"/></button>
                      <button onClick={() => openEdit(p)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-amber-100 dark:hover:bg-amber-900/20 text-amber-600 transition-colors" title="Edit"><Edit2 className="w-3.5 h-3.5"/></button>
                      <button onClick={() => setDeleting(p)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-red-100 dark:hover:bg-red-900/20 text-red-600 transition-colors" title="Delete"><Trash2 className="w-3.5 h-3.5"/></button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}
      </div>

      {/* ── Add/Edit Modal ── */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={editing ? 'Edit Product' : 'Add New Product'} size="lg"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Btn><Btn loading={saving} onClick={save} icon={editing ? Edit2 : Plus}>{editing ? 'Update Product' : 'Save Product'}</Btn></div>}>
        <div className="grid grid-cols-2 gap-4">
          {/* Image picker */}
          <div className="col-span-2">
            <label className="text-xs font-medium text-muted-foreground block mb-2">Product Photo (Optional)</label>
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-xl bg-muted border-2 border-dashed border-border flex items-center justify-center overflow-hidden flex-shrink-0 cursor-pointer hover:border-primary/50 transition-colors" onClick={pickImage}>
                {formImage ? (
                  <img src={formImage.preview} alt="preview" className="w-full h-full object-cover rounded-xl"/>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-muted-foreground">
                    <Image className="w-6 h-6 opacity-40"/>
                    <span className="text-[9px]">Click to add</span>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <Btn variant="secondary" size="sm" icon={Image} onClick={pickImage}>
                  {formImage ? 'Change Photo' : 'Upload Photo'}
                </Btn>
                {formImage && (
                  <button onClick={() => setFormImage(null)} className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1">
                    <X className="w-3 h-3"/>Remove photo
                  </button>
                )}
                <p className="text-[10px] text-muted-foreground">JPG, PNG · Max 10MB · Shows in POS grid</p>
              </div>
            </div>
          </div>

          <div className="col-span-2"><Input label="Product Name" required placeholder="e.g. Samsung Galaxy A54 5G" value={form.name} onChange={f('name')}/></div>
          <Input label="SKU" required placeholder="e.g. SGA54" value={form.sku} onChange={f('sku')}/>
          <Input label="Barcode (EAN-13 / QR)" placeholder="Scan or enter" value={form.barcode} onChange={f('barcode')} icon={Hash}/>
          <Select label="Category" options={[{value:'',label:'Select Category'},...categories.map(c=>({value:c.id.toString(),label:c.name}))]} value={form.category_id} onChange={f('category_id')}/>
          <Select label="Unit" options={UNITS} value={form.unit} onChange={f('unit')}/>
          <Input label="Cost Price (Rs.)" type="number" placeholder="0" value={form.cost_price} onChange={f('cost_price')} required/>
          <Input label="Sale Price (Rs.)" type="number" placeholder="0" value={form.sale_price} onChange={f('sale_price')} required/>
          <label className="flex items-center gap-2 cursor-pointer self-end pb-2">
            <input type="checkbox" checked={!!form.price_editable} onChange={e => f('price_editable')(e.target.checked ? 1 : 0)} className="w-4 h-4 rounded accent-blue-600"/>
            <span className="text-xs font-medium text-foreground">Price Editable</span>
          </label>
          <Input label="Current Stock" type="number" placeholder="0" value={form.current_stock} onChange={f('current_stock')}/>
          <Input label="Min Stock Alert" type="number" placeholder="5" value={form.min_stock} onChange={f('min_stock')}/>
          <Select label="GST Rate" options={GST_RATES} value={form.tax_rate} onChange={f('tax_rate')}/>
          <Input label="Warranty (Months)" type="number" placeholder="0" value={form.warranty_months} onChange={f('warranty_months')}/>
          <div className="col-span-2"><Input label="Description (Optional)" placeholder="Product description..." value={form.description} onChange={f('description')} rows={2}/></div>
          {form.sale_price && form.cost_price && (
            <div className="col-span-2 bg-muted/50 rounded-xl p-3 flex gap-6">
              <div><p className="text-xs text-muted-foreground">Gross Margin</p><p className="text-sm font-bold text-emerald-600">{margin(+form.sale_price, +form.cost_price)}%</p></div>
              <div><p className="text-xs text-muted-foreground">Profit per unit</p><p className="text-sm font-bold text-foreground">{PKR(+form.sale_price - +form.cost_price)}</p></div>
            </div>
          )}
        </div>
      </Modal>

      {/* ── View Modal ── */}
      <Modal open={!!viewing} onClose={() => setViewing(null)} title="Product Details" size="md">
        {viewing && (
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="w-20 h-20 rounded-xl bg-muted flex-shrink-0 overflow-hidden">
                {viewing.image_path ? <img src={`http://127.0.0.1:4321${viewing.image_path}`} className="w-full h-full object-cover"/> : <Package className="w-10 h-10 m-5 text-muted-foreground opacity-30"/>}
              </div>
              <div><h3 className="font-bold text-foreground text-base">{viewing.name}</h3>
                <p className="text-xs text-muted-foreground mt-1">SKU: {viewing.sku} · {viewing.category_name || 'Uncategorized'}</p>
                <div className="flex gap-2 mt-2">
                  <Badge variant={viewing.current_stock<=0?'danger':viewing.current_stock<=viewing.min_stock?'warning':'success'}>{viewing.current_stock} {viewing.unit}</Badge>
                  <Badge variant="secondary">GST {viewing.tax_rate}%</Badge>
                  {viewing.price_editable === 1 && <Badge variant="info">Price Editable</Badge>}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[{label:'Sale Price',value:PKR(viewing.sale_price)},{label:'Cost Price',value:PKR(viewing.cost_price)},{label:'Margin',value:`${margin(viewing.sale_price,viewing.cost_price)}%`}].map(({label,value})=>(
                <div key={label} className="bg-muted/50 rounded-xl p-3 text-center"><p className="text-xs text-muted-foreground">{label}</p><p className="text-sm font-bold mt-0.5">{value}</p></div>
              ))}
            </div>
            {viewing.barcode && <div className="bg-muted/50 rounded-xl p-3"><p className="text-xs text-muted-foreground">Barcode</p><p className="text-sm font-mono font-bold">{viewing.barcode}</p></div>}
            {viewing.warranty_months > 0 && <div className="bg-blue-50 dark:bg-blue-900/10 rounded-xl p-3"><p className="text-xs text-blue-600 dark:text-blue-400">Warranty: {viewing.warranty_months} months</p></div>}
            <div className="flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => { setViewing(null); openEdit(viewing); }} icon={Edit2}>Edit Product</Btn>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Delete Confirm ── */}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete Product" size="sm">
        {deleting && (
          <div className="space-y-4">
            <Alert type="danger">Are you sure you want to delete <strong>{deleting.name}</strong>? This action cannot be undone.</Alert>
            <div className="flex gap-3 justify-end">
              <Btn variant="ghost" onClick={() => setDeleting(null)}>Cancel</Btn>
              <Btn variant="danger" onClick={() => deleteProduct(deleting.id)} icon={Trash2}>Delete Product</Btn>
            </div>
          </div>
        )}
      </Modal>

      {/* ── CSV Import Modal ── */}
      <Modal open={showImport} onClose={closeImport} title="Import Products from CSV" size="lg">
        <div className="space-y-5">
          {/* Stats bar */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-800/30 rounded-xl p-3 text-center">
              <p className="text-xs text-muted-foreground">Valid Rows</p>
              <p className="text-2xl font-bold text-emerald-600">{importRows.length}</p>
            </div>
            <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30 rounded-xl p-3 text-center">
              <p className="text-xs text-muted-foreground">Errors</p>
              <p className="text-2xl font-bold text-red-600">{importErrors.length}</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/30 rounded-xl p-3 text-center">
              <p className="text-xs text-muted-foreground">Categories</p>
              <p className="text-2xl font-bold text-primary">{categories.length}</p>
            </div>
          </div>

          {/* Import result */}
          {importDone && (
            <div className={cn('rounded-xl p-4 flex items-start gap-3', importDone.failed > 0 ? 'bg-amber-50 dark:bg-amber-900/10 border border-amber-200' : 'bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200')}>
              <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5"/>
              <div>
                <p className="text-sm font-bold text-foreground">Import Complete</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  ✅ {importDone.success} imported · ⏭ {importDone.skipped} skipped (duplicate SKU) · ❌ {importDone.failed} failed
                </p>
              </div>
            </div>
          )}

          {/* Preview table */}
          {importRows.length > 0 && !importDone && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-2">Preview (first 5 rows)</p>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="text-xs w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      {['#','Name','SKU','Category','Cost','Sale','Stock'].map(h => (
                        <th key={h} className="px-3 py-2 text-left font-semibold text-muted-foreground">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {importRows.slice(0,5).map((row, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="px-3 py-2 text-muted-foreground">{row._rowNum}</td>
                        <td className="px-3 py-2 font-medium">{row.name}</td>
                        <td className="px-3 py-2 font-mono">{row.sku}</td>
                        <td className="px-3 py-2">{row.category || <span className="text-muted-foreground">—</span>}</td>
                        <td className="px-3 py-2">{PKR(row.cost_price)}</td>
                        <td className="px-3 py-2 font-bold text-primary">{PKR(row.sale_price)}</td>
                        <td className="px-3 py-2">{row.current_stock}</td>
                      </tr>
                    ))}
                    {importRows.length > 5 && (
                      <tr className="border-t border-border">
                        <td colSpan={7} className="px-3 py-2 text-center text-muted-foreground">
                          + {importRows.length - 5} more rows
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Validation errors */}
          {importErrors.length > 0 && (
            <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30 rounded-xl p-4 max-h-40 overflow-y-auto">
              <p className="text-xs font-bold text-red-700 dark:text-red-400 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5"/>Warnings / Errors
              </p>
              {importErrors.map((e,i) => (
                <p key={i} className="text-xs text-red-600 dark:text-red-400 mt-0.5">{e}</p>
              ))}
            </div>
          )}

          <Alert type="info">
            <strong>Tip:</strong> Category names must match existing categories. Download the <button onClick={downloadTemplate} className="underline font-semibold">CSV Template</button> for the correct format.
          </Alert>

          <div className="flex gap-3 justify-between">
            <Btn variant="ghost" icon={FileText} onClick={downloadTemplate} size="sm">Download Template</Btn>
            <div className="flex gap-3">
              <Btn variant="ghost" onClick={closeImport}>
                {importDone ? 'Close' : 'Cancel'}
              </Btn>
              {!importDone && (
                <Btn loading={importing} onClick={runImport} disabled={importRows.length === 0} icon={Upload}>
                  Import {importRows.length} Products
                </Btn>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
