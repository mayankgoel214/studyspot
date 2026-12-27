import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  await getAuth()?.signOut();
  return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
}
