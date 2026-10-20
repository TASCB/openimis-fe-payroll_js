const resolveBenefitPlan = (payroll) => {
  if (!payroll) return null;
  if (payroll.benefitPlan) return payroll.benefitPlan;

  const raw = payroll?.paymentPlan?.benefitPlan;
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return null;

  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === 'string') {
      try {
        return JSON.parse(parsed);
      } catch (e) {
        return null;
      }
    }
    return parsed;
  } catch (e) {
    return null;
  }
};

// Program identifier for document file names — the payment module serves many
// programs, so slips should be named by their program (benefit/payment plan)
// rather than a hardcoded scheme prefix.
export const resolveProgramName = (payroll) => {
  const benefitPlan = resolveBenefitPlan(payroll);
  return (
    benefitPlan?.code
    || benefitPlan?.name
    || (typeof payroll?.paymentPlan?.benefitPlan === 'string' ? payroll.paymentPlan.benefitPlan : null)
    || payroll?.paymentPlan?.code
    || payroll?.paymentPlan?.name
    || 'Program'
  );
};

// Human-readable program label for document headings (prefers the program's
// name; falls back to its code). Returns null when unknown so the renderer
// can fall back to its default heading.
const resolveProgramLabel = (payroll) => {
  const benefitPlan = resolveBenefitPlan(payroll);
  return (
    benefitPlan?.name
    || benefitPlan?.code
    || payroll?.paymentPlan?.name
    || payroll?.paymentPlan?.code
    || (typeof payroll?.paymentPlan?.benefitPlan === 'string' ? payroll.paymentPlan.benefitPlan : null)
    || null
  );
};

const resolveLocationName = (location) => location?.name || '-';

const resolveLocationHierarchy = (paymentPoint) => {
  const village = paymentPoint?.location;
  const ward = village?.parent;
  const council = ward?.parent;
  return {
    village: resolveLocationName(village),
    ward: resolveLocationName(ward),
    council: resolveLocationName(council),
  };
};

const formatDateRange = (startDate, endDate) => {
  const parts = [startDate, endDate].filter(Boolean);
  return parts.length ? parts.join(' → ') : '-';
};

const slipDate = (value) => {
  const [year, month, day] = String(value || '').slice(0, 10).split('-');
  return day ? `${day}/${month}/${year}` : '';
};

const formatSlipPeriod = (startDate, endDate) => [slipDate(startDate), slipDate(endDate)]
  .filter(Boolean).join(' - ') || '-';

const parseJsonExt = (jsonExt) => {
  if (!jsonExt) return {};
  if (typeof jsonExt === 'object') return jsonExt;
  if (typeof jsonExt !== 'string') return {};
  try {
    return JSON.parse(jsonExt);
  } catch (e) {
    return {};
  }
};

const buildBreakdownRows = (benefit) => {
  const data = parseJsonExt(benefit?.jsonExt);
  const breakdown = data?.pct_breakdown || data?.extra_info || {};
  const rows = [];

  const pushIfFinite = (label, value, group = 'left') => {
    const amount = parseFloat(value);
    if (Number.isFinite(amount)) rows.push({ label, amount, group });
  };

  pushIfFinite('Ruzuku isiyo na Masharti', breakdown.base_amount, 'left');
  pushIfFinite('Malipo ya Watoto < 18', breakdown.young_child_amount, 'left');
  pushIfFinite('Malipo ya Ulemavu', breakdown.disability_amount, 'left');
  pushIfFinite('Malipo ya Watoto Shule ya Msingi', breakdown.primary_amount, 'left');
  pushIfFinite('Malipo ya Sekondari', breakdown.secondary_amount, 'left');
  pushIfFinite('Adhabu ya kutotimiza masharti ya Elimu', breakdown.education_penalty, 'right');
  pushIfFinite('Adhabu ya kutotimiza masharti ya Afya', breakdown.health_penalty, 'right');
  pushIfFinite('Malipo yaliyozidishwa Kipindi cha nyuma', breakdown.overpayment, 'right');

  return rows;
};

const sumGroup = (rows, group) => rows
  .filter((row) => row.group === group)
  .reduce((acc, row) => acc + (parseFloat(row.amount) || 0), 0);

const safeName = (text) => String(text || 'payroll')
  .replace(/[^a-z0-9_-]+/gi, '_')
  .replace(/^_+|_+$/g, '');

export function buildPaylistHeader(payroll) {
  const location = resolveLocationHierarchy(payroll?.paymentPoint);
  const cycle = payroll?.paymentCycle || {};
  return {
    fileName: `TASAF_Paylist_${safeName(payroll?.name)}.pdf`,
    title: 'ORODHA YA MALIPO YA WALENGWA YA KIJIJI',
    programName: resolveProgramLabel(payroll),
    security: { enabled: true },
    metadata: [
      { label: 'Tarehe:', value: new Date().toLocaleDateString() },
      { label: 'Wilaya:', value: location.council },
      { label: 'Kata:', value: location.ward },
      { label: 'Kijiji:', value: location.village },
      { label: 'Kipindi:', value: formatDateRange(cycle.startDate, cycle.endDate) },
    ],
  };
}

export function buildPaymentSlipPayload(payroll, row) {
  const cycle = payroll?.paymentCycle || {};
  const breakdownRows = buildBreakdownRows({ jsonExt: { pct_breakdown: row.breakdown || {} } });
  const totalLeft = sumGroup(breakdownRows, 'left');
  const totalRight = sumGroup(breakdownRows, 'right');
  const totalPayable = parseFloat(row.amount) || (totalLeft - totalRight);
  const area = [
    { label: 'Halmashauri', value: row.council || '-' },
    { label: 'Kata', value: row.ward || '-' },
    { label: 'Kijiji / Mtaa', value: row.village || '-' },
    { label: 'Kipindi cha malipo', value: formatSlipPeriod(cycle.startDate, cycle.endDate) },
    { label: 'Mwakilishi', value: row.representative || '-' },
    { label: 'Njia ya malipo', value: row.fsp || payroll?.paymentMethod || '-' },
  ];
  if (row.account) area.push({ label: 'Akaunti / Simu', value: row.account });

  return {
    programName: resolveProgramLabel(payroll),
    security: { enabled: true },
    payCode: row.payCode || row.code || '-',
    payee: { name: row.payee || '-', idNumber: row.hhid || row.code || '-' },
    area,
    breakdown: breakdownRows.length
      ? breakdownRows
      : [{ label: 'Malipo', amount: totalPayable, group: 'left' }],
    totals: {
      leftAmount: totalLeft || totalPayable,
      rightAmount: totalRight,
      totalAmount: totalPayable,
    },
  };
}

export function buildPaymentSlipsPayloads(payroll, rows = []) {
  return rows.map((row) => buildPaymentSlipPayload(payroll, row));
}
