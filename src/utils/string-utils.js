import {
  BENEFIT_CONSUMPTION_STATUS_LIST, PAYROLL_PAYMENT_FILE_STATUS, PAYROLL_STATUS_LIST,
} from '../constants';

export const pageTitle = (item) => ({
  name: item?.name,
});

export const mutationLabel = (item) => ({
  id: item?.id,
});

const inWords = (prefix, codes) => (formatMessage, code) => (
  codes.includes(code) ? formatMessage(`${prefix}.${code}`) : code ?? ''
);

export const payrollStatusLabel = inWords('payroll.payrollStatusPicker', PAYROLL_STATUS_LIST);
export const benefitStatusLabel = inWords('benefitConsumptionStatusPicker', [
  ...BENEFIT_CONSUMPTION_STATUS_LIST, 'PENDING_DELETION',
]);
export const paymentFileStatusLabel = inWords('payrollPaymentFile.status', Object.values(PAYROLL_PAYMENT_FILE_STATUS));
export const paymentMethodLabel = inWords('payroll.paymentMethod', [
  'StrategyMusePayment', 'StrategyOfflinePayment', 'StrategyOnlinePayment', 'StrategyGepgPayment',
]);
