/** Helper BFF untuk jurnal stok (backend: /stok-mutasi). */
const base = () => process.env.API_BASE_URL;
const headers = (token: string) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });

/** Catat selisih stok setelah flow lama berhasil. Gagal dicatat tidak menggagalkan request utama. */
export async function catatMutasi(
  token: string,
  owner: string,
  body: { stokId?: string; cabangId?: string; produkId?: string; sumber: "tambah_produk" | "edit_produk"; note?: string }
) {
  try {
    await fetch(`${base()}/stok-mutasi/${owner}/get-by-owner/catat`, {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify(body),
    });
  } catch {}
}

/** Mode ketat: qty hanya boleh berubah lewat Stok Masuk/Keluar. */
export async function isStrict(token: string, owner: string) {
  try {
    const res = await fetch(`${base()}/stok-mutasi/${owner}/get-by-owner/setting`, { headers: headers(token) });
    const json = await res.json();
    return Boolean(json?.data?.strict);
  } catch {
    return false;
  }
}
