"use client";

import { useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface AuthFormProps {
  mode: "login" | "register";
}

export function AuthForm({ mode }: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"github" | "google" | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  const isLogin = mode === "login";

  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (!errorParam) return;

    if (errorParam === "OAuthAccountNotLinked") {
      setError("Este correo ya está registrado con otro método de acceso.");
    } else if (errorParam.startsWith("OAuth")) {
      setError("No se pudo completar el inicio de sesión con el proveedor externo.");
    } else {
      setError("Correo electrónico o contraseña incorrectos.");
    }
  }, [searchParams]);

  const handleOAuthSignIn = async (provider: "github" | "google") => {
    setError(null);
    setOauthLoading(provider);
    await signIn(provider, { redirectTo: "/" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        const res = await signIn("credentials", {
          email,
          password,
          redirect: false,
        });

        if (res?.error) {
          setError("Credenciales incorrectas.");
          setLoading(false);
        } else if (res?.ok) {
          window.location.href = "/";
        }
      } else {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });

        const data = await res.json();

        if (res.ok) {
          router.push("/login");
        } else {
          setError(data.message || "Error al registrarse");
          setLoading(false);
        }
      }
    } catch {
      setError("Ocurrió un error inesperado de red.");
      setLoading(false);
    }
  };
  
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950 px-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-sm shadow-xl border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100">
        <CardHeader className="text-center space-y-1">
          <CardTitle className="text-xl font-semibold tracking-tight">
            {isLogin ? "Iniciar sesión en OpenNotion" : "Crear una cuenta"}
          </CardTitle>
          <CardDescription className="text-zinc-500 dark:text-zinc-400">
            {isLogin
              ? "Introduce tus credenciales para acceder a tu workspace"
              : "Empieza a gestionar tus notas y documentos de forma libre"}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 text-xs text-red-600 dark:text-red-400 text-center">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Button
              variant="outline"
              className="w-full gap-2 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              onClick={() => handleOAuthSignIn("google")}
              disabled={loading || oauthLoading !== null}
              type="button"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.275c0-.85-.075-1.675-.215-2.475H12v4.69h6.445c-.28 1.49-1.125 2.75-2.395 3.6v2.995h3.875c2.265-2.085 3.565-5.155 3.565-8.81z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.955-1.075 7.94-2.915l-3.875-2.995c-1.075.72-2.45 1.15-4.065 1.15-3.125 0-5.77-2.11-6.715-4.945H1.28v3.09C3.255 21.305 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.285 14.295A7.19 7.19 0 0 1 4.91 12c0-.795.14-1.57.375-2.295v-3.09H1.28A11.99 11.99 0 0 0 0 12c0 1.935.465 3.765 1.28 5.385l4.005-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.76 0 3.34.605 4.585 1.795l3.435-3.435C17.95 1.185 15.235 0 12 0 7.31 0 3.255 2.695 1.28 6.615l4.005 3.09C6.23 6.86 8.875 4.75 12 4.75z"
                />
              </svg>
              {oauthLoading === "google" ? "Conectando con Google..." : "Continuar con Google"}
            </Button>

            <Button
              variant="outline"
              className="w-full gap-2 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              onClick={() => handleOAuthSignIn("github")}
              disabled={loading || oauthLoading !== null}
              type="button"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
              </svg>
              {oauthLoading === "github" ? "Conectando con GitHub..." : "Continuar con GitHub"}
            </Button>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-zinc-200 dark:border-zinc-800" />
            </div>
            <span className="relative bg-white dark:bg-zinc-900 px-2 text-[10px] uppercase text-zinc-400 tracking-wider">
              o con correo
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="name">Nombre de usuario</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Tu nombre"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="bg-transparent"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">{isLogin ? "Correo o Nombre de usuario" : "Correo electrónico"}</Label>
              <Input
                id="email"
                type={isLogin ? "text" : "email"}
                placeholder={isLogin ? "nombre o correo@ejemplo.com" : "nombre@ejemplo.com"}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-transparent"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-transparent"
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading || oauthLoading !== null}>
              {loading
                ? isLogin ? "Iniciando sesión..." : "Registrando..."
                : isLogin ? "Iniciar sesión" : "Crear cuenta"}
            </Button>
          </form>

          <div className="mt-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {isLogin ? (
              <>
                ¿No tienes cuenta?{" "}
                <Link href="/register" className="font-medium underline hover:text-zinc-900 dark:hover:text-zinc-100">
                  Regístrate
                </Link>
              </>
            ) : (
              <>
                ¿Ya tienes cuenta?{" "}
                <Link href="/login" className="font-medium underline hover:text-zinc-900 dark:hover:text-zinc-100">
                  Inicia sesión
                </Link>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}