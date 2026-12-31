import React, { useEffect } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import { SelectInput, useModulesManager, useTranslations } from '@openimis/fe-core';
import { fetchPaymentMethods } from '../actions';
import { MODULE_NAME } from '../constants';
import { paymentMethodLabel } from '../utils/string-utils';

const HIDDEN_METHODS = ['StrategyOnlinePayment'];

function PaymentMethodPicker({
  value,
  label,
  onChange,
  readOnly = false,
  withNull = false,
  nullLabel = null,
  withLabel = true,
  required = false,
  paymentMethods,
  fetchPaymentMethods,
}) {
  const modulesManager = useModulesManager();
  const { formatMessage } = useTranslations(MODULE_NAME, modulesManager);

  const fetch = () => {
    fetchPaymentMethods({});
  };

  useEffect(() => {
    fetch();
  }, []);

  const options = Array.isArray(paymentMethods) && paymentMethods !== undefined ? [
    ...paymentMethods
      .filter(({ name }) => !HIDDEN_METHODS.includes(name) || name === value)
      .map(({ name }) => ({ value: name, label: paymentMethodLabel(formatMessage, name) })),
  ] : [];

  if (withNull) {
    options.unshift({
      value: null,
      label: nullLabel || '',
    });
  }

  return (
    <SelectInput
      module="payroll"
      label={withLabel && label}
      options={options}
      value={value}
      onChange={onChange}
      readOnly={readOnly}
      required={required}
    />
  );
}

const mapStateToProps = (state) => ({
  rights: !!state.core && !!state.core.user && !!state.core.user.i_user ? state.core.user.i_user.rights : [],
  confirmed: state.core.confirmed,
  fetchingPaymentMethods: state.payroll.fetchingPaymentMethods,
  errorPaymentMethods: state.payroll.errorPaymentMethods,
  fetchedPaymentMethods: state.payroll.fetchedPaymentMethods,
  paymentMethods: state.payroll.paymentMethods,
});

const mapDispatchToProps = (dispatch) => bindActionCreators({
  fetchPaymentMethods,
}, dispatch);

export default connect(mapStateToProps, mapDispatchToProps)(PaymentMethodPicker);
