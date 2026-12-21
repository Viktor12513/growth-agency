export function toIsoDate(value) {
  const months = {
    jan: '01', feb: '02', mar: '03', apr: '04', maj: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', okt: '10', nov: '11', dec: '12',
  };
  const [day, month, year] = value.trim().split(/\s+/);
  return `${year}-${months[month]}-${day.padStart(2, '0')}`;
}
