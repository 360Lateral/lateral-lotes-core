import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listarDiagnosticos from "./tools/listar-diagnosticos";
import listarEntregables from "./tools/listar-entregables";
import crearEnlaceDeCarga from "./tools/crear-enlace-de-carga";
import registrarDocumentoBorrador from "./tools/registrar-documento-borrador";
import reemplazarMaestroBorrador from "./tools/reemplazar-maestro-borrador";

// Vite inserta la referencia estable del proyecto; el emisor debe ser la dirección directa.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "lotes-360-lateral",
  title: "Lotes 360 Lateral",
  version: "0.1.0",
  instructions:
    "Herramientas de Urbanix360 para cargar documentos de diagnósticos con los permisos de la cuenta conectada. Flujo: busca el diagnóstico, confirma el destino con el usuario, crea un enlace temporal de carga, sube el archivo a ese enlace y regístralo. Todo queda en BORRADOR: nada se publica ni se borra desde aquí.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    listarDiagnosticos,
    listarEntregables,
    crearEnlaceDeCarga,
    registrarDocumentoBorrador,
    reemplazarMaestroBorrador,
  ],
});
