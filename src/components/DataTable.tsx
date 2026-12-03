"use client";

import { useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Download, Search } from "lucide-react";
import { downloadCsv } from "@/lib/csv";
import { Button, Empty } from "./ui";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Value used for sorting and CSV export. */
  value?: (row: T) => string | number;
  align?: "right";
  width?: number | string;
  className?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchText,
  onRowClick,
  exportName,
  toolbar,
  footer,
  empty,
  initialSort,
  pageSize = 50,
  dense,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  searchText?: (row: T) => string;
  onRowClick?: (row: T) => void;
  exportName?: string;
  toolbar?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
  initialSort?: { key: string; dir: "asc" | "desc" };
  pageSize?: number;
  dense?: boolean;
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [limit, setLimit] = useState(pageSize);

  const filtered = useMemo(() => {
    let list = rows;
    if (q && searchText) {
      const needle = q.toLowerCase();
      list = list.filter((r) => searchText(r).toLowerCase().includes(needle));
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.value) {
        const v = col.value;
        list = [...list].sort((a, b) => {
          const x = v(a), y = v(b);
          const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
          return sort.dir === "asc" ? c : -c;
        });
      }
    }
    return list;
  }, [rows, q, searchText, sort, columns]);

  const exportCsv = () => {
    const cols = columns.filter((c) => c.value);
    downloadCsv(exportName ?? "export", cols.map((c) => (typeof c.header === "string" ? c.header : c.key)), filtered.map((r) => cols.map((c) => c.value!(r))));
  };

  const shown = filtered.slice(0, limit);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      {(searchText || toolbar || exportName) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          {searchText && (
            <div className="relative w-full max-w-xs">
              <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search…"
                className="h-8 w-full rounded-md border border-line-strong bg-paper/50 pl-8 pr-2 text-sm placeholder:text-ink-3 focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          )}
          <div className="flex flex-1 flex-wrap items-center gap-2">{toolbar}</div>
          <span className="text-xs text-ink-3">{filtered.length} {filtered.length === 1 ? "row" : "rows"}</span>
          {exportName && (
            <Button size="sm" variant="ghost" onClick={exportCsv} title="Download as Excel (CSV)">
              <Download size={14} /> Excel
            </Button>
          )}
        </div>
      )}
      {filtered.length === 0 ? (
        empty ?? <Empty title={q ? "Nothing matches that search" : "Nothing here yet"} />
      ) : (
        <div className="overflow-x-auto">
          <table className={clsx("tbl", dense && "[&_td]:py-1.5")}>
            <thead>
              <tr>
                {columns.map((c) => {
                  const active = sort?.key === c.key;
                  return (
                    <th key={c.key} style={{ width: c.width }} className={clsx(c.align === "right" && "r")}>
                      {c.value ? (
                        <button
                          className={clsx("inline-flex items-center gap-1 uppercase hover:text-ink", active && "text-ink")}
                          onClick={() => setSort({ key: c.key, dir: active && sort?.dir === "desc" ? "asc" : "desc" })}
                        >
                          {c.header}
                          {active && (sort?.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={rowKey(r)} className={clsx(onRowClick && "clickable")} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                  {columns.map((c) => (
                    <td key={c.key} className={clsx(c.align === "right" && "r", c.className)}>
                      {c.cell(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {footer && <tfoot>{footer}</tfoot>}
          </table>
        </div>
      )}
      {filtered.length > limit && (
        <div className="border-t border-line p-2 text-center">
          <Button size="sm" variant="ghost" onClick={() => setLimit((l) => l + pageSize)}>
            Show more ({filtered.length - limit} left)
          </Button>
        </div>
      )}
    </div>
  );
}
