import { useState, useEffect, useRef } from 'react';
import { Building2, Printer, FileText, Globe, Shield, Database, MessageSquare, CreditCard, Check, Camera, RefreshCw, Lock, Key } from 'lucide-react';
import api from '../utils/api';
import { Input, Select, Btn, Toggle, PageHeader, Alert, cn } from '../components/shared/UI';
import useSettingsStore from '../store/settingsStore';
import toast from 'react-hot-toast';

const TABS = [
  { id:'business', label:'Business', icon:Building2 },
  { id:'license', label:'License', icon:Key },
  { id:'printer', label:'Printer', icon:Printer },
  { id:'invoice', label:'Invoice', icon:FileText },
  { id:'appearance', label:'Appearance', icon:Globe },
  { id:'security', label:'Security', icon:Shield },
  { id:'backup', label:'Backup', icon:Database },
  { id:'whatsapp', label:'WhatsApp', icon:MessageSquare },
  { id:'payment', label:'Payments', icon:CreditCard },
];

const CITIES = ['Karachi','Lahore','Islamabad','Faisalabad','Rawalpindi','Multan','Peshawar','Quetta'].map(c=>({value:c.toLowerCase(),label:c}));

export default function AppSettings() {
  const [activeTab, setActiveTab] = useState('business');
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const { dark, setDark } = useSettingsStore();
  const logoInputRef = useRef(null);
  const [licenseInfo, setLicenseInfo] = useState(null);

  const load = async () => {
    const r = await api.get('/settings').catch(() => null);
    if (r?.data?.data) setSettings(r.data.data);
    if (window.electronAPI?.getTrialStatus) {
      window.electronAPI.getTrialStatus().then(setLicenseInfo).catch(() => {});
    }
  };
  useEffect(() => { load(); }, []);

  const save = async (updates) => {
    setSaving(true);
    try {
      const r = await api.put('/settings', updates);
      setSettings(r.data.data);
      toast.success('Settings saved');
    } catch(e) { toast.error(e.response?.data?.error || 'Failed to save'); }
    setSaving(false);
  };

  const f = k => v => setSettings(s => ({ ...s, [k]: v }));
  const saveBtn = (keys) => <Btn loading={saving} onClick={() => save(Object.fromEntries(keys.map(k => [k, settings[k]])))} icon={Check}>Save Changes</Btn>;
  const pf = k => v => setPasswordForm(s => ({ ...s, [k]: v }));

  const isWeakPassword = (value) => {
    const common = ['admin123', 'password', 'password123', '12345678', 'qwerty123'];
    return value.length < 8 || !/[A-Za-z]/.test(value) || !/\d/.test(value) || /\s/.test(value) || common.includes(value.toLowerCase());
  };

  const changePassword = async () => {
    const currentPassword = passwordForm.currentPassword.trim();
    const newPassword = passwordForm.newPassword.trim();
    const confirmPassword = passwordForm.confirmPassword.trim();
    if (!currentPassword || !newPassword || !confirmPassword) { toast.error('All password fields are required'); return; }
    if (isWeakPassword(newPassword)) { toast.error('New password must be at least 8 characters and include letters and numbers'); return; }
    if (newPassword !== confirmPassword) { toast.error('New password and confirmation do not match'); return; }
    if (currentPassword === newPassword) { toast.error('New password must be different from current password'); return; }

    setChangingPassword(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed successfully');
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to change password');
    }
    setChangingPassword(false);
  };

  // ── Logo Upload ───────────────────────────────────────────────────────────
  const pickLogo = async () => {
    if (window.electronAPI?.selectImageFile) {
      const result = await window.electronAPI.selectImageFile();
      if (result.canceled || !result.filePaths?.[0]) return;
      await uploadLogo(result.filePaths[0], null);
    } else {
      logoInputRef.current?.click();
    }
  };

  const handleLogoFileInput = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadLogo(null, file);
    e.target.value = '';
  };

  const uploadLogo = async (localPath, file) => {
    setLogoUploading(true);
    try {
      let uploadedPath = null;
      if (localPath) {
        const r = await api.post('/upload-local', { localPath, type: 'logo' });
        uploadedPath = r.data.data.path;
      } else if (file) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('type', 'logo');
        const r = await api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        uploadedPath = r.data.data.path;
      }
      if (uploadedPath) {
        await save({ logo_path: uploadedPath });
        toast.success('Logo updated!');
      }
    } catch (e) {
      toast.error('Logo upload failed: ' + (e.response?.data?.error || e.message));
    }
    setLogoUploading(false);
  };

  if (!settings) return <div className="p-6 flex justify-center"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"/></div>;

  return (
    <div className="p-6 space-y-4">
      <PageHeader title="Settings" subtitle="Configure SmartPOS Enterprise for your business"/>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-3 bg-card rounded-2xl border border-border shadow-sm p-3">
          <div className="space-y-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setActiveTab(id)}
                className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left', activeTab === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                <Icon className="w-4 h-4 flex-shrink-0"/>{label}
              </button>
            ))}
          </div>
        </div>

        <div className="col-span-12 lg:col-span-9 bg-card rounded-2xl border border-border shadow-sm p-6">
          {activeTab === 'business' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">Business Information</h3>
              {/* Logo */}
              <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoFileInput}/>
              <div className="flex items-center gap-5">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex-shrink-0 overflow-hidden flex items-center justify-center">
                  {settings.logo_path
                    ? <img src={`http://127.0.0.1:4321${settings.logo_path}`} alt="logo" className="w-full h-full object-cover rounded-2xl"/>
                    : <span className="text-white text-2xl font-bold">{settings.name?.charAt(0) || 'S'}</span>}
                </div>
                <div>
                  <Btn variant="secondary" size="sm" icon={Camera} onClick={pickLogo} loading={logoUploading}>
                    {logoUploading ? 'Uploading...' : 'Change Logo'}
                  </Btn>
                  <p className="text-xs text-muted-foreground mt-1.5">PNG, JPG · Max 10MB · Appears on all receipts</p>
                  {settings.logo_path && (
                    <button onClick={() => save({ logo_path: null })} className="text-xs text-red-500 hover:text-red-600 mt-1">Remove logo</button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2"><Input label="Business Name" value={settings.name||''} onChange={f('name')}/></div>
                <Input label="Phone" value={settings.phone||''} onChange={f('phone')} placeholder="03XX-XXXXXXX"/>
                <Input label="Email" value={settings.email||''} onChange={f('email')} placeholder="info@business.pk"/>
                <Input label="NTN Number" value={settings.ntn||''} onChange={f('ntn')} placeholder="1234567-8"/>
                <Input label="STRN (Optional)" value={settings.strn||''} onChange={f('strn')}/>
                <Input label="City" value={settings.city||''} onChange={f('city')} placeholder="Enter city name (e.g. Khuzdar)"/>
                <Input label="GST Rate (%)" type="number" value={settings.tax_rate||17} onChange={f('tax_rate')}/>
                <div className="col-span-2"><Input label="Address" value={settings.address||''} onChange={f('address')} placeholder="Shop No., Street, Area, City"/></div>
              </div>
              {saveBtn(['name','phone','email','ntn','strn','address','city','tax_rate'])}
            </div>
          )}

          {activeTab === 'license' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">License & Activation</h3>
              {licenseInfo ? (
                <div className="space-y-4">
                  {licenseInfo.isLicensed ? (
                    <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl">
                      <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
                        <Check className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="text-green-700 dark:text-green-400 font-semibold">License Activated</p>
                        <p className="text-green-600 dark:text-green-300 text-sm">Your copy of SmartPOS Enterprise is permanently licensed.</p>
                      </div>
                    </div>
                  ) : licenseInfo.isTrialActive ? (
                    <div className="flex items-center gap-3 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl">
                      <div className="w-10 h-10 rounded-full bg-yellow-500 flex items-center justify-center flex-shrink-0">
                        <Key className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="text-yellow-700 dark:text-yellow-400 font-semibold">Trial Active</p>
                        <p className="text-yellow-600 dark:text-yellow-300 text-sm">{licenseInfo.trialDaysLeft} day{licenseInfo.trialDaysLeft !== 1 ? 's' : ''} remaining. Enter an activation key for permanent access.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
                      <div className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center flex-shrink-0">
                        <Key className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="text-red-700 dark:text-red-400 font-semibold">Trial Expired</p>
                        <p className="text-red-600 dark:text-red-300 text-sm">Your trial has ended. Please activate with a valid licence key.</p>
                      </div>
                    </div>
                  )}
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>Version: 1.0.0 — Pakistan Edition</p>
                    <p>Trial Duration: {licenseInfo.isLicensed ? 'N/A (Licensed)' : '7 Days'}</p>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">Loading license status...</div>
              )}
            </div>
          )}

          {activeTab === 'printer' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">Printer Configuration</h3>
              <div className="grid grid-cols-2 gap-4">
                <Select label="Paper Width" options={[{value:'80mm',label:'80mm (3 inch)'},{value:'58mm',label:'58mm (2 inch)'}]} value={settings.thermal_width||'80mm'} onChange={f('thermal_width')}/>
                <Select label="Auto Print" options={[{value:'1',label:'Yes — Auto print on sale'},{value:'0',label:'No — Manual print'}]} value={String(settings.auto_print||1)} onChange={v=>f('auto_print')(+v)}/>
                <div className="col-span-2"><Input label="Receipt Footer" value={settings.receipt_footer||''} onChange={f('receipt_footer')} placeholder="Thank you for shopping!" rows={2}/></div>
              </div>
              <Alert type="info">Supports: EPPOS, TVS RP80, Gainscha GP-58, Xprinter XP-80, Bixolon, Star Micronics (USB / Network / Bluetooth)</Alert>
              {saveBtn(['thermal_width','auto_print','receipt_footer'])}
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">Appearance Settings</h3>
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                <div><p className="text-sm font-semibold text-foreground">Dark Mode</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Switch between light and dark interface</p></div>
                <Toggle checked={dark} onChange={setDark}/>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-2">Accent Color</label>
                <div className="flex gap-3">
                  {['#2563EB','#4F46E5','#7C3AED','#059669','#DC2626','#D97706'].map(c=>(
                    <button key={c} className="w-9 h-9 rounded-full ring-2 ring-offset-2 ring-transparent hover:ring-primary transition-all" style={{background:c}}/>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">Security Settings</h3>
              {[
                { key:'require_pin_refund', label:'Require PIN for Refunds', desc:'Manager must enter PIN to process returns' },
                { key:'require_pin_discount', label:'Require PIN for High Discounts', desc:`Approval required for discounts above ${settings.max_discount_pct||10}%` },
              ].map(({key,label,desc})=>(
                <div key={key} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                  <div><p className="text-sm font-semibold text-foreground">{label}</p><p className="text-xs text-muted-foreground mt-0.5">{desc}</p></div>
                  <Toggle checked={!!settings[key]} onChange={v=>f(key)(v?1:0)}/>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-4">
                <Input label="Max Discount % (Cashiers)" type="number" value={settings.max_discount_pct||10} onChange={f('max_discount_pct')}/>
                <Input label="Session Timeout (minutes)" type="number" value={settings.session_timeout||30} onChange={f('session_timeout')}/>
                <Input label="Return Window (days)" type="number" value={settings.return_days_limit||30} onChange={f('return_days_limit')}/>
              </div>
              {saveBtn(['require_pin_refund','require_pin_discount','max_discount_pct','session_timeout','return_days_limit'])}

              <div className="pt-4 border-t border-border space-y-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Change Password</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Update the password used to sign in to this account</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input label="Current Password" type="password" value={passwordForm.currentPassword} onChange={pf('currentPassword')} icon={Lock}/>
                  <Input label="New Password" type="password" value={passwordForm.newPassword} onChange={pf('newPassword')} icon={Lock}/>
                  <Input label="Confirm New Password" type="password" value={passwordForm.confirmPassword} onChange={pf('confirmPassword')} icon={Lock} className="col-span-2"/>
                </div>
                <Btn loading={changingPassword} onClick={changePassword} icon={Check}>Change Password</Btn>
              </div>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">Backup Schedule</h3>
              <div className="grid grid-cols-2 gap-4">
                <Select label="Backup Frequency" options={[{value:'daily',label:'Daily (Recommended)'},{value:'weekly',label:'Weekly'},{value:'never',label:'Manual Only'}]} value={settings.backup_interval||'daily'} onChange={f('backup_interval')}/>
                <Input label="Backup Time" type="time" value={settings.backup_time||'00:00'} onChange={f('backup_time')}/>
                <Input label="Backup Destination" placeholder="C:\\Backups\\SmartPOS" value={settings.backup_path||''} onChange={f('backup_path')}/>
                <Select label="Keep Last N Backups" options={[{value:'7',label:'7 backups'},{value:'14',label:'14 backups'},{value:'30',label:'30 backups'},{value:'50',label:'50 backups'}]} value={String(settings.backup_keep||10)} onChange={v=>f('backup_keep')(+v)}/>
              </div>
              {saveBtn(['backup_interval','backup_time','backup_path','backup_keep'])}
            </div>
          )}

          {activeTab === 'whatsapp' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">WhatsApp Integration</h3>
              <Input label="Business WhatsApp Number" placeholder="03XX-XXXXXXX" value={settings.whatsapp_number||''} onChange={f('whatsapp_number')}/>
              <Alert type="info">WhatsApp messages open WhatsApp Web with pre-filled text. Customer must have WhatsApp installed.</Alert>
              {saveBtn(['whatsapp_number'])}
            </div>
          )}

          {activeTab === 'payment' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">Payment Methods</h3>
              {[{key:'payment_cash',label:'Cash',desc:'Accept cash payments'},{key:'payment_easypaisa',label:'Easypaisa',desc:'Mobile wallet payments'},{key:'payment_jazzcash',label:'JazzCash',desc:'Mobile wallet payments'},{key:'payment_bank',label:'Bank Transfer',desc:'IBFT / online banking'},{key:'payment_loan',label:'Credit / Udhari',desc:'Customer loan/credit sales'}].map(({key,label,desc})=>(
                <div key={key} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                  <div><p className="text-sm font-semibold text-foreground">{label}</p><p className="text-xs text-muted-foreground">{desc}</p></div>
                  <Toggle checked={!!settings[key]} onChange={v=>f(key)(v?1:0)}/>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-4 pt-3">
                <Input label="Easypaisa Merchant ID" placeholder="Merchant number" value={settings.easypaisa_merchant||''} onChange={f('easypaisa_merchant')}/>
                <Input label="JazzCash Merchant No." placeholder="03XX-XXXXXXX" value={settings.jazzcash_merchant||''} onChange={f('jazzcash_merchant')}/>
              </div>
              {saveBtn(['payment_cash','payment_easypaisa','payment_jazzcash','payment_bank','payment_loan','easypaisa_merchant','jazzcash_merchant'])}
            </div>
          )}

          {activeTab === 'invoice' && (
            <div className="space-y-5">
              <h3 className="font-semibold text-foreground border-b border-border pb-3">Invoice Settings</h3>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Invoice Prefix" value={settings.invoice_prefix||'INV'} onChange={f('invoice_prefix')}/>
                <Input label="PO Prefix" value={settings.po_prefix||'PO'} onChange={f('po_prefix')}/>
                <Input label="Return Prefix" value={settings.return_prefix||'RET'} onChange={f('return_prefix')}/>
              </div>
              {[{key:'invoice_show_logo',label:'Show Logo on Receipt'},{key:'invoice_show_tax',label:'Show GST Breakdown'},{key:'invoice_show_barcode',label:'Show Barcode on Receipt'}].map(({key,label})=>(
                <div key={key} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <Toggle checked={!!settings[key]} onChange={v=>f(key)(v?1:0)}/>
                </div>
              ))}
              {saveBtn(['invoice_prefix','po_prefix','return_prefix','invoice_show_logo','invoice_show_tax','invoice_show_barcode'])}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
