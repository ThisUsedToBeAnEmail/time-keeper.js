/**
 * TimeKeeper - a date, date range and time picker for the browser
 *
 * One script and one stylesheet. A calendar on a text input or inline in the page,
 * one date or a range with presets, hours, minutes and seconds, limits and disabled
 * days, worked from the keyboard, the mouse or a finger.
 *
 * Usage:
 *   var picker = TimeKeeper.init('#when', {
 *     format: 'YYYY-MM-DD',
 *     minDate: '2026-01-01'
 *   });
 *   picker.open();
 *   picker.getValue();
 *
 *   <input type="text" data-time-keeper data-mode="range">
 *
 * @version 0.1.0
 * @license MIT
 */
(function(window, document) {
	'use strict';

	var VERSION = '0.1.0';

	// =========================================================================
	// Console
	// =========================================================================

	// A warning or an error goes to the console and out as an event, so a page can
	// collect what its pickers report: TimeKeeper.on('timekeeper:warning', function(record) { ... })
	var reporting = false;

	function report(level, args) {
		if (reporting) { return; }
		reporting = true;
		try {
			Bus.emit(level === 'error' ? 'timekeeper:error' : 'timekeeper:warning', {
				level: level,
				message: args.length ? String(args[0]) : '',
				args: args
			});
		} finally {
			reporting = false;
		}
	}

	function logWarn() {
		if (window.console) {
			console.warn.apply(console, arguments);
		}
		report('warning', Array.prototype.slice.call(arguments));
	}

	function logError() {
		if (window.console) {
			console.error.apply(console, arguments);
		}
		report('error', Array.prototype.slice.call(arguments));
	}

	function own(obj, key) {
		return Object.prototype.hasOwnProperty.call(obj, key);
	}

	// =========================================================================
	// Events
	// =========================================================================

	// Page-wide events, by name: TimeKeeper.on('timekeeper:change', function(detail) { ... }).
	// The same moments reach the input as DOM events named 'timekeeper.change'.
	var Bus = {
		handlers: {},

		on: function(name, handler) {
			if (typeof handler !== 'function') { return function() {}; }
			(Bus.handlers[name] = Bus.handlers[name] || []).push(handler);
			return function() { Bus.off(name, handler); };
		},

		off: function(name, handler) {
			var list = Bus.handlers[name];
			if (!list) { return; }
			if (!handler) {
				delete Bus.handlers[name];
				return;
			}
			var at = list.indexOf(handler);
			if (at !== -1) { list.splice(at, 1); }
		},

		emit: function(name, detail) {
			var list = Bus.handlers[name];
			if (!list) { return; }
			list.slice().forEach(function(handler) {
				try {
					handler(detail);
				} catch (e) {
					if (window.console) { console.error('[TimeKeeper] ' + name + ' listener error:', e); }
				}
			});
		}
	};

	// =========================================================================
	// Text
	// =========================================================================

	// Every string a picker shows is asked for by key with its English beside it:
	//     translate('datePicker.month', 'Month')
	// TimeKeeper.locale(code, messages) supplies another language's strings by the same keys.

	var locale = {
		code: null,                          // BCP 47 tag, null until a page chooses one
		messages: {}                         // key -> string
	};

	var localeCatalog = {};                  // code -> messages, filled by addLocale()

	function interpolate(msg, params) {
		if (!params) {
			return msg;
		}
		return msg.replace(/\{(\w+)\}/g, function(whole, name) {
			return own(params, name) && params[name] !== undefined && params[name] !== null ? String(params[name]) : whole;
		});
	}

	/**
	 * A user-facing string in the active language
	 * @param {string} key - Message key, e.g. 'datePicker.month'
	 * @param {string} [fallback] - The English text
	 * @param {Object} [params] - Values for {placeholders}
	 * @returns {string}
	 */
	function translate(key, fallback, params) {
		var msg = own(locale.messages, key) ? locale.messages[key] : fallback;
		if (msg === undefined || msg === null) {
			msg = key;
		}
		return interpolate(String(msg), params);
	}

	/**
	 * The locale day and month names are written in: the page's language once it has
	 * chosen one with TimeKeeper.locale(), else 'en-US' beside the English strings
	 * @returns {string}
	 */
	function defaultLocale() {
		return locale.code || 'en-US';
	}

	/**
	 * Read or set the language
	 * @param {string} [code] - BCP 47 tag ('fr', 'pt-BR'), or null for English
	 * @param {Object} [messages] - key -> string, merged over what is set
	 * @returns {string|null} The active tag
	 */
	function setLocale(code, messages) {
		if (arguments.length === 0) {
			return locale.code;
		}
		if (code !== locale.code) {
			locale.messages = {};
			// what addLocale() holds for the tag, or for its language ('fr' for 'fr-CA')
			var known = code ? (localeCatalog[code] || localeCatalog[String(code).split('-')[0]]) : null;
			if (known) {
				Object.keys(known).forEach(function(key) {
					locale.messages[key] = known[key];
				});
			}
		}
		locale.code = code || null;
		if (messages) {
			Object.keys(messages).forEach(function(key) {
				locale.messages[key] = messages[key];
			});
		}
		nameCache = {};
		live.slice().forEach(function(picker) {
			picker._onLocaleChange();
		});
		return locale.code;
	}

	/**
	 * Keep a language's strings for TimeKeeper.locale(code) to switch to
	 * @param {string} code - BCP 47 tag
	 * @param {Object} messages - key -> string
	 */
	function addLocale(code, messages) {
		if (!code || !messages) { return; }
		localeCatalog[code] = Object.assign(localeCatalog[code] || {}, messages);
		if (locale.code === code) {
			setLocale(code, messages);
		}
	}

	// =========================================================================
	// Elements
	// =========================================================================

	/**
	 * One element with chainable methods. `el` is the element itself.
	 * @param {HTMLElement} element
	 */
	function ElementWrapper(element) {
		this.el = element;
	}

	ElementWrapper.prototype = {
		classAdd: function() {
			for (var i = 0; i < arguments.length; i++) {
				if (arguments[i]) { this.el.classList.add(arguments[i]); }
			}
			return this;
		},

		attr: function(name, value) {
			this.el.setAttribute(name, value);
			return this;
		},

		aria: function(name, value) {
			this.el.setAttribute('aria-' + name, value);
			return this;
		},

		data: function(name, value) {
			this.el.setAttribute('data-' + name, value);
			return this;
		},

		text: function(value) {
			this.el.textContent = value === null || value === undefined ? '' : String(value);
			return this;
		},

		child: function() {
			for (var i = 0; i < arguments.length; i++) {
				var node = arguments[i];
				if (!node) { continue; }
				this.el.appendChild(node.el || node);
			}
			return this;
		},

		appendTo: function(parent) {
			(parent.el || parent).appendChild(this.el);
			return this;
		}
	};

	function make(tag) {
		return new ElementWrapper(document.createElement(tag));
	}

	function button(className, label) {
		return make('button').attr('type', 'button').classAdd(className).text(label);
	}

	function resolveElement(target) {
		if (!target) { return null; }
		if (typeof target === 'string') {
			try {
				return document.querySelector(target);
			} catch (e) {
				return null;
			}
		}
		return target.el || target;
	}

	// =========================================================================
	// Icons
	// =========================================================================

	var SVG_NS = 'http://www.w3.org/2000/svg';

	var ICONS = {
		previous: 'M15 6l-6 6 6 6',
		next: 'M9 6l6 6-6 6'
	};

	function icon(name) {
		var svg = document.createElementNS(SVG_NS, 'svg');
		svg.setAttribute('class', 'time-keeper-icon');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('width', '16');
		svg.setAttribute('height', '16');
		svg.setAttribute('fill', 'none');
		svg.setAttribute('stroke', 'currentColor');
		svg.setAttribute('stroke-width', '2');
		svg.setAttribute('stroke-linecap', 'round');
		svg.setAttribute('stroke-linejoin', 'round');
		svg.setAttribute('aria-hidden', 'true');
		svg.setAttribute('focusable', 'false');
		var path = document.createElementNS(SVG_NS, 'path');
		path.setAttribute('d', ICONS[name]);
		svg.appendChild(path);
		return svg;
	}

	// =========================================================================
	// Dates
	// =========================================================================

	function pad2(n) {
		return n < 10 ? '0' + n : '' + n;
	}

	/**
	 * A date in the visitor's own time zone from its parts. Years below 100 are
	 * themselves, where the Date constructor would add 1900.
	 */
	function localDate(year, month, day, hour, minute, second) {
		var d = new Date(2000, 0, 1, hour || 0, minute || 0, second || 0, 0);
		d.setFullYear(year, month, day);
		return d;
	}

	/**
	 * Check if two dates are the same day (ignoring time)
	 * @param {Date} date1
	 * @param {Date} date2
	 * @returns {boolean}
	 */
	function isSameDay(date1, date2) {
		if (!date1 || !date2) { return false; }
		return date1.getFullYear() === date2.getFullYear() &&
			date1.getMonth() === date2.getMonth() &&
			date1.getDate() === date2.getDate();
	}

	function isToday(date) {
		if (!date) { return false; }
		return isSameDay(date, new Date());
	}

	/**
	 * Check if date is in the same month and year as reference
	 */
	function isSameMonth(date, reference) {
		if (!date || !reference) { return false; }
		return date.getFullYear() === reference.getFullYear() &&
			date.getMonth() === reference.getMonth();
	}

	function isWeekend(date) {
		if (!date) { return false; }
		var day = date.getDay();
		return day === 0 || day === 6;
	}

	function isBefore(date1, date2) {
		if (!date1 || !date2) { return false; }
		return date1.getTime() < date2.getTime();
	}

	function isAfter(date1, date2) {
		if (!date1 || !date2) { return false; }
		return date1.getTime() > date2.getTime();
	}

	/**
	 * Check if date is within a range (inclusive). An open end is no limit.
	 */
	function isInRange(date, start, end) {
		if (!date) { return false; }
		var time = date.getTime();
		if (start && time < start.getTime()) { return false; }
		if (end && time > end.getTime()) { return false; }
		return true;
	}

	/**
	 * @returns {number} -1 if date1 < date2, 0 if equal, 1 if date1 > date2
	 */
	function compare(date1, date2) {
		if (!date1 || !date2) { return 0; }
		var t1 = date1.getTime();
		var t2 = date2.getTime();
		if (t1 < t2) { return -1; }
		if (t1 > t2) { return 1; }
		return 0;
	}

	function startOfDay(date) {
		if (!date) { return null; }
		var d = new Date(date);
		d.setHours(0, 0, 0, 0);
		return d;
	}

	function endOfDay(date) {
		if (!date) { return null; }
		var d = new Date(date);
		d.setHours(23, 59, 59, 999);
		return d;
	}

	function startOfMonth(date) {
		if (!date) { return null; }
		return localDate(date.getFullYear(), date.getMonth(), 1);
	}

	function endOfMonth(date) {
		if (!date) { return null; }
		var d = localDate(date.getFullYear(), date.getMonth() + 1, 0);
		d.setHours(23, 59, 59, 999);
		return d;
	}

	/**
	 * @param {Date} date
	 * @param {number} [weekStarts=0] - Week start day (0=Sunday, 1=Monday)
	 */
	function startOfWeek(date, weekStarts) {
		if (!date) { return null; }
		weekStarts = weekStarts || 0;
		var d = new Date(date);
		var diff = (d.getDay() - weekStarts + 7) % 7;
		d.setDate(d.getDate() - diff);
		d.setHours(0, 0, 0, 0);
		return d;
	}

	function endOfWeek(date, weekStarts) {
		if (!date) { return null; }
		var end = startOfWeek(date, weekStarts);
		end.setDate(end.getDate() + 6);
		end.setHours(23, 59, 59, 999);
		return end;
	}

	function addDays(date, days) {
		if (!date) { return null; }
		var d = new Date(date);
		d.setDate(d.getDate() + days);
		return d;
	}

	/**
	 * Add months to a date. A day the target month lacks becomes its last day
	 * (31 January plus one month is the last day of February).
	 */
	function addMonths(date, months) {
		if (!date) { return null; }
		var d = new Date(date);
		var originalDay = d.getDate();
		d.setMonth(d.getMonth() + months);
		if (d.getDate() !== originalDay) {
			d.setDate(0);
		}
		return d;
	}

	function addYears(date, years) {
		if (!date) { return null; }
		var d = new Date(date);
		var originalDay = d.getDate();
		d.setFullYear(d.getFullYear() + years);
		if (d.getDate() !== originalDay) {
			d.setDate(0);
		}
		return d;
	}

	function daysInMonth(date) {
		if (!date) { return 0; }
		return localDate(date.getFullYear(), date.getMonth() + 1, 0).getDate();
	}

	function clone(date) {
		if (!date) { return null; }
		return new Date(date);
	}

	/**
	 * Convert date to YYYY-MM-DD string
	 */
	function toDateString(date) {
		if (!date) { return ''; }
		var year = String(date.getFullYear());
		while (year.length < 4) { year = '0' + year; }
		return year + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
	}

	/**
	 * Convert date to HH:MM or HH:MM:SS string
	 */
	function toTimeString(date, includeSeconds) {
		if (!date) { return ''; }
		var text = pad2(date.getHours()) + ':' + pad2(date.getMinutes());
		return includeSeconds ? text + ':' + pad2(date.getSeconds()) : text;
	}

	function formatTime(hour, minute) {
		return pad2(hour) + ':' + pad2(minute);
	}

	/**
	 * Format date with locale and options using Intl.DateTimeFormat
	 * @param {Date} date
	 * @param {Object} [options] - Intl.DateTimeFormat options
	 * @param {string} [localeTag] - BCP 47 tag, the active language by default
	 * @returns {string}
	 */
	function intlFormat(date, options, localeTag) {
		if (!date) { return ''; }
		try {
			return new Intl.DateTimeFormat(localeTag || defaultLocale(), options).format(date);
		} catch (e) {
			return date.toLocaleDateString();
		}
	}

	/**
	 * Parse a Date, a timestamp or a string to a new Date
	 *
	 * A number of ten digits is taken as seconds, any other as milliseconds. A string
	 * of a date alone ('2026-03-09') is that day in the visitor's own time zone.
	 * @param {Date|string|number} value
	 * @returns {Date|null} null when the value is no date
	 */
	function parse(value) {
		if (value === null || value === undefined || value === '') { return null; }
		var d;
		if (value instanceof Date) {
			d = new Date(value);
			return isNaN(d.getTime()) ? null : d;
		}
		if (typeof value === 'number') {
			var abs = Math.abs(value);
			if (abs >= 1000000000 && abs < 10000000000) {
				value = value * 1000;
			}
			d = new Date(value);
			return isNaN(d.getTime()) ? null : d;
		}
		if (typeof value === 'string') {
			var dateOnly = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(value);
			if (dateOnly) {
				var year = parseInt(dateOnly[1], 10);
				var month = parseInt(dateOnly[2], 10) - 1;
				var day = parseInt(dateOnly[3], 10);
				d = localDate(year, month, day);
				return d.getMonth() === month && d.getDate() === day ? d : null;
			}
			d = new Date(value);
			return isNaN(d.getTime()) ? null : d;
		}
		return null;
	}

	var nameCache = {};                      // 'days|locale|format' -> names, emptied on a language change

	/**
	 * Get localized day names
	 * @param {string} [localeTag]
	 * @param {string} [format='short'] - 'narrow', 'short' or 'long'
	 * @param {number} [weekStarts=0] - Week start day (0=Sunday, 1=Monday)
	 * @returns {Array<string>} 7 day names
	 */
	function getDayNames(localeTag, format, weekStarts) {
		localeTag = localeTag || defaultLocale();
		format = format || 'short';
		weekStarts = weekStarts || 0;

		var key = 'days|' + localeTag + '|' + format;
		var names = nameCache[key];
		if (!names) {
			var formatter;
			try {
				formatter = new Intl.DateTimeFormat(localeTag, { weekday: format });
			} catch (e) {
				formatter = new Intl.DateTimeFormat('en-US', { weekday: format });
			}
			names = [];
			for (var i = 0; i < 7; i++) {
				// 4 January 1970 was a Sunday
				names.push(formatter.format(new Date(1970, 0, 4 + i)));
			}
			nameCache[key] = names;
		}
		return names.slice(weekStarts % 7).concat(names.slice(0, weekStarts % 7));
	}

	/**
	 * Get localized month names
	 * @param {string} [localeTag]
	 * @param {string} [format='long'] - 'narrow', 'short' or 'long'
	 * @returns {Array<string>} 12 month names
	 */
	function getMonthNames(localeTag, format) {
		localeTag = localeTag || defaultLocale();
		format = format || 'long';

		var key = 'months|' + localeTag + '|' + format;
		var names = nameCache[key];
		if (!names) {
			var formatter;
			try {
				formatter = new Intl.DateTimeFormat(localeTag, { month: format });
			} catch (e) {
				formatter = new Intl.DateTimeFormat('en-US', { month: format });
			}
			names = [];
			for (var i = 0; i < 12; i++) {
				names.push(formatter.format(new Date(2000, i, 1)));
			}
			nameCache[key] = names;
		}
		return names.slice();
	}

	/**
	 * Get ISO week number (1-53)
	 */
	function getWeekNumber(date) {
		if (!date) { return 0; }
		var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
		var dayNum = d.getUTCDay() || 7;
		d.setUTCDate(d.getUTCDate() + 4 - dayNum);
		var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
		return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
	}

	/**
	 * Get number of ISO weeks in a year (52 or 53)
	 */
	function getWeeksInYear(year) {
		// 28 December is always in the last ISO week of its year
		return getWeekNumber(new Date(year, 11, 28));
	}

	/**
	 * Generate month grid (6 weeks of 7 days)
	 * @param {Date} date - Any date in the month
	 * @param {number} [weekStarts=0] - Week start day (0=Sunday, 1=Monday)
	 * @returns {Array} Weeks, each an array of day objects
	 */
	function generateMonthGrid(date, weekStarts) {
		if (!date) { return []; }
		weekStarts = weekStarts || 0;

		var current = startOfWeek(startOfMonth(date), weekStarts);
		var today = new Date();
		var weeks = [];

		for (var w = 0; w < 6; w++) {
			var week = [];
			for (var d = 0; d < 7; d++) {
				week.push({
					date: new Date(current),
					day: current.getDate(),
					month: current.getMonth(),
					year: current.getFullYear(),
					isToday: isSameDay(current, today),
					isCurrentMonth: isSameMonth(current, date),
					isWeekend: isWeekend(current),
					dateString: toDateString(current),
					isoString: current.toISOString()
				});
				current = addDays(current, 1);
			}
			weeks.push(week);
		}

		return weeks;
	}

	function timeSlots(date, startHour, endHour, slotDuration) {
		var slots = [];
		var count = Math.ceil((endHour - startHour) * 60 / slotDuration);
		var now = new Date();

		for (var s = 0; s < count; s++) {
			var minutes = startHour * 60 + s * slotDuration;
			var hour = Math.floor(minutes / 60);
			var minute = minutes % 60;
			var slot = {
				hour: hour,
				minute: minute,
				time: formatTime(hour, minute),
				isHourStart: minute === 0
			};
			if (date) {
				slot.datetime = new Date(date);
				slot.datetime.setHours(hour, minute, 0, 0);
				slot.isPast = slot.datetime < now;
			}
			slots.push(slot);
		}

		return slots;
	}

	function dayInfo(date, today) {
		return {
			date: new Date(date),
			day: date.getDate(),
			dayOfWeek: date.getDay(),
			isToday: isSameDay(date, today),
			isWeekend: isWeekend(date),
			dateString: toDateString(date)
		};
	}

	/**
	 * Generate week grid (7 days with time slots)
	 * @param {Date} date - Any date in the week
	 * @param {Object} [options] - { weekStarts, startHour, endHour, slotDuration }
	 * @returns {Object} { days: Array, slots: Array }
	 */
	function generateWeekGrid(date, options) {
		if (!date) { return { days: [], slots: [] }; }
		options = options || {};

		var current = startOfWeek(date, options.weekStarts || 0);
		var today = new Date();
		var days = [];

		for (var d = 0; d < 7; d++) {
			days.push(dayInfo(current, today));
			current = addDays(current, 1);
		}

		return {
			days: days,
			slots: timeSlots(null, options.startHour || 0, options.endHour || 24, options.slotDuration || 30)
		};
	}

	/**
	 * Generate day grid (time slots for one day)
	 * @param {Date} date
	 * @param {Object} [options] - { startHour, endHour, slotDuration }
	 * @returns {Object} { day, slots }
	 */
	function generateDayGrid(date, options) {
		if (!date) { return { day: null, slots: [] }; }
		options = options || {};

		return {
			day: dayInfo(date, new Date()),
			slots: timeSlots(date, options.startHour || 0, options.endHour || 24, options.slotDuration || 30)
		};
	}

	/**
	 * The first and last moments a view shows
	 * @param {Date} date
	 * @param {string} [view='month'] - 'month', 'week' or 'day'
	 * @param {number} [weekStarts=0]
	 * @returns {Object} { start: Date, end: Date }
	 */
	function getViewRange(date, view, weekStarts) {
		if (!date) { return { start: null, end: null }; }
		if (view === 'week') {
			return { start: startOfWeek(date, weekStarts), end: endOfWeek(date, weekStarts) };
		}
		if (view === 'day') {
			return { start: startOfDay(date), end: endOfDay(date) };
		}
		// a month, with the days of its neighbours that share its first and last weeks
		return {
			start: startOfWeek(startOfMonth(date), weekStarts),
			end: endOfWeek(endOfMonth(date), weekStarts)
		};
	}

	// =========================================================================
	// Patterns
	// =========================================================================

	// A pattern is letters that stand for parts of a date, with anything else kept as
	// it is. Text in [square brackets] is kept too, letters and all.
	//
	//   YYYY 2026   YY 26
	//   MMMM March  MMM Mar   MM 03   M 3
	//   DD 09       D 9       dddd Monday   ddd Mon
	//   HH 14       H 14      hh 02   h 2   A PM   a pm
	//   mm 05       m 5       ss 07   s 7

	var TOKENS = /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|A|a/g;

	var TIME_TOKENS = /\[[^\]]*\]|(HH|H|hh|h|mm|m|ss|s|A|a)/g;

	function hasTimeTokens(pattern) {
		var found = false;
		String(pattern).replace(TIME_TOKENS, function(whole, token) {
			if (token) { found = true; }
			return whole;
		});
		return found;
	}

	/**
	 * Write a date by a pattern
	 * @param {Date} date
	 * @param {string} pattern - e.g. 'YYYY-MM-DD HH:mm'
	 * @param {string} [localeTag] - Language of the month and day names
	 * @param {Object} [time] - { hour, minute, second } in place of the date's own time
	 * @returns {string}
	 */
	function formatPattern(date, pattern, localeTag, time) {
		if (!date) { return ''; }

		var year = date.getFullYear();
		var month = date.getMonth();
		var day = date.getDate();
		var hour = time ? (time.hour || 0) : date.getHours();
		var minute = time ? (time.minute || 0) : date.getMinutes();
		var second = time ? (time.second || 0) : date.getSeconds();
		var hour12 = hour % 12 === 0 ? 12 : hour % 12;

		return String(pattern).replace(TOKENS, function(token, literal) {
			if (literal !== undefined) { return literal; }
			switch (token) {
				case 'YYYY': return String(year);
				case 'YY': return String(year).slice(-2);
				case 'MMMM': return getMonthNames(localeTag, 'long')[month];
				case 'MMM': return getMonthNames(localeTag, 'short')[month];
				case 'MM': return pad2(month + 1);
				case 'M': return String(month + 1);
				case 'DD': return pad2(day);
				case 'D': return String(day);
				case 'dddd': return getDayNames(localeTag, 'long', 0)[date.getDay()];
				case 'ddd': return getDayNames(localeTag, 'short', 0)[date.getDay()];
				case 'HH': return pad2(hour);
				case 'H': return String(hour);
				case 'hh': return pad2(hour12);
				case 'h': return String(hour12);
				case 'mm': return pad2(minute);
				case 'm': return String(minute);
				case 'ss': return pad2(second);
				case 's': return String(second);
				case 'A': return hour < 12 ? 'AM' : 'PM';
				case 'a': return hour < 12 ? 'am' : 'pm';
			}
			return token;
		});
	}

	function escapeRegExp(text) {
		return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	}

	function nameGroup(names) {
		// longest first, so 'mars' is not read as 'mar' with an 's' left over
		return '(' + names.slice().sort(function(a, b) { return b.length - a.length; }).map(escapeRegExp).join('|') + ')';
	}

	function nameIndex(names, text) {
		var wanted = text.toLowerCase();
		for (var i = 0; i < names.length; i++) {
			if (names[i].toLowerCase() === wanted) { return i; }
		}
		return -1;
	}

	/**
	 * Read a date written by a pattern
	 * @param {string} text - e.g. '09/03/2026'
	 * @param {string} pattern - e.g. 'DD/MM/YYYY'
	 * @param {string} [localeTag] - Language of the month and day names
	 * @returns {Date|null} null when the text does not fit the pattern or names no real day
	 */
	function parsePattern(text, pattern, localeTag) {
		if (typeof text !== 'string' || !text || !pattern) { return null; }

		var fields = [];
		var source = '';
		var last = 0;
		var longMonths, shortMonths;

		String(pattern).replace(TOKENS, function(token, literal, offset) {
			source += escapeRegExp(pattern.slice(last, offset));
			last = offset + token.length;
			if (literal !== undefined) {
				source += escapeRegExp(literal);
				return token;
			}
			fields.push(token);
			switch (token) {
				case 'YYYY': source += '(\\d{4})'; break;
				case 'MMMM':
					longMonths = getMonthNames(localeTag, 'long');
					source += nameGroup(longMonths);
					break;
				case 'MMM':
					shortMonths = getMonthNames(localeTag, 'short');
					source += nameGroup(shortMonths);
					break;
				case 'dddd': source += nameGroup(getDayNames(localeTag, 'long', 0)); break;
				case 'ddd': source += nameGroup(getDayNames(localeTag, 'short', 0)); break;
				case 'A':
				case 'a': source += '([AaPp][Mm])'; break;
				case 'YY':
				case 'MM':
				case 'DD':
				case 'HH':
				case 'hh':
				case 'mm':
				case 'ss': source += '(\\d{2})'; break;
				default: source += '(\\d{1,2})';
			}
			return token;
		});
		source += escapeRegExp(pattern.slice(last));

		var match = new RegExp('^\\s*' + source + '\\s*$', 'i').exec(text);
		if (!match) { return null; }

		var now = new Date();
		var year = now.getFullYear(), month = 0, day = 1, hour = 0, minute = 0, second = 0;
		var period = null, twelve = false, sawMonth = false, sawDay = false;

		for (var i = 0; i < fields.length; i++) {
			var value = match[i + 1];
			var number = parseInt(value, 10);
			switch (fields[i]) {
				case 'YYYY': year = number; break;
				case 'YY': year = number < 69 ? 2000 + number : 1900 + number; break;
				case 'MMMM': month = nameIndex(longMonths, value); sawMonth = true; break;
				case 'MMM': month = nameIndex(shortMonths, value); sawMonth = true; break;
				case 'MM':
				case 'M': month = number - 1; sawMonth = true; break;
				case 'DD':
				case 'D': day = number; sawDay = true; break;
				case 'HH':
				case 'H': hour = number; break;
				case 'hh':
				case 'h': hour = number; twelve = true; break;
				case 'mm':
				case 'm': minute = number; break;
				case 'ss':
				case 's': second = number; break;
				case 'A':
				case 'a': period = value.toUpperCase(); break;
			}
		}

		if (twelve) {
			if (hour < 1 || hour > 12) { return null; }
			hour = hour % 12 + (period === 'PM' ? 12 : 0);
		}
		if (!sawMonth && !sawDay) {
			// a time alone is that time today
			month = now.getMonth();
			day = now.getDate();
		}
		if (month < 0 || month > 11 || hour > 23 || minute > 59 || second > 59) { return null; }

		var date = localDate(year, month, day, hour, minute, second);
		return date.getMonth() === month && date.getDate() === day ? date : null;
	}

	// =========================================================================
	// Default Configuration
	// =========================================================================

	var DEFAULTS = {
		// Mode
		mode: 'single',              // 'single' | 'range'

		// Display
		format: 'YYYY-MM-DD',        // Pattern the input is written in
		locale: null,                // Language of day and month names, the active language by default
		weekStarts: 0,               // 0 = Sunday, 1 = Monday
		showWeekNumbers: false,      // Show the ISO week number column
		showDropdowns: true,         // Month and year selects in place of a plain title
		numberOfMonths: 1,           // Months shown (2 in range mode)
		size: 'default',             // 'default' | 'small' | 'compact' (compact = one calendar)
		autoSize: true,              // Take a smaller size when the window is narrow

		// Range mode
		separator: ' - ',            // Between the two dates in the input
		linkedCalendars: true,       // The right calendar is always the month after the left
		ranges: true,                // Presets (true = the built-in six, object = your own, false = none)

		// Time
		timePicker: false,           // Choose a time with the date
		timePicker24Hour: true,      // false = 12 hours with AM and PM
		timePickerIncrement: 15,     // Minutes between the choices (1, 5, 10, 15, 30)
		timePickerSeconds: false,    // Choose seconds too

		// Limits
		minDate: null,               // First day that can be chosen
		maxDate: null,               // Last day that can be chosen
		disabledDates: [],           // Days that cannot be chosen, or function(date) returning true for one
		disabledDays: [],            // Days of the week that cannot be chosen [0-6]

		// Behaviour
		autoApply: false,            // Write the choice at once, with no Apply button
		closeOnSelect: true,         // With autoApply, close when a date is chosen
		container: null,             // Element or selector to draw the calendar in (null = a popup)

		// Position
		opens: 'right',              // 'left' | 'right' | 'center'
		drops: 'down',               // 'up' | 'down' | 'auto'

		// Callbacks
		onOpen: null,
		onClose: null,
		onChange: null,
		onSelect: null
	};

	// attribute, option, kind
	var DATA_OPTIONS = [
		['data-mode', 'mode', 'string'],
		['data-format', 'format', 'string'],
		['data-locale', 'locale', 'string'],
		['data-week-starts', 'weekStarts', 'int'],
		['data-show-week-numbers', 'showWeekNumbers', 'bool'],
		['data-show-dropdowns', 'showDropdowns', 'bool'],
		['data-size', 'size', 'string'],
		['data-auto-size', 'autoSize', 'bool'],
		['data-separator', 'separator', 'string'],
		['data-linked-calendars', 'linkedCalendars', 'bool'],
		['data-show-ranges', 'ranges', 'bool'],
		['data-time-picker', 'timePicker', 'bool'],
		['data-time-picker-24-hour', 'timePicker24Hour', 'bool'],
		['data-time-picker-increment', 'timePickerIncrement', 'int'],
		['data-time-picker-seconds', 'timePickerSeconds', 'bool'],
		['data-min-date', 'minDate', 'string'],
		['data-max-date', 'maxDate', 'string'],
		['data-disabled-dates', 'disabledDates', 'json'],
		['data-disabled-days', 'disabledDays', 'json'],
		['data-auto-apply', 'autoApply', 'bool'],
		['data-close-on-select', 'closeOnSelect', 'bool'],
		['data-container', 'container', 'string'],
		['data-opens', 'opens', 'string'],
		['data-drops', 'drops', 'string']
	];

	var CSS = {
		picker: 'time-keeper',
		open: 'time-keeper--open',
		inline: 'time-keeper--inline',
		range: 'time-keeper--range',
		noPresets: 'time-keeper--no-presets',
		dropsUp: 'time-keeper--drops-up',
		small: 'time-keeper--small',
		compact: 'time-keeper--compact',
		layoutHorizontal: 'time-keeper--horizontal',
		header: 'time-keeper-header',
		prev: 'time-keeper-prev',
		next: 'time-keeper-next',
		title: 'time-keeper-title',
		monthSelect: 'time-keeper-month',
		yearSelect: 'time-keeper-year',
		monthLabel: 'time-keeper-month-label',
		calendar: 'time-keeper-calendar',
		weekNumber: 'time-keeper-weeknum',
		day: 'time-keeper-day',
		dayToday: 'time-keeper-day--today',
		daySelected: 'time-keeper-day--selected',
		dayDisabled: 'time-keeper-day--disabled',
		dayOtherMonth: 'time-keeper-day--other-month',
		dayWeekend: 'time-keeper-day--weekend',
		dayFocused: 'time-keeper-day--focused',
		dayInRange: 'time-keeper-day--in-range',
		dayRangeStart: 'time-keeper-day--range-start',
		dayRangeEnd: 'time-keeper-day--range-end',
		dayHoverRange: 'time-keeper-day--hover-range',
		rangeLayout: 'time-keeper-range-layout',
		calendars: 'time-keeper-calendars',
		panel: 'time-keeper-panel',
		panelLeft: 'time-keeper-panel--left',
		panelRight: 'time-keeper-panel--right',
		spacer: 'time-keeper-spacer',
		rangeDisplay: 'time-keeper-range-display',
		rangeStart: 'time-keeper-start',
		rangeEnd: 'time-keeper-end',
		rangeSeparator: 'time-keeper-separator',
		buttons: 'time-keeper-buttons',
		actions: 'time-keeper-actions',
		clearBtn: 'time-keeper-clear',
		cancelBtn: 'time-keeper-cancel',
		applyBtn: 'time-keeper-apply',
		hasTime: 'time-keeper--time',
		time: 'time-keeper-time',
		timeGroup: 'time-keeper-time-group',
		timeLabel: 'time-keeper-time-label',
		timeSeparator: 'time-keeper-time-separator',
		hourSelect: 'time-keeper-hour',
		minuteSelect: 'time-keeper-minute',
		secondSelect: 'time-keeper-second',
		periodSelect: 'time-keeper-period',
		times: 'time-keeper-times',
		timeStart: 'time-keeper-time--start',
		timeEnd: 'time-keeper-time--end',
		presetsDropdown: 'time-keeper-presets-dropdown',
		presetsSelect: 'time-keeper-presets-select'
	};

	// What Tab moves between inside an open picker
	var FOCUSABLE_SELECTORS = [
		'button:not([disabled])',
		'select:not([disabled])',
		'[tabindex]:not([tabindex="-1"])'
	].join(', ');

	var DRAG_DISTANCE = 8;                   // px a pointer moves before a press on a day is a drag
	var SWIPE_DISTANCE = 40;                 // px a finger travels sideways to turn the month
	var SWIPE_TIME = 800;                    // ms a swipe may take

	var instances = new WeakMap();           // input element -> picker
	var live = [];                           // every picker not yet destroyed
	var idCounter = 0;

	function clampInt(value, min, max) {
		value = parseInt(value, 10);
		if (isNaN(value)) { value = min; }
		return Math.max(min, Math.min(max, value));
	}

	// =========================================================================
	// Picker Constructor
	// =========================================================================

	/**
	 * A picker on one input
	 * @param {string|HTMLElement} target - The input, or a selector for it
	 * @param {Object} [options]
	 */
	function Picker(target, options) {
		var element = resolveElement(target);
		if (!element) {
			logError('[TimeKeeper] Element not found:', target);
			return;
		}

		if (instances.has(element)) {
			return instances.get(element);
		}

		this.el = element;
		this.id = element.id || ('time-keeper-' + (++idCounter));
		this.options = Object.assign({}, DEFAULTS, options || {});
		this.pickerEl = null;
		this.isOpen = false;
		this.isInline = false;

		// Single mode
		this.selectedDate = null;
		this.viewDate = new Date();        // Month on show (the left calendar in range mode)
		this.focusedDate = null;           // Day the keyboard is on
		this.originalValue = null;         // Value before opening, for Cancel

		// Range mode
		this.startDate = null;
		this.endDate = null;
		this.hoverDate = null;             // Day under the pointer while the end is being chosen
		this.isSelectingEnd = false;
		this.rightViewDate = null;         // Month of the right calendar
		this.originalStartDate = null;
		this.originalEndDate = null;

		// Time, single mode
		this.hour = 0;
		this.minute = 0;
		this.second = 0;
		this.originalHour = 0;
		this.originalMinute = 0;
		this.originalSecond = 0;

		// Time, range mode
		this.startHour = 0;
		this.startMinute = 0;
		this.startSecond = 0;
		this.endHour = 23;
		this.endMinute = 59;
		this.endSecond = 59;
		this.originalStartHour = 0;
		this.originalStartMinute = 0;
		this.originalStartSecond = 0;
		this.originalEndHour = 23;
		this.originalEndMinute = 59;
		this.originalEndSecond = 59;

		this._boundOnTriggerClick = this._onTriggerClick.bind(this);
		this._boundOnTriggerKeydown = this._onTriggerKeydown.bind(this);
		this._boundOnOutsideClick = this._onOutsideClick.bind(this);
		this._boundOnKeydown = this._onKeydown.bind(this);
		this._boundOnResize = this._onResize.bind(this);

		this._isRendering = false;
		this._insideClick = null;          // The click event last seen inside the picker
		this._swallowClick = false;        // A drag has just ended: the click it leaves is not a choice
		this._pointer = null;              // The press in progress
		this._forcedCompact = false;       // The window was too narrow for the size asked for
		this._currentSize = 'default';
		this._outsideTimer = null;
		this._hadReadonly = element.hasAttribute('readonly');
		this._hadAutocomplete = element.getAttribute('autocomplete');

		instances.set(element, this);
		live.push(this);

		this._init();
	}

	// =========================================================================
	// Prototype Methods
	// =========================================================================

	Picker.prototype = {
		constructor: Picker,

		// =====================================================================
		// Initialization
		// =====================================================================

		_init: function() {
			this._readDataAttributes();
			this._parseOptions();
			this._readInputValue();

			if (this.options.container) {
				this.isInline = true;
				this._createPicker();
				this._renderInline();
			} else {
				this._bindTrigger();
				// the calendar writes the input, typing does not
				this.el.setAttribute('readonly', 'readonly');
				this.el.setAttribute('autocomplete', 'off');
				this.el.setAttribute('aria-haspopup', 'dialog');
				this.el.setAttribute('aria-expanded', 'false');
			}
		},

		/**
		 * Read options from data attributes. An attribute wins over the option of the
		 * same name passed to init().
		 * @private
		 */
		_readDataAttributes: function() {
			var el = this.el;
			var opts = this.options;

			DATA_OPTIONS.forEach(function(row) {
				var value = el.getAttribute(row[0]);
				if (value === null) { return; }

				switch (row[2]) {
					case 'bool':
						if (value === 'true' || value === '') { opts[row[1]] = true; }
						if (value === 'false') { opts[row[1]] = false; }
						break;
					case 'int':
						if (!isNaN(parseInt(value, 10))) { opts[row[1]] = parseInt(value, 10); }
						break;
					case 'json':
						try {
							opts[row[1]] = JSON.parse(value);
						} catch (e) {
							logWarn('[TimeKeeper] ' + row[0] + ' is not JSON:', value);
						}
						break;
					default:
						if (value) { opts[row[1]] = value; }
				}
			});
		},

		_parseOptions: function() {
			var opts = this.options;

			opts.minDate = opts.minDate ? parse(opts.minDate) : null;
			opts.maxDate = opts.maxDate ? parse(opts.maxDate) : null;

			if (!(opts.weekStarts >= 0 && opts.weekStarts <= 6)) {
				opts.weekStarts = 0;
			}

			if (!(opts.timePickerIncrement >= 1 && opts.timePickerIncrement <= 60)) {
				opts.timePickerIncrement = 15;
			}

			if (opts.mode === 'range') {
				if (opts.numberOfMonths === 1) {
					opts.numberOfMonths = 2;
				}
				this.rightViewDate = addMonths(startOfMonth(this.viewDate), 1);
			}

			// a calendar drawn in the page has no Apply button: each choice is written at once
			if (opts.container) {
				opts.autoApply = true;
			}
		},

		/**
		 * Read a date the way the input shows one: by the format, then as an ISO string
		 * @private
		 */
		_parseText: function(text) {
			text = String(text).trim();
			if (!text) { return null; }
			return parsePattern(text, this.options.format, this._namesLocale()) || parse(text);
		},

		/**
		 * Take the value the input already holds
		 * @private
		 */
		_readInputValue: function() {
			var text = this.el.value;
			if (!text) { return; }

			var opts = this.options;
			var hasTime = this._hasTimePicker();

			if (this._isRangeMode()) {
				var parts = opts.separator ? text.split(opts.separator) : [text];
				var start = this._parseText(parts[0]);
				var end = parts.length > 1 ? this._parseText(parts.slice(1).join(opts.separator)) : null;
				if (start && end && isBefore(end, start)) {
					var swap = start;
					start = end;
					end = swap;
				}
				if (start) {
					this.startDate = startOfDay(start);
					this.viewDate = startOfMonth(start);
					this.rightViewDate = addMonths(this.viewDate, 1);
					if (hasTime) {
						this.startHour = start.getHours();
						this.startMinute = start.getMinutes();
						this.startSecond = start.getSeconds();
					}
				}
				if (start && end) {
					this.endDate = startOfDay(end);
					if (hasTime && hasTimeTokens(opts.format)) {
						this.endHour = end.getHours();
						this.endMinute = end.getMinutes();
						this.endSecond = end.getSeconds();
					}
				}
				return;
			}

			var date = this._parseText(text);
			if (!date) { return; }
			if (hasTime) {
				this.hour = date.getHours();
				this.minute = date.getMinutes();
				this.second = date.getSeconds();
				date = startOfDay(date);
			}
			this.selectedDate = date;
			this.viewDate = new Date(date);
		},

		_isRangeMode: function() {
			return this.options.mode === 'range';
		},

		_hasTimePicker: function() {
			return this.options.timePicker === true;
		},

		_namesLocale: function() {
			return this.options.locale || defaultLocale();
		},

		/**
		 * The size in use: the one asked for, or a smaller one the window has room for
		 * @private
		 * @returns {string} 'default', 'small' or 'compact'
		 */
		_determineSize: function() {
			var requested = this.options.size || 'default';

			if (this._forcedCompact) {
				return 'compact';
			}
			if (this.options.autoSize === false) {
				return requested;
			}

			var width = window.innerWidth;

			if (this._isRangeMode()) {
				// two calendars side by side need about 555px, small ones about 470px
				if (width < 480) {
					return 'compact';
				}
				if (width < 580 && requested === 'default') {
					return 'small';
				}
			} else {
				// one calendar needs about 300px, a small one 240px, a compact one 210px
				if (width < 280) {
					return 'compact';
				}
				if (width < 320 && requested === 'default') {
					return 'small';
				}
			}

			return requested;
		},

		/**
		 * @private
		 * @returns {string} 'horizontal' (two calendars side by side) or 'compact' (one)
		 */
		_determineLayout: function() {
			return this._isRangeMode() && this._determineSize() === 'compact' ? 'compact' : 'horizontal';
		},

		_updateSizeClass: function() {
			if (!this.pickerEl) { return; }

			var size = this._determineSize();
			var list = this.pickerEl.classList;

			list.toggle(CSS.small, size === 'small');
			list.toggle(CSS.compact, size === 'compact');
			list.toggle(CSS.layoutHorizontal, this._isRangeMode() && size !== 'compact');

			this._currentSize = size;
		},

		// =====================================================================
		// Trigger
		// =====================================================================

		_bindTrigger: function() {
			this.el.addEventListener('click', this._boundOnTriggerClick);
			this.el.addEventListener('keydown', this._boundOnTriggerKeydown);
		},

		_unbindTrigger: function() {
			this.el.removeEventListener('click', this._boundOnTriggerClick);
			this.el.removeEventListener('keydown', this._boundOnTriggerKeydown);
		},

		_onTriggerClick: function(e) {
			e.preventDefault();
			this.toggle();
		},

		/**
		 * Enter, Space and Down open the calendar from the input
		 * @private
		 */
		_onTriggerKeydown: function(e) {
			if (this.isOpen || e.ctrlKey || e.metaKey) { return; }
			if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				// this key is still on its way up to the document
				e.stopPropagation();
				this.open();
			}
		},

		// =====================================================================
		// Picker Creation
		// =====================================================================

		_createPicker: function() {
			var self = this;
			var opts = this.options;
			var el = document.createElement('div');

			this.pickerEl = el;
			el.className = CSS.picker;
			el.id = this.id + '-picker';
			el.setAttribute('aria-label', this._isRangeMode() ? translate('datePicker.chooseRange', 'Choose date range') : translate('datePicker.chooseDate', 'Choose date'));

			if (this.isInline) {
				el.classList.add(CSS.inline);
				el.setAttribute('role', 'group');
			} else {
				el.setAttribute('role', 'dialog');
				el.setAttribute('aria-modal', 'true');
				this.el.setAttribute('aria-controls', el.id);
			}

			if (this._isRangeMode()) {
				el.classList.add(CSS.range);
				if (opts.ranges === false) {
					el.classList.add(CSS.noPresets);
				}
			}

			if (this._hasTimePicker()) {
				el.classList.add(CSS.hasTime);
			}

			// One set of listeners on the root: what is inside is redrawn often
			el.addEventListener('click', function(e) { self._onPickerClick(e); });
			el.addEventListener('change', function(e) { self._onPickerChange(e); });
			el.addEventListener('mouseover', function(e) { self._onPickerMouseOver(e); });
			el.addEventListener('mouseleave', function() { self._clearHover(); });
			el.addEventListener('pointerdown', function(e) { self._onPointerDown(e); });
			el.addEventListener('pointermove', function(e) { self._onPointerMove(e); });
			el.addEventListener('pointerup', function(e) { self._onPointerUp(e); });
			el.addEventListener('pointercancel', function(e) { self._onPointerCancel(e); });
			if (this.isInline) {
				el.addEventListener('keydown', this._boundOnKeydown);
			}

			this._updateSizeClass();
			this._render();
		},

		/**
		 * What has the focus inside the picker, in terms that outlive a redraw
		 * @private
		 */
		_focusKey: function() {
			var active = document.activeElement;
			if (!active || !this.pickerEl || active === this.pickerEl || !this.pickerEl.contains(active)) {
				return null;
			}
			var panel = active.closest('.' + CSS.panel);
			return {
				date: active.getAttribute('data-date'),
				side: active.getAttribute('data-side'),
				panel: panel ? (panel.classList.contains(CSS.panelRight) ? CSS.panelRight : CSS.panelLeft) : null,
				name: (active.getAttribute('class') || '').split(/\s+/)[0]
			};
		},

		_restoreFocus: function(key) {
			if (!key) { return; }

			var scope = (key.panel && this.pickerEl.querySelector('.' + key.panel)) || this.pickerEl;
			var found = null;

			if (key.date) {
				found = scope.querySelector('[data-date="' + key.date + '"]') ||
					this.pickerEl.querySelector('[data-date="' + key.date + '"]');
			} else if (key.name) {
				found = scope.querySelector('.' + key.name + (key.side ? '[data-side="' + key.side + '"]' : ''));
			}

			if (found && !found.disabled) {
				found.focus({ preventScroll: true });
			}
		},

		/**
		 * Draw the picker's content again from its state
		 * @private
		 */
		_render: function() {
			if (!this.pickerEl || this._isRendering) { return; }
			this._isRendering = true;

			var focus = this._focusKey();

			try {
				this.pickerEl.textContent = '';

				if (this._isRangeMode()) {
					this._renderRangeLayout().appendTo(this.pickerEl);
				} else {
					this._renderHeader().appendTo(this.pickerEl);
					this._renderCalendar(this.viewDate).appendTo(this.pickerEl);

					if (this._hasTimePicker()) {
						this._renderTimePicker().appendTo(this.pickerEl);
					}
					if (!this.options.autoApply && !this.isInline) {
						this._renderActions().appendTo(this.pickerEl);
					}
				}

				this._restoreFocus(focus);
			} finally {
				this._isRendering = false;
			}
		},

		/**
		 * Range mode: presets, two calendars (one when compact), times and actions
		 * @private
		 * @returns {ElementWrapper}
		 */
		_renderRangeLayout: function() {
			var opts = this.options;
			var isCompact = this._determineSize() === 'compact';
			var container = make('div').classAdd(CSS.rangeLayout);

			if (opts.ranges !== false) {
				container.child(this._renderPresetsSelect());
			}

			var calendars = make('div').classAdd(CSS.calendars);
			calendars.child(this._renderCalendarPanel('left', this.viewDate, isCompact));
			if (!isCompact) {
				calendars.child(this._renderCalendarPanel('right', this.rightViewDate, false));
			}
			container.child(calendars);

			if (this._hasTimePicker()) {
				container.child(this._renderTimePickerForRange());
			}

			if (!opts.autoApply && !this.isInline) {
				container.child(this._renderRangeActions());
			}

			return container;
		},

		/**
		 * @private
		 * @returns {ElementWrapper|null}
		 */
		_renderPresetsSelect: function() {
			var self = this;
			var presets = this._getPresets();
			if (!presets || Object.keys(presets).length === 0) {
				return null;
			}

			var select = make('select')
				.classAdd(CSS.presetsSelect)
				.aria('label', translate('datePicker.quickLabel', 'Quick date range selection'))
				.child(make('option').attr('value', '').text(translate('datePicker.quick', 'Quick select...')));

			Object.keys(presets).forEach(function(label) {
				var option = make('option').attr('value', label).text(label);
				if (self._isPresetActive(presets[label])) {
					option.attr('selected', 'selected');
				}
				select.child(option);
			});

			return make('div').classAdd(CSS.presetsDropdown).child(select);
		},

		/**
		 * One calendar of range mode with its header
		 * @private
		 * @param {string} side - 'left' or 'right'
		 * @param {Date} viewDate - The month to show
		 * @param {boolean} isCompact - The only calendar, so it carries both arrows
		 * @returns {ElementWrapper}
		 */
		_renderCalendarPanel: function(side, viewDate, isCompact) {
			var isLeft = side === 'left';
			var panel = make('div').classAdd(CSS.panel, isLeft ? CSS.panelLeft : CSS.panelRight);
			var header = make('div').classAdd(CSS.header);

			header.child(isLeft ? this._renderArrow('previous') : make('span').classAdd(CSS.spacer));
			header.child(this._renderTitle(viewDate, side));
			header.child(!isLeft || isCompact ? this._renderArrow('next') : make('span').classAdd(CSS.spacer));

			panel.child(header);
			panel.child(this._renderCalendar(viewDate));

			return panel;
		},

		_renderArrow: function(direction) {
			var previous = direction === 'previous';
			return make('button')
				.attr('type', 'button')
				.classAdd(previous ? CSS.prev : CSS.next)
				.aria('label', previous ? translate('datePicker.prevMonth', 'Previous month') : translate('datePicker.nextMonth', 'Next month'))
				.child(icon(direction));
		},

		/**
		 * The month and year of a calendar: two selects, or plain text
		 * @private
		 * @param {Date} viewDate
		 * @param {string} [side] - 'left' or 'right' in range mode
		 * @returns {ElementWrapper}
		 */
		_renderTitle: function(viewDate, side) {
			var title = make('div').classAdd(CSS.title);

			if (this.options.showDropdowns) {
				title.child(this._renderMonthSelect(viewDate, side), this._renderYearSelect(viewDate, side));
			} else {
				var monthName = intlFormat(viewDate, { month: 'long' }, this._namesLocale());
				title.child(make('span').classAdd(CSS.monthLabel).attr('aria-live', 'polite').text(monthName + ' ' + viewDate.getFullYear()));
			}

			return title;
		},

		_renderMonthSelect: function(viewDate, side) {
			var currentMonth = viewDate.getMonth();
			var monthNames = getMonthNames(this._namesLocale(), 'long');
			var select = make('select').classAdd(CSS.monthSelect).aria('label', translate('datePicker.month', 'Month'));

			if (side) {
				select.data('side', side);
			}

			for (var i = 0; i < 12; i++) {
				var option = make('option').attr('value', i).text(monthNames[i]);
				if (i === currentMonth) { option.attr('selected', 'selected'); }
				select.child(option);
			}

			return select;
		},

		/**
		 * The years on offer run from the limits, or from a hundred years back to twenty
		 * ahead, and always hold the year on show
		 * @private
		 */
		_renderYearSelect: function(viewDate, side) {
			var opts = this.options;
			var currentYear = viewDate.getFullYear();
			var thisYear = new Date().getFullYear();
			var minYear = Math.min(opts.minDate ? opts.minDate.getFullYear() : thisYear - 100, currentYear);
			var maxYear = Math.max(opts.maxDate ? opts.maxDate.getFullYear() : thisYear + 20, currentYear);
			var select = make('select').classAdd(CSS.yearSelect).aria('label', translate('datePicker.year', 'Year'));

			if (side) {
				select.data('side', side);
			}

			for (var y = maxYear; y >= minYear; y--) {
				var option = make('option').attr('value', y).text(y);
				if (y === currentYear) { option.attr('selected', 'selected'); }
				select.child(option);
			}

			return select;
		},

		/**
		 * Header of single mode: arrows either side of the month and year
		 * @private
		 * @returns {ElementWrapper}
		 */
		_renderHeader: function() {
			return make('div').classAdd(CSS.header).child(
				this._renderArrow('previous'),
				this._renderTitle(this.viewDate),
				this._renderArrow('next')
			);
		},

		/**
		 * The grid of one month
		 * @private
		 * @param {Date} viewDate
		 * @returns {ElementWrapper}
		 */
		_renderCalendar: function(viewDate) {
			var self = this;
			var opts = this.options;
			var localeTag = this._namesLocale();
			var dayNames = getDayNames(localeTag, 'short', opts.weekStarts);
			var fullDayNames = getDayNames(localeTag, 'long', opts.weekStarts);
			var grid = generateMonthGrid(viewDate, opts.weekStarts);

			var table = make('table').classAdd(CSS.calendar).attr('role', 'grid')
				.aria('label', intlFormat(viewDate, { month: 'long', year: 'numeric' }, localeTag));

			var headerRow = make('tr');
			if (opts.showWeekNumbers) {
				headerRow.child(make('th').classAdd(CSS.weekNumber).attr('scope', 'col').aria('label', translate('datePicker.week', 'Week')));
			}
			for (var d = 0; d < 7; d++) {
				headerRow.child(
					make('th').attr('scope', 'col').attr('role', 'columnheader').attr('abbr', fullDayNames[d]).text(dayNames[d])
				);
			}
			table.child(make('thead').child(headerRow));

			var tbody = make('tbody');
			grid.forEach(function(week) {
				var row = make('tr');

				if (opts.showWeekNumbers) {
					// the week of a row is the week of its Thursday
					var thursday = week.filter(function(info) { return info.date.getDay() === 4; })[0];
					row.child(make('td').classAdd(CSS.weekNumber).text(getWeekNumber(thursday.date)));
				}

				week.forEach(function(info) {
					row.child(self._renderDay(info));
				});

				tbody.child(row);
			});
			table.child(tbody);

			return table;
		},

		/**
		 * One day of the grid
		 * @private
		 * @param {Object} info - A day from generateMonthGrid
		 * @returns {ElementWrapper}
		 */
		_renderDay: function(info) {
			var date = info.date;
			var isRangeMode = this._isRangeMode();
			var td = make('td').classAdd(CSS.day);
			var isSelected;

			if (info.isToday) { td.classAdd(CSS.dayToday); }
			if (info.isWeekend) { td.classAdd(CSS.dayWeekend); }
			if (!info.isCurrentMonth) { td.classAdd(CSS.dayOtherMonth); }

			if (isRangeMode) {
				var isRangeStart = this._isRangeStart(date);
				var isRangeEnd = this._isRangeEnd(date);

				isSelected = isRangeStart || isRangeEnd;
				if (isRangeStart) { td.classAdd(CSS.dayRangeStart, CSS.daySelected); }
				if (isRangeEnd) { td.classAdd(CSS.dayRangeEnd, CSS.daySelected); }
				if (!isSelected && this._isInSelectedRange(date)) { td.classAdd(CSS.dayInRange); }
				if (this._isInHoverRange(date)) { td.classAdd(CSS.dayHoverRange); }
			} else {
				isSelected = !!this.selectedDate && isSameDay(date, this.selectedDate);
				if (isSelected) { td.classAdd(CSS.daySelected); }
			}

			var isFocused = !!this.focusedDate && isSameDay(date, this.focusedDate);
			if (isFocused) { td.classAdd(CSS.dayFocused); }

			var isDisabled = this._isDateDisabled(date);
			if (isDisabled) { td.classAdd(CSS.dayDisabled); }

			td.attr('role', 'gridcell')
				.data('date', info.dateString)
				.aria('label', intlFormat(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }, this._namesLocale()))
				.aria('selected', isSelected ? 'true' : 'false');

			if (info.isToday) {
				td.aria('current', 'date');
			}

			if (isDisabled) {
				td.aria('disabled', 'true').attr('tabindex', '-1');
			} else {
				// one day takes Tab: the one the keyboard is on, else the chosen one
				td.attr('tabindex', (isFocused || (!this.focusedDate && isSelected)) ? '0' : '-1');
			}

			td.child(make('span').text(date.getDate()));

			return td;
		},

		// =====================================================================
		// Time Rendering
		// =====================================================================

		/**
		 * @private
		 * @param {string} label
		 * @param {number} hour
		 * @param {number} minute
		 * @param {number} second
		 * @param {string} [side] - 'start' or 'end' in range mode
		 * @returns {ElementWrapper}
		 */
		_renderTimeGroup: function(label, hour, minute, second, side) {
			var opts = this.options;
			var group = make('div').classAdd(CSS.timeGroup).attr('role', 'group').aria('label', label).child(
				make('span').classAdd(CSS.timeLabel).text(label),
				this._renderHourSelect(hour, side),
				make('span').classAdd(CSS.timeSeparator).aria('hidden', 'true').text(':'),
				this._renderMinuteSelect(minute, side)
			);

			if (opts.timePickerSeconds) {
				group.child(
					make('span').classAdd(CSS.timeSeparator).aria('hidden', 'true').text(':'),
					this._renderSecondSelect(second, side)
				);
			}

			if (!opts.timePicker24Hour) {
				group.child(this._renderPeriodSelect(hour, side));
			}

			return group;
		},

		_renderTimePicker: function() {
			return make('div').classAdd(CSS.time).child(
				this._renderTimeGroup(translate('datePicker.time', 'Time'), this.hour, this.minute, this.second)
			);
		},

		_renderTimePickerForRange: function() {
			return make('div').classAdd(CSS.times).child(
				make('div').classAdd(CSS.time, CSS.timeStart).child(
					this._renderTimeGroup(translate('datePicker.startTime', 'Start Time'), this.startHour, this.startMinute, this.startSecond, 'start')
				),
				make('div').classAdd(CSS.time, CSS.timeEnd).child(
					this._renderTimeGroup(translate('datePicker.endTime', 'End Time'), this.endHour, this.endMinute, this.endSecond, 'end')
				)
			);
		},

		_renderNumberSelect: function(className, label, values, selected, side) {
			var select = make('select').classAdd(className).aria('label', label);

			if (side) {
				select.data('side', side);
			}

			values.forEach(function(value) {
				var option = make('option').attr('value', value).text(pad2(value));
				if (value === selected) { option.attr('selected', 'selected'); }
				select.child(option);
			});

			return select;
		},

		/**
		 * @private
		 * @param {number} selectedHour - 0-23
		 * @param {string} [side]
		 */
		_renderHourSelect: function(selectedHour, side) {
			var values = [];
			var selected = selectedHour;
			var h;

			if (this.options.timePicker24Hour) {
				for (h = 0; h < 24; h++) { values.push(h); }
			} else {
				// 12, then 1 to 11
				for (h = 0; h < 12; h++) { values.push(h === 0 ? 12 : h); }
				selected = selectedHour % 12 === 0 ? 12 : selectedHour % 12;
			}

			return this._renderNumberSelect(CSS.hourSelect, translate('datePicker.hour', 'Hour'), values, selected, side);
		},

		/**
		 * The minutes on offer step by timePickerIncrement. A minute between two of
		 * them shows as the one below it.
		 * @private
		 */
		_renderMinuteSelect: function(selectedMinute, side) {
			var increment = this.options.timePickerIncrement;
			var values = [];

			for (var m = 0; m < 60; m += increment) { values.push(m); }

			return this._renderNumberSelect(CSS.minuteSelect, translate('datePicker.minute', 'Minute'), values,
				selectedMinute - (selectedMinute % increment), side);
		},

		_renderSecondSelect: function(selectedSecond, side) {
			var values = [];

			for (var s = 0; s < 60; s++) { values.push(s); }

			return this._renderNumberSelect(CSS.secondSelect, translate('datePicker.second', 'Second'), values, selectedSecond, side);
		},

		/**
		 * @private
		 * @param {number} hour - 0-23
		 * @param {string} [side]
		 */
		_renderPeriodSelect: function(hour, side) {
			var select = make('select').classAdd(CSS.periodSelect).aria('label', translate('datePicker.period', 'AM or PM'));
			var am = make('option').attr('value', 'AM').text('AM');
			var pm = make('option').attr('value', 'PM').text('PM');

			if (side) {
				select.data('side', side);
			}

			(hour < 12 ? am : pm).attr('selected', 'selected');

			return select.child(am, pm);
		},

		_renderButtons: function() {
			return [
				button(CSS.clearBtn, translate('common.clear', 'Clear')),
				button(CSS.cancelBtn, translate('common.cancel', 'Cancel')),
				button(CSS.applyBtn, translate('common.apply', 'Apply'))
			];
		},

		_renderActions: function() {
			var actions = make('div').classAdd(CSS.actions);
			return actions.child.apply(actions, this._renderButtons());
		},

		/**
		 * Range mode: the two dates in words, then the buttons
		 * @private
		 */
		_renderRangeActions: function() {
			var opts = this.options;
			var localeTag = this._namesLocale();
			var startStr = this.startDate ? formatPattern(this.startDate, opts.format, localeTag, this._timeOf('start')) : translate('datePicker.startDate', 'Start Date');
			var endStr = this.endDate ? formatPattern(this.endDate, opts.format, localeTag, this._timeOf('end')) : translate('datePicker.endDate', 'End Date');
			var buttons = make('div').classAdd(CSS.buttons);

			return make('div').classAdd(CSS.actions).child(
				make('div').classAdd(CSS.rangeDisplay).attr('aria-live', 'polite').child(
					make('span').classAdd(CSS.rangeStart).text(startStr),
					make('span').classAdd(CSS.rangeSeparator).text(opts.separator),
					make('span').classAdd(CSS.rangeEnd).text(endStr)
				),
				buttons.child.apply(buttons, this._renderButtons())
			);
		},

		_renderInline: function() {
			var container = resolveElement(this.options.container);
			if (!container) {
				logWarn('[TimeKeeper] container not found:', this.options.container);
				return;
			}
			container.appendChild(this.pickerEl);
			this.pickerEl.classList.add(CSS.open);
		},

		// =====================================================================
		// Events Inside The Picker
		// =====================================================================

		_dayCell: function(target) {
			var cell = target && target.closest ? target.closest('.' + CSS.day) : null;
			return cell && this.pickerEl.contains(cell) ? cell : null;
		},

		_cellDate: function(cell) {
			if (!cell || cell.classList.contains(CSS.dayDisabled)) { return null; }
			return parse(cell.getAttribute('data-date'));
		},

		_dateAtPoint: function(x, y) {
			return this._cellDate(this._dayCell(document.elementFromPoint(x, y)));
		},

		_onPickerClick: function(e) {
			// the document's listener hears this click next and must not take it for one outside
			this._insideClick = e;

			if (this._swallowClick) {
				this._swallowClick = false;
				return;
			}

			var target = e.target;
			if (!target || !target.closest) { return; }

			if (target.closest('.' + CSS.prev)) {
				e.preventDefault();
				this._goToPrevMonth();
			} else if (target.closest('.' + CSS.next)) {
				e.preventDefault();
				this._goToNextMonth();
			} else if (target.closest('.' + CSS.clearBtn)) {
				e.preventDefault();
				this._onClearClick();
			} else if (target.closest('.' + CSS.cancelBtn)) {
				e.preventDefault();
				this._onCancelClick();
			} else if (target.closest('.' + CSS.applyBtn)) {
				e.preventDefault();
				this._onApplyClick();
			} else {
				var date = this._cellDate(this._dayCell(target));
				if (date) {
					this._selectDate(date);
				}
			}
		},

		/**
		 * A select inside the picker changed. The event stops here: the page hears
		 * 'change' from the input alone.
		 * @private
		 */
		_onPickerChange: function(e) {
			var target = e.target;
			if (!target || !target.classList) { return; }

			e.stopPropagation();

			var list = target.classList;
			var side = target.getAttribute('data-side');
			var number = parseInt(target.value, 10);

			if (list.contains(CSS.monthSelect)) {
				if (this._isRangeMode()) {
					this._onMonthSelectChange(side, number);
				} else {
					this._goToMonth(number, this.viewDate.getFullYear());
				}
			} else if (list.contains(CSS.yearSelect)) {
				if (this._isRangeMode()) {
					this._onYearSelectChange(side, number);
				} else {
					this._goToMonth(this.viewDate.getMonth(), number);
				}
			} else if (list.contains(CSS.presetsSelect)) {
				if (target.value) {
					this._onPresetClick(target.value);
				}
			} else if (list.contains(CSS.hourSelect)) {
				this._onHourChange(number, side);
			} else if (list.contains(CSS.minuteSelect)) {
				this._onMinuteChange(number, side);
			} else if (list.contains(CSS.secondSelect)) {
				this._onSecondChange(number, side);
			} else if (list.contains(CSS.periodSelect)) {
				this._onPeriodChange(target.value, side);
			}
		},

		/**
		 * While the end of a range is being chosen, the days up to the pointer are shaded
		 * @private
		 */
		_onPickerMouseOver: function(e) {
			if (!this._isRangeMode() || !this.isSelectingEnd || (this._pointer && this._pointer.mode)) { return; }

			if (!e.target.closest || !e.target.closest('.' + CSS.calendar)) {
				this._clearHover();
				return;
			}

			var date = this._cellDate(this._dayCell(e.target));
			if (date && (!this.hoverDate || !isSameDay(date, this.hoverDate))) {
				this.hoverDate = date;
				this._render();
			}
		},

		_clearHover: function() {
			if (this._isRangeMode() && this.hoverDate && !(this._pointer && this._pointer.mode)) {
				this.hoverDate = null;
				this._render();
			}
		},

		// =====================================================================
		// Pointer: drag a range, swipe a month
		// =====================================================================

		_onPointerDown: function(e) {
			if (e.button) { return; }

			this._pointer = {
				id: e.pointerId,
				type: e.pointerType,
				x: e.clientX,
				y: e.clientY,
				time: Date.now(),
				date: this._cellDate(this._dayCell(e.target)),
				mode: null                   // 'new', 'extend-start' or 'extend-end' once it is a drag
			};
		},

		_onPointerMove: function(e) {
			var pointer = this._pointer;
			if (!pointer || pointer.id !== e.pointerId) { return; }

			if (!pointer.mode) {
				if (!this._isRangeMode() || !pointer.date) { return; }
				if (Math.abs(e.clientX - pointer.x) < DRAG_DISTANCE && Math.abs(e.clientY - pointer.y) < DRAG_DISTANCE) { return; }

				pointer.mode = this._beginDrag(startOfDay(pointer.date));
				try {
					this.pickerEl.setPointerCapture(e.pointerId);
				} catch (err) {
					// no capture: the drag ends where the pointer leaves the picker
				}
			}

			var date = this._dateAtPoint(e.clientX, e.clientY);
			if (date) {
				this._dragTo(pointer, startOfDay(date));
			}
		},

		_onPointerUp: function(e) {
			var self = this;
			var pointer = this._pointer;
			if (!pointer || pointer.id !== e.pointerId) { return; }
			this._pointer = null;

			if (pointer.mode) {
				// the click this release leaves behind is the drag's own
				this._swallowClick = true;
				setTimeout(function() { self._swallowClick = false; }, 0);
				this._endDrag(pointer, this._dateAtPoint(e.clientX, e.clientY));
				return;
			}

			if (pointer.type === 'mouse' || (this._isRangeMode() && pointer.date)) { return; }

			var dx = e.clientX - pointer.x;
			var dy = e.clientY - pointer.y;
			if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - pointer.time <= SWIPE_TIME) {
				if (dx < 0) {
					this._goToNextMonth();
				} else {
					this._goToPrevMonth();
				}
			}
		},

		_onPointerCancel: function(e) {
			var pointer = this._pointer;
			if (!pointer || pointer.id !== e.pointerId) { return; }
			this._pointer = null;

			if (pointer.mode && pointer.mode !== 'new') {
				// a range being stretched goes back to what it was
				this.startDate = pointer.startDate;
				this.endDate = pointer.endDate;
				this._render();
			}
		},

		/**
		 * A press on a day became a drag. On or outside an end of the range it moves
		 * that end, anywhere else it starts a new range.
		 * @private
		 * @returns {string} The drag's mode
		 */
		_beginDrag: function(date) {
			var pointer = this._pointer;
			var mode = 'new';

			pointer.startDate = this.startDate;
			pointer.endDate = this.endDate;

			if (this.startDate && this.endDate && !this.isSelectingEnd) {
				if (!isAfter(date, this.startDate)) {
					mode = 'extend-start';
					this.startDate = date;
				} else if (!isBefore(date, this.endDate)) {
					mode = 'extend-end';
					this.endDate = date;
				}
			}

			if (mode === 'new') {
				this.startDate = date;
				this.endDate = null;
				this.isSelectingEnd = true;
				this.hoverDate = null;
			}

			this._render();
			return mode;
		},

		_dragTo: function(pointer, date) {
			if (pointer.mode === 'extend-start') {
				if (this.endDate && isAfter(date, this.endDate)) {
					this.startDate = this.endDate;
					this.endDate = date;
					pointer.mode = 'extend-end';
				} else if (isSameDay(date, this.startDate)) {
					return;
				} else {
					this.startDate = date;
				}
			} else if (pointer.mode === 'extend-end') {
				if (this.startDate && isBefore(date, this.startDate)) {
					this.endDate = this.startDate;
					this.startDate = date;
					pointer.mode = 'extend-start';
				} else if (isSameDay(date, this.endDate)) {
					return;
				} else {
					this.endDate = date;
				}
			} else {
				if (this.hoverDate && isSameDay(date, this.hoverDate)) { return; }
				this.hoverDate = date;
			}
			this._render();
		},

		_endDrag: function(pointer, date) {
			if (pointer.mode === 'new') {
				if (date) {
					this._selectRangeDate(startOfDay(date));
				}
				return;
			}

			this.isSelectingEnd = false;
			this.hoverDate = null;
			this.focusedDate = pointer.mode === 'extend-start' ? this.startDate : this.endDate;
			this._rangeChosen();
		},

		// =====================================================================
		// Time
		// =====================================================================

		_timeOf: function(side) {
			if (!this._hasTimePicker()) { return null; }
			if (side === 'start') {
				return { hour: this.startHour, minute: this.startMinute, second: this.startSecond };
			}
			if (side === 'end') {
				return { hour: this.endHour, minute: this.endMinute, second: this.endSecond };
			}
			return { hour: this.hour, minute: this.minute, second: this.second };
		},

		/**
		 * The property a time select writes: 'hour', 'startMinute', 'endSecond' ...
		 * @private
		 */
		_timeField: function(unit, side) {
			if (!this._isRangeMode()) { return unit; }
			if (side !== 'start' && side !== 'end') { return null; }
			return side + unit.charAt(0).toUpperCase() + unit.slice(1);
		},

		/**
		 * @private
		 * @param {number} hour - 0-23 on a 24 hour clock, 1-12 on a 12 hour one
		 * @param {string} [side] - 'start' or 'end' in range mode
		 */
		_onHourChange: function(hour, side) {
			var field = this._timeField('hour', side);
			if (!field) { return; }

			this[field] = this.options.timePicker24Hour ? hour : this._convertTo24Hour(hour, this._getCurrentPeriod(side));
			this._onTimeChange();
		},

		_onMinuteChange: function(minute, side) {
			var field = this._timeField('minute', side);
			if (!field) { return; }

			this[field] = minute;
			this._onTimeChange();
		},

		_onSecondChange: function(second, side) {
			var field = this._timeField('second', side);
			if (!field) { return; }

			this[field] = second;
			this._onTimeChange();
		},

		/**
		 * @private
		 * @param {string} period - 'AM' or 'PM'
		 * @param {string} [side]
		 */
		_onPeriodChange: function(period, side) {
			var field = this._timeField('hour', side);
			if (!field) { return; }

			this[field] = this._convertTo24Hour(this._convertTo12Hour(this[field]).hour, period);
			this._onTimeChange();
		},

		/**
		 * A time changed: with autoApply it is written at once, else Apply writes it
		 * @private
		 */
		_onTimeChange: function() {
			if (this.options.autoApply) {
				this._applySelection();
			} else if (this._isRangeMode()) {
				// the two dates in words carry their times
				this._render();
			}
		},

		/**
		 * @private
		 * @param {string} [side]
		 * @returns {string} 'AM' or 'PM', as the picker's select shows
		 */
		_getCurrentPeriod: function(side) {
			if (!this.pickerEl) { return 'AM'; }

			var selector = '.' + CSS.periodSelect;
			if (side) {
				selector += '[data-side="' + side + '"]';
			}

			var periodSelect = this.pickerEl.querySelector(selector);
			return periodSelect ? periodSelect.value : 'AM';
		},

		/**
		 * @private
		 * @param {number} hour - 1-12
		 * @param {string} period - 'AM' or 'PM'
		 * @returns {number} 0-23
		 */
		_convertTo24Hour: function(hour, period) {
			if (period === 'AM') {
				return hour === 12 ? 0 : hour;
			}
			return hour === 12 ? 12 : hour + 12;
		},

		/**
		 * @private
		 * @param {number} hour - 0-23
		 * @returns {Object} { hour: 1-12, period: 'AM'|'PM' }
		 */
		_convertTo12Hour: function(hour) {
			return { hour: hour % 12 === 0 ? 12 : hour % 12, period: hour < 12 ? 'AM' : 'PM' };
		},

		// =====================================================================
		// Month, Year and Presets
		// =====================================================================

		/**
		 * Keep the two calendars of range mode in step: with linkedCalendars the right
		 * one is the month after the left, without it the right one is at least that
		 * @private
		 * @param {string} moved - 'left' or 'right', the one just changed
		 */
		_alignCalendars: function(moved) {
			if (!this._isRangeMode()) { return; }

			if (moved === 'right') {
				if (this.options.linkedCalendars || !isAfter(startOfMonth(this.rightViewDate), startOfMonth(this.viewDate))) {
					this.viewDate = addMonths(this.rightViewDate, -1);
				}
			} else if (this.options.linkedCalendars || !this.rightViewDate || !isAfter(startOfMonth(this.rightViewDate), startOfMonth(this.viewDate))) {
				this.rightViewDate = addMonths(this.viewDate, 1);
			}
		},

		_onMonthSelectChange: function(side, month) {
			if (side === 'right') {
				this.rightViewDate = localDate(this.rightViewDate.getFullYear(), month, 1);
			} else {
				this.viewDate = localDate(this.viewDate.getFullYear(), month, 1);
			}
			this._alignCalendars(side);
			this._render();
		},

		_onYearSelectChange: function(side, year) {
			if (side === 'right') {
				this.rightViewDate = localDate(year, this.rightViewDate.getMonth(), 1);
			} else {
				this.viewDate = localDate(year, this.viewDate.getMonth(), 1);
			}
			this._alignCalendars(side);
			this._render();
		},

		/**
		 * The preset ranges by label, each [start, end]
		 * @private
		 * @returns {Object|null}
		 */
		_getPresets: function() {
			var ranges = this.options.ranges;

			if (ranges === false) {
				return null;
			}

			if (ranges && typeof ranges === 'object') {
				return ranges;
			}

			var today = startOfDay(new Date());
			var yesterday = addDays(today, -1);
			var lastMonth = addMonths(startOfMonth(today), -1);

			var presets = {};
			presets[translate('common.today', 'Today')] = [today, today];
			presets[translate('dateRange.yesterday', 'Yesterday')] = [yesterday, yesterday];
			presets[translate('dateRange.last7', 'Last 7 Days')] = [addDays(today, -6), today];
			presets[translate('dateRange.last30', 'Last 30 Days')] = [addDays(today, -29), today];
			presets[translate('dateRange.thisMonth', 'This Month')] = [startOfMonth(today), startOfDay(endOfMonth(today))];
			presets[translate('dateRange.lastMonth', 'Last Month')] = [lastMonth, startOfDay(endOfMonth(lastMonth))];
			return presets;
		},

		_isPresetActive: function(range) {
			if (!this.startDate || !this.endDate || !range) { return false; }
			return isSameDay(this.startDate, parse(range[0])) && isSameDay(this.endDate, parse(range[1]));
		},

		/**
		 * @private
		 * @param {string} label - A preset's label
		 */
		_onPresetClick: function(label) {
			var presets = this._getPresets();
			if (!presets || !presets[label]) { return; }

			var start = parse(presets[label][0]);
			var end = parse(presets[label][1]);
			if (!start || !end) {
				logWarn('[TimeKeeper] The range "' + label + '" needs two dates');
				return;
			}

			this.startDate = startOfDay(start);
			this.endDate = startOfDay(end);
			this.isSelectingEnd = false;
			this.hoverDate = null;
			this.focusedDate = this.startDate;

			this.viewDate = startOfMonth(this.startDate);
			this.rightViewDate = addMonths(this.viewDate, 1);

			this._rangeChosen();
		},

		// =====================================================================
		// Date Validation
		// =====================================================================

		/**
		 * @private
		 * @param {Date} date
		 * @returns {boolean} true when the day cannot be chosen
		 */
		_isDateDisabled: function(date) {
			var opts = this.options;

			if (opts.minDate && isBefore(date, startOfDay(opts.minDate))) {
				return true;
			}

			if (opts.maxDate && isAfter(date, endOfDay(opts.maxDate))) {
				return true;
			}

			if (opts.disabledDays && opts.disabledDays.length > 0 && opts.disabledDays.indexOf(date.getDay()) !== -1) {
				return true;
			}

			if (typeof opts.disabledDates === 'function') {
				return !!opts.disabledDates(date);
			}

			if (Array.isArray(opts.disabledDates)) {
				for (var i = 0; i < opts.disabledDates.length; i++) {
					var disabled = parse(opts.disabledDates[i]);
					if (disabled && isSameDay(date, disabled)) {
						return true;
					}
				}
			}

			return false;
		},

		// =====================================================================
		// Range Helpers
		// =====================================================================

		_isRangeStart: function(date) {
			return !!this.startDate && isSameDay(date, this.startDate);
		},

		_isRangeEnd: function(date) {
			return !!this.endDate && isSameDay(date, this.endDate);
		},

		_isInSelectedRange: function(date) {
			if (!this.startDate || !this.endDate) { return false; }
			return isInRange(date, this.startDate, endOfDay(this.endDate));
		},

		/**
		 * @private
		 * @returns {boolean} true for a day between the start and the day under the pointer
		 */
		_isInHoverRange: function(date) {
			if (!this.isSelectingEnd || !this.startDate || !this.hoverDate || this.endDate) { return false; }
			if (isSameDay(date, this.startDate) || isSameDay(date, this.hoverDate)) { return false; }

			var start = this.startDate;
			var end = this.hoverDate;
			if (isBefore(end, start)) {
				start = this.hoverDate;
				end = this.startDate;
			}

			return isInRange(date, start, end);
		},

		// =====================================================================
		// Navigation
		// =====================================================================

		_goToPrevMonth: function() {
			this.viewDate = addMonths(startOfMonth(this.viewDate), -1);
			this._alignCalendars('left');
			this._render();
		},

		_goToNextMonth: function() {
			// two unlinked calendars: the Next arrow sits on the right one and moves it alone
			if (this._isRangeMode() && !this.options.linkedCalendars && this._determineSize() !== 'compact') {
				this.rightViewDate = addMonths(startOfMonth(this.rightViewDate), 1);
			} else {
				this.viewDate = addMonths(startOfMonth(this.viewDate), 1);
				this._alignCalendars('left');
			}
			this._render();
		},

		/**
		 * @private
		 * @param {number} month - 0-11
		 * @param {number} year
		 */
		_goToMonth: function(month, year) {
			this.viewDate = localDate(year, month, 1);
			this._alignCalendars('left');
			this._render();
		},

		_goToToday: function() {
			this.viewDate = startOfMonth(new Date());
			this._alignCalendars('left');
			this._render();
		},

		/**
		 * Bring a day's month on show
		 * @private
		 */
		_showDate: function(date) {
			if (isSameMonth(date, this.viewDate)) { return; }

			if (this._isRangeMode() && this._determineSize() !== 'compact') {
				if (isSameMonth(date, this.rightViewDate)) { return; }
				if (isAfter(date, this.viewDate)) {
					this.rightViewDate = startOfMonth(date);
					this._alignCalendars('right');
					return;
				}
			}

			this.viewDate = startOfMonth(date);
			this._alignCalendars('left');
		},

		// =====================================================================
		// Date Selection
		// =====================================================================

		_emit: function(name, detail) {
			detail.instance = this;

			var event = new CustomEvent('timekeeper.' + name, {
				bubbles: true,
				cancelable: true,
				detail: detail
			});
			var proceed = this.el.dispatchEvent(event);

			Bus.emit('timekeeper:' + name, Object.assign({ element: this.el }, detail));

			return proceed;
		},

		_callback: function(name, a, b) {
			var fn = this.options[name];
			if (typeof fn !== 'function') { return; }
			try {
				fn.call(this, a, b);
			} catch (e) {
				logError('[TimeKeeper] ' + name + ' threw:', e);
			}
		},

		_selectDate: function(date) {
			if (this._isRangeMode()) {
				this._selectRangeDate(date);
			} else {
				this._selectSingleDate(date);
			}
		},

		_selectSingleDate: function(date) {
			this.selectedDate = startOfDay(date);
			this.focusedDate = this.selectedDate;

			this._emit('select', { date: this.selectedDate });
			this._callback('onSelect', this.selectedDate);

			if (!this.options.autoApply) {
				this._render();
				return;
			}

			this._applySelection();
			if (this.options.closeOnSelect && !this.isInline) {
				this.close();
			} else {
				this._render();
			}
		},

		/**
		 * The first choice is the start, the second the end. Chosen backwards, they swap.
		 * @private
		 */
		_selectRangeDate: function(date) {
			date = startOfDay(date);
			this.hoverDate = null;
			this.focusedDate = date;

			if (!this.isSelectingEnd || !this.startDate) {
				this.startDate = date;
				this.endDate = null;
				this.isSelectingEnd = true;

				this._emit('select', { start: this.startDate, end: null });
				this._render();
				return;
			}

			if (isBefore(date, this.startDate)) {
				this.endDate = this.startDate;
				this.startDate = date;
			} else {
				this.endDate = date;
			}
			this.isSelectingEnd = false;

			this._rangeChosen();
		},

		/**
		 * Both ends of a range are set: tell the page, then apply or redraw
		 * @private
		 */
		_rangeChosen: function() {
			this._emit('select', { start: this.startDate, end: this.endDate });
			this._callback('onSelect', this.startDate, this.endDate);

			if (!this.options.autoApply) {
				this._render();
				return;
			}

			this._applySelection();
			if (this.options.closeOnSelect && !this.isInline) {
				this.close();
			} else {
				this._render();
			}
		},

		_applySelection: function() {
			if (this._isRangeMode()) {
				this._applyRangeSelection();
			} else {
				this._applySingleSelection();
			}
		},

		_sameTime: function(names) {
			if (!this._hasTimePicker()) { return true; }
			for (var i = 0; i < names.length; i++) {
				var original = 'original' + names[i].charAt(0).toUpperCase() + names[i].slice(1);
				if (this[names[i]] !== this[original]) { return false; }
			}
			return true;
		},

		_keepTime: function(names) {
			for (var i = 0; i < names.length; i++) {
				this['original' + names[i].charAt(0).toUpperCase() + names[i].slice(1)] = this[names[i]];
			}
		},

		_applySingleSelection: function() {
			var oldValue = this.originalValue;
			var newValue = this.selectedDate;
			var times = ['hour', 'minute', 'second'];
			var sameDay = (!oldValue && !newValue) || isSameDay(oldValue, newValue);
			var changed = !sameDay || (!!newValue && !this._sameTime(times));

			this._updateInput();

			this.originalValue = newValue ? new Date(newValue) : null;
			this._keepTime(times);

			if (changed) {
				this._emit('change', { value: newValue, oldValue: oldValue });
				this.el.dispatchEvent(new Event('change', { bubbles: true }));
				this._callback('onChange', newValue, oldValue);
			}
		},

		_applyRangeSelection: function() {
			var oldValue = { start: this.originalStartDate, end: this.originalEndDate };
			var newValue = { start: this.startDate, end: this.endDate };
			var times = ['startHour', 'startMinute', 'startSecond', 'endHour', 'endMinute', 'endSecond'];
			var sameStart = (!oldValue.start && !newValue.start) || isSameDay(oldValue.start, newValue.start);
			var sameEnd = (!oldValue.end && !newValue.end) || isSameDay(oldValue.end, newValue.end);
			var changed = !sameStart || !sameEnd || (!!newValue.start && !this._sameTime(times));

			this._updateInput();

			this.originalStartDate = newValue.start ? new Date(newValue.start) : null;
			this.originalEndDate = newValue.end ? new Date(newValue.end) : null;
			this._keepTime(times);

			if (changed) {
				this._emit('change', { value: newValue, oldValue: oldValue });
				this.el.dispatchEvent(new Event('change', { bubbles: true }));
				this._callback('onChange', newValue, oldValue);
			}
		},

		/**
		 * Write the value into the input by the format
		 * @private
		 */
		_updateInput: function() {
			var opts = this.options;
			var localeTag = this._namesLocale();

			if (!this._isRangeMode()) {
				this.el.value = this.selectedDate ? formatPattern(this.selectedDate, opts.format, localeTag, this._timeOf()) : '';
				return;
			}

			if (!this.startDate) {
				this.el.value = '';
				return;
			}

			var text = formatPattern(this.startDate, opts.format, localeTag, this._timeOf('start')) + opts.separator;
			if (this.endDate) {
				text += formatPattern(this.endDate, opts.format, localeTag, this._timeOf('end'));
			}
			this.el.value = text;
		},

		// =====================================================================
		// Action Handlers
		// =====================================================================

		_onClearClick: function() {
			if (this._isRangeMode()) {
				this.startDate = null;
				this.endDate = null;
				this.isSelectingEnd = false;
				this.hoverDate = null;
				this.startHour = 0;
				this.startMinute = 0;
				this.startSecond = 0;
				this.endHour = 23;
				this.endMinute = 59;
				this.endSecond = 59;
			} else {
				this.selectedDate = null;
				this.hour = 0;
				this.minute = 0;
				this.second = 0;
			}
			this.focusedDate = null;
			this._render();

			if (this.options.autoApply) {
				this._applySelection();
			}
		},

		/**
		 * Put back what was chosen when the picker opened
		 * @private
		 */
		_restoreOriginal: function() {
			if (this._isRangeMode()) {
				this.startDate = this.originalStartDate;
				this.endDate = this.originalEndDate;
				this.isSelectingEnd = false;
				this.hoverDate = null;
				this.startHour = this.originalStartHour;
				this.startMinute = this.originalStartMinute;
				this.startSecond = this.originalStartSecond;
				this.endHour = this.originalEndHour;
				this.endMinute = this.originalEndMinute;
				this.endSecond = this.originalEndSecond;
			} else {
				this.selectedDate = this.originalValue;
				this.hour = this.originalHour;
				this.minute = this.originalMinute;
				this.second = this.originalSecond;
			}
		},

		_onCancelClick: function() {
			this._restoreOriginal();
			this.close();
		},

		_onApplyClick: function() {
			this._applySelection();
			this.close();
		},

		// =====================================================================
		// Positioning
		// =====================================================================

		/**
		 * Place the popup by its input, inside the window
		 * @private
		 */
		_positionPicker: function() {
			if (!this.pickerEl || this.isInline) { return; }

			this._updateSizeClass();

			var triggerRect = this.el.getBoundingClientRect();
			var pickerRect = this.pickerEl.getBoundingClientRect();
			var scrollTop = window.pageYOffset || document.documentElement.scrollTop;
			var scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
			var viewportWidth = Math.min(window.innerWidth || Infinity, document.documentElement.clientWidth || Infinity);
			var viewportHeight = window.innerHeight || document.documentElement.clientHeight;

			// wider than the window even so: one calendar
			if (this._currentSize !== 'compact' && this._naturalWidth() > viewportWidth - 16) {
				this._forcedCompact = true;
				this._updateSizeClass();
				this._render();
				pickerRect = this.pickerEl.getBoundingClientRect();
			}

			var gap = 4;                     // between the input and the picker
			var padding = 8;                 // kept clear at the window's edges
			var top, left;

			var drops = this.options.drops;
			if (drops === 'auto') {
				var spaceBelow = viewportHeight - triggerRect.bottom;
				var spaceAbove = triggerRect.top;
				drops = (spaceBelow < pickerRect.height + gap && spaceAbove > spaceBelow) ? 'up' : 'down';
			}
			this.pickerEl.classList.toggle(CSS.dropsUp, drops === 'up');

			if (drops === 'up') {
				top = triggerRect.top + scrollTop - pickerRect.height - gap;
			} else {
				top = triggerRect.bottom + scrollTop + gap;
			}

			switch (this.options.opens) {
				case 'left':
					left = triggerRect.right + scrollLeft - pickerRect.width;
					break;
				case 'center':
					left = triggerRect.left + scrollLeft + (triggerRect.width - pickerRect.width) / 2;
					break;
				default:
					left = triggerRect.left + scrollLeft;
			}

			if (left + pickerRect.width > scrollLeft + viewportWidth - padding) {
				left = scrollLeft + viewportWidth - pickerRect.width - padding;
			}
			if (left < scrollLeft + padding) {
				left = scrollLeft + padding;
			}

			if (top + pickerRect.height > scrollTop + viewportHeight - padding) {
				top = scrollTop + viewportHeight - pickerRect.height - padding;
			}
			if (top < scrollTop + padding) {
				top = scrollTop + padding;
			}

			this.pickerEl.style.position = 'absolute';
			this.pickerEl.style.top = Math.round(top) + 'px';
			this.pickerEl.style.left = Math.round(left) + 'px';
		},

		/**
		 * The width the picker asks for, before the stylesheet holds it inside the window
		 * @private
		 */
		_naturalWidth: function() {
			var style = this.pickerEl.style;
			var before = style.maxWidth;
			style.maxWidth = 'none';
			var width = this.pickerEl.getBoundingClientRect().width;
			style.maxWidth = before;
			return width;
		},

		/**
		 * The window changed size while the popup is open
		 * @private
		 */
		_onResize: function() {
			if (!this.isOpen || this.isInline) { return; }

			var before = this._currentSize;
			this._forcedCompact = false;
			this._updateSizeClass();
			if (this._currentSize !== before) {
				this._render();
			}
			this._positionPicker();
		},

		// =====================================================================
		// Keyboard
		// =====================================================================

		/**
		 * Keys while the picker is open. Escape closes from anywhere. The rest move
		 * the day when the focus is on the grid, and are left alone on a select or a
		 * button, which have keys of their own.
		 * @private
		 * @param {KeyboardEvent} e
		 */
		_onKeydown: function(e) {
			if (!this.isOpen && !this.isInline) { return; }

			var key = e.key;

			if (key === 'Escape') {
				if (!this.isInline) {
					this._onCancelClick();
					e.preventDefault();
					e.stopPropagation();
				}
				return;
			}

			if (key === 'Tab') {
				if (!this.isInline) {
					this._trapFocus(e);
				}
				return;
			}

			var target = e.target;
			var inside = !!target && this.pickerEl.contains(target);
			var onGrid = inside && !!target.closest('.' + CSS.calendar);
			var nowhere = !this.isInline && (!target || target === document.body || target === this.pickerEl || target === this.el);
			if (!onGrid && !nowhere) { return; }
			if (e.ctrlKey || e.metaKey || e.altKey) { return; }

			var handled = true;

			switch (key) {
				case 'Enter':
				case ' ':
					if (this.focusedDate && !this._isDateDisabled(this.focusedDate)) {
						this._selectDate(this.focusedDate);
						if (this.isOpen || this.isInline) {
							this._focusCurrentDay();
						}
					}
					break;

				case 'ArrowLeft':
					this._moveFocus(this._isRtl() ? 1 : -1);
					break;

				case 'ArrowRight':
					this._moveFocus(this._isRtl() ? -1 : 1);
					break;

				case 'ArrowUp':
					this._moveFocus(-7);
					break;

				case 'ArrowDown':
					this._moveFocus(7);
					break;

				case 'PageUp':
					this._moveFocusTo(e.shiftKey ? addYears(this._focusBase(), -1) : addMonths(this._focusBase(), -1), -1);
					break;

				case 'PageDown':
					this._moveFocusTo(e.shiftKey ? addYears(this._focusBase(), 1) : addMonths(this._focusBase(), 1), 1);
					break;

				case 'Home':
					this._moveFocusTo(startOfMonth(this._focusBase()), 1);
					break;

				case 'End':
					this._moveFocusTo(startOfDay(endOfMonth(this._focusBase())), -1);
					break;

				default:
					handled = false;
			}

			if (handled) {
				e.preventDefault();
				e.stopPropagation();
			}
		},

		_isRtl: function() {
			return !!this.pickerEl && window.getComputedStyle(this.pickerEl).direction === 'rtl';
		},

		_focusBase: function() {
			return this.focusedDate || this.selectedDate || this.startDate || startOfDay(new Date());
		},

		/**
		 * @private
		 * @param {number} days - Days to move by, negative for back
		 */
		_moveFocus: function(days) {
			this._moveFocusTo(addDays(this._focusBase(), days), days > 0 ? 1 : -1);
		},

		/**
		 * Put the keyboard on a day, or on the nearest day past it that can be chosen
		 * @private
		 * @param {Date} date
		 * @param {number} direction - 1 or -1, the way to look past a disabled day
		 */
		_moveFocusTo: function(date, direction) {
			var attempts = 0;
			while (this._isDateDisabled(date) && attempts < 366) {
				date = addDays(date, direction);
				attempts++;
			}
			if (this._isDateDisabled(date)) { return; }

			this.focusedDate = date;
			this._showDate(date);
			this._render();
			this._focusCurrentDay();
		},

		/**
		 * A day that can be chosen: the one given, else the next after it, else the last before it
		 * @private
		 */
		_nearestEnabled: function(date) {
			var step, candidate, i;
			for (step = 1; step >= -1; step -= 2) {
				candidate = date;
				for (i = 0; i < 366; i++) {
					if (!this._isDateDisabled(candidate)) { return candidate; }
					candidate = addDays(candidate, step);
				}
			}
			return date;
		},

		/**
		 * Give the focus to the day the keyboard is on
		 * @private
		 */
		_focusCurrentDay: function() {
			if (!this.pickerEl) { return; }

			var wanted = this._focusBase();
			var cells = this.pickerEl.querySelectorAll('[data-date="' + toDateString(wanted) + '"]');
			var cell = null;

			// a day shown twice, as its own month and as a neighbour's edge: its own
			for (var i = 0; i < cells.length; i++) {
				if (cells[i].classList.contains(CSS.dayDisabled)) { continue; }
				if (!cell || !cells[i].classList.contains(CSS.dayOtherMonth)) {
					cell = cells[i];
					if (!cell.classList.contains(CSS.dayOtherMonth)) { break; }
				}
			}

			if (!cell) {
				cell = this.pickerEl.querySelector('.' + CSS.day + ':not(.' + CSS.dayDisabled + '):not(.' + CSS.dayOtherMonth + ')') ||
					this.pickerEl.querySelector('.' + CSS.day + ':not(.' + CSS.dayDisabled + ')');
			}

			if (cell) {
				cell.focus({ preventScroll: true });
			}
		},

		/**
		 * Tab goes round inside the open popup
		 * @private
		 * @param {KeyboardEvent} e
		 */
		_trapFocus: function(e) {
			if (!this.pickerEl) { return; }

			var focusable = this.pickerEl.querySelectorAll(FOCUSABLE_SELECTORS);
			if (focusable.length === 0) { return; }

			var first = focusable[0];
			var last = focusable[focusable.length - 1];
			var active = document.activeElement;

			if (!this.pickerEl.contains(active)) {
				e.preventDefault();
				(e.shiftKey ? last : first).focus();
			} else if (e.shiftKey && active === first) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && active === last) {
				e.preventDefault();
				first.focus();
			}
		},

		// =====================================================================
		// Outside Click
		// =====================================================================

		_onOutsideClick: function(e) {
			if (!this.isOpen || this.isInline) { return; }

			// a click inside may have redrawn its own target away: the picker saw it first
			if (e === this._insideClick) {
				this._insideClick = null;
				return;
			}

			if (this.el.contains(e.target) || (this.pickerEl && this.pickerEl.contains(e.target))) {
				return;
			}

			this._onCancelClick();
		},

		_onLocaleChange: function() {
			if (!this.pickerEl) { return; }
			this.pickerEl.setAttribute('aria-label', this._isRangeMode() ? translate('datePicker.chooseRange', 'Choose date range') : translate('datePicker.chooseDate', 'Choose date'));
			this._render();
		},

		// =====================================================================
		// Public API
		// =====================================================================

		/**
		 * Open the popup
		 */
		open: function() {
			if (this.isOpen || this.isInline || this.el.disabled) { return; }

			var self = this;

			if (this._isRangeMode()) {
				this.originalStartDate = this.startDate ? new Date(this.startDate) : null;
				this.originalEndDate = this.endDate ? new Date(this.endDate) : null;
				this.isSelectingEnd = false;
				this.hoverDate = null;
				this._keepTime(['startHour', 'startMinute', 'startSecond', 'endHour', 'endMinute', 'endSecond']);

				this.focusedDate = this._nearestEnabled(this.startDate || startOfDay(new Date()));
				this.viewDate = startOfMonth(this.focusedDate);
				this.rightViewDate = addMonths(this.viewDate, 1);
			} else {
				this.originalValue = this.selectedDate ? new Date(this.selectedDate) : null;
				this._keepTime(['hour', 'minute', 'second']);

				this.focusedDate = this._nearestEnabled(this.selectedDate || startOfDay(new Date()));
				this.viewDate = startOfMonth(this.focusedDate);
			}

			this._forcedCompact = false;
			this._pointer = null;

			if (!this.pickerEl) {
				this._createPicker();
			} else {
				this._updateSizeClass();
				this._render();
			}

			document.body.appendChild(this.pickerEl);
			this.pickerEl.classList.add(CSS.open);
			this.isOpen = true;
			this.el.setAttribute('aria-expanded', 'true');

			this._positionPicker();

			// after the click that opened the picker has finished its way up
			this._outsideTimer = setTimeout(function() {
				self._outsideTimer = null;
				document.addEventListener('click', self._boundOnOutsideClick);
			}, 0);
			document.addEventListener('keydown', this._boundOnKeydown);
			window.addEventListener('resize', this._boundOnResize);

			this._focusCurrentDay();

			this._emit('open', {});
			this._callback('onOpen');
		},

		/**
		 * Close the popup. What was chosen and not applied stays chosen: Cancel and a
		 * click outside put the old value back first.
		 */
		close: function() {
			if (!this.isOpen || this.isInline) { return; }

			var active = document.activeElement;
			var hadFocus = !active || active === document.body || this.pickerEl.contains(active);

			this.pickerEl.classList.remove(CSS.open);

			if (this._outsideTimer) {
				clearTimeout(this._outsideTimer);
				this._outsideTimer = null;
			}
			document.removeEventListener('click', this._boundOnOutsideClick);
			document.removeEventListener('keydown', this._boundOnKeydown);
			window.removeEventListener('resize', this._boundOnResize);

			this.isOpen = false;
			this._pointer = null;
			this._insideClick = null;
			this.el.setAttribute('aria-expanded', 'false');

			if (this.pickerEl.parentNode) {
				this.pickerEl.parentNode.removeChild(this.pickerEl);
			}

			// back to the input, unless the visitor has already gone somewhere else
			if (hadFocus) {
				this.el.focus({ preventScroll: true });
			}

			this._emit('close', {});
			this._callback('onClose');
		},

		toggle: function() {
			if (this.isOpen) {
				this.close();
			} else {
				this.open();
			}
		},

		/**
		 * The chosen date, or in range mode { start, end }
		 * @returns {Date|Object|null}
		 */
		getValue: function() {
			if (this._isRangeMode()) {
				return this.getRange();
			}
			return this.selectedDate ? new Date(this.selectedDate) : null;
		},

		/**
		 * @returns {Object} { start: Date|null, end: Date|null }
		 */
		getRange: function() {
			return {
				start: this.startDate ? new Date(this.startDate) : null,
				end: this.endDate ? new Date(this.endDate) : null
			};
		},

		/**
		 * Set the date
		 * @param {Date|string|number|null} date
		 */
		setValue: function(date) {
			var parsed = parse(date);
			var oldValue = this.selectedDate;

			this.selectedDate = parsed;

			if (parsed) {
				this.viewDate = startOfMonth(parsed);
				this.focusedDate = parsed;
			}

			this._updateInput();

			if (this.isOpen || this.isInline) {
				this._render();
			}

			if (!((!oldValue && !parsed) || isSameDay(oldValue, parsed))) {
				this._emit('change', { value: parsed, oldValue: oldValue });
			}
		},

		/**
		 * Set the range (range mode)
		 * @param {Date|string|number|null} start
		 * @param {Date|string|number|null} end
		 */
		setRange: function(start, end) {
			if (!this._isRangeMode()) {
				logWarn('[TimeKeeper] setRange() is for range mode');
				return;
			}

			var oldStart = this.startDate;
			var oldEnd = this.endDate;

			this.startDate = start ? startOfDay(parse(start)) : null;
			this.endDate = end ? startOfDay(parse(end)) : null;
			this.isSelectingEnd = false;
			this.hoverDate = null;

			if (this.startDate && this.endDate && isBefore(this.endDate, this.startDate)) {
				var swap = this.startDate;
				this.startDate = this.endDate;
				this.endDate = swap;
			}

			if (this.startDate) {
				this.viewDate = startOfMonth(this.startDate);
				this.rightViewDate = addMonths(this.viewDate, 1);
				this.focusedDate = this.startDate;
			}

			this._updateInput();

			if (this.isOpen || this.isInline) {
				this._render();
			}

			var sameStart = (!oldStart && !this.startDate) || isSameDay(oldStart, this.startDate);
			var sameEnd = (!oldEnd && !this.endDate) || isSameDay(oldEnd, this.endDate);

			if (!sameStart || !sameEnd) {
				this._emit('change', {
					value: { start: this.startDate, end: this.endDate },
					oldValue: { start: oldStart, end: oldEnd }
				});
			}
		},

		/**
		 * @param {Date|string|number|null} date
		 */
		setMinDate: function(date) {
			this.options.minDate = parse(date);
			this.refresh();
		},

		/**
		 * @param {Date|string|number|null} date
		 */
		setMaxDate: function(date) {
			this.options.maxDate = parse(date);
			this.refresh();
		},

		/**
		 * @param {Array|Function} dates - Days that cannot be chosen, or function(date)
		 */
		setDisabledDates: function(dates) {
			this.options.disabledDates = dates || [];
			this.refresh();
		},

		enable: function() {
			this.el.disabled = false;
			this.el.removeAttribute('disabled');
		},

		disable: function() {
			if (this.isOpen) {
				this.close();
			}
			this.el.disabled = true;
			this.el.setAttribute('disabled', 'disabled');
		},

		/**
		 * Draw the picker again
		 */
		refresh: function() {
			if (this.isOpen || this.isInline) {
				this._render();
			}
		},

		// =====================================================================
		// Time Public API
		// =====================================================================

		/**
		 * @returns {Object|null} { hour, minute, second }, in range mode { start, end } of them,
		 *                        null without timePicker
		 */
		getTime: function() {
			if (!this._hasTimePicker()) {
				return null;
			}

			if (this._isRangeMode()) {
				return { start: this._timeOf('start'), end: this._timeOf('end') };
			}

			return this._timeOf();
		},

		_setTime: function(prefix, hour, minute, second) {
			var cap = function(unit) { return prefix ? prefix + unit.charAt(0).toUpperCase() + unit.slice(1) : unit; };

			this[cap('hour')] = clampInt(hour, 0, 23);
			this[cap('minute')] = clampInt(minute, 0, 59);
			this[cap('second')] = clampInt(second, 0, 59);

			this._updateInput();
			this.refresh();
		},

		/**
		 * Set the time (single mode)
		 * @param {number} hour - 0-23
		 * @param {number} [minute=0] - 0-59
		 * @param {number} [second=0] - 0-59
		 */
		setTime: function(hour, minute, second) {
			if (!this._hasTimePicker()) {
				logWarn('[TimeKeeper] setTime() needs the timePicker option');
				return;
			}

			if (this._isRangeMode()) {
				logWarn('[TimeKeeper] In range mode use setStartTime() and setEndTime()');
				return;
			}

			this._setTime('', hour, minute, second);
		},

		/**
		 * Set the start time (range mode)
		 */
		setStartTime: function(hour, minute, second) {
			if (!this._hasTimePicker() || !this._isRangeMode()) {
				logWarn('[TimeKeeper] setStartTime() needs timePicker and range mode');
				return;
			}

			this._setTime('start', hour, minute, second);
		},

		/**
		 * Set the end time (range mode)
		 */
		setEndTime: function(hour, minute, second) {
			if (!this._hasTimePicker() || !this._isRangeMode()) {
				logWarn('[TimeKeeper] setEndTime() needs timePicker and range mode');
				return;
			}

			this._setTime('end', hour, minute, second);
		},

		/**
		 * The chosen date with its time, or in range mode { start, end } with theirs
		 * @returns {Date|Object|null}
		 */
		getDateTime: function() {
			if (!this._hasTimePicker()) {
				return this.getValue();
			}

			if (this._isRangeMode()) {
				var start = null;
				var end = null;

				if (this.startDate) {
					start = new Date(this.startDate);
					start.setHours(this.startHour, this.startMinute, this.startSecond, 0);
				}

				if (this.endDate) {
					end = new Date(this.endDate);
					end.setHours(this.endHour, this.endMinute, this.endSecond, 0);
				}

				return { start: start, end: end };
			}

			if (!this.selectedDate) { return null; }

			var datetime = new Date(this.selectedDate);
			datetime.setHours(this.hour, this.minute, this.second, 0);
			return datetime;
		},

		/**
		 * Set the date and its time (single mode)
		 * @param {Date|string|number|null} datetime
		 */
		setDateTime: function(datetime) {
			if (!datetime) {
				this.setValue(null);
				return;
			}

			if (this._isRangeMode()) {
				logWarn('[TimeKeeper] In range mode use setDateTimeRange()');
				return;
			}

			var date = parse(datetime);
			if (!date) { return; }

			this.selectedDate = startOfDay(date);
			this.viewDate = startOfMonth(date);
			this.focusedDate = this.selectedDate;

			if (this._hasTimePicker()) {
				this.hour = date.getHours();
				this.minute = date.getMinutes();
				this.second = date.getSeconds();
			}

			this._updateInput();
			this.refresh();
		},

		/**
		 * Set the range and its times (range mode)
		 * @param {Date|string|number|null} startDateTime
		 * @param {Date|string|number|null} endDateTime
		 */
		setDateTimeRange: function(startDateTime, endDateTime) {
			if (!this._isRangeMode()) {
				logWarn('[TimeKeeper] setDateTimeRange() is for range mode');
				return;
			}

			var start = startDateTime ? parse(startDateTime) : null;
			var end = endDateTime ? parse(endDateTime) : null;

			if (start && end && isBefore(end, start)) {
				var swap = start;
				start = end;
				end = swap;
			}

			this.startDate = start ? startOfDay(start) : null;
			this.endDate = end ? startOfDay(end) : null;
			this.isSelectingEnd = false;
			this.hoverDate = null;

			if (this._hasTimePicker()) {
				if (start) {
					this.startHour = start.getHours();
					this.startMinute = start.getMinutes();
					this.startSecond = start.getSeconds();
				}
				if (end) {
					this.endHour = end.getHours();
					this.endMinute = end.getMinutes();
					this.endSecond = end.getSeconds();
				}
			}

			if (this.startDate) {
				this.viewDate = startOfMonth(this.startDate);
				this.rightViewDate = addMonths(this.viewDate, 1);
				this.focusedDate = this.startDate;
			}

			this._updateInput();
			this.refresh();
		},

		/**
		 * Take the picker off its input
		 */
		destroy: function() {
			if (this.isOpen) {
				this.close();
			}

			if (this.pickerEl && this.pickerEl.parentNode) {
				this.pickerEl.parentNode.removeChild(this.pickerEl);
			}
			this.pickerEl = null;

			this._unbindTrigger();

			if (!this.isInline) {
				if (!this._hadReadonly) {
					this.el.removeAttribute('readonly');
				}
				if (this._hadAutocomplete === null) {
					this.el.removeAttribute('autocomplete');
				} else {
					this.el.setAttribute('autocomplete', this._hadAutocomplete);
				}
				this.el.removeAttribute('aria-haspopup');
				this.el.removeAttribute('aria-expanded');
				this.el.removeAttribute('aria-controls');
			}

			instances.delete(this.el);
			var at = live.indexOf(this);
			if (at !== -1) {
				live.splice(at, 1);
			}
		}
	};

	// =========================================================================
	// Static Methods
	// =========================================================================

	/**
	 * A picker on an input: the one it has, or a new one
	 * @param {string|HTMLElement} target
	 * @param {Object} [options]
	 * @returns {Picker|null}
	 */
	function init(target, options) {
		var element = resolveElement(target);
		if (!element) { return null; }

		return instances.get(element) || new Picker(element, options);
	}

	/**
	 * @param {string|HTMLElement} target
	 * @returns {Picker|null}
	 */
	function getInstance(target) {
		var element = resolveElement(target);
		if (!element) { return null; }
		return instances.get(element) || null;
	}

	/**
	 * A picker on every [data-time-keeper] element that has none
	 * @param {string|HTMLElement} [container] - Where to look (default: the document)
	 * @returns {Array<Picker>} The pickers made
	 */
	function initAll(container) {
		var root = container ? resolveElement(container) : document;
		var made = [];
		if (!root) { return made; }

		Array.prototype.forEach.call(root.querySelectorAll('[data-time-keeper]'), function(el) {
			if (!instances.has(el)) {
				made.push(new Picker(el));
			}
		});

		return made;
	}

	/**
	 * @param {string|HTMLElement} target
	 */
	function destroy(target) {
		var instance = getInstance(target);
		if (instance) {
			instance.destroy();
		}
	}

	function destroyAll() {
		live.slice().forEach(function(instance) {
			instance.destroy();
		});
	}

	// =========================================================================
	// Public API
	// =========================================================================

	var TimeKeeper = {
		version: VERSION,

		init: init,
		initAll: initAll,
		getInstance: getInstance,
		destroy: destroy,
		destroyAll: destroyAll,

		Picker: Picker,
		defaults: DEFAULTS,

		format: formatPattern,
		parse: parsePattern,

		locale: setLocale,
		addLocale: addLocale,
		text: translate,

		on: Bus.on,
		off: Bus.off,

		Date: {
			isSameDay: isSameDay,
			isToday: isToday,
			isSameMonth: isSameMonth,
			isWeekend: isWeekend,
			isBefore: isBefore,
			isAfter: isAfter,
			isInRange: isInRange,
			compare: compare,

			startOfDay: startOfDay,
			endOfDay: endOfDay,
			startOfMonth: startOfMonth,
			endOfMonth: endOfMonth,
			startOfWeek: startOfWeek,
			endOfWeek: endOfWeek,

			addDays: addDays,
			addMonths: addMonths,
			addYears: addYears,
			daysInMonth: daysInMonth,
			clone: clone,

			generateMonthGrid: generateMonthGrid,
			generateWeekGrid: generateWeekGrid,
			generateDayGrid: generateDayGrid,
			getViewRange: getViewRange,

			toDateString: toDateString,
			toTimeString: toTimeString,
			formatTime: formatTime,
			format: intlFormat,

			parse: parse,

			getDayNames: getDayNames,
			getMonthNames: getMonthNames,

			getWeekNumber: getWeekNumber,
			getWeeksInYear: getWeeksInYear
		}
	};

	window.TimeKeeper = TimeKeeper;

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', function() {
			initAll();
		});
	} else {
		initAll();
	}

})(window, document);
