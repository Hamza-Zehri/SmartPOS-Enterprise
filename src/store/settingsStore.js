import { create } from 'zustand';
import api from '../utils/api';

const useSettingsStore = create((set, get) => ({
  settings: null,
  dark: localStorage.getItem('smartpos_dark') === 'true',

  loadSettings: async () => {
    try {
      const res = await api.get('/settings');
      set({ settings: res.data.data });
    } catch {}
  },

  setDark: (dark) => {
    localStorage.setItem('smartpos_dark', dark);
    if (dark) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    set({ dark });
  },

  init: () => {
    const dark = localStorage.getItem('smartpos_dark') === 'true';
    if (dark) document.documentElement.classList.add('dark');
  }
}));

export default useSettingsStore;
