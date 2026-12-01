import { NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE,
  verifyCredentials,
} from "@/lib/painel-auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const user = String(body?.user ?? "").trim();
    const password = String(body?.password ?? "");

    if (!verifyCredentials(user, password)) {
      return NextResponse.json(
        { error: "Usuário ou senha inválidos." },
        { status: 401 }
      );
    }

    const token = createSessionToken();
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 dias
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Requisição inválida." },
      { status: 400 }
    );
  }
}
