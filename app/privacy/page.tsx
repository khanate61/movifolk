import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Gizlilik Politikası ve KVKK Aydınlatma Metni",
  description:
    "Movifolk kullanıcı verilerinin işlenmesi, gizlilik politikası ve KVKK bilgilendirmesi.",
};

export default function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-12 text-zinc-200">
      <div className="mb-8">
        <Link
          href="/"
          className="text-xs text-amber-400 hover:underline inline-block mb-3"
        >
          ← Ana sayfaya dön
        </Link>
        <h1 className="text-3xl font-bold text-white">
          Gizlilik Politikası ve KVKK Aydınlatma Metni
        </h1>
        <p className="text-xs text-zinc-400 mt-2">
          Son güncelleme: Aralık 2026
        </p>
      </div>

      <div className="space-y-8 text-sm leading-relaxed text-zinc-300 bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 md:p-8">
        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            1. İşlenen Veriler ve Amaçları
          </h2>
          <p>
            Movifolk hesabınızı oluştururken ve platformu kullanırken sağladığınız
            aşağıdaki bilgiler hizmetin sunulması amacıyla işlenir:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
            <li>
              <strong>Hesap ve Profil Verileri:</strong> E-posta adresi,
              kullanıcı adı, rol/durum bilgisi ve kullanım koşullarını onay
              kaydı.
            </li>
            <li>
              <strong>İçerik ve Etkileşim Verileri:</strong> Yazdığınız
              yorumlar, verdiğiniz puanlar, izleme listeleriniz ve arkadaşlık
              etkileşimleriniz.
            </li>
            <li>
              <strong>Teknik ve Analitik Veriler:</strong> Oturum sürekliliği,
              güvenlik/moderasyon kayıtları ve site performansının ölçülmesine
              yönelik standart analitik veriler.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            2. Verilerin Saklanması ve Güvenliği
          </h2>
          <p>
            Verileriniz, kimlik doğrulama, veritabanı ve barındırma altyapısı
            sağlayan hizmet sağlayıcılar üzerinde güvenli şekilde saklanır.
            Platform güvenliğini korumak, kural ihlallerini önlemek ve yasal
            yükümlülükleri yerine getirmek amacıyla gerekli teknik tedbirler
            uygulanır.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            3. Üçüncü Taraflarla Paylaşım
          </h2>
          <p>
            Kişisel verileriniz üçüncü kişilere ticari amaçla satılmaz veya
            kiralanmaz. Ancak altyapı hizmetlerinin yürütülmesi için zorunlu
            hizmet sağlayıcılarla ya da kanunen yetkili kamu kurum ve
            kuruluşlarının talebi halinde ilgili mevzuat çerçevesinde
            paylaşılabilir.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            4. Haklarınız ve İletişim
          </h2>
          <p>
            6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamındaki
            bilgi alma, düzeltme, silme ve itiraz talepleriniz için{" "}
            <Link href="/contact" className="text-amber-400 hover:underline">
              İletişim ve Bildirim
            </Link>{" "}
            sayfası üzerinden bizimle iletişime geçebilirsiniz.
          </p>
        </section>
      </div>
    </div>
  );
}