'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTelemetry } from '../context';
import { ShieldAlert, AlertCircle, CheckCircle2, Search, ArrowRight, Play, Eye } from 'lucide-react';

export default function IncidentCommandCenter() {
  const { incidents, resolveIncident } = useTelemetry();
  
  // Filter states
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'low' | 'medium' | 'high' | 'critical'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'resolved'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const getSeverityBadge = (sev: string) => {
    let colors = 'border-gray-500 text-gray-400 bg-gray-500/10';
    if (sev === 'critical') colors = 'border-[#FF3B30] text-[#FF3B30] bg-[#FF3B30]/10 glow-red animate-pulse';
    if (sev === 'high') colors = 'border-[#FF8C00] text-[#FF8C00] bg-[#FF8C00]/10';
    if (sev === 'medium') colors = 'border-[#FFCC00] text-[#FFCC00] bg-[#FFCC00]/10';
    if (sev === 'low') colors = 'border-[#00BFFF] text-[#00BFFF] bg-[#00BFFF]/10';

    return (
      <span className={`text-[10px] px-2.5 py-0.5 rounded border uppercase font-telemetry font-bold ${colors}`}>
        {sev}
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    if (status === 'active') {
      return (
        <span className="flex items-center gap-1.5 text-xs text-[#FF3B30] font-telemetry uppercase font-bold animate-pulse">
          <AlertCircle className="w-4 h-4" />
          ACTIVE
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 text-xs text-[#39FF14] font-telemetry uppercase font-bold">
        <CheckCircle2 className="w-4 h-4" />
        RESOLVED
      </span>
    );
  };

  // Filter logic
  const filteredIncidents = incidents.filter(inc => {
    const matchesSeverity = filterSeverity === 'all' || inc.severity === filterSeverity;
    const matchesStatus = filterStatus === 'all' || inc.status === filterStatus;
    const matchesSearch = inc.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          inc.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          inc.root_cause.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSeverity && matchesStatus && matchesSearch;
  });

  const getDuration = (start: string, end?: string) => {
    const startTime = new Date(start).getTime();
    const endTime = end ? new Date(end).getTime() : Date.now();
    const diffMs = endTime - startTime;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 60) {
      return `${diffMins} min${diffMins !== 1 ? 's' : ''}`;
    }
    const diffHrs = Math.floor(diffMins / 60);
    const remainingMins = diffMins % 60;
    return `${diffHrs}h ${remainingMins}m`;
  };

  return (
    <div className="p-6 flex flex-col gap-6 max-w-7xl mx-auto w-full">
      {/* Header Info */}
      <div className="border-b border-[rgba(0,191,255,0.15)] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-telemetry font-extrabold text-2xl tracking-widest text-white flex items-center gap-2 glow-blue">
            <ShieldAlert className="text-[#00BFFF] w-6 h-6" />
            INCIDENT COMMAND DECK
          </h1>
          <p className="text-xs text-[rgba(243,244,246,0.6)] uppercase tracking-wider mt-1">
            Incident audit logs, resolution workflow, and trace recordings registry.
          </p>
        </div>
      </div>

      {/* Interactive Controls & Filters */}
      <div className="glass-panel p-4 rounded-lg flex flex-col lg:flex-row gap-4 items-center justify-between">
        
        {/* Search Input */}
        <div className="relative w-full lg:w-96">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="SEARCH INCIDENTS INDEX..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-[rgba(5,8,22,0.6)] border border-[rgba(0,191,255,0.15)] text-xs text-white pl-10 pr-4 py-2 rounded focus:outline-none focus:border-[#00BFFF] placeholder-gray-600 font-code"
          />
        </div>

        {/* Filters Group */}
        <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-telemetry uppercase text-gray-500">Status</span>
            <div className="flex rounded border border-[rgba(0,191,255,0.15)] bg-[rgba(5,8,22,0.4)] p-0.5 text-[10px] font-telemetry">
              {(['all', 'active', 'resolved'] as const).map(status => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-2.5 py-1 rounded uppercase cursor-pointer ${
                    filterStatus === status 
                      ? 'bg-[rgba(0,191,255,0.15)] text-[#00BFFF]' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Severity Filter */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-telemetry uppercase text-gray-500">Severity</span>
            <div className="flex rounded border border-[rgba(0,191,255,0.15)] bg-[rgba(5,8,22,0.4)] p-0.5 text-[10px] font-telemetry">
              {(['all', 'critical', 'high', 'medium', 'low'] as const).map(sev => (
                <button
                  key={sev}
                  onClick={() => setFilterSeverity(sev)}
                  className={`px-2.5 py-1 rounded uppercase cursor-pointer ${
                    filterSeverity === sev 
                      ? 'bg-[rgba(0,191,255,0.15)] text-[#00BFFF]' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* Incidents Table Ledgers */}
      <div className="glass-panel rounded-lg overflow-hidden border border-[rgba(0,191,255,0.15)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse font-code text-xs">
            <thead>
              <tr className="border-b border-[rgba(0,191,255,0.15)] bg-[rgba(13,20,48,0.45)] text-[10px] font-telemetry uppercase tracking-wider text-[rgba(243,244,246,0.6)]">
                <th className="px-6 py-4">Incident ID</th>
                <th className="px-6 py-4">Title & Symptoms</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Severity</th>
                <th className="px-6 py-4">Affected Scope</th>
                <th className="px-6 py-4">Duration</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(0,191,255,0.08)] bg-[rgba(5,8,22,0.2)]">
              {filteredIncidents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-gray-500 uppercase tracking-widest">
                    -- no matching SRE incidents found --
                  </td>
                </tr>
              ) : (
                filteredIncidents.map(inc => (
                  <tr key={inc.id} className="hover:bg-[rgba(0,191,255,0.02)] transition">
                    <td className="px-6 py-4 font-bold text-[#00BFFF] uppercase">
                      {inc.id}
                    </td>
                    <td className="px-6 py-4 max-w-xs md:max-w-md">
                      <div className="flex flex-col gap-1">
                        <span className="font-telemetry font-bold text-sm text-white">
                          {inc.title}
                        </span>
                        <span className="text-[11px] text-[rgba(243,244,246,0.75)] line-clamp-1">
                          {inc.description}
                        </span>
                        {inc.status === 'resolved' && (
                          <span className="text-[10px] text-[#39FF14]/75 truncate">
                            Root Cause: {inc.root_cause}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {getStatusBadge(inc.status)}
                    </td>
                    <td className="px-6 py-4">
                      {getSeverityBadge(inc.severity)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {inc.affected_services.map(svc => (
                          <span key={svc} className="text-[9px] px-1.5 py-0.5 rounded border border-[rgba(0,191,255,0.15)] bg-[rgba(0,191,255,0.05)] text-[rgba(0,191,255,0.85)] font-semibold uppercase">
                            {svc}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[rgba(243,244,246,0.6)]">
                      {getDuration(inc.start_time, inc.end_time)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {inc.status === 'active' && (
                          <button
                            onClick={() => resolveIncident(inc.id)}
                            className="px-2 py-1.5 border border-[#39FF14] bg-[rgba(57,255,20,0.1)] hover:bg-[rgba(57,255,20,0.2)] text-[#39FF14] font-telemetry text-[10px] uppercase rounded transition cursor-pointer"
                          >
                            Resolve
                          </button>
                        )}
                        <Link
                          href={`/incidents/${inc.id}`}
                          className={`px-3 py-1.5 rounded font-telemetry text-[10px] uppercase flex items-center gap-1 cursor-pointer transition ${
                            inc.status === 'active'
                              ? 'border border-[#FF3B30] bg-[rgba(255,59,48,0.1)] text-white hover:bg-[rgba(255,59,48,0.2)]'
                              : 'border border-[rgba(0,191,255,0.3)] bg-[rgba(0,191,255,0.05)] text-[#00BFFF] hover:bg-[rgba(0,191,255,0.15)]'
                          }`}
                        >
                          {inc.status === 'active' ? (
                            <>
                              <Play className="w-3 h-3 animate-pulse" />
                              Replay
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" />
                              Inspect
                            </>
                          )}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
