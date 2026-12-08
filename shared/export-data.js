export function toCsv(rows) {
  return '\uFEFF' + rows.map((row) => row.map((field) => {
    let value = String(field ?? '');
    if (typeof field === 'string' && /^[\s]*[=+@-]|^[\t\r]/.test(value)) value = "'" + value;
    return '"' + value.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n') + '\r\n';
}
