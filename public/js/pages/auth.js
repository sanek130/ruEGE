import { h, icon, api, setUser, navigate, toast, store, btnLoading } from '../core.js';

function nextUrl(query) { const n = query.next || '/'; return n.startsWith('/') && !n.startsWith('//') ? n : '/'; }

function passwordField(input) {
  const toggle = h('button.btn.btn-ghost.btn-sm', { type: 'button', 'aria-label': 'Показать пароль', 'aria-pressed': 'false',
    onclick: () => {
      const shown = input.type === 'password';
      input.type = shown ? 'text' : 'password';
      toggle.setAttribute('aria-label', shown ? 'Скрыть пароль' : 'Показать пароль');
      toggle.setAttribute('aria-pressed', String(shown));
    },
  }, icon('eye', 17));
  return h('div.workspace-password', input, toggle);
}

export function login({ query }) {
  if (store.user) { setTimeout(() => navigate(nextUrl(query), { replace: true })); return h('div'); }
  const email = h('input.input', { type: 'email', autocomplete: 'email', required: true, placeholder: 'you@mail.ru' });
  const pass = h('input.input', { type: 'password', autocomplete: 'current-password', required: true });
  const feedback = h('p.workspace-form-error', { role: 'alert', hidden: true });
  const form = h('form.stack', {
    onsubmit: async (e) => {
      e.preventDefault();
      try {
        await btnLoading(e.submitter, async () => {
          const r = await api('/auth/login', { method: 'POST', silent: true, body: { email: email.value, password: pass.value } });
          setUser(r.user); toast('С возвращением', 'ok'); navigate(nextUrl(query));
        });
      } catch (error) {
        feedback.textContent = error.message; feedback.hidden = false;
      }
    },
  },
  h('label.field', h('span.label', 'Электронная почта'), email),
  h('label.field', h('span.label', 'Пароль'), passwordField(pass)),
  feedback, h('button.btn.btn-primary.btn-lg', { type: 'submit' }, 'Войти'));
  form.addEventListener('input', () => feedback.hidden = true);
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
  const seg = h('div.seg', [['student', 'Я ученик'], ['teacher', 'Я учитель']].map(([k, l]) => h('button', { type: 'button', class: role === k ? 'on' : '', 'aria-pressed': String(role === k), onclick: (e) => { role = k; seg.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); } }, l)));
  const feedback = h('p.workspace-form-error', { role: 'alert', hidden: true });
  const form = h('form.stack', {
    onsubmit: async (e) => {
      e.preventDefault();
      try {
        await btnLoading(e.submitter, async () => {
          const r = await api('/auth/register', { method: 'POST', silent: true, body: { name: name.value, email: email.value, password: pass.value, role, inviteCode: query.invite } });
          setUser(r.user); toast('Аккаунт создан', 'ok'); navigate(nextUrl(query) === '/' ? (r.user.role === 'teacher' ? '/teacher' : '/train') : nextUrl(query));
        });
      } catch (error) {
        feedback.textContent = error.message; feedback.hidden = false;
      }
    },
  },
  seg,
  h('label.field', h('span.label', 'ФИО ', h('span.muted', '(необязательно)')), name, h('span.hint-text', 'Учитель увидит это имя в таблице класса. Можно указать позже.')),
  h('label.field', h('span.label', 'Электронная почта'), email),
  h('label.field', h('span.label', 'Пароль'), passwordField(pass), h('span.hint-text', 'Не короче 6 символов')),
  feedback, h('button.btn.btn-primary.btn-lg', { type: 'submit' }, 'Создать аккаунт'));
  form.addEventListener('input', () => feedback.hidden = true);
  return h('div.card.auth-card',
    h('h1.page-title', 'Регистрация'),
    query.invite ? h('p.muted', 'Вы регистрируетесь по приглашению.') : null,
    h('p.muted', 'Уже есть аккаунт? ', h('a', { href: '/login' + (query.next ? '?next=' + encodeURIComponent(query.next) : '') }, 'Войдите')),
    form);
}
