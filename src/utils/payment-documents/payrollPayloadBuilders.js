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
