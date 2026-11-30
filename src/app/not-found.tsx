import Link from "next/link";
import { Mark } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-6">
      <div className="max-w-lg text-center">
        <Mark className="mx-auto h-12 w-12 text-gold-deep" />
        <p className="label mt-6">404</p>
        <h1 className="serif mt-3 text-5xl text-ink">That page is not on the desk.</h1>
        <p className="mt-3 text-ink-soft">The journal, the charts and the company book are still where you left them.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/" className="btn btn-ink">
            Home
          </Link>
          <Link href="/workspace" className="btn btn-ghost">
            Open the desk
          </Link>
        </div>
      </div>
    </main>
  );
}
