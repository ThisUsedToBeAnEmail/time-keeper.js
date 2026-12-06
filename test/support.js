/**
 * What the test files share: a page fixture that clears every picker behind it, and
 * the keys, clicks and pointers a visitor would make.
 */
(function(window, document) {
	'use strict';

	var pointerId = 100;

	function centre(el) {
		var rect = el.getBoundingClientRect();
		return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
	}

	function at(x, y) {
		return document.elementFromPoint(x, y) || document.body;
	}

	function pointerEvent(type, x, y, id, pointerType) {
		return new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			pointerId: id,
			pointerType: pointerType || 'mouse',
			isPrimary: true,
			button: type === 'pointermove' ? -1 : 0,
			buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
			clientX: x,
			clientY: y
		});
	}

	window.TimeKeeperSupport = {
		/**
		 * Markup in the page for one test
		 * @param {string} html
		 * @returns {Object} The harness fixture
		 */
		setup: function(html) {
			return window.TimeKeeperTest.fixture(html);
		},

		/**
		 * Every picker destroyed, every popup gone, English again
		 * @param {Object} fixture
		 */
		cleanup: function(fixture) {
			window.TimeKeeper.destroyAll();
			Array.prototype.forEach.call(document.querySelectorAll('.time-keeper'), function(el) {
				if (el.parentNode) { el.parentNode.removeChild(el); }
			});
			window.TimeKeeper.locale(null);
			document.documentElement.removeAttribute('dir');
			if (fixture) { fixture.cleanup(); }
		},

		centre: centre,

		/**
		 * Whether the window has room for two calendars side by side
		 * @returns {boolean}
		 */
		wide: function() {
			return window.innerWidth >= 600;
		},

		/**
		 * The cell of a day, its own month's when two calendars show it
		 * @param {string} date - 'YYYY-MM-DD'
		 * @param {string} [side] - 'left' or 'right' in range mode
		 * @returns {HTMLElement|null}
		 */
		day: function(date, side) {
			var scope = side ? '.time-keeper-panel--' + side + ' ' : '.time-keeper ';
			return document.querySelector(scope + '[data-date="' + date + '"]:not(.time-keeper-day--other-month)') ||
				document.querySelector(scope + '[data-date="' + date + '"]');
		},

		/**
		 * A key pressed on an element
		 * @returns {KeyboardEvent} The event, to ask whether its default was prevented
		 */
		key: function(target, key, options) {
			var event = new KeyboardEvent('keydown', Object.assign({ key: key, bubbles: true, cancelable: true }, options || {}));
			target.dispatchEvent(event);
			return event;
		},

		click: function(target) {
			target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		},

		/**
		 * A select given a value, as a visitor choosing it would
		 */
		choose: function(select, value) {
			select.value = String(value);
			select.dispatchEvent(new Event('change', { bubbles: true }));
		},

		/**
		 * A press that travels through points and lifts at the last of them
		 * @param {Array} points - [{ x, y }, ...], two or more
		 * @param {string} [pointerType='mouse'] - 'mouse', 'touch' or 'pen'
		 * @param {string} [end='pointerup'] - or 'pointercancel'
		 */
		drag: function(points, pointerType, end) {
			var id = ++pointerId;
			var first = points[0];
			var last = points[points.length - 1];

			at(first.x, first.y).dispatchEvent(pointerEvent('pointerdown', first.x, first.y, id, pointerType));
			for (var i = 1; i < points.length; i++) {
				at(points[i].x, points[i].y).dispatchEvent(pointerEvent('pointermove', points[i].x, points[i].y, id, pointerType));
			}
			at(last.x, last.y).dispatchEvent(pointerEvent(end || 'pointerup', last.x, last.y, id, pointerType));
		},

		/**
		 * A press and a lift with no movement reported between them, as a quick flick is
		 */
		flick: function(from, to, pointerType) {
			var id = ++pointerId;
			at(from.x, from.y).dispatchEvent(pointerEvent('pointerdown', from.x, from.y, id, pointerType || 'touch'));
			at(to.x, to.y).dispatchEvent(pointerEvent('pointerup', to.x, to.y, id, pointerType || 'touch'));
		},

		ymd: function(date) {
			return date ? window.TimeKeeper.Date.toDateString(date) : null;
		}
	};

})(window, document);
