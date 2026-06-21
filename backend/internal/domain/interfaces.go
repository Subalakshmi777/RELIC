package domain

import (
	"context"

	"github.com/google/uuid"
)

// LogRepository defines database operations for Logs.
type LogRepository interface {
	Save(ctx context.Context, log *Log) error
	FindByTraceID(ctx context.Context, traceID string) ([]*Log, error)
	GetRecentLogs(ctx context.Context, limit int) ([]*Log, error)
}

// TraceRepository defines database operations for Traces.
type TraceRepository interface {
	Save(ctx context.Context, trace *Trace) error
	FindByTraceID(ctx context.Context, traceID string) ([]*Trace, error)
	GetDependencies(ctx context.Context) ([]*ServiceDependency, error)
}

// ServiceDependency represents a connection between two services.
type ServiceDependency struct {
	ParentService string  `json:"parent_service"`
	ChildService  string  `json:"child_service"`
	CallCount     int     `json:"call_count"`
	AvgDurationMs float64 `json:"avg_duration_ms"`
	ErrorCount    int     `json:"error_count"`
}

// IncidentRepository defines database operations for Incidents.
type IncidentRepository interface {
	Save(ctx context.Context, incident *Incident) error
	FindByID(ctx context.Context, id uuid.UUID) (*Incident, error)
	FindAll(ctx context.Context) ([]*Incident, error)
	Update(ctx context.Context, incident *Incident) error
	GetEvents(ctx context.Context, incidentID uuid.UUID) ([]*IncidentEvent, error)
	SaveEvent(ctx context.Context, event *IncidentEvent) error
}

// PostmortemRepository defines database operations for Postmortems.
type PostmortemRepository interface {
	Save(ctx context.Context, postmortem *Postmortem) error
	FindByIncidentID(ctx context.Context, incidentID uuid.UUID) (*Postmortem, error)
	Update(ctx context.Context, postmortem *Postmortem) error
}

// AlertRepository defines database operations for Alerts.
type AlertRepository interface {
	Save(ctx context.Context, alert *Alert) error
	FindByID(ctx context.Context, id uuid.UUID) (*Alert, error)
	FindActive(ctx context.Context) ([]*Alert, error)
	Update(ctx context.Context, alert *Alert) error
}

// ServiceRepository defines database operations for Service listings.
type ServiceRepository interface {
	Save(ctx context.Context, service *Service) error
	FindByName(ctx context.Context, name string) (*Service, error)
	FindAll(ctx context.Context) ([]*Service, error)
	Update(ctx context.Context, service *Service) error
}

// LogUsecase defines business logic for Logs.
type LogUsecase interface {
	IngestLog(ctx context.Context, log *Log) error
	GetRecentLogs(ctx context.Context, limit int) ([]*Log, error)
}

// TraceUsecase defines business logic for Traces.
type TraceUsecase interface {
	IngestTrace(ctx context.Context, trace *Trace) error
	GetTraceTree(ctx context.Context, traceID string) ([]*Trace, error)
	GetServiceMap(ctx context.Context) ([]*ServiceDependency, error)
}

// IncidentUsecase defines business logic for Incidents.
type IncidentUsecase interface {
	CreateIncident(ctx context.Context, title, desc, severity string) (*Incident, error)
	GetIncident(ctx context.Context, id uuid.UUID) (*Incident, error)
	ListIncidents(ctx context.Context) ([]*Incident, error)
	GetTimeline(ctx context.Context, id uuid.UUID) ([]*IncidentEvent, error)
	AddEvent(ctx context.Context, incidentID uuid.UUID, eventType, message, severity, service string, metadata map[string]interface{}) error
	ResolveIncident(ctx context.Context, id uuid.UUID) error
}

// PostmortemUsecase defines business logic for generating postmortems.
type PostmortemUsecase interface {
	Generate(ctx context.Context, incidentID uuid.UUID) (*Postmortem, error)
	GetByIncidentID(ctx context.Context, incidentID uuid.UUID) (*Postmortem, error)
}
