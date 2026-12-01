"use client";

import { useEffect, useState } from "react";

const SELECTOR = 'input[name="ids"][form="export-form"]';

export function SelectAllCheckbox() {
  function handleChange(e) {
    document
      .querySelectorAll(SELECTOR)
      .forEach((box) => (box.checked = e.target.checked));
    // checkboxes changed from code don't fire events, so tell ExportControls
    document.dispatchEvent(new Event("change"));
  }

  return (
    <input
      type="checkbox"
      onChange={handleChange}
      title="Select all on this page"
      className="w-4 h-4 accent-blue-600"
    />
  );
}

export default function ExportControls({ total }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const update = () =>
      setCount(document.querySelectorAll(`${SELECTOR}:checked`).length);
    update();
    document.addEventListener("change", update);
    return () => document.removeEventListener("change", update);
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="submit"
        form="export-form"
        name="mode"
        value="selected"
        disabled={count === 0}
        className="text-sm font-semibold rounded-xl px-4 py-2.5 bg-blue-600 text-white disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Download selected ({count})
      </button>
      <button
        type="submit"
        form="export-form"
        name="mode"
        value="all"
        disabled={total === 0}
        className="text-sm font-semibold rounded-xl px-4 py-2.5 border border-slate-200 bg-white text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Download all results ({total})
      </button>
    </div>
  );
}
