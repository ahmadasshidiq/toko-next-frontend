"use client";

import AppShell from "@/components/AppShell";
import DataTablePagination from "@/components/DataTablePagination";
import { useServerPagination } from "@/hooks/useServerPagination";
import { listOf } from "@/utils/pagination";
import SidebarTrigger from "@/components/SidebarTrigger";
import TableSkeleton from "@/components/TableSkeleton";
import TableEmpty from "@/components/TableEmpty";
import { ImageOff } from "lucide-react";
import ActionMenu from "@/components/ActionMenu";
import { cn, exportToExcel, formatRupiah } from "@/utils/helper";
import { useRouter } from "@/lib/useAppRouter";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { confirm } from "@/components/ConfirmDialog";
import { Branch } from "../branch/page";
import { Brand } from "../product-brand/page";
import { Category } from "../product-category/page";

export type Product = {
  _id: string;
  name: string;
  code: string;
  file: string;
  userId: string;
};

export type Stock = {
  _id: string;
  name: string;
  code: string;
  qty: number;
  harga: number;
  hargaModal: number;
  satuan: string;
  cabangId?: string;
  produkMerkId?: string;
  produkKategoriId?: string;
  produkId?: string;
  imageDataUrl?: string;
  cabang?: Branch;
  produkMerk?: Brand;
  produkKategori?: Category;
  produk?: Product;
};

export default function Page() {
  const router = useRouter();
  const [rows, setRows] = useState<Stock[]>([]);
  const [showFilter, setShowFilter] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [openColumns, setOpenColumns] = useState(false);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [openImport, setOpenImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [columns, setColumns] = useState<Record<string, any>>({
    image: { label: "Gambar", visible: true },
    name: { label: "Nama", visible: true },
    code: { label: "Kode Produk", visible: true },
    category: { label: "Kategori Produk", visible: true },
    brand: { label: "Merk Produk", visible: true },
    qty: { label: "Qty", visible: true },
    branch: { label: "Cabang", visible: true },
    sellPrice: { label: "Harga Jual per satuan", visible: true },
    buyPrice: { label: "Harga Beli per satuan", visible: true },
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

  const actionRows = (id: string, idProduct: string) => {
    return (
      <ActionMenu
        anchorEl={menuAnchor}
        onClose={() => {
          setOpenActionId(null);
          setMenuAnchor(null);
        }}
        items={[
          {
            label: "Edit",
            onClick: () => router.push(`/manage/product/${id}/edit`),
          },
          {
            label: "Kartu Stok",
            onClick: () => {
              const name = rows.find((r) => r._id === id)?.name ?? "";
              router.push(`/manage/stock-journal?stokId=${id}&name=${encodeURIComponent(name)}`);
            },
          },
          {
            label: "Hapus",
            destructive: true,
            onClick: () => handleDelete(id, idProduct),
          },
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
        <TableEmpty title="Belum ada data produk" description="Produk yang ditambahkan akan muncul di sini" />
      );
    }

    return rows.map((r) => (
      <tr key={r._id} className="border-b border-gray-100 transition-colors hover:bg-gray-50/70">
        {columns.image.visible && (
          <td className="px-5 py-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
              {(() => {
                const imageSrc = r.produk?.file || r.imageDataUrl || "";
                return imageSrc ? (
                  <img
                    src={imageSrc}
                    alt={r.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageOff className="h-4 w-4 text-gray-300" />
                );
              })()}
            </div>
          </td>
        )}
        {columns.name.visible && (
          <td className="px-5 py-3 text-sm font-medium text-gray-900">{r.name}</td>
        )}
        {columns.code.visible && (
          <td className="px-5 py-3 text-sm text-gray-500">{r.code}</td>
        )}
        {columns.category.visible && (
          <td className="px-5 py-3 text-sm text-gray-700">
            {r.produkKategori?.name || "-"}
          </td>
        )}
        {columns.brand.visible && (
          <td className="px-5 py-3 text-sm text-gray-700">
            {r.produkMerk?.name || "-"}
          </td>
        )}
        {columns.qty.visible && (
          <td className="px-5 py-3">
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                r.qty <= 0
                  ? "bg-red-50 text-red-600"
                  : r.qty < 10
                  ? "bg-amber-50 text-amber-600"
                  : "bg-jax-lime/10 text-jax-limeDark"
              }`}
            >
              {r.qty}
            </span>
          </td>
        )}
        {columns.branch.visible && (
          <td className="px-5 py-3 text-sm text-gray-700">
            {r.cabang?.name || "-"}
          </td>
        )}
        {columns.sellPrice.visible && (
          <td className="px-5 py-3 text-sm text-gray-700">
            Rp {(r.harga ?? 0).toLocaleString("id-ID")}
          </td>
        )}
        {columns.buyPrice.visible && (
          <td className="px-5 py-3 text-sm text-gray-500">
            Rp {(r.hargaModal ?? 0).toLocaleString("id-ID")}
          </td>
        )}
        <td className="px-5 py-3 text-right">
          <div className="relative inline-block">
            <button
              type="button"
              onClick={(e) => {
                const next = openActionId === r._id ? null : r._id;
                setOpenActionId(next);
                setMenuAnchor(next ? (e.currentTarget as HTMLElement) : null);
              }}
              className="rounded-lg px-2 py-1 text-gray-600 hover:bg-gray-100"
              aria-label="Row actions"
            >
              <span className="text-lg leading-none">…</span>
            </button>

            {openActionId === r._id && actionRows(r._id, r.produkId ?? "")}
          </div>
        </td>
      </tr>
    ));
  };

  const renderModalImport = () => {
    if (!openImport) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="w-full max-w-md rounded-2xl bg-white p-6">
          <h2 className="text-lg font-semibold text-gray-900">
            Import Barang/Produk
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Unduh template lalu unggah file Excel yang sudah diisi.
          </p>

          {/* Download template */}
          <a
            href="/template_product.xlsx"
            download
            className="mt-4 inline-block text-sm font-medium text-jax-lime hover:underline"
          >
            ⬇ Download Template Excel
          </a>

          {/* File input */}
          <div className="mt-4">
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) =>
                setImportFile(e.target.files?.[0] || null)
              }
              className="block w-full text-sm text-gray-700"
            />
          </div>

          {/* Action */}
          <div className="mt-6 flex justify-end gap-2">
            <button
              onClick={() => setOpenImport(false)}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
            >
              Batal
            </button>

            <button
              disabled={!importFile || isImporting}
              onClick={handleImport}
              className="rounded-lg bg-jax-lime px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {isImporting ? "Mengimpor..." : "Import"}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const handleImport = async () => {
    if (!importFile) return;

    try {
      setIsImporting(true);

      const user = JSON.parse(localStorage.getItem("user") ?? "{}");

      const formData = new FormData();
      formData.append("file", importFile);
      formData.append("idOwner", (user.ownerId || user._id));

      const res = await fetch("/bff/stock/import", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Import gagal");
      }

      toast.success("Import berhasil");
      setOpenImport(false);
      setImportFile(null);
      fetchData();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setIsImporting(false);
    }
  };

  const groupedStocks = rows.reduce<Record<string, { totalQty: number; produkCount: Set<string>; cabangName: string }>>((acc, stock) => {
    const cabangId = stock.cabang?._id || "unknown";
    if (!acc[cabangId]) {
      acc[cabangId] = { totalQty: 0, produkCount: new Set(), cabangName: stock.cabang?.name || "Unknown" };
    }
    acc[cabangId].totalQty += Number(stock.qty || 0);
    if (stock.produkId) acc[cabangId].produkCount.add(stock.produkId);
    return acc;
  }, {});

  const stockCards = () => {
    return (
      <div className="flex flex-wrap gap-4">
        {Object.values(groupedStocks).map((cabang) => (
          <div key={cabang.cabangName} className="mt-4 rounded-2xl bg-jax-lime px-5 py-5 text-white w-full max-w-xs">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs opacity-90">
                  Total Stok Tersedia
                </div>
                <div className="text-[24px] font-semibold">{cabang.totalQty}</div>
                <div className="mt-2 text-[11px] opacity-90">
                  Dari {cabang.produkCount.size} produk, Cabang {cabang.cabangName}
                </div>
              </div>
              <div className="rounded-xl">
                <img src="/manage.svg" alt="icon" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const fetchExportRows = async (): Promise<typeof rows | null> => {
    try {
      const user = JSON.parse(localStorage.getItem("user") ?? "{}");
      const result = await fetch(`/bff/stock?id=${(user.ownerId || user._id)}&${exportQuery}`);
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
        if (key === "image") return r.produk?.file || "-";
        if (key === "name") return r.name;
        if (key === "code") return r.code;
        if (key === "category") return r.produkKategori?.name || "-";
        if (key === "brand") return r.produkMerk?.name || "-";
        if (key === "qty") return r.qty;
        if (key === "branch") return r.cabang?.name || "-";
        if (key === "sellPrice") return formatRupiah(r.harga);
        if (key === "buyPrice") return formatRupiah(r.hargaModal);
        return "";
      })
    );
    exportToExcel("barang-produk", headers, data);
  };

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const user = JSON.parse(localStorage.getItem("user") ?? "{}");

      const result = await fetch(`/bff/stock?id=${(user.ownerId || user._id)}&${query}`, {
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

  const handleDelete = (id: string, idProduct: string) => {
    confirm({
      title: "Yakin ingin menghapus data ini?",
      description: "Data yang dihapus tidak dapat dikembalikan.",
      confirmLabel: "Hapus",
    }).then(async (ok) => {
      if (!ok) return;
      try {
        await fetch(`/bff/stock/${id}?idProduct=${idProduct}`, {
          method: "DELETE",
        });

        toast.success("Data successfully deleted");
        fetchData();
      } catch (err) {
        toast.error("Failed to delete data");
      }
    });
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
          <div>
            <div className="flex items-center gap-3 mb-5">
              <SidebarTrigger />
              <p className="text-xs text-gray-400">|</p>
              <div className="text-xs text-gray-400">
                Kelola Barang &nbsp;›&nbsp; Barang/Produk
              </div>
            </div>
            <h1 className="mt-1 text-xl font-semibold text-gray-900">
              Barang/Produk
            </h1>
          </div>
        </div>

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
        <div className="mt-4 w-full max-w-3xl rounded-2xl bg-white border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="text-xs text-gray-600 w-24 shrink-0">Cari</div>
            <input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-jax-lime"
              placeholder="nama / kode / kategori / merk / cabang"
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
          onClick={() => router.push("/manage/product/add")}
          className="inline-flex items-center gap-2 rounded-lg bg-jax-lime px-3 py-2 text-sm font-medium text-white hover:bg-jax-limeDark transition"
        >
          <span className="text-base leading-none">+</span> Tambah
        </button>

        <button
          onClick={() => setOpenImport(true)}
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
              d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3"
            />
          </svg>
          Import
        </button>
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

      {/* Display Stat Stock */}
      {stockCards()}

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

      {renderModalImport()}
    </AppShell>
  );
}
