'use client';

import React, { useState, useEffect, useRef, useMemo, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTelemetry } from '../../context';
import { mockIncidents } from '../../mockData';
import ReactFlow, { Handle, Position, NodeProps, Background, Controls } from 'reactflow';
import 'reactflow/dist/style.css';
import { 
  Play, Pause, RotateCcw, FastForward, SkipForward, SkipBack, 
  ArrowLeft, Terminal as TermIcon, ShieldAlert, Cpu, 
  Activity, Zap, Clock, AlertTriangle, FileText
} from 'lucide-react';

// Custom Node component for NASA observability theme
function CustomServiceNode({ data }: NodeProps) {
  const getStatusBorder = (status: 'online' | 'degraded' | 'offline') => {
    if (status === 'online') return 'border-[#39FF14] shadow-[0_0_10px_rgba(57,255,20,0.15)] bg-[rgba(13,20,48,0.7)]';
    if (status === 'degraded') return 'border-[#FF8C00] shadow-[0_0_10px_rgba(255,140,0,0.15)] bg-[rgba(255,140,0,0.05)]';
    return 'border-[#FF3B30] shadow-[0_0_10px_rgba(255,59,48,0.2)] bg-[rgba(255,59,48,0.05)]';
  };

  const getStatusLight = (status: 'online' | 'degraded' | 'offline') => {
    if (status === 'online') return 'bg-[#39FF14] shadow-[0_0_8px_#39FF14]';
    if (status === 'degraded') return 'bg-[#FF8C00] shadow-[0_0_8px_#FF8C00] animate-pulse';
    return 'bg-[#FF3B30] shadow-[0_0_8px_#FF3B30] animate-ping';
  };

  return (
    <div className={`px-4 py-2.5 rounded-lg border-2 w-48 text-left ${getStatusBorder(data.status)} transition-all duration-300 select-none`}>
      {/* Inputs handle */}
      <Handle type="target" position={Position.Top} className="!bg-[#00BFFF] !w-2 !h-2" />

      {/* Node Header */}
      <div className="flex items-center justify-between border-b border-[rgba(0,191,255,0.1)] pb-1.5 mb-1.5">
        <span className="font-telemetry font-bold text-[10px] uppercase tracking-wider text-white truncate max-w-[110px]">
          {data.label}
        </span>
        <span className={`w-2 h-2 rounded-full ${getStatusLight(data.status)}`} />
      </div>

      {/* Node Body Stats */}
      <div className="flex flex-col gap-1 font-code text-[9px] text-[rgba(243,244,246,0.65)]">
        <div className="flex justify-between">
          <span>TYPE:</span>
          <span className="text-white font-medium uppercase">{data.type}</span>
        </div>
        <div className="flex justify-between">
          <span>LATENCY:</span>
          <span className={`${data.latency > 1000 ? 'text-[#FF3B30] font-bold' : 'text-white'}`}>
            {data.latency}ms
          </span>
        </div>
        <div className="flex justify-between">
          <span>ERR RATE:</span>
          <span className={`${data.errorRate > 0.05 ? 'text-[#FF3B30] font-bold' : 'text-[#39FF14]'}`}>
            {(data.errorRate * 100).toFixed(0)}%
          </span>
        </div>
      </div>

      {/* Outputs handle */}
      <Handle type="source" position={Position.Bottom} className="!bg-[#00BFFF] !w-2 !h-2" />
    </div>
  );
}

// React Flow node type registry
const nodeTypes = {
  customNode: CustomServiceNode,
};

type Params = Promise<{ id: string }>;

export default function IncidentReplayStudio(props: { params: Params }) {
  const params = use(props.params);
  const router = useRouter();
  const { incidents, systemMode } = useTelemetry();
  
  // Find incident based on ID
  const incident = useMemo(() => {
    return incidents.find(i => i.id === params.id) || mockIncidents[0];
  }, [incidents, params.id]);

  // Logs & events sorted chronologically
  const totalSteps = incident.logs.length;
  
  // Playback control states
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2 | 5>(1);
  const playbackTimer = useRef<NodeJS.Timeout | null>(null);
  const terminalBottomRef = useRef<HTMLDivElement>(null);

  // Auto scroll logs console to bottom on step progress
  useEffect(() => {
    if (terminalBottomRef.current) {
      terminalBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentStep]);

  // Handle playback ticker
  useEffect(() => {
    if (isPlaying) {
      const intervalDuration = 2000 / playbackSpeed;
      playbackTimer.current = setInterval(() => {
        setCurrentStep(prev => {
          if (prev >= totalSteps - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, intervalDuration);
    } else {
      if (playbackTimer.current) clearInterval(playbackTimer.current);
    }

    return () => {
      if (playbackTimer.current) clearInterval(playbackTimer.current);
    };
  }, [isPlaying, playbackSpeed, totalSteps]);

  // Dynamic topology mapper based on current playback step
  const dynamicTopology = useMemo(() => {
    if (!incident.topology) return { nodes: [], edges: [] };
    const { nodes, edges } = incident.topology;

    // Create copies of static nodes & edges
    const activeNodes = nodes.map(n => ({ ...n, data: { ...n.data } }));
    const activeEdges = edges.map(e => ({ ...e, style: { ...e.style } }));

    // Reset stats default
    activeNodes.forEach(node => {
      node.data.status = 'online';
      node.data.latency = 12;
      node.data.errorRate = 0.0;
    });
    activeEdges.forEach(edge => {
      edge.style = { stroke: '#00BFFF', strokeWidth: 1 };
      edge.animated = true;
    });

    // Simulate node statuses sequentially based on logs up to current step
    for (let i = 0; i <= currentStep; i++) {
      const log = incident.logs[i];
      if (!log) continue;

      const svc = log.service_name;

      if (log.severity === 'FATAL') {
        const node = activeNodes.find(n => n.id === svc);
        if (node) {
          node.data.status = 'offline';
          node.data.latency = 9999;
          node.data.errorRate = 1.0;
        }
      } else if (log.severity === 'ERROR') {
        const node = activeNodes.find(n => n.id === svc);
        if (node) {
          node.data.status = 'degraded';
          node.data.latency = 2400;
          node.data.errorRate = 0.45;
        }
      } else if (log.severity === 'WARN') {
        const node = activeNodes.find(n => n.id === svc);
        if (node) {
          node.data.status = 'degraded';
          node.data.latency = 450;
          node.data.errorRate = 0.15;
        }
      }
    }

    // Set connection (edge) colors based on node health statuses
    activeEdges.forEach(edge => {
      const srcNode = activeNodes.find(n => n.id === edge.source);
      const tgtNode = activeNodes.find(n => n.id === edge.target);

      if (srcNode?.data.status === 'offline' || tgtNode?.data.status === 'offline') {
        edge.style = { stroke: '#FF3B30', strokeWidth: 3.5 };
      } else if (srcNode?.data.status === 'degraded' || tgtNode?.data.status === 'degraded') {
        edge.style = { stroke: '#FF8C00', strokeWidth: 2.2 };
      }
    });

    return { nodes: activeNodes, edges: activeEdges };
  }, [incident, currentStep]);

  // Get current timestamp description based on active step log
  const currentStepTime = incident.logs[currentStep]?.timestamp || '00:00:00';

  return (
    <div className="p-6 flex flex-col gap-6 max-w-7xl mx-auto w-full h-[calc(100vh-80px)]">
      {/* Title block */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[rgba(0,191,255,0.15)] pb-4 shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href="/incidents"
            className="p-1.5 border border-[rgba(0,191,255,0.2)] rounded hover:bg-[rgba(0,191,255,0.15)] text-gray-400 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-telemetry font-extrabold text-xl tracking-widest text-white flex items-center gap-2">
              REPLAY RUNTIME // {incident.title}
              <span className={`text-[10px] px-2 py-0.5 rounded border uppercase font-telemetry font-bold ${
                incident.severity === 'critical' ? 'border-[#FF3B30] text-[#FF3B30] bg-[#FF3B30]/10' : 'border-[#FF8C00] text-[#FF8C00] bg-[#FF8C00]/10'
              }`}>
                {incident.severity}
              </span>
            </h1>
            <p className="text-[10px] text-[rgba(243,244,246,0.6)] uppercase tracking-wider font-code mt-0.5">
              INCIDENT RECORDING ID: {incident.id} // INGEST MODE: {systemMode === 'live' ? 'SERVER FEED' : 'TELEMETRY SIMULATOR'}
            </p>
          </div>
        </div>

        <Link
          href={`/postmortem/${incident.id}`}
          className="px-4 py-2 border border-[#00BFFF] bg-[rgba(0,191,255,0.15)] hover:bg-[rgba(0,191,255,0.3)] text-[#00BFFF] font-telemetry text-xs rounded uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-[0_0_10px_rgba(0,191,255,0.1)] transition shrink-0"
        >
          <FileText className="w-4 h-4" />
          Postmortem Center
        </Link>
      </div>

      {/* Main Studio Console split-screen */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-5 gap-6">
        
        {/* Left Side: Replay Studio & Step-through Logs */}
        <div className="lg:col-span-2 flex flex-col gap-4 min-h-0">
          <div className="glass-panel p-4 rounded-lg flex-1 flex flex-col gap-3 min-h-0">
            <h2 className="font-telemetry font-bold text-xs uppercase tracking-wider text-white border-b border-[rgba(0,191,255,0.1)] pb-2 flex items-center gap-1.5 shrink-0">
              <TermIcon className="w-4 h-4 text-[#00BFFF]" />
              Telemetry Replay Stream
            </h2>

            {/* Stepped Log Reader Console */}
            <div className="flex-1 bg-[rgba(5,8,22,0.9)] border border-[rgba(0,191,255,0.15)] rounded p-4 overflow-y-auto font-code text-[11px] leading-relaxed flex flex-col gap-3">
              {incident.logs.slice(0, currentStep + 1).map((log, index) => {
                let sevColor = 'text-[#00BFFF]';
                if (log.severity === 'WARN') sevColor = 'text-[#FFCC00]';
                if (log.severity === 'ERROR') sevColor = 'text-[#FF8C00] font-semibold';
                if (log.severity === 'FATAL') sevColor = 'text-[#FF3B30] font-bold underline animate-pulse';

                return (
                  <div key={log.id} className={`p-1.5 rounded transition ${index === currentStep ? 'bg-[rgba(0,191,255,0.08)] border-l-2 border-[#00BFFF]' : 'opacity-70 hover:opacity-100'}`}>
                    <div className="flex items-center gap-1.5 text-[9px] text-[rgba(243,244,246,0.4)] select-none">
                      <span>TIME: {log.timestamp}</span>
                      <span>|</span>
                      <span>TRACE: {log.trace_id}</span>
                    </div>
                    <div className="mt-1 flex items-start gap-1">
                      <span className={`${sevColor} shrink-0 uppercase w-12 font-bold`}>[{log.severity}]</span>
                      <span className="text-[rgba(57,255,20,0.8)] font-semibold shrink-0 font-telemetry uppercase text-[10px] mt-0.5">
                        [{log.service_name}]
                      </span>
                      <span className="text-[rgba(243,244,246,0.95)] break-all">{log.message}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={terminalBottomRef} />
            </div>

            {/* Playback Video Controls */}
            <div className="bg-[rgba(13,20,48,0.5)] border border-[rgba(0,191,255,0.1)] p-4 rounded-lg flex flex-col gap-3 shrink-0">
              
              {/* Telemetry Progress Info */}
              <div className="flex items-center justify-between text-[10px] font-telemetry uppercase text-[rgba(243,244,246,0.5)]">
                <span>TIME INDEX: <span className="text-[#00BFFF] font-code">{currentStepTime}</span></span>
                <span>STEP: <span className="text-[#00BFFF] font-code">{currentStep + 1} / {totalSteps}</span></span>
              </div>

              {/* Progress Scrubbing Bar */}
              <input
                type="range"
                min="0"
                max={totalSteps - 1}
                value={currentStep}
                onChange={e => setCurrentStep(parseInt(e.target.value))}
                className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-[#00BFFF]"
              />

              {/* Media buttons toolbar */}
              <div className="flex items-center justify-between mt-1">
                {/* Speed indicator select */}
                <div className="flex items-center gap-1 text-[9px] font-telemetry select-none">
                  <span className="text-gray-500 uppercase">SPEED</span>
                  {([1, 2, 5] as const).map(speed => (
                    <button
                      key={speed}
                      onClick={() => setPlaybackSpeed(speed)}
                      className={`px-1.5 py-0.5 rounded cursor-pointer border ${
                        playbackSpeed === speed
                          ? 'border-[#00BFFF] bg-[rgba(0,191,255,0.15)] text-[#00BFFF] font-bold'
                          : 'border-transparent text-gray-500 hover:text-white'
                      }`}
                    >
                      {speed}X
                    </button>
                  ))}
                </div>

                {/* Direct play controls */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentStep(0);
                    }}
                    title="Rewind to start"
                    className="p-1 border border-gray-800 rounded hover:border-[#00BFFF] hover:text-[#00BFFF] transition cursor-pointer text-gray-400"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setCurrentStep(prev => Math.max(0, prev - 1))}
                    title="Step backward"
                    className="p-1 border border-gray-800 rounded hover:border-[#00BFFF] hover:text-[#00BFFF] transition cursor-pointer text-gray-400"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className={`p-2.5 rounded-full border cursor-pointer transition ${
                      isPlaying 
                        ? 'border-[#FF8C00] bg-[rgba(255,140,0,0.15)] text-[#FF8C00] shadow-[0_0_10px_rgba(255,140,0,0.1)]' 
                        : 'border-[#39FF14] bg-[rgba(57,255,20,0.15)] text-[#39FF14] shadow-[0_0_10px_rgba(57,255,20,0.1)]'
                    }`}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={() => setCurrentStep(prev => Math.min(totalSteps - 1, prev + 1))}
                    title="Step forward"
                    className="p-1 border border-gray-800 rounded hover:border-[#00BFFF] hover:text-[#00BFFF] transition cursor-pointer text-gray-400"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentStep(totalSteps - 1);
                    }}
                    title="Fast forward to end"
                    className="p-1 border border-gray-800 rounded hover:border-[#00BFFF] hover:text-[#00BFFF] transition cursor-pointer text-gray-400"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span className="font-code text-[10px] text-[rgba(243,244,246,0.4)]">
                  {isPlaying ? 'PLAYING...' : 'HALTED'}
                </span>
              </div>

            </div>
          </div>
        </div>

        {/* Right Side: Service Command Map (React Flow service dependencies) */}
        <div className="lg:col-span-3 min-h-0 flex flex-col gap-4">
          <div className="glass-panel p-4 rounded-lg flex-1 min-h-0 flex flex-col gap-3 relative">
            
            <div className="flex items-center justify-between border-b border-[rgba(0,191,255,0.1)] pb-2 shrink-0 relative z-10">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#39FF14]" />
                <span className="font-telemetry font-bold text-xs uppercase tracking-wider text-white">
                  Distributed Service Command Map
                </span>
              </div>
              <span className="text-[9px] px-2 py-0.5 border border-[#39FF14] text-[#39FF14] uppercase font-telemetry rounded">
                Live Status Topology
              </span>
            </div>

            {/* React Flow Graph Area */}
            <div className="flex-1 bg-[rgba(5,8,22,0.65)] border border-[rgba(0,191,255,0.1)] rounded overflow-hidden relative">
              <ReactFlow
                nodes={dynamicTopology.nodes}
                edges={dynamicTopology.edges}
                nodeTypes={nodeTypes}
                fitView
                fitViewOptions={{ padding: 0.3 }}
                nodesDraggable={false}
                nodesConnectable={false}
                proOptions={{ hideAttribution: true }}
              >
                <Background color="rgba(0, 191, 255, 0.15)" gap={16} />
                <Controls className="!bg-[#0d1430] !border-[rgba(0,191,255,0.2)] !text-white" />
              </ReactFlow>

              {/* Float Legend details */}
              <div className="absolute bottom-3 left-3 bg-[#0d1430]/90 border border-[rgba(0,191,255,0.2)] rounded p-2.5 text-[9px] font-telemetry text-gray-400 flex flex-col gap-1 z-10 select-none">
                <span className="text-white uppercase font-bold border-b border-[rgba(0,191,255,0.1)] pb-1 mb-1">
                  Topology Index
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#39FF14] shadow-[0_0_5px_#39FF14]" />
                  <span>NOMINAL STATE</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF8C00] shadow-[0_0_5px_#FF8C00]" />
                  <span>DEGRADED / DELAYS</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF3B30] shadow-[0_0_5px_#FF3B30]" />
                  <span>OFFLINE / FAILURE CASCADE</span>
                </div>
              </div>
            </div>

            {/* Dynamic Status Dashboard banner */}
            <div className="bg-[rgba(13,20,48,0.5)] border border-[rgba(0,191,255,0.15)] p-3 rounded font-code text-[11px] shrink-0">
              <div className="flex items-center gap-2 text-white font-bold uppercase font-telemetry">
                <Zap className="w-3.5 h-3.5 text-[#39FF14]" />
                Propagation Analysis:
              </div>
              <p className="text-[rgba(243,244,246,0.7)] mt-1.5 text-xs">
                {currentStep < 2 ? (
                  "Initiating SRE timeline trace replay. All connection links nominal."
                ) : currentStep < 6 ? (
                  `Upstream dependency failure starting in [${incident.affected_services.slice(-1)}] sector. Connection latencies increasing.`
                ) : (
                  `Upstream timeout propagated to gateway boundary. Circuit breakers triggered on dependent api calls.`
                )}
              </p>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
