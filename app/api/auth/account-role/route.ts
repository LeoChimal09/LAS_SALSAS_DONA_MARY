import { NextResponse } from "next/server";
import { isAdminTestModeEnabled } from "@/lib/auth";

export async function GET() {
  return NextResponse.json({
    requiresOAuth: !isAdminTestModeEnabled(),
  });
}