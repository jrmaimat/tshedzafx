"use client";

export function PrintButton() {
  return (
    <button className="btn btn-gold" type="button" onClick={() => window.print()}>
      Print or save PDF
    </button>
  );
}
