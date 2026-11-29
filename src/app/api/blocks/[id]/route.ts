import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { blockUpdateSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const parsed = blockUpdateSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  const existing = await prisma.scheduleBlock.findFirst({
    where: { id, plan: { userId } }, // data isolation through the plan
  });
  if (!existing)
    return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const { date, hours, taskId, status } = parsed.data;

  if (taskId) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, subject: { planId: existing.planId } },
    });
    if (!task)
      return NextResponse.json(
        { error: "Task does not belong to this plan" },
        { status: 400 },
      );
  }

  // Moving, resizing or re-assigning marks the session as learner-edited,
  // so regenerating suggestions never overwrites it. Status changes alone do not.
  const contentEdited =
    date !== undefined || hours !== undefined || taskId !== undefined;

  const block = await prisma.scheduleBlock.update({
    where: { id },
    data: {
      ...(date !== undefined
        ? { date: new Date(`${date}T00:00:00.000Z`) }
        : {}),
      ...(hours !== undefined ? { hours } : {}),
      ...(taskId !== undefined ? { taskId: taskId || null } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(contentEdited ? { isEditedByUser: true } : {}),
    },
  });
  return NextResponse.json(block);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const result = await prisma.scheduleBlock.deleteMany({
    where: { id, plan: { userId } },
  });
  if (result.count === 0)
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
