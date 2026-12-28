import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { BUCKET, clienteAutenticado, fallo, nombreSeguro } from "../helpers";

export default defineTool({
  name: "crear_enlace_de_carga",
  title: "Crear enlace temporal de carga",
  description:
    "Paso 1 para cargar un documento: devuelve un enlace temporal y privado para subir un archivo (PDF o imagen, máximo 25 MB) a un diagnóstico. Sube el archivo con una petición PUT a ese enlace y luego llama a registrar_documento_borrador o reemplazar_maestro_borrador con la ruta devuelta. Confirma con el usuario el diagnóstico de destino antes de usarlo.",
  inputSchema: {
    engagement_id: z.string().uuid().describe("Id del diagnóstico de destino."),
    nombre_archivo: z.string().trim().min(1).max(200).describe("Nombre del archivo con su extensión, por ejemplo DI_E2_2026.pdf."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async ({ engagement_id, nombre_archivo }, ctx) => {
    const supabase = clienteAutenticado(ctx);
    const { data: eng, error: errEng } = await supabase
      .from("engagements_lote")
      .select("id")
      .eq("id", engagement_id)
      .maybeSingle();
    if (errEng) fallo(errEng, "consultar el diagnóstico");
    if (!eng) throw new ToolError("No se encontró ese diagnóstico o tu cuenta no puede verlo.");

    const storage_path = `${engagement_id}/${Date.now()}_${nombreSeguro(nombre_archivo)}`;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(storage_path);
    if (error || !data) fallo(error, "crear el enlace de carga");
    const resultado = {
      storage_path,
      url_de_carga: data.signedUrl,
      instrucciones:
        'Sube el archivo con: curl -X PUT -H "Content-Type: application/pdf" --data-binary @"RUTA_DEL_ARCHIVO" "URL_DE_CARGA" (ajusta Content-Type si es imagen). El enlace caduca en unas horas y solo sirve para este archivo. Después registra el documento con storage_path.',
    };
    return { content: [{ type: "text", text: JSON.stringify(resultado) }], structuredContent: resultado };
  },
});
