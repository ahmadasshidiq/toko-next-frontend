"use client";

import AppShell from "@/components/AppShell";
import DataTablePagination from "@/components/DataTablePagination";
import { useServerPagination } from "@/hooks/useServerPagination";
import { listOf } from "@/utils/pagination";
import SidebarTrigger from "@/components/SidebarTrigger";
import { useRouter } from "@/lib/useAppRouter";
import { Branch } from "../manage/branch/page";
import { useEffect, useMemo, useState } from "react";
import { cn, rolePillClass, exportToExcel, formatRupiah, formatTanggal } from "@/utils/helper";
import TableSkeleton from "@/components/TableSkeleton";
import TableEmpty from "@/components/TableEmpty";
import ActionMenu from "@/components/ActionMenu";
import { toast } from "sonner";
import { Printer } from "lucide-react";
import InvoicePrintModal, { InvoiceData } from "@/components/InvoicePrintModal";

export type Report = {
  _id: string;
  userId: string;
  noInvoice: string;
  cabangId: string;
  name: string;
  date: string;
  namaCabang: string;
  discountUnit: string;
  jumlahPembayaran: number;
  subJumlahTransaksi: number;
  jumlahTransaksi: number;
  kembalian: number;
  discountAmount?: number;
  membershipsId?: string;
  kasirName?: string;
  kasbon?: unknown;
  items?: { name: string; harga: number; qty: number }[];
  member?: Member | null;
  branch: Branch;
};

type Member = { name: string; phone?: string; address?: string };

function toInvoice(r: Report): InvoiceData {
  const items = (r.items ?? []).map((i) => ({ name: i.name, harga: Number(i.harga) || 0, qty: Number(i.qty) || 0 }));
  const subTotal = r.subJumlahTransaksi || items.reduce((a, i) => a + i.harga * i.qty, 0) || r.jumlahTransaksi;
  return {
    noInvoice: r.noInvoice?.toUpperCase() || "-",
    date: r.date,
    status: r.kasbon ? "Kasbon" : "Lunas",
    customerName: r.member?.name || r.name,
    customerAddress: r.member?.address,
    customerPhone: r.member?.phone,
    issuerName: r.kasirName || r.branch?.name,
    issuerAddress: r.branch?.alamat,
    issuerPhone: r.branch?.noTeleponAdmin,
    items,
    subTotal,
    discount: Math.max(0, subTotal - r.jumlahTransaksi),
    total: r.jumlahTransaksi,
  };
}

export default function Page() {
  const router = useRouter();
  const [rows, setRows] = useState<Report[]>([]);
  const [showFilter, setShowFilter] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [printing, setPrinting] = useState<InvoiceData | null>(null);
  const [openColumns, setOpenColumns] = useState(false);
  const [openAction, setOpenAction] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [columns, setColumns] = useState<Record<string, any>>({
    namaCabang: { label: "Transaksi pada", visible: true },
    noInvoice: { label: "No Invoice", visible: true },
    name: { label: "Dibuat oleh", visible: true },
    date: { label: "Tanggal transaksi", visible: true },
    jumlahTransaksi: { label: "Jumlah", visible: true },
  });

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    total,
    totalPages,
    setMeta,
    query,
    exportQuery,
  } = useServerPagination(filterText);

  const actionRows = (id: string) => {
    return (
      <ActionMenu
        anchorEl={menuAnchor}
        onClose={() => {
          setOpenAction(false);
          setMenuAnchor(null);
        }}
        items={[
          { label: "Edit", onClick: () => {} },
          { label: "Hapus", destructive: true, onClick: () => {} },
        ]}
      />
    );
  };

  const columnRows = () => {
    return (
      <div className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
        <div className="px-2 py-1 text-xs text-gray-500">Tampilkan Kolom</div>

        {Object.entries(columns).map(([key, col]) => (
          <div
            key={key}
            className={cn(
              "flex items-center justify-between px-2 py-1",
              col.locked && "opacity-60"
            )}
          >
            <span className="text-sm text-gray-700">{col.label}</span>

            <button
              disabled={col.locked}
              onClick={() =>
                setColumns((prev) => ({
                  ...prev,
                  [key]: {
                    ...prev[key],
                    visible: !prev[key].visible,
                  },
                }))
              }
              className={cn(
                "relative inline-flex h-5 w-9 items-center rounded-full transition",
                col.visible ? "bg-jax-lime" : "bg-gray-200",
                col.locked && "cursor-not-allowed"
              )}
            >
              <span
                className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white transition",
                  col.visible ? "translate-x-4" : "translate-x-1"
                )}
              />
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderTableHeader = () => {
    return (
      <>
        {Object.entries(columns).map(([key, col]) =>
          col.visible ? (
            <th key={key} className="px-5 py-3 font-medium">
              {col.label}
            </th>
          ) : null
        )}

        {/* action */}
        <th className="px-5 py-3 font-medium" />
      </>
    );
  };

  const renderTableBody = () => {
    if (isLoading) {
      return <TableSkeleton />;
    }

    if (!rows.length) {
      return (
        <TableEmpty title="Belum ada transaksi" description="Transaksi yang tercatat akan muncul di sini" />
      );
    }

    return rows.map((r) => (
      <tr key={r._id} className="border-b border-gray-100 transition-colors hover:bg-gray-50/70">
        {columns.namaCabang.visible && (
          <td className="px-5 py-3 text-sm text-gray-900">
            {r.branch?.name || "-"}
          </td>
        )}
        {columns.noInvoice.visible && (
          <td className="px-5 py-3 text-sm text-gray-900">
            {r.noInvoice.toUpperCase() || "-"}
          </td>
        )}
        {columns.name.visible && (
          <td className="px-5 py-3 text-sm text-gray-900">{r.kasirName || r.name}</td>
        )}
        {columns.date.visible && (
          <td className="px-5 py-3 text-sm text-gray-700">{formatTanggal(r.date)}</td>
        )}
        {columns.jumlahTransaksi.visible && (
          <td className="px-5 py-3 text-sm text-gray-700">
            {formatRupiah(r.jumlahTransaksi)}
          </td>
        )}
        <td className="px-5 py-3 text-right">
          <button
            type="button"
            onClick={() => openPrint(r)}
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
          >
            <Printer className="h-3.5 w-3.5" /> Cetak
          </button>
        </td>
      </tr>
    ));
  };

  const openPrint = async (r: Report) => {
    let items = r.items;
    let member: Member | null = null;
    try {
      const user = JSON.parse(localStorage.getItem("user") ?? "{}");
      const params = new URLSearchParams({ id: (user.ownerId || user._id) ?? "", invoice: r.noInvoice });
      if (r.membershipsId) params.set("member", r.membershipsId);
      const result = await fetch(`/bff/pesanan?${params}`);
      const res = await result.json();
      if (!result.ok) throw new Error(res?.error || "Gagal memuat detail transaksi");
      if (!items?.length) items = Array.isArray(res.data) ? res.data : [];
      member = res.member ?? null;
    } catch (err) {
      toast.error((err as Error).message);
    }
    setPrinting(toInvoice({ ...r, items, member }));
  };

  const fetchExportRows = async (): Promise<typeof rows | null> => {
    try {
      const user = JSON.parse(localStorage.getItem("user") ?? "{}");
      const result = await fetch(`/bff/transaction?id=${(user.ownerId || user._id)}&${exportQuery}`);
      const res = await result.json();
      if (!result.ok) throw new Error(res?.error || "Failed to load data");
      return listOf(res.data);
    } catch (err) {
      toast.error((err as Error).message);
      return null;
    }
  };

  const handleExport = async () => {
    const exportRows = await fetchExportRows();
    if (!exportRows) return;
    const visibleCols = Object.entries(columns).filter(([, col]) => col.visible);
    const headers = visibleCols.map(([, col]) => col.label);
    const data = exportRows.map((r) =>
      visibleCols.map(([key]) => {
        if (key === "namaCabang") return r.branch?.name || "-";
        if (key === "noInvoice") return r.noInvoice?.toUpperCase() || "-";
        if (key === "name") return r.kasirName || r.name;
        if (key === "date") return formatTanggal(r.date);
        if (key === "jumlahTransaksi") return formatRupiah(r.jumlahTransaksi);
        return "";
      })
    );
    exportToExcel("laporan-transaksi", headers, data);
  };

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const user = JSON.parse(localStorage.getItem("user") ?? "{}");

      const result = await fetch(`/bff/transaction?id=${(user.ownerId || user._id)}&${query}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (result.status === 401) {
        toast.error("Your session has ended. Please log in again.");
        await fetch("/bff/logout", {
          method: "POST",
          credentials: "include",
        });
        localStorage.removeItem("user");
        router.replace("/login");
        return;
      }

      const res = await result.json();
      if (!result.ok) throw new Error(res?.error || "Failed to load data");

      setRows(listOf(res.data));
      setMeta(res.data);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <AppShell>
      <div className="flex items-center justify-between">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 mb-5">
            <SidebarTrigger />
            <p className="text-xs text-gray-400">|</p>
            <div className="text-xs text-gray-400">Laporan Transaksi</div>
          </div>
        </div>
      </div>

      <div className="flex justify-between">
        <h1 className="mt-1 text-xl font-semibold text-gray-900">
          Laporan Transaksi
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilter((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <img
              src="/filters.svg"
              alt="Filter"
              className="h-4 w-4 object-contain"
            />
            Filter
          </button>
          <div className="relative inline-block">
            <button
              type="button"
              onClick={() => setOpenColumns((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              <img
                src="/kolom.png"
                alt="Kolom"
                className="h-4 w-4 object-contain"
              />
              Kolom
            </button>
            {openColumns && columnRows()}
          </div>
        </div>
      </div>

      {showFilter && (
        <div className="mt-4 w-full max-w-2xl rounded-2xl bg-white border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="text-xs text-gray-600 w-24 shrink-0">Cari</div>
            <input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-jax-lime"
              placeholder="nama / email / cabang / role"
            />
            <button
              type="button"
              onClick={() => setFilterText("")}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center gap-2">
        <button
          onClick={handleExport}
          className="inline-flex items-center gap-2 rounded-lg bg-jax-lime px-3 py-2 text-sm font-medium text-white hover:bg-jax-limeDark transition"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 21V9m0 0l4 4m-4-4l-4 4M4 7V4h16v3"
            />
          </svg>
          Export
        </button>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="border-b border-gray-100 bg-gray-50/70">
              <tr className="text-left text-[11px] font-medium uppercase tracking-wide text-gray-500">
                {renderTableHeader()}
              </tr>
            </thead>
            <tbody>{renderTableBody()}</tbody>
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

      <InvoicePrintModal key={printing?.noInvoice ?? "none"} data={printing} onClose={() => setPrinting(null)} />
    </AppShell>
  );
}
