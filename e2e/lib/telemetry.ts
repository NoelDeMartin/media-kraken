import { ROOT_CONTEXT, SpanKind, SpanStatusCode, trace } from '@opentelemetry/api';
import type { Attributes, Context, Span } from '@opentelemetry/api';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import type { BrowserContext, Request, TestInfo } from '@playwright/test';

import { redactBody, redactHeader, redactUrl } from './redact';

/**
 * Where a request was sent from: the page under test, an isolated guest page, or the test itself.
 */
export type TrafficSource = 'app' | 'guest' | 'test';

type Exchange = {
    source: TrafficSource;
    method: string;
    url: string;
    startTime: number;
    endTime: number;
    requestHeaders: [string, string][];
    requestBody: string | null;
    status?: number;
    responseHeaders?: [string, string][];
    responseBody?: string | null;
    error?: string;
};

type Recording = {
    context: Context;
    baseURL?: string;
    contexts: WeakSet<BrowserContext>;
    pending: Set<Promise<void>>;
};

const TEXT_CONTENT = /^text\/|json|xml|turtle|n-triples|n-quads|trig|sparql|x-www-form-urlencoded/;
const RECORDED_RESOURCES = ['document', 'fetch', 'xhr'];

// Telemetry is opt-in, using the standard OpenTelemetry variable (which the exporter also reads).
const provider = process.env.OTEL_EXPORTER_OTLP_ENDPOINT
    ? new TracerProvider({
          resource: resourceFromAttributes({ 'service.name': 'media-kraken-e2e' }),
          spanProcessors: [new BatchSpanProcessor({ exporter: new OTLPTraceExporter() })],
      })
    : null;
const tracer = provider?.getTracer('media-kraken-e2e');

let recording: Recording | null = null;
let fetchInstrumented = false;

function header(headers: [string, string][], name: string): string {
    return headers.find(([key]) => key.toLowerCase() === name)?.[1] ?? '';
}

function headerAttributes(prefix: string, headers: [string, string][]): Attributes {
    const attributes: Record<string, string[]> = {};

    for (const [name, value] of headers) {
        (attributes[`${prefix}.${name.toLowerCase()}`] ??= []).push(redactHeader(name, value));
    }

    return attributes;
}

function bodyAttributes(prefix: string, body: string | null | undefined, contentType: string): Attributes {
    return body ? { [`${prefix}.content`]: redactBody(body, contentType) } : {};
}

function authenticatedWebId(headers: [string, string][]): Attributes {
    const payload = header(headers, 'authorization').match(/^(?:DPoP|Bearer) [^.]+\.([^.]+)\./)?.[1];

    try {
        const { webid } = JSON.parse(Buffer.from(payload ?? '', 'base64url').toString()) as { webid?: string };

        return webid ? { 'user.id': webid } : {};
    } catch {
        return {};
    }
}

function recordExchange(context: Context, exchange: Exchange): void {
    const url = new URL(exchange.url);
    const responseHeaders = exchange.responseHeaders ?? [];
    const span = tracer?.startSpan(
        `${exchange.method} ${url.pathname}`,
        {
            kind: SpanKind.CLIENT,
            startTime: exchange.startTime,
            attributes: {
                'e2e.source': exchange.source,
                'http.request.method': exchange.method,
                'url.full': redactUrl(exchange.url),
                'server.address': url.hostname,
                ...(exchange.status && { 'http.response.status_code': exchange.status }),
                ...authenticatedWebId(exchange.requestHeaders),
                ...headerAttributes('http.request.header', exchange.requestHeaders),
                ...headerAttributes('http.response.header', responseHeaders),
                ...bodyAttributes(
                    'http.request.body',
                    exchange.requestBody,
                    header(exchange.requestHeaders, 'content-type'),
                ),
                ...bodyAttributes('http.response.body', exchange.responseBody, header(responseHeaders, 'content-type')),
            },
        },
        context,
    );

    if (exchange.error || (exchange.status ?? 0) >= 400) {
        span?.setStatus({ code: SpanStatusCode.ERROR, message: exchange.error });
    }

    span?.end(Math.max(exchange.startTime, exchange.endTime));
}

function track(active: Recording, operation: Promise<void>): void {
    // Requests interrupted by navigations or closed pages can fail to be read, that shouldn't fail the test.
    const tracked = operation.catch(() => {}).finally(() => active.pending.delete(tracked));

    active.pending.add(tracked);
}

async function recordBrowserRequest(active: Recording, source: TrafficSource, request: Request): Promise<void> {
    const endTime = Date.now();
    const response = request.failure() ? null : await request.response();
    const requestHeaders = await request.allHeaders().catch(() => request.headers());
    const responseHeaders = await response?.headersArray().catch(() => []);
    const contentType = await response?.headerValue('content-type').catch(() => null);
    const hasTextBody = !contentType || TEXT_CONTENT.test(contentType);
    const timing = request.timing();

    recordExchange(active.context, {
        source,
        method: request.method(),
        url: request.url(),
        startTime: timing.startTime > 0 ? timing.startTime : endTime,
        endTime: timing.responseEnd > 0 ? timing.startTime + timing.responseEnd : endTime,
        requestHeaders: Object.entries(requestHeaders).filter(([name]) => !name.startsWith(':')),
        requestBody: request.postData(),
        status: response?.status(),
        responseHeaders: responseHeaders?.map(({ name, value }) => [name, value]),
        // Redirects don't have a body, and it isn't available after navigating away.
        responseBody: hasTextBody ? await response?.text().catch(() => null) : null,
        error: request.failure()?.errorText,
    });
}

/**
 * Record requests made by the test itself, such as populating PODs before logging in.
 */
function instrumentFetch(): void {
    if (fetchInstrumented) {
        return;
    }

    const originalFetch = globalThis.fetch;

    fetchInstrumented = true;
    globalThis.fetch = async (input, init) => {
        const active = recording;

        if (!active) {
            return originalFetch(input, init);
        }

        const request = new Request(input, init);
        const sent = request.clone();
        const startTime = Date.now();
        const exchange = (response?: Response, error?: unknown) => {
            const endTime = Date.now();
            const received = response?.clone();

            track(
                active,
                (async () =>
                    recordExchange(active.context, {
                        source: 'test',
                        method: sent.method,
                        url: sent.url,
                        startTime,
                        endTime,
                        requestHeaders: [...sent.headers],
                        requestBody: await sent.text(),
                        status: received?.status,
                        responseHeaders: received && [...received.headers],
                        responseBody: await received?.text(),
                        error: error ? String(error) : undefined,
                    }))(),
            );
        };

        try {
            const response = await originalFetch(request);

            exchange(response);

            return response;
        } catch (error) {
            exchange(undefined, error);

            throw error;
        }
    };
}

/**
 * Record requests made from a browser context. Traffic with the dev server is ignored, because it only
 * serves the app's static assets.
 */
export function traceBrowserContext(context: BrowserContext, source: TrafficSource): void {
    const active = recording;

    if (!active || active.contexts.has(context)) {
        return;
    }

    const record = (request: Request) => {
        const isApp = !!active.baseURL && request.url().startsWith(active.baseURL);

        if (recording !== active || isApp || !RECORDED_RESOURCES.includes(request.resourceType())) {
            return;
        }

        track(active, recordBrowserRequest(active, source, request));
    };

    active.contexts.add(context);
    context.on('requestfinished', record);
    context.on('requestfailed', record);
}

/**
 * Run a test within its own trace.
 */
export async function traceTest(testInfo: TestInfo, context: BrowserContext, run: () => Promise<void>): Promise<void> {
    if (!provider || !tracer) {
        return run();
    }

    const file = testInfo.titlePath[0] ?? '';
    const span: Span = tracer.startSpan(
        `${file} > ${testInfo.titlePath.slice(1).join(' > ')}`,
        {
            attributes: {
                'test.suite.name': file,
                'test.case.name': testInfo.titlePath.slice(1).join(' > '),
                'e2e.project': testInfo.project.name,
                'e2e.retry': testInfo.retry,
            },
        },
        ROOT_CONTEXT,
    );
    const active: Recording = {
        context: trace.setSpan(ROOT_CONTEXT, span),
        baseURL: testInfo.project.use.baseURL,
        contexts: new WeakSet(),
        pending: new Set(),
    };

    recording = active;
    instrumentFetch();
    traceBrowserContext(context, 'app');

    try {
        await run();
    } finally {
        await Promise.all(active.pending);

        const passed = testInfo.status === testInfo.expectedStatus;

        recording = null;
        span.setAttribute('test.case.result.status', passed ? 'pass' : 'fail');
        span.setStatus({ code: passed ? SpanStatusCode.OK : SpanStatusCode.ERROR });
        span.end();

        await provider.forceFlush().catch((error: unknown) => {
            // oxlint-disable-next-line no-console
            console.warn(`Could not export the trace for '${testInfo.title}':`, error);
        });
    }
}
