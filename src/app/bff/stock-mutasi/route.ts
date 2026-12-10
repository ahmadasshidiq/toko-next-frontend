import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const pass = ["stokId", "cabangId", "sumber", "startDate", "endDate", "page", "limit", "search", "sort"];

/** Jurnal stok: GET /bff/stock-mutasi?id=<owner>&stokId=&cabangId=&startDate=&endDate=&page=&limit= */
export async function GET(req: Request) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const owner = searchParams.get("id");
  if (!owner) return NextResponse.json({ error: "Parameter not found" }, { status: 400 });

  const qs = new URLSearchParams();
  for (const k of pass) {
    const v = searchParams.get(k);
    if (v) qs.set(k, v);
  }

  const response = await fetch(`${process.env.API_BASE_URL}/stok-mutasi/${owner}/get-by-owner?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const res = await response.json().catch(() => ({}));
  return NextResponse.json({ data: res.data ?? null, error: res.message }, { status: response.status });
}

/** Stok masuk / keluar manual: POST /bff/stock-mutasi { idOwner, stokId, tipe, qty, tanggal, ref, note } */
export async function POST(req: Request) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { idOwner, ...body } = await req.json();
  if (!idOwner) return NextResponse.json({ error: "Parameter not found" }, { status: 400 });

  const response = await fetch(`${process.env.API_BASE_URL}/stok-mutasi/${idOwner}/get-by-owner/insert`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const res = await response.json().catch(() => ({}));
  if (!response.ok)
    return NextResponse.json({ error: res.message || res.error || "Gagal menyimpan mutasi stok" }, { status: response.status });
  return NextResponse.json({ data: res.data ?? null });
}
