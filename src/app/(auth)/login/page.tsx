import { AuthForm } from "@/components/auth/AuthForm";
import { Suspense } from "react";
export default function LoginPage() {
  return (
    <Suspense fallback={<div>Cargando...</div>}>
      <AuthForm mode="login" />
    </Suspense>
  );
}