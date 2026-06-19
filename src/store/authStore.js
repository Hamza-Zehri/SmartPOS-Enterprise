import { create } from 'zustand';

const useAuthStore = create((set, get) => ({
  user: JSON.parse(localStorage.getItem('smartpos_user') || 'null'),
  token: localStorage.getItem('smartpos_token') || null,
  isAuthenticated: !!localStorage.getItem('smartpos_token'),

  login: (user, token) => {
    localStorage.setItem('smartpos_token', token);
    localStorage.setItem('smartpos_user', JSON.stringify(user));
    set({ user, token, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('smartpos_token');
    localStorage.removeItem('smartpos_user');
    set({ user: null, token: null, isAuthenticated: false });
  },

  hasPermission: (perm) => {
    const user = get().user;
    if (!user) return false;
    const perms = user.permissions || [];
    return perms.includes('*') || perms.includes(perm);
  },

  updateUser: (updates) => {
    const user = { ...get().user, ...updates };
    localStorage.setItem('smartpos_user', JSON.stringify(user));
    set({ user });
  }
}));

export default useAuthStore;
