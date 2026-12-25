const $ = (id) => document.getElementById(id);
const DIGITS = '०१२३४५६७८९';
/** 54 is ५४. */
export const num = (n) => String(n).replace(/\d/g, (d) => DIGITS[d]);

const CALLS = { six: 'छक्का!', four: 'चौका!', tank: 'ट्याङ्की!', scooter: 'स्कुटर!', bowled: 'बोल्ड!', caught: 'क्याच!', window: 'झ्याल फुट्यो!' };
const ENDINGS = { bowled: 'इँटा ढल्यो। पारी सकियो।', caught: 'गल्लीमै क्याच। पारी सकियो।', window: 'आन्टीको झ्याल फुट्यो। भाग!' };
export const HINTS = ['सेतो घेरा पहेँलो घेरामा पुग्दा ट्याप गर', 'जता ट्याप गर्‍यो, बल त्यतै जान्छ', 'फिल्डर नभएको ठाउँतिर हान', 'सिसाको झ्यालमा नहान है', 'कालो पानी ट्याङ्कीमा लागे १० रन'];

export class Ui {
  show(screen) {
    document.body.dataset.screen = screen;
    for (const id of ['home', 'paused', 'over']) $(id).inert = id !== screen;
    $({ home: 'play', paused: 'resume', over: 'again' }[screen])?.focus({ preventScroll: true });
  }

  best(n) {
    $('best').textContent = n ? `अहिलेसम्मको रेकर्ड ${num(n)}` : '';
  }

  begin(match) {
    $('call').className = '';
    this.score(match);
  }

  score(m) {
    $('score').textContent = num(m.score);
    $('overs').textContent = m.onFire ? 'अर्को बल डबल' : `${num(Math.floor(m.balls / 6))}.${num(m.balls % 6)} ओभर`;
    $('overs').classList.toggle('double', m.onFire);
    const left = m.rules.wickets - m.wickets;
    $('wickets').setAttribute('aria-label', `${num(left)} विकेट बाँकी`);
    $('wickets').replaceChildren(...Array.from({ length: m.rules.wickets }, (_, i) => {
      const e = document.createElement('i');
      e.className = i < left ? '' : 'gone';
      return e;
    }));
  }

  hint(text = '') {
    $('hint').textContent = text;
    $('hint').classList.toggle('on', Boolean(text));
  }

  /** One line after each ball: what happened, and how the timing was. */
  outcome(o, match) {
    this.score(match);
    this.hint();
    const s = match.swing;
    const timing = !s ? 'ब्याट चलेन' : s.band === 'perfect' ? 'ठ्याक्कै!' : s.hits ? (s.u < 0 ? 'अलि छिटो' : 'अलि ढिलो') : s.u < 0 ? 'धेरै छिटो' : 'धेरै ढिलो';
    const out = o.type === 'out';
    $('call').firstElementChild.textContent = CALLS[out ? o.how : o.type] ?? (o.runs ? `${num(o.runs)} रन` : 'रन आएन');
    $('call').lastElementChild.textContent = `${timing}${o.runs > 3 ? `  +${num(o.runs)}` : ''}`;
    $('call').className = '';
    void $('call').offsetWidth; // restart the fade
    $('call').className = `on ${out ? 'bad' : o.runs >= 4 ? 'good' : ''}`;
  }

  finish(match, best, isBest) {
    $('ending').textContent = ENDINGS[match.lastOut];
    $('final').textContent = num(match.score);
    $('facts').textContent = `${num(match.balls)} बल, ${num(match.sixes)} छक्का। ${isBest ? 'नयाँ रेकर्ड!' : `रेकर्ड ${num(best)}।`}`;
    this.shared('साथीलाई पठाऊ');
  }

  shared(text) {
    $('share').textContent = text;
  }

  muted(on) {
    $('mute').setAttribute('aria-pressed', on);
    $('mute').setAttribute('aria-label', on ? 'आवाज खोल' : 'आवाज बन्द गर');
  }
}
