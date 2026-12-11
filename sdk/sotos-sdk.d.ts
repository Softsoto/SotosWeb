// Tipos del SDK de Sotos (versión 1.1) · © 2026 Sebastian Sotomontes · MIT
// Para el autocompletado: /// <reference path="sotos-sdk.d.ts" /> al inicio de tu app.js

declare namespace Sotos {
  type Permission = "files.read" | "files.write" | "storage" | "notify" | "user" | "net" | "microphone" | "camera" | "nas.read";
  interface FileRef { id: string; name: string; size: number; type: string; ext?: string; mtime?: number; /** vino de «Desde este equipo» */ local?: true }
  interface Theme { dark: boolean; accent: string }
  interface Layout { /** celular o ventana de menos de 620 px */ mobile: boolean; /** pantalla táctil */ touch: boolean; width: number; height: number }
  interface Info { app: { id: string; name: string; version: string }; lang: string; theme: Theme; layout?: Layout; user?: { name: string } }
  interface Volume { name: string; fstype: string; size: number; used: number; avail: number }
  interface NasAlert { level: "aviso" | "critico"; title: string; detail: string; since: number }
  interface PickOptions { title?: string; /** tipos de Sotos: "img", "audio", "video", "pdf", "docx", "xlsx", "txt", "code"… */ types?: string[]; /** extensiones sin punto */ exts?: string[]; multiple?: boolean }
  interface SaveOptions { name: string; data: Blob | ArrayBuffer | ArrayBufferView | string | object; type?: string; title?: string }
  interface Events { theme: Theme; open: FileRef; layout: Layout }
  interface SDK {
    readonly version: 1.1;
    /** se actualiza solo; también queda html[data-sotos-mobile] y html[data-sotos-touch] para el CSS */
    readonly layout: Layout;
    /** almacenamiento del servidor, solo lectura (permiso «nas.read», solo para administradores) */
    nas: { status(): Promise<{ tools: Record<string, boolean>; alerts: number }>; volumes(): Promise<Volume[]>; alerts(): Promise<NasAlert[]> };
    readonly ready: Promise<Info>;
    user(): Promise<{ name: string; lang: string; avatar: string | null }>;
    files: {
      pick(options?: PickOptions): Promise<FileRef[]>;
      read(file: FileRef | string): Promise<Blob>;
      save(options: SaveOptions): Promise<FileRef | null>;
      write(file: FileRef | string, data: SaveOptions["data"]): Promise<FileRef>;
      /** archivos que la persona ya le dio a la app antes (en este navegador) y que siguen existiendo */
      recent(): Promise<FileRef[]>;
      forget(file: FileRef | string): Promise<boolean>;
      pickFolder(options?: { title?: string }): Promise<FileRef | null>;
      saveIn(folder: FileRef | string, options: { name: string; data: SaveOptions["data"]; type?: string }): Promise<FileRef>;
    };
    notify(n: { title: string; body?: string } | string): Promise<true>;
    /** internet (permiso «net»): solo HTTPS y solo a los sitios declarados en «hosts» del manifiesto */
    net: { fetch(url: string, o?: { method?: string; headers?: Record<string, string>; body?: string | object; /** true: no usar la respuesta guardada del último minuto (datos en vivo) */ fresh?: boolean }): Promise<{ ok: boolean; status: number; type: string; json<T = unknown>(): Promise<T>; text(): Promise<string>; blob(): Promise<Blob> }> };
    storage: { get<T = unknown>(key: string): Promise<T | null>; set(key: string, value: unknown): Promise<true>; remove(key: string): Promise<true>; keys(): Promise<string[]> };
    window: { setTitle(title: string): Promise<true>; close(): Promise<true> };
    on<K extends keyof Events>(event: K, handler: (data: Events[K]) => void): () => void;
  }
}
declare const sotos: Sotos.SDK;
