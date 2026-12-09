import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Gizlilik Politikası ve KVKK Aydınlatma Metni",
  description:
    "Movifolk kullanıcı verilerinin işlenmesi, çerez politikası ve KVKK bilgilendirmesi.",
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
            1. Veri Sorumlusu ve İletişim
          </h2>
          <p>
            6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;)
            uyarınca kişisel verileriniz, Movifolk platformu yönetimi
            tarafından aşağıda açıklanan kapsamda işlenmektedir. Veri
            sorumlusuna{" "}
            <a
              href="mailto:movifolk.iletisim@gmail.com"
              className="text-amber-400 hover:underline font-medium"
            >
              movifolk.iletisim@gmail.com
            </a>{" "}
            adresinden veya{" "}
            <Link href="/contact" className="text-amber-400 hover:underline">
              İletişim ve Bildirim
            </Link>{" "}
            sayfasından doğrudan ulaşabilirsiniz.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            2. İşlenen Veriler ve Amaçları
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
              <strong>Teknik ve Güvenlik Verileri:</strong> Oturum sürekliliği,
              güvenlik/moderasyon kayıtları ve kötüye kullanımın önlenmesine
              yönelik işlem kayıtları.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            3. Çerezler (Cookies) ve Analitik Araçlar
          </h2>
          <p>
            Platformda oturumunuzun açık kalmasını sağlamak için zorunlu
            kimlik doğrulama çerezleri ile site trafiğini ve performansını
            ölçmek amacıyla{" "}
            <strong className="text-white">Google Tag Manager</strong> ve
            bağlantılı analitik araçlar kullanılmaktadır. Tarayıcı ayarlarınız
            üzerinden çerezleri dilediğiniz zaman yönetebilir veya
            silebilirsiniz; ancak zorunlu çerezlerin devre dışı bırakılması
            oturum açma işlevini etkileyebilir.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            4. Verilerin Saklanması ve Üçüncü Taraflarla Paylaşım
          </h2>
          <p>
            Verileriniz, kimlik doğrulama, veritabanı ve barındırma altyapısı
            sağlayan hizmet sağlayıcılar (Supabase, Vercel vb.) üzerinde güvenli
            şekilde saklanır. Kişisel verileriniz üçüncü kişilere ticari amaçla
            satılmaz veya kiralanmaz; yalnızca altyapı hizmetlerinin
            yürütülmesi veya kanunen yetkili kamu kurum ve kuruluşlarının
            talebi halinde ilgili mevzuat çerçevesinde paylaşılabilir.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            5. KVKK Kapsamındaki Haklarınız
          </h2>
          <p>
            KVKK&apos;nın 11. maddesi uyarınca; kişisel verilerinizin işlenip
            işlenmediğini öğrenme, işlenmişse bilgi talep etme, eksik veya
            yanlış işlenmişse düzeltilmesini isteme ve hesabınızla birlikte
            verilerinizin silinmesini talep etme haklarına sahipsiniz. Talepleriniz
            için{" "}
            <a
              href="mailto:movifolk.iletisim@gmail.com"
              className="text-amber-400 hover:underline"
            >
              movifolk.iletisim@gmail.com
            </a>{" "}
            adresine yazabilirsiniz.
          </p>
        </section>
      </div>
    </div>
  );
}