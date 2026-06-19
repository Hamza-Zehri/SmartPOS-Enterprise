import { useState } from 'react';
import { X, ChevronDown, Eye, EyeOff, Search, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function Badge({ children, variant = 'default', size = 'sm' }) {
  const v = {
    default: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    success: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
    warning: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    danger: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    info: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
    secondary: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
    indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
    purple: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  };
  return (
    <span className={cn('inline-flex items-center font-semibold rounded-full', size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs', v[variant] || v.default)}>
      {children}
    </span>
  );
}

export function Btn({ children, variant = 'primary', size = 'md', onClick, className, disabled, type = 'button', icon: Icon, loading }) {
  const variants = {
    primary: 'bg-primary text-primary-foreground hover:opacity-90 shadow-sm',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border',
    ghost: 'bg-transparent text-foreground hover:bg-muted border border-border',
    danger: 'bg-red-600 text-white hover:bg-red-700 shadow-sm',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm',
    warning: 'bg-amber-500 text-white hover:bg-amber-600 shadow-sm',
    link: 'bg-transparent text-primary hover:underline p-0 border-0',
  };
  const sizes = { xs: 'px-2.5 py-1.5 text-xs gap-1', sm: 'px-3 py-1.5 text-xs gap-1.5', md: 'px-4 py-2 text-sm gap-2', lg: 'px-5 py-2.5 text-base gap-2' };
  return (
    <button type={type} onClick={onClick} disabled={disabled || loading}
      className={cn('inline-flex items-center justify-center font-medium rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 disabled:cursor-not-allowed', variants[variant] || variants.primary, sizes[size] || sizes.md, className)}>
      {loading ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : Icon && <Icon className={size === 'xs' || size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />}
      {children}
    </button>
  );
}

export function Input({ label, placeholder, type = 'text', value, onChange, icon: Icon, className, readOnly, required, min, max, step, rows }) {
  const [showPass, setShowPass] = useState(false);
  const isPass = type === 'password';
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <label className="text-xs font-medium text-muted-foreground">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>}
      <div className="relative">
        {Icon && <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />}
        {rows ? (
          <textarea rows={rows} placeholder={placeholder} value={value || ''}
            onChange={e => onChange?.(e.target.value)}
            className={cn('w-full bg-input-background border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all resize-none', Icon && 'pl-10')} />
        ) : (
          <input type={isPass ? (showPass ? 'text' : 'password') : type}
            placeholder={placeholder} value={value !== undefined ? value : ''}
            readOnly={readOnly} required={required} min={min} max={max} step={step}
            onChange={e => onChange?.(e.target.value)}
            className={cn('w-full bg-input-background border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all', Icon && 'pl-10', isPass && 'pr-10', readOnly && 'opacity-60 cursor-not-allowed')} />
        )}
        {isPass && (
          <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function Select({ label, options = [], value, onChange, className, required }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <label className="text-xs font-medium text-muted-foreground">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>}
      <div className="relative">
        <select value={value !== undefined ? value : ''} onChange={e => onChange?.(e.target.value)}
          className="w-full bg-input-background border border-border rounded-xl px-3 py-2.5 text-sm text-foreground appearance-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all pr-9">
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = 'md', footer }) {
  if (!open) return null;
  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl', full: 'max-w-6xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className={cn('relative bg-card rounded-2xl shadow-2xl w-full border border-border max-h-[92vh] flex flex-col', sizes[size])}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border flex-shrink-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-border flex-shrink-0 bg-card">{footer}</div>}
      </div>
    </div>
  );
}

export function StatCard({ title, value, sub, icon: Icon, trend, trendVal, color = 'blue' }) {
  const colors = {
    blue:    { bg: 'bg-blue-500',    ring: 'ring-blue-100 dark:ring-blue-900/30' },
    indigo:  { bg: 'bg-indigo-500',  ring: 'ring-indigo-100 dark:ring-indigo-900/30' },
    emerald: { bg: 'bg-emerald-500', ring: 'ring-emerald-100 dark:ring-emerald-900/30' },
    amber:   { bg: 'bg-amber-500',   ring: 'ring-amber-100 dark:ring-amber-900/30' },
    cyan:    { bg: 'bg-cyan-500',    ring: 'ring-cyan-100 dark:ring-cyan-900/30' },
    red:     { bg: 'bg-red-500',     ring: 'ring-red-100 dark:ring-red-900/30' },
    purple:  { bg: 'bg-purple-500',  ring: 'ring-purple-100 dark:ring-purple-900/30' },
  };
  const c = colors[color] || colors.blue;
  return (
    <div className="bg-card rounded-2xl p-5 shadow-sm border border-border hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
          <p className="text-xl font-bold text-foreground mt-1 leading-tight break-words">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          {trendVal && (
            <div className={cn('flex items-center gap-1 mt-2 text-xs font-medium', trend === 'up' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
              {trend === 'up' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              {trendVal}
            </div>
          )}
        </div>
        <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center ring-8 flex-shrink-0 ml-3', c.bg, c.ring)}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  );
}

export function Table({ headers, children, className }) {
  return (
    <div className={cn('overflow-auto', className)}>
      <table className="w-full">
        <thead>
          <tr className="border-b border-border bg-muted/30">
            {headers.map((h, i) => {
              const label = typeof h === 'string' ? h : h.label;
              const align = typeof h === 'object' ? h.align : 'left';
              const hClass = typeof h === 'object' ? h.className : '';
              return (
                <th key={i} className={cn('p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap', align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left', hClass)}>
                  {label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Tr({ children, onClick, className }) {
  return (
    <tr onClick={onClick} className={cn('border-b border-border last:border-0 hover:bg-muted/30 transition-colors group', onClick && 'cursor-pointer', className)}>
      {children}
    </tr>
  );
}

export function Td({ children, className, align = 'left' }) {
  return (
    <td className={cn('p-4 text-sm text-foreground', align === 'center' && 'text-center', align === 'right' && 'text-right', className)}>
      {children}
    </td>
  );
}

export function Spinner({ size = 'md' }) {
  return (
    <div className={cn('border-2 border-primary/20 border-t-primary rounded-full animate-spin', size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6')} />
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-8 gap-4 text-center">
      {Icon && (
        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
          <Icon className="w-8 h-8 text-muted-foreground opacity-40" />
        </div>
      )}
      <div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {description && <p className="text-xs text-muted-foreground mt-1">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search...' }) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
      <input value={value || ''} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full bg-input-background border border-border rounded-xl px-3 py-2 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all" />
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <button type="button" onClick={() => onChange(!checked)}
        className={cn('w-12 h-6 rounded-full relative transition-all flex-shrink-0', checked ? 'bg-primary' : 'bg-muted border border-border')}>
        <span className={cn('w-5 h-5 rounded-full bg-white shadow-md absolute top-0.5 transition-all', checked ? 'left-6' : 'left-0.5')} />
      </button>
      {label && <span className="text-sm text-foreground">{label}</span>}
    </label>
  );
}

export function Alert({ type = 'info', children, className }) {
  const styles = {
    info: 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800/30 text-blue-700 dark:text-blue-300',
    warning: 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800/30 text-amber-700 dark:text-amber-400',
    danger: 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800/30 text-red-700 dark:text-red-400',
    success: 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/30 text-emerald-700 dark:text-emerald-400',
  };
  return (
    <div className={cn('border rounded-xl p-3 text-xs leading-relaxed', styles[type] || styles.info, className)}>
      {children}
    </div>
  );
}
