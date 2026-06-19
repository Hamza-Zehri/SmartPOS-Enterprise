import { useState, useEffect } from 'react';
import { Tag, Plus, Edit2, Trash2 } from 'lucide-react';
import api from '../utils/api';
import { Badge, Btn, Modal, Input, PageHeader, Spinner, EmptyState } from '../components/shared/UI';
import toast from 'react-hot-toast';

const COLORS = ['#2563EB','#4F46E5','#06B6D4','#10B981','#F59E0B','#EF4444','#8B5CF6','#EC4899','#84CC16','#F97316','#0EA5E9','#64748B'];
const ICONS = ['📱','💻','🎧','📷','🖥️','⌨️','🖱️','📟','🎮','🔌','🔋','📡','💊','👗','🔧','🛒','🥛','🍎','📚','⚽','🏠','🚗','💄','👟'];

export default function Categories() {
  const [cats, setCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#2563EB');
  const [icon, setIcon] = useState('📱');
  const [saving, setSaving] = useState(false);

  const load = async () => { setLoading(true); try { const r = await api.get('/categories'); setCats(r.data.data || []); } catch {} setLoading(false); };
  useEffect(() => { load(); }, []);

  const openAdd = () => { setName(''); setColor('#2563EB'); setIcon('📱'); setEditing(null); setShowAdd(true); };
  const openEdit = (c) => { setName(c.name); setColor(c.color||'#2563EB'); setIcon(c.icon||'📱'); setEditing(c); setShowAdd(true); };

  const save = async () => {
    if (!name) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      if (editing) await api.put(`/categories/${editing.id}`, { name, color, icon });
      else await api.post('/categories', { name, color, icon });
      toast.success(editing ? 'Updated' : 'Category added');
      setShowAdd(false); load();
    } catch(e) { toast.error(e.response?.data?.error || 'Failed'); }
    setSaving(false);
  };

  const del = async (id) => {
    try { await api.delete(`/categories/${id}`); toast.success('Deleted'); load(); }
    catch(e) { toast.error(e.response?.data?.error || 'Cannot delete — products still linked'); }
  };

  return (
    <div className="p-6 space-y-5">
      <PageHeader title="Categories" subtitle={`${cats.length} categories`} actions={<Btn size="sm" icon={Plus} onClick={openAdd}>Add Category</Btn>}/>
      {loading ? <div className="flex justify-center py-16"><Spinner size="lg"/></div> : cats.length === 0 ? (
        <EmptyState icon={Tag} title="No categories" action={<Btn size="sm" icon={Plus} onClick={openAdd}>Add Category</Btn>}/>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {cats.map(c => (
            <div key={c.id} className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden hover:shadow-md transition-all group">
              <div className="h-28 flex items-center justify-center relative" style={{background:`${c.color}20`}}>
                <span className="text-5xl">{c.icon || '📦'}</span>
                <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(c)} className="w-7 h-7 rounded-lg bg-white/90 flex items-center justify-center text-amber-600 hover:bg-white shadow-sm"><Edit2 className="w-3.5 h-3.5"/></button>
                  <button onClick={() => del(c.id)} className="w-7 h-7 rounded-lg bg-white/90 flex items-center justify-center text-red-600 hover:bg-white shadow-sm"><Trash2 className="w-3.5 h-3.5"/></button>
                </div>
              </div>
              <div className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-foreground text-sm">{c.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{c.product_count || 0} products</p>
                </div>
                <div className="w-4 h-4 rounded-full flex-shrink-0" style={{background:c.color}}/>
              </div>
            </div>
          ))}
          <button onClick={openAdd} className="bg-card rounded-2xl border-2 border-dashed border-border h-48 flex flex-col items-center justify-center gap-3 text-muted-foreground hover:border-primary/50 hover:text-primary transition-all">
            <Plus className="w-8 h-8"/><span className="text-sm font-medium">Add Category</span>
          </button>
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={editing ? 'Edit Category' : 'Add Category'} size="md"
        footer={<div className="flex justify-end gap-3"><Btn variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Btn><Btn loading={saving} onClick={save}>{editing ? 'Update' : 'Save'}</Btn></div>}>
        <div className="space-y-4">
          <Input label="Category Name *" placeholder="e.g. Smart Watches" value={name} onChange={setName} required/>
          <div><label className="text-xs font-medium text-muted-foreground block mb-2">Color</label>
            <div className="flex gap-2 flex-wrap">{COLORS.map(c=><button key={c} onClick={()=>setColor(c)} className={`w-8 h-8 rounded-full transition-transform hover:scale-110 ${color===c?'ring-2 ring-offset-2 ring-primary scale-110':''}`} style={{background:c}}/>)}</div>
          </div>
          <div><label className="text-xs font-medium text-muted-foreground block mb-2">Icon</label>
            <div className="flex gap-1.5 flex-wrap">{ICONS.map(i=><button key={i} onClick={()=>setIcon(i)} className={`w-10 h-10 rounded-xl border text-xl flex items-center justify-center transition-all hover:border-primary hover:scale-110 ${icon===i?'border-primary bg-primary/5 scale-110':'border-border'}`}>{i}</button>)}</div>
          </div>
          <div className="bg-muted/50 rounded-xl p-4 flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl" style={{background:`${color}20`}}>{icon}</div>
            <div><p className="text-sm font-bold text-foreground">{name || 'Category Name'}</p><p className="text-xs text-muted-foreground">Preview</p></div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
