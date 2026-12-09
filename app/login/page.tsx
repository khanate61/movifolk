"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../utils/supabase/client";

const RESERVED_USERNAMES = [
  "admin",
  "movifolk",
  "moderator",
  "destek",
  "support",
  "system",
  "root",
  "kullanici",
  "profile",
  "login",
];

type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid";

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [usernameHint, setUsernameHint] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (isLogin) return;

    if (!username) {
      setUsernameStatus("idle");
      setUsernameHint("");
      return;
    }

    if (username.length < 3) {
      setUsernameStatus("invalid");
      setUsernameHint("En az 3 karakter olmalı.");
      return;
    }

    if (RESERVED_USERNAMES.includes(username)) {
      setUsernameStatus("invalid");
      setUsernameHint("Bu kullanıcı adı sistem tarafından ayrılmış.");
      return;
    }

    let cancelled = false;
    setUsernameStatus("checking");
    setUsernameHint("Kontrol ediliyor...");

    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id")
        .ilike("username", username)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        setUsernameStatus("idle");
        setUsernameHint("");
        return;
      }

      if (data) {
        setUsernameStatus("taken");
        setUsernameHint("Bu kullanıcı adı zaten alınmış.");
      } else {
        setUsernameStatus("available");
        setUsernameHint("Bu kullanıcı adı müsait!");
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, isLogin, supabase]);

  const handleUsernameChange = (value: string) => {
    const sanitized = value
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, "")
      .slice(0, 20);
    setUsername(sanitized);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setMessage({
          type: "error",
          text: "Giriş başarısız: " + error.message,
        });
      } else {
        router.push("/");
        router.refresh();
      }
    } else {
      if (!acceptedTerms) {
        setMessage({
          type: "error",
          text: "Kayıt olmak için Kullanım Koşulları ve Gizlilik Politikası'nı okuyup onaylamalısın.",
        });
        setLoading(false);
        return;
      }

      if (username.length < 3 || RESERVED_USERNAMES.includes(username)) {
        setMessage({
          type: "error",
          text: "Lütfen geçerli bir kullanıcı adı belirle (en az 3 karakter).",
        });
        setLoading(false);
        return;
      }

      const { data: existingUser } = await supabase
        .from("profiles")
        .select("id")
        .ilike("username", username)
        .maybeSingle();

      if (existingUser) {
        setUsernameStatus("taken");
        setUsernameHint("Bu kullanıcı adı zaten alınmış.");
        setMessage({
          type: "error",
          text: `@${username} kullanıcı adı alınmış. Lütfen farklı bir kullanıcı adı seç.`,
        });
        setLoading(false);
        return;
      }

      const redirectOrigin =
        typeof window !== "undefined" ? window.location.origin : "";

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectOrigin
            ? `${redirectOrigin}/auth/callback`
            : undefined,
          data: {
            username,
            terms_accepted_at: new Date().toISOString(),
          },
        },
      });

      if (error) {
        const isDuplicateError =
          error.message.toLowerCase().includes("database error") ||
          error.message.toLowerCase().includes("unique");

        setMessage({
          type: "error",
          text: isDuplicateError
            ? "Bu kullanıcı adı az önce başka biri tarafından alındı. Lütfen farklı bir kullanıcı adı seç."
            : "Kayıt başarısız: " + error.message,
        });
      } else if (data.session) {
        router.push("/");
        router.refresh();
      } else {
        setMessage({
          type: "success",
          text: `Kayıt başarılı (@${username})! E-posta kutuna gelen onay bağlantısına tıkladıktan sonra hesabın doğrulanacak.`,
        });
      }
    }

    setLoading(false);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-8 shadow-xl">
        <div className="flex flex-col items-center mb-6">
          <img
            src="/icon.webp"
            alt="Movifolk"
            className="w-12 h-12 rounded-xl object-cover mb-3"
          />
          <h1 className="text-2xl font-bold text-white">
            {isLogin ? "Movifolk'a Giriş Yap" : "Hesap Oluştur"}
          </h1>
          <p className="text-sm text-zinc-400 mt-1 text-center">
            {isLogin
              ? "İzleme listene ve yorumlarına erişmek için giriş yap."
              : "Filmleri listelemek ve yorum yapmak için hemen katıl."}
          </p>
        </div>

        {message && (
          <div
            className={`mb-4 p-3 rounded-lg text-sm ${
              message.type === "error"
                ? "bg-red-500/10 border border-red-500/40 text-red-400"
                : "bg-emerald-500/10 border border-emerald-500/40 text-emerald-400"
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          {!isLogin && (
            <div>
              <label className="block text-sm text-zinc-300 mb-1">
                Kullanıcı Adı
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-medium">
                  @
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={20}
                  value={username}
                  onChange={(e) => handleUsernameChange(e.target.value)}
                  placeholder="kullanici_adi"
                  className={`w-full pl-8 pr-4 py-2.5 rounded-lg bg-zinc-950 border text-white focus:outline-none transition-colors ${
                    usernameStatus === "available"
                      ? "border-emerald-500/70 focus:border-emerald-500"
                      : usernameStatus === "taken" ||
                        usernameStatus === "invalid"
                      ? "border-rose-500/70 focus:border-rose-500"
                      : "border-zinc-800 focus:border-amber-500"
                  }`}
                />
              </div>

              <div className="flex items-center justify-between mt-1.5 min-h-[18px]">
                {usernameHint ? (
                  <p
                    className={`text-xs ${
                      usernameStatus === "available"
                        ? "text-emerald-400"
                        : usernameStatus === "taken" ||
                          usernameStatus === "invalid"
                        ? "text-rose-400"
                        : "text-zinc-400"
                    }`}
                  >
                    {usernameHint}
                  </p>
                ) : (
                  <p className="text-xs text-zinc-500">
                    Küçük harf, rakam, _ ve . kullanabilirsin
                  </p>
                )}
                <span className="text-[11px] text-zinc-600">
                  {username.length}/20
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm text-zinc-300 mb-1">E-posta</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@mail.com"
              className="w-full px-4 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-sm text-zinc-300 mb-1">Şifre</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 6 karakter"
              className="w-full px-4 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          {!isLogin && (
            <label className="flex items-start gap-2.5 text-xs text-zinc-300 bg-zinc-950/70 border border-zinc-800/90 rounded-lg p-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                required
                className="mt-0.5 h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-amber-500 focus:ring-amber-500 cursor-pointer shrink-0"
              />
              <span className="leading-relaxed">
                <Link
                  href="/terms"
                  target="_blank"
                  className="text-amber-400 hover:underline font-medium"
                >
                  Kullanım Koşulları ve Topluluk Kuralları
                </Link>{" "}
                ile{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="text-amber-400 hover:underline font-medium"
                >
                  Gizlilik Politikası ve KVKK Aydınlatma Metni
                </Link>
                &apos;ni okudum, kendi paylaşımlarımdan sorumlu olduğumu kabul
                ediyorum.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              (!isLogin &&
                (!acceptedTerms ||
                  usernameStatus === "taken" ||
                  usernameStatus === "invalid" ||
                  usernameStatus === "checking"))
            }
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold transition disabled:opacity-50 cursor-pointer"
          >
            {loading ? "İşleniyor..." : isLogin ? "Giriş Yap" : "Kayıt Ol"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-400">
          {isLogin ? "Henüz hesabın yok mu?" : "Zaten hesabın var mı?"}{" "}
          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setMessage(null);
              setUsername("");
              setUsernameStatus("idle");
              setUsernameHint("");
              setAcceptedTerms(false);
            }}
            className="text-amber-400 hover:underline font-medium cursor-pointer"
          >
            {isLogin ? "Kayıt Ol" : "Giriş Yap"}
          </button>
        </div>
      </div>
    </div>
  );
}