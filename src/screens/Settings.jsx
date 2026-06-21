// src/screens/Settings.jsx
import { useEffect, useState } from 'react';
import { Btn, Card, CardHeader, CardTitle, CardContent } from '../components/shared/UI';
import { Save, ArrowLeft } from 'lucide-react';
import HotkeyInput from '../components/shared/HotkeyInput';

const ACTIONS = [
  { id: 'openDashboard', label: 'Open Dashboard' },
  { id: 'openStockReport', label: 'Open Stock Report' },
  { id: 'openLoansReport', label: 'Open Loans Report' },
  { id: 'openSettings', label: 'Open Settings' },
];

export default function Settings({ onBack }) {
  const [hotkeys, setHotkeys] = useState({});
  const [loading, setLoading] = useState(true);

  // Load existing hotkeys from electron
  useEffect(() => {
    window.electronAPI.getHotkeys().then((map) => {
      setHotkeys(map || {});
      setLoading(false);
    });
  }, []);

  const handleChange = (actionId, keyCombo) => {
    setHotkeys((prev) => ({ ...prev, [actionId]: keyCombo }));
  };

  const handleSave = async () => {
    await window.electronAPI.setHotkeys(hotkeys);
    // toast.success('Hotkeys saved'); // add toast if needed
  };

  if (loading) return <div className="flex justify-center py-16"><span>Loading...</span></div>;

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Btn variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack} />
            <CardTitle>Hotkey Settings</CardTitle>
          </div>
          <Btn variant="primary" size="sm" icon={Save} onClick={handleSave}>Save</Btn>
        </CardHeader>
        <CardContent className="space-y-4">
          {ACTIONS.map((a) => (
            <div key={a.id} className="flex items-center gap-4">
              <span className="w-48 font-medium">{a.label}</span>
              <HotkeyInput
                value={hotkeys[a.id] || ''}
                onChange={(val) => handleChange(a.id, val)}
              />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
