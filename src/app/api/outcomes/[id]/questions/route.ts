import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { QuestionGenerator } from "@/lib/questionGenerator";
import {
  generateQuestionsSchema,
  questionCreateSchema,
} from "@/lib/validators";

export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };

async function findOutcome(id: string, userId: string) {
  return prisma.outcome.findFirst({
    where: { id, subject: { plan: { userId } } }, // outcome -> subject -> plan -> user
    include: { subject: { select: { name: true } } },
  });
}

export async function GET(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const outcome = await findOutcome(id, userId);
  if (!outcome)
    return NextResponse.json({ error: "Outcome not found" }, { status: 404 });

  const questions = await prisma.practiceQuestion.findMany({
    where: { outcomeId: id },
    orderBy: { id: "asc" },
  });
  return NextResponse.json(questions);
}

export async function POST(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const outcome = await findOutcome(id, userId);
  if (!outcome)
    return NextResponse.json({ error: "Outcome not found" }, { status: 404 });

  const body = await req.json().catch(() => null);

  // Manual add: the body contains a question and an answer
  if (body && typeof body === "object" && "question" in body) {
    const parsed = questionCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }
    const created = await prisma.practiceQuestion.create({
      data: {
        outcomeId: id,
        question: parsed.data.question,
        answer: parsed.data.answer,
      },
    });
    return NextResponse.json(
      { created: [created], source: "MANUAL", note: "Question added." },
      { status: 201 },
    );
  }

  // Otherwise: generate with AI
  const parsed = generateQuestionsSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  const existing = await prisma.practiceQuestion.findMany({
    where: { outcomeId: id },
    select: { question: true },
  });

  const result = await new QuestionGenerator().generate({
    subject: outcome.subject.name,
    outcome: outcome.description,
    count: parsed.data.count ?? 5,
    existing: existing.map((q) => q.question),
  });

  if (result.questions.length === 0) {
    return NextResponse.json(
      { error: "No new questions could be generated. Try adding your own." },
      { status: 400 },
    );
  }

  const created = await prisma.$transaction(
    result.questions.map((q) =>
      prisma.practiceQuestion.create({
        data: { outcomeId: id, question: q.question, answer: q.answer },
      }),
    ),
  );
  return NextResponse.json(
    { created, source: result.source, note: result.note },
    { status: 201 },
  );
}
