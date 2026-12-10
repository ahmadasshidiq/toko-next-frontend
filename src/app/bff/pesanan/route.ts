import { NextResponse } from "next/server";
import { cookies } from "next/headers";

/** Item pesanan per invoice: GET /bff/pesanan?id=<owner>&invoice=<noInvoice> */
export async function GET(req: Request) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const owner = searchParams.get("id");
  const invoice = searchParams.get("invoice");
  if (!owner || !invoice)
    return NextResponse.json({ error: "Parameter not found" }, { status: 400 });

  const encoded = encodeURIComponent(Buffer.from(invoice).toString("base64"));
  const response = await fetch(
    `${process.env.API_BASE_URL}/pesanan/${owner}/get-by-owner/${encoded}/invoice`,
    { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
  );
  const res = await response.json().catch(() => ({}));
  return NextResponse.json({ data: res.data ?? [] }, { status: response.status });
}
