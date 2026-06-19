import { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, Package, CreditCard, Users, AlertTriangle, BarChart3, RefreshCw } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../utils/api';
import { PKR, PKR_SHORT, fmtDateTime } from '../utils/format';
import { StatCard, Badge, Btn, Spinner, cn } from '../components/shared/UI';

const COLORS = ['#2563EB','#4F46E5','#06B6D4','#10B981','#F59E0B','#EF4444'];

export default function Dashboard({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get('/dashboard');
      setData(r.data.data);
    } catch {}
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex items-center justify-center h-96"><Spinner size="lg"/></div>;
  if (!data) return <div className="p-6 text-muted-foreground">Failed to load dashboard.</div>;

  const { kpis, annualData, recentSales, lowStockProducts } = data;
  const todayTrend = kpis.yesterdaySales > 0 ? `${((kpis.todaySales - kpis.yesterdaySales) / kpis.yesterdaySales * 100).toFixed(1)}%` : null;
  const monthTrend = kpis.lastMonthSales > 0 ? `${((kpis.monthSales - kpis.lastMonthSales) / kpis.lastMonthSales * 100).toFixed(1)}%` : null;

  const paymentMethodData = [
    { name:'Cash', value:32 },{ name:'Easypaisa', value:28 },{ name:'JazzCash', value:21 },{ name:'Bank', value:14 },{ name:'Credit', value:5 },
  ];

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{new Date().toLocaleDateString('en-PK',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>
        </div>
        <Btn variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Refresh</Btn>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard title="Today's Sales" value={PKR_SHORT(kpis.todaySales)} sub={`${kpis.todayCount} transactions`} icon={DollarSign} trend={kpis.todaySales >= kpis.yesterdaySales ? 'up' : 'down'} trendVal={todayTrend ? `${todayTrend} vs yesterday` : null} color="blue"/>
        <StatCard title="Monthly Sales" value={PKR_SHORT(kpis.monthSales)} sub="This month" icon={TrendingUp} trend={kpis.monthSales >= kpis.lastMonthSales ? 'up' : 'down'} trendVal={monthTrend ? `${monthTrend} vs last month` : null} color="indigo"/>
        <StatCard title="Gross Profit" value={PKR_SHORT(kpis.grossProfit)} sub={kpis.monthSales > 0 ? `${((kpis.grossProfit/kpis.monthSales)*100).toFixed(1)}% margin` : '—'} icon={TrendingUp} color="emerald"/>
        <StatCard title="Stock Value" value={PKR_SHORT(kpis.stockValue)} sub="At cost price" icon={Package} color="amber"/>
        <StatCard title="Pending Loans" value={PKR_SHORT(kpis.totalOutstandingLoans)} sub={`${kpis.loanCustomers} customers`} icon={CreditCard} color="red"/>
        <StatCard title="Total Customers" value={kpis.totalCustomers.toLocaleString()} sub={`+${kpis.newCustomersMonth} this month`} icon={Users} color="cyan"/>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8 bg-card rounded-2xl p-5 border border-border shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div><h3 className="font-semibold text-foreground">Sales & Profit — {new Date().getFullYear()}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Annual performance overview</p></div>
          </div>
          <ResponsiveContainer width="100%" height={230}>
            <AreaChart data={annualData} margin={{top:5,right:5,bottom:5,left:0}}>
              <defs>
                <linearGradient id="gSales" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#2563EB" stopOpacity={0.15}/><stop offset="95%" stopColor="#2563EB" stopOpacity={0}/></linearGradient>
                <linearGradient id="gProfit" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10B981" stopOpacity={0.15}/><stop offset="95%" stopColor="#10B981" stopOpacity={0}/></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--tw-border-opacity, rgba(148,163,184,0.2))"/>
              <XAxis dataKey="month" tick={{fontSize:11,fill:'rgb(148,163,184)'}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fontSize:11,fill:'rgb(148,163,184)'}} axisLine={false} tickLine={false} tickFormatter={v=>PKR_SHORT(v)}/>
              <Tooltip formatter={v=>[PKR(v),'']} contentStyle={{background:'var(--card,#fff)',border:'1px solid rgba(148,163,184,0.3)',borderRadius:'12px',fontSize:'12px'}}/>
              <Legend wrapperStyle={{fontSize:'12px'}}/>
              <Area type="monotone" dataKey="sales" name="Sales" stroke="#2563EB" strokeWidth={2.5} fill="url(#gSales)"/>
              <Area type="monotone" dataKey="profit" name="Profit" stroke="#10B981" strokeWidth={2.5} fill="url(#gProfit)"/>
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="col-span-12 xl:col-span-4 bg-card rounded-2xl p-5 border border-border shadow-sm">
          <h3 className="font-semibold text-foreground mb-4">Payment Methods</h3>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={paymentMethodData} cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={3} dataKey="value">
                {paymentMethodData.map((_,i)=><Cell key={i} fill={COLORS[i]}/>)}
              </Pie>
              <Tooltip formatter={v=>[`${v}%`,'']}/>
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-2">
            {paymentMethodData.map((d,i)=>(
              <div key={d.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{background:COLORS[i]}}/><span className="text-xs text-foreground">{d.name}</span></div>
                <span className="text-xs font-semibold">{d.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-4 bg-card rounded-2xl p-5 border border-border shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Low Stock Alerts</h3>
            <Badge variant={kpis.outOfStock > 0 ? 'danger' : 'warning'}>{kpis.lowStock + kpis.outOfStock} items</Badge>
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">All products have sufficient stock ✓</p>
          ) : (
            <div className="space-y-3">
              {lowStockProducts.slice(0,5).map(p=>(
                <div key={p.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div>
                    <p className="text-xs font-semibold text-foreground line-clamp-1">{p.name}</p>
                    <p className="text-[10px] text-muted-foreground">{p.category_name}</p>
                  </div>
                  <div className="text-right">
                    <Badge variant={p.current_stock === 0 ? 'danger' : 'warning'}>{p.current_stock} {p.unit}</Badge>
                    <p className="text-[10px] text-muted-foreground mt-1">Min: {p.min_stock}</p>
                  </div>
                </div>
              ))}
              <Btn variant="ghost" size="sm" className="w-full" onClick={() => onNavigate?.('inventory')}>View All Low Stock →</Btn>
            </div>
          )}
        </div>

        <div className="col-span-12 lg:col-span-8 bg-card rounded-2xl p-5 border border-border shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Recent Invoices</h3>
            <Btn variant="ghost" size="sm" onClick={() => onNavigate?.('reports')}>View All →</Btn>
          </div>
          <div className="overflow-auto">
            <table className="w-full">
              <thead><tr className="border-b border-border">
                {['Invoice','Customer','Amount','Method','Status'].map(h=><th key={h} className="text-left p-2.5 text-xs font-semibold text-muted-foreground">{h}</th>)}
              </tr></thead>
              <tbody>
                {recentSales.slice(0,6).map(s=>(
                  <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="p-2.5 text-xs font-mono font-semibold text-blue-600 dark:text-blue-400">{s.invoice_number}</td>
                    <td className="p-2.5 text-xs text-foreground">{s.customer_name || 'Walk-in'}</td>
                    <td className="p-2.5 text-xs font-bold text-foreground">{PKR(s.total_amount)}</td>
                    <td className="p-2.5"><Badge variant="secondary" size="xs">{s.payment_method}</Badge></td>
                    <td className="p-2.5"><Badge variant={s.status==='completed'?'success':s.status==='voided'?'danger':'warning'} size="xs">{s.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
