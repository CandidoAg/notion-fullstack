import { AuthForm } from "@/components/auth/AuthForm";
import { Suspense } from "react";
export default function RegisterPage() {
  return (
    <Suspense fallback={<div>Cargando...</div>}>
      <AuthForm mode="register" />
    </Suspense>
  );
}