"use client";

import { useRef, useState } from "react";
import { Printer, Upload, X, Trash2 } from "lucide-react";
import { toast } from "sonner";

export type InvoiceItem = { name: string; qty: number; harga: number; satuan?: string };

export type InvoiceData = {
  noInvoice: string;
  date: string;
  status?: string;
  customerName: string;
  customerAddress?: string;
  customerPhone?: string;
  issuerName?: string;
  issuerAddress?: string;
  issuerPhone?: string;
  items: InvoiceItem[];
  subTotal: number;
  discount: number;
  ongkir?: number;
  total: number;
  dueDate?: string;
};

type Settings = {
  logo: string;
  companyName: string;
  companyAddress: string;
  bankName: string;
  bankAccount: string;
  bankHolder: string;
  note: string;
};

const STORAGE_KEY = "invoice-template";
const MAX_LOGO_BYTES = 500 * 1024;

const defaultSettings: Settings = {
  logo: "",
  companyName: "",
  companyAddress: "",
  bankName: "",
  bankAccount: "",
  bankHolder: "",
  note: "Terima kasih atas kepercayaan Anda.\nMohon cantumkan nomor invoice saat melakukan pembayaran.",
};

function loadSettings(): Settings {
  if (typeof window === "undefined") return defaultSettings;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return saved ? { ...defaultSettings, ...saved } : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

const rupiah = (n: number) => `Rp ${Math.round(n || 0).toLocaleString("id-ID")}`;

function formatDate(value: string) {
  const d = new Date(value);
  if (isNaN(d.getTime())) return value || "-";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

/** Isi template invoice dengan inline style agar bisa disalin utuh ke iframe cetak. */
function InvoiceSheet({ data, s }: { data: InvoiceData; s: Settings }) {
  const rows = data.items;

  const label: React.CSSProperties = { fontWeight: 700, width: 110, padding: "3px 0" };
  const val: React.CSSProperties = { padding: "3px 6px" };
  const cell: React.CSSProperties = { border: "1px solid #111", padding: "8px 6px" };
  const sumRow: React.CSSProperties = { borderBottom: "1px solid #d1d5db", padding: "5px 6px" };
  const h: React.CSSProperties = { fontWeight: 700, margin: "0 0 8px" };

  return (
    <div style={{ fontFamily: "Arial, Helvetica, sans-serif", fontSize: 13, color: "#111", lineHeight: 1.45, background: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
        <div style={{ maxWidth: "60%" }}>
          <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>{s.companyName || data.issuerName || "-"}</div>
          <div style={{ whiteSpace: "pre-line" }}>{s.companyAddress}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          {s.logo && <img src={s.logo} alt="Logo" style={{ maxHeight: 70, maxWidth: 220, objectFit: "contain", marginBottom: 8 }} />}
          <div style={{ fontSize: 20, fontWeight: 700 }}>INVOICE</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 32, marginTop: 28 }}>
        <table style={{ flex: 1, alignSelf: "flex-start", borderCollapse: "collapse" }}>
          <tbody>
            <tr><td style={label}>No. Invoice</td><td style={val}>: {data.noInvoice}</td></tr>
            {data.dueDate && (
              <tr><td style={label}>Jatuh Tempo</td><td style={val}>: {formatDate(data.dueDate)}</td></tr>
            )}
          </tbody>
        </table>
        <table style={{ flex: 1, alignSelf: "flex-start", borderCollapse: "collapse" }}>
          <tbody>
            <tr><td style={label}>Tanggal</td><td style={val}>: {formatDate(data.date)}</td></tr>
            <tr><td style={label}>Status</td><td style={val}>: {data.status || "-"}</td></tr>
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", gap: 32, marginTop: 24 }}>
        <div style={{ flex: 1 }}>
          <div style={h}>DITERBITKAN OLEH</div>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>{data.issuerName || s.companyName || "-"}</div>
          <div style={{ whiteSpace: "pre-line" }}>{data.issuerAddress}</div>
          <div>{data.issuerPhone}</div>
        </div>
        <div style={{ flex: 1 }}>
          <div style={h}>DITAGIHKAN KEPADA</div>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>{data.customerName || "-"}</div>
          <div style={{ whiteSpace: "pre-line" }}>{data.customerAddress}</div>
          <div>{data.customerPhone}</div>
        </div>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 20 }}>
        <thead>
          <tr style={{ fontWeight: 700, textAlign: "center" }}>
            <th style={{ ...cell, width: 40 }}>No</th>
            <th style={cell}>Nama Produk / Deskripsi</th>
            <th style={{ ...cell, width: 60 }}>Qty</th>
            <th style={{ ...cell, width: 80 }}>Satuan</th>
            <th style={{ ...cell, width: 130 }}>Harga Satuan (Rp)</th>
            <th style={{ ...cell, width: 130 }}>Jumlah (Rp)</th>
          </tr>
        </thead>
        <tbody>
          {!rows.length && (
            <tr>
              <td colSpan={6} style={{ ...cell, textAlign: "center", color: "#6b7280" }}>Tidak ada item</td>
            </tr>
          )}
          {rows.map((it, i) => (
            <tr key={i}>
              <td style={{ ...cell, textAlign: "center" }}>{i + 1}</td>
              <td style={cell}>{it.name}</td>
              <td style={{ ...cell, textAlign: "center" }}>{it.qty}</td>
              <td style={{ ...cell, textAlign: "center" }}>{it.satuan || "pcs"}</td>
              <td style={{ ...cell, textAlign: "right" }}>{rupiah(it.harga)}</td>
              <td style={{ ...cell, textAlign: "right" }}>{rupiah(it.harga * it.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: "flex", gap: 32, marginTop: 24 }}>
        <div style={{ flex: 1 }}>
          <div style={h}>INFORMASI PEMBAYARAN</div>
          <div>{s.bankName}</div>
          <div>{s.bankAccount}</div>
          <div>{s.bankHolder}</div>
        </div>
        <table style={{ flex: 1, borderCollapse: "collapse" }}>
          <tbody>
            <tr><td style={{ ...sumRow, textAlign: "right" }}>Subtotal</td><td style={{ ...sumRow, textAlign: "right", fontWeight: 700 }}>{rupiah(data.subTotal)}</td></tr>
            <tr><td style={{ ...sumRow, textAlign: "right" }}>Diskon (Rp)</td><td style={{ ...sumRow, textAlign: "right", fontWeight: 700 }}>{rupiah(data.discount)}</td></tr>
            <tr><td style={{ ...sumRow, textAlign: "right" }}>Ongkos Kirim (Rp)</td><td style={{ ...sumRow, textAlign: "right", fontWeight: 700 }}>{rupiah(data.ongkir ?? 0)}</td></tr>
            <tr><td style={{ ...sumRow, textAlign: "right", fontWeight: 700 }}>TOTAL PEMBAYARAN</td><td style={{ ...sumRow, textAlign: "right", fontWeight: 700 }}>{rupiah(data.total)}</td></tr>
          </tbody>
        </table>
      </div>

      {s.note && (
        <div style={{ marginTop: 24 }}>
          <div style={{ fontWeight: 700 }}>CATATAN</div>
          <div style={{ whiteSpace: "pre-line", fontSize: 12 }}>{s.note}</div>
        </div>
      )}
    </div>
  );
}

export default function InvoicePrintModal({ data, onClose }: { data: InvoiceData | null; onClose: () => void }) {
  const [s, setS] = useState<Settings>(loadSettings);
  const sheetRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dueDate, setDueDate] = useState("");

  const update = (patch: Partial<Settings>) => {
    setS((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        toast.error("Gagal menyimpan pengaturan template");
      }
      return next;
    });
  };

  const onLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("File harus berupa gambar");
    if (file.size > MAX_LOGO_BYTES) return toast.error("Ukuran logo maksimal 500 KB");
    const reader = new FileReader();
    reader.onload = () => update({ logo: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const handlePrint = () => {
    const html = sheetRef.current?.innerHTML;
    if (!html) return;
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write(
      `<!DOCTYPE html><html><head><title>${data?.noInvoice ?? "Invoice"}</title>` +
        `<style>@page{size:A4;margin:14mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>` +
        `</head><body>${html}</body></html>`
    );
    doc.close();
    const go = () => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 1000);
    };
    const imgs = Array.from(doc.images);
    if (!imgs.length) return go();
    Promise.all(imgs.map((img) => (img.complete ? null : new Promise((r) => (img.onload = img.onerror = r))))).then(go);
  };

  if (!data) return null;

  const input = "w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-jax-lime";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="text-base font-semibold text-gray-900">Cetak Invoice</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside className="w-full shrink-0 space-y-3 overflow-y-auto border-b border-gray-100 p-5 lg:w-80 lg:border-b-0 lg:border-r">
            <div>
              <div className="mb-1 text-xs font-medium text-gray-600">Logo Perusahaan</div>
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-28 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
                  {s.logo ? (
                    <img src={s.logo} alt="Logo" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-[11px] text-gray-400">Belum ada</span>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                  >
                    <Upload className="h-3.5 w-3.5" /> Upload
                  </button>
                  {s.logo && (
                    <button
                      type="button"
                      onClick={() => update({ logo: "" })}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </button>
                  )}
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onLogo} />
              </div>
              <div className="mt-1 text-[11px] text-gray-400">PNG/JPG/SVG, maks. 500 KB</div>
            </div>

            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">Jatuh Tempo (opsional)</div>
              <input type="date" className={input} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              <div className="mt-1 text-[11px] text-gray-400">Kosongkan bila tidak ada jatuh tempo.</div>
            </label>
            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">Nama Perusahaan</div>
              <input className={input} value={s.companyName} onChange={(e) => update({ companyName: e.target.value })} />
            </label>
            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">Alamat Perusahaan</div>
              <textarea rows={3} className={input} value={s.companyAddress} onChange={(e) => update({ companyAddress: e.target.value })} />
            </label>
            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">Bank</div>
              <input className={input} value={s.bankName} onChange={(e) => update({ bankName: e.target.value })} />
            </label>
            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">No. Rekening</div>
              <input className={input} value={s.bankAccount} onChange={(e) => update({ bankAccount: e.target.value })} />
            </label>
            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">Atas Nama</div>
              <input className={input} value={s.bankHolder} onChange={(e) => update({ bankHolder: e.target.value })} />
            </label>
            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">Catatan</div>
              <textarea rows={3} className={input} value={s.note} onChange={(e) => update({ note: e.target.value })} />
            </label>
            <p className="text-[11px] text-gray-400">Pengaturan tersimpan otomatis di browser ini.</p>
          </aside>

          <div className="min-h-0 flex-1 overflow-auto bg-gray-100 p-5">
            <div ref={sheetRef} className="mx-auto w-[794px] max-w-none bg-white p-10 shadow-sm">
              <InvoiceSheet data={{ ...data, dueDate }} s={s} />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3">
          <button onClick={onClose} className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
            Tutup
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-lg bg-jax-lime px-4 py-2 text-sm font-medium text-white hover:bg-jax-limeDark"
          >
            <Printer className="h-4 w-4" /> Cetak
          </button>
        </div>
      </div>
    </div>
  );
}
