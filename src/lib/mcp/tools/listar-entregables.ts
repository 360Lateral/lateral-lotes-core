import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { clienteAutenticado, fallo } from "../helpers";

export default defineTool({
  name: "listar_entregables",
  title: "Listar entregables de un diagnóstico",
  description:
    "Lista los entregables de un diagnóstico: tipo, nombre, versión, estado (borrador, publicado o archivado) y si son archivo o enlace externo.",
  inputSchema: {
    engagement_id: z.string().uuid().describe("Id del diagnóstico, tomado de listar_diagnosticos."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ engagement_id }, ctx) => {
    const supabase = clienteAutenticado(ctx);
    const { data, error } = await supabase
      .from("entregables_engagement")
      .select("id, tipo, nombre, version, estado, storage_path, url_externa, tipo_analisis_id, created_at")
      .eq("engagement_id", engagement_id)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(500);
    if (error) fallo(error, "listar los entregables");
    const entregables = ((data ?? []) as any[]).map((e) => ({
      entregable_id: e.id as string,
      tipo: e.tipo as string,
      nombre: e.nombre as string,
      version: e.version as number,
      estado: e.estado as string,
      origen: e.storage_path ? "archivo" : "enlace_externo",
      archivo: e.storage_path ? String(e.storage_path).split("/").pop()!.replace(/^\d+_/, "") : null,
      tipo_analisis_id: (e.tipo_analisis_id ?? null) as string | null,
      creado: e.created_at as string,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(entregables) }],
      structuredContent: { entregables },
    };
  },
});
