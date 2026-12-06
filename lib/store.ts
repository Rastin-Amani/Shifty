/**
 * PocketBase repository for the single local user.
 *
 * The schedule is one record, read and written whole; an override is one
 * record per date. Every call is server-side with a superuser token, so the
 * collections stay closed to the public API.
 */

import { randomBytes } from 'node:crypto';

import type { Override, Rotation } from './schedule.ts';

const USER_ID = 'local';
const PAGE_SIZE = 500;
const TOKEN_TTL_MS = 30 * 60_000;

const BASE = (process.env.POCKETBASE_URL ?? '').replace(/\/+$/, '');
const IDENTITY = process.env.POCKETBASE_IDENTITY ?? '';
const PASSWORD = process.env.POCKETBASE_PASSWORD ?? '';
const TIMEOUT_MS = Number(process.env.POCKETBASE_TIMEOUT ?? 10) * 1000;
const USER_AGENT = `Shifty/${process.env.APP_VERSION ?? '0.4.0'}`;

/** The schedule database could not be reached, read, or written. */
export class StoreError extends Error {
    override name = 'StoreError';
}

export type StoredSchedule = { id: string; rotation: Rotation; token: string };

type PbRecord = { id: string; [field: string]: unknown };

let auth: { token: string; expires: number } = { token: '', expires: 0 };

type CallOptions = {
    body?: unknown;
    query?: Record<string, string | number>;
    auth?: boolean;
    retry?: boolean;
};

async function call(method: string, path: string, options: CallOptions = {}): Promise<unknown> {
    const { body, query, auth: withAuth = true, retry = true } = options;
    if (!BASE) {
        throw new StoreError(
            'The schedule database is not configured. Set POCKETBASE_URL in .env.'
        );
    }
    const url = new URL(BASE + path);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new StoreError('POCKETBASE_URL must start with http:// or https://.');
    }
    for (const [key, value] of Object.entries(query ?? {})) {
        url.searchParams.set(key, String(value));
    }

    const headers: Record<string, string> = {
        Accept: 'application/json',
        // Cloudflare in front of the instance blocks unknown bots (error 1010),
        // so identify the app instead of sending the default fetch agent.
        'User-Agent': USER_AGENT,
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (withAuth) headers.Authorization = await token();

    let response: Response;
    try {
        response = await fetch(url, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            cache: 'no-store',
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
    } catch {
        throw new StoreError('The schedule database is unreachable.');
    }

    if (response.status === 401 && withAuth && retry) {
        auth = { token: '', expires: 0 };
        await token();
        return call(method, path, { ...options, retry: false });
    }
    if (!response.ok) {
        let detail = '';
        try {
            const payload = (await response.json()) as { message?: string };
            detail = payload.message ?? '';
        } catch {
            detail = '';
        }
        throw new StoreError(detail || `The schedule database returned ${response.status}.`);
    }
    if (response.status === 204) return {};
    const text = await response.text();
    return text ? JSON.parse(text) : {};
}

async function token(): Promise<string> {
    if (auth.token && Date.now() < auth.expires) return auth.token;
    if (!IDENTITY || !PASSWORD) {
        throw new StoreError(
            'The schedule database needs POCKETBASE_IDENTITY and POCKETBASE_PASSWORD in .env.'
        );
    }
    const payload = (await call('POST', '/api/collections/_superusers/auth-with-password', {
        body: { identity: IDENTITY, password: PASSWORD },
        auth: false,
    })) as { token?: string };
    if (!payload.token) throw new StoreError('The schedule database did not return a token.');
    auth = { token: payload.token, expires: Date.now() + TOKEN_TTL_MS };
    return payload.token;
}

async function records(collection: string, filter: string): Promise<PbRecord[]> {
    const items: PbRecord[] = [];
    for (let page = 1; ; page += 1) {
        const payload = (await call('GET', `/api/collections/${collection}/records`, {
            query: { filter, perPage: PAGE_SIZE, page },
        })) as { items?: PbRecord[] };
        const batch = payload.items ?? [];
        items.push(...batch);
        if (batch.length < PAGE_SIZE) return items;
    }
}

function parseRotation(record: PbRecord): Rotation {
    try {
        const types = (
            record.types as {
                name: string;
                start: string;
                end: string;
                nextDay?: boolean;
            }[]
        ).map((item) => ({
            name: String(item.name),
            start: String(item.start),
            end: String(item.end),
            ...(item.nextDay === true ? { nextDay: true } : {}),
        }));
        const cycle = (record.cycle as (number | null)[]).map((item) =>
            item === null ? null : Number(item)
        );
        return {
            types,
            cycle,
            anchor: String(record.anchor_date),
            timezone: String(record.timezone),
        };
    } catch {
        throw new StoreError('The stored rotation is unreadable.');
    }
}

async function scheduleRecord(): Promise<PbRecord | null> {
    const found = await records('schedule', `user_id='${USER_ID}'`);
    return found[0] ?? null;
}

export async function loadSchedule(): Promise<StoredSchedule | null> {
    const record = await scheduleRecord();
    if (!record) return null;
    return {
        id: String(record.id),
        rotation: parseRotation(record),
        token: String(record.ics_token),
    };
}

/** `existing` lets the caller reuse a cached read: one PATCH, no lookup first. */
export async function saveSchedule(
    rotation: Rotation,
    existing: StoredSchedule | null
): Promise<StoredSchedule> {
    const token = existing ? existing.token : randomBytes(24).toString('base64url');
    const body = {
        user_id: USER_ID,
        anchor_date: rotation.anchor,
        timezone: rotation.timezone,
        types: rotation.types,
        cycle: rotation.cycle,
        ics_token: token,
        updated_at: new Date().toISOString(),
    };
    if (existing) {
        await call('PATCH', `/api/collections/schedule/records/${existing.id}`, { body });
        return { id: existing.id, rotation, token };
    }
    const created = (await call('POST', '/api/collections/schedule/records', { body })) as PbRecord;
    return { id: created.id, rotation, token };
}

export async function rotateToken(): Promise<string> {
    const existing = await scheduleRecord();
    if (!existing) throw new StoreError('There is no rotation to share yet.');
    const token = randomBytes(24).toString('base64url');
    await call('PATCH', `/api/collections/schedule/records/${existing.id}`, {
        body: { ics_token: token, updated_at: new Date().toISOString() },
    });
    return token;
}

export async function deleteSchedule(): Promise<void> {
    for (const record of await records('schedule', `user_id='${USER_ID}'`)) {
        await call('DELETE', `/api/collections/schedule/records/${record.id}`);
    }
    for (const record of await records('day_override', `user_id='${USER_ID}'`)) {
        await call('DELETE', `/api/collections/day_override/records/${record.id}`);
    }
}

export async function overridesFor(start: string, end: string): Promise<Record<string, Override>> {
    const filter = `user_id='${USER_ID}' && date>='${start}' && date<='${end}'`;
    const overrides: Record<string, Override> = {};
    for (const record of await records('day_override', filter)) {
        const kind = String(record.kind);
        overrides[String(record.date)] = {
            kind: kind === 'off' ? 'off' : 'shift',
            label: String(record.label ?? ''),
            start: record.start ? String(record.start) : undefined,
            end: record.end_time ? String(record.end_time) : undefined,
        };
    }
    return overrides;
}

/** The stored row for one day, when the caller needs to read and write it
    alongside another request instead of paying two round trips in series. */
export async function overrideRecord(day: string): Promise<PbRecord | null> {
    const found = await records('day_override', `user_id='${USER_ID}' && date='${day}'`);
    return found[0] ?? null;
}

export async function setOverride(
    existing: PbRecord | null,
    day: string,
    override: Override
): Promise<void> {
    const body = {
        user_id: USER_ID,
        date: day,
        kind: override.kind,
        label: override.label ?? '',
        start: override.start ?? '',
        end_time: override.end ?? '',
    };
    if (existing) {
        await call('PATCH', `/api/collections/day_override/records/${existing.id}`, { body });
    } else {
        await call('POST', '/api/collections/day_override/records', { body });
    }
}

export async function clearOverride(existing: PbRecord | null): Promise<void> {
    if (existing) await call('DELETE', `/api/collections/day_override/records/${existing.id}`);
}
