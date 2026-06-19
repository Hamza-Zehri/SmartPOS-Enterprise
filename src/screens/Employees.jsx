import { useState, useEffect } from 'react';
import { User, Phone, Mail, Calendar, Clock, Check, X, Plus, Edit2, Key, Shield, Trash2 } from 'lucide-react';
import api from '../utils/api';
import { fmtDate, fmtDateTime } from '../utils/format';
import { Badge, Btn, Modal, Input, Select, PageHeader, Spinner, EmptyState, Alert, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

const EMPTY = { name:'', username:'', password:'', pin:'', phone:'', email:'', cnic:'', salary:'', joining_date: new Date().toISOString().split('T')[0], role_id:'' };

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('list');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [u, r] = await Promise.all([api.get('/users'), api.get('/roles')]);
      setEmployees(u.data.data || []);
      setRoles(r.data.data || []);
    } catch { toast.error('Failed to load'); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const deleteEmployee = async (emp) => {
    if (!window.confirm(`Are you sure you want to delete employee "${emp.name}"?`)) return;
    try {
      await api.delete(`/users/${emp.id}`);
      toast.success('Employee deleted');
      load();
    } catch(e) {
      toast.error(e.response?.data?.error || 'Failed to delete employee');
    }
  };

  const togglePermission = async (role, perm) => {
    if (role.name === 'owner') return;
    const currentPerms = role.permissions || [];
    let updatedPerms;
    if (currentPerms.includes(perm)) {
      updatedPerms = currentPerms.filter(p => p !== perm);
    } else {
      updatedPerms = [...currentPerms, perm];
    }
    try {
      await api.put(`/roles/${role.id}`, { permissions: updatedPerms });
      toast.success('Permissions updated');
      load();
    } catch {
      toast.error('Failed to update permissions');
    }
  };

  const f = k => v => setForm(p => ({ ...p, [k]: v }));

  const openAdd = () => { setForm(EMPTY); setEditing(null); setShowAdd(true); };
  const openEdit = (emp) => {
    setForm({ name:emp.name, username:emp.username, password:'', pin:'', phone:emp.phone||'', email:emp.email||'', cnic:emp.cnic||'', salary:emp.salary||'', joining_date:emp.joining_date||'', role_id:emp.role_id?.toString()||'' });
    setEditing(emp); setShowAdd(true);
  };

  const save = async () => {
    if (!form.name || !form.username || (!editing && !form.password) || !form.role_id) { toast.error('Name, username, password and role required'); return; }
    setSaving(true);
    try {
      const payload = { ...form, salary: +form.salary || 0, role_id: +form.role_id };
      if (!payload.password) delete payload.password;
      if (!payload.pin) delete payload.pin;
      if (editing) await api.put(`/users/${editing.id}`, payload);
      else await api.post('/users', payload);
      toast.success(editing ? 'Employee updated' : 'Employee added');
      setShowAdd(false); load();
    } catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const toggleActive = async (emp) => {
    await api.put(`/users/${emp.id}`, { is_active: emp.is_active ? 0 : 1 });
    toast.success(emp.is_active ? 'Employee deactivated' : 'Employee activated');
    load();
  };

  const ALL_PERMISSIONS = [
    ['POS — Make Sale','pos.sale'],['POS — Apply Discount > 10%','pos.discount'],['POS — Override Credit Limit','pos.loan_override'],
    ['POS — Hold Invoice','pos.hold'],['POS — Void Invoice','pos.void'],
    ['Products — View','products.view'],['Products — Add/Edit','products.create'],['Products — Delete','products.delete'],['Products — Adjust Stock','products.adjust_stock'],
    ['Customers — Add/Edit','customers.create'],['Customers — Delete','customers.delete'],
    ['Loans — Create','loans.create'],['Loans — Collect Payment','loans.collect'],['Loans — Write Off','loans.write_off'],
    ['Purchases — Create','purchases.create'],['Returns — Process','returns.create'],
    ['Reports — Sales','reports.sales'],['Reports — Profit','reports.profit'],['Reports — Export','reports.export'],
    ['Employees — Manage','employees.create'],['Roles — Edit','roles.edit'],
    ['Settings — Edit','settings.edit'],['Backup — Create/Restore','backup.create'],['Audit Logs — View','audit.view'],
    ['Expenses — Manage','expenses.create'],['Cash Drawer — Manage','cash_drawer.manage'],
  ];

  return (
    <div className="p-6 space-y-4">
      <PageHeader title="Employees & Roles" subtitle={`${employees.length} employees`} actions={
        <>{tab === 'list' && <Btn size="sm" icon={Plus} onClick={openAdd}>Add Employee</Btn>}</>
      }/>

      <div className="flex gap-1 bg-muted rounded-xl p-1 w-fit">
        {[['list','Employee List'],['permissions','Permissions Matrix']].map(([id,label]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('px-4 py-2 rounded-lg text-xs font-semibold transition-all', tab===id?'bg-card shadow-sm text-foreground':'text-muted-foreground hover:text-foreground')}>{label}</button>
        ))}
      </div>

      {tab === 'list' && (
        loading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div> : employees.length === 0 ? (
          <EmptyState icon={User} title="No employees" action={<Btn size="sm" icon={Plus} onClick={openAdd}>Add Employee</Btn>}/>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {employees.map(emp => (
              <div key={emp.id} className="bg-card rounded-2xl border border-border shadow-sm p-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-bold text-lg">
                    {emp.name.charAt(0)}
                  </div>
                  <Badge variant={emp.is_active ? 'success' : 'secondary'} size="xs">{emp.is_active ? 'Active' : 'Inactive'}</Badge>
                </div>
                <p className="text-sm font-bold text-foreground">{emp.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">@{emp.username}</p>
                <Badge variant="indigo" size="xs" className="mt-2">{emp.role_display || emp.role_name}</Badge>
                <div className="mt-4 space-y-1.5">
                  {emp.phone && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Phone className="w-3 h-3"/>{emp.phone}</div>}
                  {emp.last_login && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Clock className="w-3 h-3"/>Last: {fmtDateTime(emp.last_login)}</div>}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground"><Calendar className="w-3 h-3"/>Joined: {fmtDate(emp.joining_date)}</div>
                </div>
                <div className="flex gap-1 mt-4">
                  <Btn variant="ghost" size="sm" icon={Edit2} className="flex-1" onClick={() => openEdit(emp)}>Edit</Btn>
                  <Btn variant="ghost" size="sm" icon={emp.is_active ? X : Check} className="flex-1" onClick={() => toggleActive(emp)}>
                    {emp.is_active ? 'Disable' : 'Enable'}
                  </Btn>
                  <Btn variant="danger" size="sm" icon={Trash2} className="px-2" onClick={() => deleteEmployee(emp)}/>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'permissions' && (
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-auto">
          <div className="p-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Permission Matrix</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Access control per role — Owner has all permissions (*)</p>
          </div>
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left p-4 text-xs font-semibold text-muted-foreground w-64">Permission</th>
                {roles.map(r => <th key={r.id} className="text-center p-4 text-xs font-semibold text-muted-foreground">{r.display_name}</th>)}
              </tr>
            </thead>
            <tbody>
              {ALL_PERMISSIONS.map(([label, perm], idx) => (
                <tr key={perm} className={cn('border-b border-border last:border-0', idx % 2 === 0 ? 'bg-muted/20' : '')}>
                  <td className="p-3 text-xs font-medium text-foreground">{label}</td>
                  {roles.map(r => {
                    const perms = r.permissions || [];
                    const has = perms.includes('*') || perms.includes(perm);
                    const isOwner = r.name === 'owner';
                    return (
                      <td key={r.id} className="p-3 text-center">
                        <button
                          disabled={isOwner}
                          onClick={() => togglePermission(r, perm)}
                          className={cn('w-6 h-6 rounded-full flex items-center justify-center mx-auto transition-all',
                            !isOwner ? 'hover:scale-110 active:scale-95 cursor-pointer' : 'cursor-not-allowed opacity-80',
                            has ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-red-100 dark:bg-red-900/20')}
                        >
                          {has ? <Check className="w-3.5 h-3.5 text-emerald-600"/> : <X className="w-3.5 h-3.5 text-red-400"/>}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={editing ? 'Edit Employee' : 'Add Employee'} size="md"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Btn><Btn loading={saving} onClick={save} icon={editing ? Edit2 : Plus}>{editing ? 'Update' : 'Add Employee'}</Btn></div>}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Input label="Full Name" required placeholder="e.g. Ali Hassan" value={form.name} onChange={f('name')} icon={User}/></div>
          <Input label="Username" required placeholder="e.g. ali.cashier" value={form.username} onChange={f('username')} icon={User}/>
          <Input label="Phone" placeholder="03XX-XXXXXXX" value={form.phone} onChange={f('phone')} icon={Phone}/>
          <Input label={editing ? 'New Password (leave blank to keep)' : 'Password *'} type="password" placeholder="Min 6 characters" value={form.password} onChange={f('password')}/>
          <Input label="4-Digit PIN (Optional)" placeholder="Quick login PIN" value={form.pin} onChange={f('pin')}/>
          <Select label="Role *" required options={[{value:'',label:'Select Role'},...roles.map(r=>({value:r.id.toString(),label:r.display_name}))]} value={form.role_id} onChange={f('role_id')}/>
          <Input label="Monthly Salary (Rs.)" type="number" placeholder="0" value={form.salary} onChange={f('salary')}/>
          <Input label="Join Date" type="date" value={form.joining_date} onChange={f('joining_date')}/>
          <Input label="CNIC" placeholder="XXXXX-XXXXXXX-X" value={form.cnic} onChange={f('cnic')} icon={Shield}/>
        </div>
      </Modal>
    </div>
  );
}
