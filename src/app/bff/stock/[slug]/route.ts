import { catatMutasi, isStrict } from "@/lib/stokMutasi";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(_: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (!token)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = params.slug;

  const baseUrl = process.env.API_BASE_URL;
  const response = await fetch(`${baseUrl}/stok-cabang/${id}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await response.json();
  return NextResponse.json(data, { status: response.status });
}

export async function PUT(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const {
      idOwner,
      name,
      code,
      harga,
      hargaModal,
      satuan,
      cabangId,
      produkKategoriId,
      produkMerkId,
      produkId,
      image,
    } = body;

    if (!idOwner || !name || !code)
      return NextResponse.json(
        { error: "Incomplete stock product data" },
        { status: 400 }
      );

    const id = params.slug;

    const baseUrl = process.env.API_BASE_URL;

    // mode ketat: qty tidak boleh diubah dari form edit, pakai qty yang tersimpan
    let qty = body.qty;
    if (await isStrict(token, idOwner)) {
      const current = await fetch(`${baseUrl}/stok-cabang/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((r) => r.json()).catch(() => null);
      const saved = current?.data?.qty;
      if (typeof saved !== "number")
        return NextResponse.json({ error: "Gagal membaca stok saat ini" }, { status: 500 });
      qty = saved;
    }

    const response = await fetch(`${baseUrl}/stok-cabang/${id}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId: idOwner,
        name,
        code,
        qty,
        harga,
        hargaModal,
        satuan,
        cabangId,
        produkKategoriId,
        produkMerkId,
        produkId,
      }),
    });

    const data = await response.json();

    // nama & gambar disimpan di data produk; gambar hanya dikirim bila diganti
    if (response.ok && produkId) {
      const form = new FormData();
      form.append("data", JSON.stringify({ userId: idOwner, code, name }));
      if (typeof image === "string" && image.startsWith("data:")) {
        const blob = await (await fetch(image)).blob();
        form.append("file", blob, `image.${blob.type.split("/")[1] || "png"}`);
      }
      const resProduct = await fetch(`${baseUrl}/produk/${idOwner}/get-by-owner/${produkId}/update`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!resProduct.ok) {
        const err = await resProduct.json().catch(() => ({}));
        return NextResponse.json(
          { error: err.message || "Stok tersimpan, tapi gagal menyimpan nama/gambar produk" },
          { status: resProduct.status }
        );
      }
    }

    if (response.ok) {
      await catatMutasi(token, idOwner, { stokId: id, sumber: "edit_produk", note: "Edit produk" });
    }

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to update stock product" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const id = params.slug;

    const baseUrl = process.env.API_BASE_URL;
    const resStock = await fetch(`${baseUrl}/stok-cabang/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const dataStock = await resStock.json();

    if (!resStock.ok)
      return NextResponse.json(dataStock, { status: resStock.status });

    const { searchParams } = new URL(req.url);
    const idProduct = searchParams.get("idProduct");

    const resProduct = await fetch(`${baseUrl}/produk/${idProduct}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const dataProduct = await resProduct.json();

    if (!resProduct.ok) {
      return NextResponse.json(
        {
          warning: "Stock successfully deleted, but failed to delete product",
          ...dataProduct,
        },
        { status: resProduct.status }
      );
    }

    return NextResponse.json(
      {
        message: "Stock and product successfully deleted",
        dataStock,
        dataProduct,
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to delete stock product" },
      { status: 500 }
    );
  }
}
