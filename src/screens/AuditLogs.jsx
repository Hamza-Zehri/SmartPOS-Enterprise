import { useState, useEffect } from 'react';
import { ClipboardList, Receipt, Package, Lock, Settings, CreditCard, User, Clock } from 'lucide-react';
import api from '../utils/api';
import { fmtDateTime } from '../utils/format';
import { Badge, Btn, Select, PageHeader, Spinner, EmptyState, cn } from '../components/shared/UI';

const TYPE_STYLES = {
  sale: { bg:'bg-blue-100 dark:bg-blue-900/20', icon:Receipt, color:'text-blue-600', badge:'default' },
  inventory: { bg:'bg-emerald-100 dark:bg-emerald-900/20', icon:Package, color:'text-emerald-600', badge:'success' },
  auth: { bg:'bg-purple-100 dark:bg-purple-900/20', icon:Lock, color:'text-purple-600', badge:'indigo' },
  system: { bg:'bg-slate-100 dark:bg-slate-800', icon:Settings, color:'text-slate-600', badge:'secondary' },
  loan: { bg:'bg-amber-100 dark:bg-amber-900/20', icon:CreditCard, color:'text-amber-600', badge:'warning' },
  customer: { bg:'bg-cyan-100 dark:bg-cyan-900/20', icon:User, color:'text-cyan-600', badge:'info' },
};

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filterEntity, setFilterEntity] = useState('');
  const LIMIT = 50;

  const load = async () => {
    setLoading(true);
    try {
      const params = `?page=${page}&limit=${LIMIT}${filterEntity?'&entity_type='+filterEntity:''}`;
      const r = await api.get(`/audit-logs${params}`);
      setLogs(r.data.data || []);
      setTotal(r.data.pagination?.total || 0);
    } catch {}
    setLoading(false);
  };
  useEffect(() => { load(); }, [page, filterEntity]);

  const getStyle = (log) => {
    const entity = log.entity_type?.toLowerCase();
    if (entity === 'sale') return TYPE_STYLES.sale;
    if (entity === 'product') return TYPE_STYLES.inventory;
    if (entity === 'user') return TYPE_STYLES.auth;
    if (entity === 'customer') return TYPE_STYLES.customer;
    if (entity === 'customer_loan') return TYPE_STYLES.loan;
    return TYPE_STYLES.system;
  };

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Audit Logs" subtitle={`Complete activity trail — ${total} total records`} actions={
        <Select options={[{value:'',label:'All Entities'},{value:'sale',label:'Sales'},{value:'product',label:'Products'},{value:'user',label:'Users'},{value:'customer',label:'Customers'},{value:'customer_loan',label:'Loans'},{value:'settings',label:'Settings'}]} value={filterEntity} onChange={v => { setFilterEntity(v); setPage(1); }}/>
      }/>
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        {loading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div> : logs.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No audit logs found"/>
        ) : (
          <div className="divide-y divide-border">
            {logs.map(log => {
              const style = getStyle(log);
              const Icon = style.icon;
              return (
                <div key={log.id} className="flex items-start gap-4 p-4 hover:bg-muted/30 transition-colors">
                  <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0', style.bg)}>
                    <Icon className={cn('w-4 h-4', style.color)}/>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-foreground">{log.action}</p>
                      <Badge variant={style.badge} size="xs">{log.entity_type}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{log.description}</p>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><User className="w-3 h-3"/>{log.user_name || 'System'}</div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="w-3 h-3"/>{fmtDateTime(log.created_at)}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {total > LIMIT && (
          <div className="p-4 border-t border-border flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Page {page} · {total} total records</p>
            <div className="flex gap-2">
              <Btn variant="ghost" size="sm" onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1}>← Previous</Btn>
              <Btn variant="ghost" size="sm" onClick={() => setPage(p => p+1)} disabled={page * LIMIT >= total}>Next →</Btn>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
