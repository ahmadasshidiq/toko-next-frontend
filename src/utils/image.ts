/** Ukuran file asli maksimal yang boleh dipilih. */
export const MAX_IMAGE_MB = 5;
/** Target hasil kompres (server menolak request di atas ~1 MB). */
const TARGET_BYTES = 600 * 1024;
const MAX_DIMENSION = 1024;

const dataUrlBytes = (url: string) => Math.ceil(((url.length - url.indexOf(",") - 1) * 3) / 4);

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gambar tidak bisa dibaca"));
    };
    img.src = url;
  });
}

/**
 * Validasi + kecilkan gambar produk: maks 1024px dan sekitar 600 KB (JPEG/WebP).
 * Lempar Error dengan pesan yang siap ditampilkan ke user.
 */
export async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("File harus berupa gambar (JPG, PNG, atau WebP)");
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    throw new Error(`Ukuran gambar ${mb} MB terlalu besar. Maksimal ${MAX_IMAGE_MB} MB.`);
  }

  const img = await loadImage(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Gambar tidak bisa diproses");
  ctx.fillStyle = "#fff"; // latar putih untuk PNG transparan
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  for (const q of [0.85, 0.75, 0.6, 0.45]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (dataUrlBytes(url) <= TARGET_BYTES) return url;
  }
  throw new Error("Gambar terlalu detail untuk dikompres. Coba gambar lain atau perkecil dulu.");
}
