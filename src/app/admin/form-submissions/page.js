import prisma from "@/lib/prisma";
import { getFilteredSubmissions } from "@/lib/form-submissions";
import FormLabelFilter from "./FormLabelFilter";
import SearchBar from "./SearchBar";
import DateFilter from "./DateFilter";
import ExportControls, { SelectAllCheckbox } from "./ExportControls";
import Pagination from "./Pagination";
import SubmissionDetailsModal from "./SubmissionDetailsModal";
import DeleteSubmissionButton from "./DeleteSubmissionButton";

export const dynamic = "force-dynamic";

const PAGE_SIZES = [10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 25;

function cleanKey(key) {
  return key.replace(/-\d+$/, "");
}

function findByKeyword(data, keywords) {
  for (const [key, value] of Object.entries(data || {})) {
    const clean = cleanKey(key);
    if (keywords.some((kw) => clean.includes(kw))) return value;
  }
  return null;
}

function truncateWords(text, maxWords = 9) {
  const str = String(text ?? "").trim();
  if (!str) return "";
  const words = str.split(/\s+/);
  if (words.length <= maxWords) return str;
  return `${words.slice(0, maxWords).join(" ")}…`;
}

export default async function AdminFormSubmissionsPage({ searchParams }) {
  const sp = await searchParams;
  const { formLabel, q, from, to } = sp;

  const labelRows = await prisma.formSubmission.findMany({
    select: { formLabel: true },
    distinct: ["formLabel"],
    orderBy: { formLabel: "asc" },
  });
  const labels = labelRows.map((r) => r.formLabel).filter(Boolean);

  const all = await getFilteredSubmissions({ formLabel, q, from, to });

  const pageSize = PAGE_SIZES.includes(Number(sp.pageSize))
    ? Number(sp.pageSize)
    : DEFAULT_PAGE_SIZE;
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, parseInt(sp.page, 10) || 1), totalPages);
  const submissions = all.slice((page - 1) * pageSize, page * pageSize);

  // Remounts the selection widgets whenever the page or filters change
  const viewKey = [page, pageSize, formLabel, q, from, to].join("|");
  const hasFilters = q || formLabel || from || to;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800">
          Form Submissions
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Responses from every Form widget across the site.
        </p>
      </div>

      {/* Hidden form used by the download buttons (checkboxes and buttons
          attach to it with the form="export-form" attribute) */}
      <form
        id="export-form"
        method="post"
        action="/api/form-submissions/export"
      >
        <input type="hidden" name="formLabel" value={formLabel || ""} />
        <input type="hidden" name="q" value={q || ""} />
        <input type="hidden" name="from" value={from || ""} />
        <input type="hidden" name="to" value={to || ""} />
      </form>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <SearchBar />
          <FormLabelFilter labels={labels} />
        </div>
        <DateFilter />
        <ExportControls key={`export-${viewKey}`} total={total} />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {submissions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="px-6 py-4 w-10">
                    <SelectAllCheckbox key={`all-${viewKey}`} />
                  </th>
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Full Name
                  </th>
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Form / Page
                  </th>
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Submitted Data
                  </th>
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Submitted
                  </th>
                  <th className="text-left px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => {
                  const name = findByKeyword(sub.data, ["name"]);
                  const message = findByKeyword(sub.data, [
                    "message",
                    "note",
                    "comment",
                    "details",
                    "query",
                  ]);
                  const preview = truncateWords(message, 9);

                  return (
                    <tr
                      key={sub.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          name="ids"
                          value={sub.id}
                          form="export-form"
                          className="w-4 h-4 accent-blue-600"
                        />
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-800">
                          {name || <span className="text-slate-300">—</span>}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        {sub.formLabel ? (
                          <span className="inline-block text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full mb-1.5">
                            {sub.formLabel}
                          </span>
                        ) : (
                          <span className="inline-block text-xs font-semibold text-slate-400 bg-slate-100 px-2.5 py-1 rounded-full mb-1.5">
                            No label
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 max-w-[280px]">
                        <div className="flex items-center gap-3">
                          {preview ? (
                            <p className="text-slate-500 text-xs">{preview}</p>
                          ) : (
                            <span className="text-slate-300 text-xs">—</span>
                          )}
                          <SubmissionDetailsModal submission={sub} />
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-500 text-xs whitespace-nowrap">
                        {new Date(sub.createdAt).toLocaleDateString("en-US", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Dhaka",
                        })}
                      </td>
                      <td className="px-6 py-4">
                        <DeleteSubmissionButton id={sub.id} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center text-2xl text-slate-300 mx-auto mb-4">
              <i className="ti ti-forms" />
            </div>
            <p className="text-sm font-bold text-slate-600 mb-1">
              No submissions found
            </p>
            <p className="text-xs text-slate-400">
              {hasFilters
                ? "Try clearing your search or filters."
                : "Responses from any Form widget will appear here."}
            </p>
          </div>
        )}
      </div>

      {total > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          totalPages={totalPages}
          pageSizes={PAGE_SIZES}
        />
      )}
    </div>
  );
}
