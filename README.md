# time-keeper.js

A date, date range and time picker for the browser. One script, one stylesheet, nothing
else to load.

```html
<link rel="stylesheet" href="time-keeper.css">
<input type="text" id="when">
<script src="time-keeper.js"></script>
<script>
  var picker = TimeKeeper.init('#when', {
    format: 'DD/MM/YYYY',
    minDate: '2026-01-01'
  });
</script>
```

Or with no script of your own:

```html
<input type="text" data-time-keeper data-mode="range" data-format="D MMM YYYY">
```

A range with times, written at once:

```js
TimeKeeper.init('#stay', {
  mode: 'range',
  timePicker: true,
  autoApply: true,
  format: 'YYYY-MM-DD HH:mm',
  onChange: function(value) {
    console.log(value.start, value.end);
  }
});
```

## What a picker does

- Opens a calendar on a text input, or draws one in an element of the page
- Chooses one date, or a range by two clicks, a drag across the days or a preset
- Chooses hours, minutes and seconds on a 24 or 12 hour clock
- Writes and reads the input by a pattern: `YYYY-MM-DD`, `DD/MM/YYYY`, `dddd D MMMM YYYY, h:mm A`
- Limits the days on offer: a first and last day, days of the week, a list or a function
- Shows ISO week numbers and starts the week on any day
- Is worked from the keyboard: arrows, Page Up and Down, Home, End, Enter, Escape
- Turns the month on a swipe and gives fingers larger days on a phone
- Tells the page with DOM events on the input, callbacks and `TimeKeeper.on()`
- Speaks to screen readers: a dialog, a grid, a full date on every day
- Light and dark from one set of CSS custom properties, right to left when the page is
- English built in, French in `locales/fr.js`, any language through `TimeKeeper.locale`
- Carries its date helpers for a page to use: `TimeKeeper.Date`, `TimeKeeper.format`, `TimeKeeper.parse`

## Files

| File | What it is |
|---|---|
| `time-keeper.js` | The picker. ES5, runs as it is, adds one global: `TimeKeeper` |
| `time-keeper.css` | Its stylesheet, light and dark |
| `locales/fr.js` | French strings |
| `demo/index.html` | Seven pickers that show the features, with a theme and a language to try them in |
| `docs/api.md` | Every option, attribute, method, event, pattern letter and custom property |
| `test/` | The tests, a page to run them in and their harness |
| `bin/time-keeper-test.js` | Runs the tests in a headless Chrome |
| `bin/time-keeper-shot.js` | Takes pictures of a page at chosen widths and themes |

## The demo

Serve this directory and open `demo/index.html`:

```sh
npm start
```

That runs `python3 -m http.server 8000`. Any static file server does the same job.
`demo/index.html?theme=dark&lang=fr` opens it dark and in French.

## The value

```js
picker.getValue();                 // a Date, or { start, end } in range mode
picker.setValue('2026-03-09');     // a Date, a timestamp or a string
picker.setRange('2026-03-01', '2026-03-10');
picker.getDateTime();              // the date with the time chosen
```

```js
document.querySelector('#when').addEventListener('timekeeper.change', function(event) {
  console.log(event.detail.value, event.detail.oldValue);
});
```

A date given as `'2026-03-09'` is that day wherever the visitor is.

## Themes

Light is the default. Put `data-theme="dark"` on the `<html>` element for dark, or leave
it off and a picker follows the system setting. Every colour and radius is a custom
property, so a few lines restyle every picker on a page:

```css
:root {
  --time-keeper-accent: #b4003c;
  --time-keeper-accent-rgb: 180, 0, 60;
  --time-keeper-accent-hover: #8f0030;
}
```

## Languages

```html
<script src="locales/fr.js"></script>
<script>TimeKeeper.locale('fr');</script>
```

Day and month names come from the browser in any language. The picker's own strings are
27 keys:

```js
TimeKeeper.addLocale('de', { 'common.apply': 'Anwenden', 'common.cancel': 'Abbrechen' });
TimeKeeper.locale('de');
```

A key with no string in the active language shows its English.

## Tests

```sh
npm test
```

This starts a headless Chrome, runs the tests of `test/` and prints one line:

```
time-keeper-test: 524 passed, 0 failed, 0 skipped, 524 in all, 11.1 s
```

It needs Node 22 or later and a Chrome or Chromium on the machine (`CHROME=/path/to/chrome`
names one). Nothing is installed. The same tests run in any browser from
`test/index.html`, which is the place to watch one fail.

```sh
node bin/time-keeper-test.js --files keyboard,pointer
node bin/time-keeper-test.js --filter "range"
node bin/time-keeper-test.js --tz America/Los_Angeles
```

`--tz` runs the page in another time zone and `--width 390` at a phone's width, where the
ten tests of two calendars side by side are skipped. A new test file goes in `test/` and
its name in `test/manifest.js`.

## Browsers

TimeKeeper is written in ES5 and uses `Intl.DateTimeFormat`, `WeakMap`, `classList`,
`Element.closest`, `CustomEvent`, pointer events and CSS custom properties.

## Licence

MIT. See `LICENSE`.
