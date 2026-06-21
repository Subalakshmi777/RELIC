import { Node, Edge } from 'reactflow';

export interface MockLog {
  id: string;
  timestamp: string;
  service_name: string;
  severity: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
  trace_id: string;
  message: string;
  metadata?: Record<string, any>;
}

export interface MockIncidentEvent {
  id: string;
  timestamp: string;
  event_type: 'log' | 'alert' | 'state_change';
  message: string;
  severity: 'info' | 'warning' | 'critical';
  service_name: string;
}

export interface MockIncident {
  id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'active' | 'mitigated' | 'resolved';
  start_time: string;
  end_time?: string;
  root_cause: string;
  affected_services: string[];
  timeline: MockIncidentEvent[];
  logs: MockLog[];
  topology: {
    nodes: Node[];
    edges: Edge[];
  };
  postmortem: {
    summary: string;
    root_cause: string;
    impact: string;
    fixes: string;
    prevention: string;
  };
}

export const mockIncidents: MockIncident[] = [
  {
    id: "inc-1",
    title: "Auth DB Pool Exhaustion",
    description: "Database connection pool exhaustion on postgres-auth service causing cascaded timeouts on gateway-api.",
    severity: "critical",
    status: "resolved",
    start_time: "2026-06-21T08:12:00Z",
    end_time: "2026-06-21T08:45:00Z",
    root_cause: "postgres-auth max_connections (100) exceeded due to unindexed queries on user token lookups under load.",
    affected_services: ["gateway-api", "auth-service", "postgres-auth"],
    timeline: [
      {
        id: "ev-1-1",
        timestamp: "2026-06-21T08:12:00Z",
        event_type: "state_change",
        message: "Incident DECLARED: Auth DB Pool Exhaustion detected by telemetry.",
        severity: "critical",
        service_name: "system"
      },
      {
        id: "ev-1-2",
        timestamp: "2026-06-21T08:13:10Z",
        event_type: "log",
        message: "DB connection pool utilization reached 98% (98/100 connections in use)",
        severity: "warning",
        service_name: "auth-service"
      },
      {
        id: "ev-1-3",
        timestamp: "2026-06-21T08:14:15Z",
        event_type: "alert",
        message: "ALERT: postgres-auth connection threshold > 95% (FIRING)",
        severity: "critical",
        service_name: "postgres-auth"
      },
      {
        id: "ev-1-4",
        timestamp: "2026-06-21T08:15:30Z",
        event_type: "log",
        message: "pq: remaining connection slots are reserved for non-replication superuser connections",
        severity: "FATAL",
        service_name: "auth-service"
      },
      {
        id: "ev-1-5",
        timestamp: "2026-06-21T08:16:00Z",
        event_type: "alert",
        message: "ALERT: auth-service login failure rate > 12% (FIRING)",
        severity: "critical",
        service_name: "auth-service"
      },
      {
        id: "ev-1-6",
        timestamp: "2026-06-21T08:17:45Z",
        event_type: "log",
        message: "HTTP 504 gateway timeout calling /api/v1/auth/verify",
        severity: "ERROR",
        service_name: "gateway-api"
      },
      {
        id: "ev-1-7",
        timestamp: "2026-06-21T08:25:00Z",
        event_type: "state_change",
        message: "Mitigation: Traffic throttled on gateway-api. Circuit breaker opened for auth-service.",
        severity: "warning",
        service_name: "system"
      },
      {
        id: "ev-1-8",
        timestamp: "2026-06-21T08:45:00Z",
        event_type: "state_change",
        message: "Incident RESOLVED: postgres-auth restarted, connection pool limit increased to 300, indexing applied.",
        severity: "info",
        service_name: "system"
      }
    ],
    logs: [
      { id: "log-1-1", timestamp: "08:12:00", service_name: "gateway-api", severity: "INFO", trace_id: "tr-auth-901", message: "GET /api/v1/user/profile - status 200 (15ms)" },
      { id: "log-1-2", timestamp: "08:13:10", service_name: "auth-service", severity: "WARN", trace_id: "tr-auth-902", message: "Database connection pool utilization high (98%)" },
      { id: "log-1-3", timestamp: "08:14:15", service_name: "postgres-auth", severity: "WARN", trace_id: "tr-auth-903", message: "Active clients count: 98 (max configured: 100)" },
      { id: "log-1-4", timestamp: "08:15:30", service_name: "auth-service", severity: "FATAL", trace_id: "tr-auth-904", message: "pq: remaining connection slots are reserved for non-replication superuser connections" },
      { id: "log-1-5", timestamp: "08:16:02", service_name: "auth-service", severity: "ERROR", trace_id: "tr-auth-905", message: "Failed to authenticate session: database pool exhausted" },
      { id: "log-1-6", timestamp: "08:16:40", service_name: "gateway-api", severity: "WARN", trace_id: "tr-auth-906", message: "Retrying auth verify call (attempt 1/3)" },
      { id: "log-1-7", timestamp: "08:17:45", service_name: "gateway-api", severity: "ERROR", trace_id: "tr-auth-906", message: "HTTP 504 gateway timeout calling /api/v1/auth/verify after 5000ms" },
      { id: "log-1-8", timestamp: "08:19:10", service_name: "gateway-api", severity: "WARN", trace_id: "tr-auth-907", message: "Circuit breaker opened for service [auth-service] - routing to failback cache" },
      { id: "log-1-9", timestamp: "08:25:00", service_name: "gateway-api", severity: "INFO", trace_id: "tr-auth-908", message: "Rate limit active: throttling user traffic down by 40%" },
      { id: "log-1-10", timestamp: "08:40:00", service_name: "postgres-auth", severity: "INFO", trace_id: "tr-auth-909", message: "Applying migrations: create index idx_tokens_user_id on auth_tokens(user_id)" },
      { id: "log-1-11", timestamp: "08:45:00", service_name: "auth-service", severity: "INFO", trace_id: "tr-auth-910", message: "Database connection re-established. Pool size: 300. Status: healthy" }
    ],
    topology: {
      nodes: [
        { id: 'gateway-api', type: 'customNode', position: { x: 250, y: 50 }, data: { label: 'gateway-api', status: 'online', type: 'gateway', latency: 15, errorRate: 0 } },
        { id: 'auth-service', type: 'customNode', position: { x: 100, y: 180 }, data: { label: 'auth-service', status: 'online', type: 'service', latency: 120, errorRate: 0 } },
        { id: 'postgres-auth', type: 'customNode', position: { x: 100, y: 310 }, data: { label: 'postgres-auth', status: 'online', type: 'database', latency: 8, errorRate: 0 } },
        { id: 'payment-service', type: 'customNode', position: { x: 400, y: 180 }, data: { label: 'payment-service', status: 'online', type: 'service', latency: 45, errorRate: 0 } }
      ],
      edges: [
        { id: 'e-gw-auth', source: 'gateway-api', target: 'auth-service', animated: true, style: { stroke: '#00BFFF' } },
        { id: 'e-auth-db', source: 'auth-service', target: 'postgres-auth', animated: true, style: { stroke: '#00BFFF' } },
        { id: 'e-gw-pay', source: 'gateway-api', target: 'payment-service', animated: true, style: { stroke: '#00BFFF' } }
      ]
    },
    postmortem: {
      summary: "Auth database pool exhausted causing cascading login timeouts across the entire platform.",
      root_cause: "High volume of user traffic led to CPU spikes on postgres-auth, caused by full-table scans. The lack of an index on auth_tokens(user_id) meant user lookups became exponentially slow, hogging connections until the pool was saturated.",
      impact: "18,400 user sessions failed to login between 08:12 and 08:45. Successful checkout operations dropped by 22% due to failed session validations.",
      fixes: "Indexed token tables, increased max postgres connections from 100 to 300, and integrated a Redis session cache as a fallback.",
      prevention: "Add query indexing tests to the CI/CD pipeline, and establish database pool health triggers to auto-scale microservices replicas."
    }
  },
  {
    id: "inc-2",
    title: "Stripe API Latency Spike",
    description: "Third-party payment processor Stripe experiencing high API response latency, blocking payment checkouts.",
    severity: "high",
    status: "active",
    start_time: "2026-06-21T09:05:00Z",
    root_cause: "Stripe US-East region API degradation. Retries on payment-service compounded the outbound HTTP connections queue.",
    affected_services: ["gateway-api", "payment-service", "stripe-api"],
    timeline: [
      {
        id: "ev-2-1",
        timestamp: "2026-06-21T09:05:00Z",
        event_type: "state_change",
        message: "Incident DECLARED: Stripe API Latency Spike.",
        severity: "warning",
        service_name: "system"
      },
      {
        id: "ev-2-2",
        timestamp: "2026-06-21T09:06:10Z",
        event_type: "log",
        message: "POST api.stripe.com/v1/charges response took 8200ms",
        severity: "warning",
        service_name: "payment-service"
      },
      {
        id: "ev-2-3",
        timestamp: "2026-06-21T09:07:30Z",
        event_type: "alert",
        message: "ALERT: payment-service external request timeout (FIRING)",
        severity: "critical",
        service_name: "payment-service"
      },
      {
        id: "ev-2-4",
        timestamp: "2026-06-21T09:09:15Z",
        event_type: "log",
        message: "HTTP Client Timeout: context deadline exceeded during payment gateway call",
        severity: "ERROR",
        service_name: "payment-service"
      },
      {
        id: "ev-2-5",
        timestamp: "2026-06-21T09:10:00Z",
        event_type: "alert",
        message: "ALERT: checkout success rate below 90% (FIRING)",
        severity: "critical",
        service_name: "gateway-api"
      }
    ],
    logs: [
      { id: "log-2-1", timestamp: "09:05:00", service_name: "gateway-api", severity: "INFO", trace_id: "tr-pay-001", message: "POST /api/v1/checkout - initialized" },
      { id: "log-2-2", timestamp: "09:05:02", service_name: "payment-service", severity: "INFO", trace_id: "tr-pay-001", message: "Processing invoice transaction: $149.00" },
      { id: "log-2-3", timestamp: "09:06:10", service_name: "payment-service", severity: "WARN", trace_id: "tr-pay-001", message: "POST api.stripe.com/v1/charges response took 8200ms" },
      { id: "log-2-4", timestamp: "09:07:00", service_name: "gateway-api", severity: "WARN", trace_id: "tr-pay-002", message: "Slow checkout: 12400ms elapsed" },
      { id: "log-2-5", timestamp: "09:07:30", service_name: "payment-service", severity: "WARN", trace_id: "tr-pay-003", message: "Network socket retry logic triggered for api.stripe.com (attempt 1/3)" },
      { id: "log-2-6", timestamp: "09:09:15", service_name: "payment-service", severity: "ERROR", trace_id: "tr-pay-003", message: "HTTP Client Timeout: context deadline exceeded during Stripe API call" },
      { id: "log-2-7", timestamp: "09:10:00", service_name: "gateway-api", severity: "ERROR", trace_id: "tr-pay-003", message: "Checkout failure: HTTP 500 from payment-service" },
      { id: "log-2-8", timestamp: "09:12:10", service_name: "payment-service", severity: "INFO", trace_id: "tr-pay-004", message: "Engaging backup merchant gateway: Adyen" }
    ],
    topology: {
      nodes: [
        { id: 'gateway-api', type: 'customNode', position: { x: 250, y: 50 }, data: { label: 'gateway-api', status: 'online', type: 'gateway', latency: 45, errorRate: 0.1 } },
        { id: 'auth-service', type: 'customNode', position: { x: 100, y: 180 }, data: { label: 'auth-service', status: 'online', type: 'service', latency: 15, errorRate: 0 } },
        { id: 'payment-service', type: 'customNode', position: { x: 400, y: 180 }, data: { label: 'payment-service', status: 'degraded', type: 'service', latency: 8500, errorRate: 0.35 } },
        { id: 'stripe-api', type: 'customNode', position: { x: 400, y: 310 }, data: { label: 'stripe-api', status: 'offline', type: 'thirdparty', latency: 15000, errorRate: 1.0 } }
      ],
      edges: [
        { id: 'e-gw-auth', source: 'gateway-api', target: 'auth-service', animated: true, style: { stroke: '#00BFFF' } },
        { id: 'e-gw-pay', source: 'gateway-api', target: 'payment-service', animated: true, style: { stroke: '#FF3B30', strokeWidth: 2 } },
        { id: 'e-pay-stripe', source: 'payment-service', target: 'stripe-api', animated: true, style: { stroke: '#FF3B30', strokeWidth: 3 } }
      ]
    },
    postmortem: {
      summary: "Stripe API latency degradation in us-east-1 causing purchase bottlenecks.",
      root_cause: "Outgoing payment HTTP client pools were filled waiting for Stripe to respond. Lack of tight request timeout settings caused payment threads to hang indefinitely.",
      impact: "74 transaction checkouts failed; average cart abandon rate increased to 45% during the incident window.",
      fixes: "Integrated Adyen dynamic failover routing, and shortened Stripe HTTP Client timeout to 3000ms.",
      prevention: "Implement circuit breaker fallback to mock offline orders, and schedule third-party health checkers to toggle gateway providers."
    }
  }
];

export const mockGeneralLogs: MockLog[] = [
  { id: "g-1", timestamp: "09:14:00", service_name: "gateway-api", severity: "INFO", trace_id: "tr-980", message: "GET /metrics - status 200 (8ms)" },
  { id: "g-2", timestamp: "09:14:02", service_name: "auth-service", severity: "INFO", trace_id: "tr-981", message: "Session validated for user_id=usr-f818" },
  { id: "g-3", timestamp: "09:14:05", service_name: "order-service", severity: "INFO", trace_id: "tr-982", message: "Created temporary draft order order_id=ord-2212" },
  { id: "g-4", timestamp: "09:14:10", service_name: "notification-service", severity: "DEBUG", trace_id: "tr-983", message: "Dispatching websocket push for user usr-f818" },
  { id: "g-5", timestamp: "09:14:15", service_name: "payment-service", severity: "INFO", trace_id: "tr-pay-005", message: "Processing card verification from client IP 192.168.1.45" },
  { id: "g-6", timestamp: "09:14:16", service_name: "stripe-api", severity: "WARN", trace_id: "tr-pay-005", message: "Stripe API gateway responder ping: 4500ms" },
  { id: "g-7", timestamp: "09:14:20", service_name: "payment-service", severity: "WARN", trace_id: "tr-pay-005", message: "Transaction delayed. Requeuing payment payload." },
  { id: "g-8", timestamp: "09:14:22", service_name: "gateway-api", severity: "ERROR", trace_id: "tr-984", message: "HTTP 500 POST /api/v1/checkout - payment failed" },
  { id: "g-9", timestamp: "09:14:25", service_name: "notification-service", severity: "ERROR", trace_id: "tr-985", message: "Email delivery failed: smtp.sendgrid.net server unavailable" }
];
