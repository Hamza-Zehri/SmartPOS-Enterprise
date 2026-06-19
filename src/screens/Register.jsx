import { useState, useEffect } from 'react';
import { Lock, Unlock, Clock, Printer, Coins, FileText, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { PKR, PKR_SHORT, fmtDateTime } from '../utils/format';
import { Badge, Btn, Modal, Input, Spinner, EmptyState, Alert, PageHeader, Table, Tr, Td, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function Register() {
  const [activeDrawer, setActiveDrawer] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(null);

  // Form states
  const [openingCash, setOpeningCash] = useState('');
  const [openingNotes, setOpeningNotes] = useState('');
  const [closingCash, setClosingCash] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  // UI state
  const [opening, setOpening] = useState(false);
  const [closing, setClosing] = useState(false);
  const [showXModal, setShowXModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [xReportData, setXReportData] = useState(null);
  const [loadingXReport, setLoadingXReport] = useState(false);

  // History Detail state
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedHistoryDrawer, setSelectedHistoryDrawer] = useState(null);
  const [historyReportData, setHistoryReportData] = useState(null);
  const [loadingHistoryReport, setLoadingHistoryReport] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [act, hist, sett] = await Promise.all([
        api.get('/sales/cash-drawer/active'),
        api.get('/sales/cash-drawer/history'),
        api.get('/settings')
      ]);
      setActiveDrawer(act.data.data);
      setHistory(hist.data.data || []);
      setSettings(sett.data.data);
    } catch {
      toast.error('Failed to load register status');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenRegister = async () => {
    const amt = parseFloat(openingCash);
    if (isNaN(amt) || amt < 0) {
      toast.error('Please enter a valid opening cash amount');
      return;
    }
    setOpening(true);
    try {
      await api.post('/sales/cash-drawer/open', { opening_amount: amt, notes: openingNotes });
      toast.success('Cash Register Opened!');
      setOpeningCash('');
      setOpeningNotes('');
      loadData();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to open register');
    }
    setOpening(false);
  };

  const loadXReport = async () => {
    if (!activeDrawer) return;
    setLoadingXReport(true);
    setShowXModal(true);
    try {
      const r = await api.get(`/sales/cash-drawer/${activeDrawer.id}/report`);
      setXReportData(r.data.data);
    } catch {
      toast.error('Failed to load X report');
      setShowXModal(false);
    }
    setLoadingXReport(false);
  };

  const handleCloseRegister = async () => {
    const amt = parseFloat(closingCash);
    if (isNaN(amt) || amt < 0) {
      toast.error('Please enter a valid actual cash amount');
      return;
    }
    setClosing(true);
    try {
      // First fetch the final report data so we can print it
      const r = await api.get(`/sales/cash-drawer/${activeDrawer.id}/report`);
      const finalReport = r.data.data;

      // Close on backend
      const res = await api.post('/sales/cash-drawer/close', { closing_amount: amt, notes: closingNotes });
      toast.success('Register Closed / Shift Ended!');
      
      setShowCloseModal(false);
      setClosingCash('');
      setClosingNotes('');
      
      // Auto-print the Z/Y Report
      const printedReport = {
        ...finalReport,
        drawer: {
          ...finalReport.drawer,
          closed_at: new Date().toISOString(),
          closing_amount: amt,
          expected_amount: res.data.data.expected,
          difference: res.data.data.difference,
          notes: closingNotes
        }
      };

      printDrawerReport(printedReport, 'Y (Z) REPORT - SHIFT CLOSED');

      loadData();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to close register');
    }
    setClosing(false);
  };

  const handleViewHistory = async (drawer) => {
    setSelectedHistoryDrawer(drawer);
    setLoadingHistoryReport(true);
    setShowHistoryModal(true);
    try {
      const r = await api.get(`/sales/cash-drawer/${drawer.id}/report`);
      setHistoryReportData(r.data.data);
    } catch {
      toast.error('Failed to load history report');
      setShowHistoryModal(false);
    }
    setLoadingHistoryReport(false);
  };

  const printDrawerReport = async (report, title = 'X REPORT - SHIFT RUNNING') => {
    if (!report || !report.drawer) return;
    const { drawer, sales, transactions } = report;
    const width = settings?.thermal_width || '80mm';
    const containerWidth = width === '58mm' ? '200px' : '280px';

    const salesHtml = (sales || []).map(s => `
      <tr>
        <td style="font-size: 11px; padding: 2px 0; text-transform: capitalize;">${s.payment_method} (${s.count} txn):</td>
        <td style="font-size: 11px; padding: 2px 0; text-align: right;">${PKR(s.total)}</td>
      </tr>
    `).join('');

    const totalRevenue = (sales || []).reduce((sum, s) => sum + s.total, 0);

    // Build per-invoice detail rows
    const txHtml = (transactions || []).map(tx => {
      const itemLines = (tx.items || []).map(it =>
        `<div style="font-size: 9px; padding-left: 8px; color: #333;">
          ${it.product_name} × ${it.qty} @ ${PKR(it.unit_price)} = ${PKR(it.line_total)}
         </div>`
      ).join('');
      const pm = tx.payment_method.toUpperCase();
      return `
        <div style="border-top: 1px dashed #ccc; padding: 4px 0;">
          <div style="font-size: 10px; font-weight: bold; display: flex; justify-content: space-between;">
            <span>${tx.invoice_number}</span>
            <span style="font-size: 9px; color: #555;">${pm}</span>
          </div>
          <div style="font-size: 9px; color: #555;">${new Date(tx.sale_date).toLocaleTimeString('en-PK')}${tx.customer_name ? ' · ' + tx.customer_name : ''}</div>
          ${itemLines}
          <div style="font-size: 10px; font-weight: bold; text-align: right; margin-top: 2px;">${PKR(tx.total_amount)}</div>
        </div>
      `;
    }).join('');

    const reportHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          @media print {
            @page { margin: 0; }
            body { margin: 0; padding: 5px; }
          }
          body {
            width: ${containerWidth};
            font-family: 'Courier New', Courier, monospace;
            color: #000;
            background: #fff;
            margin: 0 auto;
            padding: 5px;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .bold { font-weight: bold; }
          .divider { border-top: 1px dashed #000; margin: 8px 0; }
          table { width: 100%; border-collapse: collapse; }
        </style>
      </head>
      <body>
        <div class="text-center">
          <span style="font-size: 14px; font-weight: bold;">${settings?.name || 'SmartPOS Store'}</span><br/>
          <span style="font-size: 12px; font-weight: bold; display: block; margin-top: 4px;">${title}</span>
        </div>
        <div class="divider"></div>
        <div style="font-size: 10px; line-height: 1.3;">
          <div><strong>Register ID:</strong> #${drawer.id}</div>
          <div><strong>Cashier:</strong> ${drawer.cashier_name || 'System'}</div>
          <div><strong>Opened:</strong> ${new Date(drawer.opened_at).toLocaleString('en-PK')}</div>
          ${drawer.closed_at ? `<div><strong>Closed:</strong> ${new Date(drawer.closed_at).toLocaleString('en-PK')}</div>` : ''}
        </div>
        <div class="divider"></div>
        <div style="font-size: 10px; font-weight: bold; margin-bottom: 4px;">SUMMARY BY PAYMENT METHOD</div>
        <table style="width: 100%;">
          <tr>
            <td style="font-size: 11px; padding: 2px 0;">Opening Cash:</td>
            <td style="font-size: 11px; padding: 2px 0; text-align: right;">${PKR(drawer.opening_amount)}</td>
          </tr>
          ${salesHtml}
          <tr class="bold">
            <td style="font-size: 11px; padding: 2px 0;">Total Revenue:</td>
            <td style="font-size: 11px; padding: 2px 0; text-align: right;">${PKR(totalRevenue)}</td>
          </tr>
        </table>
        <div class="divider"></div>
        <table style="width: 100%;">
          <tr>
            <td style="font-size: 11px; padding: 2px 0;">Expected Cash:</td>
            <td style="font-size: 11px; padding: 2px 0; text-align: right;">${PKR(drawer.opening_amount + (sales?.find(s=>s.payment_method==='cash')?.total || 0))}</td>
          </tr>
          ${drawer.closed_at ? `
            <tr>
              <td style="font-size: 11px; padding: 2px 0;">Actual Cash:</td>
              <td style="font-size: 11px; padding: 2px 0; text-align: right;">${PKR(drawer.closing_amount)}</td>
            </tr>
            <tr class="bold" style="color: ${drawer.difference >= 0 ? '#000' : 'red'};">
              <td style="font-size: 11px; padding: 2px 0;">Difference:</td>
              <td style="font-size: 11px; padding: 2px 0; text-align: right;">${drawer.difference >= 0 ? '+' : ''}${PKR(drawer.difference)}</td>
            </tr>
          ` : ''}
        </table>
        ${(transactions || []).length > 0 ? `
          <div class="divider"></div>
          <div style="font-size: 10px; font-weight: bold; margin-bottom: 4px;">INVOICE DETAIL (${transactions.length} transactions)</div>
          ${txHtml}
        ` : ''}
        ${drawer.notes ? `
          <div class="divider"></div>
          <div style="font-size: 9px;"><strong>Notes:</strong> ${drawer.notes}</div>
        ` : ''}
        <div class="divider"></div>
        <div class="text-center" style="font-size: 9px; margin-top: 10px;">
          SmartPOS Enterprise · ${new Date().toLocaleDateString()}
        </div>
      </body>
      </html>
    `;

    try {
      await window.electronAPI?.printReceipt({ html: reportHtml, silent: false });
    } catch {
      toast.error('Failed to print report');
    }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Close Shop / End of Sale" subtitle="Manage cash register drawer shifts and print X/Y reports" actions={
        <Btn variant="ghost" size="sm" icon={RefreshCw} onClick={loadData}>Refresh</Btn>
      }/>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
      ) : (
        <div className="grid grid-cols-12 gap-6">
          {/* Active Shift Card */}
          <div className="col-span-12 lg:col-span-5">
            {!activeDrawer ? (
              <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-red-600">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground">Register is Closed</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Open a register shift to start sales billing</p>
                  </div>
                </div>

                <div className="space-y-4 mt-2">
                  <Input label="Opening Cash Amount (Rs.) *" type="number" placeholder="Enter cash starting amount, e.g. 5000" value={openingCash} onChange={setOpeningCash} icon={Coins} />
                  <Input label="Opening Notes / Remarks (Optional)" placeholder="Add shift remarks..." value={openingNotes} onChange={setOpeningNotes} />
                  <Btn loading={opening} onClick={handleOpenRegister} icon={Unlock} className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
                    Open Register Shift
                  </Btn>
                </div>
              </div>
            ) : (
              <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 animate-pulse">
                      <Unlock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground">Register is Open</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">Shift running</p>
                    </div>
                  </div>
                  <Badge variant="success">Active</Badge>
                </div>

                <div className="border-t border-border pt-4 space-y-3 font-medium text-xs">
                  <div className="flex justify-between text-muted-foreground"><span>Opened At:</span><span className="text-foreground">{fmtDateTime(activeDrawer.opened_at)}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>Opening Cash:</span><span className="text-foreground font-bold">{PKR(activeDrawer.opening_amount)}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>Expected Cash:</span><span className="text-foreground font-bold text-blue-600">{PKR(activeDrawer.expected)}</span></div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <Btn variant="secondary" size="md" icon={FileText} onClick={loadXReport} className="w-full">
                    View X-Report
                  </Btn>
                  <Btn variant="danger" size="md" icon={Lock} onClick={() => { setClosingCash(activeDrawer.expected.toString()); setShowCloseModal(true); }} className="w-full">
                    Close Register (Y)
                  </Btn>
                </div>
              </div>
            )}
          </div>

          {/* History Card */}
          <div className="col-span-12 lg:col-span-7 bg-card border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-border">
              <h3 className="font-bold text-foreground">Drawer Shift History</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Past closed cash registers and reports</p>
            </div>
            
            {history.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-8 text-center text-muted-foreground text-xs">
                No past drawer sessions found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table headers={['Cashier', 'Opened At', 'Closed At', {label: 'Opening', align: 'right'}, {label: 'Actual Cash', align: 'right'}, 'Diff', {label: 'Actions', align: 'center'}]}>
                  {history.map(row => (
                    <Tr key={row.id}>
                      <Td className="font-semibold text-xs">{row.cashier_name}</Td>
                      <Td className="text-muted-foreground text-xs whitespace-nowrap">{fmtDateTime(row.opened_at)}</Td>
                      <Td className="text-muted-foreground text-xs whitespace-nowrap">{row.closed_at ? fmtDateTime(row.closed_at) : '—'}</Td>
                      <Td align="right" className="text-xs">{PKR(row.opening_amount)}</Td>
                      <Td align="right" className="text-xs font-semibold">{PKR(row.closing_amount)}</Td>
                      <Td className="text-xs font-bold">
                        <span className={row.difference >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                          {row.difference >= 0 ? '+' : ''}{PKR(row.difference)}
                        </span>
                      </Td>
                      <Td align="center">
                        <Btn variant="ghost" size="xs" icon={FileText} onClick={() => handleViewHistory(row)}>View Report</Btn>
                      </Td>
                    </Tr>
                  ))}
                </Table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* X Report Modal */}
      <Modal open={showXModal} onClose={() => setShowXModal(false)} title="Running Shift (X Report)" size="lg">
        {loadingXReport ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : !xReportData ? (
          <Alert type="danger">Failed to retrieve X report data.</Alert>
        ) : (
          <div className="space-y-4">
            <Alert type="info">X Report shows the current sales breakdown of the running shift. Generating it will not close the register.</Alert>

            {/* Summary by payment method */}
            <div className="bg-muted/50 rounded-xl p-4 border border-border text-xs space-y-2">
              <p className="font-bold text-foreground text-sm mb-2">Payment Method Summary</p>
              <div className="flex justify-between"><span>Opening Cash:</span><span className="font-bold">{PKR(xReportData.drawer?.opening_amount)}</span></div>
              <div className="flex justify-between border-b border-border pb-1.5 font-semibold text-foreground"><span>Sales By Payment Method:</span></div>
              {(xReportData.sales || []).map(s => (
                <div key={s.payment_method} className="flex justify-between pl-3 text-muted-foreground">
                  <span className="capitalize">{s.payment_method} ({s.count} txn):</span>
                  <span className="font-bold text-foreground">{PKR(s.total)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-border pt-1.5 font-bold text-foreground">
                <span>Total Expected Cash:</span>
                <span className="text-blue-600">{PKR(xReportData.drawer?.opening_amount + (xReportData.sales?.find(s=>s.payment_method==='cash')?.total || 0))}</span>
              </div>
            </div>

            {/* Per-invoice transactions table */}
            {(xReportData.transactions || []).length > 0 && (
              <div>
                <p className="font-bold text-foreground text-sm mb-2">Invoice Detail ({xReportData.transactions.length} transactions)</p>
                <div className="border border-border rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-primary text-primary-foreground sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2">Invoice #</th>
                        <th className="text-left px-3 py-2">Time</th>
                        <th className="text-left px-3 py-2">Customer</th>
                        <th className="text-left px-3 py-2">Payment</th>
                        <th className="text-left px-3 py-2">Items</th>
                        <th className="text-right px-3 py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {xReportData.transactions.map((tx, idx) => (
                        <tr key={tx.id} className={idx % 2 === 0 ? 'bg-muted/30' : ''}>
                          <td className="px-3 py-1.5 font-mono font-bold text-primary whitespace-nowrap">{tx.invoice_number}</td>
                          <td className="px-3 py-1.5 text-muted-foreground whitespace-nowrap">{new Date(tx.sale_date).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}</td>
                          <td className="px-3 py-1.5">{tx.customer_name || <span className="text-muted-foreground">Walk-in</span>}</td>
                          <td className="px-3 py-1.5">
                            <span className={cn('capitalize px-1.5 py-0.5 rounded text-[10px] font-semibold',
                              tx.payment_method === 'cash' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                              tx.payment_method === 'loan' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                              'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                            )}>{tx.payment_method}</span>
                          </td>
                          <td className="px-3 py-1.5">
                            <div className="space-y-0.5">
                              {(tx.items || []).map((it, i) => (
                                <div key={i} className="text-[10px] text-muted-foreground">
                                  {it.product_name} ×{it.qty} <span className="text-foreground font-medium">{PKR(it.line_total)}</span>
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-1.5 text-right font-bold text-foreground">{PKR(tx.total_amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <Btn variant="ghost" onClick={() => setShowXModal(false)} className="flex-1">Close Window</Btn>
              <Btn variant="primary" icon={Printer} onClick={() => printDrawerReport(xReportData, 'X REPORT - SHIFT RUNNING')} className="flex-1">
                Print X Report
              </Btn>
            </div>
          </div>
        )}
      </Modal>

      {/* Close Register / Y Report Modal */}
      <Modal open={showCloseModal} onClose={() => !closing && setShowCloseModal(false)} title="Close Cash Register (Y Report)" size="sm">
        <div className="space-y-4">
          <Alert type="warning">This action will end your active sales shift, calculate cashier shortage/surplus, and print the final shift report.</Alert>
          
          {activeDrawer && (
            <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/30 rounded-xl p-3 text-xs">
              <div className="flex justify-between text-muted-foreground"><span>Expected Cash in Drawer:</span><span className="text-foreground font-bold">{PKR(activeDrawer.expected)}</span></div>
            </div>
          )}

          <div className="space-y-3">
            <Input label="Actual Cash in Drawer (Rs.) *" type="number" placeholder="Enter physical counted cash..." value={closingCash} onChange={setClosingCash} icon={Coins} />
            <Input label="Closing Remarks / Notes (Optional)" placeholder="Add shortages reasons or details..." value={closingNotes} onChange={setClosingNotes} />
          </div>

          <div className="flex gap-3">
            <Btn variant="ghost" onClick={() => setShowCloseModal(false)} className="flex-1" disabled={closing}>Cancel</Btn>
            <Btn variant="danger" icon={CheckCircle2} loading={closing} onClick={handleCloseRegister} className="flex-1">
              End Shift & Print Y
            </Btn>
          </div>
        </div>
      </Modal>

      {/* History Detail Modal */}
      <Modal open={showHistoryModal} onClose={() => setShowHistoryModal(false)} title="Shift Report Detail" size="lg">
        {loadingHistoryReport ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : !historyReportData ? (
          <Alert type="danger">Failed to retrieve historical shift report.</Alert>
        ) : (
          <div className="space-y-4">
            <div className="bg-muted/50 rounded-xl p-4 border border-border text-xs space-y-2">
              <div className="flex justify-between"><span>Cashier Name:</span><span className="font-bold">{historyReportData.drawer?.cashier_name}</span></div>
              <div className="flex justify-between"><span>Opened:</span><span>{fmtDateTime(historyReportData.drawer?.opened_at)}</span></div>
              <div className="flex justify-between border-b border-border pb-1.5"><span>Closed:</span><span>{fmtDateTime(historyReportData.drawer?.closed_at)}</span></div>
              
              <div className="flex justify-between"><span>Opening Cash:</span><span className="font-bold">{PKR(historyReportData.drawer?.opening_amount)}</span></div>
              {(historyReportData.sales || []).map(s => (
                <div key={s.payment_method} className="flex justify-between pl-3 text-muted-foreground">
                  <span className="capitalize">{s.payment_method} (${s.count} txn):</span>
                  <span className="font-bold text-foreground">{PKR(s.total)}</span>
                </div>
              ))}
              
              <div className="flex justify-between border-t border-border pt-1.5"><span>Expected Cash:</span><span className="font-bold">{PKR(historyReportData.drawer?.expected_amount)}</span></div>
              <div className="flex justify-between"><span>Actual Counted Cash:</span><span className="font-bold text-foreground">{PKR(historyReportData.drawer?.closing_amount)}</span></div>
              
              <div className="flex justify-between border-t border-border pt-1.5 font-bold text-foreground">
                <span>Difference (Short/Surplus):</span>
                <span className={historyReportData.drawer?.difference >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                  {historyReportData.drawer?.difference >= 0 ? '+' : ''}{PKR(historyReportData.drawer?.difference)}
                </span>
              </div>
              {historyReportData.drawer?.notes && (
                <div className="mt-2 text-muted-foreground italic">
                  <strong>Remarks:</strong> {historyReportData.drawer.notes}
                </div>
              )}
            </div>

            {/* Per-invoice transactions table for history */}
            {(historyReportData.transactions || []).length > 0 && (
              <div>
                <p className="font-bold text-foreground text-sm mb-2">Invoice Detail ({historyReportData.transactions.length} transactions)</p>
                <div className="border border-border rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-primary text-primary-foreground sticky top-0">
                      <tr>
                        <th className="text-left px-3 py-2">Invoice #</th>
                        <th className="text-left px-3 py-2">Time</th>
                        <th className="text-left px-3 py-2">Customer</th>
                        <th className="text-left px-3 py-2">Payment</th>
                        <th className="text-left px-3 py-2">Items</th>
                        <th className="text-right px-3 py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {historyReportData.transactions.map((tx, idx) => (
                        <tr key={tx.id} className={idx % 2 === 0 ? 'bg-muted/30' : ''}>
                          <td className="px-3 py-1.5 font-mono font-bold text-primary whitespace-nowrap">{tx.invoice_number}</td>
                          <td className="px-3 py-1.5 text-muted-foreground whitespace-nowrap">{new Date(tx.sale_date).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}</td>
                          <td className="px-3 py-1.5">{tx.customer_name || <span className="text-muted-foreground">Walk-in</span>}</td>
                          <td className="px-3 py-1.5">
                            <span className={cn('capitalize px-1.5 py-0.5 rounded text-[10px] font-semibold',
                              tx.payment_method === 'cash' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                              tx.payment_method === 'loan' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                              'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                            )}>{tx.payment_method}</span>
                          </td>
                          <td className="px-3 py-1.5">
                            <div className="space-y-0.5">
                              {(tx.items || []).map((it, i) => (
                                <div key={i} className="text-[10px] text-muted-foreground">
                                  {it.product_name} ×{it.qty} <span className="text-foreground font-medium">{PKR(it.line_total)}</span>
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-1.5 text-right font-bold text-foreground">{PKR(tx.total_amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <Btn variant="ghost" onClick={() => setShowHistoryModal(false)} className="flex-1">Close Window</Btn>
              <Btn variant="primary" icon={Printer} onClick={() => printDrawerReport(historyReportData, 'Y (Z) REPORT - SHIFT CLOSED')} className="flex-1">
                Print Report Copy
              </Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
