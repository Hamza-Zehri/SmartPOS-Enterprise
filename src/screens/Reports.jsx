import { useState, useEffect } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Download, FileText, TrendingUp, DollarSign, Receipt, Users, CreditCard, Package } from 'lucide-react';
import api from '../utils/api';
import { PKR, PKR_SHORT, fmtDate } from '../utils/format';
import { StatCard, Badge, Btn, Select, Input, Table, Tr, Td, Spinner, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';

const TABS = ['sales','profit','stock','customers','loans','expenses'];
const COLORS = ['#2563EB','#10B981','#F59E0B','#EF4444','#4F46E5','#06B6D4'];

export default function Reports() {
  const [tab, setTab] = useState('sales');
  const [dateFrom, setDateFrom] = useState(new Date(new Date().setDate(1)).toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    api.get('/settings').then(r => setSettings(r.data.data)).catch(() => {});
  }, []);

  const load = async (selectedTab = tab, active = () => true) => {
    setLoading(true);
    // Clear previous report data to avoid displaying stale content when switching tabs
    setData(null);
    try {
      const params = `?date_from=${dateFrom}&date_to=${dateTo}`;
      let r;
      if (selectedTab === 'sales') r = await api.get(`/reports/sales${params}`);
      else if (selectedTab === 'profit') r = await api.get(`/reports/profit${params}`);
      else if (selectedTab === 'stock') r = await api.get('/reports/stock');
      else if (selectedTab === 'customers') r = await api.get('/reports/customers');
      else if (selectedTab === 'loans') r = await api.get(`/reports/loans${params}`);
      else if (selectedTab === 'expenses') r = await api.get(`/reports/expenses${params}`);
      if (active()) setData(r?.data?.data || null);
    } catch (e) {
      if (active()) {
        setData(null);
        toast.error(e.response?.data?.error || e.response?.data?.message || 'Failed to load report');
      }
    } finally {
      if (active()) setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    load(tab, () => active);
    return () => { active = false; };
  }, [tab, dateFrom, dateTo]);

  const renderSales = () => {
    if (!data) return <p className="text-sm text-muted-foreground">No sales data available.</p>;
    const rows = Array.isArray(data.rows) ? data.rows : [];
    const totals = data.totals || { revenue: 0, transactions: 0, discounts: 0 };
    const byMethod = Array.isArray(data.byMethod) ? data.byMethod : [];
    const topProducts = Array.isArray(data.topProducts) ? data.topProducts : [];
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-4">
          <StatCard title="Total Revenue" value={PKR_SHORT(totals.revenue)} sub={`${totals.transactions} transactions`} icon={DollarSign} color="blue"/>
          <StatCard title="Total Discounts" value={PKR_SHORT(totals.discounts)} sub="Given away" icon={Receipt} color="amber"/>
          <StatCard title="Average Sale" value={PKR_SHORT(totals.transactions > 0 ? totals.revenue / totals.transactions : 0)} sub="Per transaction" icon={TrendingUp} color="emerald"/>
        </div>
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-8 bg-card rounded-2xl border border-border p-5 shadow-sm">
            <h3 className="font-semibold text-foreground mb-4">Daily Sales</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={rows}><CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)"/>
                <XAxis dataKey="period" tick={{fontSize:10}} axisLine={false} tickLine={false}/>
                <YAxis tick={{fontSize:10}} axisLine={false} tickLine={false} tickFormatter={v=>PKR_SHORT(v)}/>
                <Tooltip formatter={v=>[PKR(v),'']}/><Bar dataKey="revenue" fill="#2563EB" radius={[4,4,0,0]}/></BarChart>
            </ResponsiveContainer>
          </div>
          <div className="col-span-4 bg-card rounded-2xl border border-border p-5 shadow-sm">
            <h3 className="font-semibold text-foreground mb-3">By Payment Method</h3>
            {byMethod.length === 0 && <p className="text-sm text-muted-foreground">No payments in this period.</p>}
            {byMethod.map((m,i)=>(
              <div key={m.payment_method} className="mb-3">
                <div className="flex justify-between text-xs mb-1"><span className="font-medium capitalize">{m.payment_method}</span><span className="font-bold">{PKR_SHORT(m.total)}</span></div>
                <div className="h-1.5 bg-muted rounded-full"><div className="h-full rounded-full" style={{width:`${totals.revenue > 0 ? (m.total/totals.revenue*100).toFixed(0) : 0}%`,background:COLORS[i]}}/></div>
              </div>
            ))}
          </div>
        </div>
        {topProducts?.length > 0 && (
          <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
            <h3 className="font-semibold text-foreground mb-4">Top Products</h3>
            <Table headers={['Product','SKU',{label:'Qty Sold',align:'right'},{label:'Revenue',align:'right'}]}>
              {topProducts.slice(0,10).map((p,i)=>(
                <Tr key={i}><Td><div className="flex items-center gap-2"><span className="w-5 h-5 rounded bg-muted text-xs font-bold flex items-center justify-center">#{i+1}</span>{p.product_name}</div></Td>
                  <Td className="font-mono text-xs">{p.sku}</Td><Td align="right">{p.total_qty}</Td><Td align="right" className="font-bold">{PKR(p.total_revenue)}</Td></Tr>
              ))}
            </Table>
          </div>
        )}
      </div>
    );
  };

  const renderStock = () => {
    if (!data) return <p className="text-sm text-muted-foreground">No stock data available.</p>;
    const { rows, summary } = data;
    if (!rows || rows.length === 0) return <p className="text-sm text-muted-foreground">No stock records found.</p>;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-4 gap-4">
          <StatCard title="Total Products" value={(summary?.total_products ?? 0).toString()} icon={Package} color="blue"/>
          <StatCard title="Stock Value" value={PKR_SHORT(summary?.total_value ?? 0)} sub="At cost" icon={DollarSign} color="emerald"/>
          <StatCard title="Low Stock" value={(summary?.low_stock ?? 0).toString()} icon={Package} color="amber"/>
          <StatCard title="Out of Stock" value={(summary?.out_of_stock ?? 0).toString()} icon={Package} color="red"/>
        </div>
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <Table headers={['Product','Category',{label:'Stock',align:'center'},{label:'Cost Value',align:'right'},{label:'Retail Value',align:'right'},'Status']}>
            {rows.slice(0,50).map(p=>(
              <Tr key={p.id}><Td className="font-semibold">{p.name}</Td><Td>{p.category_name||'—'}</Td>
                <Td align="center">{p.current_stock} {p.unit}</Td>
                <Td align="right">{PKR(p.stock_value)}</Td><Td align="right">{PKR(p.retail_value)}</Td>
                <Td><Badge variant={p.current_stock<=0?'danger':p.current_stock<=p.min_stock?'warning':'success'}>{p.current_stock<=0?'Out of Stock':p.current_stock<=p.min_stock?'Low Stock':'In Stock'}</Badge></Td>
              </Tr>
            ))}
          </Table>
        </div>
      </div>
    );
  };

  const renderLoans = () => {
    if (!data) return <p className="text-sm text-muted-foreground">No loan data available.</p>;
    const { rows, summary } = data;
    if (!rows || rows.length === 0) return <p className="text-sm text-muted-foreground">No loan records found.</p>;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-4 gap-4">
          <StatCard title="Total Outstanding" value={PKR_SHORT(summary?.total_outstanding ?? 0)} icon={CreditCard} color="red"/>
          <StatCard title="Total Collected" value={PKR_SHORT(summary?.total_collected ?? 0)} icon={DollarSign} color="emerald"/>
          <StatCard title="Active Loans" value={(summary?.active_loans ?? 0).toString()} icon={Users} color="blue"/>
          <StatCard title="Overdue" value={(summary?.overdue_loans ?? 0).toString()} icon={CreditCard} color="amber"/>
        </div>
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <Table headers={['Customer','Phone','Principal','Paid','Outstanding','Status','Due Date']}>
            {rows.map(l=>(
              <Tr key={l.id}><Td className="font-semibold">{l.customer_name}</Td><Td className="text-muted-foreground">{l.phone||'—'}</Td>
                <Td>{PKR(l.principal_amount)}</Td><Td className="text-emerald-600">{PKR(l.paid_amount)}</Td>
                <Td className="text-red-600 font-bold">{PKR(l.remaining_amount)}</Td>
                <Td><Badge variant={l.effective_status==='paid'?'success':l.effective_status==='overdue'?'danger':'warning'}>{l.effective_status}</Badge></Td>
                <Td className="text-xs text-muted-foreground">{l.due_date?fmtDate(l.due_date):'—'}</Td>
              </Tr>
            ))}
          </Table>
        </div>
      </div>
    );
  };

  const exportExcel = () => {
    if (!data) {
      toast.error('No data to export');
      return;
    }
    let exportRows = [];
    let filename = `${tab}_report_${new Date().toISOString().split('T')[0]}.csv`;
    
    if (tab === 'sales') {
      exportRows = (data.rows || []).map(r => ({
        'Period/Date': r.period,
        'Transactions': r.transactions,
        'Revenue': r.revenue,
        'Discounts': r.discounts,
        'Tax': r.tax
      }));
    } else if (tab === 'profit') {
      exportRows = (data.daily || []).map(r => ({
        'Date': r.period,
        'Revenue': r.revenue,
        'Cost': r.cost,
        'Gross Profit': r.gross_profit
      }));
    } else if (tab === 'stock') {
      exportRows = (data.rows || []).map(r => ({
        'Product Name': r.name,
        'SKU': r.sku,
        'Category': r.category_name || '—',
        'Stock': `${r.current_stock} ${r.unit}`,
        'Cost Value': r.stock_value,
        'Retail Value': r.retail_value
      }));
    } else if (tab === 'loans') {
      exportRows = (data.rows || []).map(r => ({
        'Customer': r.customer_name,
        'Phone': r.phone || '—',
        'Principal Amount': r.principal_amount,
        'Paid Amount': r.paid_amount,
        'Remaining Amount': r.remaining_amount,
        'Status': r.effective_status,
        'Due Date': r.due_date ? fmtDate(r.due_date) : '—'
      }));
    } else if (tab === 'expenses') {
      exportRows = (data.rows || []).map(r => ({
        'Title': r.title,
        'Category': r.category,
        'Amount': r.amount,
        'Payment Method': r.payment_method,
        'Date': r.expense_date,
        'Entered By': r.entered_by || '—'
      }));
    } else if (tab === 'customers') {
      exportRows = (data.topCustomers || []).map(r => ({
        'Customer': r.name,
        'Phone': r.phone || '—',
        'Total Purchases': r.total_purchases,
        'Loyalty Points': r.loyalty_points,
        'Transaction Count': r.transaction_count,
        'Loan Balance': r.loan_balance
      }));
    }

    if (exportRows.length === 0) {
      toast.error('No data rows to export');
      return;
    }

    const csv = Papa.unparse(exportRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Excel/CSV exported successfully!');
  };

  const loadImage = (url) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  };

  const exportPDF = async () => {
    if (!data) {
      toast.error('No data to export');
      return;
    }

    const doc = new jsPDF();
    
    // Load Logo if available
    let logoImg = null;
    if (settings?.logo_path) {
      const logoUrl = `http://127.0.0.1:4321${settings.logo_path}`;
      logoImg = await loadImage(logoUrl);
    }

    const primaryColor = [29, 78, 216]; // Deep Blue
    let headerY = 20;

    if (logoImg) {
      doc.addImage(logoImg, 'PNG', 14, headerY, 24, 24);
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text(settings?.name || "SmartPOS Store", 44, headerY + 6);
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(settings?.address || "", 44, headerY + 12);
      doc.text(`${settings?.city || ""} · Phone: ${settings?.phone || ""}`, 44, headerY + 17);
      if (settings?.email) doc.text(settings.email, 44, headerY + 22);
      headerY += 28;
    } else {
      doc.setFontSize(22);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text(settings?.name || "SmartPOS Store", 14, headerY + 4);
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(settings?.address || "", 14, headerY + 11);
      doc.text(`${settings?.city || ""} · Phone: ${settings?.phone || ""}`, 14, headerY + 16);
      if (settings?.email) doc.text(settings.email, 14, headerY + 21);
      headerY += 26;
    }

    // Right-aligned report details
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(51, 65, 85);
    doc.text(`${tab.toUpperCase()} REPORT`, 196, 25, { align: "right" });
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 196, 31, { align: "right" });
    if (tab !== 'stock' && tab !== 'customers') {
      doc.text(`Period: ${dateFrom} to ${dateTo}`, 196, 36, { align: "right" });
    }
    if (settings?.ntn) {
      doc.text(`NTN: ${settings.ntn} ${settings.strn ? `· STRN: ${settings.strn}` : ''}`, 196, 41, { align: "right" });
    }

    // Divider Line
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, headerY, 196, headerY);
    headerY += 8;

    // Render Summary Cards (KPIs)
    let cardHeight = 20;
    if (tab === 'sales' && data.totals) {
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, headerY, 56, cardHeight, 3, 3, "F");
      doc.roundedRect(74, headerY, 56, cardHeight, 3, 3, "F");
      doc.roundedRect(134, headerY, 62, cardHeight, 3, 3, "F");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("TOTAL REVENUE", 18, headerY + 6);
      doc.text("TOTAL DISCOUNTS", 78, headerY + 6);
      doc.text("AVERAGE TRANSACTION", 138, headerY + 6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(PKR(data.totals.revenue), 18, headerY + 14);
      doc.text(PKR(data.totals.discounts), 78, headerY + 14);
      doc.text(PKR(data.totals.transactions > 0 ? data.totals.revenue / data.totals.transactions : 0), 138, headerY + 14);
      headerY += cardHeight + 8;
    } else if (tab === 'stock' && data.summary) {
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, headerY, 41, cardHeight, 3, 3, "F");
      doc.roundedRect(59, headerY, 41, cardHeight, 3, 3, "F");
      doc.roundedRect(104, headerY, 41, cardHeight, 3, 3, "F");
      doc.roundedRect(149, headerY, 47, cardHeight, 3, 3, "F");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text("TOTAL PRODUCTS", 17, headerY + 6);
      doc.text("STOCK VALUE (COST)", 62, headerY + 6);
      doc.text("LOW STOCK ITEMS", 107, headerY + 6);
      doc.text("OUT OF STOCK ITEMS", 152, headerY + 6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(String(data.summary.total_products), 17, headerY + 14);
      doc.text(PKR(data.summary.total_value), 62, headerY + 14);
      doc.text(String(data.summary.low_stock), 107, headerY + 14);
      doc.text(String(data.summary.out_of_stock), 152, headerY + 14);
      headerY += cardHeight + 8;
    } else if (tab === 'loans' && data.summary) {
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, headerY, 56, cardHeight, 3, 3, "F");
      doc.roundedRect(74, headerY, 56, cardHeight, 3, 3, "F");
      doc.roundedRect(134, headerY, 62, cardHeight, 3, 3, "F");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("TOTAL OUTSTANDING", 18, headerY + 6);
      doc.text("TOTAL COLLECTED", 78, headerY + 6);
      doc.text("ACTIVE LOANS", 138, headerY + 6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(PKR(data.summary.total_outstanding), 18, headerY + 14);
      doc.text(PKR(data.summary.total_collected), 78, headerY + 14);
      doc.text(String(data.summary.active_loans), 138, headerY + 14);
      headerY += cardHeight + 8;
    } else if (tab === 'expenses' && data.totals) {
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, headerY, 56, cardHeight, 3, 3, "F");
      doc.roundedRect(74, headerY, 56, cardHeight, 3, 3, "F");
      doc.roundedRect(134, headerY, 62, cardHeight, 3, 3, "F");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("TOTAL EXPENSES", 18, headerY + 6);
      doc.text("TOTAL INCOME", 78, headerY + 6);
      doc.text("NET CASHFLOW", 138, headerY + 6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(PKR(data.totals.expenses), 18, headerY + 14);
      doc.text(PKR(data.totals.income), 78, headerY + 14);
      doc.text((data.totals.net >= 0 ? "+" : "") + PKR(data.totals.net), 138, headerY + 14);
      headerY += cardHeight + 8;
    } else if (tab === 'customers' && data.summary) {
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, headerY, 56, cardHeight, 3, 3, "F");
      doc.roundedRect(74, headerY, 56, cardHeight, 3, 3, "F");
      doc.roundedRect(134, headerY, 62, cardHeight, 3, 3, "F");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("TOTAL CUSTOMERS", 18, headerY + 6);
      doc.text("NEW (LAST 30 DAYS)", 78, headerY + 6);
      doc.text("TOTAL SALES REVENUE", 138, headerY + 6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(String(data.summary.total), 18, headerY + 14);
      doc.text(String(data.summary.new_this_month), 78, headerY + 14);
      doc.text(PKR(data.summary.total_revenue), 138, headerY + 14);
      headerY += cardHeight + 8;
    }

    let headers = [];
    let rows = [];

    if (tab === 'sales') {
      headers = [
        { name: 'Period/Date', key: 'period', x: 14 },
        { name: 'Transactions', key: 'transactions', x: 60 },
        { name: 'Revenue', key: 'revenue', x: 100 },
        { name: 'Discounts', key: 'discounts', x: 150 }
      ];
      rows = (data.rows || []).map(r => ({
        period: r.period,
        transactions: String(r.transactions),
        revenue: PKR(r.revenue),
        discounts: PKR(r.discounts)
      }));
    } else if (tab === 'profit') {
      headers = [
        { name: 'Date', key: 'period', x: 14 },
        { name: 'Revenue', key: 'revenue', x: 60 },
        { name: 'Cost', key: 'cost', x: 110 },
        { name: 'Gross Profit', key: 'gross_profit', x: 150 }
      ];
      rows = (data.daily || []).map(r => ({
        period: r.period,
        revenue: PKR(r.revenue),
        cost: PKR(r.cost),
        gross_profit: PKR(r.gross_profit)
      }));
    } else if (tab === 'stock') {
      headers = [
        { name: 'Product Name', key: 'name', x: 14 },
        { name: 'Category', key: 'category_name', x: 75 },
        { name: 'Stock', key: 'current_stock', x: 110 },
        { name: 'Cost Val', key: 'stock_value', x: 135 },
        { name: 'Retail Val', key: 'retail_value', x: 165 }
      ];
      rows = (data.rows || []).map(r => ({
        name: r.name,
        category_name: r.category_name || '—',
        current_stock: `${r.current_stock} ${r.unit}`,
        stock_value: PKR(r.stock_value),
        retail_value: PKR(r.retail_value)
      }));
    } else if (tab === 'loans') {
      headers = [
        { name: 'Customer', key: 'customer_name', x: 14 },
        { name: 'Phone', key: 'phone', x: 60 },
        { name: 'Principal', key: 'principal_amount', x: 100 },
        { name: 'Paid', key: 'paid_amount', x: 130 },
        { name: 'Remaining', key: 'remaining_amount', x: 160 }
      ];
      rows = (data.rows || []).map(r => ({
        customer_name: r.customer_name,
        phone: r.phone || '—',
        principal_amount: PKR(r.principal_amount),
        paid_amount: PKR(r.paid_amount),
        remaining_amount: PKR(r.remaining_amount)
      }));
    } else if (tab === 'expenses') {
      headers = [
        { name: 'Title', key: 'title', x: 14 },
        { name: 'Category', key: 'category', x: 60 },
        { name: 'Amount', key: 'amount', x: 105 },
        { name: 'Method', key: 'payment_method', x: 135 },
        { name: 'Date', key: 'expense_date', x: 165 }
      ];
      rows = (data.rows || []).map(r => ({
        title: r.title,
        category: r.category,
        amount: PKR(r.amount),
        payment_method: r.payment_method,
        expense_date: r.expense_date
      }));
    } else if (tab === 'customers') {
      headers = [
        { name: 'Customer', key: 'name', x: 14 },
        { name: 'Phone', key: 'phone', x: 65 },
        { name: 'Purchases', key: 'total_purchases', x: 105 },
        { name: 'Points', key: 'loyalty_points', x: 145 },
        { name: 'Loan Bal', key: 'loan_balance', x: 165 }
      ];
      rows = (data.topCustomers || []).map(r => ({
        name: r.name,
        phone: r.phone || '—',
        total_purchases: PKR(r.total_purchases),
        loyalty_points: String(r.loyalty_points),
        loan_balance: PKR(r.loan_balance)
      }));
    }

    if (rows.length === 0) {
      toast.error('No data rows to export');
      return;
    }

    let y = headerY;
    // Draw Header Background
    doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.rect(14, y, 182, 8, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    headers.forEach(h => {
      doc.text(h.name, h.x, y + 5.5);
    });
    y += 8;

    // Draw Rows
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    rows.forEach((row, idx) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
        
        doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
        doc.rect(14, y, 182, 8, "F");
        doc.setFont("helvetica", "bold");
        doc.setTextColor(255, 255, 255);
        headers.forEach(h => {
          doc.text(h.name, h.x, y + 5.5);
        });
        y += 8;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
      }

      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y, 182, 7, "F");
      }
      doc.setTextColor(51, 65, 85);
      headers.forEach(h => {
        const val = String(row[h.key] ?? '');
        const truncatedVal = val.length > 32 ? val.substring(0, 29) + '...' : val;
        doc.text(truncatedVal, h.x, y + 5);
      });
      y += 7;
    });

    const drawFooter = (pageNo, totalPages) => {
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.5);
      doc.line(14, 282, 196, 282);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text("SmartPOS Enterprise - Pakistan Edition", 14, 288);
      doc.text(`Page ${pageNo} of ${totalPages}`, 196, 288, { align: "right" });
      if (settings?.receipt_footer) {
        doc.text(settings.receipt_footer, 105, 288, { align: "center" });
      }
    };

    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      drawFooter(i, pageCount);
    }

    doc.save(`${tab}_report_${new Date().toISOString().split('T')[0]}.pdf`);
    toast.success('PDF report exported successfully!');
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl font-bold text-foreground">Reports & Analytics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Business intelligence dashboard</p></div>
        <div className="flex gap-2">
          <Btn variant="ghost" size="sm" icon={FileText} onClick={exportPDF}>Export PDF</Btn>
          <Btn variant="ghost" size="sm" icon={Download} onClick={exportExcel}>Export Excel</Btn>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex gap-1 bg-card rounded-2xl border border-border p-1.5 shadow-sm">
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={cn('px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all', tab === t ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
              {t}
            </button>
          ))}
        </div>
        {tab !== 'stock' && tab !== 'customers' && (
          <div className="flex items-center gap-2 ml-auto">
            <Input label="" type="date" value={dateFrom} onChange={setDateFrom} className="w-36"/>
            <span className="text-muted-foreground text-sm">to</span>
            <Input label="" type="date" value={dateTo} onChange={setDateTo} className="w-36"/>
          </div>
        )}
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div> : (
        <>
          {tab === 'sales' && renderSales()}
          {tab === 'stock' && renderStock()}
          {tab === 'loans' && renderLoans()}
          {(tab === 'profit' || tab === 'customers' || tab === 'expenses') && (
            <div className="bg-card rounded-2xl border border-border p-8 text-center text-muted-foreground">
              <p className="text-sm">Report loaded — {data ? 'Data available' : 'No data for period'}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
