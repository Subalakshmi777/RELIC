package http

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"relic/internal/domain"

	"github.com/google/uuid"
)

type HttpHandler struct {
	logUsecase       domain.LogUsecase
	traceUsecase     domain.TraceUsecase
	incidentUsecase   domain.IncidentUsecase
	postmortemUsecase domain.PostmortemUsecase
}

func NewHttpHandler(
	lu domain.LogUsecase,
	tu domain.TraceUsecase,
	iu domain.IncidentUsecase,
	pu domain.PostmortemUsecase,
) *HttpHandler {
	return &HttpHandler{
		logUsecase:       lu,
		traceUsecase:     tu,
		incidentUsecase:   iu,
		postmortemUsecase: pu,
	}
}

// RegisterRoutes attaches endpoints to the provided ServeMux.
func (h *HttpHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/v1/logs", h.handleLogs)
	mux.HandleFunc("/api/v1/traces", h.handleTraces)
	mux.HandleFunc("/api/v1/services/dependency-map", h.handleServiceMap)
	mux.HandleFunc("/api/v1/incidents", h.handleIncidents)
	mux.HandleFunc("/api/v1/incidents/", h.handleIncidentDetails) // Matches nested paths e.g., /api/v1/incidents/<uuid>
}

// Helper to write JSON responses
func respondWithJSON(w http.ResponseWriter, code int, payload interface{}) {
	response, _ := json.Marshal(payload)
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
	w.WriteHeader(code)
	_, _ = w.Write(response)
}

func respondWithError(w http.ResponseWriter, code int, message string) {
	respondWithJSON(w, code, map[string]string{"error": message})
}

// handleLogs handles log ingestion and queries.
func (h *HttpHandler) handleLogs(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		respondWithJSON(w, http.StatusOK, nil)
		return
	}

	if r.Method == http.MethodPost {
		var logItem domain.Log
		if err := json.NewDecoder(r.Body).Decode(&logItem); err != nil {
			respondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}
		if err := h.logUsecase.IngestLog(r.Context(), &logItem); err != nil {
			respondWithError(w, http.StatusInternalServerError, err.Error())
			return
		}
		respondWithJSON(w, http.StatusCreated, logItem)
		return
	}

	if r.Method == http.MethodGet {
		logs, err := h.logUsecase.GetRecentLogs(r.Context(), 100)
		if err != nil {
			respondWithError(w, http.StatusInternalServerError, err.Error())
			return
		}
		respondWithJSON(w, http.StatusOK, logs)
		return
	}

	respondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
}

// handleTraces handles trace span ingestion.
func (h *HttpHandler) handleTraces(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		respondWithJSON(w, http.StatusOK, nil)
		return
	}

	if r.Method == http.MethodPost {
		var traceItem domain.Trace
		if err := json.NewDecoder(r.Body).Decode(&traceItem); err != nil {
			respondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}
		if err := h.traceUsecase.IngestTrace(r.Context(), &traceItem); err != nil {
			respondWithError(w, http.StatusInternalServerError, err.Error())
			return
		}
		respondWithJSON(w, http.StatusCreated, traceItem)
		return
	}

	respondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
}

// handleServiceMap returns the service dependency graph.
func (h *HttpHandler) handleServiceMap(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		respondWithJSON(w, http.StatusOK, nil)
		return
	}

	if r.Method == http.MethodGet {
		deps, err := h.traceUsecase.GetServiceMap(r.Context())
		if err != nil {
			respondWithError(w, http.StatusInternalServerError, err.Error())
			return
		}
		respondWithJSON(w, http.StatusOK, deps)
		return
	}

	respondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
}

// handleIncidents list and create incidents.
func (h *HttpHandler) handleIncidents(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		respondWithJSON(w, http.StatusOK, nil)
		return
	}

	if r.Method == http.MethodGet {
		incidents, err := h.incidentUsecase.ListIncidents(r.Context())
		if err != nil {
			respondWithError(w, http.StatusInternalServerError, err.Error())
			return
		}
		respondWithJSON(w, http.StatusOK, incidents)
		return
	}

	if r.Method == http.MethodPost {
		var req struct {
			Title       string `json:"title"`
			Description string `json:"description"`
			Severity    string `json:"severity"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			respondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		incident, err := h.incidentUsecase.CreateIncident(r.Context(), req.Title, req.Description, req.Severity)
		if err != nil {
			respondWithError(w, http.StatusInternalServerError, err.Error())
			return
		}
		respondWithJSON(w, http.StatusCreated, incident)
		return
	}

	respondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
}

// handleIncidentDetails handles specific incident actions (/api/v1/incidents/<id>, /api/v1/incidents/<id>/timeline, etc.)
func (h *HttpHandler) handleIncidentDetails(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		respondWithJSON(w, http.StatusOK, nil)
		return
	}

	pathParts := strings.Split(strings.TrimPrefix(r.URL.Path, "/api/v1/incidents/"), "/")
	if len(pathParts) == 0 || pathParts[0] == "" {
		respondWithError(w, http.StatusBadRequest, "Incident ID is required")
		return
	}

	idStr := pathParts[0]
	incidentID, err := uuid.Parse(idStr)
	if err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid Incident ID format")
		return
	}

	// 1. Details endpoint: GET /api/v1/incidents/<id>
	if len(pathParts) == 1 {
		if r.Method == http.MethodGet {
			incident, err := h.incidentUsecase.GetIncident(r.Context(), incidentID)
			if err != nil {
				respondWithError(w, http.StatusNotFound, "Incident not found")
				return
			}
			respondWithJSON(w, http.StatusOK, incident)
			return
		}
		respondWithError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	// Sub-paths: /api/v1/incidents/<id>/timeline, /api/v1/incidents/<id>/resolve, /api/v1/incidents/<id>/postmortem
	subPath := pathParts[1]

	switch subPath {
	case "timeline":
		if r.Method == http.MethodGet {
			events, err := h.incidentUsecase.GetTimeline(r.Context(), incidentID)
			if err != nil {
				respondWithError(w, http.StatusInternalServerError, err.Error())
				return
			}
			respondWithJSON(w, http.StatusOK, events)
			return
		}
	case "resolve":
		if r.Method == http.MethodPost {
			err := h.incidentUsecase.ResolveIncident(r.Context(), incidentID)
			if err != nil {
				respondWithError(w, http.StatusInternalServerError, err.Error())
				return
			}
			respondWithJSON(w, http.StatusOK, map[string]string{"status": "resolved"})
			return
		}
	case "postmortem":
		if r.Method == http.MethodPost {
			pm, err := h.postmortemUsecase.Generate(r.Context(), incidentID)
			if err != nil {
				respondWithError(w, http.StatusInternalServerError, err.Error())
				return
			}
			respondWithJSON(w, http.StatusOK, pm)
			return
		}
		if r.Method == http.MethodGet {
			pm, err := h.postmortemUsecase.GetByIncidentID(r.Context(), incidentID)
			if err != nil {
				respondWithError(w, http.StatusNotFound, "Postmortem not generated yet")
				return
			}
			respondWithJSON(w, http.StatusOK, pm)
			return
		}
	case "traces":
		if r.Method == http.MethodGet {
			// In production, we'd query traces overlapping the incident window.
			// For seed simplicity, return dependencies or mock incident traces.
			// Let's retrieve service dependency map for simplicity, or return empty list.
			incident, err := h.incidentUsecase.GetIncident(r.Context(), incidentID)
			if err != nil {
				respondWithError(w, http.StatusNotFound, "Incident not found")
				return
			}
			// Just a mock list of relevant traces for visualization:
			respondWithJSON(w, http.StatusOK, map[string]interface{}{
				"incident_id": incident.ID,
				"trace_id":    "t-" + incident.ID.String()[:8],
				"start_time":  incident.StartTime,
				"end_time":    incident.EndTime,
			})
			return
		}
	}

	respondWithError(w, http.StatusNotFound, "Endpoint not found")
}
