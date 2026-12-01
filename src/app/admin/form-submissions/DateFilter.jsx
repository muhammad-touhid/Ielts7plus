"use client";

import { useRouter, useSearchParams } from "next/navigation";

const TZ = "Asia/Dhaka";
// "YYYY-MM-DD" in Bangladesh time
const ymd = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const daysAgo = (n) => ymd(new Date(Date.now() - n * 86400000));

export default function DateFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";

  function apply(nextFrom, nextTo) {
    const params = new URLSearchParams(searchParams.toString());
    nextFrom ? params.set("from", nextFrom) : params.delete("from");
    nextTo ? params.set("to", nextTo) : params.delete("to");
    params.delete("page");
    router.push(`/admin/form-submissions?${params.toString()}`);
  }

  const today = ymd(new Date());
  const quick = [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: daysAgo(6), to: today },
    { label: "Last 30 days", from: daysAgo(29), to: today },
    { label: "This month", from: `${today.slice(0, 7)}-01`, to: today },
  ];

  const inputClass =
    "text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-600 focus:outline-none focus:border-blue-400";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="date"
        value={from}
        max={to || undefined}
        onChange={(e) => apply(e.target.value, to)}
        className={inputClass}
      />
      <span className="text-xs text-slate-400">to</span>
      <input
        type="date"
        value={to}
        min={from || undefined}
        onChange={(e) => apply(from, e.target.value)}
        className={inputClass}
      />

      {quick.map((r) => {
        const active = from === r.from && to === r.to;
        return (
          <button
            key={r.label}
            type="button"
            onClick={() => apply(r.from, r.to)}
            className={`text-xs font-semibold rounded-full px-3 py-1.5 border ${
              active
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-slate-500 border-slate-200 hover:border-blue-300"
            }`}
          >
            {r.label}
          </button>
        );
      })}

      {(from || to) && (
        <button
          type="button"
          onClick={() => apply("", "")}
          className="text-xs font-semibold text-blue-600 px-2"
        >
          Clear dates
        </button>
      )}
    </div>
  );
}
