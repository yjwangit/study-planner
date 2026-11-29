import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { blockSchema } from "@/lib/validators";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const plan = await prisma.studyPlan.findFirst({ where: { id, userId } });
  if (!plan)
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  const [blocks, tasks] = await Promise.all([
    prisma.scheduleBlock.findMany({
      where: { planId: id },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      include: { task: { select: { title: true } } },
    }),
    prisma.task.findMany({
      where: { subject: { planId: id } },
      select: { id: true, title: true, status: true },
      orderBy: { id: "asc" },
    }),
  ]);
  return NextResponse.json({ blocks, tasks });
}

export async function POST(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const plan = await prisma.studyPlan.findFirst({ where: { id, userId } });
  if (!plan)
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  const parsed = blockSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  if (parsed.data.taskId) {
    const task = await prisma.task.findFirst({
      where: { id: parsed.data.taskId, subject: { planId: id } },
    });
    if (!task)
      return NextResponse.json(
        { error: "Task does not belong to this plan" },
        { status: 400 },
      );
  }

  const block = await prisma.scheduleBlock.create({
    data: {
      planId: id,
      taskId: parsed.data.taskId || null,
      date: new Date(`${parsed.data.date}T00:00:00.000Z`),
      hours: parsed.data.hours,
      isEditedByUser: true, // manually added = learner-owned
    },
  });
  return NextResponse.json(block, { status: 201 });
}
