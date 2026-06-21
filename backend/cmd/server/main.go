package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"relic/internal/config"
	deliveryHTTP "relic/internal/delivery/http"
	deliveryWS "relic/internal/delivery/ws"
	"relic/internal/repository"
	"relic/internal/usecase"

	_ "github.com/lib/pq"
)

// SQL schema to create tables if they don't exist
const schema = `
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS services (
    id UUID PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    type VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL,
    last_seen TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incidents (
    id UUID PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    severity VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL,
    root_cause_id UUID,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS logs (
    id UUID PRIMARY KEY,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    service_name VARCHAR(100) NOT NULL,
    severity VARCHAR(50) NOT NULL,
    trace_id VARCHAR(100),
    message TEXT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS traces (
    trace_id VARCHAR(100) NOT NULL,
    span_id VARCHAR(100) NOT NULL,
    parent_span_id VARCHAR(100),
    service_name VARCHAR(100) NOT NULL,
    operation_name VARCHAR(255) NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_ms DOUBLE PRECISION NOT NULL,
    status_code VARCHAR(50) NOT NULL,
    status_message TEXT,
    attributes JSONB,
    PRIMARY KEY (trace_id, span_id)
);

CREATE TABLE IF NOT EXISTS incident_events (
    id UUID PRIMARY KEY,
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    severity VARCHAR(50) NOT NULL,
    service_name VARCHAR(100) NOT NULL,
    metadata JSONB
);

CREATE TABLE IF NOT EXISTS postmortems (
    id UUID PRIMARY KEY,
    incident_id UUID UNIQUE NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    root_cause TEXT NOT NULL,
    impact TEXT NOT NULL,
    fixes TEXT NOT NULL,
    prevention TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS alerts (
    id UUID PRIMARY KEY,
    incident_id UUID REFERENCES incidents(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    severity VARCHAR(50) NOT NULL,
    service_name VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);
`

func main() {
	log.Println("Starting RELIC Incident Replay Backend...")

	// 1. Load Configurations
	cfg := config.LoadConfig()

	// 2. Initialize PostgreSQL Connection with Retries
	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=%s",
		cfg.DBHost, cfg.DBPort, cfg.DBUser, cfg.DBPassword, cfg.DBName, cfg.DBSSLMode)

	var db *sql.DB
	var err error
	for i := 1; i <= 5; i++ {
		log.Printf("Connecting to Postgres (attempt %d/5)...", i)
		db, err = sql.Open("postgres", dsn)
		if err == nil {
			err = db.Ping()
		}
		if err == nil {
			break
		}
		log.Printf("Postgres connection failed: %v. Retrying in 5 seconds...", err)
		time.Sleep(5 * time.Second)
	}

	if err != nil {
		log.Printf("Warning: Database connection failed: %v. Running in in-memory / fallback mode.", err)
	} else {
		defer db.Close()
		log.Println("Postgres connected successfully.")

		// Run Schema Migrations
		if _, err := db.Exec(schema); err != nil {
			log.Fatalf("Failed to initialize database schema: %v", err)
		}
		log.Println("Database schema initialized successfully.")
	}

	// 3. Initialize WebSocket Hub
	hub := deliveryWS.NewHub()
	go hub.Run()
	log.Println("WebSocket Hub started.")

	// 4. Initialize Clean Architecture layers
	var logRepo domain.LogRepository
	var traceRepo domain.TraceRepository
	var incidentRepo domain.IncidentRepository
	var postmortemRepo domain.PostmortemRepository
	var alertRepo domain.AlertRepository
	var serviceRepo domain.ServiceRepository

	if db != nil {
		pgRepo := repository.NewPostgresRepository(db)
		logRepo = pgRepo
		traceRepo = pgRepo
		incidentRepo = pgRepo
		postmortemRepo = pgRepo
		alertRepo = pgRepo
		serviceRepo = pgRepo
	} else {
		log.Fatal("Postgres connection is required to run the server in production. Exiting.")
	}

	// Instantiating Usecases
	logUsecase := usecase.NewLogUsecase(logRepo, serviceRepo, alertRepo, hub)
	traceUsecase := usecase.NewTraceUsecase(traceRepo)
	incidentUsecase := usecase.NewIncidentUsecase(incidentRepo, logRepo, alertRepo, hub)
	postmortemUsecase := usecase.NewPostmortemUsecase(postmortemRepo, incidentRepo)

	// 5. Initialize Delivery Handlers
	httpMux := http.NewServeMux()
	httpHandler := deliveryHTTP.NewHttpHandler(logUsecase, traceUsecase, incidentUsecase, postmortemUsecase)
	httpHandler.RegisterRoutes(httpMux)

	// WebSocket Endpoint
	httpMux.HandleFunc("/api/v1/ws", func(w http.ResponseWriter, r *http.Request) {
		deliveryWS.ServeWS(hub, w, r)
	})

	// Add Global CORS Middleware
	corsHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}
		httpMux.ServeHTTP(w, r)
	})

	// 6. Start HTTP Server
	serverAddr := ":" + cfg.ServerPort
	log.Printf("Server listening on http://localhost%s", serverAddr)
	if err := http.ListenAndServe(serverAddr, corsHandler); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}
