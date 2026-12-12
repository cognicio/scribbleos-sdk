/**
 * @scribbleos/sdk — Official runtime bridge & local dev mock for ScribbleOS apps.
 */
export function isRunningInScribbleOS() {
    return typeof window !== 'undefined' && Boolean(window.__SCRIBBLE_OS__);
}
export function createMockBridge(overrides) {
    const mockUser = {
        id: 'dev-user-1',
        email: 'dev@scribbleworkspace.com',
        displayName: 'Scribble Dev',
        plan: 'pro',
        ...overrides,
    };
    // In-memory store for local development (nothing syncs; changes are 'local').
    const records = new Map();
    const listeners = new Set();
    const key = (c, id) => `${c}\u0000${id}`;
    const notify = (collection, id) => {
        for (const l of listeners) {
            if (!l.collections || l.collections.has(collection))
                l.handler({ collection, id, source: 'local' });
        }
    };
    const onChange = (collections, handler) => {
        const entry = { collections: collections ? new Set(collections) : null, handler };
        listeners.add(entry);
        return () => {
            listeners.delete(entry);
        };
    };
    const mockStatus = {
        state: 'idle',
        online: true,
        pending: 0,
        pendingForApp: 0,
        lastSyncAt: null,
        lastError: null,
    };
    return {
        auth: {
            getCurrentUser: async () => mockUser,
            requestSessionToken: async () => 'dev-mock-token',
        },
        drive: {
            pickFile: async () => [],
            readFile: async () => new ArrayBuffer(0),
            writeFile: async (p, data) => ({
                id: 'mock-file',
                name: p.split('/').pop() || 'file',
                path: p,
                isDirectory: false,
                sizeBytes: data.byteLength,
                updatedAt: new Date().toISOString(),
            }),
        },
        notifications: {
            show: async (opts) => {
                console.log('[ScribbleOS Mock Notification]', opts.title, opts.body);
            },
            setBadgeCount: async () => { },
        },
        store: {
            get: async (collection, id) => records.get(key(collection, id)) ?? null,
            put: async (collection, id, data) => {
                const rec = {
                    collection,
                    id,
                    data: structuredClone(data),
                    synced: true,
                    updatedAt: Date.now(),
                };
                records.set(key(collection, id), rec);
                notify(collection, id);
                return rec;
            },
            delete: async (collection, id) => {
                const deleted = records.delete(key(collection, id));
                if (deleted)
                    notify(collection, id);
                return { deleted };
            },
            list: async (collection, options) => [...records.values()]
                .filter((r) => r.collection === collection && r.id > (options?.after ?? ''))
                .sort((a, b) => (a.id < b.id ? -1 : 1))
                .slice(0, Math.min(options?.limit ?? 100, 1000)),
            onChange,
        },
        sync: {
            subscribe: (channel, handler) => onChange([channel], handler),
            status: async () => mockStatus,
            syncNow: async () => ({ ok: true }),
            onStatus: () => () => { },
        },
        billing: {
            hasEntitlement: async () => true,
            openUpgradeFlow: async () => { },
        },
    };
}
export function getScribbleOS(options) {
    if (typeof window !== 'undefined' && window.__SCRIBBLE_OS__) {
        return window.__SCRIBBLE_OS__;
    }
    if (options?.allowMockFallback) {
        return createMockBridge();
    }
    throw new Error('ScribbleOS runtime bridge not detected. Run inside ScribbleOS or pass { allowMockFallback: true }.');
}
