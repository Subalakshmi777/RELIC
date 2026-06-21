'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { mockIncidents, MockIncident, MockLog, mockGeneralLogs, MockIncidentEvent } from './mockData';

interface TelemetryContextType {
  systemMode: 'simulation' | 'live';
  setSystemMode: (mode: 'simulation' | 'live') => void;
  incidents: MockIncident[];
  activeIncidentId: string | null;
  setActiveIncidentId: (id: string | null) => void;
  liveLogs: MockLog[];
  setLiveLogs: React.Dispatch<React.SetStateAction<MockLog[]>>;
  liveAlerts: any[];
  systemHealth: {
    gateway: 'online' | 'degraded' | 'offline';
    auth: 'online' | 'degraded' | 'offline';
    payment: 'online' | 'degraded' | 'offline';
    db: 'online' | 'degraded' | 'offline';
  };
  resolveIncident: (id: string) => void;
  declareIncident: (title: string, desc: string, severity: 'low' | 'medium' | 'high' | 'critical') => void;
}

const TelemetryContext = createContext<TelemetryContextType | undefined>(undefined);

export function TelemetryProvider({ children }: { children: React.ReactNode }) {
  const [systemMode, setSystemMode] = useState<'simulation' | 'live'>('simulation');
  const [incidents, setIncidents] = useState<MockIncident[]>(mockIncidents);
  const [activeIncidentId, setActiveIncidentId] = useState<string | null>("inc-1");
  const [liveLogs, setLiveLogs] = useState<MockLog[]>(mockGeneralLogs);
  const [liveAlerts, setLiveAlerts] = useState<any[]>([]);
  const [systemHealth, setSystemHealth] = useState({
    gateway: 'online' as const,
    auth: 'online' as const,
    payment: 'online' as const,
    db: 'online' as const
  });

  const wsRef = useRef<WebSocket | null>(null);

  // 1. Simulation Mode - Live Telemetry Generator
  useEffect(() => {
    if (systemMode !== 'simulation') return;

    // Periodically feed mock logs
    const interval = setInterval(() => {
      const services = ['gateway-api', 'auth-service', 'payment-service', 'order-service', 'notification-service'];
      const severities = ['INFO', 'INFO', 'INFO', 'WARN', 'INFO'] as const;
      const messages = [
        "GET /api/v1/health - status 200 (4ms)",
        "Session token refreshed successfully",
        "Cache hit for product catalog metadata",
        "Slow DB query detected: select * from transactions where status = 'pending'",
        "Notification dispatched: ORDER_SHIPPED email sent",
        "GET /api/v1/products - status 200 (12ms)",
        "Inbound web request processed: user_id=usr-9102"
      ];

      const randomIdx = Math.floor(Math.random() * messages.length);
      const randomSvc = services[Math.floor(Math.random() * services.length)];
      const randomSev = severities[Math.floor(Math.random() * severities.length)];

      const newLog: MockLog = {
        id: `gen-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date().toLocaleTimeString(),
        service_name: randomSvc,
        severity: randomSev,
        trace_id: `tr-${Math.floor(Math.random() * 900 + 100)}`,
        message: messages[randomIdx]
      };

      setLiveLogs(prev => [newLog, ...prev.slice(0, 49)]);
    }, 2500);

    return () => clearInterval(interval);
  }, [systemMode]);

  // Adjust health status based on incidents active in state
  useEffect(() => {
    const active = incidents.filter(i => i.status === 'active');
    const newHealth = {
      gateway: 'online' as const,
      auth: 'online' as const,
      payment: 'online' as const,
      db: 'online' as const
    };

    active.forEach(inc => {
      if (inc.id === 'inc-1') {
        newHealth.auth = 'degraded';
        newHealth.db = 'offline';
        newHealth.gateway = 'degraded';
      }
      if (inc.id === 'inc-2') {
        newHealth.payment = 'degraded';
      }
    });

    setSystemHealth(newHealth);
  }, [incidents]);

  // 2. Live Server Mode - WebSockets
  useEffect(() => {
    if (systemMode !== 'live') {
      if (wsRef.current) {
        wsRef.current.close();
      }
      return;
    }

    const connectWS = () => {
      const socket = new WebSocket('ws://localhost:8080/api/v1/ws');
      wsRef.current = socket;

      socket.onopen = () => {
        console.log('Connected to RELIC Go WebSocket API');
      };

      socket.onmessage = (event) => {
        try {
          const raw = JSON.parse(event.data);
          if (raw.type === 'log') {
            const l = raw.data as MockLog;
            // Format timestamp for display
            l.timestamp = new Date(l.timestamp).toLocaleTimeString();
            setLiveLogs(prev => [l, ...prev.slice(0, 49)]);
          } else if (raw.type === 'alert') {
            setLiveAlerts(prev => [raw.data, ...prev]);
          } else if (raw.type === 'incident') {
            // Update incident from server
            const serverInc = raw.data;
            setIncidents(prev => {
              const idx = prev.findIndex(i => i.id === serverInc.id);
              if (idx > -1) {
                const copy = [...prev];
                copy[idx] = { ...copy[idx], ...serverInc };
                return copy;
              } else {
                return [serverInc, ...prev];
              }
            });
          }
        } catch (e) {
          console.error("Failed to parse websocket message:", e);
        }
      };

      socket.onerror = (e) => {
        console.error('WebSocket error:', e);
      };

      socket.onclose = () => {
        console.log('Disconnected from Go Server. Retrying in 5s...');
        setTimeout(() => {
          if (systemMode === 'live') connectWS();
        }, 5000);
      };
    };

    // Load initial incidents from server
    fetch('http://localhost:8080/api/v1/incidents')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          // Format server data to match MockIncident structure
          const formatted = data.map((item: any) => ({
            id: item.id,
            title: item.title,
            description: item.description,
            severity: item.severity,
            status: item.status,
            start_time: item.start_time,
            end_time: item.end_time || undefined,
            root_cause: item.root_cause || "Analyzing...",
            affected_services: item.affected_services || ["auth-service"],
            timeline: [], // Populated on incident page
            logs: [],
            topology: mockIncidents[0].topology, // Fallback layout
            postmortem: mockIncidents[0].postmortem
          }));
          setIncidents(formatted);
        }
      })
      .catch(err => console.warn("Failed fetching incidents from REST API (offline fallback):", err));

    connectWS();

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [systemMode]);

  // Handle actions
  const resolveIncident = (id: string) => {
    if (systemMode === 'live') {
      fetch(`http://localhost:8080/api/v1/incidents/${id}/resolve`, { method: 'POST' })
        .catch(err => console.error("Failed to resolve incident on server:", err));
    } else {
      setIncidents(prev =>
        prev.map(i => (i.id === id ? { ...i, status: 'resolved', end_time: new Date().toISOString() } : i))
      );
    }
  };

  const declareIncident = (title: string, desc: string, severity: 'low' | 'medium' | 'high' | 'critical') => {
    const id = `inc-${Date.now().toString().slice(-4)}`;
    const newInc: MockIncident = {
      id,
      title,
      description: desc,
      severity,
      status: 'active',
      start_time: new Date().toISOString(),
      root_cause: "Under investigation by SRE Core",
      affected_services: ["gateway-api"],
      timeline: [
        {
          id: `ev-${id}-1`,
          timestamp: new Date().toISOString(),
          event_type: 'state_change',
          message: `Incident declared: ${title}`,
          severity: severity === 'critical' ? 'critical' : 'warning',
          service_name: 'system'
        }
      ],
      logs: [],
      topology: mockIncidents[0].topology,
      postmortem: {
        summary: "Pending investigation",
        root_cause: "Pending log ingestion",
        impact: "Pending blast radius check",
        fixes: "Pending engineering resolution",
        prevention: "Pending postmortem review"
      }
    };

    if (systemMode === 'live') {
      fetch('http://localhost:8080/api/v1/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description: desc, severity })
      }).catch(err => console.error("Failed to declare incident on server:", err));
    } else {
      setIncidents(prev => [newInc, ...prev]);
    }
  };

  return (
    <TelemetryContext.Provider
      value={{
        systemMode,
        setSystemMode,
        incidents,
        activeIncidentId,
        setActiveIncidentId,
        liveLogs,
        setLiveLogs,
        liveAlerts,
        systemHealth,
        resolveIncident,
        declareIncident
      }}
    >
      {children}
    </TelemetryContext.Provider>
  );
}

export function useTelemetry() {
  const context = useContext(TelemetryContext);
  if (!context) {
    throw new Error('useTelemetry must be used within a TelemetryProvider');
  }
  return context;
}
