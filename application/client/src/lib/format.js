// Indian numbering system INR formatting helpers.
export function formatINR(value) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '';
  }
  const num = Number(value);
  return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(num);
}

export function formatCompensation({
  compensationMin,
  compensationMax,
  compensationPeriod,
  compensationIsUnpaid,
  compensationUndisclosed,
}) {
  if (compensationIsUnpaid) {
    return '₹0 (Unpaid)';
  }
  if (compensationUndisclosed || (compensationMin == null && compensationMax == null)) {
    return 'Undisclosed';
  }
  const periodLabel = compensationPeriod === 'annual' ? '/yr' : '/mo';
  if (compensationMin != null && compensationMax != null) {
    if (Number(compensationMin) === Number(compensationMax)) {
      return `${formatINR(compensationMin)}${periodLabel}`;
    }
    return `${formatINR(compensationMin)} – ${formatINR(compensationMax)}${periodLabel}`;
  }
  if (compensationMin != null) {
    return `${formatINR(compensationMin)}+${periodLabel}`;
  }
  return `Up to ${formatINR(compensationMax)}${periodLabel}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const raw = String(dateStr);
  // Handle YYYY-MM-DD directly as local calendar date to avoid UTC shifting.
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    const dt = new Date(Number(y), Number(m) - 1, Number(d));
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes) {
  if (bytes == null || Number.isNaN(Number(bytes))) return '0 B';
  const b = Number(bytes);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export function getLocalToday() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getStageBadgeVariant(stage) {
  switch (stage) {
    case 'Saved / Interested':
      return 'neutral';
    case 'Preparing to apply':
      return 'neutral';
    case 'Applied':
      return 'info';
    case 'Follow-up pending':
      return 'warning';
    case 'Interview':
      return 'info';
    case 'Offer received':
      return 'success';
    case 'Rejected':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function getExternalUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
