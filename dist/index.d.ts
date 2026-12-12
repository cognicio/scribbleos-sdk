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
        pickFile(options?: {
            accept?: string[];
            multiple?: boolean;
        }): Promise<ScribbleDriveEntry[]>;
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
export declare function isRunningInScribbleOS(): boolean;
export declare function createMockBridge(overrides?: Partial<ScribbleUser>): ScribbleOSBridge;
export declare function getScribbleOS(options?: {
    allowMockFallback?: boolean;
}): ScribbleOSBridge;
