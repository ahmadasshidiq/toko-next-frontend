"use client";

import AppShell from "@/components/AppShell";
import DataTablePagination from "@/components/DataTablePagination";
import SidebarTrigger from "@/components/SidebarTrigger";
import TableSkeleton from "@/components/TableSkeleton";
import TableEmpty from "@/components/TableEmpty";
import { useServerPagination } from "@/hooks/useServerPagination";
import { useRouter } from "@/lib/useAppRouter";
import { listOf } from "@/utils/pagination";
import { cn, exportToExcel, formatTanggal } from "@/utils/helper";
import { ArrowDownToLine, ArrowUpFromLine, Lock, Plus, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { Branch } from "../branch/page";

type Mutasi = {
  _id: string;
  cabangId: string;
  stokId: string;
  code: string;
  name: string;
  tanggal: string;
  debit: number;
  kredit: number;
  saldo: number;
  sumber: string;
  ref?: string;
  note?: string;
  byName?: string;
};

type StokOption = { _id: string; name: string; code: string; qty: number; cabangId: string; satuan?: string };

const SUMBER: Record<string, string> = {
  saldo_awal: "Saldo Awal",
  tambah_produk: "Tambah Produk",
  edit_produk: "Edit Produk",
  import: "Import",
  pengiriman: "Pengiriman",
  penjualan: "Penjualan",
  manual: "Stok Masuk/Keluar",
  penyesuaian: "Penyesuaian",
};

const fmtQty = (n: number) => (n ? n.toLocaleString("id-ID") : "-");

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user") ?? "{}");
  } catch {
    return {};
  }
}

/** Hanya owner & admin boleh mencatat stok masuk/keluar dan mengubah mode ketat. */
function canWrite(u: { owner?: boolean; parent?: string | null; role?: string }) {
  return Boolean(u.owner) || !u.parent || u.role?.toLowerCase() === "admin";
}

function JournalPage() {
  const router = useRouter();
  const params = useSearchParams();
  const stokId = params.get("stokId") ?? "";
  const stokName = params.get("name") ?? "";

  const [rows, setRows] = useState<Mutasi[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [cabangId, setCabangId] = useState("all");
  const [sumber, setSumber] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [strict, setStrict] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [writable, setWritable] = useState(false);

  const { page, setPage, pageSize, setPageSize, total, totalPages, setMeta, query, exportQuery } =
    useServerPagination(search);

  const filterQs = useMemo(() => {
    const qs = new URLSearchParams();
    if (stokId) qs.set("stokId", stokId);
    if (cabangId !== "all") qs.set("cabangId", cabangId);
    if (sumber) qs.set("sumber", sumber);
    if (startDate) qs.set("startDate", startDate);
    if (endDate) qs.set("endDate", endDate);
    return qs.toString();
  }, [stokId, cabangId, sumber, startDate, endDate]);

  const branchName = (id: string) => branches.find((b) => b._id === id)?.name ?? "-";

  const handleUnauthorized = async () => {
    toast.error("Your session has ended. Please log in again.");
    await fetch("/bff/logout", { method: "POST", credentials: "include" });
    localStorage.removeItem("user");
    router.replace("/login");
  };

  const fetchRows = async (q: string) => {
    const user = getUser();
    const result = await fetch(`/bff/stock-mutasi?id=${(user.ownerId || user._id)}&${q}&${filterQs}`);
    if (result.status === 401) {
      await handleUnauthorized();
      return null;
    }
    const res = await result.json();
    if (!result.ok) throw new Error(res?.error || "Gagal memuat jurnal stok");
    return res.data;
  };

  const load = async () => {
    setIsLoading(true);
    try {
      const data = await fetchRows(query);
      if (!data) return;
      setRows(listOf(data));
      setMeta(data);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, filterQs]);

  useEffect(() => {
    const user = getUser();
    fetch(`/bff/branch?id=${(user.ownerId || user._id)}`)
      .then((r) => r.json())
      .then((res) => setBranches(listOf(res.data)))
      .catch(() => {});
    fetch(`/bff/stock-mutasi/setting?id=${(user.ownerId || user._id)}`)
      .then((r) => r.json())
      .then((res) => setStrict(Boolean(res.data?.strict)))
      .catch(() => {})
      .finally(() => setWritable(canWrite(user)));
  }, []);

  /** Ubah filter sekaligus kembali ke halaman 1. */
  const onFilter = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setPage(1);
  };

  const toggleStrict = async () => {
    const next = !strict;
    const user = getUser();
    const result = await fetch(`/bff/stock-mutasi/setting?id=${(user.ownerId || user._id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ strict: next }),
    });
    const res = await result.json().catch(() => ({}));
    if (!result.ok) return toast.error(res?.error || "Gagal menyimpan pengaturan");
    setStrict(next);
    toast.success(next ? "Mode ketat aktif: Qty hanya bisa diubah lewat Stok Masuk/Keluar" : "Mode ketat dinonaktifkan");
  };

  const handleExport = async () => {
    try {
      const data = await fetchRows(exportQuery);
      if (!data) return;
      const headers = ["Tanggal", "Kode", "Produk", "Cabang", "Sumber", "No. Referensi", "Debit (Masuk)", "Kredit (Keluar)", "Saldo", "Dicatat oleh", "Keterangan"];
      const body = listOf<Mutasi>(data).map((r) => [
        formatTanggal(r.tanggal),
        r.code,
        r.name,
        branchName(r.cabangId),
        SUMBER[r.sumber] ?? r.sumber,
        r.ref ?? "",
        r.debit || 0,
        r.kredit || 0,
        r.saldo,
        r.byName ?? "",
        r.note ?? "",
      ]);
      exportToExcel(stokId ? `kartu-stok-${stokName || stokId}` : "jurnal-stok", headers, body);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const input = "rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-jax-lime";
  const title = stokId ? `Kartu Stok${stokName ? ` — ${stokName}` : ""}` : "Jurnal Stok";

  return (
    <AppShell>
      <div className="mb-5 flex items-center gap-3">
        <SidebarTrigger />
        <p className="text-xs text-gray-400">|</p>
        <div className="text-xs text-gray-400">Kelola Barang › {title}</div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="mt-1 text-xl font-semibold text-gray-900">{title}</h1>
          <p className="mt-1 text-sm text-gray-500">
            Riwayat setiap perubahan stok: debit = barang masuk, kredit = barang keluar.
          </p>
        </div>
        {writable && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleStrict}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
              title="Kalau aktif, Qty di Edit Barang dikunci dan stok hanya berubah lewat Stok Masuk/Keluar"
            >
              <Lock className="h-4 w-4" />
              Mode ketat
              <span
                className={cn(
                  "relative inline-flex h-5 w-9 items-center rounded-full transition",
                  strict ? "bg-jax-lime" : "bg-gray-200"
                )}
              >
                <span
                  className={cn(
                    "inline-block h-4 w-4 transform rounded-full bg-white transition",
                    strict ? "translate-x-4" : "translate-x-1"
                  )}
                />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-jax-lime px-3 py-2 text-sm font-medium text-white hover:bg-jax-limeDark"
            >
              <Plus className="h-4 w-4" /> Stok Masuk/Keluar
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari produk / kode / referensi / keterangan"
          className={cn(input, "w-72")}
        />
        {!stokId && (
          <select value={cabangId} onChange={onFilter(setCabangId)} className={input}>
            <option value="all">Semua cabang</option>
            {branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
        <select value={sumber} onChange={onFilter(setSumber)} className={input}>
          <option value="">Semua sumber</option>
          {Object.entries(SUMBER).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input type="date" value={startDate} onChange={onFilter(setStartDate)} className={input} />
        <span className="text-xs text-gray-400">s/d</span>
        <input type="date" value={endDate} onChange={onFilter(setEndDate)} className={input} />
        {stokId && (
          <button
            type="button"
            onClick={() => router.push("/manage/stock-journal")}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            Lihat semua produk
          </button>
        )}
        <button
          onClick={handleExport}
          className="ml-auto inline-flex items-center gap-2 rounded-lg bg-jax-lime px-3 py-2 text-sm font-medium text-white hover:bg-jax-limeDark"
        >
          <ArrowUpFromLine className="h-4 w-4" /> Export
        </button>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="border-b border-gray-100 bg-gray-50/70">
              <tr className="text-left text-[11px] font-medium uppercase tracking-wide text-gray-500">
                <th className="px-5 py-3 font-medium">Tanggal</th>
                <th className="px-5 py-3 font-medium">Produk</th>
                {!stokId && <th className="px-5 py-3 font-medium">Cabang</th>}
                <th className="px-5 py-3 font-medium">Sumber</th>
                <th className="px-5 py-3 font-medium">Keterangan</th>
                <th className="px-5 py-3 text-right font-medium">Debit</th>
                <th className="px-5 py-3 text-right font-medium">Kredit</th>
                <th className="px-5 py-3 text-right font-medium">Saldo</th>
                <th className="px-5 py-3 font-medium">Dicatat oleh</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableSkeleton />
              ) : !rows.length ? (
                <TableEmpty
                  title="Belum ada mutasi stok"
                  description="Setiap penambahan, pengurangan, dan penjualan stok akan tercatat di sini"
                />
              ) : (
                rows.map((r) => (
                  <tr key={r._id} className="border-b border-gray-100 transition-colors hover:bg-gray-50/70">
                    <td className="whitespace-nowrap px-5 py-3 text-sm text-gray-700">{formatTanggal(r.tanggal)}</td>
                    <td className="px-5 py-3 text-sm">
                      <button
                        type="button"
                        onClick={() =>
                          router.push(`/manage/stock-journal?stokId=${r.stokId}&name=${encodeURIComponent(r.name)}`)
                        }
                        className="text-left text-gray-900 hover:text-jax-limeDark hover:underline"
                      >
                        {r.name}
                      </button>
                      <div className="text-xs text-gray-400">{r.code}</div>
                    </td>
                    {!stokId && <td className="px-5 py-3 text-sm text-gray-700">{branchName(r.cabangId)}</td>}
                    <td className="whitespace-nowrap px-5 py-3 text-sm text-gray-700">{SUMBER[r.sumber] ?? r.sumber}</td>
                    <td className="px-5 py-3 text-sm text-gray-700">
                      {r.note || "-"}
                      {r.ref && <div className="text-xs text-gray-400">Ref: {r.ref}</div>}
                    </td>
                    <td className="px-5 py-3 text-right text-sm font-medium text-emerald-600">{fmtQty(r.debit)}</td>
                    <td className="px-5 py-3 text-right text-sm font-medium text-red-600">{fmtQty(r.kredit)}</td>
                    <td className="px-5 py-3 text-right text-sm font-semibold text-gray-900">
                      {r.saldo.toLocaleString("id-ID")}
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-700">{r.byName || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          page={page}
          totalPages={totalPages}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {showForm && (
        <MutasiForm
          branchName={branchName}
          initialStok={stokId ? { _id: stokId, name: stokName } : null}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            load();
          }}
        />
      )}
    </AppShell>
  );
}

function MutasiForm({
  branchName,
  initialStok,
  onClose,
  onSaved,
}: {
  branchName: (id: string) => string;
  initialStok: { _id: string; name: string } | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [tipe, setTipe] = useState<"masuk" | "keluar">("masuk");
  const [stok, setStok] = useState<StokOption | null>(null);
  const [stokSearch, setStokSearch] = useState("");
  const [options, setOptions] = useState<StokOption[]>([]);
  const [qty, setQty] = useState("");
  const [tanggal, setTanggal] = useState(today);
  const [ref, setRef] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const user = getUser();
        const qs = new URLSearchParams({ id: (user.ownerId || user._id) ?? "", page: "1", limit: "20" });
        if (stokSearch.trim()) qs.set("search", stokSearch.trim());
        const res = await fetch(`/bff/stock?${qs}`).then((r) => r.json());
        const list = listOf<StokOption>(res.data);
        setOptions(list);
        if (initialStok && !stok) {
          const found = list.find((s) => s._id === initialStok._id);
          if (found) setStok(found);
        }
      } catch {}
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stokSearch]);

  const n = Number(qty) || 0;
  const saldoBaru = stok ? stok.qty + (tipe === "masuk" ? n : -n) : 0;

  const submit = async () => {
    if (!stok) return toast.error("Pilih produk dulu");
    if (n <= 0) return toast.error("Qty harus lebih dari 0");
    if (!note.trim()) return toast.error("Keterangan wajib diisi");
    if (tipe === "keluar" && n > stok.qty) return toast.error(`Stok ${stok.name} hanya ${stok.qty}`);

    setSaving(true);
    try {
      const user = getUser();
      // jam saat ini dipakai agar urutan di hari yang sama tetap benar
      const time = new Date().toTimeString().slice(0, 8);
      const result = await fetch("/bff/stock-mutasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idOwner: (user.ownerId || user._id),
          stokId: stok._id,
          tipe,
          qty: n,
          tanggal: `${tanggal}T${time}`,
          ref: ref.trim(),
          note: note.trim(),
        }),
      });
      const res = await result.json().catch(() => ({}));
      if (!result.ok) throw new Error(res?.error || "Gagal menyimpan");
      toast.success(`Stok ${tipe === "masuk" ? "masuk" : "keluar"} tercatat`);
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const input = "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-jax-lime";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="text-base font-semibold text-gray-900">Catat Stok Masuk/Keluar</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          <div className="grid grid-cols-2 gap-2">
            {(["masuk", "keluar"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipe(t)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium",
                  tipe === t
                    ? t === "masuk"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : "border-red-500 bg-red-50 text-red-700"
                    : "border-gray-200 text-gray-600 hover:bg-gray-50"
                )}
              >
                {t === "masuk" ? <ArrowDownToLine className="h-4 w-4" /> : <ArrowUpFromLine className="h-4 w-4" />}
                {t === "masuk" ? "Stok Masuk (Debit)" : "Stok Keluar (Kredit)"}
              </button>
            ))}
          </div>

          <div>
            <div className="mb-1 text-xs font-medium text-gray-600">Produk</div>
            {stok ? (
              <div className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <div>
                  <div className="font-medium text-gray-900">{stok.name}</div>
                  <div className="text-xs text-gray-500">
                    {stok.code} · {branchName(stok.cabangId)} · stok {stok.qty.toLocaleString("id-ID")} {stok.satuan}
                  </div>
                </div>
                <button type="button" onClick={() => setStok(null)} className="text-xs text-jax-limeDark hover:underline">
                  Ganti
                </button>
              </div>
            ) : (
              <>
                <input
                  value={stokSearch}
                  onChange={(e) => setStokSearch(e.target.value)}
                  placeholder="Cari nama / kode produk"
                  className={input}
                  autoFocus
                />
                <div className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-gray-100">
                  {options.length === 0 && <div className="px-3 py-2 text-xs text-gray-400">Tidak ada produk</div>}
                  {options.map((o) => (
                    <button
                      key={o._id}
                      type="button"
                      onClick={() => setStok(o)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50"
                    >
                      <span>
                        {o.name}
                        <span className="block text-xs text-gray-400">
                          {o.code} · {branchName(o.cabangId)}
                        </span>
                      </span>
                      <span className="text-xs text-gray-500">stok {o.qty.toLocaleString("id-ID")}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">Qty</div>
              <input
                value={qty}
                onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                placeholder="0"
                className={input}
              />
            </label>
            <label className="block">
              <div className="mb-1 text-xs font-medium text-gray-600">Tanggal</div>
              <input type="date" value={tanggal} max={today} onChange={(e) => setTanggal(e.target.value)} className={input} />
            </label>
          </div>

          <label className="block">
            <div className="mb-1 text-xs font-medium text-gray-600">No. Referensi (opsional)</div>
            <input
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="No. faktur supplier / surat jalan / BA opname"
              className={input}
            />
          </label>

          <label className="block">
            <div className="mb-1 text-xs font-medium text-gray-600">Keterangan</div>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tipe === "masuk" ? "mis. Pembelian dari supplier" : "mis. Barang rusak / kadaluarsa"}
              className={input}
            />
          </label>

          {stok && n > 0 && (
            <div className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
              Stok {stok.qty.toLocaleString("id-ID")} → <b className={saldoBaru < 0 ? "text-red-600" : "text-gray-900"}>{saldoBaru.toLocaleString("id-ID")}</b>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3">
          <button onClick={onClose} className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
            Batal
          </button>
          <button
            onClick={submit}
            disabled={saving}
            className="rounded-lg bg-jax-lime px-4 py-2 text-sm font-medium text-white hover:bg-jax-limeDark disabled:opacity-60"
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <JournalPage />
    </Suspense>
  );
}
