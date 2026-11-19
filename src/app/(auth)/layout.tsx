import Link from "next/link";
import { Headset } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2 font-semibold">
        <Headset className="size-5 text-primary" />
        CC Simulator
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
