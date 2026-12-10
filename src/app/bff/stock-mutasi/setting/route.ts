import { NextResponse } from "next/server";
import { cookies } from "next/headers";

/** Pengaturan mode ketat jurnal stok. GET/PUT /bff/stock-mutasi/setting?id=<owner> */
async function forward(req: Request, method: "GET" | "PUT") {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const owner = new URL(req.url).searchParams.get("id");
  if (!owner) return NextResponse.json({ error: "Parameter not found" }, { status: 400 });

  const response = await fetch(`${process.env.API_BASE_URL}/stok-mutasi/${owner}/get-by-owner/setting`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: method === "PUT" ? JSON.stringify(await req.json()) : undefined,
  });
  const res = await response.json().catch(() => ({}));
  if (!response.ok)
    return NextResponse.json({ error: res.message || "Gagal memuat pengaturan" }, { status: response.status });
  return NextResponse.json({ data: res.data ?? { strict: false } });
}

export const GET = (req: Request) => forward(req, "GET");
export const PUT = (req: Request) => forward(req, "PUT");
