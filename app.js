const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
};

const state = {
  step: 0,
  plan: store.get('bn_plan', null),
  premium: store.get('bn_premium', false),
  leads: store.get('bn_leads', []),
  tasks: store.get('bn_tasks', null) || [
    { title: 'Описать бизнес-идею', desc: 'клиент, проблема, решение', done: false },
    { title: 'Выбрать форму бизнеса', desc: 'самозанятость / ИП / ООО', done: false },
    { title: 'Посчитать финансы', desc: 'выручка, расходы, налоги', done: false },
    { title: 'Подготовить документы', desc: 'чек-лист и шаблоны', done: false },
    { title: 'Запустить первые продажи', desc: 'каналы, оффер, заявки', done: false }
  ]
};

function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function formatRub(n) {
  return new Intl.NumberFormat('ru-RU').format(Math.round(Number(n) || 0)) + ' ₽';
}

function download(filename, text, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(value) {
  return '"' + String(value ?? '').replaceAll('"', '""') + '"';
}

function updateScrollLine() {
  const max = document.documentElement.scrollHeight - innerHeight;
  const progress = max > 0 ? (scrollY / max) * 100 : 0;
  $('#scrollLine').style.width = progress + '%';
}

addEventListener('scroll', updateScrollLine, { passive: true });
updateScrollLine();

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: 0.12 });
$$('.reveal').forEach(el => observer.observe(el));

$$('[data-jump]').forEach(btn => btn.addEventListener('click', () => {
  const target = $(btn.dataset.jump);
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}));

$('#menuBtn')?.addEventListener('click', () => $('#mobilePanel').classList.toggle('open'));
$$('#mobilePanel a, #mobilePanel button').forEach(el => el.addEventListener('click', () => $('#mobilePanel').classList.remove('open')));

function openModal(id) {
  const modal = $('#' + id);
  if (!modal) return;
  modal.classList.add('show');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('lock');
}
function closeModals() {
  $$('.modal').forEach(m => {
    m.classList.remove('show');
    m.setAttribute('aria-hidden', 'true');
  });
  document.body.classList.remove('lock');
}
$$('[data-modal]').forEach(btn => btn.addEventListener('click', () => openModal(btn.dataset.modal)));
$$('[data-close], .modal').forEach(el => el.addEventListener('click', e => {
  if (e.target === el || e.target.hasAttribute('data-close')) closeModals();
}));
addEventListener('keydown', e => { if (e.key === 'Escape') closeModals(); });

const stage = $('#heroStage');
if (stage) {
  stage.addEventListener('mousemove', e => {
    const rect = stage.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - .5;
    const y = (e.clientY - rect.top) / rect.height - .5;
    $('.phone-shell', stage).style.transform = `rotateY(${x * -10}deg) rotateX(${y * 10}deg) translateY(-2px)`;
  });
  stage.addEventListener('mouseleave', () => $('.phone-shell', stage).style.transform = 'rotateY(-8deg) rotateX(5deg)');
}

function setStep(step) {
  state.step = Math.max(0, Math.min(3, step));
  $$('.step-tab').forEach(t => t.classList.toggle('active', Number(t.dataset.step) === state.step));
  $$('.step').forEach(panel => panel.classList.toggle('active', Number(panel.dataset.stepPanel) === state.step));
}
$$('.step-tab').forEach(tab => tab.addEventListener('click', () => setStep(Number(tab.dataset.step))));
$$('.next-step').forEach(btn => btn.addEventListener('click', () => setStep(state.step + 1)));
$$('.prev-step').forEach(btn => btn.addEventListener('click', () => setStep(state.step - 1)));

function recommendForm(data) {
  if (data.partners === 'yes') return { name: 'ООО', why: 'подходит, если есть партнёры, доли, B2B‑контракты и будущая команда' };
  if (data.employees === 'yes' || data.employees === 'soon' || data.payments === 'b2b') return { name: 'ИП на УСН', why: 'гибко для продаж, сотрудников, счёта и регулярного роста' };
  if ((data.clients || 0) <= 30 && (data.price || 0) * (data.clients || 0) < 250000) return { name: 'Самозанятый', why: 'быстрый старт без сложной отчётности, если работаете один и доход небольшой' };
  return { name: 'ИП на УСН 6%', why: 'лучше для масштабирования, онлайн‑оплаты и стабильной выручки' };
}

function buildPlanText(plan) {
  return `БИЗНЕС-НАВИГАТОР. ПЕРСОНАЛЬНЫЙ ПЛАН ЗАПУСКА\n\nИдея: ${plan.idea}\nГород/регион: ${plan.city}\nКлиент: ${plan.target || 'уточнить'}\nРекомендуемая форма: ${plan.form.name}\nПочему: ${plan.form.why}\nГотовность: ${plan.readiness}%\n\nФинансовая оценка:\n- Выручка/мес: ${formatRub(plan.revenue)}\n- Расходы/мес: ${formatRub(plan.fixedCosts)}\n- Оценка прибыли до налогов: ${formatRub(plan.profit)}\n- Стартовый бюджет: ${formatRub(plan.budget)}\n\nПервые шаги:\n${plan.steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nДокументы и подготовка:\n${plan.docs.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nРиски:\n${plan.risks.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n`;
}

function renderPlan(plan) {
  const box = $('#planResult');
  box.classList.remove('empty');
  box.innerHTML = `
    <h3>Персональный план: ${escapeHtml(plan.idea)}</h3>
    <div class="result-grid">
      <div class="result-mini"><b>${plan.form.name}</b><span>рекомендуемая форма</span></div>
      <div class="result-mini"><b>${plan.readiness}%</b><span>готовность к запуску</span></div>
      <div class="result-mini"><b>${formatRub(plan.profit)}</b><span>прибыль до налогов/мес</span></div>
    </div>
    <p><strong>Почему:</strong> ${escapeHtml(plan.form.why)}.</p>
    <p><strong>Клиент:</strong> ${escapeHtml(plan.target || 'нужно уточнить сегмент')} • <strong>Регион:</strong> ${escapeHtml(plan.city)}</p>
    <h4>Первые шаги на 14 дней</h4>
    <ol class="plan-list">${plan.steps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
    <h4>Документы и подготовка</h4>
    <ol class="plan-list">${plan.docs.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
    <h4>Риски</h4>
    <ol class="plan-list">${plan.risks.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
  `;
}

function generatePlan(e) {
  e.preventDefault();
  const data = {
    idea: $('#idea').value.trim() || 'Новый бизнес',
    city: $('#city').value.trim() || 'онлайн',
    target: $('#target').value.trim(),
    experience: Number($('#experience').value),
    employees: $('#employees').value,
    partners: $('#partners').value,
    payments: $('#payments').value,
    place: $('#place').value,
    budget: Number($('#budget').value) || 0,
    price: Number($('#price').value) || 0,
    clients: Number($('#clients').value) || 0,
    fixedCosts: Number($('#fixedCosts').value) || 0
  };
  const revenue = data.price * data.clients;
  const profit = revenue - data.fixedCosts;
  const form = recommendForm(data);
  let readiness = 38 + Math.min(18, data.experience * 8) + (data.idea.length > 8 ? 10 : 0) + (data.target.length > 4 ? 10 : 0) + (data.budget > 0 ? 8 : 0) + (profit > 0 ? 12 : -8) + (data.place === 'yes' ? -4 : 4);
  readiness = Math.max(18, Math.min(94, readiness));
  const steps = [
    `Сформулировать оффер: что именно продаёт «${data.idea}» и какую боль клиента решает.`,
    `Проверить спрос: 10 коротких интервью или тестовая страница с заявкой в ${data.city}.`,
    `Выбрать форму: ${form.name}, потому что ${form.why}.`,
    'Собрать минимальный набор документов и шаблонов для первых клиентов.',
    'Запустить первый канал продаж: личные контакты, таргет, Avito/2GIS/соцсети или партнёрства.',
    'Каждую неделю смотреть метрики: заявки, конверсия, CAC, выручка, прибыль.'
  ];
  const docs = [
    'Описание продукта и УТП на 1 страницу',
    'Список ОКВЭД / вид деятельности',
    'Чек‑лист регистрации и налогового режима',
    'Шаблон договора или публичной оферты',
    'Таблица доходов, расходов и клиентских заявок'
  ];
  if (data.payments !== 'cash') docs.push('Подключение онлайн‑оплаты или расчётного счёта');
  if (data.employees !== 'no') docs.push('Черновик ролей, обязанностей и фонда оплаты');
  const risks = [];
  if (profit <= 0) risks.push('При текущих цифрах прибыль отрицательная: нужно поднять цену, увеличить клиентов или сократить расходы.');
  if (data.target.length < 5) risks.push('Клиентский сегмент описан слишком широко — уточните аудиторию.');
  if (data.place === 'yes') risks.push('Офлайн‑точка увеличивает постоянные расходы: проверьте поток клиентов до аренды.');
  if (!risks.length) risks.push('Главный риск — не проверить спрос до вложений в разработку, аренду или рекламу.');
  risks.push('Юридические и налоговые решения стоит подтвердить у специалиста перед реальной регистрацией.');
  const plan = { ...data, form, revenue, profit, readiness, steps, docs, risks, date: new Date().toLocaleString('ru-RU') };
  state.plan = plan;
  store.set('bn_plan', plan);
  state.tasks[0].done = true;
  state.tasks[1].done = true;
  state.tasks[2].done = true;
  store.set('bn_tasks', state.tasks);
  renderPlan(plan);
  setStep(3);
  updateDashboard();
  toast('План запуска готов');
}
$('#wizardForm').addEventListener('submit', generatePlan);

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"]/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[s]));
}

function updateDashboard() {
  const completed = state.tasks.filter(t => t.done).length;
  const base = state.plan ? state.plan.readiness : Math.round((completed / state.tasks.length) * 100);
  const premiumBonus = state.premium ? 6 : 0;
  const score = Math.min(100, Math.max(8, base + premiumBonus));
  $('#dashScore').style.setProperty('--p', score);
  $('#dashScore span').textContent = score + '%';
  $('#heroReadiness').textContent = score + '%';
  $('#dashAdvice').textContent = state.plan
    ? `Сохранён план для идеи «${state.plan.idea}». Следующий шаг: проверить спрос и подготовить документы.`
    : 'Пройдите мастер запуска, чтобы получить персональный план и поднять готовность.';
  $('#roadmap').innerHTML = state.tasks.map((t, i) => `
    <div class="road-item ${t.done ? 'done' : ''}">
      <button class="road-check" data-task="${i}" aria-label="Переключить задачу">${t.done ? '✓' : ''}</button>
      <div><b>${escapeHtml(t.title)}</b><small>${escapeHtml(t.desc)}</small></div>
      <span>${String(i + 1).padStart(2, '0')}</span>
    </div>
  `).join('');
  $$('.road-check').forEach(btn => btn.addEventListener('click', () => {
    const i = Number(btn.dataset.task);
    state.tasks[i].done = !state.tasks[i].done;
    store.set('bn_tasks', state.tasks);
    updateDashboard();
  }));
  const notes = [
    state.premium ? ['Premium активирован: экспорт и шаблоны открыты', 'ok'] : ['Premium не активирован: можно оформить подписку', 'warn'],
    state.plan ? [`План сохранён: ${state.plan.idea}`, 'ok'] : ['Пока нет персонального плана', 'warn'],
    [`Beta‑заявок в браузере: ${state.leads.length}`, 'ok']
  ];
  $('#notifications').innerHTML = notes.map(([text, type]) => `<div class="notification ${type === 'warn' ? 'warn' : ''}">${escapeHtml(text)}</div>`).join('');
}
updateDashboard();
if (state.plan) renderPlan(state.plan);

$('#resetDemo').addEventListener('click', () => {
  localStorage.removeItem('bn_plan');
  localStorage.removeItem('bn_tasks');
  localStorage.removeItem('bn_premium');
  state.plan = null;
  state.premium = false;
  state.tasks.forEach(t => t.done = false);
  $('#planResult').className = 'result-box empty';
  $('#planResult').textContent = 'Заполните мастер — здесь появится персональный план запуска.';
  updateDashboard();
  toast('Данные очищены');
});

$('#downloadPlan').addEventListener('click', () => {
  if (!state.plan) return toast('Сначала сгенерируйте план');
  download('business-navigator-plan.txt', buildPlanText(state.plan));
});
$('#printPlan').addEventListener('click', () => {
  if (!state.plan) return toast('Сначала сгенерируйте план');
  window.print();
});

$('#calcForm').addEventListener('click', () => {
  const data = {
    employees: $('#formEmployees').value === '1' ? 'yes' : 'no',
    partners: $('#formPartners').value === '1' ? 'yes' : 'no',
    payments: $('#formB2B').value === '1' ? 'b2b' : 'online',
    clients: 15,
    price: 3000
  };
  const rec = recommendForm(data);
  $('#formAnswer').innerHTML = `<strong>${rec.name}</strong><br>${rec.why}.`;
});

$('#calcTax').addEventListener('click', () => {
  const type = $('#taxType').value;
  const revenue = Number($('#taxRevenue').value) || 0;
  const costs = Number($('#taxCosts').value) || 0;
  let tax = 0, label = '';
  if (type === 'self') { tax = revenue * 0.06; label = 'самозанятый: ориентир 4–6% от дохода'; }
  if (type === 'ip6') { tax = revenue * 0.06; label = 'ИП УСН 6% от дохода'; }
  if (type === 'ip15') { tax = Math.max(0, (revenue - costs) * 0.15); label = 'ИП УСН 15% с прибыли'; }
  $('#taxAnswer').innerHTML = `<strong>${formatRub(tax)} / мес</strong><br>${label}. Прибыль после расходов и налога: <strong>${formatRub(revenue - costs - tax)}</strong>.`;
});

$('#calcUnit').addEventListener('click', () => {
  const price = Number($('#unitPrice').value) || 0;
  const cost = Number($('#unitCost').value) || 0;
  const ads = Number($('#unitAds').value) || 0;
  const clients = Number($('#unitClients').value) || 1;
  const repeats = Number($('#unitRepeats').value) || 1;
  const margin = price - cost;
  const cac = ads / clients;
  const ltv = margin * repeats;
  const revenue = price * clients;
  const profit = margin * clients - ads;
  const bep = margin > 0 ? Math.ceil(ads / margin) : 0;
  $('#unitAnswer').innerHTML = [
    ['Выручка', formatRub(revenue)], ['Маржа/клиент', formatRub(margin)], ['CAC', formatRub(cac)], ['LTV', formatRub(ltv)], ['Прибыль', formatRub(profit)], ['Безубыток', `${bep} клиентов`]
  ].map(([k, v]) => `<div class="metric"><b>${v}</b><span>${k}</span></div>`).join('');
});

$('#checkIdea').addEventListener('click', () => {
  const text = $('#ideaText').value.trim();
  const clarity = Math.min(30, Math.round(text.length / 7));
  const clients = Number($('#firstClients').value) * 18;
  const competition = Number($('#competition').value) * 10;
  const difficulty = Number($('#startDifficulty').value) * 10;
  const score = Math.max(12, Math.min(100, 22 + clarity + clients + competition + difficulty));
  const verdict = score >= 75 ? 'идея выглядит сильной для запуска' : score >= 50 ? 'идея нормальная, но нужны тест спроса и уточнение клиента' : 'идею нужно упростить и проверить на реальных клиентах';
  $('#ideaResult').innerHTML = `<b>Индекс готовности: ${score}/100</b><div class="bar"><i style="width:${score}%"></i></div><p>${verdict}. Следующий шаг — поговорить минимум с 10 потенциальными клиентами.</p>`;
});

function demoAiAnswer(text) {
  const t = text.toLowerCase();
  if (t.includes('ип') || t.includes('ооо') || t.includes('самозан')) return 'Если вы работаете один и без сотрудников — начните с самозанятости. Если планируете сотрудников, B2B‑счета и рост — чаще подходит ИП на УСН. Если есть партнёры и доли — ООО. Перед реальной регистрацией проверьте ограничения по виду деятельности.';
  if (t.includes('бизнес-план') || t.includes('план')) return 'Мини‑структура бизнес‑плана: 1) проблема клиента, 2) решение и УТП, 3) сегмент клиентов, 4) конкуренты, 5) каналы продаж, 6) расходы и цена, 7) риски, 8) первые 14 дней запуска. Пройдите мастер выше — он соберёт это автоматически.';
  if (t.includes('продвиж')) return 'План продвижения на 30 дней: неделя 1 — проверить оффер и лендинг, неделя 2 — собрать первые заявки через личные контакты и соцсети, неделя 3 — протестировать платный канал с маленьким бюджетом, неделя 4 — измерить CAC, конверсию и повторные обращения.';
  if (t.includes('ошиб')) return 'Главные ошибки новичков: не считать постоянные расходы, запускать рекламу до проверки спроса, выбирать форму бизнеса случайно, не вести учёт заявок и забывать про налоги.';
  return 'Я бы начал с трёх действий: уточнить клиента, посчитать минимальные расходы и проверить спрос маленьким тестом. Потом выбрать форму бизнеса и подготовить документы. Для более точного ответа опишите нишу, город, цену и клиентов.';
}

async function askAi(text) {
  const endpoint = localStorage.getItem('bn_ai_endpoint') || '';
  if (endpoint.startsWith('http')) {
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: text, plan: state.plan }) });
      const data = await res.json();
      return data.answer || demoAiAnswer(text);
    } catch (err) {
      return 'AI‑модуль временно недоступен. ' + demoAiAnswer(text);
    }
  }
  return demoAiAnswer(text);
}

function addMessage(text, cls) {
  const el = document.createElement('div');
  el.className = cls + ' msg';
  el.textContent = text;
  $('#chatLog').appendChild(el);
  $('#chatLog').scrollTop = $('#chatLog').scrollHeight;
}

$('#chatForm').addEventListener('submit', async e => {
  e.preventDefault();
  const input = $('#chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  addMessage(text, 'user');
  const thinking = document.createElement('div');
  thinking.className = 'bot msg';
  thinking.textContent = 'Думаю...';
  $('#chatLog').appendChild(thinking);
  $('#chatLog').scrollTop = $('#chatLog').scrollHeight;
  const answer = await askAi(text);
  thinking.textContent = answer;
});
$$('.quick-prompts button').forEach(btn => btn.addEventListener('click', () => {
  $('#chatInput').value = btn.dataset.prompt;
  $('#chatForm').requestSubmit();
}));
const aiEndpointInput = $('#aiEndpoint');
const saveEndpointBtn = $('#saveEndpoint');
if (aiEndpointInput) aiEndpointInput.value = localStorage.getItem('bn_ai_endpoint') || '';
if (saveEndpointBtn) saveEndpointBtn.addEventListener('click', () => {
  localStorage.setItem('bn_ai_endpoint', aiEndpointInput.value.trim());
  toast('AI‑модуль подключён');
});

const templates = [
  { icon: '✓', name: 'Чек‑лист регистрации', desc: 'первые шаги, документы, налоги', file: 'checklist.txt', text: 'ЧЕК-ЛИСТ РЕГИСТРАЦИИ\n1. Описать вид деятельности\n2. Выбрать форму бизнеса\n3. Подобрать ОКВЭД\n4. Выбрать налоговый режим\n5. Подготовить документы\n6. Открыть счёт/оплату\n7. Настроить учёт доходов и расходов\n' },
  { icon: '▣', name: 'Мини бизнес‑план', desc: 'шаблон на 1 страницу', file: 'mini-business-plan.txt', text: 'МИНИ БИЗНЕС-ПЛАН\nИдея:\nКлиент:\nПроблема:\nРешение:\nУТП:\nКонкуренты:\nКаналы продаж:\nРасходы:\nДоходы:\nРиски:\nПервые 14 дней:\n' },
  { icon: '↔', name: 'Анализ конкурентов', desc: 'таблица сравнения и Kano', file: 'competitors.txt', text: 'АНАЛИЗ КОНКУРЕНТОВ\nКонкурент | Цена | Сильные стороны | Слабые стороны | Как отличаться\n1.\n2.\n3.\n\nKANO:\nБазовые функции:\nОжидаемые функции:\nВосхищающие функции:\n' },
  { icon: '◆', name: 'УТП', desc: 'формула ценности продукта', file: 'value-proposition.txt', text: 'УТП\nДля кого:\nКакая проблема:\nНаше решение:\nПочему лучше альтернатив:\nДоказательство:\nФраза УТП:\n' },
  { icon: '↗', name: 'Контент‑план', desc: '30 дней продвижения', file: 'content-plan.txt', text: 'КОНТЕНТ-ПЛАН НА 30 ДНЕЙ\nНеделя 1: объяснить проблему клиента\nНеделя 2: показать кейсы и пользу\nНеделя 3: снять возражения\nНеделя 4: оффер, акция, сбор заявок\n' }
];
$('#templateGrid').innerHTML = templates.map((t, i) => `
  <article class="template reveal visible">
    <div class="icon">${t.icon}</div>
    <h3>${t.name}</h3>
    <p>${t.desc}</p>
    <button class="btn btn-soft full-btn" data-template="${i}">Скачать</button>
  </article>
`).join('');
$$('[data-template]').forEach(btn => btn.addEventListener('click', () => {
  const t = templates[Number(btn.dataset.template)];
  download(t.file, t.text);
  state.tasks[3].done = true;
  store.set('bn_tasks', state.tasks);
  updateDashboard();
  toast('Шаблон скачан');
}));

$('#betaForm').addEventListener('submit', e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  data.date = new Date().toLocaleString('ru-RU');
  state.leads.push(data);
  store.set('bn_leads', state.leads);
  e.target.reset();
  closeModals();
  updateDashboard();
  toast('Заявка сохранена');
});
$('#downloadLeads').addEventListener('click', () => {
  const rows = [['date', 'name', 'email', 'segment', 'idea'], ...state.leads.map(l => [l.date, l.name, l.email, l.segment, l.idea])];
  const csv = rows.map(row => row.map(csvEscape).join(',')).join('\n');
  download('beta-leads.csv', csv, 'text/csv;charset=utf-8');
});

$('#paymentForm').addEventListener('submit', e => {
  e.preventDefault();
  state.premium = true;
  store.set('bn_premium', true);
  closeModals();
  updateDashboard();
  toast('Premium активирован');
});

// Auto-calc defaults so the page feels alive.
setTimeout(() => {
  $('#calcUnit')?.click();
  $('#calcTax')?.click();
}, 600);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').catch(() => {}));
}
