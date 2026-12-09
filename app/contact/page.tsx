"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "../../utils/supabase/client";

const ADMIN_EMAIL = "movifolk.iletisim@gmail.com";

export default function ContactPage() {
  const supabase = useMemo(() => createClient(), []);

  const [category, setCategory] = useState("İçerik / Kural İhlali Bildirimi");
  const [email, setEmail] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || submitting) return;

    setSubmitting(true);
    setErrorMsg(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase.from("contact_messages").insert({
      sender_id: user?.id ?? null,
      category,
      email: email.trim() || null,
      target_url: targetUrl.trim() || null,
      message: message.trim(),
      status: "pending",
    });

    if (error) {
      setErrorMsg("Bildirim kaydedilemedi: " + error.message);
      setSubmitting(false);
      return;
    }

    setSubmitted(true);
    setSubmitting(false);
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-12 text-zinc-200">
      <div className="mb-8">
        <Link
          href="/"
          className="text-xs text-amber-400 hover:underline inline-block mb-3"
        >
          ← Ana sayfaya dön
        </Link>
        <h1 className="text-3xl font-bold text-white">
          İletişim ve İçerik Bildirimi
        </h1>
        <p className="text-sm text-zinc-400 mt-2">
          Kurallara veya hukuka aykırı gördüğünüz içerikleri, telif/kişilik
          hakkı ve KVKK taleplerinizi aşağıdaki formdan doğrudan panelimize
          gönderebilir veya{" "}
          <a
            href={`mailto:${ADMIN_EMAIL}`}
            className="text-amber-400 hover:underline font-medium"
          >
            {ADMIN_EMAIL}
          </a>{" "}
          adresine yazabilirsiniz.
        </p>
      </div>

      <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 md:p-8">
        {submitted ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
              Bildiriminiz başarıyla moderasyon/bildirim paneline iletildi. En
              kısa sürede incelenecektir.
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-xs text-zinc-300 space-y-1.5">
              <p>
                <strong className="text-white">Konu:</strong> {category}
              </p>
              {email && (
                <p>
                  <strong className="text-white">Dönüş E-postası:</strong>{" "}
                  {email}
                </p>
              )}
              {targetUrl && (
                <p>
                  <strong className="text-white">İlgili Bağlantı:</strong>{" "}
                  {targetUrl}
                </p>
              )}
              <p>
                <strong className="text-white">Açıklama:</strong> {message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setTargetUrl("");
                setMessage("");
              }}
              className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition cursor-pointer"
            >
              Yeni Bildirim Gönder
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Bildirim Türü
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-500"
              >
                <option value="İçerik / Kural İhlali Bildirimi">
                  Kurallara / Hukuka Aykırı İçerik Bildirimi
                </option>
                <option value="Telif, Kişilik Hakkı veya KVKK Talebi">
                  Telif veya Kişilik Hakkı / KVKK Talebi
                </option>
                <option value="Destek ve Öneri">Destek ve Öneri</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                İletişim E-postanız (İsteğe bağlı)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@mail.com"
                className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                İlgili Sayfa / İçerik Bağlantısı (İsteğe bağlı)
              </label>
              <input
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://movifolk.vercel.app/movie/..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Açıklama
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="İncelenmesini istediğiniz içeriği veya talebinizi detaylandırın..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Gönderiliyor..." : "Bildirimi Gönder"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}