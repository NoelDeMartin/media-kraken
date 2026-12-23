# Sequence diagrams from E2E tests

The Playwright tests can record their HTTP traffic with [OpenTelemetry](https://opentelemetry.io), and turn it into [LikeC4](https://likec4.dev) sequence diagrams. There is one diagram per test, and each step is a request with its headers and payloads in the notes.

## Usage

```sh
# Requirements: Docker, and the app and POD servers running
# (vp run e2e:serve-app, vp run e2e:serve-pod)

vp run e2e:telemetry:up   # Start Tempo
vp run e2e:trace          # Run sync.spec.ts and discovery.spec.ts, recording traces
vp run e2e:views          # Generate diagrams from the latest trace of each test
vp run e2e:views:open     # Browse the diagrams (press "Start" to walk through the notes)
vp run e2e:telemetry:down # Stop Tempo, recorded traces are kept
```

`e2e:views` replaces all the existing diagrams, and accepts some options:

- `--auth`: Include account management and login requests, which are omitted by default.
- `--grep <text>`: Choose tests by file or title, instead of the default specs. Can be used multiple times. Tests need to be recorded first.

To record other specs, set the endpoint and run Playwright as usual:

```sh
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 vp run e2e:run --project=chromium e2e/movies.spec.ts
```

## How it works

```
Playwright tests ──OTLP──> Tempo ──HTTP API──> generate-views.ts ──> LikeC4 views
```

1. **Recording** ([telemetry.ts](../lib/telemetry.ts)): A fixture in [setup.ts](../lib/setup.ts) creates one trace per test, with a span for each request. It listens to browser requests, and wraps `fetch` for requests sent by the test itself (such as populating PODs). Static assets and requests to the app's dev server are ignored. Without `OTEL_EXPORTER_OTLP_ENDPOINT`, nothing is recorded.
2. **Redaction** ([redact.ts](../lib/redact.ts)): Tokens, cookies, passwords, and API keys are removed before exporting anything.
3. **Storage** ([compose.yaml](./compose.yaml), [tempo.yaml](./tempo.yaml)): Traces are stored in a local Tempo. Payloads are span attributes, so `max_attribute_bytes` is raised from the 2KB default to avoid truncating them.
4. **Generation** ([generate-views.ts](./generate-views.ts)): Requests are mapped to the actors in [model.c4](../likec4/model.c4), using the POD name in the url (`/alice-1234abcd/` is Alice's POD). Requests in flight at the same time are grouped with `parallel`.

If a test introduces a new person, add them to `model.c4` and to the `PEOPLE` and `COLORS` constants in `generate-views.ts`. Otherwise, their requests are treated as login traffic and omitted.

## MCP servers

[.mcp.json](../../.mcp.json) configures the [Tempo](https://grafana.com/docs/tempo/latest/api_docs/mcp-server/) and [LikeC4](https://likec4.dev/tooling/ai-tools/) MCP servers, to explore traces and diagrams with an AI agent. They aren't used to generate the diagrams. Keep in mind that querying them sends the recorded data to your LLM provider.
