/**
 * Patterns: TimeKeeper.format and TimeKeeper.parse, and the dates TimeKeeper.Date.parse reads
 */
TimeKeeperTest.describe('TimeKeeper patterns', function() {
	'use strict';

	var expect = TimeKeeperTest.expect;
	var it = TimeKeeperTest.it;
	var describe = TimeKeeperTest.describe;
	var DateUtil = TimeKeeper.Date;

	// Monday 9 March 2026, 14:05:07
	var when = new Date(2026, 2, 9, 14, 5, 7);

	TimeKeeperTest.afterEach(function() {
		TimeKeeper.locale(null);
	});

	describe('format', function() {

		it('writes each part of a date', function() {
			expect(TimeKeeper.format(when, 'YYYY')).toBe('2026');
			expect(TimeKeeper.format(when, 'YY')).toBe('26');
			expect(TimeKeeper.format(when, 'MM')).toBe('03');
			expect(TimeKeeper.format(when, 'M')).toBe('3');
			expect(TimeKeeper.format(when, 'DD')).toBe('09');
			expect(TimeKeeper.format(when, 'D')).toBe('9');
		});

		it('writes each part of a time', function() {
			expect(TimeKeeper.format(when, 'HH')).toBe('14');
			expect(TimeKeeper.format(when, 'H')).toBe('14');
			expect(TimeKeeper.format(when, 'hh')).toBe('02');
			expect(TimeKeeper.format(when, 'h')).toBe('2');
			expect(TimeKeeper.format(when, 'mm')).toBe('05');
			expect(TimeKeeper.format(when, 'm')).toBe('5');
			expect(TimeKeeper.format(when, 'ss')).toBe('07');
			expect(TimeKeeper.format(when, 's')).toBe('7');
			expect(TimeKeeper.format(when, 'A')).toBe('PM');
			expect(TimeKeeper.format(when, 'a')).toBe('pm');
		});

		it('writes month and day names in English by default', function() {
			expect(TimeKeeper.format(when, 'dddd D MMMM YYYY')).toBe('Monday 9 March 2026');
			expect(TimeKeeper.format(when, 'ddd, MMM D')).toBe('Mon, Mar 9');
		});

		it('writes names in the language asked for', function() {
			expect(TimeKeeper.format(when, 'dddd D MMMM YYYY', 'fr')).toBe('lundi 9 mars 2026');
		});

		it('writes names in the active language', function() {
			TimeKeeper.locale('fr');
			expect(TimeKeeper.format(when, 'D MMMM')).toBe('9 mars');
		});

		it('keeps text in square brackets as it is', function() {
			expect(TimeKeeper.format(when, '[Day] D [of] MMMM')).toBe('Day 9 of March');
			expect(TimeKeeper.format(when, 'YYYY[-MM-]DD')).toBe('2026-MM-09');
		});

		it('keeps punctuation and spaces', function() {
			expect(TimeKeeper.format(when, 'DD/MM/YYYY, HH:mm:ss')).toBe('09/03/2026, 14:05:07');
		});

		it('takes a time in place of the date\'s own', function() {
			expect(TimeKeeper.format(when, 'HH:mm:ss', null, { hour: 0, minute: 30, second: 0 })).toBe('00:30:00');
			expect(TimeKeeper.format(when, 'h A', null, { hour: 0 })).toBe('12 AM');
			expect(TimeKeeper.format(when, 'h A', null, { hour: 12 })).toBe('12 PM');
		});

		it('is empty for no date', function() {
			expect(TimeKeeper.format(null, 'YYYY-MM-DD')).toBe('');
		});

	});

	describe('parse', function() {

		it('reads numbers by their place in the pattern', function() {
			var date = TimeKeeper.parse('09/03/2026', 'DD/MM/YYYY');
			expect(DateUtil.toDateString(date)).toBe('2026-03-09');
			expect(date.getHours()).toBe(0);
		});

		it('reads the American order as well', function() {
			expect(DateUtil.toDateString(TimeKeeper.parse('3/9/2026', 'M/D/YYYY'))).toBe('2026-03-09');
		});

		it('reads a time', function() {
			var date = TimeKeeper.parse('2026-03-09 14:05:07', 'YYYY-MM-DD HH:mm:ss');
			expect(date.getHours()).toBe(14);
			expect(date.getMinutes()).toBe(5);
			expect(date.getSeconds()).toBe(7);
		});

		it('reads a twelve hour clock', function() {
			expect(TimeKeeper.parse('2026-03-09 02:05 PM', 'YYYY-MM-DD hh:mm A').getHours()).toBe(14);
			expect(TimeKeeper.parse('2026-03-09 12:05 am', 'YYYY-MM-DD hh:mm a').getHours()).toBe(0);
			expect(TimeKeeper.parse('2026-03-09 12:05 PM', 'YYYY-MM-DD hh:mm A').getHours()).toBe(12);
		});

		it('reads month names, whatever their case', function() {
			expect(DateUtil.toDateString(TimeKeeper.parse('9 March 2026', 'D MMMM YYYY'))).toBe('2026-03-09');
			expect(DateUtil.toDateString(TimeKeeper.parse('mar 9, 2026', 'MMM D, YYYY'))).toBe('2026-03-09');
		});

		it('reads month names in another language', function() {
			expect(DateUtil.toDateString(TimeKeeper.parse('9 mars 2026', 'D MMMM YYYY', 'fr'))).toBe('2026-03-09');
			expect(DateUtil.toDateString(TimeKeeper.parse('1 août 2026', 'D MMMM YYYY', 'fr'))).toBe('2026-08-01');
		});

		it('reads past a day name', function() {
			expect(DateUtil.toDateString(TimeKeeper.parse('Monday 9 March 2026', 'dddd D MMMM YYYY'))).toBe('2026-03-09');
		});

		it('reads two digit years on either side of 1969', function() {
			expect(TimeKeeper.parse('09/03/26', 'DD/MM/YY').getFullYear()).toBe(2026);
			expect(TimeKeeper.parse('09/03/68', 'DD/MM/YY').getFullYear()).toBe(2068);
			expect(TimeKeeper.parse('09/03/69', 'DD/MM/YY').getFullYear()).toBe(1969);
		});

		it('reads text in square brackets as itself', function() {
			expect(DateUtil.toDateString(TimeKeeper.parse('Day 9 of 03 2026', '[Day] D [of] MM YYYY'))).toBe('2026-03-09');
		});

		it('is null for a day the month lacks', function() {
			expect(TimeKeeper.parse('31/02/2026', 'DD/MM/YYYY')).toBeNull();
			expect(TimeKeeper.parse('29/02/2026', 'DD/MM/YYYY')).toBeNull();
			expect(TimeKeeper.parse('29/02/2028', 'DD/MM/YYYY')).not.toBeNull();
		});

		it('is null for a month, hour or minute out of range', function() {
			expect(TimeKeeper.parse('09/13/2026', 'DD/MM/YYYY')).toBeNull();
			expect(TimeKeeper.parse('2026-03-09 24:00', 'YYYY-MM-DD HH:mm')).toBeNull();
			expect(TimeKeeper.parse('2026-03-09 10:60', 'YYYY-MM-DD HH:mm')).toBeNull();
			expect(TimeKeeper.parse('2026-03-09 13:00 PM', 'YYYY-MM-DD hh:mm A')).toBeNull();
		});

		it('is null for text that does not fit the pattern', function() {
			expect(TimeKeeper.parse('2026-03-09', 'DD/MM/YYYY')).toBeNull();
			expect(TimeKeeper.parse('09/03/2026 and more', 'DD/MM/YYYY')).toBeNull();
			expect(TimeKeeper.parse('', 'DD/MM/YYYY')).toBeNull();
			expect(TimeKeeper.parse(null, 'DD/MM/YYYY')).toBeNull();
		});

		it('reads back what format wrote', function() {
			['YYYY-MM-DD', 'DD/MM/YYYY', 'M/D/YY', 'D MMM YYYY', 'dddd D MMMM YYYY', 'YYYY-MM-DD HH:mm:ss', 'DD.MM.YYYY hh:mm A'].forEach(function(pattern) {
				var text = TimeKeeper.format(when, pattern);
				var back = TimeKeeper.parse(text, pattern);
				expect(back).not.toBeNull();
				expect(TimeKeeper.format(back, pattern)).toBe(text);
			});
		});

	});

	describe('Date.parse', function() {

		it('reads a date alone as that day in the visitor\'s own time zone', function() {
			var date = DateUtil.parse('2026-03-09');
			expect(date.getFullYear()).toBe(2026);
			expect(date.getMonth()).toBe(2);
			expect(date.getDate()).toBe(9);
			expect(date.getHours()).toBe(0);
			expect(date.getMinutes()).toBe(0);
		});

		it('reads the first and last days of a year where they are', function() {
			expect(DateUtil.parse('2026-01-01').getFullYear()).toBe(2026);
			expect(DateUtil.parse('2026-01-01').getDate()).toBe(1);
			expect(DateUtil.parse('2026-12-31').getDate()).toBe(31);
		});

		it('is null for a day the month lacks', function() {
			expect(DateUtil.parse('2026-02-30')).toBeNull();
		});

		it('reads a year below 100 as itself', function() {
			expect(DateUtil.parse('0099-06-15').getFullYear()).toBe(99);
		});

		it('takes ten digits as seconds and thirteen as milliseconds', function() {
			expect(DateUtil.parse(1700000000).getTime()).toBe(1700000000000);
			expect(DateUtil.parse(1700000000000).getTime()).toBe(1700000000000);
		});

		it('copies a Date and refuses a broken one', function() {
			var copy = DateUtil.parse(when);
			expect(copy.getTime()).toBe(when.getTime());
			expect(copy === when).toBe(false);
			expect(DateUtil.parse(new Date('nonsense'))).toBeNull();
			expect(DateUtil.parse('nonsense')).toBeNull();
		});

	});

	describe('Date arithmetic at the edges', function() {

		it('a leap day plus a year is the last day of February', function() {
			expect(DateUtil.toDateString(DateUtil.addYears(new Date(2024, 1, 29), 1))).toBe('2025-02-28');
			expect(DateUtil.toDateString(DateUtil.addYears(new Date(2024, 1, 29), 4))).toBe('2028-02-29');
		});

		it('counts the days of February in leap and common years', function() {
			expect(DateUtil.daysInMonth(new Date(2023, 1, 10))).toBe(28);
			expect(DateUtil.daysInMonth(new Date(2024, 1, 10))).toBe(29);
			expect(DateUtil.daysInMonth(new Date(1900, 1, 10))).toBe(28);
			expect(DateUtil.daysInMonth(new Date(2000, 1, 10))).toBe(29);
		});

		it('ends December in the same year', function() {
			var end = DateUtil.endOfMonth(new Date(2026, 11, 5));
			expect(DateUtil.toDateString(end)).toBe('2026-12-31');
		});

		it('counts 53 weeks in the years that have them', function() {
			expect(DateUtil.getWeeksInYear(2020)).toBe(53);
			expect(DateUtil.getWeeksInYear(2026)).toBe(53);
			expect(DateUtil.getWeeksInYear(2021)).toBe(52);
			expect(DateUtil.getWeeksInYear(2025)).toBe(52);
		});

		it('names days from the week\'s first day', function() {
			expect(DateUtil.getDayNames('en-US', 'short', 0)[0]).toBe('Sun');
			expect(DateUtil.getDayNames('en-US', 'short', 1)[0]).toBe('Mon');
			expect(DateUtil.getDayNames('en-US', 'short', 1)[6]).toBe('Sun');
			expect(DateUtil.getDayNames('en-US', 'short', 6)[0]).toBe('Sat');
		});

		it('hands out its own copy of the month names', function() {
			var names = DateUtil.getMonthNames('en-US', 'long');
			names[0] = 'changed';
			expect(DateUtil.getMonthNames('en-US', 'long')[0]).toBe('January');
		});

	});

});
