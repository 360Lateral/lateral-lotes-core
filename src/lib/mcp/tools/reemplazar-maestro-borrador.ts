import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { clienteAutenticado, fallo, quitarArchivo, TIPOS_MAESTROS, verificarArchivoSubido } from "../helpers";

export default defineTool({
  name: "reemplazar_maestro_borrador",
  title: "Reemplazar maestro en borrador",
  description:
    "Reemplaza un entregable maestro (Diagnóstico Inmobiliario o Presentación) que está en BORRADOR por un PDF ya subido con crear_enlace_de_carga. Crea una versión nueva en borrador y deja la anterior archivada, sin borrarla. No funciona sobre maestros publicados ni publica nada. Confirma con el usuario antes de usarlo.",
  inputSchema: {
    entregable_id: z.string().uuid().describe("Id del entregable maestro en borrador, tomado de listar_entregables."),
    storage_path: z.string().min(1).max(400).describe("Ruta del PDF devuelta por crear_enlace_de_carga para el mismo diagnóstico."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ entregable_id, storage_path }, ctx) => {
    const supabase = clienteAutenticado(ctx);
    const { data: ant, error: errLoad } = await supabase
      .from("entregables_engagement")
      .select("engagement_id, tipo, nombre, version, notas, tipo_analisis_id, estado")
      .eq("id", entregable_id)
      .maybeSingle();
    if (errLoad) fallo(errLoad, "consultar el entregable");
    if (!ant) throw new ToolError("No se encontró ese entregable o tu cuenta no puede verlo.");
    if (!(TIPOS_MAESTROS as readonly string[]).includes(ant.tipo)) {
      throw new ToolError("Ese entregable no es un maestro (Diagnóstico Inmobiliario o Presentación).");
    }
    if (ant.estado !== "borrador") {
      throw new ToolError(`Solo se reemplazan maestros en borrador; este está ${ant.estado}.`);
    }
    if (!/\.pdf$/i.test(storage_path)) throw new ToolError("El reemplazo de un maestro debe ser un PDF.");

    const { tamano, mime } = await verificarArchivoSubido(supabase, ant.engagement_id, storage_path);
    const { data: nuevo, error: errIns } = await supabase
      .from("entregables_engagement")
      .insert({
        engagement_id: ant.engagement_id,
        tipo: ant.tipo,
        nombre: ant.nombre,
        storage_path,
        mime_type: mime ?? "application/pdf",
        tamano_bytes: tamano,
        estado: "borrador",
        version: (ant.version ?? 1) + 1,
        notas: ant.notas,
        subido_por: ctx.getUserId(),
        tipo_analisis_id: ant.tipo_analisis_id ?? null,
      })
      .select("id, version")
      .single();
    if (errIns || !nuevo) {
      await quitarArchivo(supabase, storage_path);
      fallo(errIns, "crear la nueva versión (el archivo subido se retiró)");
    }

    const { error: errArch } = await supabase
      .from("entregables_engagement")
      .update({ estado: "archivado" })
      .eq("id", entregable_id);
    if (errArch) {
      // Sin archivar la anterior quedarían dos borradores: se deshace la nueva versión.
      await supabase.from("entregables_engagement").delete().eq("id", nuevo.id);
      await quitarArchivo(supabase, storage_path);
      fallo(errArch, "archivar la versión anterior (no se aplicó el reemplazo)");
    }
    const resultado = {
      entregable_id: nuevo.id as string,
      version: nuevo.version as number,
      estado: "borrador",
      version_anterior_archivada: entregable_id,
    };
    return {
      content: [{ type: "text", text: `Maestro reemplazado en borrador: ${JSON.stringify(resultado)}` }],
      structuredContent: resultado,
    };
  },
});
