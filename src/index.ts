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
    pickFile(options?: { accept?: string[]; multiple?: boolean }): Promise<ScribbleDriveEntry[]>;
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
    delete(collection: string, id: string): Promise<{ deleted: boolean }>;
    /** Ordered by id; page with `after` = last id seen. Max 1000 per call. */
    list<T extends Record<string, unknown>>(
      collection: string,
      options?: { after?: string; limit?: number }
    ): Promise<ScribbleRecord<T>[]>;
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
    syncNow(): Promise<{ ok: boolean }>;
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

export function isRunningInScribbleOS(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__SCRIBBLE_OS__);
}

export function createMockBridge(overrides?: Partial<ScribbleUser>): ScribbleOSBridge {
  const mockUser: ScribbleUser = {
    id: 'dev-user-1',
    email: 'dev@scribbleworkspace.com',
    displayName: 'Scribble Dev',
    plan: 'pro',
    ...overrides,
  };
  // In-memory store for local development (nothing syncs; changes are 'local').
  const records = new Map<string, ScribbleRecord>();
  const listeners = new Set<{ collections: Set<string> | null; handler: (e: ScribbleChangeEvent) => void }>();
  const key = (c: string, id: string) => `${c}\u0000${id}`;
  const notify = (collection: string, id: string) => {
    for (const l of listeners) {
      if (!l.collections || l.collections.has(collection)) l.handler({ collection, id, source: 'local' });
    }
  };
  const onChange = (collections: string[] | null, handler: (e: ScribbleChangeEvent) => void) => {
    const entry = { collections: collections ? new Set(collections) : null, handler };
    listeners.add(entry);
    return () => {
      listeners.delete(entry);
    };
  };
  const mockStatus: ScribbleSyncStatus = {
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
      setBadgeCount: async () => {},
    },
    store: {
      get: async <T extends Record<string, unknown>>(collection: string, id: string) =>
        (records.get(key(collection, id)) as ScribbleRecord<T> | undefined) ?? null,
      put: async <T extends Record<string, unknown>>(collection: string, id: string, data: T) => {
        const rec: ScribbleRecord<T> = {
          collection,
          id,
          data: structuredClone(data),
          synced: true,
          updatedAt: Date.now(),
        };
        records.set(key(collection, id), rec as ScribbleRecord);
        notify(collection, id);
        return rec;
      },
      delete: async (collection: string, id: string) => {
        const deleted = records.delete(key(collection, id));
        if (deleted) notify(collection, id);
        return { deleted };
      },
      list: async <T extends Record<string, unknown>>(
        collection: string,
        options?: { after?: string; limit?: number }
      ) =>
        [...records.values()]
          .filter((r) => r.collection === collection && r.id > (options?.after ?? ''))
          .sort((a, b) => (a.id < b.id ? -1 : 1))
          .slice(0, Math.min(options?.limit ?? 100, 1000)) as ScribbleRecord<T>[],
      onChange,
    },
    sync: {
      subscribe: (channel, handler) => onChange([channel], handler),
      status: async () => mockStatus,
      syncNow: async () => ({ ok: true }),
      onStatus: () => () => {},
    },
    billing: {
      hasEntitlement: async () => true,
      openUpgradeFlow: async () => {},
    },
  };
}

export function getScribbleOS(options?: { allowMockFallback?: boolean }): ScribbleOSBridge {
  if (typeof window !== 'undefined' && window.__SCRIBBLE_OS__) {
    return window.__SCRIBBLE_OS__;
  }
  if (options?.allowMockFallback) {
    return createMockBridge();
  }
  throw new Error(
    'ScribbleOS runtime bridge not detected. Run inside ScribbleOS or pass { allowMockFallback: true }.'
  );
}
