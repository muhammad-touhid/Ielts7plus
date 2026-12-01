"use client";

import { useRouter, useSearchParams } from "next/navigation";

export default function Pagination({
  page,
  pageSize,
  total,
  totalPages,
  pageSizes,
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function go(next) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(next).forEach(([k, v]) => params.set(k, String(v)));
    router.push(`/admin/form-submissions?${params.toString()}`);
  }

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  const pages = [];
  for (
    let p = Math.max(1, page - 2);
    p <= Math.min(totalPages, page + 2);
    p++
  ) {
    pages.push(p);
  }

  const btn =
    "text-sm font-semibold border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-slate-600 disabled:opacity-40";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-500">
        Showing {start}–{end} of {total}
      </p>

      <div className="flex items-center gap-1">
        <button
          className={btn}
          disabled={page <= 1}
          onClick={() => go({ page: page - 1 })}
        >
          Prev
        </button>
        {pages.map((p) => (
          <button
            key={p}
            onClick={() => go({ page: p })}
            className={`${btn} ${
              p === page ? "!bg-blue-600 !text-white !border-blue-600" : ""
            }`}
          >
            {p}
          </button>
        ))}
        <button
          className={btn}
          disabled={page >= totalPages}
          onClick={() => go({ page: page + 1 })}
        >
          Next
        </button>
      </div>

      <label className="text-sm text-slate-500 flex items-center gap-2">
        Per page
        <select
          value={pageSize}
          onChange={(e) => go({ pageSize: e.target.value, page: 1 })}
          className="border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-600"
        >
          {pageSizes.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
