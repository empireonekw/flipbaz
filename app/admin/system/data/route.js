import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { buildHealthReport } from "@/lib/monitor/health";
import { logError } from "@/lib/security/log";

/**
 * GET /admin/system/data: the live System health report (polled every 5 s
 * by the admin map). Admins only: proxy.js already 404s everyone else, and
 * this checks again server-side. Its own requests aren't counted as traffic.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return new NextResponse("Not found", { status: 404 });
  try {
    const report = await buildHealthReport();
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    logError("system-health", err);
    return NextResponse.json({ error: "Couldn't build the health report." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
