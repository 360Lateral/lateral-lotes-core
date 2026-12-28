import { ToolError } from "@lovable.dev/mcp-js";
import type { ToolContext } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "./supabase";

export const BUCKET = "entregables-clientes";
export const TIPOS_MAESTROS = ["diagnostico_inmobiliario", "presentacion_diagnostico"] as const;
const EXTENSIONES = /\.(pdf|png|jpe?g|webp)$/i;

type Cliente = ReturnType<typeof supabaseForUser>;

export function clienteAutenticado(ctx: ToolContext): Cliente {
  if (!ctx.isAuthenticated()) throw new ToolError("No hay una sesión autorizada. Vuelve a conectar Urbanix360.");
  return supabaseForUser(ctx);
}

export function fallo(error: { message?: string; code?: string } | null, accion: string): never {
  const sinPermiso = error?.code === "42501" || /row-level security|permission denied/i.test(error?.message ?? "");
  throw new ToolError(
    sinPermiso
      ? `Tu cuenta no tiene permiso para ${accion}.`
      : `No se pudo ${accion}: ${error?.message ?? "error desconocido"}`,
  );
}

/** Nombre de archivo seguro para la ruta de almacenamiento. */
export function nombreSeguro(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? "";
  const limpio = base.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_");
  if (!limpio || limpio.startsWith(".") || !EXTENSIONES.test(limpio)) {
    throw new ToolError("El archivo debe ser PDF o imagen (png, jpg, webp).");
  }
  return limpio.slice(-120);
}

/**
 * Comprueba que la ruta pertenezca al diagnóstico, que el archivo ya esté subido
 * y que no esté registrado en otro entregable. Devuelve tamaño y tipo.
 */
export async function verificarArchivoSubido(supabase: Cliente, engagementId: string, storagePath: string) {
  const partes = storagePath.split("/");
  if (partes.length !== 2 || partes[0] !== engagementId || !partes[1] || partes[1].includes("..")) {
    throw new ToolError("La ruta del archivo no corresponde a este diagnóstico. Usa la que devolvió crear_enlace_de_carga.");
  }
  const { data: objetos, error } = await supabase.storage.from(BUCKET).list(engagementId, { search: partes[1], limit: 100 });
  if (error) fallo(error, "comprobar el archivo subido");
  const objeto = (objetos ?? []).find((o) => o.name === partes[1]);
  if (!objeto) throw new ToolError("El archivo todavía no está en el almacenamiento. Súbelo primero al enlace de carga.");

  const { data: yaRegistrado, error: errReg } = await supabase
    .from("entregables_engagement")
    .select("id")
    .eq("storage_path", storagePath)
    .limit(1);
  if (errReg) fallo(errReg, "comprobar el archivo subido");
  if (yaRegistrado && yaRegistrado.length > 0) throw new ToolError("Ese archivo ya está registrado como entregable.");

  const meta = (objeto.metadata ?? {}) as { size?: number; mimetype?: string };
  return { tamano: typeof meta.size === "number" ? meta.size : null, mime: meta.mimetype ?? null };
}

export async function quitarArchivo(supabase: Cliente, storagePath: string) {
  try {
    await supabase.storage.from(BUCKET).remove([storagePath]);
  } catch {
    // La limpieza es de mejor esfuerzo.
  }
}
