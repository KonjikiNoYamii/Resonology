const DAY_MS = 24 * 60 * 60 * 1000;

export function parseDay(value: any): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(value: any): Date {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function formatDay(value: any) {
  const date = parseDay(value);
  if (!date) return 'Tanggal belum diisi';
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatNumber(value: any) {
  const number = Number(value) || 0;
  return number.toLocaleString('id-ID');
}

export function bannerStatus(banner: any, now: Date = new Date()) {
  const start = parseDay(banner?.start_date);
  const end = parseDay(banner?.end_date);
  const today = startOfDay(now);

  if (start && today < start) {
    const days = Math.ceil((start.getTime() - today.getTime()) / DAY_MS);
    return {
      status: 'upcoming',
      days,
      label: days <= 1 ? 'Mulai besok' : `Mulai dalam ${days} hari`,
    };
  }
  if (end && today > end) {
    const days = Math.floor((today.getTime() - end.getTime()) / DAY_MS);
    return {
      status: 'ended',
      days,
      label: days <= 1 ? 'Berakhir kemarin' : `Berakhir ${days} hari lalu`,
    };
  }
  if (start || end) {
    if (end) {
      const days = Math.max(0, Math.ceil((end.getTime() - today.getTime()) / DAY_MS));
      return {
        status: 'active',
        days,
        label: days === 0 ? 'Berakhir hari ini' : `Berakhir dalam ${days} hari`,
      };
    }
    return { status: 'active', days: null, label: 'Sedang berjalan' };
  }
  return { status: 'unknown', days: null, label: 'Tanggal belum diisi' };
}

export function gachaStats(profile: any = {}) {
  const currency = Math.max(0, Number(profile.currency) || 0);
  const pity = Math.max(0, Number(profile.pity) || 0);
  const hardPity = Math.max(1, Number(profile.hard_pity) || 80);
  const pullCost = Math.max(1, Number(profile.pull_cost) || 160);
  const dailyIncome = Math.max(0, Number(profile.daily_income) || 0);
  const guaranteed = !!Number(profile.guaranteed);

  const pullsAvailable = Math.floor(currency / pullCost);
  const pullsToHardPity = Math.max(0, hardPity - pity);
  const currencyToHardPity = Math.max(0, pullsToHardPity * pullCost - currency);
  const daysToAfford = dailyIncome > 0 ? Math.ceil(currencyToHardPity / dailyIncome) : null;
  const reachHardPity = pullsAvailable + pity >= hardPity;

  return {
    currency,
    pity,
    hardPity,
    pullCost,
    dailyIncome,
    guaranteed,
    pullsAvailable,
    pullsToHardPity,
    currencyToHardPity,
    daysToAfford,
    reachHardPity,
    pityPct: Math.min(100, Math.round((pity / hardPity) * 100)),
    progressLabel: guaranteed ? 'Guaranteed aktif' : `${Math.max(0, hardPity - pity)} pull lagi ke hard pity`,
  };
}

export function relativeScore(score: any, max: any) {
  const top = Number(max) || 0;
  if (top <= 0) return 0;
  return Math.max(4, Math.min(100, Math.round((Number(score) / top) * 100)));
}

export function wishlistPriorityLabel(priority: any) {
  const value = Number(priority) || 3;
  return `${'★'.repeat(value)}${'☆'.repeat(Math.max(0, 5 - value))}`;
}
