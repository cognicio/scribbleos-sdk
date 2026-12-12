/**
 * @scribbleos/sdk — Official runtime bridge & local dev mock for ScribbleOS apps.
 */
export interface ScribbleUser {
    id: string;
    email: string;
    displayName: string;
    plan: string;
    avatarUrl?: string;
}
export interface ScribbleDriveEntry {
    id: string;
    name: string;
    path: string;
    isDirectory: boolean;
    sizeBytes: number;
    updatedAt: string;
}
export interface ScribbleNotificationOptions {
    title: string;
    body: string;
    icon?: string;
    actionUrl?: string;
}
/** A record in the app's local-first store. `data` is any JSON object (≤ 1 MB). */
export interface ScribbleRecord<T extends Record<string, unknown> = Record<string, unknown>> {
    collection: string;
    id: string;
    data: T;
    /** False while the latest local change has not reached the server yet. */
    synced: boolean;
    updatedAt: number;
}
export interface ScribbleChangeEvent {
    collection: string;
    id: string;
    /** 'local' = written on this device; 'remote' = arrived from another device (or a merge). */
    source: 'local' | 'remote';
}
export interface ScribbleSyncStatus {
    state: 'idle' | 'syncing' | 'offline' | 'signed-out' | 'error';
    online: boolean;
    /** Records waiting to be sent, across all apps on this device. */
    pending: number;
    pendingForApp?: number;
    lastSyncAt: number | null;
    lastError: string | null;
}
export interface ScribbleOSBridge {
    auth: {
        getCurrentUser(): Promise<ScribbleUser | null>;
        requestSessionToken(scopes: string[]): Promise<string>;
    };
    drive: {
        pickFile(options?: {
            accept?: string[];
            multiple?: boolean;
        }): Promise<ScribbleDriveEntry[]>;
        readFile(entryId: string): Promise<ArrayBuffer>;
        writeFile(path: string, data: ArrayBuffer): Promise<ScribbleDriveEntry>;
    };
    /**
     * Local-first storage (permission `scribble.store`). Reads and writes hit the device and work
     * offline; ScribbleOS syncs them end-to-end encrypted across the user's devices in the background.
     * Concurrent edits are merged per top-level field. Use random ids (e.g. crypto.randomUUID()).
     */
    store: {
        get<T extends Record<string, unknown>>(collection: string, id: string): Promise<ScribbleRecord<T> | null>;
        put<T extends Record<string, unknown>>(collection: string, id: string, data: T): Promise<ScribbleRecord<T>>;
        delete(collection: string, id: string): Promise<{
            deleted: boolean;
        }>;
        /** Ordered by id; page with `after` = last id seen. Max 1000 per call. */
        list<T extends Record<string, unknown>>(collection: string, options?: {
            after?: string;
            limit?: number;
        }): Promise<ScribbleRecord<T>[]>;
        /** `collections` null = all of this app's collections. Returns an unsubscribe function. */
        onChange(collections: string[] | null, handler: (event: ScribbleChangeEvent) => void): () => void;
    };
    notifications: {
        show(options: ScribbleNotificationOptions): Promise<void>;
        setBadgeCount(count: number): Promise<void>;
    };
    sync: {
        /** Change events for one store collection. */
        subscribe(channel: string, handler: (payload: unknown) => void): () => void;
        status(): Promise<ScribbleSyncStatus>;
        syncNow(): Promise<{
            ok: boolean;
        }>;
        onStatus(handler: (status: ScribbleSyncStatus) => void): () => void;
    };
    billing: {
        hasEntitlement(featureKey: string): Promise<boolean>;
        openUpgradeFlow(planKey?: string): Promise<void>;
    };
}
declare global {
    interface Window {
        __SCRIBBLE_OS__?: ScribbleOSBridge;
    }
}
export declare function isRunningInScribbleOS(): boolean;
export declare function createMockBridge(overrides?: Partial<ScribbleUser>): ScribbleOSBridge;
export declare function getScribbleOS(options?: {
    allowMockFallback?: boolean;
}): ScribbleOSBridge;
