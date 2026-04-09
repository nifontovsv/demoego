(function () {
  const state = JSON.parse(JSON.stringify(window.DEMO_STATE || {}))
  const chartInstances = {}
  let guideEnabled = true
  let guideIndex = 0

  const dbState = {
    tabs: new Set(['comment', 'review']),
    searchBy: 'keyword',
    query: '',
    platform: '',
    tone: '',
    status: '',
    page: 1,
    pageSize: 15,
  }

  const GUIDE_STEPS = [
    { page: 'home', selector: '#metric-balance', title: 'Главный дашборд', text: 'Здесь пользователь сразу видит баланс, поток новых обращений и объём обработки. Этот блок обычно открывает сценарий знакомства с кабинетом.' },
    { page: 'home', analyticsTab: '#social-tab-btn', selector: '#social-top-users', title: 'Аналитика социальных сетей', text: 'Карточки внутри аналитики можно перетаскивать мышкой. Это удобно для демо: менеджер собирает экран под историю клиента.' },
    { page: 'stream', streamTab: '#reviews-tab', selector: '#response_101', onEnter: simulateIncomingReview, title: 'Новый отзыв в потоке', text: 'Здесь можно показать реальную боевую логику: пришёл новый отзыв, карточка подсвечена, а пользователь может подтвердить, отредактировать или отклонить ответ.' },
    { page: 'stream', streamTab: '#reviews-tab', selector: '#stream-settings-target', title: 'Настройки и аварийный режим', text: 'В демо кабинете тумблеры и экстренная остановка работают только локально. Снаружи это выглядит как боевой контур, но ничего не уходит на площадки.' },
    { page: 'balance', selector: '#balance-target', title: 'История операций', text: 'Фильтры, суммы, пагинация и операции нужны для продаж и обучения: можно показать, как система списывает баланс по типам действий.' },
    { page: 'database', selector: '#database-target', title: 'База и экспорт', text: 'В разделе базы пользователь ищет записи, фильтрует их и выгружает результат. В демо выгрузка формируется из текущего экрана и скачивается локально.' },
  ]

  document.addEventListener('DOMContentLoaded', init)

  function init() {
    initSidebar()
    initAnalyticsTabs()
    initStreamTabs()
    initStreamSearch()
    initActionButtons()
    initTheme()
    initSettingsModal()
    initCharts()
    initDragAndDrop()
    initGuide()
    initFloatingControls()
    initBalanceFilters()
    initDatabase()
    initExport()
    initFakeControls()
    updateCounters()
    activatePage('home', { fromGuide: true })
  }

  function initSidebar() {
    document.querySelectorAll('.sidebar .nav-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault()
        activatePage(link.dataset.page)
      })
    })
    const sidebar = document.getElementById('sidebar')
    document.getElementById('sidebarToggle')?.addEventListener('click', () => sidebar?.classList.toggle('collapsed'))
    document.getElementById('hamburgerBtn')?.addEventListener('click', () => sidebar?.classList.toggle('open'))
    document.getElementById('sidebarOverlay')?.addEventListener('click', () => sidebar?.classList.remove('open'))
    document.getElementById('headerBalanceWrapper')?.addEventListener('click', () => activatePage('balance'))
  }

  function activatePage(page, options = {}) {
    const labels = { home: 'Главная', stream: 'Поток', balance: 'Баланс', database: 'База' }
    document.querySelectorAll('.page-content').forEach((el) => el.classList.remove('active'))
    document.getElementById(page)?.classList.add('active')
    document.querySelectorAll('.sidebar .nav-link').forEach((link) => link.classList.toggle('active', link.dataset.page === page))
    const crumb = document.getElementById('current-page')
    if (crumb) crumb.innerHTML = `<i class="bi bi-house-fill me-1"></i><span>${labels[page] || 'Главная'}</span>`
    document.getElementById('sidebar')?.classList.remove('open')
    if (!options.fromGuide) hideGuide()
    queueChartRefresh()
    if (page === 'database') applyDatabaseFilters(false)
  }

  function initAnalyticsTabs() {
    document.querySelectorAll('.analytics-tab-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault()
        document.querySelectorAll('.analytics-tab-btn').forEach((b) => b.classList.remove('active', 'analytics-tab-active'))
        btn.classList.add('active', 'analytics-tab-active')
        document.querySelectorAll('.analytics-tab-content > .tab-pane').forEach((pane) => pane.classList.remove('show', 'active'))
        document.querySelector(btn.dataset.bsTarget)?.classList.add('show', 'active')
        hideGuide()
        queueChartRefresh()
      })
    })
  }

  function initStreamTabs() {
    document.querySelectorAll('#responseTabs .tab-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#responseTabs .tab-filter').forEach((b) => b.classList.remove('active'))
        btn.classList.add('active')
        document.querySelectorAll('#responseTabsContent > .tab-pane').forEach((pane) => pane.classList.remove('show', 'active'))
        const targetPane = document.querySelector(btn.dataset.bsTarget)
        targetPane?.classList.add('show', 'active')
        applyStreamFilter(targetPane)
        hideGuide()
      })
    })
    document.getElementById('all-tab')?.classList.add('active')
  }

  function initStreamSearch() {
    document.querySelectorAll('.demo-stream-search').forEach((input) => input.addEventListener('input', () => applyStreamFilter(input.closest('.tab-pane'))))
    document.querySelectorAll('[data-platform-filter], [data-tonality-filter]').forEach((select) => {
      if (select.closest('#responseTabsContent')) {
        select.addEventListener('change', () => applyStreamFilter(select.closest('.tab-pane')))
      }
    })
    document.querySelectorAll('[data-complaint-status-filter]').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const pill = checkbox.closest('.demo-checkbox-pill')
        pill?.classList.toggle('active', checkbox.checked)
        applyStreamFilter(checkbox.closest('.tab-pane'))
      })
    })
  }

  function applyStreamFilter(root) {
    if (!root) return
    const query = (root.querySelector('.demo-stream-search')?.value || '').toLowerCase().trim()
    const platform = root.querySelector('[data-platform-filter]')?.value || ''
    const toneFilter = root.querySelector('[data-tonality-filter]')?.value || ''
    const activeComplaintStatuses = [...root.querySelectorAll('[data-complaint-status-filter]')].filter((el) => el.checked).map((el) => el.dataset.complaintStatusFilter)

    root.querySelectorAll('.list-group-item').forEach((card) => {
      const text = card.innerText.toLowerCase()
      const matchesQuery = !query || text.includes(query)
      const matchesPlatform = !platform || card.dataset.platform === platform
      const toneValue = Number(card.dataset.tonality || 0)
      const toneGroup = toneValue >= 8 ? 'positive' : toneValue >= 6 ? 'neutral' : 'negative'
      const matchesTone = !toneFilter || toneGroup === toneFilter

      let matchesComplaintStatus = true
      if (root.id === 'complaints') {
        const status = card.dataset.complaintStatus || 'approval'
        matchesComplaintStatus = activeComplaintStatuses.length ? activeComplaintStatuses.includes(status) : true
      }

      card.classList.toggle('demo-hidden', !(matchesQuery && matchesPlatform && matchesTone && matchesComplaintStatus))
    })
  }

  function initActionButtons() {
    window.toggleEditForm = (id) => togglePair(`response-text-${id}`, `edit-container-${id}`)
    window.cancelEdit = (id) => togglePair(`edit-container-${id}`, `response-text-${id}`)
    window.saveEdit = (id) => {
      const textarea = document.getElementById(`edit-textarea-${id}`)
      const textEl = document.querySelector(`#response-text-${id} .text-content-inner`)
      if (textarea && textEl) textEl.textContent = textarea.value
      cancelEdit(id)
      toast('Ответ обновлён', 'Изменение сохранено только внутри демо-сессии.')
    }
    window.approveResponse = (id, btn) => {
      markCard(btn, 'demo-approved')
      disableActionGroup(btn.closest('.btn-group'), 'Подтверждено')
      toast('Ответ подтвержден', 'В боевом кабинете здесь ушла бы публикация. В демо ничего не отправляется.')
      decrementPending()
    }
    window.rejectResponse = (id, btn) => {
      markCard(btn, 'demo-rejected')
      disableActionGroup(btn.closest('.btn-group'), 'Отклонено')
      toast('Ответ отклонён', 'Статус применён локально и сбросится после перезагрузки.')
      decrementPending()
    }
    window.toggleEditComplaint = (id) => togglePair(`complaint-text-display-${id}`, `complaint-edit-container-${id}`)
    window.cancelComplaintEdit = (id) => togglePair(`complaint-edit-container-${id}`, `complaint-text-display-${id}`)
    window.saveComplaintEdit = (id) => {
      const textarea = document.getElementById(`complaint-textarea-${id}`)
      const display = document.getElementById(`complaint-text-display-${id}`)
      if (textarea && display) display.textContent = textarea.value
      cancelComplaintEdit(id)
      toast('Жалоба обновлена', 'Текст жалобы изменён только в браузере.')
    }
    window.complainResponse = (id, btn) => {
      document.getElementById(`complaint-text-block-${id}`)?.classList.remove('d-none')
      const display = document.getElementById(`complaint-text-display-${id}`)
      if (display && !display.textContent.trim()) display.textContent = 'Система сформировала текст жалобы по шаблону. Его можно отредактировать перед отправкой.'
      document.getElementById(`edit-complaint-btn-${id}`)?.classList.remove('d-none')
      document.getElementById(`send-report-btn-${id}`)?.classList.remove('d-none')
      btn?.classList.add('d-none')
      toast('Жалоба сформирована', 'Следующий шаг — отредактировать или отправить её. Всё ещё только локально.')
    }
    window.sendReport = (id, btn) => {
      markCard(btn, 'demo-sent')
      disableActionGroup(document.getElementById(`complaint-buttons-${id}`), 'В работе')
      toast('Жалоба отправлена', 'В демо это имитация отправки. Реальная площадка не вызывается.')
      decrementPending()
    }
    window.rejectComplaint = (id, btn) => {
      markCard(btn, 'demo-rejected')
      disableActionGroup(document.getElementById(`complaint-buttons-${id}`), 'Отклонено')
      toast('Жалоба отклонена', 'Карточка осталась только как визуальный статус внутри демо.')
      decrementPending()
    }
  }

  function togglePair(hideId, showId) {
    document.getElementById(hideId)?.classList.add('d-none')
    document.getElementById(showId)?.classList.remove('d-none')
  }

  function markCard(btn, className) {
    const card = btn?.closest('.list-group-item')
    if (!card) return
    card.classList.remove('demo-approved', 'demo-rejected', 'demo-sent')
    card.classList.add(className)
  }

  function disableActionGroup(group, label) {
    if (!group) return
    group.querySelectorAll('button').forEach((button) => {
      button.disabled = true
      button.textContent = label
    })
  }

  function updateCounters() {
    setText('#all-badge', document.querySelectorAll('#all .list-group-item').length)
    setText('#comments-badge', document.querySelectorAll('#comments .list-group-item').length)
    setText('#reviews-badge', document.querySelectorAll('#reviews .list-group-item').length)
    setText('#complaints-badge', document.querySelectorAll('#complaints .list-group-item').length)
  }

  function decrementPending() {
    const counter = document.getElementById('pending-counter')
    if (!counter) return
    const current = Number(counter.textContent.replace(/\D/g, '')) || 0
    counter.textContent = String(Math.max(0, current - 1))
  }

  function setText(selector, value) {
    const el = document.querySelector(selector)
    if (el) el.textContent = value
  }

  function initTheme() {
    document.getElementById('theme-toggle')?.addEventListener('click', () => {
      const dark = document.body.dataset.theme === 'dark'
      document.body.dataset.theme = dark ? 'light' : 'dark'
      document.body.classList.toggle('dark-theme', !dark)
      queueChartRefresh(true)
      toast('Тема переключена', 'В демо-сессии тема меняется мгновенно и без обращения к серверу.')
    })
  }

  function initSettingsModal() {
    const modalEl = document.getElementById('settingsModal')
    if (!modalEl || !window.bootstrap) return

    document.querySelectorAll('[data-bs-target="#settingsModal"]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault()
        hideGuide()
        window.bootstrap.Modal.getOrCreateInstance(modalEl).show()
      })
    })

    modalEl.addEventListener('show.bs.modal', () => {
      hideGuide()
      document.body.classList.add('modal-demo-open')
      document.querySelectorAll('.modal-backdrop').forEach((backdrop) => backdrop.remove()); document.querySelectorAll('.guide-overlay').forEach((el) => { el.classList.add('hidden'); el.style.display='none'; el.style.pointerEvents='none' })
    })

    modalEl.addEventListener('hidden.bs.modal', () => {
      document.body.classList.remove('modal-demo-open')
      document.querySelectorAll('.modal-backdrop').forEach((backdrop) => backdrop.remove()); document.querySelectorAll('.guide-overlay').forEach((el) => { el.classList.add('hidden'); el.style.display='none'; el.style.pointerEvents='none' })
    })
  }

  function initCharts() {
    renderCharts()
    window.addEventListener('resize', () => queueChartRefresh())
  }

  function queueChartRefresh(forceRebuild = false) {
    window.clearTimeout(window.__demoChartRefresh)
    window.__demoChartRefresh = window.setTimeout(() => renderCharts(forceRebuild), 120)
  }

  function renderCharts(forceRebuild = false) {
    const specs = [
      { id: 'socialTonalityChart', type: 'doughnut', labels: ['Позитив', 'Нейтрал', 'Негатив'], data: [4, 52, 44], legend: true },
      { id: 'reviewsTonalityChart', type: 'doughnut', labels: ['Позитив', 'Нейтрал', 'Негатив'], data: [9, 90, 1], legend: true },
      { id: 'ratingDynamicsChart', type: 'line', labels: ['03.04', '04.04', '05.04', '06.04', '07.04', '08.04'], data: [4.0, 4.2, 4.1, 4.4, 4.7, 5.0], legend: false },
      { id: 'crossTonalityChart', type: 'line', labels: ['03.04', '04.04', '05.04', '06.04', '07.04', '08.04'], datasets: [
        { label: 'Соцсети - Позитив', data: [12, 15, 14, 18, 21, 24], borderColor: '#28a745', backgroundColor: 'rgba(40, 167, 69, 0.10)' },
        { label: 'Отзывы - Позитив', data: [6, 8, 7, 9, 11, 13], borderColor: '#20c997', backgroundColor: 'rgba(32, 201, 151, 0.10)' },
        { label: 'Соцсети - Негатив', data: [9, 8, 10, 7, 6, 5], borderColor: '#dc3545', backgroundColor: 'rgba(220, 53, 69, 0.10)' },
        { label: 'Отзывы - Негатив', data: [4, 5, 4, 3, 2, 2], borderColor: '#fd7e14', backgroundColor: 'rgba(253, 126, 20, 0.10)' },
      ], legend: true },
    ]
    specs.forEach((spec) => createOrUpdateChart(spec, forceRebuild))
  }

  function getChartPalette() {
    const dark = document.body.dataset.theme === 'dark'
    return {
      text: dark ? '#eef2fa' : '#202736',
      muted: dark ? 'rgba(238,242,250,.72)' : 'rgba(32,39,54,.72)',
      grid: dark ? 'rgba(255,255,255,.08)' : 'rgba(32,39,54,.08)',
      series: ['#2da56e', '#8d95a5', '#d94f67'],
      lineBorder: dark ? '#9dc6ff' : '#5a84f0',
      lineBackground: dark ? 'rgba(157,198,255,.22)' : 'rgba(90,132,240,.18)',
      barBackground: ['rgba(45,165,110,.75)', 'rgba(103,120,150,.75)', 'rgba(217,79,103,.75)'],
      barBorder: ['#2da56e', '#677896', '#d94f67'],
    }
  }

  function createOrUpdateChart(spec, forceRebuild = false) {
    const canvas = document.getElementById(spec.id)
    if (!canvas) return
    const palette = getChartPalette()
    const existing = chartInstances[spec.id]
    const isHidden = !canvas.offsetParent
    if (isHidden && existing && !forceRebuild) return
    if (existing) {
      existing.destroy()
      delete chartInstances[spec.id]
    }
    const config = buildChartConfig(spec, palette)
    chartInstances[spec.id] = new Chart(canvas, config)
  }

  function buildChartConfig(spec, palette) {
    const commonLegend = {
      display: spec.legend,
      position: 'bottom',
      labels: { color: palette.text, boxWidth: 12, boxHeight: 12, usePointStyle: true },
    }

    if (spec.type === 'line') {
      const datasets = spec.datasets || [{
        data: spec.data,
        label: spec.label || 'Рейтинг',
        borderColor: palette.lineBorder,
        backgroundColor: palette.lineBackground,
        pointBackgroundColor: palette.lineBorder,
        pointBorderColor: palette.lineBorder,
        borderWidth: 2,
        fill: false,
        tension: 0.35,
      }]

      const normalizedDatasets = datasets.map((dataset, index) => ({
        fill: false,
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 4,
        pointBackgroundColor: dataset.borderColor || palette.barBorder[index % palette.barBorder.length],
        pointBorderColor: dataset.borderColor || palette.barBorder[index % palette.barBorder.length],
        ...dataset,
      }))

      return {
        type: 'line',
        data: {
          labels: spec.labels,
          datasets: normalizedDatasets,
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: commonLegend, tooltip: { enabled: true, mode: 'index', intersect: false } },
          interaction: { mode: 'nearest', axis: 'x', intersect: false },
          scales: {
            x: { ticks: { color: palette.muted }, grid: { color: palette.grid }, title: spec.xTitle ? { display: true, text: spec.xTitle, color: palette.muted } : undefined },
            y: { ticks: { color: palette.muted }, grid: { color: palette.grid }, beginAtZero: spec.beginAtZero !== false, title: spec.yTitle ? { display: true, text: spec.yTitle, color: palette.muted } : undefined },
          },
        },
      }
    }

    if (spec.type === 'bar') {
      return {
        type: 'bar',
        data: {
          labels: spec.labels,
          datasets: [{
            data: spec.data,
            label: 'Количество',
            backgroundColor: palette.barBackground,
            borderColor: palette.barBorder,
            borderWidth: 1.5,
            borderRadius: 8,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: commonLegend, tooltip: { enabled: true } },
          scales: {
            x: { ticks: { color: palette.muted }, grid: { color: palette.grid } },
            y: { ticks: { color: palette.muted }, grid: { color: palette.grid } },
          },
        },
      }
    }

    return {
      type: spec.type,
      data: {
        labels: spec.labels,
        datasets: [{
          data: spec.data,
          label: 'Значения',
          backgroundColor: palette.series,
          borderColor: document.body.dataset.theme === 'dark' ? '#2a3240' : '#ffffff',
          borderWidth: 2,
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '58%',
        plugins: { legend: commonLegend, tooltip: { enabled: true } },
      },
    }
  }

  function initDragAndDrop() {
    document.querySelectorAll('.analytics-draggable, .social-analytics-grid, .reviews-analytics-grid, .cross-grid').forEach((container) => {
      new Sortable(container, {
        animation: 150,
        draggable: '.analytics-card, .col-md-3, .col-md-6, .col-md-4',
        onStart: () => container.classList.add('drag-active'),
        onEnd: () => {
          container.classList.remove('drag-active')
          toast('Порядок аналитики обновлен', 'Перестановка карточек сохраняется только до обновления страницы.')
          queueChartRefresh()
        },
      })
    })
  }

  function initBalanceFilters() {
    const form = document.getElementById('balanceFiltersForm')
    const button = document.getElementById('applyFiltersBtn')
    if (form) {
      form.querySelectorAll('input, select').forEach((input) => input.addEventListener('input', () => { if (button) button.disabled = false }))
      form.addEventListener('submit', (e) => {
        e.preventDefault()
        if (button) button.disabled = true
        toast('Фильтры применены', 'В демо фильтрация баланса имитируется без перезагрузки.')
      })
      form.querySelector('a.btn-secondary')?.addEventListener('click', (e) => {
        e.preventDefault()
        form.reset()
        if (button) button.disabled = true
        toast('Фильтры сброшены', 'История операций возвращена в исходное демо-состояние.')
      })
    }
    document.querySelectorAll('.settings-save-filter').forEach((btn) => {
      btn.disabled = false
      btn.addEventListener('click', () => toast('Настройки сохранены', 'Сохранение выполнено локально и сбросится после перезагрузки.'))
    })
    document.getElementById('botToggle')?.addEventListener('change', (e) => {
      toast('Экстренная остановка', e.target.checked ? 'В демо аварийка включена. Новые события продолжат симулироваться только в интерфейсе.' : 'В демо аварийка выключена. Реальные процессы не запускались.')
    })
  }

  function initDatabase() {
    const searchInput = document.getElementById('databaseSearchInput')
    const searchBy = document.getElementById('databaseSearchBy')
    const clearBtn = document.getElementById('databaseClearBtn')
    const searchBtn = document.getElementById('databaseSearchBtn')
    const filterToggle = document.getElementById('databaseFilterToggle')
    const filterPanel = document.getElementById('databaseAdvancedFilters')
    const applyFiltersBtn = document.getElementById('databaseApplyFiltersBtn')
    const resetFiltersBtn = document.getElementById('databaseResetFiltersBtn')
    const prevBtn = document.getElementById('databasePrevBtn')
    const nextBtn = document.getElementById('databaseNextBtn')

    searchInput?.addEventListener('input', () => {
      dbState.query = searchInput.value.trim().toLowerCase()
      dbState.page = 1
      applyDatabaseFilters(false)
    })
    searchBy?.addEventListener('change', () => {
      dbState.searchBy = searchBy.value
      dbState.page = 1
      applyDatabaseFilters(false)
    })
    searchBtn?.addEventListener('click', () => {
      dbState.query = (searchInput?.value || '').trim().toLowerCase()
      dbState.page = 1
      applyDatabaseFilters(true)
    })
    clearBtn?.addEventListener('click', () => {
      if (searchInput) searchInput.value = ''
      dbState.query = ''
      dbState.page = 1
      applyDatabaseFilters(true)
      toast('Поиск очищен', 'Показаны все записи, попадающие в текущий набор фильтров.')
    })

    document.querySelectorAll('#databaseTabFilters [data-db-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.dbTab
        if (dbState.tabs.has(tab) && dbState.tabs.size > 1) {
          dbState.tabs.delete(tab)
          btn.classList.remove('active')
        } else if (!dbState.tabs.has(tab)) {
          dbState.tabs.add(tab)
          btn.classList.add('active')
        }
        dbState.page = 1
        applyDatabaseFilters(true)
      })
    })

    filterToggle?.addEventListener('click', () => {
      filterPanel?.classList.toggle('d-none')
      filterToggle.classList.toggle('active')
    })

    applyFiltersBtn?.addEventListener('click', () => {
      dbState.platform = document.getElementById('databasePlatformFilter')?.value || ''
      dbState.tone = document.getElementById('databaseToneFilter')?.value || ''
      dbState.status = document.getElementById('databaseStatusFilter')?.value || ''
      dbState.page = 1
      applyDatabaseFilters(true)
      toast('Фильтры базы применены', 'Отбор записей выполнен локально по текущему демо-набору.')
    })

    resetFiltersBtn?.addEventListener('click', () => {
      document.getElementById('databasePlatformFilter').value = ''
      document.getElementById('databaseToneFilter').value = ''
      document.getElementById('databaseStatusFilter').value = ''
      dbState.platform = ''
      dbState.tone = ''
      dbState.status = ''
      dbState.page = 1
      applyDatabaseFilters(true)
      toast('Фильтры базы сброшены', 'Вернули исходный набор записей для демонстрации.')
    })

    prevBtn?.addEventListener('click', () => {
      if (dbState.page > 1) {
        dbState.page -= 1
        applyDatabaseFilters(false)
      }
    })
    nextBtn?.addEventListener('click', () => {
      dbState.page += 1
      applyDatabaseFilters(false)
    })

    document.querySelectorAll('#databasePagination [data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        dbState.page = Number(btn.dataset.page) || 1
        applyDatabaseFilters(false)
      })
    })

    applyDatabaseFilters(false)
  }

  function applyDatabaseFilters(withToast = false) {
    const desktopRows = [...document.querySelectorAll('.desktop-only tbody tr')]
    const mobileCards = [...document.querySelectorAll('.mobile-card')]
    const pairs = desktopRows.map((row, index) => ({ row, card: mobileCards[index] || null }))
    const filtered = pairs.filter((pair) => matchesDatabaseFilters(pair.row))
    const totalPages = Math.max(1, Math.ceil(filtered.length / dbState.pageSize))
    dbState.page = Math.min(dbState.page, totalPages)
    dbState.page = Math.max(1, dbState.page)
    const start = (dbState.page - 1) * dbState.pageSize
    const end = start + dbState.pageSize

    pairs.forEach(({ row, card }) => {
      row.classList.add('demo-hidden')
      card?.classList.add('demo-hidden')
    })

    filtered.slice(start, end).forEach(({ row, card }) => {
      row.classList.remove('demo-hidden')
      card?.classList.remove('demo-hidden')
    })

    updateDatabasePagination(filtered.length, totalPages, start, end)
    if (withToast) toast('База обновлена', `Показано ${Math.min(filtered.length, dbState.pageSize)} записей на странице ${dbState.page}.`)
  }

  function matchesDatabaseFilters(row) {
    const category = row.dataset.category || ''
    if (!dbState.tabs.has(category)) return false

    const platform = row.dataset.platform || ''
    if (dbState.platform && platform !== dbState.platform) return false

    const tone = Number(row.dataset.tonality || 0)
    const toneGroup = tone >= 8 ? 'positive' : tone >= 6 ? 'neutral' : 'negative'
    if (dbState.tone && toneGroup !== dbState.tone) return false

    const status = (row.dataset.status || '').toLowerCase()
    if (dbState.status && !status.includes(dbState.status.toLowerCase())) return false

    const query = dbState.query
    if (!query) return true

    if (dbState.searchBy === 'username') return ((row.querySelector('[data-username]')?.innerText || '').toLowerCase().includes(query))
    if (dbState.searchBy === 'address') return ((row.querySelector('[data-post-text]')?.innerText || '').toLowerCase().includes(query))

    const haystack = [
      row.querySelector('[data-username]')?.innerText || '',
      row.querySelector('[data-post-text]')?.innerText || '',
      row.querySelector('[data-comment-text]')?.innerText || '',
      row.querySelector('[data-response-text]')?.innerText || '',
      row.innerText || '',
    ].join(' ').toLowerCase()

    return haystack.includes(query)
  }

  function updateDatabasePagination(totalItems, totalPages, start, end) {
    const info = document.getElementById('databasePaginationInfo')
    const prevBtn = document.getElementById('databasePrevBtn')
    const nextBtn = document.getElementById('databaseNextBtn')
    const visibleStart = totalItems === 0 ? 0 : start + 1
    const visibleEnd = Math.min(totalItems, end)
    if (info) info.textContent = totalItems === 0 ? 'Ничего не найдено' : `Показано ${visibleStart}–${visibleEnd} из ${totalItems} записей`
    if (prevBtn) prevBtn.disabled = dbState.page <= 1
    if (nextBtn) nextBtn.disabled = dbState.page >= totalPages || totalItems === 0

    document.querySelectorAll('#databasePagination [data-page]').forEach((btn) => {
      const pageNum = Number(btn.dataset.page) || 1
      btn.classList.toggle('btn-success', pageNum === dbState.page)
      btn.classList.toggle('btn-light', pageNum !== dbState.page)
      btn.disabled = pageNum > totalPages
    })
  }

  function initExport() {
    document.getElementById('exportDbBtn')?.addEventListener('click', () => {
      const rows = [['Дата публикации', 'Дата обработки', 'Платформа', 'Имя пользователя', 'Адрес точки', 'Отзыв', 'Ответ бота', 'Тональность', 'Статус']]
      document.querySelectorAll('.desktop-only tbody tr:not(.demo-hidden)').forEach((tr) => rows.push([...tr.querySelectorAll('td')].map((td) => td.innerText.replace(/\s+/g, ' ').trim())))
      const csv = rows.map((r) => r.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'ego-demo-export.csv'
      link.click()
      URL.revokeObjectURL(link.href)
      toast('Выгрузка готова', 'Файл сформирован из текущей видимой выборки и скачан локально.')
    })
  }

  function initFakeControls() {
    document.querySelectorAll('.sort-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wrap = btn.parentElement
        wrap?.querySelectorAll('.sort-toggle-btn').forEach((b) => b.classList.remove('active'))
        btn.classList.add('active')
      })
    })
    document.querySelectorAll('.demo-checkbox-pill').forEach((pill) => {
      const input = pill.querySelector('input[type="checkbox"]')
      if (!input) return
      pill.classList.toggle('active', input.checked)
      pill.addEventListener('click', (event) => {
        if (event.target.tagName !== 'INPUT') {
          event.preventDefault()
          input.checked = !input.checked
          input.dispatchEvent(new Event('change', { bubbles: true }))
        }
      })
    })
    document.querySelectorAll('.segmented-tabs .seg').forEach((btn) => {
      if (!btn.dataset.dbTab) {
        btn.addEventListener('click', () => {
          const wrap = btn.parentElement
          wrap?.querySelectorAll('.seg').forEach((b) => b.classList.remove('active'))
          btn.classList.add('active')
        })
      }
    })
    document.querySelectorAll('.btn-paid, .btn-success.btn-sm, .btn-danger.btn-sm').forEach((btn) => {
      if (!btn.id && !btn.dataset.boundDemoAction && !btn.closest('#databasePagination')) {
        btn.dataset.boundDemoAction = '1'
        btn.addEventListener('click', () => {
          if (btn.closest('.guide-actions')) return
          if (btn.closest('#database')) return
          if (btn.closest('#balance')) return
          if (btn.closest('.btn-group')) return
          toast('Демо-действие', 'Кнопка отработала локально. Это имитация боевого сценария без обращения к серверу.')
        })
      }
    })
  }

  function initFloatingControls() {
    document.getElementById('toggleGuideBtn')?.addEventListener('click', () => {
      guideEnabled = !guideEnabled
      document.getElementById('toggleGuideBtn').innerHTML = `<i class="bi bi-magic"></i> Подсказки: ${guideEnabled ? 'ВКЛ' : 'ВЫКЛ'}`
      if (guideEnabled) showGuideStep(guideIndex)
      else hideGuide()
    })
    document.getElementById('resetDemoBtn')?.addEventListener('click', () => window.location.reload())
  }

  function initGuide() {
    document.getElementById('guideStepTotal').textContent = GUIDE_STEPS.length
    document.getElementById('guideNextBtn').addEventListener('click', nextGuide)
    document.getElementById('guideSkipBtn').addEventListener('click', () => {
      guideEnabled = false
      document.getElementById('toggleGuideBtn').innerHTML = '<i class="bi bi-magic"></i> Подсказки: ВЫКЛ'
      hideGuide()
    })
    showGuideStep(0)
  }

  function nextGuide() {
    guideIndex += 1
    if (guideIndex >= GUIDE_STEPS.length) {
      hideGuide()
      toast('Экскурсия завершена', 'Теперь можно свободно переключаться по кабинету и играть с демо без подсказок.')
      return
    }
    showGuideStep(guideIndex)
  }

  function showGuideStep(index) {
    if (!guideEnabled) return
    const step = GUIDE_STEPS[index]
    if (!step) return
    activatePage(step.page, { fromGuide: true })
    if (step.analyticsTab) {
      document.querySelector(step.analyticsTab)?.click()
    }
    if (step.streamTab) {
      document.querySelector(step.streamTab)?.click()
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.querySelectorAll('.guide-highlight').forEach((el) => el.classList.remove('guide-highlight'))
      const target = document.querySelector(step.selector)
      if (!target) return
      step.onEnter?.()
      target.classList.add('guide-highlight')
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      positionGuide(step, target)
    }))
  }

  function positionGuide(step, target) {
    const overlay = document.getElementById('guideOverlay')
    const spotlight = overlay.querySelector('.guide-spotlight')
    const card = overlay.querySelector('.guide-card')
    const rect = target.getBoundingClientRect()
    const pad = 10
    const x1 = Math.max(0, rect.left - pad)
    const y1 = Math.max(0, rect.top - pad)
    const x2 = Math.min(window.innerWidth, rect.right + pad)
    const y2 = Math.min(window.innerHeight, rect.bottom + pad)
    spotlight.style.clipPath = `polygon(0 0,0 100%,100% 100%,100% 0,0 0,0 ${y1}px,${x1}px ${y1}px,${x1}px ${y2}px,${x2}px ${y2}px,${x2}px ${y1}px,0 ${y1}px)`
    const cardWidth = Math.min(360, window.innerWidth - 24)
    let cardLeft = Math.min(window.innerWidth - cardWidth - 12, Math.max(12, x2 + 16))
    if (cardLeft + cardWidth > window.innerWidth - 12) cardLeft = Math.max(12, x1 - cardWidth - 16)
    let cardTop = Math.min(window.innerHeight - 200, Math.max(12, y1))
    if (cardTop + 180 > window.innerHeight) cardTop = window.innerHeight - 200
    card.style.left = `${cardLeft}px`
    card.style.top = `${cardTop}px`
    document.getElementById('guideStepIndex').textContent = String(guideIndex + 1)
    document.getElementById('guideTitle').textContent = step.title
    document.getElementById('guideText').textContent = step.text
    overlay.classList.remove('hidden')
  }

  function hideGuide() {
    document.getElementById('guideOverlay')?.classList.add('hidden')
    document.querySelectorAll('.guide-highlight').forEach((el) => el.classList.remove('guide-highlight'))
  }

  function simulateIncomingReview() {
    const card = document.getElementById('response_101')
    if (!card || card.dataset.flashed === '1') return
    card.dataset.flashed = '1'
    card.classList.add('flash-item')
    toast('Пришел новый отзыв', 'Карточка подсвечена. Покажите, как менеджер может подтвердить, отредактировать или отклонить ответ.')
  }

  function toast(title, text) {
    const wrap = document.getElementById('toast-container')
    if (!wrap) return
    const el = document.createElement('div')
    el.className = 'demo-toast'
    el.innerHTML = `<div class="demo-toast__title">${title}</div><div class="demo-toast__text">${text}</div>`
    wrap.appendChild(el)
    setTimeout(() => {
      el.style.opacity = '0'
      el.style.transform = 'translateY(-4px)'
      setTimeout(() => el.remove(), 200)
    }, 3400)
  }
})()
