import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { clienteAutenticado, fallo, quitarArchivo, verificarArchivoSubido } from "../helpers";

export default defineTool({
  name: "registrar_documento_borrador",
  title: "Registrar documento en borrador",
  description:
    "Paso 2 para cargar un documento: registra como entregable en BORRADOR (versión 1, no visible para el cliente) un archivo ya subido con crear_enlace_de_carga. No publica nada. Para sustituir un entregable maestro existente usa reemplazar_maestro_borrador.",
  inputSchema: {
    engagement_id: z.string().uuid().describe("Id del diagnóstico de destino."),
    storage_path: z.string().min(1).max(400).describe("Ruta devuelta por crear_enlace_de_carga."),
    tipo: z
      .enum(["diagnostico_inmobiliario", "presentacion_diagnostico", "informe_area", "documento_soporte", "otro"])
      .describe("Tipo de entregable. Usa documento_soporte para documentos del activo."),
    nombre: z.string().trim().min(1).max(200).describe("Nombre visible del documento."),
    notas: z.string().trim().max(2000).optional().describe("Notas internas opcionales."),
    tipo_analisis_id: z.string().uuid().optional().describe("Área de análisis a la que se liga, si aplica."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ engagement_id, storage_path, tipo, nombre, notas, tipo_analisis_id }, ctx) => {
    const supabase = clienteAutenticado(ctx);
    const { tamano, mime } = await verificarArchivoSubido(supabase, engagement_id, storage_path);
    const { data, error } = await supabase
      .from("entregables_engagement")
      .insert({
        engagement_id,
        tipo,
        nombre,
        storage_path,
        mime_type: mime,
        tamano_bytes: tamano,
        estado: "borrador",
        version: 1,
        notas: notas || null,
        subido_por: ctx.getUserId(),
        tipo_analisis_id: tipo_analisis_id ?? null,
      })
      .select("id, version, estado")
      .single();
    if (error || !data) {
      await quitarArchivo(supabase, storage_path);
      fallo(error, "registrar el documento (el archivo subido se retiró)");
    }
    const resultado = { entregable_id: data.id as string, version: data.version as number, estado: data.estado as string };
    return {
      content: [{ type: "text", text: `Documento registrado en borrador: ${JSON.stringify(resultado)}` }],
      structuredContent: resultado,
    };
  },
});
