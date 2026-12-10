import { NextResponse } from "next/server";
import { cookies } from "next/headers";

/**
 * Data pelengkap invoice:
 * GET /bff/pesanan?id=<owner>&invoice=<noInvoice>[&member=<membershipsId>]
 * -> { data: Pesanan[], member: Membership | null }
 */
export async function GET(req: Request) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const owner = searchParams.get("id");
  const invoice = searchParams.get("invoice");
  const memberId = searchParams.get("member");
  if (!owner || !invoice)
    return NextResponse.json({ error: "Parameter not found" }, { status: 400 });

  const baseUrl = process.env.API_BASE_URL;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const encoded = encodeURIComponent(Buffer.from(invoice).toString("base64"));

  const [itemsRes, member] = await Promise.all([
    fetch(`${baseUrl}/pesanan/${owner}/get-by-owner/${encoded}/invoice`, { headers }),
    memberId
      ? fetch(`${baseUrl}/memberships/${owner}/get-by-owner/${memberId}/memberships-id/all/kasbon-status`, { headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((r) => r?.data ?? null)
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const items = await itemsRes.json().catch(() => ({}));
  return NextResponse.json({ data: items.data ?? [], member }, { status: itemsRes.status });
}
