package domain

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

// User represents a system operator or SRE.
type User struct {
	ID           uuid.UUID `json:"id"`
	Username     string    `json:"username"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	Role         string    `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
}

// Service represents a monitored microservice.
type Service struct {
	ID        uuid.UUID `json:"id"`
	Name      string    `json:"name"`
	Type      string    `json:"type"`
	Status    string    `json:"status"` // "online", "degraded", "offline"
	LastSeen  time.Time `json:"last_seen"`
	CreatedAt time.Time `json:"created_at"`
}

// Log represents a structured JSON log entry emitted by a service.
type Log struct {
	ID          uuid.UUID       `json:"id"`
	Timestamp   time.Time       `json:"timestamp"`
	ServiceName string          `json:"service_name"`
	Severity    string          `json:"severity"` // "DEBUG", "INFO", "WARN", "ERROR", "FATAL"
	TraceID     string          `json:"trace_id,omitempty"`
	Message     string          `json:"message"`
	Metadata    json.RawMessage `json:"metadata,omitempty"` // jsonb
	CreatedAt   time.Time       `json:"created_at"`
}

// Trace represents an OpenTelemetry trace span.
type Trace struct {
	TraceID       string          `json:"trace_id"`
	SpanID        string          `json:"span_id"`
	ParentSpanID  string          `json:"parent_span_id,omitempty"`
	ServiceName   string          `json:"service_name"`
	OperationName string          `json:"operation_name"`
	StartTime     time.Time       `json:"start_time"`
	DurationMs    float64         `json:"duration_ms"`
	StatusCode    string          `json:"status_code"` // "unset", "ok", "error"
	StatusMessage string          `json:"status_message,omitempty"`
	Attributes    json.RawMessage `json:"attributes,omitempty"` // jsonb
}

// Incident represents a system-wide incident.
type Incident struct {
	ID          uuid.UUID  `json:"id"`
	Title       string     `json:"title"`
	Description string     `json:"description"`
	Severity    string     `json:"severity"` // "low", "medium", "high", "critical"
	Status      string     `json:"status"`   // "active", "mitigated", "resolved"
	RootCauseID *uuid.UUID `json:"root_cause_id,omitempty"`
	StartTime   time.Time  `json:"start_time"`
	EndTime     *time.Time `json:"end_time,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

// IncidentEvent represents key system events reconstructed for an incident.
type IncidentEvent struct {
	ID          uuid.UUID       `json:"id"`
	IncidentID  uuid.UUID       `json:"incident_id"`
	Timestamp   time.Time       `json:"timestamp"`
	EventType   string          `json:"event_type"` // "log", "alert", "state_change"
	Message     string          `json:"message"`
	Severity    string          `json:"severity"`
	ServiceName string          `json:"service_name"`
	Metadata    json.RawMessage `json:"metadata,omitempty"`
}

// Postmortem represents an AI-generated incident postmortem.
type Postmortem struct {
	ID         uuid.UUID `json:"id"`
	IncidentID uuid.UUID `json:"incident_id"`
	Summary    string    `json:"summary"`
	RootCause  string    `json:"root_cause"`
	Impact     string    `json:"impact"`
	Fixes      string    `json:"fixes"`
	Prevention string    `json:"prevention"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

// Alert represents a triggered threshold alert.
type Alert struct {
	ID          uuid.UUID  `json:"id"`
	IncidentID  *uuid.UUID `json:"incident_id,omitempty"`
	Title       string     `json:"title"`
	Message     string     `json:"message"`
	Severity    string     `json:"severity"` // "warning", "critical"
	ServiceName string     `json:"service_name"`
	Status      string     `json:"status"` // "firing", "resolved"
	CreatedAt   time.Time  `json:"created_at"`
	ResolvedAt  *time.Time `json:"resolved_at,omitempty"`
}
