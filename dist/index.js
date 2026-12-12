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
        sync: {
            subscribe: () => () => { },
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
