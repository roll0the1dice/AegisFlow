import { buildPagerPages } from "@/lib/reports";

interface PagerProps {
  total: number;
  pageSize: number;
  page: number;
  onPageChange: (page: number) => void;
  totalClassName?: string;
}

export function Pager({ total, pageSize, page, onPageChange, totalClassName = "alerts-total" }: PagerProps) {
  const { page: current, totalPages, pages } = buildPagerPages(total, pageSize, page);

  return (
    <div className="alerts-pager">
      {pages.map((item, idx) => {
        if (item === "prev") {
          return (
            <button
              key={`prev-${idx}`}
              type="button"
              className="pager-btn"
              disabled={current <= 1}
              onClick={() => onPageChange(current - 1)}
            >
              &lt;
            </button>
          );
        }
        if (item === "next") {
          return (
            <button
              key={`next-${idx}`}
              type="button"
              className="pager-btn"
              disabled={current >= totalPages}
              onClick={() => onPageChange(current + 1)}
            >
              &gt;
            </button>
          );
        }
        if (item === "ellipsis") {
          return (
            <span key={`ellipsis-${idx}`} className={totalClassName}>
              …
            </span>
          );
        }
        return (
          <button
            key={item}
            type="button"
            className={`pager-btn${item === current ? " active" : ""}`}
            onClick={() => onPageChange(item)}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}
