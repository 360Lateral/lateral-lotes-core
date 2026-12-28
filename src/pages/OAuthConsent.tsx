import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Logo from "@/components/ui/Logo";
import { Button } from "@/components/ui/button";

type Detalles = {
  client?: { name?: string; client_name?: string };
  redirect_uri?: string;
  redirect_url?: string;
  redirect_to?: string;
  scope?: string;
};
type Respuesta = { data: Detalles | null; error: { message: string } | null };
type OAuthApi = {
  getAuthorizationDetails: (id: string) => Promise<Respuesta>;
  approveAuthorization: (id: string) => Promise<Respuesta>;
  denyAuthorization: (id: string) => Promise<Respuesta>;
};
const oauth = (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

const ETIQUETAS: Record<string, string> = {
  openid: "Confirmar tu identidad",
  email: "Compartir tu correo electrónico",
  profile: "Compartir tu perfil básico",
};

const dominio = (uri?: string) => {
  try {
    return uri ? new URL(uri).host : null;
  } catch {
    return null;
  }
};

const OAuthConsent = () => {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [detalles, setDetalles] = useState<Detalles | null>(null);
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let activo = true;
    (async () => {
      if (!authorizationId) return setError("El enlace de conexión no es válido o está incompleto.");
      const { data: sess } = await supabase.auth.getSession();
      if (!activo) return;
      if (!sess.session) {
        const next = window.location.pathname + window.location.search;
        window.location.href = "/login?next=" + encodeURIComponent(next);
        return;
      }
      setCorreo(sess.session.user.email ?? "");
      try {
        const { data, error } = await oauth.getAuthorizationDetails(authorizationId);
        if (!activo) return;
        if (error) return setError("La solicitud de conexión no es válida o ya caducó. Vuelve a iniciarla desde Claude.");
        const inmediato = data?.redirect_url ?? data?.redirect_to;
        if (inmediato && !data?.client) {
          window.location.href = inmediato;
          return;
        }
        setDetalles(data ?? {});
      } catch {
        if (activo) setError("No se pudo cargar la solicitud de conexión. Intenta de nuevo.");
      }
    })();
    return () => {
      activo = false;
    };
  }, [authorizationId]);

  const decidir = async (aprobar: boolean) => {
    setOcupado(true);
    try {
      const { data, error } = aprobar
        ? await oauth.approveAuthorization(authorizationId)
        : await oauth.denyAuthorization(authorizationId);
      const destino = data?.redirect_url ?? data?.redirect_to;
      if (error || !destino) {
        setOcupado(false);
        return setError(
          aprobar
            ? "No se pudo aprobar la conexión. Vuelve a iniciarla desde Claude."
            : "No se pudo cancelar la conexión. Puedes cerrar esta pestaña.",
        );
      }
      window.location.href = destino;
    } catch {
      setOcupado(false);
      setError("Ocurrió un error inesperado. Intenta de nuevo.");
    }
  };

  const cambiarCuenta = async () => {
    const next = window.location.pathname + window.location.search;
    await supabase.auth.signOut({ scope: "local" });
    window.location.href = "/login?next=" + encodeURIComponent(next);
  };

  const cliente = detalles?.client?.name ?? detalles?.client?.client_name ?? "Una aplicación";
  const permisos = (detalles?.scope ?? "").split(/\s+/).filter(Boolean);
  const host = dominio(detalles?.redirect_uri);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted px-4 py-8">
      <main className="w-full max-w-md rounded-lg border border-gray-light bg-card p-6 sm:p-8">
        <div className="mb-4 flex justify-center">
          <Logo variant="on-white" />
        </div>
        {error ? (
          <div className="space-y-4 text-center">
            <h1 className="font-heading text-lg font-semibold text-foreground">No se pudo completar la conexión</h1>
            <p className="font-body text-base text-muted-foreground" role="alert">{error}</p>
            <a href="/" className="font-body text-sm text-primary underline">Volver al inicio</a>
          </div>
        ) : !detalles ? (
          <p className="text-center font-body text-base text-muted-foreground">Cargando solicitud…</p>
        ) : (
          <div className="space-y-5">
            <h1 className="text-center font-heading text-lg font-semibold text-foreground">
              Conectar {cliente} con Urbanix360
            </h1>
            <p className="font-body text-base text-foreground">
              Esto permite que {cliente} use Urbanix360 en tu nombre: ver tus diagnósticos y cargar documentos en borrador.
            </p>
            <div className="rounded-md bg-muted px-3 py-3 font-body text-sm text-muted-foreground space-y-1 break-words">
              <p>Cuenta: <span className="font-semibold text-foreground">{correo}</span></p>
              {host && <p>Aplicación: <span className="font-semibold text-foreground">{host}</span></p>}
            </div>
            {permisos.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 font-body text-sm text-foreground">
                {permisos.map((p) => (
                  <li key={p}>{ETIQUETAS[p] ?? `Permiso adicional solicitado: ${p}`}</li>
                ))}
              </ul>
            )}
            <p className="font-body text-sm text-muted-foreground">
              No omite los permisos de tu cuenta: solo podrá hacer lo que tú ya puedes hacer. No puede publicar ni borrar documentos.
            </p>
            <div className="flex flex-col gap-2">
              <Button className="w-full" disabled={ocupado} onClick={() => decidir(true)}>
                {ocupado ? "Procesando…" : "Aprobar conexión"}
              </Button>
              <Button variant="outline" className="w-full" disabled={ocupado} onClick={() => decidir(false)}>
                Cancelar conexión
              </Button>
              <button
                type="button"
                onClick={cambiarCuenta}
                disabled={ocupado}
                className="min-h-11 font-body text-sm text-primary underline"
              >
                Usar otra cuenta
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default OAuthConsent;
