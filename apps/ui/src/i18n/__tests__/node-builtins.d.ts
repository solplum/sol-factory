declare module 'node:fs' {
  export interface Dirent {
    name: string;
    isDirectory(): boolean;
  }
  export function readdirSync(dir: string, opts: { withFileTypes: true }): Dirent[];
  export function readFileSync(file: string, encoding: 'utf8'): string;
  const fs: {
    readdirSync: typeof readdirSync;
    readFileSync: typeof readFileSync;
  };
  export default fs;
}

declare module 'node:path' {
  export function resolve(...segments: string[]): string;
  export function join(...segments: string[]): string;
  export function relative(from: string, to: string): string;
  export function dirname(p: string): string;
  const path: {
    resolve: typeof resolve;
    join: typeof join;
    relative: typeof relative;
    dirname: typeof dirname;
  };
  export default path;
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string;
}
