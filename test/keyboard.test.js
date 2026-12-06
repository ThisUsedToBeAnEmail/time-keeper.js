/**
 * The keyboard: opening from the input, moving over the days, the controls' own keys,
 * and where the focus goes
 */
TimeKeeperTest.describe('TimeKeeper keyboard', function() {
	'use strict';

	var expect = TimeKeeperTest.expect;
	var it = TimeKeeperTest.it;
	var describe = TimeKeeperTest.describe;
	var S = TimeKeeperSupport;
	// a test of two calendars side by side is skipped in a window with room for one
	var wide = S.wide() ? it : TimeKeeperTest.xit;
	var fixture, input;

	TimeKeeperTest.beforeEach(function() {
		fixture = S.setup('<input type="text" id="when"><input type="text" id="other"><div id="calendar"></div>');
		input = document.getElementById('when');
	});

	TimeKeeperTest.afterEach(function() {
		S.cleanup(fixture);
	});

	// A picker open with the keyboard on a day
	function openOn(date, options) {
		var picker = TimeKeeper.init(input, options);
		if (picker._isRangeMode()) {
			picker.setRange(date, date);
		} else {
			picker.setValue(date);
		}
		picker.open();
		return picker;
	}

	function focused() {
		var active = document.activeElement;
		return active ? active.getAttribute('data-date') : null;
	}

	describe('Opening from the input', function() {

		['ArrowDown', 'Enter', ' '].forEach(function(key) {
			it('"' + key + '" opens the picker', function() {
				var picker = TimeKeeper.init(input);
				input.focus();

				var event = S.key(input, key);

				expect(picker.isOpen).toBe(true);
				expect(event.defaultPrevented).toBe(true);
			});
		});

		it('the key that opens the picker chooses nothing in it', function() {
			var picker = TimeKeeper.init(input);
			input.focus();

			S.key(input, 'Enter');

			expect(picker.isOpen).toBe(true);
			expect(picker.selectedDate).toBeNull();
		});

		it('other keys leave the picker closed', function() {
			var picker = TimeKeeper.init(input);

			var event = S.key(input, 'a');

			expect(picker.isOpen).toBe(false);
			expect(event.defaultPrevented).toBe(false);
		});

		it('the input says whether its picker is open', function() {
			var picker = TimeKeeper.init(input);
			expect(input.getAttribute('aria-haspopup')).toBe('dialog');
			expect(input.getAttribute('aria-expanded')).toBe('false');

			picker.open();
			expect(input.getAttribute('aria-expanded')).toBe('true');
			expect(input.getAttribute('aria-controls')).toBe(picker.pickerEl.id);

			picker.close();
			expect(input.getAttribute('aria-expanded')).toBe('false');
		});

		it('opening puts the focus on the chosen day', function() {
			openOn('2026-03-15');
			expect(focused()).toBe('2026-03-15');
		});

		it('opening with nothing chosen puts the focus on today', function() {
			TimeKeeper.init(input).open();
			expect(focused()).toBe(TimeKeeper.Date.toDateString(new Date()));
		});

		it('opening on a day that cannot be chosen starts the keyboard on the next that can', function() {
			var picker = TimeKeeper.init(input, { disabledDates: ['2026-03-15', '2026-03-16'] });
			picker.setValue('2026-03-15');

			picker.open();
			expect(focused()).toBe('2026-03-17');

			S.key(document.activeElement, 'ArrowRight');
			expect(focused()).toBe('2026-03-18');
		});

		it('opening past the last day allowed starts the keyboard on that day', function() {
			var picker = TimeKeeper.init(input, { maxDate: '2026-03-10' });
			picker.setValue('2026-03-15');

			picker.open();

			expect(focused()).toBe('2026-03-10');
		});

	});

	describe('Moving over the days', function() {

		it('the arrows move a day or a week', function() {
			openOn('2026-03-15');

			S.key(document.activeElement, 'ArrowRight');
			expect(focused()).toBe('2026-03-16');

			S.key(document.activeElement, 'ArrowDown');
			expect(focused()).toBe('2026-03-23');

			S.key(document.activeElement, 'ArrowLeft');
			expect(focused()).toBe('2026-03-22');

			S.key(document.activeElement, 'ArrowUp');
			expect(focused()).toBe('2026-03-15');
		});

		it('an arrow key is taken, so the page does not scroll', function() {
			openOn('2026-03-15');
			expect(S.key(document.activeElement, 'ArrowDown').defaultPrevented).toBe(true);
		});

		it('one day at a time takes Tab', function() {
			var picker = openOn('2026-03-15');

			S.key(document.activeElement, 'ArrowRight');

			var tabbable = picker.pickerEl.querySelectorAll('.time-keeper-day[tabindex="0"]');
			expect(tabbable.length).toBe(1);
			expect(tabbable[0].getAttribute('data-date')).toBe('2026-03-16');
		});

		it('past the end of a month the next month is shown', function() {
			var picker = openOn('2026-03-31');

			S.key(document.activeElement, 'ArrowRight');

			expect(focused()).toBe('2026-04-01');
			expect(picker.viewDate.getMonth()).toBe(3);
			expect(document.activeElement.classList.contains('time-keeper-day--other-month')).toBe(false);
		});

		it('before the start of a month the month before is shown', function() {
			var picker = openOn('2026-03-01');

			S.key(document.activeElement, 'ArrowLeft');

			expect(focused()).toBe('2026-02-28');
			expect(picker.viewDate.getMonth()).toBe(1);
		});

		it('Page Down and Page Up move a month', function() {
			var picker = openOn('2026-03-15');

			S.key(document.activeElement, 'PageDown');
			expect(focused()).toBe('2026-04-15');
			expect(picker.viewDate.getMonth()).toBe(3);

			S.key(document.activeElement, 'PageUp');
			S.key(document.activeElement, 'PageUp');
			expect(focused()).toBe('2026-02-15');
			expect(picker.viewDate.getMonth()).toBe(1);
		});

		it('Page Down from the 31st stops on the last day of a shorter month', function() {
			openOn('2026-01-31');

			S.key(document.activeElement, 'PageDown');

			expect(focused()).toBe('2026-02-28');
		});

		it('Shift with Page Down and Page Up moves a year', function() {
			var picker = openOn('2026-03-15');

			S.key(document.activeElement, 'PageDown', { shiftKey: true });
			expect(focused()).toBe('2027-03-15');
			expect(picker.viewDate.getFullYear()).toBe(2027);

			S.key(document.activeElement, 'PageUp', { shiftKey: true });
			expect(focused()).toBe('2026-03-15');
		});

		it('Home and End go to the first and last days of the month', function() {
			openOn('2026-03-15');

			S.key(document.activeElement, 'Home');
			expect(focused()).toBe('2026-03-01');

			S.key(document.activeElement, 'End');
			expect(focused()).toBe('2026-03-31');
		});

		it('a disabled day is stepped over', function() {
			openOn('2026-03-15', { disabledDates: ['2026-03-16', '2026-03-17'] });

			S.key(document.activeElement, 'ArrowRight');

			expect(focused()).toBe('2026-03-18');
		});

		it('the keyboard stops at the last day allowed', function() {
			openOn('2026-03-15', { maxDate: '2026-03-16' });

			S.key(document.activeElement, 'ArrowRight');
			expect(focused()).toBe('2026-03-16');

			S.key(document.activeElement, 'ArrowRight');
			expect(focused()).toBe('2026-03-16');

			S.key(document.activeElement, 'PageDown');
			expect(focused()).toBe('2026-03-16');
		});

		it('right to left, the left arrow goes forward', function() {
			document.documentElement.setAttribute('dir', 'rtl');
			openOn('2026-03-15');

			S.key(document.activeElement, 'ArrowLeft');
			expect(focused()).toBe('2026-03-16');

			S.key(document.activeElement, 'ArrowRight');
			S.key(document.activeElement, 'ArrowRight');
			expect(focused()).toBe('2026-03-14');
		});

	});

	describe('Two calendars', function() {

		wide('a day of the right calendar is reached without moving either', function() {
			var picker = openOn('2026-03-31', { mode: 'range' });

			S.key(document.activeElement, 'ArrowRight');

			expect(focused()).toBe('2026-04-01');
			expect(picker.viewDate.getMonth()).toBe(2);
			expect(picker.rightViewDate.getMonth()).toBe(3);
			expect(!!document.activeElement.closest('.time-keeper-panel--right')).toBe(true);
		});

		wide('past the right calendar both move on a month', function() {
			var picker = openOn('2026-03-31', { mode: 'range' });

			S.key(document.activeElement, 'PageDown');
			S.key(document.activeElement, 'PageDown');

			expect(focused()).toBe('2026-05-30');
			expect(picker.viewDate.getMonth()).toBe(3);
			expect(picker.rightViewDate.getMonth()).toBe(4);
		});

		it('before the left calendar both move back a month', function() {
			var picker = openOn('2026-03-01', { mode: 'range' });

			S.key(document.activeElement, 'ArrowLeft');

			expect(focused()).toBe('2026-02-28');
			expect(picker.viewDate.getMonth()).toBe(1);
			expect(picker.rightViewDate.getMonth()).toBe(2);
		});

		it('Enter twice makes a range', function() {
			var picker = openOn('2026-03-10', { mode: 'range' });

			S.key(document.activeElement, 'Enter');
			expect(picker.isSelectingEnd).toBe(true);

			S.key(document.activeElement, 'ArrowRight');
			S.key(document.activeElement, 'ArrowRight');
			S.key(document.activeElement, 'Enter');

			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-12');
			expect(focused()).toBe('2026-03-12');
		});

	});

	describe('Choosing and closing', function() {

		it('Enter chooses the day the keyboard is on', function() {
			var picker = openOn('2026-03-15');

			S.key(document.activeElement, 'ArrowRight');
			S.key(document.activeElement, 'Enter');

			expect(S.ymd(picker.selectedDate)).toBe('2026-03-16');
			expect(picker.isOpen).toBe(true);
			expect(focused()).toBe('2026-03-16');
		});

		it('Space chooses the day the keyboard is on', function() {
			var picker = openOn('2026-03-15');

			S.key(document.activeElement, 'ArrowLeft');
			S.key(document.activeElement, ' ');

			expect(S.ymd(picker.selectedDate)).toBe('2026-03-14');
		});

		it('with autoApply, Enter writes the input and closes', function() {
			var picker = openOn('2026-03-15', { autoApply: true });

			S.key(document.activeElement, 'ArrowRight');
			S.key(document.activeElement, 'Enter');

			expect(input.value).toBe('2026-03-16');
			expect(picker.isOpen).toBe(false);
			expect(document.activeElement).toBe(input);
		});

		it('Escape closes, puts the old value back and returns to the input', function() {
			var picker = openOn('2026-03-15');

			S.key(document.activeElement, 'ArrowRight');
			S.key(document.activeElement, 'Enter');
			S.key(document.activeElement, 'Escape');

			expect(picker.isOpen).toBe(false);
			expect(S.ymd(picker.selectedDate)).toBe('2026-03-15');
			expect(input.value).toBe('2026-03-15');
			expect(document.activeElement).toBe(input);
		});

		it('Escape closes from a button too', function() {
			var picker = openOn('2026-03-15');
			var cancel = picker.pickerEl.querySelector('.time-keeper-cancel');
			cancel.focus();

			S.key(cancel, 'Escape');

			expect(picker.isOpen).toBe(false);
		});

	});

	describe('Keys that belong to a control', function() {

		it('Enter on Apply is left to the button', function() {
			var picker = openOn('2026-03-15');
			var apply = picker.pickerEl.querySelector('.time-keeper-apply');

			S.key(document.activeElement, 'ArrowRight');
			apply.focus();
			var event = S.key(apply, 'Enter');

			expect(event.defaultPrevented).toBe(false);
			expect(S.ymd(picker.selectedDate)).toBe('2026-03-15');
		});

		it('Space on Cancel is left to the button', function() {
			var picker = openOn('2026-03-15');
			var cancel = picker.pickerEl.querySelector('.time-keeper-cancel');

			cancel.focus();
			var event = S.key(cancel, ' ');

			expect(event.defaultPrevented).toBe(false);
			expect(picker.isOpen).toBe(true);
		});

		it('the arrows on the month select are left to the select', function() {
			var picker = openOn('2026-03-15');
			var month = picker.pickerEl.querySelector('.time-keeper-month');

			month.focus();
			var event = S.key(month, 'ArrowDown');

			expect(event.defaultPrevented).toBe(false);
			expect(S.ymd(picker.focusedDate)).toBe('2026-03-15');
			expect(document.activeElement).toBe(month);
		});

		it('Page Down on a time select is left to the select', function() {
			var picker = openOn('2026-03-15', { timePicker: true });
			var hour = picker.pickerEl.querySelector('.time-keeper-hour');

			hour.focus();
			var event = S.key(hour, 'PageDown');

			expect(event.defaultPrevented).toBe(false);
			expect(picker.viewDate.getMonth()).toBe(2);
		});

	});

	describe('Where the focus goes', function() {

		it('Tab from the last control goes to the first', function() {
			var picker = openOn('2026-03-15');
			var apply = picker.pickerEl.querySelector('.time-keeper-apply');
			var previous = picker.pickerEl.querySelector('.time-keeper-prev');

			apply.focus();
			var event = S.key(apply, 'Tab');

			expect(event.defaultPrevented).toBe(true);
			expect(document.activeElement).toBe(previous);
		});

		it('Shift and Tab from the first control goes to the last', function() {
			var picker = openOn('2026-03-15');
			var apply = picker.pickerEl.querySelector('.time-keeper-apply');
			var previous = picker.pickerEl.querySelector('.time-keeper-prev');

			previous.focus();
			S.key(previous, 'Tab', { shiftKey: true });

			expect(document.activeElement).toBe(apply);
		});

		it('Tab between two controls is the browser\'s own', function() {
			var picker = openOn('2026-03-15');
			var month = picker.pickerEl.querySelector('.time-keeper-month');

			month.focus();

			expect(S.key(month, 'Tab').defaultPrevented).toBe(false);
		});

		it('the Previous arrow keeps the focus when it redraws the month', function() {
			var picker = openOn('2026-03-15');
			var previous = picker.pickerEl.querySelector('.time-keeper-prev');

			previous.focus();
			S.click(previous);

			expect(picker.viewDate.getMonth()).toBe(1);
			expect(document.activeElement.classList.contains('time-keeper-prev')).toBe(true);
			expect(picker.pickerEl.contains(document.activeElement)).toBe(true);
		});

		it('the month select keeps the focus when it redraws the month', function() {
			var picker = openOn('2026-03-15');
			var month = picker.pickerEl.querySelector('.time-keeper-month');

			month.focus();
			S.choose(month, 7);

			expect(picker.viewDate.getMonth()).toBe(7);
			expect(document.activeElement.classList.contains('time-keeper-month')).toBe(true);
			expect(document.activeElement.value).toBe('7');
		});

		wide('in range mode the right year select keeps the focus, not the left', function() {
			var picker = openOn('2026-03-15', { mode: 'range' });
			var year = picker.pickerEl.querySelector('.time-keeper-year[data-side="right"]');

			year.focus();
			S.choose(year, 2027);

			expect(document.activeElement.classList.contains('time-keeper-year')).toBe(true);
			expect(document.activeElement.getAttribute('data-side')).toBe('right');
			expect(picker.rightViewDate.getFullYear()).toBe(2027);
		});

		it('a close made by going elsewhere leaves the focus elsewhere', function() {
			var picker = openOn('2026-03-15');
			var other = document.getElementById('other');

			return TimeKeeperTest.delay(10).then(function() {
				other.focus();
				S.click(other);

				expect(picker.isOpen).toBe(false);
				expect(document.activeElement).toBe(other);
			});
		});

	});

	describe('A calendar drawn in the page', function() {

		function inline(date) {
			var picker = TimeKeeper.init(input, { container: '#calendar' });
			picker.setValue(date);
			return picker;
		}

		it('takes the arrows when a day has the focus', function() {
			var picker = inline('2026-03-15');
			S.day('2026-03-15').focus();

			S.key(document.activeElement, 'ArrowRight');

			expect(focused()).toBe('2026-03-16');
			expect(picker.pickerEl.contains(document.activeElement)).toBe(true);
		});

		it('Enter chooses and writes the input at once', function() {
			var picker = inline('2026-03-15');
			S.day('2026-03-15').focus();

			S.key(document.activeElement, 'ArrowDown');
			S.key(document.activeElement, 'Enter');

			expect(S.ymd(picker.selectedDate)).toBe('2026-03-22');
			expect(input.value).toBe('2026-03-22');
		});

		it('leaves Tab and Escape to the page', function() {
			var picker = inline('2026-03-15');
			var previous = picker.pickerEl.querySelector('.time-keeper-prev');
			previous.focus();

			expect(S.key(previous, 'Tab', { shiftKey: true }).defaultPrevented).toBe(false);
			expect(S.key(previous, 'Escape').defaultPrevented).toBe(false);
			expect(document.getElementById('calendar').contains(picker.pickerEl)).toBe(true);
		});

		it('takes no keys pressed elsewhere on the page', function() {
			var picker = inline('2026-03-15');
			var other = document.getElementById('other');
			other.focus();

			var event = S.key(other, 'ArrowRight');

			expect(event.defaultPrevented).toBe(false);
			expect(S.ymd(picker.focusedDate)).toBe('2026-03-15');
		});

	});

});
