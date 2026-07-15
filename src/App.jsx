import { useState, useEffect, Suspense, lazy, useCallback } from 'react';
import useAuthStore from './store/authStore';
import useSettingsStore from './store/settingsStore';
import { Spinner } from './components/shared/UI';

const SplashScreen = lazy(() => import('./screens/SplashScreen'));
const ActivationScreen = lazy(() => import('./screens/ActivationScreen'));
const SetupWizard = lazy(() => import('./screens/SetupWizard'));
const LoginScreen = lazy(() => import('./screens/LoginScreen'));
const MainLayout = lazy(() => import('./screens/MainLayout'));

export default function App() {
  const [screen, setScreen] = useState('splash');
  const { isAuthenticated } = useAuthStore();
  const { init, setDark, dark } = useSettingsStore();
  const [licenseStatus, setLicenseStatus] = useState(null);

  const isSetupComplete = async () => {
    if (localStorage.getItem('smartpos_setup_done') === 'true') return true;

    try {
      if (await window.electronAPI?.isSetupComplete?.()) {
        localStorage.setItem('smartpos_setup_done', 'true');
        return true;
      }
    } catch {}

    return false;
  };

  const handleSplashDone = useCallback(async () => {
    const setupDone = await isSetupComplete();
    setScreen(setupDone ? 'login' : 'setup');
  }, []);

  useEffect(() => {
    init();
    window.electronAPI.getTrialStatus().then(setLicenseStatus);
  }, []);

  if (!licenseStatus) {
    return (
      <div className={dark ? 'dark' : ''}>
        <div className="fixed inset-0 bg-slate-900 flex items-center justify-center"><Spinner size="lg" /></div>
      </div>
    );
  }

  const { isLicensed, isTrialActive, trialDaysLeft, hasTrialStarted } = licenseStatus;

  const handleActivate = () => {
    setLicenseStatus({ isLicensed: true, isTrialActive: false, trialDaysLeft: 0, hasTrialStarted: false });
  };

  const handleStartTrial = (status) => {
    setLicenseStatus(status);
  };

  // Not licensed + no trial started → show choice screen (activate or start trial)
  if (!isLicensed && !hasTrialStarted) {
    return <ActivationScreen trialDaysLeft={0} hasTrialStarted={false} onSuccess={handleActivate} onStartTrial={handleStartTrial} />;
  }

  // Not licensed + trial started but expired → must enter key
  if (!isLicensed && hasTrialStarted && !isTrialActive) {
    return <ActivationScreen trialDaysLeft={0} hasTrialStarted={true} onSuccess={handleActivate} onStartTrial={handleStartTrial} />;
  }

  return (
    <div className={dark ? 'dark' : ''}>
      {!isLicensed && isTrialActive && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-white text-center text-sm font-medium py-1">
          Trial: {trialDaysLeft} day{trialDaysLeft !== 1 ? 's' : ''} remaining — Enter licence key for permanent access
        </div>
      )}
      <div className={(!isLicensed && isTrialActive) ? 'pt-7' : ''}>
        <Suspense fallback={<div className="fixed inset-0 bg-slate-900 flex items-center justify-center"><Spinner size="lg" /></div>}>
          {screen === 'splash' && <SplashScreen onDone={handleSplashDone} />}
          {screen === 'setup' && <SetupWizard onDone={async () => {
            localStorage.setItem('smartpos_setup_done', 'true');
            await window.electronAPI?.markSetupComplete?.();
            setScreen('login');
          }} />}
          {screen === 'login' && <LoginScreen onLogin={() => setScreen('app')} />}
          {screen === 'app' && isAuthenticated && <MainLayout onLogout={() => setScreen('login')} />}
          {screen === 'app' && !isAuthenticated && <LoginScreen onLogin={() => setScreen('app')} />}
        </Suspense>
      </div>
    </div>
  );
}
