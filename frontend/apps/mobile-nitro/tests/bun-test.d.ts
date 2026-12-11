/** Minimal ambient declarations for `bun:test` (offline sandbox: no bun-types from the registry). */
declare module 'node:fs' {
  export function readFileSync(path: string, encoding?: BufferEncoding): string;
}
declare module 'node:path' {
  export function join(...parts: string[]): string;
}
interface ImportMeta {
  /** Directory of the current module (Bun). */
  readonly dir: string;
}
/** Minimal ambient for the sandbox (no @types/node; config.ts casts around it). */
declare const process: {
  env: Record<string, string | undefined>;
};
declare module 'bun:test' {
  export interface DescribeFn {
    (name: string, fn: () => void): void;
    skipIf(condition: boolean): DescribeFn;
  }
  export const describe: DescribeFn;
  export function it(name: string, fn: () => void | Promise<void>): void;
  export function test(name: string, fn: () => void | Promise<void>): void;
  export function beforeEach(fn: () => void | Promise<void>): void;
  export function afterEach(fn: () => void | Promise<void>): void;
  export interface Matchers {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toMatchObject(expected: unknown): void;
    toHaveLength(expected: number): void;
    toBeNull(): void;
    toBeDefined(): void;
    toBeUndefined(): void;
    toBeTruthy(): void;
    toBeFalsy(): void;
    toContain(expected: unknown): void;
    toBeGreaterThan(expected: number): void;
    toBeGreaterThanOrEqual(expected: number): void;
    toBeLessThan(expected: number): void;
    toBeLessThanOrEqual(expected: number): void;
    toBeCloseTo(expected: number, precision?: number): void;
    toThrow(expected?: unknown): void;
    toBeInstanceOf(expected: abstract new (...args: never[]) => unknown): void;
    rejects: Matchers;
    resolves: Matchers;
    not: Matchers;
  }
  export function expect(actual: unknown): Matchers;
}
