// PostHog log export (OpenTelemetry OTLP over HTTP) for the website's server code.
// Only lines written through serverLog() leave the app. The app's existing console output and
// loggers are NOT exported. Left uninitialized when the token is not set, so a missing PostHog
// config never breaks the app. Never log secrets, request bodies or user data here.
import { SeverityNumber, type AnyValueMap, type Logger } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { after } from "next/server";

type Level = "info" | "warn" | "error";

const SEVERITY: Record<Level, SeverityNumber> = {
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
};

let provider: LoggerProvider | null = null;
let logger: Logger | null = null;

function getLogger(): Logger | null {
  if (logger) return logger;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/+$/, "");
  if (!token || !host) {
    if (process.env.NODE_ENV !== "production") {
      const missing = !token ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN" : "NEXT_PUBLIC_POSTHOG_HOST";
      console.warn(`${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`);
    }
    return null;
  }
  // The logger comes from this provider, not the global logs API, which can stay a no-op
  // when OpenTelemetry package versions differ.
  provider = new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": "breachflag-web" }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host}/i/v1/logs`,
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        }),
      }),
    ],
  });
  logger = provider.getLogger("breachflag-web");
  return logger;
}

/**
 * Sends one purpose-written log line to PostHog Logs. Never throws and never waits:
 * the line is emitted and a flush is scheduled after the response (serverless
 * functions freeze once the response is sent).
 */
export function serverLog(level: Level, body: string, attributes?: AnyValueMap): void {
  try {
    const l = getLogger();
    if (!l) return;
    l.emit({ body, severityNumber: SEVERITY[level], severityText: level.toUpperCase(), attributes });
    after(async () => {
      try {
        await provider?.forceFlush();
      } catch {
        // Log delivery must never fail the request.
      }
    });
  } catch {
    // Logging must never fail the request.
  }
}
