'use strict';

/* =========================================================
   Kaderstärke — App Logic
   Verantwortlichkeiten sind in klar getrennte Module aufgeteilt:
   - Storage:      Lesen/Schreiben von localStorage
   - Validation:   Prüfen und Parsen der Zahlen-Eingaben
   - Dice:         Würfel-Zufallslogik und Animation
   - UI:           DOM-Updates und Ergebnisdarstellung
   - Bootstrap:    Verdrahtung der Event-Listener beim Start
   ========================================================= */

const STORAGE_KEY = 'kaderstaerke.values.v1';
const ANIMATION_DURATION_MS = 520;
const ANIMATION_TICK_MS = 90;

const CATEGORY_LABELS = {
  angriff: 'Angriff',
  mittelfeld: 'Mittelfeld',
  verteidigung: 'Verteidigung',
};

/* ---------------------------------------------------------
   Storage: persist and restore the four input values
   --------------------------------------------------------- */

const Storage = {
  save(values) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(values));
    } catch (err) {
      // localStorage kann in seltenen Fällen nicht verfügbar sein
      // (z. B. privater Modus mit Speicherlimit) — App bleibt trotzdem nutzbar.
      console.warn('Speichern in localStorage fehlgeschlagen:', err);
    }
  },

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      console.warn('Laden aus localStorage fehlgeschlagen:', err);
      return {};
    }
  },
};

/* ---------------------------------------------------------
   Validation: accept decimal numbers, allow empty input
   --------------------------------------------------------- */

const Validation = {
  /**
   * Prüft, ob ein Eingabewert ein gültiger Dezimalwert oder leer ist.
   * Akzeptiert sowohl "." als auch "," als Dezimaltrennzeichen.
   */
  isValid(rawValue) {
    if (rawValue.trim() === '') return true;
    const normalized = rawValue.trim().replace(',', '.');
    return /^-?\d+(\.\d+)?$/.test(normalized);
  },

  /**
   * Wandelt einen gültigen Eingabewert in eine Zahl um.
   * Leere Eingaben werden als 0 behandelt (für die Berechnung).
   */
  toNumber(rawValue) {
    if (rawValue.trim() === '') return 0;
    const normalized = rawValue.trim().replace(',', '.');
    const parsed = parseFloat(normalized);
    return Number.isNaN(parsed) ? 0 : parsed;
  },
};

/* ---------------------------------------------------------
   Dice: random rolls and the rolling animation
   --------------------------------------------------------- */

const Dice = {
  rollOne() {
    return Math.floor(Math.random() * 6) + 1;
  },

  /**
   * Spielt die Würfelanimation ab (zufällige Zwischenwerte) und
   * ruft anschliessend onComplete mit dem finalen Ergebnis auf.
   */
  animateAndRoll(dieEl1, dieEl2, onComplete) {
    const face1 = dieEl1.querySelector('.die__face');
    const face2 = dieEl2.querySelector('.die__face');

    dieEl1.classList.add('is-rolling');
    dieEl2.classList.add('is-rolling');

    const tickInterval = setInterval(() => {
      face1.dataset.pips = String(Dice.rollOne());
      face2.dataset.pips = String(Dice.rollOne());
    }, ANIMATION_TICK_MS);

    setTimeout(() => {
      clearInterval(tickInterval);

      const result1 = Dice.rollOne();
      const result2 = Dice.rollOne();
      face1.dataset.pips = String(result1);
      face2.dataset.pips = String(result2);

      dieEl1.classList.remove('is-rolling');
      dieEl2.classList.remove('is-rolling');

      onComplete(result1, result2);
    }, ANIMATION_DURATION_MS);
  },
};

/* ---------------------------------------------------------
   UI: DOM references and rendering
   --------------------------------------------------------- */

const UI = {
  inputs: {
    kader: document.getElementById('input-kader'),
    angriff: document.getElementById('input-angriff'),
    mittelfeld: document.getElementById('input-mittelfeld'),
    verteidigung: document.getElementById('input-verteidigung'),
  },
  errors: {
    kader: document.getElementById('input-kader-error'),
    angriff: document.getElementById('input-angriff-error'),
    mittelfeld: document.getElementById('input-mittelfeld-error'),
    verteidigung: document.getElementById('input-verteidigung-error'),
  },
  diceButtons: Array.from(document.querySelectorAll('.dice-btn')),
  resultCard: document.getElementById('result-card'),
  die1: document.getElementById('die-1'),
  die2: document.getElementById('die-2'),
  diceSum: document.getElementById('dice-sum'),
  chosenCategory: document.getElementById('chosen-category'),
  calcFormula: document.getElementById('calc-formula'),
  calcTotal: document.getElementById('calc-total'),

  /** Lädt gespeicherte Werte in die Eingabefelder. */
  restoreInputs(values) {
    Object.keys(UI.inputs).forEach((key) => {
      if (typeof values[key] === 'string') {
        UI.inputs[key].value = values[key];
      }
    });
  },

  /** Liest die aktuellen Werte aller Eingabefelder aus. */
  readInputs() {
    const values = {};
    Object.keys(UI.inputs).forEach((key) => {
      values[key] = UI.inputs[key].value;
    });
    return values;
  },

  /** Markiert ein Eingabefeld visuell als (un)gültig. */
  setFieldValidity(key, isValid) {
    UI.inputs[key].classList.toggle('is-invalid', !isValid);
    UI.errors[key].hidden = isValid;
  },

  /** Sperrt/entsperrt alle Würfelbuttons während der Animation. */
  setDiceButtonsEnabled(enabled) {
    UI.diceButtons.forEach((btn) => {
      btn.disabled = !enabled;
    });
  },

  /** Zeigt das Ergebnis der zuletzt gewählten Kategorie an. */
  renderResult({ die1, die2, category, baseValue, baseRaw }) {
    const sum = die1 + die2;
    const total = baseValue + sum;
    const label = CATEGORY_LABELS[category];
    const baseDisplay = baseRaw.trim() === '' ? '0' : formatNumber(baseValue);

    UI.diceSum.textContent = `${die1} + ${die2} = ${sum}`;
    UI.chosenCategory.textContent = label;
    UI.calcFormula.textContent = `${baseDisplay} + ${sum} = ${formatNumber(total)}`;
    UI.calcTotal.textContent = `${label}: ${formatNumber(total)}`;

    UI.resultCard.hidden = false;
    // Animation neu triggern, falls die Karte bereits sichtbar war
    UI.resultCard.classList.remove('result-card');
    void UI.resultCard.offsetWidth; // Reflow erzwingen
    UI.resultCard.classList.add('result-card');
  },
};

/** Formatiert eine Zahl ohne unnötige Nachkommastellen, max. 2 Dezimalstellen. */
function formatNumber(value) {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toString().replace('.', ',');
}

/* ---------------------------------------------------------
   Bootstrap: wire up events on load
   --------------------------------------------------------- */

function initInputPersistence() {
  const saved = Storage.load();
  UI.restoreInputs(saved);

  Object.keys(UI.inputs).forEach((key) => {
    UI.inputs[key].addEventListener('input', () => {
      const raw = UI.inputs[key].value;
      const valid = Validation.isValid(raw);
      UI.setFieldValidity(key, valid);

      if (valid) {
        const current = UI.readInputs();
        Storage.save(current);
      }
    });
  });
}

function initDiceButtons() {
  UI.diceButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const category = button.dataset.category;
      const inputEl = UI.inputs[category];
      const raw = inputEl.value;

      if (!Validation.isValid(raw)) {
        UI.setFieldValidity(category, false);
        return;
      }

      const baseValue = Validation.toNumber(raw);

      UI.setDiceButtonsEnabled(false);
      button.classList.add('is-rolling');

      Dice.animateAndRoll(UI.die1, UI.die2, (die1, die2) => {
        button.classList.remove('is-rolling');
        UI.setDiceButtonsEnabled(true);
        UI.renderResult({ die1, die2, category, baseValue, baseRaw: raw });
      });
    });
  });
}

function initServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js').catch((err) => {
        console.warn('Service Worker konnte nicht registriert werden:', err);
      });
    });
  }
}

function init() {
  initInputPersistence();
  initDiceButtons();
  initServiceWorker();
}

document.addEventListener('DOMContentLoaded', init);
