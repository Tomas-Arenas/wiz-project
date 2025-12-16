declare module 'dorita980' {
  interface LocalOptions {
    blid: string;
    password: string;
    host: string;
    port: number;
  }

  class Local {
    constructor(blid: string, password: string, host: string, port?: number);
    on(event: 'connect', callback: () => void): void;
    on(event: 'error', callback: (err: any) => void): void;
    start(): Promise<void>;
    stop(): Promise<void>;
    dock(): Promise<void>;
    end(): void;
  }
}