const CODE128_PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const START_B = 104;
const STOP = 106;

export function code128Widths(text) {
  const values = [...String(text)]
    .map((ch) => ch.charCodeAt(0) - 32)
    .filter((value) => value >= 0 && value < 95);
  const checksum = values.reduce((sum, value, index) => sum + value * (index + 1), START_B) % 103;
  return [START_B, ...values, checksum, STOP]
    .map((code) => CODE128_PATTERNS[code])
    .join('')
    .split('')
    .map(Number);
}

const ONES = ['', 'moja', 'mbili', 'tatu', 'nne', 'tano', 'sita', 'saba', 'nane', 'tisa'];
const TENS = ['', 'kumi', 'ishirini', 'thelathini', 'arobaini', 'hamsini', 'sitini', 'sabini', 'themanini', 'tisini'];

const belowHundred = (n) => {
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  if (!tens) return ONES[ones];
  return ones ? `${TENS[tens]} na ${ONES[ones]}` : TENS[tens];
};

const belowThousand = (n) => {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [hundreds ? `mia ${ONES[hundreds]}` : '', rest ? belowHundred(rest) : '']
    .filter(Boolean).join(' na ');
};

export function amountInSwahili(value) {
  let n = Math.round(Number(value) || 0);
  if (n <= 0) return 'Shilingi sifuri';
  const parts = [];
  const millions = Math.floor(n / 1000000);
  n %= 1000000;
  const lakhs = Math.floor(n / 100000);
  n %= 100000;
  const thousands = Math.floor(n / 1000);
  n %= 1000;
  if (millions) parts.push(`milioni ${belowThousand(millions)}`);
  if (lakhs) parts.push(`laki ${ONES[lakhs]}`);
  if (thousands) parts.push(`elfu ${belowHundred(thousands)}`);
  if (n) parts.push(belowThousand(n));
  const last = parts.pop();
  return `Shilingi ${parts.length ? `${parts.join(', ')} na ${last}` : last}`;
}
