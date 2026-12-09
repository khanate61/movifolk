import Link from "next/link";

export default function EmailVerifiedPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-zinc-900/80 border border-zinc-800 rounded-2xl p-8 text-center shadow-2xl">
        <div className="w-14 h-14 mx-auto mb-5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-2xl font-bold">
          ✓
        </div>

        <h1 className="text-2xl font-bold text-white mb-2">
          E-postanız Doğrulandı
        </h1>
        <p className="text-sm text-zinc-400 leading-relaxed mb-7">
          Movifolk hesabınız başarıyla onaylandı. Artık filmleri puanlayabilir,
          inceleme yazabilir ve izleme listeni oluşturabilirsin.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition"
          >
            Keşfetmeye Başla
          </Link>
          <Link
            href="/profile"
            className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-sm transition"
          >
            Profilime Git
          </Link>
        </div>
      </div>
    </main>
  );
}