/**
 * Mouse, pen and finger: clicks on days, a range dragged across them, a month swiped
 */
TimeKeeperTest.describe('TimeKeeper pointer', function() {
	'use strict';

	var expect = TimeKeeperTest.expect;
	var it = TimeKeeperTest.it;
	var describe = TimeKeeperTest.describe;
	var S = TimeKeeperSupport;
	// a test of two calendars side by side is skipped in a window with room for one
	var wide = S.wide() ? it : TimeKeeperTest.xit;
	var fixture, input;

	TimeKeeperTest.beforeEach(function() {
		fixture = S.setup('<input type="text" id="when">');
		input = document.getElementById('when');
	});

	TimeKeeperTest.afterEach(function() {
		S.cleanup(fixture);
	});

	// A picker open on March 2026 (and April beside it in range mode)
	function openOnMarch(options) {
		var picker = TimeKeeper.init(input, options);
		picker.open();
		picker.viewDate = new Date(2026, 2, 1);
		picker.rightViewDate = new Date(2026, 3, 1);
		picker.focusedDate = null;
		picker._render();
		return picker;
	}

	function selects(picker) {
		var seen = [];
		input.addEventListener('timekeeper.select', function(e) { seen.push(e.detail); });
		return seen;
	}

	describe('Clicks', function() {

		it('a click on a day chooses it', function() {
			var picker = openOnMarch();
			var seen = selects(picker);

			S.click(S.day('2026-03-12'));

			expect(S.ymd(picker.selectedDate)).toBe('2026-03-12');
			expect(seen.length).toBe(1);
			expect(S.day('2026-03-12').classList.contains('time-keeper-day--selected')).toBe(true);
		});

		it('a click on the number inside a day chooses the day', function() {
			var picker = openOnMarch();

			S.click(S.day('2026-03-12').querySelector('span'));

			expect(S.ymd(picker.selectedDate)).toBe('2026-03-12');
		});

		it('a click on a disabled day chooses nothing', function() {
			var picker = openOnMarch({ disabledDates: ['2026-03-12'] });
			var seen = selects(picker);

			S.click(S.day('2026-03-12'));

			expect(picker.selectedDate).toBeNull();
			expect(seen.length).toBe(0);
		});

		it('two clicks make a range', function() {
			var picker = openOnMarch({ mode: 'range' });
			var seen = selects(picker);

			S.click(S.day('2026-03-10', 'left'));
			expect(picker.isSelectingEnd).toBe(true);
			expect(picker.endDate).toBeNull();

			S.click(S.day('2026-03-14', 'left'));
			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-14');
			expect(picker.isSelectingEnd).toBe(false);
			expect(seen.length).toBe(2);
		});

		it('a range clicked backwards is put the right way round', function() {
			var picker = openOnMarch({ mode: 'range' });

			S.click(S.day('2026-03-14', 'left'));
			S.click(S.day('2026-03-10', 'left'));

			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-14');
		});

		wide('a range may end in the right calendar', function() {
			var picker = openOnMarch({ mode: 'range' });

			S.click(S.day('2026-03-28', 'left'));
			S.click(S.day('2026-04-03', 'right'));

			expect(S.ymd(picker.startDate)).toBe('2026-03-28');
			expect(S.ymd(picker.endDate)).toBe('2026-04-03');
			expect(S.day('2026-03-30', 'left').classList.contains('time-keeper-day--in-range')).toBe(true);
			expect(S.day('2026-04-01', 'right').classList.contains('time-keeper-day--in-range')).toBe(true);
		});

		it('the days up to the pointer are shaded while the end is chosen', function() {
			var picker = openOnMarch({ mode: 'range' });

			S.click(S.day('2026-03-10', 'left'));
			S.day('2026-03-13', 'left').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

			expect(S.ymd(picker.hoverDate)).toBe('2026-03-13');
			expect(S.day('2026-03-11', 'left').classList.contains('time-keeper-day--hover-range')).toBe(true);
			expect(S.day('2026-03-12', 'left').classList.contains('time-keeper-day--hover-range')).toBe(true);
			expect(S.day('2026-03-14', 'left').classList.contains('time-keeper-day--hover-range')).toBe(false);
		});

	});

	describe('Dragging a range', function() {

		it('a drag across days chooses from the first to the last', function() {
			var picker = openOnMarch({ mode: 'range' });
			var seen = selects(picker);

			S.drag([S.centre(S.day('2026-03-10', 'left')), S.centre(S.day('2026-03-12', 'left')), S.centre(S.day('2026-03-14', 'left'))]);

			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-14');
			expect(picker.isSelectingEnd).toBe(false);
			expect(seen.length).toBe(1);
			expect(S.ymd(seen[0].start)).toBe('2026-03-10');
			expect(S.ymd(seen[0].end)).toBe('2026-03-14');
		});

		it('a drag backwards chooses the same range', function() {
			var picker = openOnMarch({ mode: 'range' });

			S.drag([S.centre(S.day('2026-03-14', 'left')), S.centre(S.day('2026-03-10', 'left'))]);

			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-14');
		});

		wide('a drag from one calendar into the other', function() {
			var picker = openOnMarch({ mode: 'range' });

			S.drag([S.centre(S.day('2026-03-20', 'left')), S.centre(S.day('2026-04-08', 'right'))]);

			expect(S.ymd(picker.startDate)).toBe('2026-03-20');
			expect(S.ymd(picker.endDate)).toBe('2026-04-08');
		});

		it('a drag with a finger chooses a range too', function() {
			var picker = openOnMarch({ mode: 'range' });

			S.drag([S.centre(S.day('2026-03-10', 'left')), S.centre(S.day('2026-03-14', 'left'))], 'touch');

			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-14');
		});

		it('a drag from the end of a range moves the end', function() {
			var picker = TimeKeeper.init(input, { mode: 'range' });
			picker.setRange('2026-03-10', '2026-03-15');
			picker.open();
			var seen = selects(picker);

			S.drag([S.centre(S.day('2026-03-15', 'left')), S.centre(S.day('2026-03-20', 'left'))]);

			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-20');
			expect(seen.length).toBe(1);
		});

		it('a drag from the start of a range moves the start', function() {
			var picker = TimeKeeper.init(input, { mode: 'range' });
			picker.setRange('2026-03-10', '2026-03-15');
			picker.open();

			S.drag([S.centre(S.day('2026-03-10', 'left')), S.centre(S.day('2026-03-05', 'left'))]);

			expect(S.ymd(picker.startDate)).toBe('2026-03-05');
			expect(S.ymd(picker.endDate)).toBe('2026-03-15');
		});

		it('an end dragged past the start becomes the start', function() {
			var picker = TimeKeeper.init(input, { mode: 'range' });
			picker.setRange('2026-03-10', '2026-03-15');
			picker.open();

			S.drag([S.centre(S.day('2026-03-15', 'left')), S.centre(S.day('2026-03-12', 'left')), S.centre(S.day('2026-03-04', 'left'))]);

			expect(S.ymd(picker.startDate)).toBe('2026-03-04');
			expect(S.ymd(picker.endDate)).toBe('2026-03-10');
		});

		it('a drag from inside a range starts a new one', function() {
			var picker = TimeKeeper.init(input, { mode: 'range' });
			picker.setRange('2026-03-10', '2026-03-20');
			picker.open();

			S.drag([S.centre(S.day('2026-03-12', 'left')), S.centre(S.day('2026-03-13', 'left'))]);

			expect(S.ymd(picker.startDate)).toBe('2026-03-12');
			expect(S.ymd(picker.endDate)).toBe('2026-03-13');
		});

		it('a drag that is cancelled puts a stretched range back', function() {
			var picker = TimeKeeper.init(input, { mode: 'range' });
			picker.setRange('2026-03-10', '2026-03-15');
			picker.open();

			S.drag([S.centre(S.day('2026-03-15', 'left')), S.centre(S.day('2026-03-20', 'left'))], 'touch', 'pointercancel');

			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-15');
		});

		it('a press that barely moves is a click, not a drag', function() {
			var picker = openOnMarch({ mode: 'range' });
			var from = S.centre(S.day('2026-03-10', 'left'));

			S.drag([from, { x: from.x + 3, y: from.y + 2 }]);
			expect(picker.startDate).toBeNull();

			S.click(S.day('2026-03-10', 'left'));
			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(picker.isSelectingEnd).toBe(true);
		});

		it('the click a drag leaves behind chooses nothing', function() {
			var picker = openOnMarch({ mode: 'range' });

			S.drag([S.centre(S.day('2026-03-10', 'left')), S.centre(S.day('2026-03-14', 'left'))]);
			S.click(S.day('2026-03-14', 'left'));

			expect(S.ymd(picker.startDate)).toBe('2026-03-10');
			expect(S.ymd(picker.endDate)).toBe('2026-03-14');
			expect(picker.isSelectingEnd).toBe(false);

			return TimeKeeperTest.delay(10).then(function() {
				// a click of its own, later, starts a new range as any click does
				S.click(S.day('2026-03-20', 'left'));
				expect(S.ymd(picker.startDate)).toBe('2026-03-20');
				expect(picker.isSelectingEnd).toBe(true);
			});
		});

		it('a drag with autoApply writes the input and closes', function() {
			var picker = openOnMarch({ mode: 'range', autoApply: true });

			S.drag([S.centre(S.day('2026-03-10', 'left')), S.centre(S.day('2026-03-14', 'left'))]);

			expect(input.value).toBe('2026-03-10 - 2026-03-14');
			expect(picker.isOpen).toBe(false);
		});

		it('a drag in single mode chooses nothing', function() {
			var picker = openOnMarch();

			S.drag([S.centre(S.day('2026-03-10')), S.centre(S.day('2026-03-14'))]);

			expect(picker.selectedDate).toBeNull();
		});

	});

	describe('Swiping a month', function() {

		function across(picker, leftwards) {
			var rect = picker.pickerEl.getBoundingClientRect();
			var y = S.centre(S.day('2026-03-18')).y;
			var right = { x: rect.right - 30, y: y };
			var left = { x: rect.left + 30, y: y };
			return leftwards ? [right, left] : [left, right];
		}

		it('a finger swept left shows the next month', function() {
			var picker = openOnMarch();
			var path = across(picker, true);

			S.flick(path[0], path[1]);

			expect(picker.viewDate.getMonth()).toBe(3);
		});

		it('a finger swept right shows the month before', function() {
			var picker = openOnMarch();
			var path = across(picker, false);

			S.flick(path[0], path[1]);

			expect(picker.viewDate.getMonth()).toBe(1);
		});

		it('a pen swipes as a finger does', function() {
			var picker = openOnMarch();
			var path = across(picker, true);

			S.flick(path[0], path[1], 'pen');

			expect(picker.viewDate.getMonth()).toBe(3);
		});

		it('a mouse does not swipe', function() {
			var picker = openOnMarch();
			var path = across(picker, true);

			S.flick(path[0], path[1], 'mouse');

			expect(picker.viewDate.getMonth()).toBe(2);
		});

		it('a short sweep is not a swipe', function() {
			var picker = openOnMarch();
			var from = S.centre(S.day('2026-03-18'));

			S.flick(from, { x: from.x - 25, y: from.y });

			expect(picker.viewDate.getMonth()).toBe(2);
		});

		it('a sweep up or down is not a swipe', function() {
			var picker = openOnMarch();
			var from = S.centre(S.day('2026-03-04'));

			S.flick(from, { x: from.x - 45, y: from.y + 120 });

			expect(picker.viewDate.getMonth()).toBe(2);
		});

		wide('in range mode a sweep that starts on the header turns the month', function() {
			var picker = openOnMarch({ mode: 'range' });
			var header = picker.pickerEl.querySelector('.time-keeper-panel--right .time-keeper-title');
			var from = S.centre(header);

			S.flick(from, { x: from.x - 120, y: from.y });

			expect(picker.viewDate.getMonth()).toBe(3);
			expect(picker.rightViewDate.getMonth()).toBe(4);
		});

		it('in range mode a sweep that starts on a day leaves the month alone', function() {
			var picker = openOnMarch({ mode: 'range' });
			var from = S.centre(S.day('2026-03-20', 'left'));

			S.flick(from, { x: from.x - 120, y: from.y });

			expect(picker.viewDate.getMonth()).toBe(2);
		});

	});

});
