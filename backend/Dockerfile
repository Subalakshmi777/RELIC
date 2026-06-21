# Build stage
FROM golang:1.21-alpine AS builder

WORKDIR /app

# Copy dependency files
COPY go.mod go.sum ./
RUN go mod download

# Copy source code
COPY . .

# Build the Go server binary
RUN CGO_ENABLED=0 GOOS=linux go build -o relic-server ./cmd/server

# Run stage
FROM alpine:3.18

RUN apk --no-cache add ca-certificates curl

WORKDIR /root/

# Copy binary from builder
COPY --from=builder /app/relic-server .

EXPOSE 8080

CMD ["./relic-server"]
