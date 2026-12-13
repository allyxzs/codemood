import { NextRequest, NextResponse } from "next/server";
import { importRepository, GitHubError } from "@/lib/github";
import { session } from "@/lib/auth";
export const maxDuration = 60;
export async function GET(req: NextRequest) {
  try {
    const auth = await session();
    const result = await importRepository(
      req.nextUrl.searchParams.get("repo") || "",
      req.nextUrl.searchParams.get("branch") || "",
      auth?.token,
    );
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof GitHubError
            ? e.message
            : "Não foi possível conectar ao GitHub. Tente novamente.",
      },
      {
        status: e instanceof GitHubError ? e.status : 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
