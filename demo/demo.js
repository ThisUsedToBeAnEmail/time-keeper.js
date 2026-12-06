/**
 * The demo page: seven pickers, a theme and a language to try them in, and a list of
 * what they tell the page.
 *
 *   demo/index.html?theme=dark&lang=fr
 */
(function(window, document) {
	'use strict';

	var TimeKeeper = window.TimeKeeper;
	var DateUtil = TimeKeeper.Date;
	var params = new URLSearchParams(window.location.search);
	var today = DateUtil.startOfDay(new Date());

	// =========================================================================
	// Theme and language
	// =========================================================================

	var theme = document.getElementById('theme');
	var language = document.getElementById('language');

	function setTheme(name) {
		if (name) {
			document.documentElement.setAttribute('data-theme', name);
		} else {
			document.documentElement.removeAttribute('data-theme');
		}
		theme.value = name || '';
	}

	function setLanguage(code) {
		TimeKeeper.locale(code || null);
		document.documentElement.setAttribute('lang', code || 'en');
		language.value = code || '';
	}

	theme.addEventListener('change', function() { setTheme(theme.value); });
	language.addEventListener('change', function() { setLanguage(language.value); });

	setTheme(params.get('theme') || document.documentElement.getAttribute('data-theme'));
	setLanguage(params.get('lang'));

	// =========================================================================
	// Pickers
	// =========================================================================

	TimeKeeper.init('#single');

	TimeKeeper.init('#auto', {
		autoApply: true,
		format: 'dddd D MMMM YYYY'
	});

	TimeKeeper.init('#range', {
		mode: 'range'
	});

	TimeKeeper.init('#time', {
		timePicker: true,
		timePicker24Hour: false,
		timePickerIncrement: 5,
		format: 'D MMM YYYY, h:mm A'
	});

	TimeKeeper.init('#limits', {
		minDate: today,
		maxDate: DateUtil.addDays(today, 90),
		disabledDays: [0, 6],
		showWeekNumbers: true,
		weekStarts: 1,
		autoApply: true,
		format: 'ddd D MMM YYYY'
	});

	TimeKeeper.init('#inline', {
		container: '#inline-calendar',
		format: 'dddd D MMMM YYYY'
	}).setValue(today);

	// =========================================================================
	// What the page hears
	// =========================================================================

	var log = document.getElementById('log');
	log.setAttribute('data-empty', 'Nothing yet. Choose a date.');

	function show(value) {
		if (!value) { return 'nothing'; }
		if (value instanceof Date) { return DateUtil.toDateString(value); }
		return show(value.start) + ' to ' + show(value.end);
	}

	function say(text) {
		var item = document.createElement('li');
		item.textContent = text;
		log.insertBefore(item, log.firstChild);
		while (log.children.length > 30) {
			log.removeChild(log.lastChild);
		}
	}

	TimeKeeper.on('timekeeper:open', function(detail) {
		say('open    #' + detail.element.id);
	});

	TimeKeeper.on('timekeeper:close', function(detail) {
		say('close   #' + detail.element.id);
	});

	TimeKeeper.on('timekeeper:select', function(detail) {
		say('select  #' + detail.element.id + '  ' + show(detail.date || { start: detail.start, end: detail.end }));
	});

	TimeKeeper.on('timekeeper:change', function(detail) {
		say('change  #' + detail.element.id + '  ' + show(detail.oldValue) + '  ->  ' + show(detail.value));
	});

})(window, document);
