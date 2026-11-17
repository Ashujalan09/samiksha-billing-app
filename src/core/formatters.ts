export function fmt(num: number | undefined | null): string {
  return (
    '₹' +
    Number(num || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function fmtSigned(num: number): string {
  const prefix = num >= 0 ? '+ ' : '- ';
  return prefix + fmt(Math.abs(num));
}

export function fmtDate(d: string | undefined | null): string {
  if (!d) return '-';
  const s = String(d).trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
  const mm = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mm) return `${mm[3]}/${mm[2]}/${mm[1]}`;
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return s;
  const dd = String(dt.getDate()).padStart(2, '0');
  const mo = String(dt.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo}/${dt.getFullYear()}`;
}

export function parseBillNum(billNo?: string): number {
  if (!billNo) return 0;
  const matches = String(billNo).match(/\d+/g);
  return matches ? parseInt(matches[matches.length - 1], 10) : 0;
}
