;(function () {
	/* Слой внутри #guideOverlay: выше .guide-click-blocker (1), ниже .guide-card (5) */
	const GUIDE_CLONE_Z_INDEX = 4
	const state = JSON.parse(JSON.stringify(window.DEMO_STATE || {}))
	const chartInstances = {}
	let guideEnabled = true
	let guideIndex = 0
	/** Если гид развернул сайдбар из свёрнутого состояния — после закрытия подсказок вернём как было */
	let guideSidebarRestoreCollapsed = null

	const dbState = {
		contentType: 'comments',
		searchBy: 'keyword',
		query: '',
		platform: '',
		tone: '',
		status: '',
		page: 1,
		pageSize: 15,
	}

	const GUIDE_STEPS = [
		{
			page: 'home',
			analyticsTab: '#overview-tab-btn',
			selector: '#sidebar-home-link',
			title: 'Вкладка "Главная"',
			text: 'Вкладка "Главная", здесь расположены основные метрики (баланс, количество обработанных сообщений, отправленных форм по QR кодам, ожидающих обработки сообщений), а так же аналитика.',
			extraHighlightSelector: '#overview-tab-btn',
			guideCardOffsetX: 190,
		},
		{
			page: 'home',
			analyticsTab: '#social-tab-btn',
			selector: '#social-tab-btn',
			title: 'Социальные сети',
			text: 'Здесь данные по активности, основные метрики и прогноз.',
		},
		{
			page: 'home',
			analyticsTab: '#reviews-tab-btn',
			selector: '#reviews-tab-btn',
			title: 'Отзывы',
			text: 'Здесь динамика рейтинга, новых отзывов, тональность и многое другое.',
		},
		{
			page: 'home',
			analyticsTab: '#vip-tab-btn',
			selector: '#vip-tab-btn',
			title: 'Кросс аналитика',
			text: 'Здесь сравнение тональности, отклик на тему и повторяющиеся проблемы. Кнопки в этом разделе работают как демо: отчеты не строятся.',
		},
		{
			page: 'home',
			analyticsTab: '#history-tab-btn',
			selector: '#history-tab-btn',
			title: 'История анализов',
			text: 'Здесь все ранее созданные отчеты.',
		},
		{
			page: 'stream',
			streamTab: '#stream-reviews-tab',
			selector: '.sidebar .nav-link[data-page="stream"]',
			title: 'Раздел "Поток"',
			text: 'Раздел поток, сюда в режиме реального времени попадают все новые отзывы, комментарии.',
			onEnter: simulateIncomingReview,
			extraHighlightSelector: '#response_101',
		},
		{
			page: 'stream',
			streamTab: '#stream-complaints-tab',
			selector: '#stream-complaints-tab',
			title: 'Жалобы',
			text: 'Здесь формируются жалобы и ведется работа по спорным публикациям.',
		},
		{
			page: 'stream',
			streamTab: '#stream-reviews-tab',
			selector: '#stream-settings-target',
			title: 'Настройки системы',
			text: 'Здесь вы сможете настраивать автономность работы системы.',
			guideCardOffsetY: 100,
		},
		{
			page: 'balance',
			selector: '.sidebar .nav-link[data-page="balance"]',
			title: 'Раздел "Баланс"',
			text: 'Здесь вы можете видеть все траты и пополнения вашего кабинета.',
		},
		{
			page: 'database',
			selector: '#sidebar-database-link',
			title: 'Раздел "База"',
			text: 'Здесь находятся все отзывы и комментарии, вы можете использовать фильтры и выгружать себе для анализа все данные.',
			extraHighlightSelector: '#databaseFilterToggle',
		},
	]

	document.addEventListener('DOMContentLoaded', init)

	function init() {
		document.body.classList.add('demo-dashboard')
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
		initDesktopOnlyOverlay()
		updateCounters()
		activatePage('home', { fromGuide: true })
	}

	function isDesktopSidebarLayout() {
		return window.innerWidth > 768
	}

	function initSidebar() {
		const sidebar = document.getElementById('sidebar')
		const sidebarToggle = document.getElementById('sidebarToggle')
		const sidebarOverlay = document.getElementById('sidebarOverlay')
		const hamburgerBtn = document.getElementById('hamburgerBtn')

		function closeMobileSidebar() {
			sidebar?.classList.remove('open')
			sidebarOverlay?.classList.remove('active')
			hamburgerBtn?.classList.remove('open')
			document.body.classList.remove('sidebar-open')
		}

		function toggleMobileSidebar() {
			if (!sidebar) return
			const open = sidebar.classList.contains('open')
			if (open) {
				closeMobileSidebar()
			} else {
				sidebar.classList.add('open')
				sidebarOverlay?.classList.add('active')
				hamburgerBtn?.classList.add('open')
				document.body.classList.add('sidebar-open')
			}
		}

		if (sidebar && sidebarToggle && isDesktopSidebarLayout()) {
			if (localStorage.getItem('sidebarCollapsed') === 'true') {
				sidebar.classList.add('collapsed')
				sidebarToggle.classList.add('collapsed')
			}
		}

		document.querySelectorAll('.sidebar .nav-link').forEach((link) => {
			link.addEventListener('click', (e) => {
				e.preventDefault()
				activatePage(link.dataset.page)
				if (window.innerWidth <= 768) closeMobileSidebar()
			})
		})

		if (sidebarToggle && sidebar) {
			sidebarToggle.addEventListener('click', () => {
				if (!isDesktopSidebarLayout()) return
				requestAnimationFrame(() => {
					sidebar.classList.toggle('collapsed')
					sidebarToggle.classList.toggle('collapsed')
					localStorage.setItem(
						'sidebarCollapsed',
						String(sidebar.classList.contains('collapsed'))
					)
				})
			})
		}

		hamburgerBtn?.addEventListener('click', toggleMobileSidebar)
		sidebarOverlay?.addEventListener('click', toggleMobileSidebar)

		document
			.getElementById('headerBalanceWrapper')
			?.addEventListener('click', () => activatePage('balance'))

		let resizeTimer
		window.addEventListener('resize', () => {
			clearTimeout(resizeTimer)
			resizeTimer = setTimeout(() => {
				const sb = document.getElementById('sidebar')
				const st = document.getElementById('sidebarToggle')
				if (!sb || !st) return
				if (window.innerWidth > 768) {
					closeMobileSidebar()
					const collapsed = localStorage.getItem('sidebarCollapsed') === 'true'
					if (collapsed) {
						sb.classList.add('collapsed')
						st.classList.add('collapsed')
					} else {
						sb.classList.remove('collapsed')
						st.classList.remove('collapsed')
					}
				} else {
					sb.classList.remove('collapsed')
					st.classList.remove('collapsed')
				}
			}, 250)
		})
	}

	function syncDatabaseThreeWayToggleVisual() {
		const value = dbState.contentType
		const run = () => {
			const sync = window.syncThreeWayToggleState
			if (typeof sync === 'function') {
				sync('ContentType', value)
			}
			if (typeof window.initThreeWayToggleWidths === 'function') {
				window.initThreeWayToggleWidths()
			}
		}
		requestAnimationFrame(() => {
			requestAnimationFrame(run)
		})
	}

	function activatePage(page, options = {}) {
		document
			.querySelectorAll('.page-content')
			.forEach((el) => el.classList.remove('active'))
		document.getElementById(page)?.classList.add('active')
		document
			.querySelectorAll('.sidebar .nav-link')
			.forEach((link) =>
				link.classList.toggle('active', link.dataset.page === page)
			)
		document.getElementById('sidebar')?.classList.remove('open')
		document.getElementById('sidebarOverlay')?.classList.remove('active')
		document.getElementById('hamburgerBtn')?.classList.remove('open')
		document.body.classList.remove('sidebar-open')
		if (!options.fromGuide) hideGuide()
		queueChartRefresh()
		if (page === 'database') {
			applyDatabaseFilters(false)
			syncDatabaseThreeWayToggleVisual()
		}
	}

	function initAnalyticsTabs() {
		document.querySelectorAll('.analytics-tab-btn').forEach((btn) => {
			btn.addEventListener('click', (e) => {
				e.preventDefault()
				document
					.querySelectorAll('.analytics-tab-btn')
					.forEach((b) => b.classList.remove('active', 'analytics-tab-active'))
				btn.classList.add('active', 'analytics-tab-active')
				document
					.querySelectorAll('.analytics-tab-content > .tab-pane')
					.forEach((pane) => pane.classList.remove('show', 'active'))
				document
					.querySelector(btn.dataset.bsTarget)
					?.classList.add('show', 'active')
				/* Программный клик из showGuideStep: не закрываем гид и не восстанавливаем свёрнутое меню */
				if (e.isTrusted) hideGuide()
				queueChartRefresh()
			})
		})
	}

	function initStreamTabs() {
		document.querySelectorAll('#responseTabs .tab-filter').forEach((btn) => {
			btn.addEventListener('click', (e) => {
				document
					.querySelectorAll('#responseTabs .tab-filter')
					.forEach((b) => b.classList.remove('active'))
				btn.classList.add('active')
				document
					.querySelectorAll('#responseTabsContent > .tab-pane')
					.forEach((pane) => pane.classList.remove('show', 'active'))
				const targetPane = document.querySelector(btn.dataset.bsTarget)
				targetPane?.classList.add('show', 'active')
				applyStreamFilter(targetPane)
				if (e.isTrusted) hideGuide()
			})
		})
		document.getElementById('stream-all-tab')?.classList.add('active')
	}

	function initDemoPlatformDropdowns() {
		document.querySelectorAll('.platform-dropdown').forEach((dropdown) => {
			if (dropdown.dataset.demoPlatformInited === '1') return
			dropdown.dataset.demoPlatformInited = '1'
			const button = dropdown.querySelector('.platform-dropdown-button')
			const menu = dropdown.querySelector('.platform-dropdown-menu')
			const options = dropdown.querySelectorAll('.platform-dropdown-option')
			const selectedText = dropdown.querySelector('.dropdown-selected-text')
			if (!button || !menu || !selectedText) return

			button.addEventListener('click', (e) => {
				e.stopPropagation()
				e.preventDefault()
				const isOpen = menu.classList.contains('open')
				document
					.querySelectorAll('.platform-dropdown-menu.open')
					.forEach((m) => {
						if (m !== menu) {
							m.classList.remove('open')
							const otherButton = m
								.closest('.platform-dropdown')
								?.querySelector('.platform-dropdown-button')
							otherButton?.setAttribute('aria-expanded', 'false')
						}
					})
				if (isOpen) {
					menu.classList.remove('open')
					button.setAttribute('aria-expanded', 'false')
				} else {
					menu.classList.add('open')
					button.setAttribute('aria-expanded', 'true')
				}
			})

			options.forEach((option) => {
				option.addEventListener('click', (e) => {
					e.stopPropagation()
					const tab = option.getAttribute('data-tab')
					const name = option.getAttribute('data-name')
					options.forEach((opt) => opt.classList.remove('active'))
					option.classList.add('active')
					if (name) selectedText.textContent = name
					menu.classList.remove('open')
					button.setAttribute('aria-expanded', 'false')
					const pane = tab ? document.getElementById(tab) : null
					if (pane) applyStreamFilter(pane)
				})
			})
		})

		if (!window._demoPlatformDropdownDoc) {
			window._demoPlatformDropdownDoc = true
			document.addEventListener('click', (e) => {
				if (!e.target.closest('.platform-dropdown')) {
					document
						.querySelectorAll('.platform-dropdown-menu.open')
						.forEach((menu) => {
							menu.classList.remove('open')
							const btn = menu
								.closest('.platform-dropdown')
								?.querySelector('.platform-dropdown-button')
							btn?.setAttribute('aria-expanded', 'false')
						})
				}
			})
		}
	}

	function initDemoTonalityDropdowns() {
		document.querySelectorAll('.tonality-dropdown').forEach((dropdown) => {
			if (dropdown.dataset.demoTonalityInited === '1') return
			dropdown.dataset.demoTonalityInited = '1'
			const button = dropdown.querySelector('.tonality-dropdown-button')
			const menu = dropdown.querySelector('.tonality-dropdown-menu')
			const options = dropdown.querySelectorAll('.tonality-dropdown-option')
			const selectedText = dropdown.querySelector('.dropdown-selected-text')
			if (!button || !menu || !selectedText) return

			button.addEventListener('click', (e) => {
				e.stopPropagation()
				const isOpen = menu.classList.contains('open')
				document
					.querySelectorAll('.tonality-dropdown-menu.open')
					.forEach((m) => {
						if (m !== menu) {
							m.classList.remove('open')
							const otherButton = m
								.closest('.tonality-dropdown')
								?.querySelector('.tonality-dropdown-button')
							otherButton?.setAttribute('aria-expanded', 'false')
						}
					})
				if (isOpen) {
					menu.classList.remove('open')
					button.setAttribute('aria-expanded', 'false')
				} else {
					menu.classList.add('open')
					button.setAttribute('aria-expanded', 'true')
				}
			})

			options.forEach((option) => {
				option.addEventListener('click', (e) => {
					e.stopPropagation()
					const tab = option.getAttribute('data-tab')
					const name = option.getAttribute('data-name')
					options.forEach((opt) => opt.classList.remove('active'))
					option.classList.add('active')
					if (name) selectedText.textContent = name
					menu.classList.remove('open')
					button.setAttribute('aria-expanded', 'false')
					const pane = tab ? document.getElementById(tab) : null
					if (pane) applyStreamFilter(pane)
				})
			})
		})

		if (!window._demoTonalityDropdownDoc) {
			window._demoTonalityDropdownDoc = true
			document.addEventListener('click', (e) => {
				if (!e.target.closest('.tonality-dropdown')) {
					document
						.querySelectorAll('.tonality-dropdown-menu.open')
						.forEach((menu) => {
							menu.classList.remove('open')
							const btn = menu
								.closest('.tonality-dropdown')
								?.querySelector('.tonality-dropdown-button')
							btn?.setAttribute('aria-expanded', 'false')
						})
				}
			})
		}
	}

	function setupAnimatedSearch(cfg) {
		const toggle = document.getElementById(cfg.toggle)
		const container = document.getElementById(cfg.container)
		const input = document.getElementById(cfg.input)
		const clearBtn = document.getElementById(cfg.clear)
		const pane = document.getElementById(cfg.tabPane)
		if (!toggle || !container || !input || !clearBtn || !pane) return

		const hideClear = () => {
			clearBtn.style.opacity = '0'
			clearBtn.style.visibility = 'hidden'
			clearBtn.style.pointerEvents = 'none'
		}
		const showClear = () => {
			clearBtn.style.opacity = '1'
			clearBtn.style.visibility = 'visible'
			clearBtn.style.pointerEvents = 'all'
		}

		function toggleExpand() {
			const isExpanded = container.getAttribute('data-expanded') === 'true'
			if (isExpanded) {
				container.setAttribute('data-expanded', 'false')
				input.value = ''
				hideClear()
				applyStreamFilter(pane)
			} else {
				container.setAttribute('data-expanded', 'true')
				setTimeout(() => input.focus(), 400)
			}
		}

		toggle.addEventListener('click', (e) => {
			e.stopPropagation()
			toggleExpand()
		})
		container.addEventListener('click', (e) => {
			if (
				e.target.tagName === 'INPUT' ||
				e.target.closest('.animated-search-clear') ||
				e.target.closest('.search-icon') ||
				e.target.id === cfg.toggle
			) {
				return
			}
			toggleExpand()
		})
		input.addEventListener('input', () => {
			if (input.value.trim().length > 0) showClear()
			else hideClear()
			applyStreamFilter(pane)
		})
		clearBtn.addEventListener('click', (e) => {
			e.stopPropagation()
			input.value = ''
			hideClear()
			applyStreamFilter(pane)
			input.focus()
		})
	}

	const streamAnimatedSearchConfigs = [
		{
			toggle: 'toggleSearchAll',
			container: 'searchContainerAll',
			input: 'searchInputAll',
			clear: 'clearSearchAll',
			tabPane: 'all',
		},
		{
			toggle: 'toggleSearch',
			container: 'searchContainer',
			input: 'searchInput',
			clear: 'clearSearch',
			tabPane: 'comments',
		},
		{
			toggle: 'toggleSearchReviews',
			container: 'searchContainerReviews',
			input: 'searchInputReviews',
			clear: 'clearSearchReviews',
			tabPane: 'reviews',
		},
		{
			toggle: 'toggleSearchComplaints',
			container: 'searchContainerComplaints',
			input: 'searchInputComplaints',
			clear: 'clearSearchComplaints',
			tabPane: 'complaints',
		},
	]

	function initStreamSearch() {
		window.__demoApplyStreamFilter = applyStreamFilter
		initDemoPlatformDropdowns()
		initDemoTonalityDropdowns()
		streamAnimatedSearchConfigs.forEach(setupAnimatedSearch)
		document
			.querySelectorAll('#responseTabsContent .status-checkbox-input')
			.forEach((el) => {
				el.addEventListener('change', () =>
					applyStreamFilter(el.closest('.tab-pane'))
				)
			})
		document
			.querySelectorAll('#responseTabsContent .sort-toggle-input')
			.forEach((input) => {
				input.addEventListener('change', () =>
					applyStreamFilter(input.closest('.tab-pane'))
				)
			})
		document
			.querySelectorAll('#responseTabsContent .tab-pane')
			.forEach((pane) => applyStreamFilter(pane))
	}

	function getStreamSortOrder(root) {
		const input = root.querySelector('.sort-toggle-input')
		if (!input) return 'desc'
		const left = input.dataset.leftValue || 'desc'
		const right = input.dataset.rightValue || 'asc'
		return input.checked ? right : left
	}

	function sortStreamListItems(root) {
		const ul = root.querySelector('ul.list-group')
		if (!ul) return
		const order = getStreamSortOrder(root)
		const items = [...ul.querySelectorAll(':scope > li.list-group-item')]
		if (items.length < 2) return
		items.sort((a, b) => {
			const ta = Number(a.getAttribute('data-stream-sort-ts') || 0)
			const tb = Number(b.getAttribute('data-stream-sort-ts') || 0)
			if (order === 'asc') return ta - tb
			return tb - ta
		})
		items.forEach((li) => ul.appendChild(li))
	}

	function applyStreamFilter(root) {
		if (!root) return
		sortStreamListItems(root)
		const query = (root.querySelector('.demo-stream-search')?.value || '')
			.toLowerCase()
			.trim()

		let platform = ''
		const platOpt = root.querySelector(
			'.platform-dropdown-wrapper .platform-dropdown-option.active'
		)
		if (platOpt) platform = platOpt.getAttribute('data-platform') || ''
		else platform = root.querySelector('[data-platform-filter]')?.value || ''

		let toneFilter = ''
		const toneOpt = root.querySelector(
			'.tonality-dropdown-wrapper .tonality-dropdown-option.active'
		)
		if (toneOpt) {
			const t = toneOpt.getAttribute('data-tonality')
			if (t && t !== 'all') toneFilter = t
		} else {
			toneFilter = root.querySelector('[data-tonality-filter]')?.value || ''
		}

		let activeComplaintStatuses = []
		if (root.id === 'complaints') {
			const statusChecked = root.querySelectorAll(
				'.status-checkbox-input:checked'
			)
			if (statusChecked.length) {
				activeComplaintStatuses = [...statusChecked].map((el) => {
					const s = el.dataset.status
					if (s === 'in_work') return 'inwork'
					if (s === 'approval') return 'approval'
					return s
				})
			} else {
				activeComplaintStatuses = [
					...root.querySelectorAll('[data-complaint-status-filter]'),
				]
					.filter((el) => el.checked)
					.map((el) => el.dataset.complaintStatusFilter)
			}
		}

		root.querySelectorAll('.list-group-item').forEach((card) => {
			const text = card.innerText.toLowerCase()
			const matchesQuery = !query || text.includes(query)
			const matchesPlatform = !platform || card.dataset.platform === platform
			const toneValue = Number(card.dataset.tonality || 0)
			const toneGroup =
				toneValue >= 8 ? 'positive'
				: toneValue >= 6 ? 'neutral'
				: 'negative'
			const matchesTone = !toneFilter || toneGroup === toneFilter

			let matchesComplaintStatus = true
			if (root.id === 'complaints') {
				const status = card.dataset.complaintStatus || 'approval'
				matchesComplaintStatus =
					activeComplaintStatuses.length ?
						activeComplaintStatuses.includes(status)
					:	true
			}

			card.classList.toggle(
				'demo-hidden',
				!(
					matchesQuery &&
					matchesPlatform &&
					matchesTone &&
					matchesComplaintStatus
				)
			)
		})
	}

	function initActionButtons() {
		window.toggleEditForm = (id) =>
			togglePair(`response-text-${id}`, `edit-container-${id}`)
		window.cancelEdit = (id) =>
			togglePair(`edit-container-${id}`, `response-text-${id}`)
		window.saveEdit = (id) => {
			const textarea = document.getElementById(`edit-textarea-${id}`)
			const textEl = document.querySelector(
				`#response-text-${id} .text-content-inner`
			)
			if (textarea && textEl) textEl.textContent = textarea.value
			cancelEdit(id)
			toast('Ответ обновлён', 'Изменение сохранено только внутри демо-сессии.')
		}
		window.approveResponse = (id, btn) => {
			markCard(btn, 'demo-approved')
			disableActionGroup(btn.closest('.btn-group'), 'Подтверждено')
			toast(
				'Ответ подтвержден',
				'В боевом кабинете здесь ушла бы публикация. В демо ничего не отправляется.'
			)
			decrementPending()
		}
		window.rejectResponse = (id, btn) => {
			markCard(btn, 'demo-rejected')
			disableActionGroup(btn.closest('.btn-group'), 'Отклонено')
			toast(
				'Ответ отклонён',
				'Статус применён локально и сбросится после перезагрузки.'
			)
			decrementPending()
		}
		window.toggleEditComplaint = (id) =>
			togglePair(
				`complaint-text-display-${id}`,
				`complaint-edit-container-${id}`
			)
		window.cancelComplaintEdit = (id) =>
			togglePair(
				`complaint-edit-container-${id}`,
				`complaint-text-display-${id}`
			)
		window.saveComplaintEdit = (id) => {
			const textarea = document.getElementById(`complaint-textarea-${id}`)
			const display = document.getElementById(`complaint-text-display-${id}`)
			if (textarea && display) display.textContent = textarea.value
			cancelComplaintEdit(id)
			toast('Жалоба обновлена', 'Текст жалобы изменён только в браузере.')
		}
		window.complainResponse = (id, btn) => {
			document
				.getElementById(`complaint-text-block-${id}`)
				?.classList.remove('d-none')
			const display = document.getElementById(`complaint-text-display-${id}`)
			if (display && !display.textContent.trim())
				display.textContent =
					'Система сформировала текст жалобы по шаблону. Его можно отредактировать перед отправкой.'
			document
				.getElementById(`edit-complaint-btn-${id}`)
				?.classList.remove('d-none')
			document
				.getElementById(`send-report-btn-${id}`)
				?.classList.remove('d-none')
			btn?.classList.add('d-none')
			toast(
				'Жалоба сформирована',
				'Следующий шаг — отредактировать или отправить её. Всё ещё только локально.'
			)
		}
		window.sendReport = (id, btn) => {
			markCard(btn, 'demo-sent')
			disableActionGroup(
				document.getElementById(`complaint-buttons-${id}`),
				'В работе'
			)
			toast(
				'Жалоба отправлена',
				'В демо это имитация отправки. Реальная площадка не вызывается.'
			)
			decrementPending()
		}
		window.rejectComplaint = (id, btn) => {
			markCard(btn, 'demo-rejected')
			disableActionGroup(
				document.getElementById(`complaint-buttons-${id}`),
				'Отклонено'
			)
			toast(
				'Жалоба отклонена',
				'Карточка осталась только как визуальный статус внутри демо.'
			)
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
		setText(
			'#all-badge',
			document.querySelectorAll('#all .list-group-item').length
		)
		setText(
			'#comments-badge',
			document.querySelectorAll('#comments .list-group-item').length
		)
		setText(
			'#reviews-badge',
			document.querySelectorAll('#reviews .list-group-item').length
		)
		setText(
			'#complaints-badge',
			document.querySelectorAll('#complaints .list-group-item').length
		)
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
			toast(
				'Тема переключена',
				'В демо-сессии тема меняется мгновенно и без обращения к серверу.'
			)
		})
	}

	function initSettingsModal() {
		/* Шаблон service_item.html вызывает onclick="toggleService(...)" — в боевом кабинете это из client_billing/settings.js; в демо скрипт не подключается */
		window.toggleService = function (serviceName) {
			const serviceItem = document.querySelector(
				`#settingsModal [data-service="${serviceName}"]`
			)
			if (!serviceItem) return
			serviceItem.classList.toggle('expanded')
		}

		const modalEl = document.getElementById('settingsModal')
		if (!modalEl || !window.bootstrap) return

		// Держим модалку в body, чтобы backdrop не перекрывал контент модального окна.
		if (modalEl.parentNode !== document.body) {
			document.body.appendChild(modalEl)
		}

		const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl)

		document
			.querySelectorAll('[data-bs-target="#settingsModal"]')
			.forEach((btn) => {
				btn.addEventListener('click', (e) => {
					e.preventDefault()
					hideGuide()
					modal.show()
				})
			})

		modalEl.addEventListener('show.bs.modal', () => {
			hideGuide()
			document.body.classList.add('modal-demo-open')
		})

		modalEl.addEventListener('hidden.bs.modal', () => {
			document.body.classList.remove('modal-demo-open')
		})
	}

	function initCharts() {
		renderCharts()
		window.addEventListener('resize', () => queueChartRefresh())
	}

	function queueChartRefresh(forceRebuild = false) {
		window.clearTimeout(window.__demoChartRefresh)
		window.__demoChartRefresh = window.setTimeout(
			() => renderCharts(forceRebuild),
			120
		)
	}

	function renderCharts(forceRebuild = false) {
		const specs = [
			{
				id: 'socialTonalityChart',
				type: 'doughnut',
				labels: ['Позитив', 'Нейтрал', 'Негатив'],
				data: [4, 52, 44],
				legend: true,
			},
			{
				id: 'reviewsTonalityChart',
				type: 'doughnut',
				labels: ['Позитив', 'Нейтрал', 'Негатив'],
				data: [9, 90, 1],
				legend: true,
			},
			{
				id: 'ratingDynamicsChart',
				type: 'line',
				labels: ['03.04', '04.04', '05.04', '06.04', '07.04', '08.04'],
				data: [4.0, 4.2, 4.1, 4.4, 4.7, 5.0],
				legend: false,
			},
			{
				id: 'crossTonalityChart',
				type: 'line',
				labels: ['03.04', '04.04', '05.04', '06.04', '07.04', '08.04'],
				datasets: [
					{
						label: 'Соцсети - Позитив',
						data: [12, 15, 14, 18, 21, 24],
						borderColor: '#28a745',
						backgroundColor: 'rgba(40, 167, 69, 0.10)',
					},
					{
						label: 'Отзывы - Позитив',
						data: [6, 8, 7, 9, 11, 13],
						borderColor: '#20c997',
						backgroundColor: 'rgba(32, 201, 151, 0.10)',
					},
					{
						label: 'Соцсети - Негатив',
						data: [9, 8, 10, 7, 6, 5],
						borderColor: '#dc3545',
						backgroundColor: 'rgba(220, 53, 69, 0.10)',
					},
					{
						label: 'Отзывы - Негатив',
						data: [4, 5, 4, 3, 2, 2],
						borderColor: '#fd7e14',
						backgroundColor: 'rgba(253, 126, 20, 0.10)',
					},
				],
				legend: true,
			},
			{
				id: 'crossEngagementChart',
				type: 'line',
				labels: ['03.04', '04.04', '05.04', '06.04', '07.04', '08.04'],
				datasets: [
					{
						label: 'Отклик на тему',
						data: [15, 19, 16, 24, 28, 31],
						borderColor: '#5a84f0',
						backgroundColor: 'rgba(90, 132, 240, 0.14)',
					},
					{
						label: 'Повторяющиеся проблемы',
						data: [10, 9, 11, 8, 7, 6],
						borderColor: '#e94b63',
						backgroundColor: 'rgba(233, 75, 99, 0.14)',
					},
				],
				legend: true,
			},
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
			barBackground: [
				'rgba(45,165,110,.75)',
				'rgba(103,120,150,.75)',
				'rgba(217,79,103,.75)',
			],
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
			labels: {
				color: palette.text,
				boxWidth: 12,
				boxHeight: 12,
				usePointStyle: true,
			},
		}

		if (spec.type === 'line') {
			const datasets = spec.datasets || [
				{
					data: spec.data,
					label: spec.label || 'Рейтинг',
					borderColor: palette.lineBorder,
					backgroundColor: palette.lineBackground,
					pointBackgroundColor: palette.lineBorder,
					pointBorderColor: palette.lineBorder,
					borderWidth: 2,
					fill: false,
					tension: 0.35,
				},
			]

			const normalizedDatasets = datasets.map((dataset, index) => ({
				fill: false,
				tension: 0.35,
				borderWidth: 2,
				pointRadius: 3,
				pointHoverRadius: 4,
				pointBackgroundColor:
					dataset.borderColor ||
					palette.barBorder[index % palette.barBorder.length],
				pointBorderColor:
					dataset.borderColor ||
					palette.barBorder[index % palette.barBorder.length],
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
					plugins: {
						legend: commonLegend,
						tooltip: { enabled: true, mode: 'index', intersect: false },
					},
					interaction: { mode: 'nearest', axis: 'x', intersect: false },
					scales: {
						x: {
							ticks: { color: palette.muted },
							grid: { color: palette.grid },
							title:
								spec.xTitle ?
									{ display: true, text: spec.xTitle, color: palette.muted }
								:	undefined,
						},
						y: {
							ticks: { color: palette.muted },
							grid: { color: palette.grid },
							beginAtZero: spec.beginAtZero !== false,
							title:
								spec.yTitle ?
									{ display: true, text: spec.yTitle, color: palette.muted }
								:	undefined,
						},
					},
				},
			}
		}

		if (spec.type === 'bar') {
			return {
				type: 'bar',
				data: {
					labels: spec.labels,
					datasets: [
						{
							data: spec.data,
							label: 'Количество',
							backgroundColor: palette.barBackground,
							borderColor: palette.barBorder,
							borderWidth: 1.5,
							borderRadius: 8,
						},
					],
				},
				options: {
					responsive: true,
					maintainAspectRatio: false,
					plugins: { legend: commonLegend, tooltip: { enabled: true } },
					scales: {
						x: {
							ticks: { color: palette.muted },
							grid: { color: palette.grid },
						},
						y: {
							ticks: { color: palette.muted },
							grid: { color: palette.grid },
						},
					},
				},
			}
		}

		return {
			type: spec.type,
			data: {
				labels: spec.labels,
				datasets: [
					{
						data: spec.data,
						label: 'Значения',
						backgroundColor: palette.series,
						borderColor:
							document.body.dataset.theme === 'dark' ? '#2a3240' : '#ffffff',
						borderWidth: 2,
						hoverOffset: 6,
					},
				],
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
		document
			.querySelectorAll(
				'.analytics-draggable, .social-analytics-grid, .reviews-analytics-grid, .cross-grid'
			)
			.forEach((container) => {
				new Sortable(container, {
					animation: 150,
					draggable: '.analytics-card, .col-md-3, .col-md-6, .col-md-4',
					onStart: () => container.classList.add('drag-active'),
					onEnd: () => {
						container.classList.remove('drag-active')
						toast(
							'Порядок аналитики обновлен',
							'Перестановка карточек сохраняется только до обновления страницы.'
						)
						queueChartRefresh()
					},
				})
			})
	}

	function initBalanceFilters() {
		const form = document.getElementById('balanceFiltersForm')
		const button = document.getElementById('applyFiltersBtn')
		if (form) {
			form.querySelectorAll('input, select').forEach((input) =>
				input.addEventListener('input', () => {
					if (button) button.disabled = false
				})
			)
			form.addEventListener('submit', (e) => {
				e.preventDefault()
				if (button) button.disabled = true
				toast(
					'Фильтры применены',
					'В демо фильтрация баланса имитируется без перезагрузки.'
				)
			})
			form.querySelector('a.btn-secondary')?.addEventListener('click', (e) => {
				e.preventDefault()
				form.reset()
				if (button) button.disabled = true
				toast(
					'Фильтры сброшены',
					'История операций возвращена в исходное демо-состояние.'
				)
			})
		}
		document.querySelectorAll('.settings-save-filter').forEach((btn) => {
			btn.disabled = false
			btn.addEventListener('click', () =>
				toast(
					'Настройки сохранены',
					'Сохранение выполнено локально и сбросится после перезагрузки.'
				)
			)
		})
		document.getElementById('botToggle')?.addEventListener('change', (e) => {
			toast(
				'Экстренная остановка',
				e.target.checked ?
					'В демо аварийка включена. Новые события продолжат симулироваться только в интерфейсе.'
				:	'В демо аварийка выключена. Реальные процессы не запускались.'
			)
		})
	}

	function updateDatabaseSearchByOptions() {
		const sel = document.getElementById('databaseSearchBy')
		if (!sel) return
		const t = dbState.contentType
		const allowedByType = {
			comments: ['keyword', 'username', 'post_text', 'comment_text'],
			reviews: ['keyword', 'username', 'post_text', 'review_text'],
			complaints: ['keyword', 'username', 'review_text', 'report_text'],
		}
		const allowed = allowedByType[t] || ['keyword', 'username']
		let firstAllowed = ''
		;[...sel.options].forEach((opt) => {
			const v = opt.value
			const show = allowed.includes(v)
			opt.hidden = !show
			if (show && !firstAllowed) firstAllowed = v
		})
		if (!allowed.includes(sel.value)) {
			sel.value = firstAllowed || 'keyword'
		}
		dbState.searchBy = sel.value
	}

	window.demoSwitchDatabaseContent = function (value) {
		dbState.contentType = value
		dbState.page = 1
		updateDatabaseSearchByOptions()
		applyDatabaseFilters(false)
		if (typeof window.initThreeWayToggleWidths === 'function') {
			setTimeout(() => window.initThreeWayToggleWidths(), 50)
		}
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

		// По умолчанию в разделе "База" всегда стартуем с вкладки "Комментарии".
		dbState.contentType = 'comments'

		updateDatabaseSearchByOptions()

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
			toast(
				'Поиск очищен',
				'Показаны все записи, попадающие в текущий набор фильтров.'
			)
		})

		filterToggle?.addEventListener('click', () => {
			filterPanel?.classList.toggle('d-none')
			filterToggle.classList.toggle('active')
		})

		applyFiltersBtn?.addEventListener('click', () => {
			dbState.platform =
				document.getElementById('databasePlatformFilter')?.value || ''
			dbState.tone = document.getElementById('databaseToneFilter')?.value || ''
			dbState.status =
				document.getElementById('databaseStatusFilter')?.value || ''
			dbState.page = 1
			applyDatabaseFilters(true)
			toast(
				'Фильтры базы применены',
				'Отбор записей выполнен локально по текущему демо-набору.'
			)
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
			toast(
				'Фильтры базы сброшены',
				'Вернули исходный набор записей для демонстрации.'
			)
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

		document
			.getElementById('databasePagination')
			?.addEventListener('click', (event) => {
				const btn = event.target.closest('[data-page]')
				if (!btn) return
				dbState.page = Number(btn.dataset.page) || 1
				applyDatabaseFilters(false)
			})

		applyDatabaseFilters(false)
		syncDatabaseThreeWayToggleVisual()
	}

	function applyDatabaseFilters(withToast = false) {
		const desktopRows = [...document.querySelectorAll('.desktop-only tbody tr')]
		const mobileCards = [...document.querySelectorAll('.mobile-card')]
		const pairs = desktopRows.map((row, index) => ({
			row,
			card: mobileCards[index] || null,
		}))
		const filtered = pairs.filter((pair) => matchesDatabaseFilters(pair.row))
		const totalPages = Math.max(
			1,
			Math.ceil(filtered.length / dbState.pageSize)
		)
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
		if (withToast)
			toast(
				'База обновлена',
				`Показано ${Math.min(filtered.length, dbState.pageSize)} записей на странице ${dbState.page}.`
			)
	}

	function matchesDatabaseFilters(row) {
		const category = row.dataset.category || ''
		if (dbState.contentType === 'comments' && category !== 'comment')
			return false
		if (dbState.contentType === 'reviews' && category !== 'review') return false
		if (dbState.contentType === 'complaints' && category !== 'complaint')
			return false

		const platform = row.dataset.platform || ''
		if (dbState.platform && platform !== dbState.platform) return false

		const tone = Number(row.dataset.tonality || 0)
		const toneGroup =
			tone >= 8 ? 'positive'
			: tone >= 6 ? 'neutral'
			: 'negative'
		if (dbState.tone && toneGroup !== dbState.tone) return false

		const status = (row.dataset.status || '').toLowerCase()
		if (dbState.status && !status.includes(dbState.status.toLowerCase()))
			return false

		const query = dbState.query
		if (!query) return true

		const sb = dbState.searchBy
		if (sb === 'username') {
			return (row.querySelector('[data-username]')?.innerText || '')
				.toLowerCase()
				.includes(query)
		}
		if (sb === 'post_text') {
			return (row.querySelector('[data-post-text]')?.innerText || '')
				.toLowerCase()
				.includes(query)
		}
		if (sb === 'comment_text') {
			return (row.querySelector('[data-comment-text]')?.innerText || '')
				.toLowerCase()
				.includes(query)
		}
		if (sb === 'review_text') {
			return (row.querySelector('[data-comment-text]')?.innerText || '')
				.toLowerCase()
				.includes(query)
		}
		if (sb === 'report_text') {
			return (row.querySelector('[data-comment-text]')?.innerText || '')
				.toLowerCase()
				.includes(query)
		}

		const haystack = [
			row.querySelector('[data-username]')?.innerText || '',
			row.querySelector('[data-post-text]')?.innerText || '',
			row.querySelector('[data-comment-text]')?.innerText || '',
			row.querySelector('[data-response-text]')?.innerText || '',
			row.innerText || '',
		]
			.join(' ')
			.toLowerCase()

		return haystack.includes(query)
	}

	function updateDatabasePagination(totalItems, totalPages, start, end) {
		const info = document.getElementById('databasePaginationInfo')
		const prevBtn = document.getElementById('databasePrevBtn')
		const nextBtn = document.getElementById('databaseNextBtn')
		const right = document.querySelector('#databasePagination .right')
		if (info)
			info.textContent = `Показано ${totalItems === 0 ? 0 : dbState.page} из ${totalPages}`
		if (prevBtn) prevBtn.disabled = dbState.page <= 1
		if (nextBtn)
			nextBtn.disabled = dbState.page >= totalPages || totalItems === 0

		if (right && prevBtn && nextBtn) {
			right.querySelectorAll('[data-page]').forEach((el) => el.remove())
			for (let page = 1; page <= totalPages; page += 1) {
				const pageBtn = document.createElement('button')
				pageBtn.type = 'button'
				pageBtn.dataset.page = String(page)
				pageBtn.className = `btn btn-sm ${page === dbState.page ? 'btn-success' : 'btn-light'}`
				pageBtn.textContent = String(page)
				right.insertBefore(pageBtn, nextBtn)
			}
		}

		document
			.querySelectorAll('#databasePagination [data-page]')
			.forEach((btn) => {
				const pageNum = Number(btn.dataset.page) || 1
				btn.classList.toggle('btn-success', pageNum === dbState.page)
				btn.classList.toggle('btn-light', pageNum !== dbState.page)
				btn.disabled = pageNum > totalPages
			})
	}

	function initExport() {
		document.getElementById('exportDbBtn')?.addEventListener('click', () => {
			const rows = [
				[
					'Дата публикации',
					'Дата обработки',
					'Платформа',
					'Имя пользователя',
					'Адрес точки',
					'Отзыв',
					'Ответ бота',
					'Тональность',
					'Статус',
				],
			]
			document
				.querySelectorAll('.desktop-only tbody tr:not(.demo-hidden)')
				.forEach((tr) =>
					rows.push(
						[...tr.querySelectorAll('td')].map((td) =>
							td.innerText.replace(/\s+/g, ' ').trim()
						)
					)
				)
			const csv = rows
				.map((r) =>
					r
						.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`)
						.join(';')
				)
				.join('\n')
			const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
			const link = document.createElement('a')
			link.href = URL.createObjectURL(blob)
			link.download = 'ego-demo-export.csv'
			link.click()
			URL.revokeObjectURL(link.href)
			toast(
				'Выгрузка готова',
				'Файл сформирован из текущей видимой выборки и скачан локально.'
			)
		})
	}

	function initFakeControls() {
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
					wrap
						?.querySelectorAll('.seg')
						.forEach((b) => b.classList.remove('active'))
					btn.classList.add('active')
				})
			}
		})
		document
			.querySelectorAll('.btn-paid, .btn-success.btn-sm, .btn-danger.btn-sm')
			.forEach((btn) => {
				if (
					!btn.id &&
					!btn.dataset.boundDemoAction &&
					!btn.closest('#databasePagination')
				) {
					btn.dataset.boundDemoAction = '1'
					btn.addEventListener('click', () => {
						if (btn.closest('.guide-actions')) return
						if (btn.closest('#database')) return
						if (btn.closest('#balance')) return
						if (btn.closest('.btn-group')) return
						toast(
							'Демо-действие',
							'Кнопка отработала локально. Это имитация боевого сценария без обращения к серверу.'
						)
					})
				}
			})
		document.querySelectorAll('[data-demo-cross-action]').forEach((btn) => {
			btn.addEventListener('click', () => {
				toast(
					'Демо кабинет',
					'Отчеты в этом разделе не строятся. Показана демонстрационная логика.'
				)
			})
		})
	}

	function expandSidebarForGuide() {
		if (window.innerWidth <= 768) return
		const sidebar = document.getElementById('sidebar')
		const sidebarToggle = document.getElementById('sidebarToggle')
		if (!sidebar || !sidebarToggle) return
		if (!sidebar.classList.contains('collapsed')) return
		if (guideSidebarRestoreCollapsed === null) {
			guideSidebarRestoreCollapsed = true
		}
		sidebar.classList.remove('collapsed')
		sidebarToggle.classList.remove('collapsed')
		localStorage.setItem('sidebarCollapsed', 'false')
	}

	function restoreSidebarAfterGuide() {
		if (guideSidebarRestoreCollapsed !== true) {
			guideSidebarRestoreCollapsed = null
			return
		}
		if (window.innerWidth <= 768) {
			guideSidebarRestoreCollapsed = null
			return
		}
		const sidebar = document.getElementById('sidebar')
		const sidebarToggle = document.getElementById('sidebarToggle')
		sidebar?.classList.add('collapsed')
		sidebarToggle?.classList.add('collapsed')
		localStorage.setItem('sidebarCollapsed', 'true')
		guideSidebarRestoreCollapsed = null
	}

	function initFloatingControls() {
		document.getElementById('toggleGuideBtn')?.addEventListener('click', () => {
			guideEnabled = !guideEnabled
			document.getElementById('toggleGuideBtn').innerHTML =
				`<i class="bi bi-magic"></i> Подсказки: ${guideEnabled ? 'ВКЛ' : 'ВЫКЛ'}`
			if (guideEnabled) showGuideStep(guideIndex)
			else hideGuide()
		})
		document
			.getElementById('resetDemoBtn')
			?.addEventListener('click', () => window.location.reload())
	}

	function initGuide() {
		document.getElementById('guideStepTotal').textContent = GUIDE_STEPS.length
		document.getElementById('guideNextBtn').addEventListener('click', nextGuide)
		document.getElementById('guidePrevBtn').addEventListener('click', prevGuide)
		document.getElementById('guideSkipBtn').addEventListener('click', () => {
			guideEnabled = false
			document.getElementById('toggleGuideBtn').innerHTML =
				'<i class="bi bi-magic"></i> Подсказки: ВЫКЛ'
			hideGuide()
		})
		showGuideStep(0)
	}

	function prevGuide() {
		if (guideIndex <= 0) return
		guideIndex -= 1
		showGuideStep(guideIndex)
	}

	function nextGuide() {
		guideIndex += 1
		if (guideIndex >= GUIDE_STEPS.length) {
			hideGuide()
			toast(
				'Экскурсия завершена',
				'Теперь можно свободно переключаться по кабинету и играть с демо без подсказок.'
			)
			return
		}
		showGuideStep(guideIndex)
	}

	function showGuideStep(index) {
		if (!guideEnabled) return
		const step = GUIDE_STEPS[index]
		if (!step) return
		expandSidebarForGuide()
		activatePage(step.page, { fromGuide: true })
		if (step.analyticsTab) {
			document.querySelector(step.analyticsTab)?.click()
		}
		if (step.streamTab) {
			document.querySelector(step.streamTab)?.click()
		}
		if (step.openSettings) openSettingsModal()
		else closeSettingsModal()
		requestAnimationFrame(() =>
			requestAnimationFrame(() => {
				document
					.querySelectorAll('.guide-highlight')
					.forEach((el) => el.classList.remove('guide-highlight'))
				document
					.querySelectorAll('.guide-highlight-parent')
					.forEach((el) => el.classList.remove('guide-highlight-parent'))
				clearPromotedGuideElements()
				const target = document.querySelector(step.selector)
				if (!target) return
				if (target.id === 'stream-settings-target') {
					target.classList.remove('active')
					target.blur()
				}
				step.onEnter?.()
				target.classList.add('guide-highlight')
				elevateGuideTargetParent(target)
				promoteGuideElementIfNeeded(target)
				if (step.extraHighlightSelector) {
					document
						.querySelectorAll(step.extraHighlightSelector)
						.forEach((el) => {
							el.classList.add('guide-highlight')
							elevateGuideTargetParent(el)
							promoteGuideElementIfNeeded(el)
						})
				}
				target.scrollIntoView({ behavior: 'smooth', block: 'center' })
				positionGuide(step, target)
			})
		)
	}

	function positionGuide(step, target) {
		const overlay = document.getElementById('guideOverlay')
		const spotlight = overlay.querySelector('.guide-spotlight')
		const card = overlay.querySelector('.guide-card')
		overlay.classList.toggle(
			'guide-overlay--no-spotlight',
			Boolean(step.disableSpotlight)
		)
		const rect = target.getBoundingClientRect()
		const pad = 10
		const edgePad = 4
		const x1 = Math.max(edgePad, rect.left - pad)
		const y1 = Math.max(edgePad, rect.top - pad)
		const x2 = Math.min(window.innerWidth - edgePad, rect.right + pad)
		const y2 = Math.min(window.innerHeight - edgePad, rect.bottom + pad)
		if (step.disableSpotlight) {
			spotlight.style.clipPath = 'none'
		} else {
			spotlight.style.clipPath = `polygon(0 0,0 100%,100% 100%,100% 0,0 0,0 ${y1}px,${x1}px ${y1}px,${x1}px ${y2}px,${x2}px ${y2}px,${x2}px ${y1}px,0 ${y1}px)`
		}
		const cardWidth = Math.min(360, window.innerWidth - 24)
		let cardLeft = Math.min(
			window.innerWidth - cardWidth - 12,
			Math.max(12, x2 + 16)
		)
		if (cardLeft + cardWidth > window.innerWidth - 12)
			cardLeft = Math.max(12, x1 - cardWidth - 16)
		if (step.guideCardOffsetX) {
			cardLeft = Math.min(
				window.innerWidth - cardWidth - 12,
				Math.max(12, cardLeft + step.guideCardOffsetX)
			)
		}
		let cardTop = Math.min(window.innerHeight - 200, Math.max(12, y1))
		if (step.guideCardOffsetY) {
			cardTop += step.guideCardOffsetY
		}
		if (cardTop + 180 > window.innerHeight) cardTop = window.innerHeight - 200
		if (cardTop < 12) cardTop = 12
		card.style.left = `${cardLeft}px`
		card.style.top = `${cardTop}px`
		document.getElementById('guideStepIndex').textContent = String(
			guideIndex + 1
		)
		document.getElementById('guideTitle').textContent = step.title
		document.getElementById('guideText').textContent = step.text
		const prevBtn = document.getElementById('guidePrevBtn')
		if (prevBtn) {
			prevBtn.disabled = guideIndex <= 0
		}
		overlay.classList.remove('hidden')
		document.body.classList.add('guide-tour-active')
	}

	function hideGuide() {
		restoreSidebarAfterGuide()
		document.body.classList.remove('guide-tour-active')
		document.getElementById('guideOverlay')?.classList.add('hidden')
		document
			.getElementById('guideOverlay')
			?.classList.remove('guide-overlay--no-spotlight')
		document
			.querySelectorAll('.guide-highlight')
			.forEach((el) => el.classList.remove('guide-highlight'))
		document
			.querySelectorAll('.guide-highlight-parent')
			.forEach((el) => el.classList.remove('guide-highlight-parent'))
		clearPromotedGuideElements()
	}

	function elevateGuideTargetParent(target) {
		const parent = target.closest(
			'.nav-item, .analytics-tab-item, .controls-toolbar, .dashboard-header'
		)
		parent?.classList.add('guide-highlight-parent')
	}

	function promoteGuideElementIfNeeded(target) {
		if (!isGuideTabElement(target)) return
		const rect = target.getBoundingClientRect()
		const isHomeSidebarTab = target.id === 'sidebar-home-link'
		const isStreamSettingsGuideTarget = target.id === 'stream-settings-target'
		const isDatabaseFilterGuideTarget = target.id === 'databaseFilterToggle'
		const needsWhitePromoClone = isStreamSettingsGuideTarget
		const hideOriginalForPromoClone =
			isHomeSidebarTab ||
			isStreamSettingsGuideTarget ||
			isDatabaseFilterGuideTarget
		const isSidebarNavClone = target.matches('.sidebar .nav-link')
		const offsetX = isSidebarNavClone ? -4 : 0
		const offsetY = isSidebarNavClone ? -2 : 0
		const clone = target.cloneNode(true)
		clone.classList.add('guide-promoted-clone')
		addGuideCloneVariantClasses(target, clone)
		mirrorComputedStyles(target, clone)
		clone.style.position = 'fixed'
		clone.style.pointerEvents = 'none'
		clone.style.left = `${Math.round(rect.left + offsetX)}px`
		clone.style.top = `${Math.round(rect.top + offsetY)}px`
		clone.style.width = `${Math.round(rect.width)}px`
		clone.style.height = `${Math.round(rect.height)}px`
		clone.style.zIndex = String(GUIDE_CLONE_Z_INDEX)
		clone.style.backgroundColor = '#ffffff'
		if (needsWhitePromoClone) {
			clone.style.setProperty('background-color', '#ffffff', 'important')
			clone.style.setProperty('color', '#111827', 'important')
			clone.style.setProperty('border-color', 'var(--demo-border)', 'important')
			clone.querySelectorAll('i').forEach((node) => {
				node.style.setProperty('color', '#111827', 'important')
			})
		}
		if (clone.classList.contains('guide-promoted-clone--analytics-blue')) {
			clone.style.setProperty('color', '#007bff', 'important')
			clone.style.setProperty('-webkit-text-fill-color', '#007bff', 'important')
			clone.style.setProperty('opacity', '1', 'important')
			clone.querySelectorAll('*').forEach((node) => {
				node.style.setProperty('color', '#007bff', 'important')
				node.style.setProperty(
					'-webkit-text-fill-color',
					'#007bff',
					'important'
				)
				node.style.setProperty('opacity', '1', 'important')
			})
		}
		clone.style.boxSizing = 'border-box'
		clone.style.boxShadow = 'inset 0 0 0 2px #27c46b'
		const guideOverlay = document.getElementById('guideOverlay')
		if (guideOverlay) {
			guideOverlay.appendChild(clone)
		} else {
			document.body.appendChild(clone)
		}

		target.dataset.guidePromoted = '1'
		if (hideOriginalForPromoClone) {
			target.dataset.guidePrevVisibility = target.style.visibility || ''
			target.style.visibility = 'hidden'
		}
	}

	function clearPromotedGuideElements() {
		document.querySelectorAll('[data-guide-promoted="1"]').forEach((el) => {
			if (
				Object.prototype.hasOwnProperty.call(el.dataset, 'guidePrevVisibility')
			) {
				el.style.visibility = el.dataset.guidePrevVisibility
				delete el.dataset.guidePrevVisibility
			}
			delete el.dataset.guidePromoted
		})
		document
			.querySelectorAll('.guide-promoted-clone')
			.forEach((el) => el.remove())
	}

	function isGuideTabElement(target) {
		return Boolean(
			target.closest(
				'.sidebar .nav-link, .analytics-tab-btn, #responseTabs .tab-filter, #threeWayToggleContentType .three-way-toggle-btn, #stream-settings-target, #databaseFilterToggle'
			)
		)
	}

	function addGuideCloneVariantClasses(target, clone) {
		if (target.closest('.sidebar .nav-link')) {
			clone.classList.add('guide-promoted-clone--sidebar')
		}
		if (target.matches('#stream-settings-target')) {
			clone.classList.add('guide-promoted-clone--settings')
			clone.classList.remove('active')
		}
		if (target.matches('#databaseFilterToggle')) {
			clone.classList.add('guide-promoted-clone--database-filter')
		}
		if (target.matches('#social-tab-btn, #reviews-tab-btn, #history-tab-btn')) {
			clone.classList.add('guide-promoted-clone--analytics-blue')
		}
	}

	function mirrorComputedStyles(source, clone) {
		const sourceNodes = [source, ...source.querySelectorAll('*')]
		const cloneNodes = [clone, ...clone.querySelectorAll('*')]
		const count = Math.min(sourceNodes.length, cloneNodes.length)
		for (let idx = 0; idx < count; idx += 1) {
			const sourceNode = sourceNodes[idx]
			const cloneNode = cloneNodes[idx]
			const computed = window.getComputedStyle(sourceNode)
			let cssText = ''
			for (let i = 0; i < computed.length; i += 1) {
				const prop = computed[i]
				cssText += `${prop}:${computed.getPropertyValue(prop)};`
			}
			cloneNode.style.cssText = cssText
		}
	}

	function openSettingsModal() {
		const modalEl = document.getElementById('settingsModal')
		if (!modalEl || !window.bootstrap) return
		window.bootstrap.Modal.getOrCreateInstance(modalEl).show()
	}

	function closeSettingsModal() {
		const modalEl = document.getElementById('settingsModal')
		if (!modalEl || !window.bootstrap) return
		window.bootstrap.Modal.getOrCreateInstance(modalEl).hide()
	}

	function initDesktopOnlyOverlay() {
		const overlay = document.getElementById('mobileDesktopOnlyOverlay')
		if (!overlay) return

		const sync = () => {
			const blocked = window.innerWidth <= 992
			overlay.classList.toggle('is-active', blocked)
			document.body.classList.toggle('demo-mobile-blocked', blocked)
		}

		sync()
		window.addEventListener('resize', sync)
		window.addEventListener('orientationchange', sync)
	}

	function simulateIncomingReview() {
		const card = document.getElementById('response_101')
		if (!card || card.dataset.flashed === '1') return
		card.dataset.flashed = '1'
		card.classList.add('flash-item')
		toast(
			'Пришел новый отзыв',
			'Карточка подсвечена. Покажите, как менеджер может подтвердить, отредактировать или отклонить ответ.'
		)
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
