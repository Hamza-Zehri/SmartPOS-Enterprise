import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ShoppingCart, Search, Scan, X, Plus, Minus, User, Percent, Zap, Archive,
  CheckCircle2, Printer, MessageSquare, AlertTriangle, Hash, Package,
  UserPlus, Phone, CreditCard, ChevronRight, Building2
} from 'lucide-react';
import api from '../utils/api';
import { PKR } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, Alert, Spinner, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function POS() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [selCat, setSelCat] = useState('all');
  const [customer, setCustomer] = useState(null);
  const [walkinName, setWalkinName] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState([]);
  const [discount, setDiscount] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [showSuccess, setShowSuccess] = useState(null);
  const [payMode, setPayMode] = useState('cash');
  const [cashTendered, setCashTendered] = useState('');
  const [txRef, setTxRef] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [processing, setProcessing] = useState(false);
  const [heldInvoices, setHeldInvoices] = useState([]);
  const [showHeld, setShowHeld] = useState(false);
  const [pricePrompt, setPricePrompt] = useState(null);
  const [customPrice, setCustomPrice] = useState('');
  const searchRef = useRef(null);

  // settings & custom printing states
  const [settings, setSettings] = useState(null);
  const [autoPrint, setAutoPrint] = useState(true);
  const [whatsappCopy, setWhatsappCopy] = useState(false);

  // ── Credit/Udhari inline customer state ───────────────────────────────────
  const [creditMode, setCreditMode] = useState('search'); // 'search' | 'add'
  const [creditSearch, setCreditSearch] = useState('');
  const [creditResults, setCreditResults] = useState([]);
  const [creditSearching, setCreditSearching] = useState(false);
  const [creditCustomer, setCreditCustomer] = useState(null); // selected for credit
  const [newCustForm, setNewCustForm] = useState({ name: '', phone: '', cnic: '', address: '', city: '' });
  const [addingCust, setAddingCust] = useState(false);

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data.data || [])).catch(() => {});
    api.get('/products?limit=500').then(r => setProducts(r.data.data || [])).catch(() => {});
    api.get('/settings').then(r => {
      const s = r.data.data;
      setSettings(s);
      if (s) setAutoPrint(s.auto_print === 1);
    }).catch(() => {});
    setTimeout(() => searchRef.current?.focus(), 300);
  }, []);

  // Sync top-bar customer into creditCustomer when payment opens
  useEffect(() => {
    if (showPayment) {
      setCreditCustomer(customer || null);
      setCreditMode('search');
      setCreditSearch(customer ? customer.name : '');
      setCreditResults([]);
    }
  }, [showPayment]);

  // Barcode scan
  const handleSearchKey = async (e) => {
    if (e.key === 'Enter' && search.trim()) {
      try {
        const r = await api.get(`/products/barcode/${search.trim()}`);
        if (r.data.success) { addToCart(r.data.data); setSearch(''); }
      } catch { toast.error('Product not found for: ' + search); }
    }
  };

  const filtered = products.filter(p =>
    (selCat === 'all' || p.category_id?.toString() === selCat) &&
    (!search || p.name.toLowerCase().includes(search.toLowerCase()) || p.sku?.toLowerCase().includes(search.toLowerCase()))
  );

  const addProductToCart = (p, enteredPrice) => {
    if (p.current_stock <= 0) { toast.error(`${p.name} is out of stock`); return; }
    const salePrice = enteredPrice !== undefined ? Number(enteredPrice) : Number(p.sale_price);
    const cartKey = `${p.id}:${salePrice}`;
    setCart(c => {
      const ex = c.find(i => (i.cart_key || `${i.id}:${i.sale_price}`) === cartKey);
      if (ex) {
        if (ex.qty >= p.current_stock) { toast.error('Cannot exceed available stock'); return c; }
        return c.map(i => (i.cart_key || `${i.id}:${i.sale_price}`) === cartKey ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...c, { ...p, sale_price: salePrice, cart_key: cartKey, qty: 1, lineDiscount: 0 }];
    });
  };

  const addToCart = (p) => {
    if (+(p.price_editable || 0) === 1) {
      setPricePrompt(p);
      setCustomPrice(String(p.sale_price || 0));
      return;
    }
    addProductToCart(p);
  };

  const confirmCustomPrice = () => {
    const price = Number(customPrice);
    if (!price || price <= 0) { toast.error('Enter a valid price'); return; }
    addProductToCart(pricePrompt, price);
    setPricePrompt(null);
    setCustomPrice('');
  };

  const updateQty = (key, qty) => {
    if (qty <= 0) setCart(c => c.filter(i => (i.cart_key || i.id) !== key));
    else setCart(c => c.map(i => (i.cart_key || i.id) === key ? { ...i, qty } : i));
  };

  // Top-bar customer search
  const searchCustomer = async (q) => {
    setCustomerSearch(q);
    if (q.length < 2) { setCustomerResults([]); return; }
    try {
      const r = await api.get(`/customers/search?q=${encodeURIComponent(q)}`);
      setCustomerResults(r.data.data || []);
    } catch {}
  };

  // Credit panel customer search
  const searchCreditCustomer = async (q) => {
    setCreditSearch(q);
    setCreditCustomer(null);
    if (q.length < 2) { setCreditResults([]); return; }
    setCreditSearching(true);
    try {
      const r = await api.get(`/customers/search?q=${encodeURIComponent(q)}&limit=100`);
      setCreditResults(r.data.data || []);
    } catch {}
    setCreditSearching(false);
  };

  const selectCreditCustomer = (c) => {
    setCreditCustomer(c);
    setCreditSearch(c.name);
    setCreditResults([]);
    setCustomer(c); // also sync top-bar
  };

  // Add new customer from modal
  const handleAddNewCustomer = async () => {
    if (!newCustForm.name.trim()) { toast.error('Customer name is required'); return; }
    if (!newCustForm.phone.trim()) { toast.error('Phone number is required'); return; }
    setAddingCust(true);
    try {
      const r = await api.post('/customers', {
        name: newCustForm.name.trim(),
        phone: newCustForm.phone.trim(),
        cnic: newCustForm.cnic.trim() || null,
        address: newCustForm.address.trim() || null,
        city: newCustForm.city.trim() || null,
      });
      const newC = { ...r.data.data, loan_balance: 0 };
      selectCreditCustomer(newC);
      setCreditMode('search');
      setNewCustForm({ name: '', phone: '', cnic: '', address: '', city: '' });
      toast.success(`Customer "${newC.name}" added!`);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to add customer');
    }
    setAddingCust(false);
  };

  const subtotal = cart.reduce((s, i) => s + i.sale_price * i.qty, 0);
  const discAmt = Math.round(subtotal * (Number(discount) || 0) / 100);
  const taxAmt = cart.reduce((s, i) => s + Math.round(i.sale_price * i.qty * ((i.tax_rate || 0) / 100)), 0);
  const total = subtotal - discAmt + taxAmt;
  const change = cashTendered ? Math.max(0, Number(cashTendered) - total) : 0;

  const completeSale = async () => {
    if (!cart.length) { toast.error('Cart is empty'); return; }
    const effectiveCustomer = payMode === 'loan' ? creditCustomer : customer;
    if (payMode === 'loan' && !effectiveCustomer) {
      toast.error('Please select or add a customer for credit/udhari sale');
      return;
    }
    setProcessing(true);
    try {
      const payload = {
        customer_id: effectiveCustomer?.id || null,
        walkin_customer_name: walkinName.trim() || null,
        items: cart.map(i => ({ product_id: i.id, qty: i.qty, unit_price: i.sale_price, tax_rate: i.tax_rate || 0, discount_pct: 0 })),
        payment_method: payMode,
        payment_reference: txRef || null,
        discount_pct: Number(discount) || 0,
        discount_amount: discAmt,
        paid_amount: payMode === 'cash' ? (Number(cashTendered) || total) : (payMode === 'loan' ? 0 : total),
        due_date: payMode === 'loan' ? dueDate || null : null,
      };
      const r = await api.post('/sales', payload);
      setShowPayment(false);
      
      const completedInvoice = { 
        ...r.data.data, 
        customerName: effectiveCustomer?.name || r.data.data.customer_name,
        customerPhone: effectiveCustomer?.phone,
        customerWhatsapp: effectiveCustomer?.whatsapp
      };
      setShowSuccess(completedInvoice);
      setCart([]); setCustomer(null); setDiscount('');
      setCashTendered(''); setTxRef(''); setPayMode('cash');
      setCreditCustomer(null); setCreditSearch('');
      setCustomerSearch(''); setWalkinName('');
      toast.success('Sale completed!');

      // Auto print if checked
      if (autoPrint) {
        printReceipt(completedInvoice);
      }
      
      // Auto WhatsApp if checked
      if (whatsappCopy && (effectiveCustomer?.phone || effectiveCustomer?.whatsapp)) {
        setTimeout(() => {
          sendWhatsApp(completedInvoice);
        }, 800);
      }
    } catch (e) {
      toast.error(e.response?.data?.error || 'Sale failed');
    } finally { setProcessing(false); }
  };

  const holdCart = async () => {
    if (!cart.length) return;
    const label = `Hold ${new Date().toLocaleTimeString()}`;
    await api.post('/held-invoices', { label, customer_id: customer?.id || null, cart_data: { cart, discount, customer } });
    setCart([]); setCustomer(null); setDiscount('');
    toast.success('Invoice held');
    loadHeld();
  };

  const loadHeld = async () => {
    const r = await api.get('/held-invoices').catch(() => ({ data: { data: [] } }));
    setHeldInvoices(r.data.data || []);
  };

  const recallHeld = async (inv) => {
    const { cart: c, discount: d, customer: cu } = inv.cart_data;
    setCart(c || []); setDiscount(d || ''); setCustomer(cu || null);
    await api.delete(`/held-invoices/${inv.ref}`);
    setShowHeld(false);
    toast.success('Invoice recalled');
    loadHeld();
  };

  const payMethods = [
    { id: 'cash',      label: 'Cash',          emoji: '💵' },
    { id: 'easypaisa', label: 'Easypaisa',      emoji: '📱' },
    { id: 'jazzcash',  label: 'JazzCash',       emoji: '📲' },
    { id: 'bank',      label: 'Bank Transfer',  emoji: '🏦' },
    { id: 'loan',      label: 'Credit/Udhari',  emoji: '📋' },
  ];

  const sendWhatsApp = (inv) => {
    const phone = inv.customerWhatsapp || inv.customerPhone;
    if (!phone) { toast.error('No phone number for customer'); return; }
    const msg = `*Invoice: ${inv.invoice_number}*\n\nDear ${inv.customerName || 'Customer'},\n\nYour invoice of *${PKR(inv.total_amount)}* has been processed.\n\nThank you for shopping with us!`;
    window.electronAPI?.openWhatsApp({ phone, message: msg });
  };

  const printReceipt = async (inv) => {
    if (!inv) return;

    // ── Thermal width setup ──────────────────────────────────────────────────
    const thermalWidth = settings?.thermal_width || '80mm';
    const is58mm = thermalWidth === '58mm';
    const pageWidth = is58mm ? '58mm' : '80mm';
    const containerWidth = is58mm ? '54mm' : '76mm';

    // ── Fetch logo as base64 so it works inside data: URI ────────────────────
    let logoDataUri = null;
    if (settings?.invoice_show_logo !== 0 && settings?.logo_path) {
      try {
        const resp = await fetch(`http://127.0.0.1:4321${settings.logo_path}`);
        const blob = await resp.blob();
        logoDataUri = await new Promise((res) => {
          const reader = new FileReader();
          reader.onloadend = () => res(reader.result);
          reader.readAsDataURL(blob);
        });
      } catch (e) {
        console.warn('Could not load logo for receipt:', e);
      }
    }

    const logoHtml = logoDataUri
      ? `<img src="${logoDataUri}" alt="logo" style="max-width:${is58mm ? '120px' : '160px'}; max-height:80px; object-fit:contain; display:block; margin:0 auto 6px;"/>`
      : '';

    // ── Items rows ───────────────────────────────────────────────────────────
    const itemsHtml = (inv.items || []).map(item => `
      <tr>
        <td style="padding: 3px 0; font-size: 11px;">
          <strong>${item.product_name}</strong><br/>
          ${item.qty} x ${PKR(item.unit_price)}
          ${item.discount_amount > 0 ? `(Disc: -${PKR(item.discount_amount)})` : ''}
        </td>
        <td style="text-align: right; vertical-align: top; padding: 3px 0; font-size: 11px;">
          ${PKR(item.line_total)}
        </td>
      </tr>
    `).join('');

    const receiptHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          @media print {
            @page {
              size: ${pageWidth} auto;
              margin: 0;
            }
            body { margin: 0; padding: 4px; }
          }
          body {
            width: ${containerWidth};
            font-family: 'Courier New', Courier, monospace;
            color: #000;
            background: #fff;
            margin: 0 auto;
            padding: 4px;
            font-size: 11px;
          }
          .text-center { text-align: center; }
          .text-right  { text-align: right; }
          .bold        { font-weight: bold; }
          .divider     { border-top: 1px dashed #000; margin: 6px 0; }
          table        { width: 100%; border-collapse: collapse; }
          .totals-table td { padding: 2px 0; font-size: 11px; }
        </style>
      </head>
      <body>
        <div class="text-center">
          ${logoHtml}
          <span style="font-size: ${is58mm ? '14px' : '16px'}; font-weight: bold;">${settings?.name || 'SmartPOS Store'}</span><br/>
          ${settings?.address ? `<span style="font-size: 10px;">${settings.address}</span><br/>` : ''}
          ${settings?.city    ? `<span style="font-size: 10px;">${settings.city}</span><br/>` : ''}
          ${settings?.phone   ? `<span style="font-size: 10px;">Phone: ${settings.phone}</span><br/>` : ''}
          ${settings?.ntn     ? `<span style="font-size: 9px;">NTN: ${settings.ntn}</span>` : ''}
          ${settings?.strn    ? ` <span style="font-size: 9px;">STRN: ${settings.strn}</span>` : ''}
        </div>
        <div class="divider"></div>
        <div style="font-size: 10px; line-height: 1.4;">
          <div><strong>Invoice:</strong> ${inv.invoice_number}</div>
          <div><strong>Date:</strong> ${new Date(inv.sale_date).toLocaleString('en-PK')}</div>
          <div><strong>Cashier:</strong> ${inv.cashier_name || 'System'}</div>
          ${inv.customer_name
            ? `<div><strong>Customer:</strong> ${inv.customer_name}</div>`
            : `<div><strong>Customer:</strong> Walk-in</div>`}
        </div>
        <div class="divider"></div>
        <table>
          <thead>
            <tr>
              <th style="text-align: left; font-size: 11px;">Item</th>
              <th style="text-align: right; font-size: 11px;">Total</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div class="divider"></div>
        <table class="totals-table">
          <tr>
            <td>Subtotal:</td>
            <td class="text-right">${PKR(inv.subtotal)}</td>
          </tr>
          ${inv.discount_amount > 0 ? `
          <tr>
            <td>Discount (${inv.discount_pct}%):</td>
            <td class="text-right">-${PKR(inv.discount_amount)}</td>
          </tr>` : ''}
          ${inv.tax_amount > 0 ? `
          <tr>
            <td>GST (${settings?.tax_rate || 17}%):</td>
            <td class="text-right">${PKR(inv.tax_amount)}</td>
          </tr>` : ''}
          <tr class="bold" style="font-size: 13px; border-top: 1px solid #000;">
            <td style="padding-top:4px;">TOTAL:</td>
            <td class="text-right" style="padding-top:4px;">${PKR(inv.total_amount)}</td>
          </tr>
          <tr>
            <td>Payment:</td>
            <td class="text-right" style="text-transform: capitalize;">${inv.payment_method}</td>
          </tr>
          ${inv.payment_method === 'cash' && inv.paid_amount > inv.total_amount ? `
          <tr>
            <td>Tendered:</td>
            <td class="text-right">${PKR(inv.paid_amount)}</td>
          </tr>
          <tr class="bold">
            <td>Change:</td>
            <td class="text-right">${PKR(inv.paid_amount - inv.total_amount)}</td>
          </tr>` : ''}
          ${inv.payment_method === 'loan' && inv.due_amount > 0 ? `
          <tr>
            <td style="color:red; font-weight:bold;">Outstanding:</td>
            <td class="text-right" style="color:red; font-weight:bold;">${PKR(inv.due_amount)}</td>
          </tr>` : ''}
        </table>
        <div class="divider"></div>
        <div class="text-center" style="font-size: 10px; margin-top: 8px; margin-bottom: 8px;">
          ${settings?.receipt_footer || 'Thank you for shopping with us!'}
        </div>
      </body>
      </html>
    `;

    try {
      await window.electronAPI?.printReceipt({ html: receiptHtml, silent: false });
    } catch {
      toast.error('Printing failed');
    }
  };

  return (
    <div className="flex h-full overflow-hidden">
      {/* ── Product Panel ── */}
      <div className="flex-1 flex flex-col overflow-hidden border-r border-border">
        <div className="p-3 border-b border-border bg-card/50 flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/>
            <Scan className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground cursor-pointer hover:text-primary" onClick={() => searchRef.current?.focus()}/>
            <input ref={searchRef} value={search} onChange={e => setSearch(e.target.value)} onKeyDown={handleSearchKey}
              placeholder="Search by name, SKU, or scan barcode (Enter)..."
              className="w-full bg-input-background border border-border rounded-xl px-3 py-2.5 pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"/>
          </div>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none"/>
            <input value={customerSearch} onChange={e => searchCustomer(e.target.value)} placeholder="Search customer..."
              className="bg-input-background border border-border rounded-xl pl-10 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 w-48"/>
            {customerResults.length > 0 && (
              <div className="absolute top-full left-0 w-72 bg-card border border-border rounded-xl shadow-xl z-20 mt-1 max-h-48 overflow-y-auto">
                {customerResults.map(c => (
                  <button key={c.id} onClick={() => { setCustomer(c); setCustomerSearch(c.name); setCustomerResults([]); }}
                    className="w-full flex items-center gap-3 p-3 hover:bg-muted text-left transition-colors">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">{c.name.charAt(0)}</div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{c.name}</p>
                      <p className="text-[10px] text-muted-foreground">{c.phone} {c.loan_balance > 0 && `· Rs.${c.loan_balance.toLocaleString()} loan`}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          {customer && (
            <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/30 rounded-xl px-3 py-2">
              <User className="w-3.5 h-3.5 text-blue-500 flex-shrink-0"/>
              <span className="text-xs font-medium text-blue-700 dark:text-blue-300 max-w-24 truncate">{customer.name}</span>
              <button onClick={() => { setCustomer(null); setCustomerSearch(''); }} className="text-blue-400 hover:text-blue-600"><X className="w-3.5 h-3.5"/></button>
            </div>
          )}
        </div>

        {/* Category tabs */}
        <div className="flex gap-2 px-3 py-2 border-b border-border overflow-x-auto flex-shrink-0 bg-card/30">
          <button onClick={() => setSelCat('all')} className={cn('px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all', selCat === 'all' ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-muted text-muted-foreground hover:bg-muted/80')}>All</button>
          {categories.map(c => (
            <button key={c.id} onClick={() => setSelCat(c.id.toString())}
              className={cn('px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all', selCat === c.id.toString() ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-muted text-muted-foreground hover:bg-muted/80')}>
              {c.name}
            </button>
          ))}
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto p-3">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3 text-muted-foreground">
              <Package className="w-10 h-10 opacity-20"/><p className="text-sm">No products found</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {filtered.map(p => (
                <button key={p.id} onClick={() => addToCart(p)} disabled={p.current_stock <= 0}
                  className={cn('bg-card rounded-xl border border-border p-3 text-left transition-all group', p.current_stock > 0 ? 'hover:border-primary/40 hover:shadow-md active:scale-[0.97] cursor-pointer' : 'opacity-50 cursor-not-allowed')}>
                  <div className="w-full aspect-square rounded-lg overflow-hidden mb-2.5 bg-muted">
                    {p.image_path ? (
                      <img src={`http://127.0.0.1:4321${p.image_path}`} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center"><Package className="w-8 h-8 text-muted-foreground opacity-30"/></div>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-foreground line-clamp-2 leading-tight">{p.name}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{p.sku}</p>
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-sm font-bold text-primary">{PKR(p.sale_price)}</p>
                    <Badge variant={p.current_stock <= 0 ? 'danger' : p.current_stock <= p.min_stock ? 'warning' : 'secondary'} size="xs">
                      {p.current_stock <= 0 ? 'Out' : p.current_stock}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Cart Panel ── */}
      <div className="w-80 xl:w-96 bg-card flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-border">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-primary"/>Cart
              {cart.length > 0 && <Badge variant="default" size="xs">{cart.reduce((s,i)=>s+i.qty,0)} items</Badge>}
            </h3>
            {cart.length > 0 && <button onClick={() => setCart([])} className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1"><X className="w-3 h-3"/>Clear</button>}
          </div>
          {customer && customer.loan_balance > 0 && (
            <div className="mt-2 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30 rounded-lg px-3 py-1.5">
              <p className="text-[10px] text-amber-700 dark:text-amber-400">⚠ {customer.name} has Rs.{customer.loan_balance?.toLocaleString()} outstanding loan</p>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground p-6">
              <ShoppingCart className="w-10 h-10 opacity-20"/>
              <p className="text-sm">Cart is empty</p>
              <p className="text-xs text-center opacity-60">Click products or scan barcode to add</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {cart.map(item => {
                const itemKey = item.cart_key || item.id;
                return (
                <div key={itemKey} className="p-3 flex gap-3">
                  <div className="w-10 h-10 rounded-lg bg-muted flex-shrink-0 overflow-hidden">
                    {item.image_path ? <img src={`http://127.0.0.1:4321${item.image_path}`} alt={item.name} className="w-full h-full object-cover"/> : <Package className="w-5 h-5 m-2.5 text-muted-foreground opacity-50"/>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground line-clamp-1">{item.name}</p>
                    <p className="text-[10px] text-muted-foreground">{PKR(item.sale_price)} each</p>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5">
                        <button onClick={() => updateQty(itemKey, item.qty - 1)} className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-card transition-colors font-bold text-sm">-</button>
                        <span className="text-xs font-bold w-6 text-center">{item.qty}</span>
                        <button onClick={() => updateQty(itemKey, item.qty + 1)} disabled={item.qty >= item.current_stock} className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-card transition-colors font-bold text-sm disabled:opacity-40">+</button>
                      </div>
                      <p className="text-xs font-bold text-foreground">{PKR(item.sale_price * item.qty)}</p>
                    </div>
                  </div>
                  <button onClick={() => updateQty(itemKey, 0)} className="text-muted-foreground hover:text-red-500 flex-shrink-0 mt-1"><X className="w-3.5 h-3.5"/></button>
                </div>
                );
              })}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-border p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Percent className="w-4 h-4 text-muted-foreground flex-shrink-0"/>
              <input type="number" min="0" max="100" value={discount} onChange={e => setDiscount(e.target.value)} placeholder="Discount %"
                className="flex-1 bg-input-background border border-border rounded-xl px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"/>
            </div>
            <div className="bg-muted/50 rounded-xl p-3 space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground"><span>Subtotal</span><span>{PKR(subtotal)}</span></div>
              {discAmt > 0 && <div className="flex justify-between text-xs text-muted-foreground"><span>Discount ({discount}%)</span><span className="text-red-500">-{PKR(discAmt)}</span></div>}
              {taxAmt > 0 && <div className="flex justify-between text-xs text-muted-foreground"><span>GST</span><span>{PKR(taxAmt)}</span></div>}
              <div className="flex justify-between text-sm font-bold text-foreground border-t border-border pt-1.5"><span>Total</span><span className="text-primary">{PKR(total)}</span></div>
            </div>
            <button onClick={() => setShowPayment(true)}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 rounded-xl font-bold text-sm hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2">
              <Zap className="w-4 h-4"/>Pay · {PKR(total)}
            </button>
            <button onClick={holdCart} className="w-full border border-border rounded-xl py-2 text-xs text-muted-foreground hover:bg-muted transition-colors flex items-center justify-center gap-2">
              <Archive className="w-3.5 h-3.5"/>Hold Invoice
            </button>
          </div>
        )}

        {cart.length === 0 && (
          <div className="border-t border-border p-3">
            <button onClick={async () => { await loadHeld(); setShowHeld(true); }}
              className="w-full border border-border rounded-xl py-2 text-xs text-muted-foreground hover:bg-muted transition-colors flex items-center justify-center gap-2">
              <Archive className="w-3.5 h-3.5"/>Recall Held Invoice
            </button>
          </div>
        )}
      </div>

      <Modal open={!!pricePrompt} onClose={() => { setPricePrompt(null); setCustomPrice(''); }} title="Enter Product Price" size="sm"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => { setPricePrompt(null); setCustomPrice(''); }}>Cancel</Btn><Btn onClick={confirmCustomPrice} icon={Plus}>Add to Cart</Btn></div>}>
        {pricePrompt && (
          <div className="space-y-4">
            <div>
              <p className="text-sm font-bold text-foreground">{pricePrompt.name}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Default price: {PKR(pricePrompt.sale_price)}</p>
            </div>
            <Input label="Custom Price (Rs.)" type="number" min="1" value={customPrice} onChange={setCustomPrice}/>
          </div>
        )}
      </Modal>

      {/* ── Payment Modal ── */}
      <Modal open={showPayment} onClose={() => !processing && setShowPayment(false)} title="Process Payment" size="md">
        <div className="space-y-4">
          {/* Amount banner */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl p-4 text-white text-center">
            <p className="text-sm opacity-80">Total Amount Due</p>
            <p className="text-4xl font-bold mt-1">{PKR(total)}</p>
            <p className="text-xs opacity-60 mt-1">{cart.reduce((s,i)=>s+i.qty,0)} items{customer ? ` · ${customer.name}` : ' · Walk-in'}</p>
          </div>

          {/* Optional Walk-in Customer Name */}
          {!customer && payMode !== 'loan' && (
            <Input label="Customer Name (Optional for receipt)" placeholder="Enter customer name..." value={walkinName} onChange={setWalkinName} icon={User}/>
          )}

          {/* Payment method selector */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Payment Method</p>
            <div className="grid grid-cols-5 gap-2">
              {payMethods.map(m => (
                <button key={m.id} onClick={() => setPayMode(m.id)}
                  className={cn('p-2.5 rounded-xl border-2 flex flex-col items-center gap-1.5 transition-all', payMode === m.id ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/30')}>
                  <span className="text-xl">{m.emoji}</span>
                  <span className="text-[9px] font-semibold text-foreground text-center leading-tight">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Cash */}
          {payMode === 'cash' && (
            <div className="grid grid-cols-2 gap-3">
              <Input label="Cash Tendered (Rs.)" type="number" value={cashTendered} onChange={setCashTendered} placeholder={total.toString()}/>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Change</label>
                <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/30 rounded-xl px-3 py-2.5 flex items-center">
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{PKR(change)}</p>
                </div>
              </div>
            </div>
          )}

          {/* Easypaisa / JazzCash */}
          {(payMode === 'easypaisa' || payMode === 'jazzcash') && (
            <Input label={`${payMode === 'easypaisa' ? 'Easypaisa' : 'JazzCash'} Transaction ID`} placeholder="Enter transaction ID" icon={Hash} value={txRef} onChange={setTxRef}/>
          )}

          {/* Bank transfer */}
          {payMode === 'bank' && (
            <div className="grid grid-cols-2 gap-3">
              <Select label="Bank" options={[{value:'hbl',label:'HBL'},{value:'ubl',label:'UBL'},{value:'mcb',label:'MCB'},{value:'allied',label:'Allied Bank'},{value:'meezan',label:'Meezan Bank'},{value:'nbp',label:'NBP'},{value:'other',label:'Other'}]} value="" onChange={() => {}}/>
              <Input label="Reference / TRN" placeholder="Transaction ref" icon={Hash} value={txRef} onChange={setTxRef}/>
            </div>
          )}

          {/* ── Credit/Udhari full panel ── */}
          {payMode === 'loan' && (
            <div className="border border-border rounded-xl overflow-hidden">
              {/* Header */}
              <div className="bg-amber-50 dark:bg-amber-900/10 px-4 py-3 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-amber-600"/>
                  <span className="text-sm font-bold text-amber-800 dark:text-amber-300">Credit / Udhari Sale</span>
                </div>
                <div className="flex rounded-lg overflow-hidden border border-border text-xs">
                  <button onClick={() => { setCreditMode('search'); setNewCustForm({ name:'',phone:'',cnic:'',address:'',city:'' }); }}
                    className={cn('px-3 py-1.5 font-medium transition-colors', creditMode==='search' ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-muted')}>
                    Search
                  </button>
                  <button onClick={() => { setCreditMode('add'); setCreditSearch(''); setCreditResults([]); setCreditCustomer(null); }}
                    className={cn('px-3 py-1.5 font-medium transition-colors flex items-center gap-1', creditMode==='add' ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-muted')}>
                    <UserPlus className="w-3 h-3"/>New
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-3">
                {/* Selected customer chip */}
                {creditCustomer && (
                  <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-800/30 rounded-xl p-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                      {creditCustomer.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground">{creditCustomer.name}</p>
                      <p className="text-xs text-muted-foreground">{creditCustomer.phone}</p>
                      {creditCustomer.loan_balance > 0 && (
                        <p className="text-xs text-red-600 mt-0.5 font-medium">Outstanding: {PKR(creditCustomer.loan_balance)}</p>
                      )}
                    </div>
                    <button onClick={() => { setCreditCustomer(null); setCreditSearch(''); setCustomer(null); setCustomerSearch(''); }}
                      className="text-muted-foreground hover:text-red-500 p-1"><X className="w-4 h-4"/></button>
                  </div>
                )}

                {/* Search mode */}
                {creditMode === 'search' && !creditCustomer && (
                  <div>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"/>
                      <input value={creditSearch} onChange={e => searchCreditCustomer(e.target.value)}
                        placeholder="Search by name or phone..."
                        className="w-full bg-input-background border border-border rounded-xl pl-10 pr-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"/>
                      {creditSearching && <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"/>}
                    </div>
                    {creditResults.length > 0 && (
                      <div className="bg-card border border-border rounded-xl shadow-xl mt-1 max-h-64 overflow-y-auto overscroll-contain">
                        {creditResults.map(c => (
                          <button key={c.id} onClick={() => selectCreditCustomer(c)}
                            className="w-full flex items-center gap-3 p-3 hover:bg-muted text-left transition-colors border-b border-border last:border-0">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                              {c.name.charAt(0)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-foreground">{c.name}</p>
                              <p className="text-xs text-muted-foreground">{c.phone} {c.cnic && `· CNIC: ${c.cnic}`}</p>
                              <p className="text-xs text-muted-foreground">Limit: {PKR(c.loan_limit || 0)} {Number(c.loan_balance || 0) > 0 && <span className="text-red-500">· Balance: {PKR(c.loan_balance)}</span>}</p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0"/>
                          </button>
                        ))}
                      </div>
                    )}
                    {creditSearch.length >= 2 && creditResults.length === 0 && !creditSearching && (
                      <div className="mt-2 text-center py-3 bg-muted/50 rounded-xl">
                        <p className="text-xs text-muted-foreground">No customer found.</p>
                        <button onClick={() => { setCreditMode('add'); setNewCustForm(f => ({ ...f, name: creditSearch, phone: '' })); }}
                          className="text-xs text-primary font-semibold mt-1 flex items-center gap-1 mx-auto hover:underline">
                          <UserPlus className="w-3 h-3"/>Add "{creditSearch}" as new customer
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Add new customer form */}
                {creditMode === 'add' && !creditCustomer && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="col-span-2">
                        <Input label="Customer Name *" placeholder="e.g. Ahmad Ali" value={newCustForm.name}
                          onChange={v => setNewCustForm(f => ({ ...f, name: v }))} icon={User}/>
                      </div>
                      <Input label="Phone *" placeholder="03XX-XXXXXXX" value={newCustForm.phone}
                        onChange={v => setNewCustForm(f => ({ ...f, phone: v }))} icon={Phone}/>
                      <Input label="CNIC (Optional)" placeholder="XXXXX-XXXXXXX-X" value={newCustForm.cnic}
                        onChange={v => setNewCustForm(f => ({ ...f, cnic: v }))} icon={Hash}/>
                      <div className="col-span-2">
                        <Input label="Address (Optional)" placeholder="Shop / Street / Area" value={newCustForm.address}
                          onChange={v => setNewCustForm(f => ({ ...f, address: v }))} icon={Building2}/>
                      </div>
                    </div>
                    <Btn loading={addingCust} onClick={handleAddNewCustomer} icon={UserPlus} className="w-full">
                      Save Customer & Continue
                    </Btn>
                  </div>
                )}

                {/* Due date — always show when customer selected */}
                {creditCustomer && (
                  <Input label="Due / Return Date (Optional)" type="date" value={dueDate} onChange={setDueDate}/>
                )}

                {!creditCustomer && creditMode === 'search' && !creditSearch && (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    Search an existing customer or switch to <strong>New</strong> to add one.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Auto-print & WhatsApp checkboxes */}
          <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-xl">
            <label className="flex items-center gap-2 cursor-pointer flex-1">
              <input type="checkbox" checked={autoPrint} onChange={e => setAutoPrint(e.target.checked)} className="w-4 h-4 rounded accent-blue-600"/>
              <span className="text-xs text-foreground">Auto-print receipt</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={whatsappCopy} onChange={e => setWhatsappCopy(e.target.checked)} className="w-4 h-4 rounded accent-blue-600"/>
              <span className="text-xs text-foreground">WhatsApp copy</span>
            </label>
          </div>

          <div className="flex gap-3">
            <Btn variant="ghost" onClick={() => setShowPayment(false)} className="flex-1" disabled={processing}>Cancel</Btn>
            <button onClick={completeSale}
              disabled={processing || (payMode === 'loan' && !creditCustomer)}
              className="flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white py-2.5 rounded-xl font-bold text-sm hover:from-emerald-600 hover:to-emerald-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
              {processing ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/> : <CheckCircle2 className="w-4 h-4"/>}
              {processing ? 'Processing...' : payMode === 'loan' ? `Credit Sale · ${PKR(total)}` : 'Complete Sale'}
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Success Modal ── */}
      <Modal open={!!showSuccess} onClose={() => setShowSuccess(null)} title="Sale Completed ✓" size="sm">
        {showSuccess && (
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500"/>
            </div>
            <div className="text-center">
              <p className="font-bold text-foreground text-lg">Sale Completed!</p>
              <p className="text-sm text-muted-foreground mt-1">{showSuccess.invoice_number} · {PKR(showSuccess.total_amount)}{showSuccess.customerName ? ` · ${showSuccess.customerName}` : ' · Walk-in'}</p>
              {showSuccess.payment_method === 'loan' && showSuccess.customerName && (
                <div className="mt-2 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30 rounded-lg px-3 py-2">
                  <p className="text-xs text-amber-700 font-medium">📋 Credit sale recorded for: {showSuccess.customerName}</p>
                </div>
              )}
            </div>
            <div className="w-full bg-muted/50 rounded-xl p-4 border border-border font-mono text-xs space-y-1">
              <p className="text-center font-bold text-sm mb-2">Receipt</p>
              <p className="flex justify-between"><span className="text-muted-foreground">Invoice:</span><span>{showSuccess.invoice_number}</span></p>
              <p className="flex justify-between"><span className="text-muted-foreground">Amount:</span><span className="font-bold">{PKR(showSuccess.total_amount)}</span></p>
              <p className="flex justify-between"><span className="text-muted-foreground">Method:</span><span className="capitalize">{showSuccess.payment_method}</span></p>
              {showSuccess.customerName && <p className="flex justify-between"><span className="text-muted-foreground">Customer:</span><span>{showSuccess.customerName}</span></p>}
            </div>
            <div className="flex gap-2 w-full">
              <Btn variant="ghost" size="sm" className="flex-1" icon={Printer} onClick={() => printReceipt(showSuccess)}>Print</Btn>
              <Btn variant="secondary" size="sm" className="flex-1" icon={MessageSquare} onClick={() => sendWhatsApp(showSuccess)} disabled={!(showSuccess?.customerPhone || showSuccess?.customerWhatsapp)}>WhatsApp</Btn>
              <Btn size="sm" className="flex-1" icon={Plus} onClick={() => setShowSuccess(null)}>New Sale</Btn>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Held Invoices Modal ── */}
      <Modal open={showHeld} onClose={() => setShowHeld(false)} title="Held Invoices" size="sm">
        {heldInvoices.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No held invoices found.</p>
        ) : (
          <div className="space-y-2">
            {heldInvoices.map(inv => (
              <div key={inv.ref} className="flex items-center justify-between p-3 bg-muted/50 rounded-xl border border-border">
                <div>
                  <p className="text-xs font-semibold text-foreground">{inv.label || inv.ref}</p>
                  <p className="text-[10px] text-muted-foreground">{inv.customer_name || 'Walk-in'} · {new Date(inv.created_at).toLocaleTimeString()}</p>
                </div>
                <Btn size="sm" onClick={() => recallHeld(inv)}>Recall</Btn>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
