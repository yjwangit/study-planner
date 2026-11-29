import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { questionUpdateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const parsed = questionUpdateSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }
  const { question, answer, rating, correction } = parsed.data;

  const result = await prisma.practiceQuestion.updateMany({
    where: { id, outcome: { subject: { plan: { userId } } } },
    data: {
      ...(question !== undefined ? { question } : {}),
      ...(answer !== undefined ? { answer } : {}),
      ...(rating !== undefined ? { rating } : {}),
      ...(correction !== undefined ? { correction } : {}),
    },
  });
  if (result.count === 0)
    return NextResponse.json({ error: "Question not found" }, { status: 404 });

  const updated = await prisma.practiceQuestion.findFirst({
    where: { id, outcome: { subject: { plan: { userId } } } },
  });
  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const result = await prisma.practiceQuestion.deleteMany({
    where: { id, outcome: { subject: { plan: { userId } } } },
  });
  if (result.count === 0)
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
