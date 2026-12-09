"use client";

import { useState } from "react";
import Link from "next/link";

const ADMIN_EMAIL = "movifolk.iletisim@gmail.com";

export default function ContactPage() {
  const [category, setCategory] = useState("İçerik / Kural İhlali Bildirimi");
  const [email, setEmail] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const mailSubject = `[Movifolk] ${category}`;
  const mailBody = [
    `Bildirim Türü: ${category}`,
    email ? `Dönüş E-postası: ${email}` : "",
    targetUrl ? `İlgili Bağlantı: ${targetUrl}` : "",
    "",
    "Açıklama:",
    message,
  ]
    .filter(Boolean)
    .join("\n");

  const mailtoHref = `mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(
    mailSubject
  )}&body=${encodeURIComponent(mailBody)}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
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
          hakkı ve KVKK taleplerinizi doğrudan{" "}
          <a
            href={`mailto:${ADMIN_EMAIL}`}
            className="text-amber-400 hover:underline font-medium"
          >
            {ADMIN_EMAIL}
          </a>{" "}
          adresine iletebilir veya aşağıdaki formu kullanabilirsiniz.
        </p>
      </div>

      <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 md:p-8">
        {submitted ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
              Bildirim metniniz hazırlandı. Doğrudan e-posta uygulamanızla
              göndermek için aşağıdaki butona tıklayın:
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-xs text-zinc-300 space-y-1.5">
              <p>
                <strong className="text-white">Alıcı:</strong> {ADMIN_EMAIL}
              </p>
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

            <div className="flex items-center gap-3 flex-wrap">
              <a
                href={mailtoHref}
                className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition"
              >
                E-posta ile Gönder ({ADMIN_EMAIL})
              </a>

              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setTargetUrl("");
                  setMessage("");
                }}
                className="px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white transition cursor-pointer"
              >
                Yeni Bildirim Oluştur
              </button>
            </div>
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

            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition cursor-pointer"
            >
              Bildirimi Hazırla
            </button>
          </form>
        )}
      </div>
    </div>
  );
}