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
  notifications: {
    show(options: ScribbleNotificationOptions): Promise<void>;
    setBadgeCount(count: number): Promise<void>;
  };
  sync: {
    subscribe(channel: string, handler: (payload: unknown) => void): () => void;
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
    sync: {
      subscribe: () => () => {},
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
