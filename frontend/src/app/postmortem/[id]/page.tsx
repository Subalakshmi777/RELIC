'use client';

import React, { useState, useEffect, useMemo, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTelemetry } from '../../context';
import { mockIncidents } from '../../mockData';
import { 
  FileText, ArrowLeft, Download, ShieldAlert, 
  RefreshCw, Sparkles, CheckCircle2, AlertTriangle, Key
} from 'lucide-react';

type Params = Promise<{ id: string }>;

export default function AIPostmortemCenter(props: { params: Params }) {
  const params = use(props.params);
  const router = useRouter();
  const { incidents, systemMode } = useTelemetry();

  // Find incident based on parameter ID
  const incident = useMemo(() => {
    return incidents.find(i => i.id === params.id) || mockIncidents[0];
  }, [incidents, params.id]);

  const [postmortem, setPostmortem] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [showKeyField, setShowKeyField] = useState(false);
  const [generationSource, setGenerationSource] = useState<'default' | 'gemini'>('default');

  // Load postmortem from context or API
  useEffect(() => {
    if (systemMode === 'live') {
      fetch(`http://localhost:8080/api/v1/incidents/${params.id}/postmortem`)
        .then(res => {
          if (!res.ok) throw new Error("Not generated yet");
          return res.json();
        })
        .then(data => setPostmortem(data))
        .catch(() => {
          // If not generated, use fallback incident postmortem from seed
          setPostmortem(incident.postmortem);
        });
    } else {
      setPostmortem(incident.postmortem);
    }
  }, [incident, params.id, systemMode]);

  // Trigger Postmortem Report Generation
  const handleGenerate = async () => {
    setIsGenerating(true);
    
    if (systemMode === 'live') {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (geminiKeyInput) {
          // Send key header if user supplied it on page
          headers['X-Gemini-Key'] = geminiKeyInput;
        }
        const res = await fetch(`http://localhost:8080/api/v1/incidents/${params.id}/postmortem`, {
          method: 'POST',
          headers
        });
        if (res.ok) {
          const data = await res.json();
          setPostmortem(data);
          setGenerationSource(geminiKeyInput ? 'gemini' : 'default');
        }
      } catch (err) {
        console.error("Server generator failed:", err);
      } finally {
        setIsGenerating(false);
      }
    } else {
      // Simulate generator loading
      setTimeout(() => {
        setPostmortem({
          summary: `Inc-${incident.id.slice(-3)}: Severe outage affecting checkout pipelines caused by database pool limit saturation.`,
          root_cause: `Telemetry analysis shows CPU spikes in postgres database node, triggered by high concurrency search operations. The absence of a clustered index forced full table scans, holding connection pools open until exhaustion.`,
          impact: `Approx 8,400 user checkout transactions were rejected. Degraded login services auth-service success rates by 35%.`,
          fixes: `Applied temporary token indexing tables, recycled database connections, and opened circuit breakers to throttle incoming checkout traffic.`,
          prevention: `Integrate schema optimization check lists in staging CI pipelines, and configure DB connection health checks to auto scale worker replicas.`
        });
        setIsGenerating(false);
        setGenerationSource('default');
      }, 2500);
    }
  };

  // PDF Print Trigger
  const handleExportPDF = () => {
    window.print();
  };

  return (
    <div className="p-6 flex flex-col gap-6 max-w-4xl mx-auto w-full select-none print:p-0 print:bg-white print:text-black">
      
      {/* Upper navigation toolbar (hidden in print) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(0,191,255,0.15)] pb-4 shrink-0 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href={`/incidents/${params.id}`}
            className="p-1.5 border border-[rgba(0,191,255,0.2)] rounded hover:bg-[rgba(0,191,255,0.15)] text-gray-400 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-telemetry font-extrabold text-xl tracking-widest text-white flex items-center gap-2">
              POSTMORTEM ANALYSIS HUB
            </h1>
            <p className="text-[10px] text-[rgba(243,244,246,0.6)] uppercase tracking-wider font-code mt-0.5">
              INCIDENT SCOPE: {incident.title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Custom Gemini Key field */}
          <button
            onClick={() => setShowKeyField(!showKeyField)}
            className="p-2 border border-[rgba(0,191,255,0.25)] rounded text-gray-400 hover:text-[#00BFFF] transition cursor-pointer"
            title="Configure Gemini API Key"
          >
            <Key className="w-4 h-4" />
          </button>

          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-4 py-2 border border-[#39FF14] bg-[rgba(57,255,20,0.1)] hover:bg-[rgba(57,255,20,0.25)] text-[#39FF14] font-telemetry text-xs rounded uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
          >
            {isGenerating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate Report
          </button>

          <button
            onClick={handleExportPDF}
            className="px-4 py-2 border border-[#00BFFF] bg-[rgba(0,191,255,0.1)] hover:bg-[rgba(0,191,255,0.25)] text-[#00BFFF] font-telemetry text-xs rounded uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition"
          >
            <Download className="w-4 h-4" />
            Export to PDF
          </button>
        </div>
      </div>

      {/* Gemini API Key Box (hidden in print) */}
      {showKeyField && (
        <div className="glass-panel p-4 rounded-lg flex flex-col gap-2 border border-[rgba(0,191,255,0.25)] print:hidden">
          <label className="text-[10px] font-telemetry uppercase text-[#00BFFF]">Provide Gemini API Key (Direct Call)</label>
          <div className="flex gap-2">
            <input
              type="password"
              placeholder="AIzaSy..."
              value={geminiKeyInput}
              onChange={e => setGeminiKeyInput(e.target.value)}
              className="flex-1 bg-[rgba(5,8,22,0.8)] border border-[rgba(0,191,255,0.2)] text-xs text-[#39FF14] px-3 py-1.5 rounded font-code focus:outline-none focus:border-[#00BFFF]"
            />
            <button
              onClick={() => setShowKeyField(false)}
              className="px-3 py-1 bg-[rgba(0,191,255,0.15)] text-[#00BFFF] rounded border border-[rgba(0,191,255,0.25)] font-telemetry text-[10px] uppercase cursor-pointer"
            >
              Save
            </button>
          </div>
          <span className="text-[9px] text-gray-500 font-code">
            If provided, this token is passed in header calls to generate postmortems dynamically using Gemini models.
          </span>
        </div>
      )}

      {/* Generating Telemetry Overlay */}
      {isGenerating && (
        <div className="glass-panel py-16 rounded-lg flex flex-col items-center justify-center text-center gap-3 border border-[rgba(0,191,255,0.2)] print:hidden">
          <RefreshCw className="w-8 h-8 text-[#00BFFF] animate-spin" />
          <p className="font-telemetry text-sm text-[#00BFFF] uppercase tracking-widest animate-pulse">
            Reconstructing incident traces and calling SRE models...
          </p>
          <p className="text-[10px] text-gray-500 font-code">
            Summarizing timelines, identifying root cause, compiling recommendations.
          </p>
        </div>
      )}

      {/* AI Postmortem Engineering Document Sheet */}
      {!isGenerating && postmortem && (
        <div className="glass-panel p-8 rounded-lg flex flex-col gap-6 border border-[rgba(0,191,255,0.2)] shadow-[0_15px_40px_rgba(0,0,0,0.5)] print:border-none print:shadow-none print:bg-white print:text-black">
          
          {/* Document Header */}
          <div className="border-b-4 border-double border-[rgba(0,191,255,0.3)] pb-5 flex flex-col md:flex-row justify-between gap-4 print:border-black">
            <div className="flex flex-col">
              <span className="font-telemetry text-xs uppercase tracking-widest text-[#00BFFF] print:text-gray-700">
                RELIC OBSERVATORY SYSTEM // ENGINEERING RECORD
              </span>
              <h2 className="font-telemetry font-black text-2xl tracking-wide text-white mt-1 uppercase print:text-black">
                INCIDENT POSTMORTEM REPORT
              </h2>
            </div>
            <div className="flex flex-col md:text-right font-code text-[11px] text-[rgba(243,244,246,0.6)] print:text-gray-600">
              <span>REPORT ID: PM-{incident.id.toUpperCase()}</span>
              <span>CLASSIFICATION: SRE CORE // INTERNAL</span>
              <span>DATE RECONSTRUCTED: {new Date().toLocaleDateString()}</span>
            </div>
          </div>

          {/* SRE Metadata Sheet block */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 border border-[rgba(0,191,255,0.15)] bg-[rgba(13,20,48,0.3)] rounded font-code text-[11px] print:border-gray-400 print:bg-gray-100 print:text-black">
            <div className="flex flex-col">
              <span className="text-[9px] text-gray-500 uppercase">System Status</span>
              <span className="text-white font-bold uppercase mt-1 flex items-center gap-1 print:text-black">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#39FF14] print:text-green-600" />
                {incident.status}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] text-gray-500 uppercase">Outage severity</span>
              <span className="text-[#FF3B30] font-bold uppercase mt-1 print:text-red-600">
                {incident.severity}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] text-gray-500 uppercase">Detection time</span>
              <span className="text-white font-bold mt-1 print:text-black">
                {new Date(incident.start_time).toLocaleTimeString()}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] text-gray-500 uppercase">Affected Scope</span>
              <span className="text-[#00BFFF] font-bold uppercase mt-1 truncate print:text-blue-700">
                {incident.affected_services.join(' // ')}
              </span>
            </div>
          </div>

          {/* Document Section 1: Summary */}
          <div className="flex flex-col gap-2">
            <h3 className="font-telemetry font-bold text-xs uppercase tracking-wider text-[#00BFFF] border-b border-[rgba(0,191,255,0.15)] pb-1.5 print:text-blue-800 print:border-gray-400">
              1. Incident Overview
            </h3>
            <p className="text-xs text-[rgba(243,244,246,0.85)] leading-relaxed font-code print:text-gray-900">
              {postmortem.summary}
            </p>
          </div>

          {/* Document Section 2: Root Cause */}
          <div className="flex flex-col gap-2">
            <h3 className="font-telemetry font-bold text-xs uppercase tracking-wider text-[#00BFFF] border-b border-[rgba(0,191,255,0.15)] pb-1.5 print:text-blue-800 print:border-gray-400">
              2. Root Cause Analysis
            </h3>
            <p className="text-xs text-[rgba(243,244,246,0.85)] leading-relaxed font-code print:text-gray-900">
              {postmortem.root_cause}
            </p>
          </div>

          {/* Document Section 3: Impact */}
          <div className="flex flex-col gap-2">
            <h3 className="font-telemetry font-bold text-xs uppercase tracking-wider text-[#00BFFF] border-b border-[rgba(0,191,255,0.15)] pb-1.5 print:text-blue-800 print:border-gray-400">
              3. Blast Radius & Business Impact
            </h3>
            <p className="text-xs text-[rgba(243,244,246,0.85)] leading-relaxed font-code print:text-gray-900">
              {postmortem.impact}
            </p>
          </div>

          {/* Document Section 4: Fixes */}
          <div className="flex flex-col gap-2">
            <h3 className="font-telemetry font-bold text-xs uppercase tracking-wider text-[#00BFFF] border-b border-[rgba(0,191,255,0.15)] pb-1.5 print:text-blue-800 print:border-gray-400">
              4. Immediate Action Taken
            </h3>
            <p className="text-xs text-[rgba(243,244,246,0.85)] leading-relaxed font-code print:text-gray-900">
              {postmortem.fixes}
            </p>
          </div>

          {/* Document Section 5: Prevention */}
          <div className="flex flex-col gap-2">
            <h3 className="font-telemetry font-bold text-xs uppercase tracking-wider text-[#00BFFF] border-b border-[rgba(0,191,255,0.15)] pb-1.5 print:text-blue-800 print:border-gray-400">
              5. Long-term Prevention Plan
            </h3>
            <p className="text-xs text-[rgba(243,244,246,0.85)] leading-relaxed font-code print:text-gray-900">
              {postmortem.prevention}
            </p>
          </div>

          {/* Document Footer: Signatures (Visible only when printed) */}
          <div className="hidden print:flex flex-row justify-between mt-12 pt-8 border-t border-gray-300 text-[10px] font-code text-gray-500">
            <div className="flex flex-col gap-4">
              <span>RECONSTRUCTED BY: ______________________</span>
              <span>LEAD SITE RELIABILITY ENGINEER</span>
            </div>
            <div className="flex flex-col gap-4 text-right">
              <span>APPROVED BY: ______________________</span>
              <span>MISSION CONTROL DIRECTOR</span>
            </div>
          </div>

          {/* Generator validation label */}
          <div className="flex items-center gap-1.5 border-t border-[rgba(0,191,255,0.1)] pt-4 mt-2 print:hidden select-none text-[10px] font-code text-gray-500">
            <Sparkles className="w-3.5 h-3.5 text-[#39FF14]" />
            <span>
              Report compiled {generationSource === 'gemini' ? 'via direct Gemini AI model interface' : 'via standard RELIC SRE rules engine'}.
            </span>
          </div>

        </div>
      )}

    </div>
  );
}
