import prisma from "@/lib/prisma";

export const TZ = "Asia/Dhaka";
const TZ_OFFSET = "+06:00"; // Bangladesh has no daylight saving time
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// "full-name-0" -> "full-name"
export function cleanKey(key) {
  return key.replace(/-\d+$/, "");
}

function boundary(value, time) {
  if (!value || !DATE_RE.test(value)) return null;
  const d = new Date(`${value}T${time}${TZ_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function getFilteredSubmissions({ formLabel, q, from, to }) {
  const where = {};

  if (formLabel === "__none__") where.formLabel = null;
  else if (formLabel) where.formLabel = formLabel;

  const gte = boundary(from, "00:00:00.000");
  const lte = boundary(to, "23:59:59.999");
  if (gte || lte) {
    where.createdAt = {};
    if (gte) where.createdAt.gte = gte;
    if (lte) where.createdAt.lte = lte;
  }

  let submissions = await prisma.formSubmission.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });

  // Same search as before: matches any submitted field value
  if (q && q.trim()) {
    const needle = q.trim().toLowerCase();
    submissions = submissions.filter((sub) =>
      Object.values(sub.data || {}).some((v) =>
        String(v).toLowerCase().includes(needle),
      ),
    );
  }

  return submissions;
}
