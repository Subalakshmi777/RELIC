package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math/rand"
	"net/http"
	"time"
)

type Log struct {
	Timestamp   time.Time              `json:"timestamp"`
	ServiceName string                 `json:"service_name"`
	Severity    string                 `json:"severity"`
	TraceID     string                 `json:"trace_id"`
	Message     string                 `json:"message"`
	Metadata    map[string]interface{} `json:"metadata,omitempty"`
}

type Trace struct {
	TraceID       string                 `json:"trace_id"`
	SpanID        string                 `json:"span_id"`
	ParentSpanID  string                 `json:"parent_span_id,omitempty"`
	ServiceName   string                 `json:"service_name"`
	OperationName string                 `json:"operation_name"`
	StartTime     time.Time              `json:"start_time"`
	DurationMs    float64                `json:"duration_ms"`
	StatusCode    string                 `json:"status_code"`
	StatusMessage string                 `json:"status_message,omitempty"`
	Attributes    map[string]interface{} `json:"attributes,omitempty"`
}

const apiURL = "http://localhost:8080/api/v1"

func main() {
	fmt.Println("RELIC // Observability Seed Generator Active")
	fmt.Println("Streaming logs and traces to API Gateway at:", apiURL)

	rand.Seed(time.Now().UnixNano())

	// 1. Register Services
	services := []string{"gateway-api", "auth-service", "payment-service", "order-service"}

	// Loop to stream telemetry
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()

	// Track trace numbers
	traceCount := 100

	for range ticker.C {
		traceID := fmt.Sprintf("tr-%d", traceCount)
		traceCount++

		// Pick random flow
		flowType := rand.Intn(10)

		if flowType < 7 {
			// Nominal checkout transaction flow
			sendNominalTransaction(traceID)
		} else {
			// Outage cascade flow
			sendOutageCascade(traceID)
		}
	}
}

func sendNominalTransaction(traceID string) {
	fmt.Printf("[%s] Emitting nominal telemetry cascade: %s\n", time.Now().Format("15:04:05"), traceID)

	// Step 1: Gateway log & span
	spanGW := fmt.Sprintf("sp-gw-%d", rand.Intn(10000))
	postTrace(&Trace{
		TraceID:       traceID,
		SpanID:        spanGW,
		ServiceName:   "gateway-api",
		OperationName: "POST /api/v1/checkout",
		StartTime:     time.Now(),
		DurationMs:    12.4,
		StatusCode:    "ok",
	})
	postLog(&Log{
		Timestamp:   time.Now(),
		ServiceName: "gateway-api",
		Severity:    "INFO",
		TraceID:     traceID,
		Message:     "Received checkout request from user_id=usr-3810",
	})

	// Step 2: Auth verification
	spanAuth := fmt.Sprintf("sp-auth-%d", rand.Intn(10000))
	postTrace(&Trace{
		TraceID:       traceID,
		SpanID:        spanAuth,
		ParentSpanID:  spanGW,
		ServiceName:   "auth-service",
		OperationName: "VerifySession",
		StartTime:     time.Now(),
		DurationMs:    4.2,
		StatusCode:    "ok",
	})
	postLog(&Log{
		Timestamp:   time.Now(),
		ServiceName: "auth-service",
		Severity:    "INFO",
		TraceID:     traceID,
		Message:     "Session validated successfully for user_id=usr-3810",
	})

	// Step 3: Payment process
	spanPay := fmt.Sprintf("sp-pay-%d", rand.Intn(10000))
	postTrace(&Trace{
		TraceID:       traceID,
		SpanID:        spanPay,
		ParentSpanID:  spanGW,
		ServiceName:   "payment-service",
		OperationName: "ChargeCard",
		StartTime:     time.Now(),
		DurationMs:    35.8,
		StatusCode:    "ok",
	})
	postLog(&Log{
		Timestamp:   time.Now(),
		ServiceName: "payment-service",
		Severity:    "INFO",
		TraceID:     traceID,
		Message:     "Stripe charge successful: ch_910283",
	})
}

func sendOutageCascade(traceID string) {
	fmt.Printf("[%s] Alert! Emitting OUTAGE cascade: %s\n", time.Now().Format("15:04:05"), traceID)

	// Step 1: Gateway log
	spanGW := fmt.Sprintf("sp-gw-%d", rand.Intn(10000))
	postTrace(&Trace{
		TraceID:       traceID,
		SpanID:        spanGW,
		ServiceName:   "gateway-api",
		OperationName: "POST /api/v1/checkout",
		StartTime:     time.Now(),
		DurationMs:    5002.5,
		StatusCode:    "error",
		StatusMessage: "Gateway timeout from downstream service auth-service",
	})
	postLog(&Log{
		Timestamp:   time.Now(),
		ServiceName: "gateway-api",
		Severity:    "WARN",
		TraceID:     traceID,
		Message:     "Slow downstream session validation call detected",
	})

	// Step 2: Auth pool exhaustion error
	spanAuth := fmt.Sprintf("sp-auth-%d", rand.Intn(10000))
	postTrace(&Trace{
		TraceID:       traceID,
		SpanID:        spanAuth,
		ParentSpanID:  spanGW,
		ServiceName:   "auth-service",
		OperationName: "VerifySession",
		StartTime:     time.Now(),
		DurationMs:    5000.0,
		StatusCode:    "error",
		StatusMessage: "context deadline exceeded - database pool exhausted",
	})
	postLog(&Log{
		Timestamp:   time.Now(),
		ServiceName: "auth-service",
		Severity:    "FATAL",
		TraceID:     traceID,
		Message:     "pq: remaining connection slots are reserved for non-replication superuser connections (max_connections=100 reached)",
	})

	// Gateway log timeout response
	postLog(&Log{
		Timestamp:   time.Now(),
		ServiceName: "gateway-api",
		Severity:    "ERROR",
		TraceID:     traceID,
		Message:     "HTTP 504 Gateway Timeout: POST /api/v1/checkout failed after 5000ms",
	})
}

func postLog(log *Log) {
	body, _ := json.Marshal(log)
	resp, err := http.Post(apiURL+"/logs", "application/json", bytes.NewBuffer(body))
	if err == nil {
		resp.Body.Close()
	}
}

func postTrace(trace *Trace) {
	body, _ := json.Marshal(trace)
	resp, err := http.Post(apiURL+"/traces", "application/json", bytes.NewBuffer(body))
	if err == nil {
		resp.Body.Close()
	}
}
