import { NextResponse } from "next/server";
import { siteUrl } from "@/lib/site-url";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { LiveSession } from "@/lib/models";
import { getMemberAccess } from "@/lib/membership";

/**
 * GET /dashboard/sessions/[id]/watch
 * Sends an active member to a past session's recording. Like the join link,
 * the recording URL is never put in the page, so only members can reach it.
 */
export async function GET(request, { params }) {
  const { id } = await params;
  const back = siteUrl("/dashboard/guidance", request);

  const access = await getMemberAccess();
  if (!access.user) return NextResponse.redirect(siteUrl("/login?next=/dashboard/guidance", request));
  if (!access.isMember) return NextResponse.redirect(siteUrl("/dashboard/membership", request));
  if (!mongoose.isValidObjectId(id)) return NextResponse.redirect(back);

  await connectDB();
  const s = await LiveSession.findOne({ _id: id, active: true }).select("recordingUrl").lean();
  if (!s?.recordingUrl) return NextResponse.redirect(back);
  try {
    const target = new URL(s.recordingUrl);
    if (target.protocol !== "https:") return NextResponse.redirect(back);
    return NextResponse.redirect(target);
  } catch {
    return NextResponse.redirect(back);
  }
}
