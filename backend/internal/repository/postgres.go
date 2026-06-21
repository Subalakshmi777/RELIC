package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"relic/internal/domain"

	"github.com/google/uuid"
	_ "github.com/lib/pq" // PostgreSQL driver
)

type PostgresRepository struct {
	db *sql.DB
}

// NewPostgresRepository creates a new instance of PostgresRepository.
func NewPostgresRepository(db *sql.DB) *PostgresRepository {
	return &PostgresRepository{db: db}
}

// ==========================================
// LogRepository Implementation
// ==========================================

func (r *PostgresRepository) Save(ctx context.Context, log *domain.Log) error {
	query := `
		INSERT INTO logs (id, timestamp, service_name, severity, trace_id, message, metadata, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`
	metadataBytes, err := json.Marshal(log.Metadata)
	if err != nil {
		metadataBytes = []byte("{}")
	}

	if log.ID == uuid.Nil {
		log.ID = uuid.New()
	}
	if log.CreatedAt.IsZero() {
		log.CreatedAt = time.Now()
	}

	_, err = r.db.ExecContext(ctx, query,
		log.ID,
		log.Timestamp,
		log.ServiceName,
		log.Severity,
		log.TraceID,
		log.Message,
		metadataBytes,
		log.CreatedAt,
	)
	return err
}

func (r *PostgresRepository) FindByTraceID(ctx context.Context, traceID string) ([]*domain.Log, error) {
	query := `
		SELECT id, timestamp, service_name, severity, trace_id, message, metadata, created_at
		FROM logs
		WHERE trace_id = $1
		ORDER BY timestamp ASC
	`
	rows, err := r.db.QueryContext(ctx, query, traceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var logs []*domain.Log
	for rows.Next() {
		var log domain.Log
		var metadataBytes []byte
		err := rows.Scan(
			&log.ID,
			&log.Timestamp,
			&log.ServiceName,
			&log.Severity,
			&log.TraceID,
			&log.Message,
			&metadataBytes,
			&log.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		log.Metadata = json.RawMessage(metadataBytes)
		logs = append(logs, &log)
	}
	return logs, nil
}

func (r *PostgresRepository) GetRecentLogs(ctx context.Context, limit int) ([]*domain.Log, error) {
	query := `
		SELECT id, timestamp, service_name, severity, trace_id, message, metadata, created_at
		FROM logs
		ORDER BY timestamp DESC
		LIMIT $1
	`
	rows, err := r.db.QueryContext(ctx, query, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var logs []*domain.Log
	for rows.Next() {
		var log domain.Log
		var metadataBytes []byte
		err := rows.Scan(
			&log.ID,
			&log.Timestamp,
			&log.ServiceName,
			&log.Severity,
			&log.TraceID,
			&log.Message,
			&metadataBytes,
			&log.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		log.Metadata = json.RawMessage(metadataBytes)
		logs = append(logs, &log)
	}
	return logs, nil
}

// ==========================================
// TraceRepository Implementation
// ==========================================

func (r *PostgresRepository) Save(ctx context.Context, trace *domain.Trace) error {
	query := `
		INSERT INTO traces (trace_id, span_id, parent_span_id, service_name, operation_name, start_time, duration_ms, status_code, status_message, attributes)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		ON CONFLICT (trace_id, span_id) DO UPDATE SET
			duration_ms = EXCLUDED.duration_ms,
			status_code = EXCLUDED.status_code,
			status_message = EXCLUDED.status_message,
			attributes = EXCLUDED.attributes
	`
	attrBytes, err := json.Marshal(trace.Attributes)
	if err != nil {
		attrBytes = []byte("{}")
	}

	_, err = r.db.ExecContext(ctx, query,
		trace.TraceID,
		trace.SpanID,
		trace.ParentSpanID,
		trace.ServiceName,
		trace.OperationName,
		trace.StartTime,
		trace.DurationMs,
		trace.StatusCode,
		trace.StatusMessage,
		attrBytes,
	)
	return err
}

func (r *PostgresRepository) FindByTraceID(ctx context.Context, traceID string) ([]*domain.Trace, error) {
	query := `
		SELECT trace_id, span_id, parent_span_id, service_name, operation_name, start_time, duration_ms, status_code, status_message, attributes
		FROM traces
		WHERE trace_id = $1
		ORDER BY start_time ASC
	`
	rows, err := r.db.QueryContext(ctx, query, traceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var traces []*domain.Trace
	for rows.Next() {
		var trace domain.Trace
		var attrBytes []byte
		err := rows.Scan(
			&trace.TraceID,
			&trace.SpanID,
			&trace.ParentSpanID,
			&trace.ServiceName,
			&trace.OperationName,
			&trace.StartTime,
			&trace.DurationMs,
			&trace.StatusCode,
			&trace.StatusMessage,
			&attrBytes,
		)
		if err != nil {
			return nil, err
		}
		trace.Attributes = json.RawMessage(attrBytes)
		traces = append(traces, &trace)
	}
	return traces, nil
}

func (r *PostgresRepository) GetDependencies(ctx context.Context) ([]*domain.ServiceDependency, error) {
	query := `
		SELECT 
			parent.service_name as parent_service, 
			child.service_name as child_service, 
			count(*) as call_count, 
			avg(child.duration_ms) as avg_duration_ms,
			sum(case when child.status_code = 'error' then 1 else 0 end) as error_count
		FROM traces child
		JOIN traces parent ON child.parent_span_id = parent.span_id AND child.trace_id = parent.trace_id
		GROUP BY parent.service_name, child.service_name
	`
	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var deps []*domain.ServiceDependency
	for rows.Next() {
		var dep domain.ServiceDependency
		err := rows.Scan(
			&dep.ParentService,
			&dep.ChildService,
			&dep.CallCount,
			&dep.AvgDurationMs,
			&dep.ErrorCount,
		)
		if err != nil {
			return nil, err
		}
		deps = append(deps, &dep)
	}
	return deps, nil
}

// ==========================================
// IncidentRepository Implementation
// ==========================================

func (r *PostgresRepository) Save(ctx context.Context, incident *domain.Incident) error {
	query := `
		INSERT INTO incidents (id, title, description, severity, status, root_cause_id, start_time, end_time, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
	`
	if incident.ID == uuid.Nil {
		incident.ID = uuid.New()
	}
	now := time.Now()
	if incident.CreatedAt.IsZero() {
		incident.CreatedAt = now
	}
	if incident.UpdatedAt.IsZero() {
		incident.UpdatedAt = now
	}

	_, err := r.db.ExecContext(ctx, query,
		incident.ID,
		incident.Title,
		incident.Description,
		incident.Severity,
		incident.Status,
		incident.RootCauseID,
		incident.StartTime,
		incident.EndTime,
		incident.CreatedAt,
		incident.UpdatedAt,
	)
	return err
}

func (r *PostgresRepository) FindByID(ctx context.Context, id uuid.UUID) (*domain.Incident, error) {
	query := `
		SELECT id, title, description, severity, status, root_cause_id, start_time, end_time, created_at, updated_at
		FROM incidents
		WHERE id = $1
	`
	row := r.db.QueryRowContext(ctx, query, id)
	var incident domain.Incident
	err := row.Scan(
		&incident.ID,
		&incident.Title,
		&incident.Description,
		&incident.Severity,
		&incident.Status,
		&incident.RootCauseID,
		&incident.StartTime,
		&incident.EndTime,
		&incident.CreatedAt,
		&incident.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf("incident not found: %w", err)
		}
		return nil, err
	}
	return &incident, nil
}

func (r *PostgresRepository) FindAll(ctx context.Context) ([]*domain.Incident, error) {
	query := `
		SELECT id, title, description, severity, status, root_cause_id, start_time, end_time, created_at, updated_at
		FROM incidents
		ORDER BY start_time DESC
	`
	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var incidents []*domain.Incident
	for rows.Next() {
		var incident domain.Incident
		err := rows.Scan(
			&incident.ID,
			&incident.Title,
			&incident.Description,
			&incident.Severity,
			&incident.Status,
			&incident.RootCauseID,
			&incident.StartTime,
			&incident.EndTime,
			&incident.CreatedAt,
			&incident.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		incidents = append(incidents, &incident)
	}
	return incidents, nil
}

func (r *PostgresRepository) Update(ctx context.Context, incident *domain.Incident) error {
	query := `
		UPDATE incidents
		SET title = $1, description = $2, severity = $3, status = $4, root_cause_id = $5, end_time = $6, updated_at = $7
		WHERE id = $8
	`
	incident.UpdatedAt = time.Now()
	_, err := r.db.ExecContext(ctx, query,
		incident.Title,
		incident.Description,
		incident.Severity,
		incident.Status,
		incident.RootCauseID,
		incident.EndTime,
		incident.UpdatedAt,
		incident.ID,
	)
	return err
}

func (r *PostgresRepository) GetEvents(ctx context.Context, incidentID uuid.UUID) ([]*domain.IncidentEvent, error) {
	query := `
		SELECT id, incident_id, timestamp, event_type, message, severity, service_name, metadata
		FROM incident_events
		WHERE incident_id = $1
		ORDER BY timestamp ASC
	`
	rows, err := r.db.QueryContext(ctx, query, incidentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var events []*domain.IncidentEvent
	for rows.Next() {
		var ev domain.IncidentEvent
		var metaBytes []byte
		err := rows.Scan(
			&ev.ID,
			&ev.IncidentID,
			&ev.Timestamp,
			&ev.EventType,
			&ev.Message,
			&ev.Severity,
			&ev.ServiceName,
			&metaBytes,
		)
		if err != nil {
			return nil, err
		}
		ev.Metadata = json.RawMessage(metaBytes)
		events = append(events, &ev)
	}
	return events, nil
}

func (r *PostgresRepository) SaveEvent(ctx context.Context, event *domain.IncidentEvent) error {
	query := `
		INSERT INTO incident_events (id, incident_id, timestamp, event_type, message, severity, service_name, metadata)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`
	if event.ID == uuid.Nil {
		event.ID = uuid.New()
	}
	metaBytes, err := json.Marshal(event.Metadata)
	if err != nil {
		metaBytes = []byte("{}")
	}

	_, err = r.db.ExecContext(ctx, query,
		event.ID,
		event.IncidentID,
		event.Timestamp,
		event.EventType,
		event.Message,
		event.Severity,
		event.ServiceName,
		metaBytes,
	)
	return err
}

// ==========================================
// PostmortemRepository Implementation
// ==========================================

func (r *PostgresRepository) Save(ctx context.Context, pm *domain.Postmortem) error {
	query := `
		INSERT INTO postmortems (id, incident_id, summary, root_cause, impact, fixes, prevention, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
	`
	if pm.ID == uuid.Nil {
		pm.ID = uuid.New()
	}
	now := time.Now()
	pm.CreatedAt = now
	pm.UpdatedAt = now

	_, err := r.db.ExecContext(ctx, query,
		pm.ID,
		pm.IncidentID,
		pm.Summary,
		pm.RootCause,
		pm.Impact,
		pm.Fixes,
		pm.Prevention,
		pm.CreatedAt,
		pm.UpdatedAt,
	)
	return err
}

func (r *PostgresRepository) FindByIncidentID(ctx context.Context, incidentID uuid.UUID) (*domain.Postmortem, error) {
	query := `
		SELECT id, incident_id, summary, root_cause, impact, fixes, prevention, created_at, updated_at
		FROM postmortems
		WHERE incident_id = $1
	`
	row := r.db.QueryRowContext(ctx, query, incidentID)
	var pm domain.Postmortem
	err := row.Scan(
		&pm.ID,
		&pm.IncidentID,
		&pm.Summary,
		&pm.RootCause,
		&pm.Impact,
		&pm.Fixes,
		&pm.Prevention,
		&pm.CreatedAt,
		&pm.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf("postmortem not found: %w", err)
		}
		return nil, err
	}
	return &pm, nil
}

func (r *PostgresRepository) Update(ctx context.Context, pm *domain.Postmortem) error {
	query := `
		UPDATE postmortems
		SET summary = $1, root_cause = $2, impact = $3, fixes = $4, prevention = $5, updated_at = $6
		WHERE id = $7
	`
	pm.UpdatedAt = time.Now()
	_, err := r.db.ExecContext(ctx, query,
		pm.Summary,
		pm.RootCause,
		pm.Impact,
		pm.Fixes,
		pm.Prevention,
		pm.UpdatedAt,
		pm.ID,
	)
	return err
}

// ==========================================
// AlertRepository Implementation
// ==========================================

func (r *PostgresRepository) Save(ctx context.Context, alert *domain.Alert) error {
	query := `
		INSERT INTO alerts (id, incident_id, title, message, severity, service_name, status, created_at, resolved_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
	`
	if alert.ID == uuid.Nil {
		alert.ID = uuid.New()
	}
	if alert.CreatedAt.IsZero() {
		alert.CreatedAt = time.Now()
	}

	_, err := r.db.ExecContext(ctx, query,
		alert.ID,
		alert.IncidentID,
		alert.Title,
		alert.Message,
		alert.Severity,
		alert.ServiceName,
		alert.Status,
		alert.CreatedAt,
		alert.ResolvedAt,
	)
	return err
}

func (r *PostgresRepository) FindByID(ctx context.Context, id uuid.UUID) (*domain.Alert, error) {
	query := `
		SELECT id, incident_id, title, message, severity, service_name, status, created_at, resolved_at
		FROM alerts
		WHERE id = $1
	`
	row := r.db.QueryRowContext(ctx, query, id)
	var alert domain.Alert
	err := row.Scan(
		&alert.ID,
		&alert.IncidentID,
		&alert.Title,
		&alert.Message,
		&alert.Severity,
		&alert.ServiceName,
		&alert.Status,
		&alert.CreatedAt,
		&alert.ResolvedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf("alert not found: %w", err)
		}
		return nil, err
	}
	return &alert, nil
}

func (r *PostgresRepository) FindActive(ctx context.Context) ([]*domain.Alert, error) {
	query := `
		SELECT id, incident_id, title, message, severity, service_name, status, created_at, resolved_at
		FROM alerts
		WHERE status = 'firing'
		ORDER BY created_at DESC
	`
	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var alerts []*domain.Alert
	for rows.Next() {
		var alert domain.Alert
		err := rows.Scan(
			&alert.ID,
			&alert.IncidentID,
			&alert.Title,
			&alert.Message,
			&alert.Severity,
			&alert.ServiceName,
			&alert.Status,
			&alert.CreatedAt,
			&alert.ResolvedAt,
		)
		if err != nil {
			return nil, err
		}
		alerts = append(alerts, &alert)
	}
	return alerts, nil
}

func (r *PostgresRepository) Update(ctx context.Context, alert *domain.Alert) error {
	query := `
		UPDATE alerts
		SET incident_id = $1, status = $2, resolved_at = $3
		WHERE id = $4
	`
	_, err := r.db.ExecContext(ctx, query,
		alert.IncidentID,
		alert.Status,
		alert.ResolvedAt,
		alert.ID,
	)
	return err
}

// ==========================================
// ServiceRepository Implementation
// ==========================================

func (r *PostgresRepository) Save(ctx context.Context, service *domain.Service) error {
	query := `
		INSERT INTO services (id, name, type, status, last_seen, created_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (name) DO UPDATE SET
			status = EXCLUDED.status,
			last_seen = EXCLUDED.last_seen
	`
	if service.ID == uuid.Nil {
		service.ID = uuid.New()
	}
	if service.CreatedAt.IsZero() {
		service.CreatedAt = time.Now()
	}
	if service.LastSeen.IsZero() {
		service.LastSeen = time.Now()
	}

	_, err := r.db.ExecContext(ctx, query,
		service.ID,
		service.Name,
		service.Type,
		service.Status,
		service.LastSeen,
		service.CreatedAt,
	)
	return err
}

func (r *PostgresRepository) FindByName(ctx context.Context, name string) (*domain.Service, error) {
	query := `
		SELECT id, name, type, status, last_seen, created_at
		FROM services
		WHERE name = $1
	`
	row := r.db.QueryRowContext(ctx, query, name)
	var svc domain.Service
	err := row.Scan(
		&svc.ID,
		&svc.Name,
		&svc.Type,
		&svc.Status,
		&svc.LastSeen,
		&svc.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf("service not found: %w", err)
		}
		return nil, err
	}
	return &svc, nil
}

func (r *PostgresRepository) FindAll(ctx context.Context) ([]*domain.Service, error) {
	query := `
		SELECT id, name, type, status, last_seen, created_at
		FROM services
		ORDER BY name ASC
	`
	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var svcs []*domain.Service
	for rows.Next() {
		var svc domain.Service
		err := rows.Scan(
			&svc.ID,
			&svc.Name,
			&svc.Type,
			&svc.Status,
			&svc.LastSeen,
			&svc.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		svcs = append(svcs, &svc)
	}
	return svcs, nil
}

func (r *PostgresRepository) Update(ctx context.Context, service *domain.Service) error {
	query := `
		UPDATE services
		SET status = $1, last_seen = $2
		WHERE id = $3
	`
	_, err := r.db.ExecContext(ctx, query,
		service.Status,
		service.LastSeen,
		service.ID,
	)
	return err
}
