// Обработчик для тройного toggle переключателя (как в основном проекте)
function handleThreeWayToggle(toggleId, value, callbackFunction) {
	const container = document.getElementById(`threeWayToggle${toggleId}`)
	if (!container) {
		return
	}

	const buttons = container.querySelectorAll('.three-way-toggle-btn')
	buttons.forEach((btn) => {
		btn.classList.remove('active')
	})

	let activeIndex = 0
	buttons.forEach((btn, index) => {
		if (btn.dataset.value === value) {
			btn.classList.add('active')
			activeIndex = index
		}
	})

	const activeButton = container.querySelector(`[data-value="${value}"]`)
	if (activeButton) {
		const updateSliderPosition = () => {
			const containerRect = container.getBoundingClientRect()
			const buttonRect = activeButton.getBoundingClientRect()
			const buttonLeft = buttonRect.left - containerRect.left
			const buttonWidth = buttonRect.width
			const containerPadding = 4
			const containerWidth = container.offsetWidth
			const isLastButton = activeButton === buttons[buttons.length - 1]
			let sliderLeft = buttonLeft
			let sliderWidth = buttonWidth
			if (isLastButton) {
				const maxRight = containerWidth - containerPadding
				const currentRight = buttonLeft + buttonWidth
				if (currentRight < maxRight) {
					sliderWidth = maxRight - buttonLeft
				}
			}
			container.style.setProperty('--slider-left', `${sliderLeft}px`)
			container.style.setProperty('--slider-width', `${sliderWidth}px`)
		}
		updateSliderPosition()
		setTimeout(updateSliderPosition, 10)
	}

	container.setAttribute('data-active', activeIndex.toString())

	if (callbackFunction && typeof window[callbackFunction] === 'function') {
		window[callbackFunction](value)
	}
}

function syncThreeWayToggleState(toggleId, value) {
	const container = document.getElementById(`threeWayToggle${toggleId}`)
	if (!container) return

	const buttons = container.querySelectorAll('.three-way-toggle-btn')
	let activeIndex = 0
	buttons.forEach((btn, index) => {
		if (btn.dataset.value === value) {
			btn.classList.add('active')
			activeIndex = index
		} else {
			btn.classList.remove('active')
		}
	})

	const activeButton = container.querySelector(`[data-value="${value}"]`)
	if (activeButton) {
		const updateSliderPosition = () => {
			const containerRect = container.getBoundingClientRect()
			const buttonRect = activeButton.getBoundingClientRect()
			const buttonLeft = buttonRect.left - containerRect.left
			const buttonWidth = buttonRect.width
			const containerPadding = 4
			const containerWidth = container.offsetWidth
			const isLastButton = activeButton === buttons[buttons.length - 1]
			let sliderLeft = buttonLeft
			let sliderWidth = buttonWidth
			if (isLastButton) {
				const maxRight = containerWidth - containerPadding
				const currentRight = buttonLeft + buttonWidth
				if (currentRight < maxRight) {
					sliderWidth = maxRight - buttonLeft
				}
			}
			container.style.setProperty('--slider-left', `${sliderLeft}px`)
			container.style.setProperty('--slider-width', `${sliderWidth}px`)
		}
		updateSliderPosition()
		setTimeout(updateSliderPosition, 10)
	}

	container.setAttribute('data-active', activeIndex.toString())
}

function initThreeWayToggleWidths() {
	document.querySelectorAll('.three-way-toggle-container').forEach((container) => {
		const activeButton = container.querySelector('.three-way-toggle-btn.active')
		if (activeButton) {
			const buttons = container.querySelectorAll('.three-way-toggle-btn')
			const containerRect = container.getBoundingClientRect()
			const buttonRect = activeButton.getBoundingClientRect()
			const buttonLeft = buttonRect.left - containerRect.left
			const buttonWidth = buttonRect.width
			const containerPadding = 4
			const containerWidth = container.offsetWidth
			const isLastButton = activeButton === buttons[buttons.length - 1]
			let sliderLeft = buttonLeft
			let sliderWidth = buttonWidth
			if (isLastButton) {
				const maxRight = containerWidth - containerPadding
				const currentRight = buttonLeft + buttonWidth
				if (currentRight < maxRight) {
					sliderWidth = maxRight - buttonLeft
				}
			}
			container.style.setProperty('--slider-left', `${sliderLeft}px`)
			container.style.setProperty('--slider-width', `${sliderWidth}px`)
		}
	})
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', initThreeWayToggleWidths)
} else {
	initThreeWayToggleWidths()
}

window.addEventListener('resize', initThreeWayToggleWidths)

window.initThreeWayToggleWidths = initThreeWayToggleWidths
window.syncThreeWayToggleState = syncThreeWayToggleState
