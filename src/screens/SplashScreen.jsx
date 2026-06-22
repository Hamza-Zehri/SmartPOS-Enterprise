import { useState, useEffect, useRef } from 'react';
import { Store } from 'lucide-react';

export default function SplashScreen({ onDone }) {
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState('Starting SmartPOS...');
  const doneRef = useRef(false);

  useEffect(() => {
    const steps = ['Initializing database...', 'Loading modules...', 'Applying Pakistan locale...', 'Almost ready...'];
    let p = 0;
    const t = setInterval(() => {
      p += Math.random() * 3 + 1;
      if (p >= 100) {
        p = 100;
        clearInterval(t);
        if (!doneRef.current) {
          doneRef.current = true;
          setTimeout(onDone, 400);
        }
      }
      setProgress(p);
      setStep(steps[Math.min(3, Math.floor(p / 25))]);
    }, 40);
    return () => clearInterval(t);
  }, [onDone]);

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 flex flex-col items-center justify-center select-none">
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(12)].map((_, i) => (
          <div key={i} className="absolute rounded-full bg-blue-500/5 animate-pulse"
            style={{ width: `${Math.random() * 300 + 80}px`, height: `${Math.random() * 300 + 80}px`, top: `${Math.random() * 100}%`, left: `${Math.random() * 100}%`, animationDelay: `${Math.random() * 4}s`, animationDuration: `${Math.random() * 4 + 3}s` }} />
        ))}
      </div>
      <div className="relative flex flex-col items-center gap-8 z-10">
        <div className="relative">
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-2xl shadow-blue-500/30">
            <Store className="w-12 h-12 text-white" />
          </div>
          <div className="absolute -inset-3 rounded-[36px] border border-blue-400/20 animate-ping" />
        </div>
        <div className="text-center">
          <h1 className="text-4xl font-bold text-white tracking-tight">SmartPOS</h1>
          <p className="text-blue-300 font-semibold text-sm tracking-widest uppercase mt-1">Enterprise Edition</p>
        </div>
        <div className="w-72 flex flex-col gap-2">
          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-400 to-indigo-400 rounded-full transition-all duration-75" style={{ width: `${progress}%` }} />
          </div>
          <div className="flex justify-between">
            <p className="text-blue-300/70 text-xs">{step}</p>
            <p className="text-blue-300/70 text-xs font-mono">{Math.round(progress)}%</p>
          </div>
        </div>
        <p className="text-white/20 text-xs mt-4">v1.0.0 © 2026 SmartPOS Enterprise</p>
        <p className="text-blue-400/40 text-[10px] mt-1 font-medium">Developed by Engr. Hamza Asad (03357981318)</p>
      </div>
    </div>
  );
}
