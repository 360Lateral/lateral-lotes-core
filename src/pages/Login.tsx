import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/contexts/AuthContext";

import Logo from "@/components/ui/Logo";
import Seo from "@/components/Seo";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

type Tab = "login" | "register";

const Login = () => {
  const [searchParams] = useSearchParams();
  const perfilParam = searchParams.get("perfil"); // "propietario" | "desarrollador" | "comisionista"
  const [tab, setTab] = useState<Tab>(perfilParam ? "register" : "login");
  // Ruta de retorno (p. ej. la aprobación de una conexión externa); solo rutas locales válidas.
  const nextRaw = searchParams.get("next");
  const nextPath = nextRaw ? oauthReturnPath(nextRaw) : null;
  const retorno = nextPath && nextPath !== "/" ? nextPath : null;
  const urlRetorno = retorno ? new URL(retorno, window.location.origin).href : window.location.origin;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const navigate = useNavigate();
  const { user, userType, loading: authLoading, isAdminOrExperto, isPropietario, isDesarrollador, isComisionista } = useAuth();

  // Redirect based on AuthContext state after login
  useEffect(() => {
    if (!loginSuccess || authLoading) return;
    if (!user) return;

    if (retorno) {
      navigate(retorno, { replace: true });
    } else if (isAdminOrExperto) {
      navigate("/dashboard", { replace: true });
    } else if (isComisionista) {
      navigate("/comisionista", { replace: true });
    } else if (isPropietario) {
      navigate("/portal", { replace: true });
    } else if (isDesarrollador) {
      navigate("/mercado", { replace: true });
    } else {
      navigate("/mercado", { replace: true });
    }
  }, [loginSuccess, authLoading, user, isAdminOrExperto, isPropietario, isComisionista, isDesarrollador, userType, navigate, retorno]);

  // Also redirect if user arrives at /login already authenticated
  useEffect(() => {
    if (authLoading || !user || loginSuccess) return;
    if (retorno) {
      navigate(retorno, { replace: true });
    } else if (isAdminOrExperto) {
      navigate("/dashboard", { replace: true });
    } else if (isComisionista) {
      navigate("/comisionista", { replace: true });
    } else if (isPropietario) {
      navigate("/portal", { replace: true });
    } else {
      navigate("/mercado", { replace: true });
    }
  }, [authLoading, user, isAdminOrExperto, isPropietario, isComisionista, navigate, loginSuccess, retorno]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        setError("Correo o contraseña incorrectos. Intenta de nuevo.");
        return;
      }

      // Signal that login was successful — let useEffect handle redirect
      // after AuthContext finishes loading roles
      setLoginSuccess(true);
    } catch (err) {
      console.error("Login error:", err);
      setError("Ocurrió un error inesperado. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      const { error } = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: urlRetorno,
      });
      if (error) {
        setError("Error al iniciar sesión con Google. Intenta de nuevo.");
      }
    } catch (err) {
      console.error("Google sign-in error:", err);
      setError("Error al iniciar sesión con Google.");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const { error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName || undefined,
          user_type: perfilParam || undefined,
        },
        emailRedirectTo: urlRetorno,
      },
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    setSuccess("¡Registro exitoso! Revisa tu correo para confirmar tu cuenta.");
    setLoading(false);
  };

  const perfilLabel = perfilParam === "propietario"
    ? "Propietario de Lote"
    : perfilParam === "desarrollador" || perfilParam === "developer"
      ? "Desarrollador"
      : perfilParam === "comisionista"
        ? "Comisionista"
        : null;

  const googleButton = (
    <div className="space-y-3">
      <div className="relative flex items-center justify-center">
        <Separator className="flex-1" />
        <span className="px-3 text-xs text-muted-foreground font-body">o</span>
        <Separator className="flex-1" />
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full gap-2"
        onClick={handleGoogleSignIn}
        disabled={googleLoading}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
        {googleLoading ? "Conectando..." : "Continuar con Google"}
      </Button>
    </div>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted px-4">
      <Seo
        title="Iniciar sesión | 360Lateral"
        description="Accede a tu cuenta 360Lateral para gestionar lotes, diagnósticos y negociaciones inmobiliarias en Colombia."
        path="/login"
        noindex
      />
      <div className="w-full max-w-sm rounded-lg border border-gray-light bg-card p-8">
        <div className="mb-4 flex justify-center">
          <Logo variant="on-white" />
        </div>
        <h1 className="mb-6 text-center font-heading text-lg font-semibold text-foreground">
          Iniciar sesión en 360Lateral
        </h1>


        {/* Tabs */}
        <div className="mb-6 flex rounded-md border border-gray-light overflow-hidden">
          <button
            type="button"
            onClick={() => { setTab("login"); setError(""); setSuccess(""); }}
            className={`flex-1 py-2 text-sm font-body font-semibold transition-colors ${
              tab === "login"
                ? "bg-primary text-primary-foreground"
                : "bg-transparent text-muted-foreground hover:bg-muted"
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => { setTab("register"); setError(""); setSuccess(""); }}
            className={`flex-1 py-2 text-sm font-body font-semibold transition-colors ${
              tab === "register"
                ? "bg-primary text-primary-foreground"
                : "bg-transparent text-muted-foreground hover:bg-muted"
            }`}
          >
            Registrarse
          </button>
        </div>

        {perfilLabel && tab === "register" && (
          <div className="mb-4 rounded-md bg-muted px-3 py-2 text-center text-sm font-body text-muted-foreground">
            Perfil: <span className="font-semibold text-foreground">{perfilLabel}</span>
          </div>
        )}

        {tab === "login" ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="font-body text-carbon">
                Correo electrónico
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="font-body text-carbon">
                Contraseña
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate("/recuperar-contrasena")}
                  className="text-sm text-primary hover:underline font-body"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            </div>

            {error && <p className="text-sm text-danger font-body">{error}</p>}

            <Button type="submit" className="w-full" disabled={loading || loginSuccess}>
              {loading ? "Ingresando..." : loginSuccess ? "Redirigiendo..." : "Iniciar sesión"}
            </Button>
            {googleButton}
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reg-name" className="font-body text-carbon">
                Nombre completo
              </Label>
              <Input
                id="reg-name"
                type="text"
                placeholder="Tu nombre"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reg-email" className="font-body text-carbon">
                Correo electrónico
              </Label>
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reg-password" className="font-body text-carbon">
                Contraseña
              </Label>
              <Input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            {error && <p className="text-sm text-danger font-body">{error}</p>}
            {success && <p className="text-sm text-green-600 font-body">{success}</p>}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Registrando..." : "Crear cuenta"}
            </Button>
            {googleButton}
          </form>
        )}

        <div className="mt-6 text-center">
          <a
            href="/"
            className="text-sm text-muted-foreground hover:text-navy font-body underline"
          >
            ← Volver al inicio
          </a>
        </div>
      </div>
    </div>
  );
};

export default Login;
