import React, { useState } from 'react';
import { Spinner } from '../components/shared/UI';

export default function ActivationScreen({ trialDaysLeft = 0, hasTrialStarted = false, onSuccess, onStartTrial }) {
  const [mode, setMode] = useState('choose');
  const [key, setKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const isExpired = hasTrialStarted && trialDaysLeft === 0;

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

  const handleStartTrial = async () => {
    setLoading(true);
    try {
      const status = await window.electronAPI.startTrial();
      onStartTrial(status);
    } catch (e) {
      setError(e.message || 'Failed to start trial.');
    } finally {
      setLoading(false);
    }
  };

  if (mode === 'activate' || isExpired) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900 p-4">
        <div className="bg-white dark:bg-gray-800 shadow rounded p-6 w-full max-w-md">
          <h2 className="text-2xl font-bold mb-2 text-gray-800 dark:text-gray-200">Activate SmartPOS</h2>

          {isExpired ? (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded">
              <p className="text-red-600 dark:text-red-400 font-semibold">Trial Expired</p>
              <p className="text-red-500 dark:text-red-300 text-sm mt-1">
                Your 7-day trial has ended. Enter a valid licence key to continue using SmartPOS.
              </p>
            </div>
          ) : (
            <p className="mb-4 text-gray-600 dark:text-gray-300">Enter your licence key to activate permanently.</p>
          )}

          <input
            type="text"
            value={key}
            onChange={e => setKey(e.target.value)}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            onKeyDown={e => e.key === 'Enter' && handleActivate()}
            className="w-full p-2 border rounded mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-100 font-mono text-center tracking-widest"
          />
          {error && <div className="text-red-500 mb-2 text-sm">{error}</div>}
          <button
            onClick={handleActivate}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded disabled:opacity-50 flex items-center justify-center"
          >
            {loading ? <Spinner size="sm" /> : 'Activate'}
          </button>
          {!isExpired && (
            <button
              onClick={() => { setMode('choose'); setError(null); setKey(''); }}
              className="w-full mt-3 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              Back
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900 p-4">
      <div className="bg-white dark:bg-gray-800 shadow rounded p-6 w-full max-w-md text-center">
        <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center">
          <span className="text-white text-2xl font-bold">S</span>
        </div>
        <h2 className="text-2xl font-bold mb-2 text-gray-800 dark:text-gray-200">SmartPOS Enterprise</h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">Point-of-Sale & Business Management</p>

        <button
          onClick={() => setMode('activate')}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg mb-3 flex items-center justify-center gap-2"
        >
          Enter Activation Key
        </button>

        <button
          onClick={handleStartTrial}
          disabled={loading}
          className="w-full bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold py-3 rounded-lg disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? <Spinner size="sm" /> : 'Start 7-Day Free Trial'}
        </button>

        <p className="text-xs text-gray-400 dark:text-gray-500 mt-4">
          Full access for 7 days. After trial, activation key is required.
        </p>
      </div>
    </div>
  );
}
