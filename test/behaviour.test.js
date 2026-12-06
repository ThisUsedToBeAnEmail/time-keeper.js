/**
 * What a page sees of a picker: its events, the value an input starts with, attributes,
 * a calendar drawn in the page, languages, sizes and tidying up
 */
TimeKeeperTest.describe('TimeKeeper behaviour', function() {
	'use strict';

	var expect = TimeKeeperTest.expect;
	var it = TimeKeeperTest.it;
	var describe = TimeKeeperTest.describe;
	var S = TimeKeeperSupport;
	// a test of two calendars side by side is skipped in a window with room for one
	var wide = S.wide() ? it : TimeKeeperTest.xit;
	var fixture;

	function page(html) {
		fixture = S.setup(html);
	}

	function $(selector) {
		return document.querySelector(selector);
	}

	TimeKeeperTest.afterEach(function() {
		S.cleanup(fixture);
		fixture = null;
	});

	describe('Change', function() {

		it('Apply tells the page once, three ways', function() {
			page('<input id="when">');
			var seen = { event: 0, native: 0, bus: 0, callback: 0 };
			var picker = TimeKeeper.init('#when', { onChange: function() { seen.callback++; } });
			var off = TimeKeeper.on('timekeeper:change', function() { seen.bus++; });
			$('#when').addEventListener('timekeeper.change', function() { seen.event++; });
			$('#when').addEventListener('change', function() { seen.native++; });

			picker.setValue('2026-03-09');
			seen.event = 0;
			seen.bus = 0;
			picker.open();
			S.click(S.day('2026-03-12'));
			expect(seen.event).toBe(0);

			S.click($('.time-keeper-apply'));
			off();

			expect($('#when').value).toBe('2026-03-12');
			expect(seen.event).toBe(1);
			expect(seen.native).toBe(1);
			expect(seen.bus).toBe(1);
			expect(seen.callback).toBe(1);
		});

		it('carries the new value and the old', function() {
			page('<input id="when">');
			var detail = null;
			var picker = TimeKeeper.init('#when');
			picker.setValue('2026-03-09');
			$('#when').addEventListener('timekeeper.change', function(e) { detail = e.detail; });

			picker.open();
			S.click(S.day('2026-03-12'));
			S.click($('.time-keeper-apply'));

			expect(S.ymd(detail.value)).toBe('2026-03-12');
			expect(S.ymd(detail.oldValue)).toBe('2026-03-09');
			expect(detail.instance).toBe(picker);
		});

		it('Apply with nothing changed says nothing', function() {
			page('<input id="when">');
			var changes = 0;
			var picker = TimeKeeper.init('#when');
			picker.setValue('2026-03-09');
			$('#when').addEventListener('timekeeper.change', function() { changes++; });

			picker.open();
			S.click($('.time-keeper-apply'));

			expect(changes).toBe(0);
		});

		it('a new time on the same day is a change', function() {
			page('<input id="when">');
			var changes = 0;
			var picker = TimeKeeper.init('#when', { timePicker: true, format: 'YYYY-MM-DD HH:mm' });
			picker.setDateTime(new Date(2026, 2, 9, 10, 0, 0));
			$('#when').addEventListener('timekeeper.change', function() { changes++; });

			picker.open();
			S.choose($('.time-keeper-hour'), 11);
			S.click($('.time-keeper-apply'));

			expect($('#when').value).toBe('2026-03-09 11:00');
			expect(changes).toBe(1);
		});

		it('with autoApply a new time is written at once', function() {
			page('<input id="when">');
			var changes = 0;
			var picker = TimeKeeper.init('#when', { timePicker: true, autoApply: true, closeOnSelect: false, format: 'YYYY-MM-DD HH:mm' });
			picker.setDateTime(new Date(2026, 2, 9, 10, 0, 0));
			$('#when').addEventListener('timekeeper.change', function() { changes++; });

			picker.open();
			S.choose($('.time-keeper-minute'), 45);

			expect($('#when').value).toBe('2026-03-09 10:45');
			expect(changes).toBe(1);
		});

		it('Cancel puts the time back', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { timePicker: true });
			picker.setDateTime(new Date(2026, 2, 9, 10, 0, 0));

			picker.open();
			S.choose($('.time-keeper-hour'), 11);
			S.click($('.time-keeper-cancel'));

			expect(picker.getTime().hour).toBe(10);
		});

		it('a select inside the picker says nothing to the page', function() {
			page('<input id="when">');
			var heard = 0;
			var count = function() { heard++; };
			var picker = TimeKeeper.init('#when', { timePicker: true });
			document.body.addEventListener('change', count);

			try {
				picker.open();
				S.choose($('.time-keeper-month'), 5);
				S.choose($('.time-keeper-year'), 2027);
				S.choose($('.time-keeper-hour'), 7);
				expect(heard).toBe(0);

				S.click(S.day('2027-06-10'));
				S.click($('.time-keeper-apply'));
				expect(heard).toBe(1);
			} finally {
				document.body.removeEventListener('change', count);
			}
		});

		it('a callback that throws is reported and the picker carries on', function() {
			page('<input id="when">');
			var errors = [];
			var off = TimeKeeper.on('timekeeper:error', function(record) { errors.push(record); });
			var picker = TimeKeeper.init('#when', { autoApply: true, onChange: function() { throw new Error('page fault'); } });

			picker.open();
			S.click(S.day(TimeKeeper.Date.toDateString(new Date())));
			off();

			expect(errors.length).toBe(1);
			expect(errors[0].message).toMatch(/onChange/);
			expect(picker.isOpen).toBe(false);
			expect($('#when').value).toBe(TimeKeeper.Date.toDateString(new Date()));
		});

		it('a method used in the wrong mode is a warning', function() {
			page('<input id="when">');
			var warnings = [];
			var off = TimeKeeper.on('timekeeper:warning', function(record) { warnings.push(record); });

			TimeKeeper.init('#when').setRange('2026-03-01', '2026-03-05');
			off();

			expect(warnings.length).toBe(1);
			expect(warnings[0].message).toMatch(/range mode/);
		});

	});

	describe('Opening and closing', function() {

		it('a click outside closes and puts the old value back', function() {
			page('<input id="when"><p id="elsewhere">text</p>');
			var picker = TimeKeeper.init('#when');
			picker.setValue('2026-03-09');
			picker.open();
			S.click(S.day('2026-03-12'));

			return TimeKeeperTest.delay(10).then(function() {
				S.click($('#elsewhere'));

				expect(picker.isOpen).toBe(false);
				expect(S.ymd(picker.selectedDate)).toBe('2026-03-09');
			});
		});

		it('a click on a day, which redraws the day, is not a click outside', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when');
			picker.setValue('2026-03-09');
			picker.open();

			return TimeKeeperTest.delay(10).then(function() {
				S.click(S.day('2026-03-12'));
				S.click($('.time-keeper-next'));
				S.choose($('.time-keeper-month'), 0);

				expect(picker.isOpen).toBe(true);
			});
		});

		it('opened again straight after closing, it stays open', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when');

			picker.open();
			picker.close();
			picker.open();

			return TimeKeeperTest.delay(250).then(function() {
				expect(picker.isOpen).toBe(true);
				expect(document.body.contains(picker.pickerEl)).toBe(true);
				expect(picker.pickerEl.classList.contains('time-keeper--open')).toBe(true);
			});
		});

		it('closed, its popup is out of the page', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when');

			picker.open();
			picker.close();

			expect($('.time-keeper')).toBeNull();
		});

		it('a disabled input does not open', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when');

			picker.disable();
			picker.open();
			expect(picker.isOpen).toBe(false);

			picker.enable();
			picker.open();
			expect(picker.isOpen).toBe(true);
		});

		it('drops: "up" places the popup above its input', function() {
			page('<div style="height: 500px"></div><input id="when">');
			var picker = TimeKeeper.init('#when', { drops: 'up' });

			picker.open();

			var popup = picker.pickerEl.getBoundingClientRect();
			var field = $('#when').getBoundingClientRect();
			expect(picker.pickerEl.classList.contains('time-keeper--drops-up')).toBe(true);
			expect(popup.bottom <= field.top).toBe(true);
		});

		it('opens: "left" lines the popup up with the right of its input', function() {
			page('<div style="text-align: right"><input id="when" style="width: 200px"></div>');
			var picker = TimeKeeper.init('#when', { opens: 'left' });

			picker.open();

			var popup = picker.pickerEl.getBoundingClientRect();
			var field = $('#when').getBoundingClientRect();
			expect(Math.abs(popup.right - field.right) <= 1).toBe(true);
		});

	});

	describe('The value an input starts with', function() {

		it('is read by the format', function() {
			page('<input id="when" value="09/03/2026">');
			var picker = TimeKeeper.init('#when', { format: 'DD/MM/YYYY' });

			expect(S.ymd(picker.getValue())).toBe('2026-03-09');
		});

		it('is read as an ISO date when it does not fit the format', function() {
			page('<input id="when" value="2026-03-09">');
			var picker = TimeKeeper.init('#when', { format: 'DD/MM/YYYY' });

			expect(S.ymd(picker.getValue())).toBe('2026-03-09');
		});

		it('is a day in the visitor\'s own time zone', function() {
			page('<input id="when" value="2026-03-09">');
			var value = TimeKeeper.init('#when').getValue();

			expect(value.getDate()).toBe(9);
			expect(value.getHours()).toBe(0);
		});

		it('is read as two dates in range mode', function() {
			page('<input id="when" value="2026-03-01 - 2026-03-10">');
			var range = TimeKeeper.init('#when', { mode: 'range' }).getRange();

			expect(S.ymd(range.start)).toBe('2026-03-01');
			expect(S.ymd(range.end)).toBe('2026-03-10');
		});

		it('is read with its time', function() {
			page('<input id="when" value="2026-03-09 14:30">');
			var picker = TimeKeeper.init('#when', { timePicker: true, format: 'YYYY-MM-DD HH:mm' });

			expect(picker.getTime().hour).toBe(14);
			expect(picker.getTime().minute).toBe(30);
			expect(S.ymd(picker.getValue())).toBe('2026-03-09');
			expect(picker.getDateTime().getHours()).toBe(14);
		});

		it('that is no date leaves the picker empty', function() {
			page('<input id="when" value="next week">');
			expect(TimeKeeper.init('#when').getValue()).toBeNull();
		});

		it('opens the calendar on its month', function() {
			page('<input id="when" value="2031-11-20">');
			var picker = TimeKeeper.init('#when');

			picker.open();

			expect($('.time-keeper-month').value).toBe('10');
			expect($('.time-keeper-year').value).toBe('2031');
		});

	});

	describe('Attributes', function() {

		it('data-time-keeper makes a picker with initAll', function() {
			page('<input id="a" data-time-keeper><input id="b" data-time-keeper data-mode="range"><input id="c">');

			var made = TimeKeeper.initAll(fixture.container);

			expect(made.length).toBe(2);
			expect(TimeKeeper.getInstance('#a').options.mode).toBe('single');
			expect(TimeKeeper.getInstance('#b').options.mode).toBe('range');
			expect(TimeKeeper.getInstance('#c')).toBeNull();
			expect(TimeKeeper.initAll(fixture.container).length).toBe(0);
		});

		it('each option has its attribute', function() {
			page('<input id="when" data-time-keeper data-format="DD/MM/YYYY" data-week-starts="1" ' +
				'data-show-week-numbers="true" data-show-dropdowns="false" data-size="small" data-auto-size="false" ' +
				'data-min-date="2026-01-01" data-max-date="2026-12-31" data-disabled-days="[0,6]" ' +
				'data-disabled-dates=\'["2026-03-17"]\' data-auto-apply="true" data-close-on-select="false" ' +
				'data-opens="left" data-drops="up" data-time-picker="true" data-time-picker-24-hour="false" ' +
				'data-time-picker-increment="5" data-time-picker-seconds="true" data-locale="fr">');

			var opts = TimeKeeper.init('#when').options;

			expect(opts.format).toBe('DD/MM/YYYY');
			expect(opts.weekStarts).toBe(1);
			expect(opts.showWeekNumbers).toBe(true);
			expect(opts.showDropdowns).toBe(false);
			expect(opts.size).toBe('small');
			expect(opts.autoSize).toBe(false);
			expect(S.ymd(opts.minDate)).toBe('2026-01-01');
			expect(S.ymd(opts.maxDate)).toBe('2026-12-31');
			expect(opts.disabledDays).toEqual([0, 6]);
			expect(opts.disabledDates).toEqual(['2026-03-17']);
			expect(opts.autoApply).toBe(true);
			expect(opts.closeOnSelect).toBe(false);
			expect(opts.opens).toBe('left');
			expect(opts.drops).toBe('up');
			expect(opts.timePicker).toBe(true);
			expect(opts.timePicker24Hour).toBe(false);
			expect(opts.timePickerIncrement).toBe(5);
			expect(opts.timePickerSeconds).toBe(true);
			expect(opts.locale).toBe('fr');
		});

		it('range mode has its attributes', function() {
			page('<input id="when" data-mode="range" data-separator=" to " data-show-ranges="false" data-linked-calendars="false">');

			var opts = TimeKeeper.init('#when').options;

			expect(opts.separator).toBe(' to ');
			expect(opts.ranges).toBe(false);
			expect(opts.linkedCalendars).toBe(false);
		});

		it('an attribute wins over the option passed', function() {
			page('<input id="when" data-format="DD/MM/YYYY">');
			expect(TimeKeeper.init('#when', { format: 'YYYY' }).options.format).toBe('DD/MM/YYYY');
		});

		it('an attribute that is not JSON is a warning and the default stays', function() {
			page('<input id="when" data-disabled-days="weekends">');
			var warnings = 0;
			var off = TimeKeeper.on('timekeeper:warning', function() { warnings++; });

			var opts = TimeKeeper.init('#when').options;
			off();

			expect(warnings).toBe(1);
			expect(opts.disabledDays).toEqual([]);
		});

	});

	describe('A calendar drawn in the page', function() {

		it('is a group, not a dialog', function() {
			page('<input id="when"><div id="calendar"></div>');
			var picker = TimeKeeper.init('#when', { container: '#calendar' });

			expect($('#calendar').contains(picker.pickerEl)).toBe(true);
			expect(picker.pickerEl.getAttribute('role')).toBe('group');
			expect(picker.pickerEl.hasAttribute('aria-modal')).toBe(false);
			expect($('#when').hasAttribute('readonly')).toBe(false);
		});

		it('writes each choice to the input and tells the page', function() {
			page('<input id="when"><div id="calendar"></div>');
			var changes = 0;
			var picker = TimeKeeper.init('#when', { container: '#calendar' });
			$('#when').addEventListener('timekeeper.change', function() { changes++; });
			picker.setValue('2026-03-09');
			changes = 0;

			S.click(S.day('2026-03-12'));

			expect($('#when').value).toBe('2026-03-12');
			expect(changes).toBe(1);
			expect($('.time-keeper-apply')).toBeNull();
			expect(S.day('2026-03-12').classList.contains('time-keeper-day--selected')).toBe(true);
		});

		it('writes a range when its second day is chosen', function() {
			page('<input id="when"><div id="calendar"></div>');
			var picker = TimeKeeper.init('#when', { container: '#calendar', mode: 'range' });
			picker.setRange('2026-03-01', '2026-03-02');

			S.click(S.day('2026-03-10', 'left'));
			S.click(S.day('2026-03-14', 'left'));

			expect($('#when').value).toBe('2026-03-10 - 2026-03-14');
		});

		it('stays in the page whatever is clicked', function() {
			page('<input id="when"><div id="calendar"></div><p id="elsewhere">text</p>');
			var picker = TimeKeeper.init('#when', { container: '#calendar' });

			S.click($('#elsewhere'));
			picker.close();

			expect($('#calendar').contains(picker.pickerEl)).toBe(true);
		});

	});

	describe('Languages', function() {

		it('French strings and names after TimeKeeper.locale("fr")', function() {
			page('<input id="when">');
			TimeKeeper.locale('fr');
			var picker = TimeKeeper.init('#when');
			picker.setValue('2026-03-09');

			picker.open();

			expect($('.time-keeper-apply').textContent).toBe('Appliquer');
			expect($('.time-keeper-cancel').textContent).toBe('Annuler');
			expect($('.time-keeper-prev').getAttribute('aria-label')).toBe('Mois précédent');
			expect($('.time-keeper-month').options[2].textContent).toBe('mars');
			expect(picker.pickerEl.getAttribute('aria-label')).toBe('Choisir une date');
			expect(S.day('2026-03-09').getAttribute('aria-label')).toBe('lundi 9 mars 2026');
		});

		it('an open picker is redrawn when the language changes', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when');
			picker.open();
			expect($('.time-keeper-apply').textContent).toBe('Apply');

			TimeKeeper.locale('fr');
			expect($('.time-keeper-apply').textContent).toBe('Appliquer');

			TimeKeeper.locale(null);
			expect($('.time-keeper-apply').textContent).toBe('Apply');
			expect(picker.isOpen).toBe(true);
		});

		it('the locale option names days and months for one picker', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { locale: 'de', format: 'D. MMMM YYYY', autoApply: true });
			picker.setValue('2026-03-09');

			picker.open();

			expect($('.time-keeper-month').options[2].textContent).toBe('März');
			expect($('#when').value).toBe('9. März 2026');
			expect($('.time-keeper-prev').getAttribute('aria-label')).toBe('Previous month');
		});

		it('a language is a set of strings by key', function() {
			page('<input id="when">');
			TimeKeeper.addLocale('de', { 'common.apply': 'Anwenden' });
			TimeKeeper.locale('de');

			TimeKeeper.init('#when').open();

			expect($('.time-keeper-apply').textContent).toBe('Anwenden');
			expect($('.time-keeper-cancel').textContent).toBe('Cancel');
			expect(TimeKeeper.text('common.apply', 'Apply')).toBe('Anwenden');
		});

		it('the preset ranges are named in the language', function() {
			page('<input id="when">');
			TimeKeeper.locale('fr');

			TimeKeeper.init('#when', { mode: 'range' }).open();

			var labels = Array.prototype.map.call($('.time-keeper-presets-select').options, function(o) { return o.textContent; });
			expect(labels).toEqual(['Sélection rapide…', 'Aujourd’hui', 'Hier', '7 derniers jours', '30 derniers jours', 'Ce mois-ci', 'Le mois dernier']);
		});

	});

	describe('Ranges of your own', function() {

		it('a preset chosen sets both dates', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', {
				mode: 'range',
				ranges: { 'Spring break': ['2026-03-28', '2026-04-12'], 'Launch week': [new Date(2026, 5, 1), new Date(2026, 5, 7)] }
			});
			picker.open();

			S.choose($('.time-keeper-presets-select'), 'Spring break');

			expect(S.ymd(picker.startDate)).toBe('2026-03-28');
			expect(S.ymd(picker.endDate)).toBe('2026-04-12');
			expect(picker.viewDate.getMonth()).toBe(2);
			expect($('.time-keeper-presets-select').value).toBe('Spring break');
			expect($('.time-keeper-start').textContent).toBe('2026-03-28');
			expect($('.time-keeper-end').textContent).toBe('2026-04-12');
		});

		it('a preset with autoApply writes the input and closes', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', {
				mode: 'range',
				autoApply: true,
				ranges: { 'Launch week': [new Date(2026, 5, 1), new Date(2026, 5, 7)] }
			});
			picker.open();

			S.choose($('.time-keeper-presets-select'), 'Launch week');

			expect($('#when').value).toBe('2026-06-01 - 2026-06-07');
			expect(picker.isOpen).toBe(false);
		});

		it('the built-in "This Month" runs from the first day to the last', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { mode: 'range' });
			var today = new Date();
			picker.open();

			S.choose($('.time-keeper-presets-select'), 'This Month');

			expect(picker.startDate.getDate()).toBe(1);
			expect(picker.endDate.getDate()).toBe(TimeKeeper.Date.daysInMonth(today));
			expect(picker.endDate.getHours()).toBe(0);
		});

	});

	describe('The calendar', function() {

		it('the year select always holds the year on show', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when');
			picker.setValue('1850-06-01');

			picker.open();

			expect($('.time-keeper-year').value).toBe('1850');
		});

		it('week numbers are ISO weeks, whatever day the week starts on', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { showWeekNumbers: true, weekStarts: 0 });
			picker.setValue('2026-01-15');

			picker.open();

			var weeks = Array.prototype.map.call(document.querySelectorAll('td.time-keeper-weeknum'), function(td) { return td.textContent; });
			expect(weeks).toEqual(['1', '2', '3', '4', '5', '6']);
		});

		it('the days of the week start where weekStarts says', function() {
			page('<input id="when">');
			TimeKeeper.init('#when', { weekStarts: 1 }).open();

			var heads = document.querySelectorAll('.time-keeper-calendar th');
			expect(heads[0].textContent).toBe('Mon');
			expect(heads[0].getAttribute('abbr')).toBe('Monday');
			expect(heads[6].textContent).toBe('Sun');
		});

		it('showDropdowns: false writes the month and year as text', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { showDropdowns: false });
			picker.setValue('2026-03-09');

			picker.open();

			expect($('.time-keeper-month-label').textContent).toBe('March 2026');
			expect($('.time-keeper-month')).toBeNull();
		});

		it('setDisabledDates redraws the open calendar', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when');
			picker.setValue('2026-03-09');
			picker.open();

			picker.setDisabledDates(['2026-03-12']);
			expect(S.day('2026-03-12').classList.contains('time-keeper-day--disabled')).toBe(true);
			expect(S.day('2026-03-12').getAttribute('aria-disabled')).toBe('true');

			picker.setDisabledDates(function(date) { return date.getDate() === 13; });
			expect(S.day('2026-03-12').classList.contains('time-keeper-day--disabled')).toBe(false);
			expect(S.day('2026-03-13').classList.contains('time-keeper-day--disabled')).toBe(true);
		});

		wide('unlinked calendars move apart, and the right stays after the left', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { mode: 'range', linkedCalendars: false });
			picker.setRange('2026-03-10', '2026-03-12');
			picker.open();

			S.click($('.time-keeper-next'));
			S.click($('.time-keeper-next'));
			expect(picker.viewDate.getMonth()).toBe(2);
			expect(picker.rightViewDate.getMonth()).toBe(5);

			S.choose($('.time-keeper-month[data-side="left"]'), 8);
			expect(picker.viewDate.getMonth()).toBe(8);
			expect(picker.rightViewDate.getMonth()).toBe(9);
		});

	});

	describe('Time', function() {

		it('a twelve hour clock shows the hour and AM or PM', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { timePicker: true, timePicker24Hour: false });
			picker.setValue('2026-03-09');
			picker.setTime(15, 30);

			picker.open();

			expect($('.time-keeper-hour').value).toBe('3');
			expect($('.time-keeper-minute').value).toBe('30');
			expect($('.time-keeper-period').value).toBe('PM');

			S.choose($('.time-keeper-period'), 'AM');
			expect(picker.getTime().hour).toBe(3);

			S.choose($('.time-keeper-hour'), 12);
			expect(picker.getTime().hour).toBe(0);
		});

		it('a minute between two choices shows as the one below', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { timePicker: true, timePickerIncrement: 15 });
			picker.setValue('2026-03-09');
			picker.setTime(10, 37);

			picker.open();

			expect($('.time-keeper-minute').value).toBe('30');
			expect(picker.getTime().minute).toBe(37);
		});

		it('setTime keeps hours, minutes and seconds in their bounds', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { timePicker: true });

			picker.setTime(99, -5, 75);

			expect(picker.getTime()).toEqual({ hour: 23, minute: 0, second: 59 });
		});

		it('a range shows its two times and writes them', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { mode: 'range', timePicker: true, format: 'YYYY-MM-DD HH:mm' });
			picker.setDateTimeRange(new Date(2026, 2, 9, 8, 30), new Date(2026, 2, 12, 17, 45));

			picker.open();
			S.choose($('.time-keeper-hour[data-side="end"]'), 18);
			S.click($('.time-keeper-apply'));

			expect($('#when').value).toBe('2026-03-09 08:30 - 2026-03-12 18:45');
			expect(picker.getDateTime().end.getHours()).toBe(18);
		});

	});

	describe('Sizes', function() {

		it('a range picker takes a smaller size in a narrower window', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { mode: 'range' });
			var restore;

			restore = TimeKeeperTest.simulate.resize(700, 800);
			expect(picker._determineSize()).toBe('default');
			restore();

			restore = TimeKeeperTest.simulate.resize(550, 800);
			expect(picker._determineSize()).toBe('small');
			restore();

			restore = TimeKeeperTest.simulate.resize(450, 800);
			expect(picker._determineSize()).toBe('compact');
			restore();
		});

		it('too wide for the window, a range picker becomes one calendar with both arrows', function() {
			page('<input id="when">');
			var picker = TimeKeeper.init('#when', { mode: 'range', autoSize: false });
			var restore = TimeKeeperTest.simulate.resize(400, 800);

			try {
				picker.open();

				expect(picker.pickerEl.classList.contains('time-keeper--compact')).toBe(true);
				expect(document.querySelectorAll('.time-keeper-panel').length).toBe(1);
				expect($('.time-keeper-prev')).not.toBeNull();
				expect($('.time-keeper-next')).not.toBeNull();

				S.click($('.time-keeper-next'));
				expect(picker.isOpen).toBe(true);
			} finally {
				restore();
			}
		});

	});

	describe('Tidying up', function() {

		it('destroy leaves the input as it was found', function() {
			page('<input id="a"><input id="b" readonly autocomplete="on">');
			TimeKeeper.init('#a').open();
			TimeKeeper.init('#b');

			TimeKeeper.destroy('#a');
			TimeKeeper.destroy('#b');

			expect($('.time-keeper')).toBeNull();
			expect($('#a').hasAttribute('readonly')).toBe(false);
			expect($('#a').hasAttribute('autocomplete')).toBe(false);
			expect($('#a').hasAttribute('aria-haspopup')).toBe(false);
			expect($('#a').hasAttribute('aria-expanded')).toBe(false);
			expect($('#a').hasAttribute('aria-controls')).toBe(false);
			expect($('#b').hasAttribute('readonly')).toBe(true);
			expect($('#b').getAttribute('autocomplete')).toBe('on');
		});

		it('destroyAll takes every picker off the page', function() {
			page('<input id="a"><input id="b"><input id="c"><div id="calendar"></div>');
			TimeKeeper.init('#a').open();
			TimeKeeper.init('#b', { mode: 'range' });
			TimeKeeper.init('#c', { container: '#calendar' });

			TimeKeeper.destroyAll();

			expect(TimeKeeper.getInstance('#a')).toBeNull();
			expect(TimeKeeper.getInstance('#b')).toBeNull();
			expect(TimeKeeper.getInstance('#c')).toBeNull();
			expect($('.time-keeper')).toBeNull();
		});

		it('a destroyed input takes a new picker', function() {
			page('<input id="a">');
			var first = TimeKeeper.init('#a');
			first.destroy();

			var second = TimeKeeper.init('#a', { mode: 'range' });

			expect(second === first).toBe(false);
			expect(second.options.mode).toBe('range');
		});

		it('a destroyed input no longer opens', function() {
			page('<input id="a">');
			TimeKeeper.init('#a').destroy();

			S.click($('#a'));
			S.key($('#a'), 'Enter');

			expect($('.time-keeper')).toBeNull();
		});

		it('init on a selector that matches nothing is null', function() {
			expect(TimeKeeper.init('#no-such-input')).toBeNull();
			expect(TimeKeeper.init('not a selector !!')).toBeNull();
			expect(TimeKeeper.getInstance(null)).toBeNull();
		});

	});

});
