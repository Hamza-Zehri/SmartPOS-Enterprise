export const PKR = (v) => `Rs. ${Number(v || 0).toLocaleString('en-PK')}`;
export const PKR_SHORT = (v) => {
  v = Number(v || 0);
  if (v >= 10000000) return `Rs. ${(v/10000000).toFixed(2)}Cr`;
  if (v >= 100000) return `Rs. ${(v/100000).toFixed(2)}L`;
  if (v >= 1000) return `Rs. ${(v/1000).toFixed(0)}k`;
  return `Rs. ${v.toLocaleString()}`;
};
export const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-PK', { day:'numeric', month:'short', year:'numeric' }) : '—';
export const fmtDateTime = (d) => d ? new Date(d).toLocaleString('en-PK', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '—';
export const fmtPhone = (p) => p || '—';
export const pct = (v, t) => t ? `${((v/t)*100).toFixed(1)}%` : '0%';
export const margin = (sale, cost) => sale > 0 ? Math.round(((sale-cost)/sale)*100) : 0;
export const slugify = (s) => s.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
