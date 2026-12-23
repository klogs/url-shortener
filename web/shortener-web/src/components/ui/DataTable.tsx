/**
 * Table in a horizontally scrollable box, so narrow screens scroll the table
 * instead of the page. Styling lives in `.data-table` (globals.css).
 *
 * Usage: plain <thead>/<tbody> children; header cells need scope="col" and the
 * identifying cell of each row should be <th scope="row">.
 */
export function DataTable({
  caption,
  minWidth = 640,
  children,
}: {
  /** Read by screen readers only. */
  caption: string;
  /** Width below which the box starts scrolling. */
  minWidth?: number;
  children: React.ReactNode;
}) {
  return (
    // `relative` keeps the visually-hidden caption/headers inside the scroll box;
    // otherwise their absolute boxes escape it and widen the page on phones.
    <div className="relative overflow-x-auto">
      <table className="data-table" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

/** Header cell for a column whose title is only meaningful to screen readers. */
export function ActionsHeader() {
  return (
    <th scope="col" className="num">
      <span className="sr-only">Actions</span>
    </th>
  );
}

/** Single full-width row for "nothing here yet". */
export function EmptyRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="py-10 text-text-secondary">
        {children}
      </td>
    </tr>
  );
}
