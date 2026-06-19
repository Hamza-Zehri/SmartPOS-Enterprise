import { useState } from 'react';
import { Store, Check, Smartphone, Zap, ShoppingBasket, Star, Hammer, Shirt, Package2, AlertTriangle, User, Lock, Phone, Hash, Printer, Camera, CheckCircle2 } from 'lucide-react';
import api from '../utils/api';
import { Input, Select, Btn, Alert, cn } from '../components/shared/UI';
import toast from 'react-hot-toast';

const STEPS = ['Welcome','Business Info','Business Type','Admin Account','Printer','Finish'];
const BIZ_TYPES = [
  { id:'mobile', label:'Mobile Shop', icon:Smartphone, color:'bg-blue-500' },
  { id:'electronics', label:'Electronics', icon:Zap, color:'bg-indigo-500' },
  { id:'grocery', label:'Grocery', icon:ShoppingBasket, color:'bg-emerald-500' },
  { id:'cosmetics', label:'Cosmetics', icon:Star, color:'bg-pink-500' },
  { id:'hardware', label:'Hardware', icon:Hammer, color:'bg-amber-500' },
  { id:'garment', label:'Garment', icon:Shirt, color:'bg-purple-500' },
  { id:'general', label:'General Retail', icon:Store, color:'bg-cyan-500' },
  { id:'pharmacy', label:'Pharmacy', icon:Package2, color:'bg-red-500' },
];
const CITIES = ['Karachi','Lahore','Islamabad','Faisalabad','Rawalpindi','Multan','Peshawar','Quetta','Sialkot','Gujranwala','Hyderabad','Abbottabad','Khuzdar'].map(c=>({value:c.toLowerCase(),label:c}));

export default function SetupWizard({ onDone }) {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    biz_name:'', phone:'', email:'', address:'', city:'khuzdar', ntn:'', strn:'',
    biz_type:'mobile',
    admin_name:'', username:'admin', password:'', confirm_password:'',
    printer_width:'80mm', printer_type:'thermal',
  });

  const f = (key) => (val) => setForm(p=>({...p,[key]:val}));

  const saveAndFinish = async () => {
    setLoading(true);
    try {
      await api.put('/settings', {
        name: form.biz_name || 'My Store', phone: form.phone, email: form.email,
        address: form.address, city: form.city, ntn: form.ntn, strn: form.strn,
        business_type: form.biz_type, thermal_width: form.printer_width,
      });
      if (form.admin_name && form.password) {
        // Update admin user via settings endpoint
        await api.put('/users/1', {
          name: form.admin_name, password: form.password
        });
      }
      toast.success('Setup complete!');
      onDone();
    } catch(e) {
      toast.error(e.response?.data?.error || e.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
            <Store className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-foreground text-xl">SmartPOS Enterprise Setup</span>
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-between mb-8 px-2">
          {STEPS.map((s,i) => (
            <div key={i} className="flex items-center flex-1">
              <div className="flex flex-col items-center gap-1">
                <div className={cn('w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all',
                  i<step?'bg-emerald-500 text-white':i===step?'bg-primary text-primary-foreground ring-4 ring-primary/20':'bg-muted text-muted-foreground')}>
                  {i<step?<Check className="w-4 h-4"/>:i+1}
                </div>
                <span className={cn('text-[10px] font-medium hidden sm:block',i===step?'text-primary':'text-muted-foreground')}>{s}</span>
              </div>
              {i<STEPS.length-1&&<div className={cn('flex-1 h-0.5 mx-2',i<step?'bg-emerald-500':'bg-border')}/>}
            </div>
          ))}
        </div>

        <div className="bg-card rounded-2xl shadow-xl border border-border p-8">
          {step===0 && (
            <div className="text-center flex flex-col items-center gap-6">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg"><Store className="w-10 h-10 text-white"/></div>
              <div><h2 className="text-2xl font-bold text-foreground">Welcome to SmartPOS Enterprise</h2>
                <p className="text-muted-foreground mt-2 text-sm max-w-sm mx-auto">Pakistan's complete retail management solution. Setup takes 2 minutes.</p></div>
              <div className="grid grid-cols-3 gap-4 w-full">
                {[{icon:Zap,label:'Fast Billing'},{icon:Phone,label:'Pakistan Ready'},{icon:Lock,label:'Secure & Encrypted'}].map(({icon:Icon,label})=>(
                  <div key={label} className="bg-muted/50 rounded-xl p-4 flex flex-col items-center gap-2">
                    <Icon className="w-6 h-6 text-primary"/><span className="text-xs font-medium">{label}</span>
                  </div>
                ))}
              </div>
              <Alert type="info" className="w-full">Currency: <strong>Rs.</strong> · Country: <strong>Pakistan</strong> · GST: <strong>17%</strong> · Payments: Cash, Easypaisa, JazzCash, Bank, Credit</Alert>
            </div>
          )}

          {step===1 && (
            <div className="flex flex-col gap-5">
              <div><h2 className="text-lg font-bold text-foreground">Business Information</h2>
                <p className="text-sm text-muted-foreground mt-1">Appears on all invoices and receipts.</p></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2"><Input label="Business Name" placeholder="e.g. Galaxy Mobile Store" value={form.biz_name} onChange={f('biz_name')} /></div>
                <Input label="Phone" placeholder="03XX-XXXXXXX" value={form.phone} onChange={f('phone')} />
                <Input label="Email" placeholder="info@business.pk" value={form.email} onChange={f('email')} />
                <Input label="NTN Number" placeholder="1234567-8" value={form.ntn} onChange={f('ntn')} />
                <Input label="STRN (Optional)" placeholder="Sales Tax Reg No." value={form.strn} onChange={f('strn')} />
                <div className="col-span-2"><Input label="Address" placeholder="Shop No., Street, Area" value={form.address} onChange={f('address')} /></div>
                <Input label="City" placeholder="Enter city name (e.g. Khuzdar)" value={form.city} onChange={f('city')} />
              </div>
            </div>
          )}

          {step===2 && (
            <div className="flex flex-col gap-5">
              <div><h2 className="text-lg font-bold text-foreground">Business Type</h2>
                <p className="text-sm text-muted-foreground mt-1">Tailors features and defaults to your business.</p></div>
              <div className="grid grid-cols-4 gap-3">
                {BIZ_TYPES.map(bt=>(
                  <button key={bt.id} onClick={()=>f('biz_type')(bt.id)}
                    className={cn('p-4 rounded-xl border-2 flex flex-col items-center gap-2.5 transition-all hover:scale-105',form.biz_type===bt.id?'border-primary bg-primary/5':'border-border hover:border-primary/30')}>
                    <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center',bt.color)}><bt.icon className="w-5 h-5 text-white"/></div>
                    <span className="text-xs font-medium text-center">{bt.label}</span>
                    {form.biz_type===bt.id&&<Check className="w-3.5 h-3.5 text-primary"/>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step===3 && (
            <div className="flex flex-col gap-5">
              <div><h2 className="text-lg font-bold text-foreground">Admin Account</h2>
                <p className="text-sm text-muted-foreground mt-1">Secure your system with administrator credentials.</p></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2"><Input label="Full Name" placeholder="e.g. Ahmad Ali" value={form.admin_name} onChange={f('admin_name')} icon={User} /></div>
                <Input label="Username" placeholder="admin" value={form.username} onChange={f('username')} icon={User} />
                <Input label="Phone" placeholder="03XX-XXXXXXX" value={form.admin_phone} onChange={f('admin_phone')} icon={Phone} />
                <Input label="Password" type="password" placeholder="Min 6 characters" value={form.password} onChange={f('password')} icon={Lock} />
                <Input label="Confirm Password" type="password" placeholder="Repeat password" value={form.confirm_password} onChange={f('confirm_password')} icon={Lock} />
                <div className="col-span-2">
                  <Alert type="warning">Store credentials safely. Admin has full system access.</Alert>
                </div>
              </div>
            </div>
          )}

          {step===4 && (
            <div className="flex flex-col gap-5">
              <div><h2 className="text-lg font-bold text-foreground">Printer Configuration</h2>
                <p className="text-sm text-muted-foreground mt-1">Configure your receipt printer (can be changed later).</p></div>
              <div className="grid grid-cols-2 gap-4">
                <Select label="Printer Type" options={[{value:'thermal',label:'Thermal Printer (ESC/POS)'},{value:'pdf',label:'PDF Only (No Printer)'}]} value={form.printer_type} onChange={f('printer_type')} />
                <Select label="Paper Width" options={[{value:'80mm',label:'80mm (3 inch)'},{value:'58mm',label:'58mm (2 inch)'}]} value={form.printer_width} onChange={f('printer_width')} />
                <Select label="Connection" options={[{value:'usb',label:'USB'},{value:'bluetooth',label:'Bluetooth'},{value:'network',label:'Network/WiFi'}]} />
                <Input label="IP Address (Network)" placeholder="192.168.1.200" />
              </div>
              <Alert type="info">Compatible: EPPOS, TVS RP80, Gainscha GP-58, Xprinter XP-80, Bixolon, Star Micronics</Alert>
            </div>
          )}

          {step===5 && (
            <div className="text-center flex flex-col items-center gap-6">
              <div className="w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-500"/>
              </div>
              <div><h2 className="text-2xl font-bold text-foreground">Setup Complete!</h2>
                <p className="text-muted-foreground mt-2 text-sm max-w-sm mx-auto">SmartPOS Enterprise is ready for your Pakistan business.</p></div>
              <div className="grid grid-cols-2 gap-3 w-full text-left">
                {['Business profile configured','Admin account secured','Pakistan locale active (Rs.)','GST 17% default set','Easypaisa & JazzCash ready','Encrypted backup enabled'].map(item=>(
                  <div key={item} className="flex items-center gap-2.5 bg-emerald-50 dark:bg-emerald-900/10 rounded-xl p-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0"/>
                    <span className="text-xs font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mt-8 pt-6 border-t border-border">
            <Btn variant="ghost" onClick={()=>setStep(s=>Math.max(0,s-1))} disabled={step===0}>← Back</Btn>
            <Btn loading={loading} onClick={()=>{
              if(step<STEPS.length-1) setStep(s=>s+1);
              else saveAndFinish();
            }}>
              {step<STEPS.length-1?'Continue →':'Launch SmartPOS'}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
