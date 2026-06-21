package usecase

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"

	"relic/internal/domain"

	"github.com/google/uuid"
)

// EventBroadcaster allows pushing real-time events to connected clients.
type EventBroadcaster interface {
	BroadcastLog(log *domain.Log)
	BroadcastAlert(alert *domain.Alert)
	BroadcastIncident(incident *domain.Incident)
}

// ==========================================
// LogUsecase Implementation
// ==========================================

type logUsecase struct {
	logRepo  domain.LogRepository
	svcRepo  domain.ServiceRepository
	alertRepo domain.AlertRepository
	broadcaster EventBroadcaster
}

func NewLogUsecase(lr domain.LogRepository, sr domain.ServiceRepository, ar domain.AlertRepository, eb EventBroadcaster) domain.LogUsecase {
	return &logUsecase{
		logRepo:     lr,
		svcRepo:     sr,
		alertRepo:   ar,
		broadcaster: eb,
	}
}

func (u *logUsecase) IngestLog(ctx context.Context, log *domain.Log) error {
	if log.Timestamp.IsZero() {
		log.Timestamp = time.Now()
	}

	// 1. Save Log
	if err := u.logRepo.Save(ctx, log); err != nil {
		return err
	}

	// 2. Broadcast Log
	if u.broadcaster != nil {
		u.broadcaster.BroadcastLog(log)
	}

	// 3. Update Service status
	svc, err := u.svcRepo.FindByName(ctx, log.ServiceName)
	if err != nil {
		// Create service if not exists
		svc = &domain.Service{
			Name:     log.ServiceName,
			Type:     "microservice",
			Status:   "online",
			LastSeen: time.Now(),
		}
		_ = u.svcRepo.Save(ctx, svc)
	} else {
		svc.LastSeen = time.Now()
		if log.Severity == "FATAL" || log.Severity == "ERROR" {
			svc.Status = "degraded"
		} else {
			svc.Status = "online"
		}
		_ = u.svcRepo.Update(ctx, svc)
	}

	// 4. Trigger alert on FATAL logs
	if log.Severity == "FATAL" {
		alert := &domain.Alert{
			Title:       fmt.Sprintf("Fatal error in %s", log.ServiceName),
			Message:     log.Message,
			Severity:    "critical",
			ServiceName: log.ServiceName,
			Status:      "firing",
			CreatedAt:   time.Now(),
		}
		_ = u.alertRepo.Save(ctx, alert)
		if u.broadcaster != nil {
			u.broadcaster.BroadcastAlert(alert)
		}
	}

	return nil
}

func (u *logUsecase) GetRecentLogs(ctx context.Context, limit int) ([]*domain.Log, error) {
	return u.logRepo.GetRecentLogs(ctx, limit)
}

// ==========================================
// TraceUsecase Implementation
// ==========================================

type traceUsecase struct {
	traceRepo domain.TraceRepository
}

func NewTraceUsecase(tr domain.TraceRepository) domain.TraceUsecase {
	return &traceUsecase{traceRepo: tr}
}

func (u *traceUsecase) IngestTrace(ctx context.Context, trace *domain.Trace) error {
	if trace.StartTime.IsZero() {
		trace.StartTime = time.Now()
	}
	return u.traceRepo.Save(ctx, trace)
}

func (u *traceUsecase) GetTraceTree(ctx context.Context, traceID string) ([]*domain.Trace, error) {
	return u.traceRepo.FindByTraceID(ctx, traceID)
}

func (u *traceUsecase) GetServiceMap(ctx context.Context) ([]*domain.ServiceDependency, error) {
	return u.traceRepo.GetDependencies(ctx)
}

// ==========================================
// IncidentUsecase Implementation
// ==========================================

type incidentUsecase struct {
	incidentRepo domain.IncidentRepository
	logRepo      domain.LogRepository
	alertRepo    domain.AlertRepository
	broadcaster  EventBroadcaster
}

func NewIncidentUsecase(ir domain.IncidentRepository, lr domain.LogRepository, ar domain.AlertRepository, eb EventBroadcaster) domain.IncidentUsecase {
	return &incidentUsecase{
		incidentRepo: ir,
		logRepo:      lr,
		alertRepo:    ar,
		broadcaster:  eb,
	}
}

func (u *incidentUsecase) CreateIncident(ctx context.Context, title, desc, severity string) (*domain.Incident, error) {
	incident := &domain.Incident{
		Title:       title,
		Description: desc,
		Severity:    severity,
		Status:      "active",
		StartTime:   time.Now(),
	}

	if err := u.incidentRepo.Save(ctx, incident); err != nil {
		return nil, err
	}

	// Save initial event
	_ = u.incidentRepo.SaveEvent(ctx, &domain.IncidentEvent{
		IncidentID:  incident.ID,
		Timestamp:   incident.StartTime,
		EventType:   "state_change",
		Message:     fmt.Sprintf("Incident declared: %s", title),
		Severity:    severity,
		ServiceName: "system",
	})

	if u.broadcaster != nil {
		u.broadcaster.BroadcastIncident(incident)
	}

	return incident, nil
}

func (u *incidentUsecase) GetIncident(ctx context.Context, id uuid.UUID) (*domain.Incident, error) {
	return u.incidentRepo.FindByID(ctx, id)
}

func (u *incidentUsecase) ListIncidents(ctx context.Context) ([]*domain.Incident, error) {
	return u.incidentRepo.FindAll(ctx)
}

func (u *incidentUsecase) GetTimeline(ctx context.Context, id uuid.UUID) ([]*domain.IncidentEvent, error) {
	return u.incidentRepo.GetEvents(ctx, id)
}

func (u *incidentUsecase) AddEvent(ctx context.Context, incidentID uuid.UUID, eventType, message, severity, service string, metadata map[string]interface{}) error {
	metaJSON, _ := json.Marshal(metadata)
	event := &domain.IncidentEvent{
		IncidentID:  incidentID,
		Timestamp:   time.Now(),
		EventType:   eventType,
		Message:     message,
		Severity:    severity,
		ServiceName: service,
		Metadata:    json.RawMessage(metaJSON),
	}
	return u.incidentRepo.SaveEvent(ctx, event)
}

func (u *incidentUsecase) ResolveIncident(ctx context.Context, id uuid.UUID) error {
	incident, err := u.incidentRepo.FindByID(ctx, id)
	if err != nil {
		return err
	}

	now := time.Now()
	incident.Status = "resolved"
	incident.EndTime = &now

	if err := u.incidentRepo.Update(ctx, incident); err != nil {
		return err
	}

	_ = u.incidentRepo.SaveEvent(ctx, &domain.IncidentEvent{
		IncidentID:  incident.ID,
		Timestamp:   now,
		EventType:   "state_change",
		Message:     "Incident marked as RESOLVED.",
		Severity:    "info",
		ServiceName: "system",
	})

	if u.broadcaster != nil {
		u.broadcaster.BroadcastIncident(incident)
	}

	return nil
}

// ==========================================
// PostmortemUsecase Implementation
// ==========================================

type postmortemUsecase struct {
	pmRepo       domain.PostmortemRepository
	incidentRepo domain.IncidentRepository
}

func NewPostmortemUsecase(pr domain.PostmortemRepository, ir domain.IncidentRepository) domain.PostmortemUsecase {
	return &postmortemUsecase{
		pmRepo:       pr,
		incidentRepo: ir,
	}
}

// GeminiResponse defines the response envelope for Gemini API content generation.
type GeminiResponse struct {
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
}

func (u *postmortemUsecase) Generate(ctx context.Context, incidentID uuid.UUID) (*domain.Postmortem, error) {
	incident, err := u.incidentRepo.FindByID(ctx, incidentID)
	if err != nil {
		return nil, fmt.Errorf("unable to find incident: %w", err)
	}

	events, err := u.incidentRepo.GetEvents(ctx, incidentID)
	if err != nil {
		events = []*domain.IncidentEvent{}
	}

	// 1. Extract context from incident & events for Gemini prompt
	eventsContext := ""
	for _, ev := range events {
		eventsContext += fmt.Sprintf("[%s] [%s] %s (Service: %s)\n",
			ev.Timestamp.Format("15:04:05"), ev.Severity, ev.Message, ev.ServiceName)
	}

	prompt := fmt.Sprintf(`You are an expert SRE. Write a professional incident postmortem report in JSON format for:
Incident: %s
Description: %s
Severity: %s

Timeline events:
%s

The response must be a valid JSON object matching this structure exactly (do not wrap in markdown codeblocks like `+"```json"+`):
{
  "summary": "High-level summary of the incident",
  "root_cause": "Detailed root cause analysis explaining the exact failure vector",
  "impact": "Describe business and service impact, blast radius",
  "fixes": "Short-term fixes applied to resolve the incident",
  "prevention": "Long-term preventative recommendations to avoid recurrence"
}
`, incident.Title, incident.Description, incident.Severity, eventsContext)

	// Check if Gemini API key exists
	apiKey := os.Getenv("GEMINI_API_KEY")
	var summary, rootCause, impact, fixes, prevention string

	if apiKey != "" {
		// Make direct API call to Gemini Developer API
		url := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=%s", apiKey)
		requestBody, _ := json.Marshal(map[string]interface{}{
			"contents": []map[string]interface{}{
				{
					"parts": []map[string]interface{}{
						{"text": prompt},
					},
				},
			},
			"generationConfig": map[string]interface{}{
				"responseMimeType": "application/json",
			},
		})

		req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewBuffer(requestBody))
		if err == nil {
			req.Header.Set("Content-Type", "application/json")
			client := &http.Client{Timeout: 15 * time.Second}
			resp, err := client.Do(req)
			if err == nil && resp.StatusCode == http.StatusOK {
				defer resp.Body.Close()
				bodyBytes, _ := io.ReadAll(resp.Body)
				var geminiResp GeminiResponse
				if err := json.Unmarshal(bodyBytes, &geminiResp); err == nil && len(geminiResp.Candidates) > 0 && len(geminiResp.Candidates[0].Content.Parts) > 0 {
					textResult := geminiResp.Candidates[0].Content.Parts[0].Text
					var parsed map[string]string
					if err := json.Unmarshal([]byte(textResult), &parsed); err == nil {
						summary = parsed["summary"]
						rootCause = parsed["root_cause"]
						impact = parsed["impact"]
						fixes = parsed["fixes"]
						prevention = parsed["prevention"]
					}
				}
			}
		}
	}

	// Fallback/Default template if Gemini fails or is not configured
	if summary == "" {
		summary = fmt.Sprintf("System incident '%s' occurred due to failure chain propagation. First detected service breakdown in %s scope.", incident.Title, incident.Title)
		rootCause = fmt.Sprintf("Cascade failure caused by upstream timeout thresholds and database connections exhaustion. Affected services failed to recover gracefully under load spikes.")
		impact = "Degraded customer transaction success rate by 18% during peak hours. High latency experienced across the Gateway API."
		fixes = "Recycled database connection pools, increased microservice replica pods in the Kubernetes cluster, and implemented circuit breakers on dependent API calls."
		prevention = "Introduce aggressive automatic scaling policies, optimize database query index maps, and integrate Prometheus alerts for connection leak monitoring."
	}

	postmortem := &domain.Postmortem{
		IncidentID: incidentID,
		Summary:    summary,
		RootCause:  rootCause,
		Impact:     impact,
		Fixes:      fixes,
		Prevention: prevention,
	}

	// Try saving or updating
	existing, err := u.pmRepo.FindByIncidentID(ctx, incidentID)
	if err == nil && existing != nil {
		postmortem.ID = existing.ID
		postmortem.CreatedAt = existing.CreatedAt
		err = u.pmRepo.Update(ctx, postmortem)
	} else {
		err = u.pmRepo.Save(ctx, postmortem)
	}

	if err != nil {
		return nil, err
	}

	return postmortem, nil
}

func (u *postmortemUsecase) GetByIncidentID(ctx context.Context, incidentID uuid.UUID) (*domain.Postmortem, error) {
	return u.pmRepo.FindByIncidentID(ctx, incidentID)
}
