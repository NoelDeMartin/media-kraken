/**
 * Generate LikeC4 dynamic views from the traces recorded in Tempo, one for the latest run of each test
 * in sync.spec.ts and discovery.spec.ts. Views from previous generations are replaced.
 *
 * Usage: vp run e2e:views [--auth] [--grep <text>]
 *
 *   --auth          Include account management and Solid-OIDC requests, which are omitted by default.
 *   --grep <text>   Generate views for tests with a matching file or title instead of the default specs.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

type AttributeValue = { stringValue?: string; intValue?: string; arrayValue?: { values?: AttributeValue[] } };
type OtlpSpan = {
    parentSpanId?: string;
    startTimeUnixNano: string;
    endTimeUnixNano: string;
    status?: { message?: string };
    attributes?: { key: string; value: AttributeValue }[];
};
type Step = { start: bigint; end: bigint; source: string; target: string; label: string; notes: string };

const TEMPO_URL = process.env.TEMPO_URL ?? 'http://localhost:3200';
const OUTPUT_PATH = resolve(import.meta.dirname, '../likec4/generated');
const POD_PATH = /^\/([a-z]+)-[0-9a-f]{8}(\/.*)$/;
const PEOPLE: Record<string, string> = { alice: 'Alice', bob: 'Bob' };
const SOURCES: Record<string, string> = { app: 'Alice.App', guest: 'Guest.App', test: 'Playwright.Test' };
const COLORS: Record<string, string> = {
    Alice: 'green',
    Bob: 'indigo',
    Guest: 'amber',
    Playwright: 'gray',
    Services: 'slate',
};

const { values: options } = parseArgs({
    options: {
        auth: { type: 'boolean', default: false },
        grep: { type: 'string', multiple: true, default: ['sync.spec.ts', 'discovery.spec.ts'] },
    },
});

async function tempo<T>(path: string): Promise<T> {
    const response = await fetch(`${TEMPO_URL}${path}`).catch((error: unknown) => {
        throw new Error(`Could not reach Tempo at ${TEMPO_URL}, start it with 'vp run e2e:telemetry:up'`, {
            cause: error,
        });
    });

    if (!response.ok) {
        throw new Error(`Tempo request failed with status ${response.status}: ${await response.text()}`);
    }

    return (await response.json()) as T;
}

function parseAttribute(value: AttributeValue): string[] {
    return value.arrayValue
        ? (value.arrayValue.values ?? []).flatMap(parseAttribute)
        : [value.stringValue ?? value.intValue ?? ''];
}

function spanAttributes(span: OtlpSpan): Map<string, string[]> {
    return new Map(span.attributes?.map(({ key, value }) => [key, parseAttribute(value)]));
}

function text(value: string): string {
    return value.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replace(/\s+/g, ' ');
}

function markdown(value: string, indentation: string): string {
    return value
        .replaceAll('\\', '\\\\')
        .replaceAll("'''", "\\'\\'\\'")
        .split('\n')
        .map((line) => (line ? indentation + line : ''))
        .join('\n');
}

/**
 * Remove the indentation from payloads written as template literals, where the first line may not have any.
 */
function dedent(content: string): string {
    const [first = '', ...rest] = content.trim().split('\n');
    const indentation = Math.min(...rest.filter((line) => line.trim()).map((line) => line.search(/\S/)));

    return [first, ...rest.map((line) => line.slice(indentation))].join('\n');
}

function codeBlock(language: string, content: string): string {
    const longestFence = Math.max(2, ...(content.match(/`+/g) ?? []).map((fence) => fence.length));
    const fence = '`'.repeat(longestFence + 1);

    return `${fence}${language}\n${content.trim()}\n${fence}`;
}

function payloadBlock(content: string, contentType: string): string {
    try {
        return codeBlock('json', JSON.stringify(JSON.parse(content), null, 2));
    } catch {
        const language = ['sparql', 'turtle', 'html'].find((name) => contentType.includes(name));

        return codeBlock(language ?? 'text', dedent(content));
    }
}

function describeTarget(url: URL): { target: string; path: string } {
    if (url.hostname === 'api.themoviedb.org') {
        return { target: 'Services.TMDB', path: url.pathname.replace(/^\/3/, '') };
    }

    if (url.hostname !== 'localhost') {
        return { target: 'Services.Other', path: url.host + url.pathname };
    }

    const [, account = '', path = ''] = url.pathname.match(POD_PATH) ?? [];
    const person = PEOPLE[account];

    return person ? { target: `${person}.Pod`, path } : { target: 'Services.Solid', path: url.pathname };
}

function describeCredentials(attributes: Map<string, string[]>): string {
    const scheme = attributes.get('http.request.header.authorization')?.[0]?.split(' ')[0];
    const webId = attributes.get('user.id')?.[0];
    const account = webId && new URL(webId).pathname.match(POD_PATH)?.[1];

    if (!scheme) {
        return attributes.has('http.request.header.cookie') ? 'cookie session' : 'none';
    }

    return `${scheme}${account ? ` token as \`${account}\`` : ''}`;
}

function headerLines(attributes: Map<string, string[]>, prefix: string): string[] {
    return [...attributes]
        .filter(([key]) => key.startsWith(prefix))
        .flatMap(([key, values]) => values.map((value) => `${key.slice(prefix.length)}: ${value}`))
        .sort();
}

function parseStep(span: OtlpSpan, test: string): Step {
    const attributes = spanAttributes(span);
    const get = (name: string) => attributes.get(name)?.[0] ?? '';
    const method = get('http.request.method');
    const url = new URL(get('url.full'));
    const status = get('http.response.status_code');
    const outcome = status || span.status?.message || 'failed';
    const { target, path } = describeTarget(url);
    const requestBody = get('http.request.body.content');
    const responseBody = get('http.response.body.content');
    const label = `${method} ${path} [${outcome}]`;
    const notes = [
        `#### ${method} ${path}`,
        `>[!NOTE]\n>${test}`,
        `>[!IMPORTANT]\n>Auth: ${describeCredentials(attributes)}`,
        '**Request**',
        codeBlock('http', [`${method} ${url.href}`, ...headerLines(attributes, 'http.request.header.')].join('\n')),
        requestBody && payloadBlock(requestBody, get('http.request.header.content-type')),
        '**Response**',
        codeBlock(
            'http',
            [status ? `HTTP/1.1 ${status}` : outcome, ...headerLines(attributes, 'http.response.header.')].join('\n'),
        ),
        responseBody && payloadBlock(responseBody, get('http.response.header.content-type')),
    ];

    return {
        start: BigInt(span.startTimeUnixNano),
        end: BigInt(span.endTimeUnixNano),
        source: SOURCES[get('e2e.source')] ?? 'Playwright.Test',
        target,
        label,
        notes: notes.filter(Boolean).join('\n\n'),
    };
}

/**
 * Group the steps that were in flight at the same time.
 */
function groupConcurrent(steps: Step[]): Step[][] {
    const groups: Step[][] = [];
    let groupEnd = 0n;

    for (const step of steps) {
        const group = groups.at(-1);

        if (group && step.start < groupEnd) {
            group.push(step);
        } else {
            groups.push([step]);
            groupEnd = step.end;
        }

        groupEnd = step.end > groupEnd ? step.end : groupEnd;
    }

    return groups;
}

function renderStep(step: Step, indentation: string): string {
    return [
        `${indentation}${step.source} -> ${step.target} '${text(step.label)}' {`,
        `${indentation}  notes '''`,
        markdown(step.notes, `${indentation}    `),
        `${indentation}  '''`,
        `${indentation}}`,
    ].join('\n');
}

function renderView(id: string, title: string, steps: Step[]): string {
    const components = [...new Set(steps.flatMap(({ source, target }) => [source, target]))];
    const people = [...new Set(components.map((component) => component.split('.')[0] ?? component))];
    const body = groupConcurrent(steps).map((group) =>
        group.length === 1
            ? group.map((step) => renderStep(step, '    ')).join('\n')
            : `    parallel {\n${group.map((step) => renderStep(step, '      ')).join('\n')}\n    }`,
    );

    return `// Generated by e2e/telemetry/generate-views.ts
views {
  dynamic view ${id} {
    title '${text(title)}'
    variant sequence

    include ${people.join(', ')}
    include ${components.join(', ')}

${people.map((person) => `    style ${person} {\n      color ${COLORS[person]}\n    }`).join('\n')}

${body.join('\n')}
  }
}
`;
}

async function getLatestTraces(): Promise<Map<string, string>> {
    const end = Math.ceil(Date.now() / 1000) + 60;
    const params = new URLSearchParams({
        q: '{ resource.service.name = "media-kraken-e2e" && span."test.case.name" != nil }',
        start: String(end - 7 * 24 * 60 * 60),
        end: String(end),
        limit: '1000',
    });
    const { traces = [] } = await tempo<{
        traces?: { traceID: string; rootTraceName: string; startTimeUnixNano: string }[];
    }>(`/api/search?${params}`);

    // Later entries override the previous ones, leaving only the latest trace for each test.
    return new Map(
        traces
            .filter(({ rootTraceName }) =>
                options.grep.some((text) => rootTraceName.toLowerCase().includes(text.toLowerCase())),
            )
            .sort((a, b) => Number(BigInt(a.startTimeUnixNano) - BigInt(b.startTimeUnixNano)))
            .map(({ traceID, rootTraceName }) => [rootTraceName, traceID]),
    );
}

async function generateView(name: string, traceId: string): Promise<{ id: string; content: string } | null> {
    const { trace } = await tempo<{ trace: { resourceSpans: { scopeSpans: { spans: OtlpSpan[] }[] }[] } }>(
        `/api/v2/traces/${traceId}`,
    );
    const spans = trace.resourceSpans.flatMap(({ scopeSpans }) => scopeSpans.flatMap((scope) => scope.spans));
    const steps = spans
        .filter((span) => spanAttributes(span).has('http.request.method'))
        .map((span) => parseStep(span, name))
        .filter((step) => options.auth || step.target !== 'Services.Solid')
        .sort((a, b) => Number(a.start - b.start));

    if (steps.length === 0) {
        return null;
    }

    const id = name
        .replace('.spec.ts', '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const [file = '', ...title] = name.split(' > ');

    return { id, content: renderView(id, `${file.replace('.spec.ts', '')} / ${title.join(' / ')}`, steps) };
}

const traces = await getLatestTraces();

if (traces.size === 0) {
    throw new Error("No traces found, record some with 'vp run e2e:trace'");
}

const views = await Promise.all([...traces].map(([name, traceId]) => generateView(name, traceId)));

mkdirSync(OUTPUT_PATH, { recursive: true });

for (const file of readdirSync(OUTPUT_PATH).filter((name) => name.endsWith('.c4'))) {
    rmSync(resolve(OUTPUT_PATH, file));
}

for (const view of views) {
    if (view) {
        writeFileSync(resolve(OUTPUT_PATH, `${view.id}.c4`), view.content);
    }
}

process.stdout.write(
    `Generated ${views.filter(Boolean).length} views in ${OUTPUT_PATH} (${views.filter((view) => !view).length} tests without HTTP traffic)\n`,
);
