'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TelemetryProvider, useTelemetry } from './context';
import { Terminal, Shield, Play, Activity, CheckCircle, AlertTriangle, Radio } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

function IntroSplash({ onComplete }: { onComplete: () => void }) {
  const [percent, setPercent] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    // Exact 3-second duration (3000ms)
    // Ticking every 30ms, incrementing by 1 each step.
    const duration = 3000;
    const intervalTime = 30;
    const totalSteps = duration / intervalTime; // 100 steps
    let currentStep = 0;

    const interval = setInterval(() => {
      currentStep++;
      const currentPercent = Math.min(Math.floor((currentStep / totalSteps) * 100), 100);
      setPercent(currentPercent);

      if (currentStep >= totalSteps) {
        clearInterval(interval);
        setTimeout(onComplete, 200); // Trigger transition callback when complete
      }
    }, intervalTime);

    return () => clearInterval(interval);
  }, [onComplete]);

  useEffect(() => {
    // Print 5 logs sequentially during the 3 seconds (every 600ms)
    const logLines = [
      "SYSTEM INITIATED // BOOT SECTOR 0x8A",
      "MOUNTING POSTGRES LOG LEDGERS... OK",
      "ESTABLISHING NATS BROKER HOOKS... OK",
      "CONNECTING TO GEMINI POSTMORTEM ENGINE... OK",
      "LOADING SPACE DECK TELEMETRY HUD... NOMINAL"
    ];
    
    const timeouts = logLines.map((line, idx) => {
      return setTimeout(() => {
        setLogs(prev => [...prev, line]);
      }, idx * 600); // Spaced at 0ms, 600ms, 1200ms, 1800ms, 2400ms
    });

    return () => {
      timeouts.forEach(t => clearTimeout(t));
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.6, ease: "easeInOut" }}
      className="fixed inset-0 z-50 bg-[#050816] space-grid text-white"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100vw',
        height: '100vh',
      }}
    >
      {/* Scanner Line */}
      <div className="scanline animate-pulse" />
      
      <div className="flex flex-col items-center max-w-sm w-full px-6 relative z-10">
        {/* Glow Logo */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, type: "spring" }}
          className="flex flex-col items-center"
        >
          <span className="font-telemetry font-black text-6xl tracking-[0.25em] text-transparent bg-clip-text bg-gradient-to-r from-[#00BFFF] via-[#39FF14] to-[#00BFFF] glow-blue animate-pulse select-none pl-4">
            RELIC
          </span>
          <span className="text-[10px] uppercase font-telemetry tracking-[0.4em] text-[rgba(0,191,255,0.7)] mt-2">
            Incident Replay System
          </span>
        </motion.div>

        {/* Progress Bar Container */}
        <div className="w-full bg-[rgba(13,20,48,0.6)] border border-[rgba(0,191,255,0.15)] h-1 rounded-full overflow-hidden mt-10 mb-4">
          <motion.div
            className="h-full bg-gradient-to-r from-[#00BFFF] to-[#39FF14]"
            style={{ width: `${Math.min(percent, 100)}%` }}
            transition={{ ease: "easeInOut" }}
          />
        </div>

        {/* Progress details */}
        <div className="w-full flex justify-between font-telemetry text-[9px] text-gray-500 mb-6 uppercase">
          <span>Boot sequence</span>
          <span className="font-code text-[#00BFFF]">{Math.min(percent, 100)}%</span>
        </div>

        {/* Terminal Boot logs */}
        <div className="w-full bg-[rgba(5,8,22,0.95)] border border-[rgba(0,191,255,0.1)] rounded p-3.5 font-code text-[9px] text-[#39FF14]/85 flex flex-col gap-1.5 h-28 overflow-hidden select-none">
          {logs.map((log, index) => (
            <div key={index} className="flex items-center gap-1.5">
              <span className="text-gray-600">&gt;&gt;</span>
              <span>{log}</span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function Header() {
  const pathname = usePathname();
  const { systemMode, setSystemMode, systemHealth, incidents } = useTelemetry();
  const [time, setTime] = useState({ local: '', utc: '' });

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime({
        local: now.toLocaleTimeString(),
        utc: now.toISOString().slice(11, 19) + ' UTC'
      });
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const activeIncidentsCount = incidents.filter(i => i.status === 'active').length;

  const getStatusColor = (status: 'online' | 'degraded' | 'offline') => {
    if (status === 'online') return 'bg-[#39FF14] text-[#39FF14] shadow-[0_0_10px_#39FF14]';
    if (status === 'degraded') return 'bg-[#FF8C00] text-[#FF8C00] shadow-[0_0_10px_#FF8C00]';
    return 'bg-[#FF3B30] text-[#FF3B30] shadow-[0_0_10px_#FF3B30]';
  };

  return (
    <header className="border-b border-[rgba(0,191,255,0.15)] bg-[#050816] px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-4 select-none relative z-10">
      <div className="flex items-center gap-4">
        {/* Futuristic Mission Control Logo */}
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#00BFFF] animate-pulse" />
            <span className="font-telemetry font-black text-xl tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#00BFFF] to-[#39FF14]">
              RELIC
            </span>
          </div>
          <span className="text-[10px] uppercase font-telemetry tracking-[0.3em] text-[rgba(0,191,255,0.6)]">
            Incident Replay System
          </span>
        </div>

        {/* Global System Summary */}
        <div className="hidden lg:flex items-center gap-3 px-4 py-1 border-l border-[rgba(0,191,255,0.15)]">
          {activeIncidentsCount > 0 ? (
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-[#FF3B30] bg-[rgba(255,59,48,0.1)] text-[#FF3B30] font-telemetry text-xs uppercase animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5" />
              {activeIncidentsCount} Active Incident{activeIncidentsCount > 1 ? 's' : ''}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-[#39FF14] bg-[rgba(57,255,20,0.1)] text-[#39FF14] font-telemetry text-xs uppercase">
              <CheckCircle className="w-3.5 h-3.5" />
              System nominal
            </span>
          )}
        </div>
      </div>

      {/* Navigation tabs */}
      <nav className="flex items-center gap-1 bg-[rgba(13,20,48,0.5)] border border-[rgba(0,191,255,0.1)] p-1 rounded-md">
        <Link
          href="/"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-telemetry tracking-wider uppercase transition ${
            pathname === '/'
              ? 'bg-[rgba(0,191,255,0.15)] text-[#00BFFF] border border-[rgba(0,191,255,0.3)] shadow-[0_0_10px_rgba(0,191,255,0.1)]'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Dashboard
        </Link>
        <Link
          href="/incidents"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-telemetry tracking-wider uppercase transition ${
            pathname.startsWith('/incidents')
              ? 'bg-[rgba(0,191,255,0.15)] text-[#00BFFF] border border-[rgba(0,191,255,0.3)] shadow-[0_0_10px_rgba(0,191,255,0.1)]'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          Incidents
        </Link>
      </nav>

      {/* Telemetry Health Stats + Mode Selector */}
      <div className="flex flex-wrap items-center gap-4">
        {/* Service status LEDs */}
        <div className="flex items-center gap-4 bg-[rgba(13,20,48,0.3)] px-4 py-1.5 border border-[rgba(0,191,255,0.1)] rounded-md text-[11px] font-telemetry">
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${getStatusColor(systemHealth.gateway)} animate-pulse`} />
            <span className="text-[rgba(243,244,246,0.7)] uppercase">Gateway</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${getStatusColor(systemHealth.auth)} animate-pulse`} />
            <span className="text-[rgba(243,244,246,0.7)] uppercase">Auth</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${getStatusColor(systemHealth.payment)} animate-pulse`} />
            <span className="text-[rgba(243,244,246,0.7)] uppercase">Payment</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${getStatusColor(systemHealth.db)} animate-pulse`} />
            <span className="text-[rgba(243,244,246,0.7)] uppercase">DB</span>
          </div>
        </div>

        {/* Telemetry clocks */}
        <div className="flex flex-col text-right font-code text-xs text-[rgba(243,244,246,0.6)]">
          <span className="text-[#00BFFF] font-medium">{time.local || '00:00:00'}</span>
          <span className="text-[10px] opacity-75">{time.utc || '00:00:00 UTC'}</span>
        </div>

        {/* Mode Selector */}
        <button
          onClick={() => setSystemMode(systemMode === 'simulation' ? 'live' : 'simulation')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded border font-telemetry text-xs uppercase cursor-pointer transition ${
            systemMode === 'simulation'
              ? 'border-[rgba(0,191,255,0.4)] bg-[rgba(0,191,255,0.1)] text-[#00BFFF] hover:bg-[rgba(0,191,255,0.2)] shadow-[0_0_10px_rgba(0,191,255,0.1)]'
              : 'border-[rgba(57,255,20,0.4)] bg-[rgba(57,255,20,0.1)] text-[#39FF14] hover:bg-[rgba(57,255,20,0.2)] shadow-[0_0_10px_rgba(57,255,20,0.1)]'
          }`}
        >
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          {systemMode === 'simulation' ? 'SIMULATION' : 'LIVE API'}
        </button>
      </div>
    </header>
  );
}

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    // Server-side render rendering a clean matching space backdrop to avoid hydration jumps
    return <div className="min-h-screen bg-[#050816] space-grid" />;
  }

  return (
    <TelemetryProvider>
      <AnimatePresence mode="wait">
        {showSplash ? (
          <IntroSplash onComplete={() => setShowSplash(false)} key="splash" />
        ) : (
          <motion.div
            key="content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="min-h-screen flex flex-col bg-[#050816] space-grid overflow-hidden"
          >
            {/* Scanner Line */}
            <div className="scanline" />

            {/* Console Header */}
            <Header />

            {/* Primary Page Canvas */}
            <main className="flex-1 flex flex-col relative z-10 overflow-y-auto">
              {children}
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </TelemetryProvider>
  );
}
