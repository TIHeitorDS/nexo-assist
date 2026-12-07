import { getCurrentEmployee } from "@/src/lib/auth";
import { setEmployeeTyping } from "@/src/lib/typing-store";
import { NextResponse } from "next/server";
import { z } from "zod";

const typingPayloadSchema = z.object({
  isTyping: z.boolean(),
});

export async function POST(req: Request) {
  const employee = await getCurrentEmployee();

  if (!employee) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400 },
    );
  }

  const parsed = typingPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Informe o estado de digitação." },
      { status: 400 },
    );
  }

  const state = setEmployeeTyping(employee.id, parsed.data.isTyping);
  return NextResponse.json(
    { ok: true, state },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
