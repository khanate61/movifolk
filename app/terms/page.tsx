import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Kullanım Koşulları ve Topluluk Kuralları",
  description: "Movifolk platformu kullanım koşulları ve topluluk kuralları.",
};

export default function TermsPage() {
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
          Kullanım Koşulları ve Topluluk Kuralları
        </h1>
        <p className="text-xs text-zinc-400 mt-2">
          Son güncelleme: Aralık 2026
        </p>
      </div>

      <div className="space-y-8 text-sm leading-relaxed text-zinc-300 bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 md:p-8">
        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            1. Platformun Amacı ve Üçüncü Parti Veriler (TMDB)
          </h2>
          <p>
            Movifolk, kullanıcıların film ve dizileri keşfetmesine, izleme listesi
            oluşturmasına, puan vermesine ve kendi görüşlerini paylaşmasına
            imkân tanıyan interaktif bir topluluk platformudur.
          </p>
          <p className="text-zinc-400">
            Bu ürün TMDB API&apos;sini kullanmaktadır ancak TMDB (The Movie
            Database) tarafından onaylanmamış veya sertifikalandırılmamıştır.
            Film, dizi ve oyuncu görselleri ile temel meta verilerinin telif
            hakları ilgili hak sahiplerine ve veri sağlayıcılarına aittir.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            2. Üyelik Şartları ve Yaş Sınırı
          </h2>
          <p>
            Movifolk&apos;a üye olmak ve içerik paylaşmak için en az{" "}
            <strong className="text-white">18 yaşında</strong> olmanız veya
            yasal velinizin açık onayına sahip olmanız gerekmektedir. Kayıt
            sırasında verdiğiniz bilgilerin doğru ve güncel olmasından siz
            sorumlusunuz.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            3. Kullanıcı Sorumluluğu ve Yasaklı İçerikler
          </h2>
          <p>
            Hesabınız üzerinden paylaştığınız her yorum, puan ve metinden
            doğrudan siz sorumlusunuz. Platformda aşağıdaki içeriklerin
            paylaşılması kesinlikle yasaktır:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
            <li>
              Türk Ceza Kanunu ve ilgili mevzuata göre suç teşkil eden her türlü
              ifade, tehdit, şantaj, yasa dışı çağrı veya yönlendirme.
            </li>
            <li>
              Hakaret, küfür, iftira, kişilik haklarına saldırı, nefret
              söylemi veya ayrımcılık içeren paylaşımlar.
            </li>
            <li>
              Başkalarına ait kişisel verilerin (telefon, adres, kimlik, özel
              mesaj veya görüntü) izinsiz paylaşılması.
            </li>
            <li>
              Telif hakkı ihlalleri, korsan yayın bağlantıları, zararlı
              yazılımlar, dolandırıcılık veya yoğun spam içerikler.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            4. Moderasyon, İçerik Kaldırma ve Hesap Kısıtlama
          </h2>
          <p>
            Movifolk yönetimi ve yetkilendirilmiş moderatörler; topluluk
            kurallarına aykırı, sakıncalı veya hukuka aykırı olduğu
            değerlendirilen içerikleri önceden bildirim yapmaksızın kaldırma,
            düzenleme veya gizleme hakkını saklı tutar. Kuralları ihlal eden
            hesaplar geçici ya da kalıcı olarak engellenebilir (banlanabilir).
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            5. Bildirim ve İletişim
          </h2>
          <p>
            Kurallara veya hukuka aykırı bir içerik fark ettiğinizde yorumların
            altındaki <strong className="text-white">&quot;Raporla&quot;</strong>{" "}
            seçeneğini kullanabilir veya{" "}
            <Link href="/contact" className="text-amber-400 hover:underline">
              İletişim ve Bildirim
            </Link>{" "}
            sayfası üzerinden bize doğrudan bildirimde bulunabilirsiniz. Yetkili
            merciler veya hak sahipleri tarafından iletilen geçerli talepler
            ivedilikle incelenir ve gereği yapılır.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold text-white">
            6. Değişiklikler
          </h2>
          <p>
            Movifolk, platform işleyişi veya yasal gereklilikler doğrultusunda
            bu koşullarda güncelleme yapabilir. Güncel metin sitede yayımlandığı
            anda yürürlüğe girer.
          </p>
        </section>
      </div>
    </div>
  );
}