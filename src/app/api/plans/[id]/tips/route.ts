import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { listStudyDates } from "@/lib/planGenerator";
import { TipGenerator, type TipInput } from "@/lib/tipGenerator";

export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const plan = await prisma.studyPlan.findFirst({ where: { id, userId } });
  if (!plan)
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  const tips = await prisma.aISuggestion.findMany({
    where: { planId: id, type: "TIME_TIP" },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(tips);
}

const bodySchema = z.object({
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
});

export async function POST(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const parsedBody = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Missing or invalid date" },
      { status: 400 },
    );
  }

  const plan = await prisma.studyPlan.findFirst({
    where: { id, userId },
    include: {
      subjects: {
        include: { tasks: { where: { status: { not: "COMPLETE" } } } },
      },
    },
  });
  if (!plan)
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  const tasks: TipInput["tasks"] = plan.subjects.flatMap((s) =>
    s.tasks.map((t) => ({
      title: t.title,
      subject: s.name,
      subjectDeadline: s.deadline
        ? s.deadline.toISOString().slice(0, 10)
        : null,
      hours: t.estimatedHours,
    })),
  );
  if (tasks.length === 0) {
    return NextResponse.json(
      { error: "Add at least one unfinished task before asking for tips." },
      { status: 400 },
    );
  }

  const deadline = plan.deadline.toISOString().slice(0, 10);
  const input: TipInput = {
    today: parsedBody.data.today,
    deadline,
    hoursPerDay: plan.hoursPerDay,
    studyDaysCount: listStudyDates(
      parsedBody.data.today,
      deadline,
      plan.studyDays,
    ).length,
    tasks,
  };

  const result = await new TipGenerator().generate(input);

  await prisma.$transaction([
    // Replace only the tips the learner has not decided on yet
    prisma.aISuggestion.deleteMany({
      where: { planId: id, type: "TIME_TIP", status: "PENDING" },
    }),
    prisma.aISuggestion.createMany({
      data: result.tips.map((t) => ({
        planId: id,
        type: "TIME_TIP",
        content: { source: result.source, ...t } as Prisma.InputJsonValue,
      })),
    }),
  ]);

  return NextResponse.json(
    { count: result.tips.length, source: result.source, note: result.note },
    { status: 201 },
  );
}
