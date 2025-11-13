import { authedRoute } from "@/server/http/route";
import { prisma } from "@/server/db/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { NotFoundError, ValidationError } from "@/server/http/errors";
import { getReferralForUser, logReferralActivity } from "@/server/modules/referrals/referrals.service";
import { calculateResumeMatchScore, extractTextFromResume, parseResume } from "@/server/modules/resume/resume.service";

type Params = { id: string };

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MIN_TEXT_LENGTH = 50;
const MAX_TEXT_LENGTH = 100_000;
const FILE_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

/** Read the resume text from an uploaded file (field "resume") or pasted text ("resumeText"). */
async function readResume(req: Request): Promise<{ text: string; fileName?: string }> {
  if (!req.headers.get("content-type")?.includes("multipart/form-data")) {
    const body = await req.json().catch(() => ({}));
    return { text: typeof body?.resumeText === "string" ? body.resumeText : "" };
  }
  const form = await req.formData();
  const file = form.get("resume");
  if (!(file instanceof File)) return { text: String(form.get("resumeText") ?? "") };
  if (file.size > MAX_FILE_BYTES) throw new ValidationError("The file is larger than 5 MB");
  if (!FILE_TYPES.includes(file.type)) throw new ValidationError("Upload a PDF, Word (.docx) or text file");
  const text = await extractTextFromResume(Buffer.from(await file.arrayBuffer()), file.type).catch(() => {
    throw new ValidationError("We couldn't read this file. Try another format or paste the text.");
  });
  return { text, fileName: file.name };
}

/** Parse a resume and score it against the job. The file itself is not kept, only the extracted data. */
export const POST = authedRoute<Params>("AI", async (req, user, { id }) => {
  const referral = await getReferralForUser(id, user);
  const { text, fileName } = await readResume(req);
  if (text.trim().length < MIN_TEXT_LENGTH) {
    throw new ValidationError("We couldn't find enough text in this resume. A scanned PDF has no text to read.");
  }

  const parsedResume = await parseResume(text.slice(0, MAX_TEXT_LENGTH));
  const matchScore = await calculateResumeMatchScore(parsedResume, referral.jobId);
  await prisma.referral.update({
    where: { id },
    data: {
      parsedResumeData: parsedResume as unknown as Prisma.InputJsonValue,
      resumeMatchScore: matchScore as unknown as Prisma.InputJsonValue,
      fitScore: matchScore.overall,
      resumeParsedAt: new Date(),
    },
  });
  await logReferralActivity(id, "Resume analysed", user.id, fileName);
  return { success: true, parsedResume, matchScore };
});

export const GET = authedRoute<Params>("READ", async (_req, user, { id }) => {
  const referral = await getReferralForUser(id, user);
  if (!referral.parsedResumeData) throw new NotFoundError("Resume data");
  return {
    referralId: id,
    candidateName: referral.candidateName,
    candidateEmail: referral.candidateEmail,
    parsedResume: referral.parsedResumeData,
    matchScore: referral.resumeMatchScore,
    fitScore: referral.fitScore,
    parsedAt: referral.resumeParsedAt,
  };
});
