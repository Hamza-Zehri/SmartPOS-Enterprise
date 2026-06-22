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
  const [licensed, setLicensed] = useState(undefined);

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
    // Verify licence on startup
    window.electronAPI.isLicensed().then(setLicensed);
  }, []);

  // While licence status is loading (still undefined)
  if (licensed === undefined) {
    return (
      <div className={dark ? 'dark' : ''}>
        <div className="fixed inset-0 bg-slate-900 flex items-center justify-center"><Spinner size="lg" /></div>
      </div>
    );
  }

  // Show activation screen if not licensed
  if (!licensed) {
    return <ActivationScreen onSuccess={() => setLicensed(true)} />;
  }

  return (
    <div className={dark ? 'dark' : ''}>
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
  );
}
