import { parseFragment, serialize } from 'parse5';

const children = (node, tag) => node?.childNodes?.filter(child => child.tagName === tag) ?? [];
const text = node => node.value ?? (node.childNodes ?? []).map(text).join('');

// Keep one table for both layouts. The mobile labels follow the actual column
// headings, even on generated pages and with JavaScript disabled.
export function labelMobileTables(html) {
  return html.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, source => {
    if (/\b(?:rowspan|colspan)\s*=/i.test(source)) return source;
    const fragment = parseFragment(source);
    const [table] = children(fragment, 'table');
    const headings = children(children(table, 'thead')[0], 'tr');
    const rows = children(children(table, 'tbody')[0], 'tr').map(row => children(row, 'td'));
    if (headings.length !== 1 || !rows.length) return source;
    const labels = children(headings[0], 'th').map(cell => text(cell).trim());
    if (labels.length < 2 || labels.includes('') || rows.some(row => row.length !== labels.length)) return source;
    table.attrs.push({ name: 'data-mobile-rows', value: '' });
    for (const cells of rows) {
      for (let i = 1; i < cells.length; i++) cells[i].attrs.push({ name: 'data-label', value: labels[i] });
    }
    return serialize(fragment);
  });
}
