'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTelemetry } from './context';
import { 
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import { 
  Terminal as TermIcon, ShieldAlert, Cpu, Heart, Clock, 
  Send, ChevronRight, Play, AlertOctagon, HelpCircle 
} from 'lucide-react';

export default function MissionControlDashboard() {
  const { 
    incidents, 
    liveLogs, 
    systemHealth, 
    declareIncident 
  } = useTelemetry();

  // Form states for declaring new incidents
  const [incTitle, setIncTitle] = useState('');
  const [incDesc, setIncDesc] = useState('');
  const [incSeverity, setIncSeverity] = useState<'low' | 'medium' | 'high' | 'critical'>('high');

  // Logs filter states
  const [logFilter, setLogFilter] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL'>('ALL');
  const [isLogPaused, setIsLogPaused] = useState(false);
  const [logSearch, setLogSearch] = useState('');
  const [frozenLogs, setFrozenLogs] = useState<typeof liveLogs>([]);

  // MTTR Trend mock analytics data
  const mttrData = [
    { name: '06-15', mttr: 34 },
    { name: '06-16', mttr: 31 },
    { name: '06-17', mttr: 28 },
    { name: '06-18', mttr: 42 },
    { name: '06-19', mttr: 23 },
    { name: '06-20', mttr: 25 },
    { name: '06-21', mttr: 19 },
  ];

  // Severity metrics calculation
  const getSeverityMetrics = () => {
    const active = incidents.filter(i => i.status === 'active');
    const counts = { low: 0, medium: 0, high: 0, critical: 0 };
    incidents.forEach(i => {
      counts[i.severity] = (counts[i.severity] || 0) + 1;
    });
    return [
      { name: 'Critical', value: counts.critical, color: '#FF3B30' },
      { name: 'High', value: counts.high, color: '#FF8C00' },
      { name: 'Medium', value: counts.medium, color: '#FFCC00' },
      { name: 'Low', value: counts.low, color: '#00BFFF' }
    ].filter(v => v.value > 0);
  };

  const severityData = getSeverityMetrics();

  // Active Incidents list
  const activeIncidents = incidents.filter(i => i.status === 'active');
  const resolvedIncidents = incidents.filter(i => i.status === 'resolved');

  // Count services statuses
  const totalServices = 4;
  const onlineServices = Object.values(systemHealth).filter(h => h === 'online').length;
  const degradedServices = Object.values(systemHealth).filter(h => h === 'degraded').length;
  const offlineServices = Object.values(systemHealth).filter(h => h === 'offline').length;

  const handleDeclare = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incTitle || !incDesc) return;
    declareIncident(incTitle, incDesc, incSeverity);
    setIncTitle('');
    setIncDesc('');
  };

  // Determine logs to display
  const currentLogs = isLogPaused 
    ? (frozenLogs.length > 0 ? frozenLogs : liveLogs)
    : liveLogs;

  const filteredLogs = currentLogs.filter(log => {
    const matchesSev = logFilter === 'ALL' || log.severity === logFilter;
    const matchesSearch = log.message.toLowerCase().includes(logSearch.toLowerCase()) || 
                          log.service_name.toLowerCase().includes(logSearch.toLowerCase());
    return matchesSev && matchesSearch;
  });

  const togglePause = () => {
    if (!isLogPaused) {
      setFrozenLogs([...liveLogs]);
    }
    setIsLogPaused(!isLogPaused);
  };

  return (
    <div className="p-6 flex flex-col gap-6 max-w-7xl mx-auto w-full">
      {/* Dashboard Deck Title */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[rgba(0,191,255,0.15)] pb-4">
        <div>
          <h1 className="font-telemetry font-extrabold text-2xl tracking-widest text-white flex items-center gap-2 glow-blue">
            <Cpu className="text-[#00BFFF] w-6 h-6 animate-pulse" />
            FLIGHT DECK // OBSERVATORY
          </h1>
          <p className="text-xs text-[rgba(243,244,246,0.6)] uppercase tracking-wider mt-1">
            Real-time infrastructure health, telemetry, and replay streams.
          </p>
        </div>
      </div>

      {/* KPI Telemetry Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Active Incidents */}
        <div className="glass-panel p-4 rounded-lg flex items-center justify-between relative overflow-hidden">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-telemetry tracking-widest text-[rgba(243,244,246,0.6)]">
              ACTIVE ALERTS
            </span>
            <span className={`font-telemetry text-3xl font-black mt-1 ${activeIncidents.length > 0 ? 'text-[#FF3B30] animate-pulse glow-red' : 'text-[#39FF14] glow-green'}`}>
              {activeIncidents.length}
            </span>
            <span className="text-[10px] text-[rgba(243,244,246,0.4)] mt-2">
              {resolvedIncidents.length} RESOLVED HISTORICALLY
            </span>
          </div>
          <ShieldAlert className={`w-8 h-8 ${activeIncidents.length > 0 ? 'text-[#FF3B30] animate-pulse' : 'text-[rgba(243,244,246,0.3)]'}`} />
          {activeIncidents.length > 0 && (
            <div className="absolute top-0 right-0 w-2 h-2 bg-[#FF3B30] rounded-full animate-ping" />
          )}
        </div>

        {/* KPI 2: Services Health */}
        <div className="glass-panel p-4 rounded-lg flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-telemetry tracking-widest text-[rgba(243,244,246,0.6)]">
              SERVICES HEALTH
            </span>
            <span className="font-telemetry text-3xl font-black mt-1 text-white">
              {onlineServices}/{totalServices}
            </span>
            <span className="text-[10px] text-[rgba(243,244,246,0.4)] mt-2 uppercase">
              {degradedServices} Degraded // {offlineServices} Offline
            </span>
          </div>
          <Heart className={`w-8 h-8 ${offlineServices > 0 ? 'text-[#FF3B30]' : degradedServices > 0 ? 'text-[#FF8C00]' : 'text-[#39FF14]'}`} />
        </div>

        {/* KPI 3: Ingestion Rate */}
        <div className="glass-panel p-4 rounded-lg flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-telemetry tracking-widest text-[rgba(243,244,246,0.6)]">
              TELEMETRY LOAD
            </span>
            <span className="font-telemetry text-3xl font-black mt-1 text-[#00BFFF] glow-blue">
              1,424 <span className="text-xs">L/S</span>
            </span>
            <span className="text-[10px] text-[rgba(243,244,246,0.4)] mt-2">
              99.98% SUCCESSFUL INGEST
            </span>
          </div>
          <Cpu className="w-8 h-8 text-[#00BFFF]" />
        </div>

        {/* KPI 4: MTTR */}
        <div className="glass-panel p-4 rounded-lg flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-telemetry tracking-widest text-[rgba(243,244,246,0.6)]">
              MEAN TIME TO RESOLVE
            </span>
            <span className="font-telemetry text-3xl font-black mt-1 text-[#39FF14] glow-green">
              21.2 <span className="text-xs">MIN</span>
            </span>
            <span className="text-[10px] text-[#39FF14] mt-2 flex items-center gap-1">
              ▼ 14% vs LAST WEEK
            </span>
          </div>
          <Clock className="w-8 h-8 text-[#39FF14]" />
        </div>
      </div>

      {/* Main Observatory Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Analytics & Incidents */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Active Incidents Command Center */}
          <div className="glass-panel p-5 rounded-lg flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-[rgba(0,191,255,0.1)] pb-3">
              <h2 className="font-telemetry font-bold text-sm uppercase tracking-wider text-white">
                Active Incidents Deck
              </h2>
              <Link href="/incidents" className="text-xs text-[#00BFFF] hover:underline uppercase font-telemetry flex items-center gap-1">
                View Command Center <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {activeIncidents.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center text-center">
                <CheckCircle className="w-10 h-10 text-[#39FF14] mb-2 animate-bounce" />
                <p className="font-telemetry text-sm text-[#39FF14]">ALL TELEMETRY NOMINAL</p>
                <p className="text-xs text-[rgba(243,244,246,0.5)] mt-1">No active incidents detected in the flight sector.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {activeIncidents.map(inc => (
                  <div key={inc.id} className="border border-[rgba(255,59,48,0.2)] bg-[rgba(255,59,48,0.03)] p-4 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-4 transition hover:bg-[rgba(255,59,48,0.06)]">
                    <div className="flex items-start gap-3">
                      <AlertOctagon className="w-5 h-5 text-[#FF3B30] mt-0.5 shrink-0 animate-pulse" />
                      <div className="flex flex-col">
                        <span className="font-telemetry font-bold text-sm text-white flex items-center gap-2">
                          {inc.title}
                          <span className="text-[10px] px-2 py-0.5 rounded border border-[#FF3B30] text-[#FF3B30] uppercase font-telemetry">
                            {inc.severity}
                          </span>
                        </span>
                        <p className="text-xs text-[rgba(243,244,246,0.7)] mt-1">{inc.description}</p>
                        <span className="text-[10px] font-code text-[rgba(243,244,246,0.4)] mt-2">
                          DETECTED: {new Date(inc.start_time).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <Link
                      href={`/incidents/${inc.id}`}
                      className="px-4 py-2 border border-[#FF3B30] bg-[rgba(255,59,48,0.15)] text-white hover:bg-[rgba(255,59,48,0.3)] font-telemetry text-xs rounded uppercase tracking-wider text-center shrink-0 flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_10px_rgba(255,59,48,0.1)]"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Replay Incident
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SRE Analytics Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Chart: MTTR Trends */}
            <div className="glass-panel p-5 rounded-lg flex flex-col gap-4">
              <h3 className="font-telemetry font-bold text-sm uppercase tracking-wider text-white border-b border-[rgba(0,191,255,0.1)] pb-3">
                MTTR Historical Trend (Min)
              </h3>
              <div className="h-48 w-full font-code text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={mttrData}>
                    <defs>
                      <linearGradient id="colorMttr" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00BFFF" stopOpacity={0.4}/>
                        <stop offset="95%" stopColor="#00BFFF" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="name" stroke="#6b7280" />
                    <YAxis stroke="#6b7280" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0d1430', borderColor: 'rgba(0, 191, 255, 0.3)', color: '#f3f4f6' }}
                    />
                    <Area type="monotone" dataKey="mttr" stroke="#00BFFF" strokeWidth={2} fillOpacity={1} fill="url(#colorMttr)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart: Severity Distribution */}
            <div className="glass-panel p-5 rounded-lg flex flex-col gap-4">
              <h3 className="font-telemetry font-bold text-sm uppercase tracking-wider text-white border-b border-[rgba(0,191,255,0.1)] pb-3">
                Alert Severity Profile
              </h3>
              {severityData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-xs text-[rgba(243,244,246,0.4)]">
                  NO HISTORIC METRICS
                </div>
              ) : (
                <div className="h-48 w-full flex items-center justify-center font-code text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={severityData}>
                      <XAxis dataKey="name" stroke="#6b7280" />
                      <YAxis stroke="#6b7280" />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0d1430', borderColor: 'rgba(0, 191, 255, 0.3)', color: '#f3f4f6' }}
                      />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                        {severityData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Live Log Stream + Incident Declaration */}
        <div className="flex flex-col gap-6">
          {/* Live Log Stream Terminal */}
          <div className="glass-panel p-4 rounded-lg flex-1 flex flex-col gap-3 min-h-[400px]">
            <div className="flex items-center justify-between border-b border-[rgba(0,191,255,0.1)] pb-3">
              <div className="flex items-center gap-2">
                <TermIcon className="w-4 h-4 text-[#39FF14]" />
                <span className="font-telemetry font-bold text-sm uppercase tracking-wider text-white">
                  Telemetry Console
                </span>
              </div>
              <button
                onClick={togglePause}
                className={`text-[10px] px-2.5 py-1 rounded font-telemetry uppercase cursor-pointer border transition ${
                  isLogPaused 
                    ? 'border-[#FF8C00] text-[#FF8C00] bg-[rgba(255,140,0,0.1)]' 
                    : 'border-[rgba(0,191,255,0.3)] text-gray-400 hover:text-white hover:border-[rgba(0,191,255,0.5)]'
                }`}
              >
                {isLogPaused ? 'RESUME STREAM' : 'PAUSE'}
              </button>
            </div>

            {/* Severity Filter Tabs */}
            <div className="flex items-center gap-1 text-[10px] font-telemetry select-none">
              {(['ALL', 'INFO', 'WARN', 'ERROR', 'FATAL'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setLogFilter(tab)}
                  className={`px-2 py-0.5 rounded cursor-pointer border ${
                    logFilter === tab
                      ? 'border-[#00BFFF] bg-[rgba(0,191,255,0.15)] text-[#00BFFF]'
                      : 'border-transparent text-gray-400 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* In-stream search */}
            <input
              type="text"
              placeholder="SEARCH STREAM..."
              value={logSearch}
              onChange={e => setLogSearch(e.target.value)}
              className="bg-[rgba(5,8,22,0.6)] border border-[rgba(0,191,255,0.15)] text-xs text-[#39FF14] px-2.5 py-1.5 rounded font-code placeholder-[rgba(57,255,20,0.3)] focus:outline-none focus:border-[#00BFFF] focus:ring-1 focus:ring-[#00BFFF]"
            />

            {/* Terminal Feed body */}
            <div className="flex-1 bg-[rgba(5,8,22,0.85)] border border-[rgba(0,191,255,0.1)] rounded p-3 overflow-y-auto max-h-[350px] font-code text-[11px] leading-relaxed flex flex-col gap-2 relative">
              {isLogPaused && (
                <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[rgba(255,140,0,0.2)] border border-[#FF8C00] text-[#FF8C00] text-[9px] font-telemetry uppercase tracking-widest animate-pulse">
                  Stream Paused
                </div>
              )}
              {filteredLogs.length === 0 ? (
                <div className="text-[rgba(57,255,20,0.3)] text-center py-10 uppercase tracking-widest">
                  -- telemetry quiet --
                </div>
              ) : (
                filteredLogs.map(log => {
                  let sevColor = 'text-[#00BFFF]';
                  if (log.severity === 'WARN') sevColor = 'text-[#FFCC00]';
                  if (log.severity === 'ERROR') sevColor = 'text-[#FF8C00] font-semibold';
                  if (log.severity === 'FATAL') sevColor = 'text-[#FF3B30] font-bold underline animate-pulse';

                  return (
                    <div key={log.id} className="hover:bg-[rgba(0,191,255,0.03)] p-1 rounded transition flex items-start gap-1">
                      <span className="text-[rgba(243,244,246,0.35)] select-none shrink-0 font-medium">{log.timestamp}</span>
                      <span className={`${sevColor} shrink-0 uppercase w-12 font-bold`}>[{log.severity}]</span>
                      <span className="text-[rgba(57,255,20,0.8)] font-semibold shrink-0">[{log.service_name}]</span>
                      <span className="text-[rgba(243,244,246,0.85)] break-all">{log.message}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick Declarator Terminal */}
          <div className="glass-panel p-5 rounded-lg flex flex-col gap-3">
            <h3 className="font-telemetry font-bold text-sm uppercase tracking-wider text-white border-b border-[rgba(0,191,255,0.1)] pb-2 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#FF3B30]" />
              Incident Declaring Panel
            </h3>

            <form onSubmit={handleDeclare} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-telemetry uppercase text-[rgba(243,244,246,0.5)]">Incident Title</label>
                <input
                  type="text"
                  placeholder="e.g., API Gateway Latency Spike"
                  value={incTitle}
                  onChange={e => setIncTitle(e.target.value)}
                  className="bg-[rgba(5,8,22,0.6)] border border-[rgba(0,191,255,0.15)] text-xs text-white px-3 py-2 rounded focus:outline-none focus:border-[#00BFFF] placeholder-[rgba(243,244,246,0.3)] font-code"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-telemetry uppercase text-[rgba(243,244,246,0.5)]">Description</label>
                <textarea
                  placeholder="Summarize symptoms, errors and impact..."
                  value={incDesc}
                  rows={2}
                  onChange={e => setIncDesc(e.target.value)}
                  className="bg-[rgba(5,8,22,0.6)] border border-[rgba(0,191,255,0.15)] text-xs text-white px-3 py-2 rounded focus:outline-none focus:border-[#00BFFF] placeholder-[rgba(243,244,246,0.3)] font-code resize-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-telemetry uppercase text-[rgba(243,244,246,0.5)]">Severity Vector</label>
                <div className="grid grid-cols-4 gap-1 text-[10px] font-telemetry font-bold">
                  {(['low', 'medium', 'high', 'critical'] as const).map(sev => {
                    let border = 'border-gray-700 text-gray-400 hover:border-gray-500';
                    if (incSeverity === sev) {
                      if (sev === 'low') border = 'border-[#00BFFF] bg-[rgba(0,191,255,0.15)] text-[#00BFFF]';
                      if (sev === 'medium') border = 'border-[#FFCC00] bg-[rgba(255,204,0,0.15)] text-[#FFCC00]';
                      if (sev === 'high') border = 'border-[#FF8C00] bg-[rgba(255,140,0,0.15)] text-[#FF8C00]';
                      if (sev === 'critical') border = 'border-[#FF3B30] bg-[rgba(255,59,48,0.15)] text-[#FF3B30] shadow-[0_0_10px_rgba(255,59,48,0.1)]';
                    }
                    return (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setIncSeverity(sev)}
                        className={`py-1.5 rounded border uppercase text-center cursor-pointer transition ${border}`}
                      >
                        {sev}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 w-full py-2 bg-[#FF3B30] text-white hover:bg-[rgba(255,59,48,0.85)] font-telemetry font-bold text-xs rounded uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_10px_rgba(255,59,48,0.1)] transition"
              >
                <Send className="w-3.5 h-3.5" />
                Fire Incident Event
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
}
