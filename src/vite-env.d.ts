/// <reference types="vite/client" />

declare module "node:fs" {
  export function existsSync(p: string | URL): boolean;
  export function readFileSync(p: string | URL, enc: "utf8"): string;
  export function statSync(p: string | URL): { size: number };
}
