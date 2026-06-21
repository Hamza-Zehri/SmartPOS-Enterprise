import React, { useState } from 'react';
import { Spinner } from '../components/shared/UI';

export default function ActivationScreen({ onSuccess }) {
  const [key, setKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleActivate = async () => {
    if (!key.trim()) return setError('Please enter a licence key.');
    setLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI.activateLicense(key.trim());
      if (result.success) {
        onSuccess();
      } else {
        setError(result.error || 'Activation failed.');
      }
    } catch (e) {
      setError(e.message || 'Unexpected error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900 p-4">
      <div className="bg-white dark:bg-gray-800 shadow rounded p-6 w-full max-w-md">
        <h2 className="text-2xl font-bold mb-4 text-gray-800 dark:text-gray-200">Activate SmartPOS</h2>
        <p className="mb-4 text-gray-600 dark:text-gray-300">Enter your licence key to activate the application.</p>
        <input
          type="text"
          value={key}
          onChange={e => setKey(e.target.value)}
          placeholder="Licence key"
          className="w-full p-2 border rounded mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100"
        />
        {error && <div className="text-red-500 mb-2">{error}</div>}
        <button
          onClick={handleActivate}
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded disabled:opacity-50 flex items-center justify-center"
        >
          {loading ? <Spinner size="sm" /> : 'Activate'}
        </button>
      </div>
    </div>
  );
}
