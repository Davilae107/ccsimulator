import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser, homePathFor } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

function safeNext(value: string | string[] | undefined): string | null {
  const next = Array.isArray(value) ? value[0] : value;
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log in</CardTitle>
        <CardDescription>Use your username and password.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <LoginForm next={safeNext(params.next)} />
        <p className="text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link href="/register" className="font-medium text-primary underline-offset-4 hover:underline">
            Register with an invitation code
          </Link>
        </p>
        <p className="text-center text-xs text-muted-foreground">Forgot your password? Ask your teacher to reset it.</p>
      </CardContent>
    </Card>
  );
}
