import { useState, useEffect } from 'react';
import { Database, Upload, Download, Trash2, RefreshCw, CheckCircle2, AlertTriangle, Clock, HardDrive, Archive } from 'lucide-react';
import api from '../utils/api';
import { fmtDateTime } from '../utils/format';
import { Btn, Modal, Alert, StatCard, Badge, Spinner, PageHeader, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

export default function Backup() {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showRestore, setShowRestore] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreFile, setRestoreFile] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get('/backup');
      setBackups(r.data.data || []);
    } catch { toast.error('Failed to load backups'); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const createBackup = async () => {
    setCreating(true);
    try {
      if (window.electronAPI) {
        const docsPath = await window.electronAPI.getDocumentsPath();
        const result = await window.electronAPI.createBackupNow({ destDir: docsPath + '/SmartPOS Backups', userId: null });
        if (result.success) { toast.success(`Backup created: ${result.data.filename}`); load(); }
        else toast.error(result.error || 'Backup failed');
      } else {
        const r = await api.post('/backup/create');
        if (r.data.success) { toast.success('Backup created successfully'); load(); }
      }
    } catch(e) { toast.error(e.response?.data?.error || 'Backup failed'); }
    setCreating(false);
  };

  const browseFile = async () => {
    if (window.electronAPI) {
      const result = await window.electronAPI.openFileDialog({ properties:['openFile'], filters:[{name:'SmartPOS Backup',extensions:['shopbackup']}] });
      if (!result.canceled && result.filePaths[0]) setRestoreFile(result.filePaths[0]);
    } else toast.error('File selection requires desktop app');
  };

  const doRestore = async () => {
    if (!restoreFile) { toast.error('Select a backup file first'); return; }
    setRestoring(true);
    try {
      const r = await api.post('/backup/restore', { file_path: restoreFile });
      toast.success('Restore complete! Restarting...');
      setShowRestore(false);
      setTimeout(() => window.electronAPI?.restartApp(), 2000);
    } catch(e) { toast.error(e.response?.data?.error || 'Restore failed'); }
    setRestoring(false);
  };

  const deleteBackup = async (id, filename) => {
    if (!confirm(`Delete backup: ${filename}?`)) return;
    try {
      await api.delete(`/backup/${id}`);
      toast.success('Backup deleted');
      load();
    } catch { toast.error('Failed to delete'); }
  };

  const formatSize = (bytes) => {
    if (!bytes) return '—';
    if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024).toFixed(0)} KB`;
  };

  const lastBackup = backups[0];

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Backup & Restore" subtitle="Encrypted .shopbackup files — AES-256-CBC protection" actions={
        <><Btn variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Refresh</Btn></>
      }/>

      <div className="grid grid-cols-3 gap-4">
        <div className={cn('rounded-2xl p-5 border', lastBackup ? 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/30' : 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800/30')}>
          <div className="flex items-center gap-3 mb-2">
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', lastBackup ? 'bg-emerald-500' : 'bg-amber-500')}>
              {lastBackup ? <CheckCircle2 className="w-5 h-5 text-white"/> : <AlertTriangle className="w-5 h-5 text-white"/>}
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Last Backup</p>
              <p className="text-sm font-bold text-foreground">{lastBackup ? fmtDateTime(lastBackup.created_at) : 'Never'}</p>
            </div>
          </div>
          {lastBackup && <p className="text-xs text-muted-foreground">{formatSize(lastBackup.file_size)} · {lastBackup.type}</p>}
        </div>
        <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/30 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center"><Clock className="w-5 h-5 text-white"/></div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Backups</p>
              <p className="text-sm font-bold text-foreground">{backups.length} files</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{backups.reduce((s,b)=>s+(b.file_size||0),0) > 0 ? formatSize(backups.reduce((s,b)=>s+(b.file_size||0),0)) : '—'} total</p>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-slate-500 flex items-center justify-center"><Archive className="w-5 h-5 text-white"/></div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Encryption</p>
              <p className="text-sm font-bold text-foreground">AES-256-CBC</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Machine-specific key protection</p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-8 bg-card rounded-2xl border border-border shadow-sm">
          <div className="p-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Backup History</h3>
          </div>
          {loading ? <div className="flex justify-center py-12"><Spinner/></div> : backups.length === 0 ? (
            <div className="text-center py-12">
              <Database className="w-10 h-10 text-muted-foreground opacity-20 mx-auto mb-3"/>
              <p className="text-sm text-muted-foreground">No backups yet. Create your first backup now.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {backups.map(b => (
                <div key={b.id} className="flex items-center gap-4 p-4">
                  <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                    <Database className="w-4 h-4 text-blue-600"/>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-mono font-semibold text-foreground truncate">{b.filename}</p>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-[10px] text-muted-foreground">{formatSize(b.file_size)}</span>
                      <span className="text-[10px] text-muted-foreground">{fmtDateTime(b.created_at)}</span>
                      <Badge variant={b.type==='manual'?'indigo':b.type==='auto'?'secondary':'default'} size="xs">{b.type}</Badge>
                      <Badge variant={b.status==='success'?'success':'danger'} size="xs">{b.status}</Badge>
                    </div>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <Btn size="sm" variant="ghost" icon={Download} onClick={() => window.electronAPI?.openPath(b.file_path)}>Open</Btn>
                    <Btn size="sm" variant="ghost" icon={Trash2} className="text-red-500 hover:text-red-600" onClick={() => deleteBackup(b.id, b.filename)}>Delete</Btn>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="col-span-12 lg:col-span-4 space-y-4">
          <div className="bg-card rounded-2xl border border-border shadow-sm p-5 space-y-3">
            <h3 className="font-semibold text-foreground">Quick Actions</h3>
            <button onClick={createBackup} disabled={creating}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 rounded-xl font-semibold text-sm hover:from-blue-700 hover:to-indigo-700 transition-all flex items-center justify-center gap-2 disabled:opacity-60">
              {creating ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/> : <Database className="w-4 h-4"/>}
              {creating ? 'Creating Backup...' : 'Create Backup Now'}
            </button>
            <button onClick={() => setShowRestore(true)}
              className="w-full border border-border rounded-xl py-3 text-sm font-semibold text-foreground hover:bg-muted transition-colors flex items-center justify-center gap-2">
              <Upload className="w-4 h-4"/> Restore from .shopbackup
            </button>
          </div>

          <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/30 rounded-2xl p-4">
            <h4 className="text-sm font-semibold text-blue-800 dark:text-blue-300 mb-3">Backup Includes</h4>
            {['All sales & invoices','Products & inventory','Customer & loan data','Supplier records','Purchases & expenses','Employee accounts','Roles & permissions','Business settings','Audit logs'].map(item=>(
              <div key={item} className="flex items-center gap-2 py-0.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 flex-shrink-0"/>
                <span className="text-xs text-blue-700 dark:text-blue-300">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal open={showRestore} onClose={() => !restoring && setShowRestore(false)} title="Restore from Backup" size="sm">
        <div className="space-y-4">
          <Alert type="danger">
            <strong>Warning: This is irreversible.</strong> Restoring will replace ALL current data with the backup. Make a backup of current data first.
          </Alert>
          <div className="border-2 border-dashed border-border rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-primary/50 transition-colors" onClick={browseFile}>
            <HardDrive className="w-10 h-10 text-muted-foreground"/>
            <div className="text-center">
              {restoreFile ? (
                <p className="text-xs font-mono font-semibold text-primary break-all">{restoreFile.split(/[\\/]/).pop()}</p>
              ) : (
                <>
                  <p className="text-sm font-medium text-foreground">Select .shopbackup file</p>
                  <p className="text-xs text-muted-foreground mt-1">Encrypted backup file from SmartPOS Enterprise</p>
                </>
              )}
            </div>
            <Btn variant="secondary" size="sm" icon={Upload}>Browse File</Btn>
          </div>
          <div className="flex gap-3">
            <Btn variant="ghost" onClick={() => setShowRestore(false)} className="flex-1" disabled={restoring}>Cancel</Btn>
            <Btn variant="danger" className="flex-1" icon={RefreshCw} loading={restoring} onClick={doRestore} disabled={!restoreFile}>
              {restoring ? 'Restoring...' : 'Restore Now'}
            </Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
