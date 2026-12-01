import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { cleanKey, getFilteredSubmissions, TZ } from "@/lib/form-submissions";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_ROWS = 10000;
const ALLOWED_ROLES = ["admin"];

const dateTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: TZ,
  dateStyle: "short",
  timeStyle: "short",
}); // 2026-11-29 14:05

// Clean field names; if two fields clean to the same name, number them
function normalize(data) {
  const out = {};
  for (const [key, value] of Object.entries(data || {})) {
    const base = cleanKey(key);
    let name = base;
    let n = 2;
    while (name in out) name = `${base} (${n++})`;
    out[name] = value;
  }
  return out;
}

function cell(value) {
  if (value == null) return "";
  let s = Array.isArray(value)
    ? value.join(", ")
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);

  // Stop Excel from running text that starts like a formula.
  // Phone-number-like text such as +880 1712-345678 is left alone.
  if (
    /^[=@\t\r]/.test(s) ||
    (/^[+-]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s))
  ) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export async function POST(req) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (!ALLOWED_ROLES.includes(session.user.role)) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }

  const form = await req.formData();
  const mode = String(form.get("mode") || "");

  let submissions;
  if (mode === "selected") {
    const ids = form.getAll("ids").map(String).slice(0, 500);
    if (ids.length === 0) {
      return NextResponse.json(
        { error: "No submissions selected." },
        { status: 400 },
      );
    }
    submissions = await prisma.formSubmission.findMany({
      where: { id: { in: ids } },
      orderBy: { createdAt: "desc" },
    });
  } else {
    submissions = await getFilteredSubmissions({
      formLabel: String(form.get("formLabel") || ""),
      q: String(form.get("q") || ""),
      from: String(form.get("from") || ""),
      to: String(form.get("to") || ""),
    });
  }

  submissions = submissions.slice(0, MAX_ROWS);

  const rows = submissions.map((s) => normalize(s.data));

  // Columns = every field name that appears in the exported submissions
  const fieldNames = [];
  const seen = new Set();
  for (const row of rows) {
    for (const name of Object.keys(row)) {
      if (!seen.has(name)) {
        seen.add(name);
        fieldNames.push(name);
      }
    }
  }

  const header = [
    "Submitted At",
    "Form",
    "Page Title",
    "Page Slug",
    ...fieldNames,
  ];

  const lines = [header.map(cell).join(",")];
  submissions.forEach((s, i) => {
    lines.push(
      [
        dateTime.format(s.createdAt),
        s.formLabel || "",
        s.pageTitle || "",
        s.pageSlug || "",
        ...fieldNames.map((name) => rows[i][name]),
      ]
        .map(cell)
        .join(","),
    );
  });

  // BOM at the start so Excel reads the file as UTF-8 (needed for Bangla)
  const csv = "\uFEFF" + lines.join("\r\n");
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(
    new Date(),
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="form-submissions-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
