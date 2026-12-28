import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { clienteAutenticado, fallo } from "../helpers";

export default defineTool({
  name: "listar_diagnosticos",
  title: "Listar diagnósticos",
  description:
    "Lista los diagnósticos (engagements) que la cuenta conectada puede ver, con el lote, el cliente y el estado. Úsalo para encontrar el diagnóstico de destino antes de cargar un documento.",
  inputSchema: {
    buscar: z.string().trim().max(80).optional().describe("Texto para filtrar por nombre de lote o de cliente."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ buscar }, ctx) => {
    const supabase = clienteAutenticado(ctx);
    const { data, error } = await supabase
      .from("engagements_lote")
      .select(
        "id, estado, fecha_sla_objetivo, lote:lotes(nombre_lote, ciudad), cliente:perfiles!engagements_lote_cliente_id_fkey(nombre)",
      )
      .order("created_at", { ascending: false })
      .order("id")
      .limit(500);
    if (error) fallo(error, "listar los diagnósticos");
    const q = buscar?.toLowerCase();
    const diagnosticos = ((data ?? []) as any[])
      .map((e) => ({
        engagement_id: e.id as string,
        lote: (e.lote?.nombre_lote ?? null) as string | null,
        ciudad: (e.lote?.ciudad ?? null) as string | null,
        cliente: (e.cliente?.nombre ?? null) as string | null,
        estado: e.estado as string,
        fecha_sla_objetivo: (e.fecha_sla_objetivo ?? null) as string | null,
      }))
      .filter((d) => !q || `${d.lote ?? ""} ${d.cliente ?? ""}`.toLowerCase().includes(q));
    return {
      content: [{ type: "text", text: JSON.stringify(diagnosticos) }],
      structuredContent: { diagnosticos },
    };
  },
});
