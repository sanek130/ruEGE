import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: true });

export function markdownToHtml(text = '') {
  const html = marked.parse(String(text), { async: false });
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] });
}
