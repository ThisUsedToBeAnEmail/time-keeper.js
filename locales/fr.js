/**
 * TimeKeeper - French (français)
 *
 * Load after time-keeper.js, then choose it:
 *     <script src="locales/fr.js"></script>
 *     TimeKeeper.locale('fr');
 *
 * One message a line, 'key': 'text'. Day and month names come from the browser.
 * French typography: the apostrophe is ’.
 */
(function(window) {
	'use strict';

	if (!window.TimeKeeper || !window.TimeKeeper.addLocale) {
		console.error('[TimeKeeper] locales/fr.js: load time-keeper.js first.');
		return;
	}

	window.TimeKeeper.addLocale('fr', {
		'common.apply': 'Appliquer',
		'common.cancel': 'Annuler',
		'common.clear': 'Effacer',
		'common.today': 'Aujourd’hui',
		'datePicker.chooseDate': 'Choisir une date',
		'datePicker.chooseRange': 'Choisir une période',
		'datePicker.endDate': 'Date de fin',
		'datePicker.endTime': 'Heure de fin',
		'datePicker.hour': 'Heure',
		'datePicker.minute': 'Minute',
		'datePicker.month': 'Mois',
		'datePicker.nextMonth': 'Mois suivant',
		'datePicker.period': 'Matin ou après-midi',
		'datePicker.prevMonth': 'Mois précédent',
		'datePicker.quick': 'Sélection rapide…',
		'datePicker.quickLabel': 'Sélection rapide de période',
		'datePicker.second': 'Seconde',
		'datePicker.startDate': 'Date de début',
		'datePicker.startTime': 'Heure de début',
		'datePicker.time': 'Heure',
		'datePicker.week': 'Semaine',
		'datePicker.year': 'Année',
		'dateRange.last30': '30 derniers jours',
		'dateRange.last7': '7 derniers jours',
		'dateRange.lastMonth': 'Le mois dernier',
		'dateRange.thisMonth': 'Ce mois-ci',
		'dateRange.yesterday': 'Hier'
	});

})(window);
