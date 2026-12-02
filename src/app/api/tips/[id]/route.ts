import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { tipUpdateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const parsed = tipUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }
  const { status, title, detail, rating } = parsed.data;

  const existing = await prisma.aISuggestion.findFirst({
    where: { id, type: "TIME_TIP", plan: { userId } }, // data isolation through the plan
  });
  if (!existing)
    return NextResponse.json({ error: "Tip not found" }, { status: 404 });

  const content = (existing.content ?? {}) as Record<string, unknown>;
  const edited = title !== undefined || detail !== undefined;
  const nextContent = {
    ...content,
    ...(title !== undefined ? { title } : {}),
    ...(detail !== undefined ? { detail } : {}),
    ...(edited ? { edited: true } : {}),
  };

  const updated = await prisma.aISuggestion.update({
    where: { id },
    data: {
      content: nextContent as Prisma.InputJsonValue,
      ...(status ? { status } : {}),
      ...(rating !== undefined ? { rating } : {}),
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const result = await prisma.aISuggestion.deleteMany({
    where: { id, type: "TIME_TIP", plan: { userId } },
  });
  if (result.count === 0)
    return NextResponse.json({ error: "Tip not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
