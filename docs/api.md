# TimeKeeper API

Everything `time-keeper.js` gives a page: the global `TimeKeeper`, the options of a picker,
its methods and events, the attributes that set options from markup, the date helpers,
the patterns dates are written in, and the custom properties of `time-keeper.css`.

- [Making a picker](#making-a-picker)
- [Options](#options)
- [Attributes](#attributes)
- [Methods of a picker](#methods-of-a-picker)
- [Properties of a picker](#properties-of-a-picker)
- [Events](#events)
- [Patterns](#patterns)
- [Languages](#languages)
- [TimeKeeper.Date](#timekeeperdate)
- [Keyboard](#keyboard)
- [Pointer](#pointer)
- [Styling](#styling)

## Making a picker

| Call | What it does |
|---|---|
| `TimeKeeper.init(target, options)` | A picker on an input. `target` is the element or a selector. Returns the picker the input already has when it has one, and `null` when nothing matches |
| `TimeKeeper.initAll(container)` | A picker on every `[data-time-keeper]` element inside `container` (the document by default) that has none. Returns the pickers it made. Runs by itself when the page has loaded |
| `TimeKeeper.getInstance(target)` | The picker of an input, or `null` |
| `TimeKeeper.destroy(target)` | Takes the picker off an input |
| `TimeKeeper.destroyAll()` | Takes every picker off the page |
| `TimeKeeper.defaults` | The default options. A value set here is the default of every picker made after |
| `TimeKeeper.Picker` | The constructor, for `instanceof` |
| `TimeKeeper.version` | `'0.1.0'` |

```js
var picker = TimeKeeper.init('#when', { format: 'DD/MM/YYYY', weekStarts: 1 });
```

A picker made on an input sets it `readonly` with `autocomplete="off"`, so the calendar
writes the value. `destroy()` puts both attributes back as they were.

## Options

### Mode and display

| Option | Default | What it sets |
|---|---|---|
| `mode` | `'single'` | `'single'` for one date, `'range'` for a start and an end |
| `format` | `'YYYY-MM-DD'` | The [pattern](#patterns) the input is written in, and read in when the page loads with a value |
| `locale` | `null` | Language of day and month names for this picker, a BCP 47 tag such as `'de'`. By default the language chosen with `TimeKeeper.locale()`, and `'en-US'` when none is |
| `weekStarts` | `0` | First day of the week, `0` Sunday to `6` Saturday |
| `showWeekNumbers` | `false` | A column of ISO week numbers |
| `showDropdowns` | `true` | Month and year as two selects. `false` writes them as text |
| `size` | `'default'` | `'default'`, `'small'` or `'compact'`. A compact range picker shows one calendar |
| `autoSize` | `true` | Takes a smaller size when the window is narrow. `false` keeps the size asked for while it fits |
| `container` | `null` | An element or selector to draw the calendar in. The calendar then stays in the page and writes each choice at once |

### Range mode

| Option | Default | What it sets |
|---|---|---|
| `separator` | `' - '` | Text between the two dates in the input |
| `linkedCalendars` | `true` | The right calendar is always the month after the left. `false` lets each move alone, the right staying after the left |
| `ranges` | `true` | `true` shows six presets (Today, Yesterday, Last 7 Days, Last 30 Days, This Month, Last Month). An object gives your own, each label with `[start, end]`. `false` shows none |

```js
TimeKeeper.init('#stay', {
  mode: 'range',
  ranges: {
    'Spring break': ['2026-03-28', '2026-04-12'],
    'Launch week': [new Date(2026, 5, 1), new Date(2026, 5, 7)]
  }
});
```

### Time

| Option | Default | What it sets |
|---|---|---|
| `timePicker` | `false` | Hour and minute selects under the calendar. In range mode, a start time and an end time |
| `timePicker24Hour` | `true` | `false` shows hours 1 to 12 with AM and PM |
| `timePickerIncrement` | `15` | Minutes between the choices, 1 to 60 |
| `timePickerSeconds` | `false` | A seconds select |

Put the time in the `format` to have it in the input, for example `'YYYY-MM-DD HH:mm'`.

### Limits

| Option | Default | What it sets |
|---|---|---|
| `minDate` | `null` | First day that can be chosen. A `Date`, a timestamp or a string |
| `maxDate` | `null` | Last day that can be chosen |
| `disabledDates` | `[]` | Days that cannot be chosen, or `function(date)` returning `true` for one |
| `disabledDays` | `[]` | Days of the week that cannot be chosen, `0` Sunday to `6` Saturday |

### Behaviour and position

| Option | Default | What it sets |
|---|---|---|
| `autoApply` | `false` | Writes the choice at once. The popup then has no Clear, Cancel and Apply buttons |
| `closeOnSelect` | `true` | With `autoApply`, the popup closes when a date or a whole range is chosen |
| `opens` | `'right'` | Which way the popup extends from its input: `'right'`, `'left'` or `'center'` |
| `drops` | `'down'` | `'down'`, `'up'`, or `'auto'` for whichever side has room |

The popup is kept inside the window whatever these say.

### Callbacks

Each is called with the picker as `this`.

| Option | Called with | When |
|---|---|---|
| `onOpen` | | The popup has opened |
| `onClose` | | The popup has closed |
| `onSelect` | `date`, or `start, end` | A date is chosen in the calendar, or a range is complete |
| `onChange` | `value, oldValue` | The value is applied and differs from the one before |

## Attributes

`data-time-keeper` on an input makes a picker when the page loads. Each attribute below
sets the option beside it, and wins over the same option passed to `init()`.

| Attribute | Option | Value |
|---|---|---|
| `data-mode` | `mode` | `single` or `range` |
| `data-format` | `format` | a pattern |
| `data-locale` | `locale` | a BCP 47 tag |
| `data-week-starts` | `weekStarts` | `0` to `6` |
| `data-show-week-numbers` | `showWeekNumbers` | `true` or `false` |
| `data-show-dropdowns` | `showDropdowns` | `true` or `false` |
| `data-size` | `size` | `default`, `small` or `compact` |
| `data-auto-size` | `autoSize` | `true` or `false` |
| `data-separator` | `separator` | text |
| `data-linked-calendars` | `linkedCalendars` | `true` or `false` |
| `data-show-ranges` | `ranges` | `true` or `false` |
| `data-time-picker` | `timePicker` | `true` or `false` |
| `data-time-picker-24-hour` | `timePicker24Hour` | `true` or `false` |
| `data-time-picker-increment` | `timePickerIncrement` | minutes |
| `data-time-picker-seconds` | `timePickerSeconds` | `true` or `false` |
| `data-min-date` | `minDate` | a date |
| `data-max-date` | `maxDate` | a date |
| `data-disabled-dates` | `disabledDates` | a JSON array of dates |
| `data-disabled-days` | `disabledDays` | a JSON array, `[0,6]` |
| `data-auto-apply` | `autoApply` | `true` or `false` |
| `data-close-on-select` | `closeOnSelect` | `true` or `false` |
| `data-container` | `container` | a selector |
| `data-opens` | `opens` | `right`, `left` or `center` |
| `data-drops` | `drops` | `down`, `up` or `auto` |

```html
<input type="text" data-time-keeper data-mode="range" data-format="D MMM YYYY"
       data-separator=" to " data-min-date="2026-01-01" data-disabled-days="[0,6]">
```

A true or false attribute written with no value (`data-time-picker`) is true.

## Methods of a picker

### Opening

| Method | What it does |
|---|---|
| `open()` | Opens the popup and puts the focus on the chosen day, or on today |
| `close()` | Closes the popup. A choice made and not yet applied stays chosen |
| `toggle()` | Opens a closed popup, closes an open one |
| `enable()` | Lets the input open again |
| `disable()` | Closes the popup and sets the input `disabled` |
| `refresh()` | Draws the calendar again |
| `destroy()` | Takes the picker off its input |

### Value

| Method | What it does |
|---|---|
| `getValue()` | The chosen `Date` or `null`. In range mode `{ start, end }` |
| `getRange()` | `{ start, end }`, each a `Date` or `null` |
| `setValue(date)` | Sets the date and writes the input. `null` clears it |
| `setRange(start, end)` | Sets both dates of a range. Given backwards, they are swapped |
| `setMinDate(date)` | Sets `minDate`, `null` for no limit |
| `setMaxDate(date)` | Sets `maxDate`, `null` for no limit |
| `setDisabledDates(dates)` | Sets `disabledDates`, an array or a function |

Dates go in as a `Date`, a timestamp or a string, and come out as a new `Date` each time,
so a page may change what it is given.

### Time

These need `timePicker: true`.

| Method | What it does |
|---|---|
| `getTime()` | `{ hour, minute, second }`. In range mode `{ start, end }` of them. `null` without `timePicker` |
| `setTime(hour, minute, second)` | Sets the time of a single picker. Hours 0 to 23, minutes and seconds 0 to 59 |
| `setStartTime(hour, minute, second)` | Sets the start time of a range |
| `setEndTime(hour, minute, second)` | Sets the end time of a range |
| `getDateTime()` | The chosen date with its time. In range mode `{ start, end }` with theirs |
| `setDateTime(datetime)` | Sets the date and time of a single picker from one `Date` |
| `setDateTimeRange(start, end)` | Sets both dates and both times of a range |

`getValue()` gives the day at midnight. `getDateTime()` is the same day with the time
chosen.

## Properties of a picker

| Property | What it holds |
|---|---|
| `el` | The input |
| `pickerEl` | The picker's root element, `null` before the popup first opens |
| `options` | The options in use |
| `isOpen` | `true` while the popup is open |
| `isInline` | `true` for a calendar drawn in the page |

## Events

A picker tells the page four things. Each reaches the input as a DOM event that bubbles,
and every listener given to `TimeKeeper.on()`.

| On the input | With `TimeKeeper.on()` | When | `detail` |
|---|---|---|---|
| `timekeeper.open` | `timekeeper:open` | The popup has opened | |
| `timekeeper.close` | `timekeeper:close` | The popup has closed | |
| `timekeeper.select` | `timekeeper:select` | A date is chosen in the calendar | `date`, or `start` and `end` (`end` is `null` after the first click of a range) |
| `timekeeper.change` | `timekeeper:change` | The value is applied or set, and differs | `value`, `oldValue` |

Every `detail` has `instance`, the picker. A `TimeKeeper.on()` listener also gets
`element`, the input.

```js
document.querySelector('#when').addEventListener('timekeeper.change', function(event) {
  console.log(event.detail.value, event.detail.oldValue);
});

var off = TimeKeeper.on('timekeeper:change', function(detail) {
  console.log(detail.element.id, detail.value);
});
off();
```

When a visitor applies a new value the input also fires the browser's own `change`
event, so a form library that listens for it hears the picker.

`setValue()` and `setRange()` fire `timekeeper.change`. The `onChange` callback and the
browser's `change` event are for a visitor's choice.

### Reports

| With `TimeKeeper.on()` | When | Record |
|---|---|---|
| `timekeeper:warning` | A method is used in the wrong mode, an attribute is not JSON, a container is not found | `{ level, message, args }` |
| `timekeeper:error` | A callback threw, or `new TimeKeeper.Picker()` found no element | `{ level, message, args }` |

The same reports go to the console.

`TimeKeeper.off(name, handler)` takes one listener off. `TimeKeeper.off(name)` takes off
every listener of that name.

## Patterns

`format` is a pattern: letters that stand for parts of a date, with every other character
kept as it is.

| Letters | Writes | Letters | Writes |
|---|---|---|---|
| `YYYY` | 2026 | `HH` | 14 |
| `YY` | 26 | `H` | 14 |
| `MMMM` | March | `hh` | 02 |
| `MMM` | Mar | `h` | 2 |
| `MM` | 03 | `mm` | 05 |
| `M` | 3 | `m` | 5 |
| `DD` | 09 | `ss` | 07 |
| `D` | 9 | `s` | 7 |
| `dddd` | Monday | `A` | PM |
| `ddd` | Mon | `a` | pm |

Text in square brackets is kept, letters and all: `'[Day] D [of] MMMM'` writes
`Day 9 of March`.

Month and day names are in the picker's language.

| Call | What it does |
|---|---|
| `TimeKeeper.format(date, pattern, locale, time)` | The date as text. `locale` and `time` are optional. `time` is `{ hour, minute, second }` to write in place of the date's own time |
| `TimeKeeper.parse(text, pattern, locale)` | The `Date` that text stands for, or `null` when it does not fit the pattern or names a day that does not exist |

```js
TimeKeeper.format(new Date(2026, 2, 9), 'dddd D MMMM YYYY');        // 'Monday 9 March 2026'
TimeKeeper.format(new Date(2026, 2, 9), 'D MMMM YYYY', 'fr');       // '9 mars 2026'
TimeKeeper.parse('09/03/2026', 'DD/MM/YYYY');                       // 9 March 2026
TimeKeeper.parse('31/02/2026', 'DD/MM/YYYY');                       // null
```

A two digit year from 00 to 68 is in the 2000s, from 69 to 99 in the 1900s.

An input that already has a value when its picker is made is read by the `format`. A
value that does not fit is then read as an ISO date (`2026-03-09`), so a server may
send either.

## Languages

A picker's strings are English until a page chooses a language. Day and month names come
from the browser's `Intl` and need no file.

| Call | What it does |
|---|---|
| `TimeKeeper.locale()` | The active language tag, `null` for English |
| `TimeKeeper.locale(code)` | Chooses a language. Open pickers and calendars in the page are drawn again in it. `null` goes back to English |
| `TimeKeeper.locale(code, messages)` | Chooses a language and sets strings for it |
| `TimeKeeper.addLocale(code, messages)` | Keeps a language's strings for `TimeKeeper.locale(code)` to switch to |
| `TimeKeeper.text(key, english, params)` | A string in the active language, the English given when the language has none |

```html
<script src="locales/fr.js"></script>
<script>TimeKeeper.locale('fr');</script>
```

A regional tag uses its language's strings: `TimeKeeper.locale('fr-CA')` shows the
strings of `fr` with the day and month names of `fr-CA`.

### Keys

| Key | English |
|---|---|
| `common.apply` | Apply |
| `common.cancel` | Cancel |
| `common.clear` | Clear |
| `common.today` | Today |
| `datePicker.chooseDate` | Choose date |
| `datePicker.chooseRange` | Choose date range |
| `datePicker.endDate` | End Date |
| `datePicker.endTime` | End Time |
| `datePicker.hour` | Hour |
| `datePicker.minute` | Minute |
| `datePicker.month` | Month |
| `datePicker.nextMonth` | Next month |
| `datePicker.period` | AM or PM |
| `datePicker.prevMonth` | Previous month |
| `datePicker.quick` | Quick select... |
| `datePicker.quickLabel` | Quick date range selection |
| `datePicker.second` | Second |
| `datePicker.startDate` | Start Date |
| `datePicker.startTime` | Start Time |
| `datePicker.time` | Time |
| `datePicker.week` | Week |
| `datePicker.year` | Year |
| `dateRange.last30` | Last 30 Days |
| `dateRange.last7` | Last 7 Days |
| `dateRange.lastMonth` | Last Month |
| `dateRange.thisMonth` | This Month |
| `dateRange.yesterday` | Yesterday |

## TimeKeeper.Date

Helpers for dates, used by the picker and open to a page. Each takes `Date` objects and
returns a new one, leaving what it was given unchanged. All work in the visitor's own
time zone.

### Comparing

| Function | Returns |
|---|---|
| `isSameDay(a, b)` | `true` when both fall on one day |
| `isSameMonth(a, b)` | `true` when both fall in one month of one year |
| `isToday(date)` | `true` for today |
| `isWeekend(date)` | `true` for a Saturday or a Sunday |
| `isBefore(a, b)` | `true` when `a` is earlier |
| `isAfter(a, b)` | `true` when `a` is later |
| `isInRange(date, start, end)` | `true` from `start` to `end` inclusive. A `null` end is no limit |
| `compare(a, b)` | `-1`, `0` or `1` |

### Edges

| Function | Returns |
|---|---|
| `startOfDay(date)` | 00:00:00.000 that day |
| `endOfDay(date)` | 23:59:59.999 that day |
| `startOfMonth(date)` | The first of the month at midnight |
| `endOfMonth(date)` | The last moment of the month |
| `startOfWeek(date, weekStarts)` | Midnight on the week's first day |
| `endOfWeek(date, weekStarts)` | The last moment of the week |

### Arithmetic

| Function | Returns |
|---|---|
| `addDays(date, n)` | `n` days on, or back for a negative `n` |
| `addMonths(date, n)` | `n` months on. A day the month lacks becomes its last: 31 January plus one is 28 or 29 February |
| `addYears(date, n)` | `n` years on. 29 February plus one is 28 February |
| `daysInMonth(date)` | 28 to 31 |
| `clone(date)` | A copy |

### Reading and writing

| Function | Returns |
|---|---|
| `parse(value)` | A `Date` from a `Date`, a timestamp or a string, `null` when it is none. Ten digits are seconds, more are milliseconds. A date alone (`'2026-03-09'`) is that day in the visitor's time zone |
| `toDateString(date)` | `'2026-03-09'` |
| `toTimeString(date, withSeconds)` | `'14:05'` or `'14:05:07'` |
| `formatTime(hour, minute)` | `'14:05'` |
| `format(date, options, locale)` | Text from `Intl.DateTimeFormat` options, such as `{ month: 'long', day: 'numeric' }` |
| `getDayNames(locale, width, weekStarts)` | Seven names from the week's first day. `width` is `'short'` (the default), `'long'` or `'narrow'` |
| `getMonthNames(locale, width)` | Twelve names. `width` is `'long'` (the default), `'short'` or `'narrow'` |

### Weeks and grids

| Function | Returns |
|---|---|
| `getWeekNumber(date)` | The ISO week, 1 to 53 |
| `getWeeksInYear(year)` | 52 or 53 |
| `generateMonthGrid(date, weekStarts)` | Six weeks of seven days: `{ date, day, month, year, isToday, isCurrentMonth, isWeekend, dateString, isoString }` |
| `generateWeekGrid(date, options)` | `{ days, slots }` for a week. Options: `weekStarts`, `startHour`, `endHour`, `slotDuration` in minutes |
| `generateDayGrid(date, options)` | `{ day, slots }` for a day, each slot with its `datetime` and `isPast` |
| `getViewRange(date, view, weekStarts)` | `{ start, end }` of what a `'month'`, `'week'` or `'day'` view shows |

## Keyboard

In the input:

| Key | Does |
|---|---|
| Enter, Space, Down | Opens the popup |

On the days of an open popup, or of a calendar in the page:

| Key | Does |
|---|---|
| Left, Right | The day before, the day after. Reversed in a right to left page |
| Up, Down | The same day a week before, a week after |
| Page Up, Page Down | The same day a month before, a month after |
| Shift with Page Up, Page Down | The same day a year before, a year after |
| Home, End | The first day of the month, the last |
| Enter, Space | Chooses the day |

Anywhere in an open popup:

| Key | Does |
|---|---|
| Escape | Closes and puts the old value back |
| Tab, Shift with Tab | Moves through the arrows, the selects, the day and the buttons, and round again |

A day that cannot be chosen is stepped over. The selects and buttons keep their own keys.
Closing returns the focus to the input.

## Pointer

| Gesture | Does |
|---|---|
| Click or tap on a day | Chooses it. In range mode the first is the start and the second the end, in either order |
| Drag across days, in range mode | Chooses from the first day to the last |
| Drag from an end of a chosen range | Moves that end |
| Swipe left or right with a finger or a pen | The next month, the month before. In range mode, start the swipe off the days |
| Click outside the popup | Closes and puts the old value back |

## Styling

`time-keeper.css` is light by default. Dark applies under `[data-theme="dark"]` or
`.time-keeper-dark`, and when the system asks for dark and the root element has neither
`data-theme="light"` nor `.time-keeper-light`.

### Custom properties on `:root`

| Property | Light | What it colours |
|---|---|---|
| `--time-keeper-font` | system fonts | All text |
| `--time-keeper-radius` | `6px` | The picker's corners |
| `--time-keeper-radius-sm` | `4px` | Days, buttons and selects |
| `--time-keeper-transition` | `150ms ease` | Hover changes |
| `--time-keeper-z-index` | `1050` | The popup's layer |
| `--time-keeper-bg` | `#ffffff` | The calendar |
| `--time-keeper-bg-secondary` | `#f6f8fa` | Header, time and button bars |
| `--time-keeper-bg-hover` | `#eaeef2` | A day or button under the pointer |
| `--time-keeper-text` | `#1f2328` | Text |
| `--time-keeper-text-muted` | `#656d76` | Day names, days of other months, labels |
| `--time-keeper-border` | `#d0d7de` | Borders |
| `--time-keeper-accent` | `#0969da` | Chosen days and the Apply button |
| `--time-keeper-accent-rgb` | `9, 105, 218` | The same colour as three numbers, for the range tint |
| `--time-keeper-accent-hover` | `#0757b8` | Apply under the pointer |
| `--time-keeper-accent-contrast` | `#ffffff` | Text on the accent |
| `--time-keeper-weekend-bg` | `#f6f8fa` | Saturdays and Sundays |
| `--time-keeper-range-bg` | accent at 14% | Days inside a range |
| `--time-keeper-today-ring` | the accent | The ring round today |
| `--time-keeper-shadow` | `0 8px 24px rgba(0, 0, 0, 0.12)` | The popup's shadow |
| `--time-keeper-focus-color` | the accent | The focus ring |
| `--time-keeper-focus-width` | `2px` | Its width |
| `--time-keeper-focus-offset` | `2px` | Its distance from a button or select |

```css
:root {
  --time-keeper-accent: #b4003c;
  --time-keeper-accent-rgb: 180, 0, 60;
  --time-keeper-accent-hover: #8f0030;
  --time-keeper-radius-sm: 999px;
}
```

### Custom properties on `.time-keeper`

These set the size of a calendar and change with the size classes.

| Property | Default | Small | Compact |
|---|---|---|---|
| `--time-keeper-day-size` | `36px` (`32px` in range mode) | `28px` (`26px`) | `24px` (`22px`) |
| `--time-keeper-cell-padding` | `2px` | `2px` | `2px` |
| `--time-keeper-padding` | `0.75rem` (`0.5rem`) | `0.5rem` | `0.375rem` |
| `--time-keeper-font-size` | `0.875rem` | `0.8125rem` | `0.75rem` |
| `--time-keeper-font-size-sm` | `0.75rem` | `0.6875rem` | `0.625rem` |

In a window under 480px wide the days are 34px, for fingers. A single picker asked to be
`small` or `compact` keeps its size.

### Classes

| Class | On |
|---|---|
| `time-keeper` | The picker's root |
| `time-keeper--open`, `--inline`, `--range`, `--time`, `--no-presets`, `--drops-up` | The root, by state and options |
| `time-keeper--small`, `--compact`, `--horizontal` | The root, by size and layout |
| `time-keeper-header`, `-prev`, `-next`, `-title`, `-month`, `-year`, `-month-label` | The top of a calendar |
| `time-keeper-calendar`, `-weeknum` | The grid and its week column |
| `time-keeper-day` | A day, with `--today`, `--selected`, `--disabled`, `--other-month`, `--weekend`, `--focused`, `--in-range`, `--range-start`, `--range-end`, `--hover-range` |
| `time-keeper-calendars`, `-panel`, `-panel--left`, `-panel--right` | The two calendars of range mode |
| `time-keeper-presets-dropdown`, `-presets-select` | The presets |
| `time-keeper-time`, `-times`, `-time-group`, `-time-label`, `-hour`, `-minute`, `-second`, `-period` | The time selects |
| `time-keeper-actions`, `-range-display`, `-start`, `-end`, `-separator`, `-buttons`, `-clear`, `-cancel`, `-apply` | The bottom bar |

Each day is a `td` with `data-date="2026-03-09"`, `role="gridcell"`, `aria-selected` and
an `aria-label` of the full date in the picker's language.
