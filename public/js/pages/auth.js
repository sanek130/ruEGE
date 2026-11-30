import { h, api, setUser, navigate, toast, store, btnLoading } from '../core.js';

function nextUrl(query) { const n = query.next || '/'; return n.startsWith('/') && !n.startsWith('//') ? n : '/'; }

export function login({ query }) {
  if (store.user) { setTimeout(() => navigate(nextUrl(query), { replace: true })); return h('div'); }
  const email = h('input.input', { type: 'email', autocomplete: 'email', required: true, placeholder: 'you@mail.ru' });
  const pass = h('input.input', { type: 'password', autocomplete: 'current-password', required: true });
  const form = h('form.stack', {
    onsubmit: async (e) => {
      e.preventDefault();
      try {
        await btnLoading(e.submitter, async () => {
          const r = await api('/auth/login', { method: 'POST', body: { email: email.value, password: pass.value } });
          setUser(r.user); toast('С возвращением', 'ok'); navigate(nextUrl(query));
        });
      } catch {
        form.classList.remove('has-error'); void form.offsetWidth; form.classList.add('has-error');
      }
    },
  },
  h('label.field', h('span.label', 'Email'), email),
  h('label.field', h('span.label', 'Пароль'), pass),
  h('button.btn.btn-primary.btn-lg', { type: 'submit' }, 'Войти'));
  form.addEventListener('input', () => form.classList.remove('has-error'));
  return h('div.card.auth-card',
    h('h1.page-title', 'Вход'),
    h('p.muted', 'Нет аккаунта? ', h('a', { href: '/register' + (query.next ? '?next=' + encodeURIComponent(query.next) : '') }, 'Зарегистрируйтесь')),
    form);
}

export function register({ query }) {
  let role = query.role === 'teacher' ? 'teacher' : 'student';
  const name = h('input.input', { autocomplete: 'name', placeholder: 'Например: Иван Петров' });
  const email = h('input.input', { type: 'email', autocomplete: 'email', required: true, placeholder: 'you@mail.ru' });
  const pass = h('input.input', { type: 'password', autocomplete: 'new-password', required: true, minlength: 6 });
  const seg = h('div.seg', [['student', 'Я ученик'], ['teacher', 'Я учитель']].map(([k, l]) => h('button', { type: 'button', class: role === k ? 'on' : '', onclick: (e) => { role = k; seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); } }, l)));
  const form = h('form.stack', {
    onsubmit: async (e) => {
      e.preventDefault();
      try {
        await btnLoading(e.submitter, async () => {
          const r = await api('/auth/register', { method: 'POST', body: { name: name.value, email: email.value, password: pass.value, role } });
          setUser(r.user); toast('Аккаунт создан', 'ok'); navigate(nextUrl(query) === '/' ? (r.user.role === 'teacher' ? '/teacher' : '/train') : nextUrl(query));
        });
      } catch {
        form.classList.remove('has-error'); void form.offsetWidth; form.classList.add('has-error');
      }
    },
  },
  seg,
  h('label.field', h('span.label', 'ФИО ', h('span.muted', '(необязательно)')), name, h('span.hint-text', 'Учитель увидит это имя в таблице класса. Можно указать позже.')),
  h('label.field', h('span.label', 'Email'), email),
  h('label.field', h('span.label', 'Пароль'), pass, h('span.hint-text', 'Не короче 6 символов')),
  h('button.btn.btn-primary.btn-lg', { type: 'submit' }, 'Создать аккаунт'));
  form.addEventListener('input', () => form.classList.remove('has-error'));
  return h('div.card.auth-card',
    h('h1.page-title', 'Регистрация'),
    h('p.muted', 'Уже есть аккаунт? ', h('a', { href: '/login' + (query.next ? '?next=' + encodeURIComponent(query.next) : '') }, 'Войдите')),
    form);
}
