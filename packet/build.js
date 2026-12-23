// Builds the Unit 9 notes packet (student + answer key) as HTML and PDF.
// Usage: node build.js
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

// ---------- small helpers ----------
const fr = (n, d) => `<span class="fr"><span>${n}</span><span>${d}</span></span>`;
const RT = (h) => `<span class="rt"><svg viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M.6,12.6 L2.6,11 L5.6,19 L10,.7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><span class="ov">${h}</span></span>`;
// √[...], √12 or √x -> drawn radical; ^2 -> superscript
const T = (s) => String(s).replace(/([−±]?\d*)(?:√\[([^\]]*)\]|√(\d+|[a-z]))/g, (m, c, a, b) => `<span class="nw">${c}${RT(a ?? b)}</span>`).replace(/\^(\d+)/g, '<sup>$1</sup>');
const ans = (h) => `<span class="ans">${T(h)}</span>`;
const step = (n, label, math) => `<div class="step"><span class="sn">${n}</span><span class="sl">${T(label)}</span><span class="sm">${T(math)}</span></div>`;
let CHK = [];
const chk = (num, a) => { CHK.push(`<span><b>${num}.</b> ${T(a)}</span>`); return ''; };
function checkStrip() {
  const long = CHK.join(' ').replace(/<[^>]+>/g, '').length > 120;
  const out = CHK.length ? `<div class="chkans studentonly${long ? ' long' : ''}"><b>Check your answers:</b> ${CHK.join('')}</div>` : '';
  CHK = [];
  return out;
}
// problem box: question, work (key only), answer
function prob(num, q, a, { h = 110, w = '' } = {}) {
  chk(num, a);
  return `<div class="prob" style="min-height:${h}px"><div class="pq"><b>${num}.</b> ${T(q)}</div>${w ? `<div class="work keyonly">${T(w)}</div>` : ''}<div class="pa">${ans(a)}</div></div>`;
}
const header = (code, title) => `<div class="hdr"><span class="code">${code}</span><span class="ttl">${title}</span></div>`;
const rule = (big, formula, extra = '') => `<div class="rule"><div class="rbig">${T(big)}</div>${formula ? `<div class="rf">${T(formula)}</div>` : ''}${extra ? `<div class="why">${T(extra)}</div>` : ''}</div>`;
const watch = (inner) => `<div class="watch"><div class="tag">Watch Me</div>${inner}</div>`;
const turn = (inner, cols = 3, label = 'Your Turn') => `<div class="turn"><div class="tag">${label}</div><div class="grid c${cols}">${inner}</div>${checkStrip()}</div>`;
const result = (h) => `<div class="result">Answer: <span class="boxed">${T(h)}</span></div>`;
const title = (q) => `<div class="prob-title">${T(q)}</div>`;
const exb = (name, q, body) => `<div class="exbox"><div class="exl">${name}</div>${title(q)}${body}</div>`;
const exs = (...x) => `<div class="exs">${x.join('')}</div>`;
const fill = (a, w = 60) => `<span class="ln" style="min-width:${w}px">${ans(a)}</span>`;
const QF = fr('−b ± √[b^2 − 4ac]', '2a');
const PCOL = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17];
const chart = (rows, cols, win, cls = '') => `<table class="psq ${cls}"><tr><th>PS</th><th>${T('√[#]')}</th>${cols.map((c) => `<th${win && win[1] === c ? ' class="win"' : ''}>${T('√' + c)}</th>`).join('')}</tr>${Array.from({ length: rows - 1 }, (_, i) => i + 2).map((r) => `<tr><th${win && win[0] === r ? ' class="win"' : ''}>${r}</th><th${win && win[0] === r ? ' class="win"' : ''}>${T('√' + r * r)}</th>${cols.map((c) => { const v = r * r * c; return `<td${win && win[0] === r && win[1] === c ? ' class="win"' : ''}>${v <= 1000 ? v : ''}</td>`; }).join('')}</tr>`).join('')}</table>`;
// right triangle; corner = side where the right angle sits
function tri({ base, side, hyp, corner = 'left', w = 140, h = 88 }) {
  const L = corner === 'left', x0 = 58, y1 = h + 8, x1 = x0 + w, cx = L ? x0 : x1, ox = L ? x1 : x0, q = L ? 11 : -11;
  return `<svg width="${w + 116}" height="${h + 32}" viewBox="0 0 ${w + 116} ${h + 32}" font-family="Lexend, sans-serif" font-size="15" font-weight="600"><path d="M${cx},8 L${cx},${y1} L${ox},${y1} Z" fill="#eef3f9" stroke="#1d1d1f" stroke-width="2.2" stroke-linejoin="round"/><path d="M${cx + q},${y1} v-11 h${-q}" fill="none" stroke="#1d1d1f" stroke-width="1.6"/><text x="${(x0 + x1) / 2}" y="${y1 + 19}" text-anchor="middle">${base}</text><text x="${L ? cx - 7 : cx + 7}" y="${h / 2 + 14}" text-anchor="${L ? 'end' : 'start'}">${side}</text><text x="${(x0 + x1) / 2 + (L ? 9 : -9)}" y="${h / 2}" text-anchor="${L ? 'start' : 'end'}">${hyp}</text></svg>`;
}
// quadratic formula problem: a, b, c blanks on the left, work space on the right
function qprob(num, q, [a, b, c], x, { h = 300, w = '' } = {}) {
  chk(num, `a = ${a}, b = ${b}, c = ${c}; ${x}`);
  return `<div class="prob" style="min-height:${h}px"><div class="qp"><div><div class="pq"><b>${num}.</b> ${T(q)}</div><div class="abc">a = ${fill(a)}<br>b = ${fill(b)}<br>c = ${fill(c)}</div></div><div class="qpf">x = ${T(QF)}${w ? `<div class="work keyonly">${T(w)}</div>` : ''}</div></div><div class="pa">${ans(x)}</div></div>`;
}

// mascot: announces each quiz
const MASCOT = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, '..', 'mascot.png')).toString('base64')}`;
const quiz = (code, name) => `<div class="quiz"><img src="${MASCOT}" alt=""><div class="bub"><div class="bt">Quiz time!</div><div class="bn">${code} &nbsp;${name}</div><div>Stop here. Ask your teacher for the quiz.</div><div class="by">– Larry the Linear Lemur</div></div></div>`;

// ---------- pages ----------
const pages = [];

// Cover
pages.push(`
<div class="topline"><span>Foundations Alg 1 Sem 2</span><span>Name: ______________________ &nbsp; Period: ____</span></div>
<div class="cover"><div class="unit">Unit 9</div><div class="utitle sm">Radicals &amp; Solving Quadratics</div></div>
<div class="two">
  <div>
    <h3>What's in this unit</h3>
    <table class="toc">
      <tr><td>9.1</td><td>Intro &amp; Simplifying Radicals</td><td>p. 2</td></tr>
      <tr><td>9.2</td><td>Multiplying Radicals</td><td>p. 5</td></tr>
      <tr><td>9.3</td><td>Adding &amp; Subtracting Radicals</td><td>p. 7</td></tr>
      <tr><td>9.4</td><td>Review of Radicals</td><td>p. 9</td></tr>
      <tr><td>9.5</td><td>Dividing Radicals</td><td>p. 10</td></tr>
      <tr class="dim"><td>9.6</td><td>Review for Quiz 1</td><td></td></tr>
      <tr class="star"><td>9.7</td><td>Checkpoint &amp; Radicals Quiz 1</td><td></td></tr>
      <tr><td>9.8</td><td>Solving by Squaring Both Sides</td><td>p. 13</td></tr>
      <tr><td>9.9</td><td>Square Roots &amp; Pythagorean Theorem</td><td>p. 15</td></tr>
      <tr><td>9.10</td><td>Quadratic Formula</td><td>p. 18</td></tr>
      <tr><td>★</td><td>Unit 9 Summary</td><td>p. 21</td></tr>
      <tr class="dim"><td>9.11</td><td>Review for Quiz 2</td><td></td></tr>
      <tr class="star"><td>9.12</td><td>Checkpoint &amp; Radicals Quiz 2</td><td></td></tr>
      <tr><td>📊</td><td>Perfect Squares Chart</td><td>p. 22</td></tr>
    </table>
  </div>
  <div>
    <h3>Is my answer done?</h3>
    <ul class="check">
      <li><b>No perfect square</b> left inside the radical</li>
      <li><b>No radical</b> on the bottom of a fraction</li>
      <li>Like radicals are <b>combined</b></li>
      <li>Took a square root to solve? Wrote <b>±</b></li>
      <li>Squared both sides? <b>Checked</b> it</li>
    </ul>
    <div class="quiz mini"><img src="${MASCOT}" alt=""><div class="bub"><b>I'm Larry the Linear Lemur!</b><br>See me? It's quiz time!</div></div>
  </div>
</div>
<h3 class="cs">Unit 9 Cheat Sheet</h3>
<div class="cards">
  <div class="card"><div class="cn">Simplify</div><div class="cw">Pull out the biggest<br><b>perfect square</b></div><div class="cm">${T('√48<br>= 4√3')}</div></div>
  <div class="card"><div class="cn">Multiply</div><div class="cw"><b>Outside × outside</b><br>inside × inside</div><div class="cm">${T('2√2 · 3√5<br>= 6√10')}</div></div>
  <div class="card"><div class="cn">Add / Subtract</div><div class="cw">Only <b>like radicals</b><br>(same inside)</div><div class="cm">${T('2√7 + 3√7<br>= 5√7')}</div></div>
  <div class="card"><div class="cn">Divide</div><div class="cw"><b>No radical</b><br>on the bottom</div><div class="cm">${T(fr('√7', '√2') + ' = ' + fr('√14', 2))}</div></div>
  <div class="card"><div class="cn">Solve</div><div class="cw">Undo a square with<br>a square root: <b>±</b></div><div class="cm">${T('x^2 = 49<br>x = ±7')}</div></div>
</div>
`);

// 9.1 A
pages.push(`
${header('9.1', 'Perfect Squares &amp; Radicals')}
${rule('<u>Perfect square</u>: a number times itself', '5 · 5 = 25 &nbsp; or &nbsp; 5^2 = 25', 'So 25 is a perfect square.')}
<h3 class="sub" style="margin-bottom:8px">Fill in the list of perfect squares</h3>
<div class="sqs">${Array.from({ length: 20 }, (_, i) => `<span>${T((i + 1) + '^2')} = ${fill((i + 1) ** 2, 54)}</span>`).join('')}</div>
<p class="small center" style="margin:8px 0">You will use this list to simplify radicals!</p>
<div class="compare">
  <div class="cmp lin"><div class="ch1">SQUARING</div><div class="cbig">${T('5^2 = 25')}</div><div class="kw">Multiply a number by itself</div></div>
  <div class="cmp exp"><div class="ch1">RADICAL (SQUARE ROOT)</div><div class="cbig">${T('√25 = 5')}</div><div class="kw">"Unsquares" a number</div></div>
</div>
<div class="note"><b>Inverse operations</b> undo each other: + and −, × and ÷, squaring and square roots.</div>
<div class="warn"><b>Try your calculator:</b> &nbsp; ${T('√4')} = ${fill('2', 50)} &nbsp;&nbsp; ${T('√9')} = ${fill('3', 50)} &nbsp;&nbsp; ${T('√7')} = ${fill('2.6457513…', 130)}<br>The decimal never ends, so we <b>simplify</b> radicals instead.</div>
${turn(`${prob(1, '√49', '7', { h: 130 })}${prob(2, '√121', '11', { h: 130 })}${prob(3, '√400', '20', { h: 130 })}`)}
`);

// 9.1 B
pages.push(`
${header('9.1', 'Simplifying Radicals')}
${rule("Split the radical: biggest <u>perfect square</u> × what's left", '√54 = √9 · √6', '<b>Radicand</b>: the number under the radical sign')}
${watch(`<div class="wgrid2"><div>${title('√54')}
  ${step(1, 'Is 54 a perfect square?', 'No, so split it')}
  ${step(2, 'Biggest perfect square that goes into 54', '9 · 6 = 54')}
  ${step(3, 'Split the radical', '√9 · √6')}
  ${step(4, 'Take the root of the perfect square', '3 · √6')}
  ${result('3√6')}</div>
  <div class="center">${chart(3, [2, 3, 5, 6], [3, 6])}<div class="small" style="margin-top:4px">Find 54. Go left: 9. Go up: 6.<br>Full chart on p. 22</div></div></div>`)}
${watch(`${exs(
    exb('Example A', '√100', result('10')),
    exb('Example B', '√48', step(1, 'Split it', '√16 · √3') + step(2, 'Take the root', '4 · √3') + result('4√3')))}
  <div style="height:12px"></div>
  <div class="exbox"><div class="exl">Example C</div>${title('3√120')}
  ${step(1, 'Split it', '3 · √4 · √30')}${step(2, 'Take the root', '3 · 2 · √30')}${step(3, 'Multiply the outside', '3 · 2 = 6')}${result('6√30')}</div>`)}
<div class="note"><b>A number already in front?</b> Multiply it by the number that comes out.</div>
`);

// 9.1 C
pages.push(`
${header('9.1', 'Simplifying Radicals: Your Turn')}
<div class="steps3"><span><b>1</b> Biggest perfect square</span><span><b>2</b> Split it</span><span><b>3</b> Take the root</span><span><b>4</b> Multiply the outside</span></div>
${turn(`
  ${prob(1, '√8', '2√2', { w: '√4 · √2', h: 255 })}
  ${prob(2, '√20', '2√5', { w: '√4 · √5', h: 255 })}
  ${prob(3, '−2√144', '−24', { w: '−2 · 12', h: 255 })}
  ${prob(4, '√343', '7√7', { w: '√49 · √7', h: 255 })}
  ${prob(5, '−√75', '−5√3', { w: '−√25 · √3', h: 255 })}
  ${prob(6, '√300', '10√3', { w: '√100 · √3', h: 255 })}`, 2)}
`);

// 9.2 A
pages.push(`
${header('9.2', 'Multiplying Radicals')}
${rule('<u>Outside × outside</u>. &nbsp; <u>Inside × inside</u>.', '2√2 · 3√5 = 6√10', 'Then simplify the radical if you can.')}
${watch(`${title('−8√3 · 5√6')}
  ${step(1, 'Multiply the outside', '−8 · 5 = −40')}
  ${step(2, 'Multiply the inside', '√3 · √6 = √18')}
  ${step(3, 'Simplify the radical', '√18 = √9 · √2 = 3√2')}
  ${step(4, 'Multiply the outside again', '−40 · 3 = −120')}
  ${result('−120√2')}`)}
${watch(exs(
    exb('Example A', '2√2 · 3√5', step(1, 'Outside', '2 · 3 = 6') + step(2, 'Inside', '√2 · √5 = √10') + result('6√10')),
    exb('Example B', '3√6 · (−√3)', step(1, 'Outside', '3 · (−1) = −3') + step(2, 'Inside', '√6 · √3 = √18') + step(3, 'Simplify', '−3 · 3√2') + result('−9√2'))))}
<div class="note"><b>No number in front?</b> It's a 1. &nbsp; ${T('√3 = 1√3 &nbsp; and &nbsp; −√3 = −1√3')}</div>
<div class="note"><b>Notes and work space:</b><div style="height:150px"></div></div>
`);

// 9.2 B
pages.push(`
${header('9.2', 'Multiplying Radicals: Your Turn')}
${turn(`
  ${prob(1, '9√2 · 2√9', '54√2', { w: '18 · √2 · 3', h: 165 })}
  ${prob(2, '−5√10 · (−2√5)', '50√2', { w: '10√50 = 10 · 5√2', h: 165 })}
  ${prob(3, '−8√3 · 5√5', '−40√15', { h: 165 })}
  ${prob(4, '3√7 · 7√3', '21√21', { h: 165 })}`, 2)}
${rule('Squaring undoes a square root.', '(√5)^2 = √5 · √5 = 5')}
${watch(exs(
    exb('Example C', '(√1738)^2', step(1, 'They undo each other', '1738') + result('1738')),
    exb('Example D', '(2√5)^2', step(1, 'Square each part', '2^2 · (√5)^2') + step(2, 'Simplify', '4 · 5') + result('20'))))}
${turn(`${prob(5, '3√6 · 2√6', '36', { w: '6 · 6', h: 130 })}${prob(6, '−√2 · (−√2)', '2', { h: 130 })}`, 2)}
`);

// 9.3 A
pages.push(`
${header('9.3', 'Adding &amp; Subtracting Like Radicals')}
<div class="compare">
  <div class="cmp lin"><div class="ch1">LIKE TERMS</div><div class="cbig">4y + 5x − 2x<br>= ${fill('4y + 3x', 120)}</div></div>
  <div class="cmp exp"><div class="ch1">LIKE RADICALS</div><div class="cbig">${T('4√7 + 5√2 − 2√2')}<br>= ${fill('4√7 + 3√2', 120)}</div></div>
</div>
${rule('Same radical? Add or subtract the <u>outside</u> numbers.', '2√7 + 3√7 = 5√7', 'The number under the radical <b>does not change</b>.')}
${watch(`${exs(
    exb('Example A', '√5 + 3√5', step(1, 'No number? 1', '1√5 + 3√5') + step(2, 'Add the outside', '1 + 3 = 4') + result('4√5')),
    exb('Example B', '4√6 − √6 + 8√5', step(1, 'Combine √6\'s', '4√6 − 1√6 = 3√6') + step(2, '√5 is different', 'Leave it alone') + result('3√6 + 8√5')))}
  <div style="height:12px"></div>
  <div class="exbox"><div class="exl">Example C</div>${title('√10 − 2√10 + 7√9')}
  ${step(1, '√9 is a perfect square', '7 · 3 = 21')}${step(2, 'Combine the √10\'s', '1√10 − 2√10 = −√10')}${result('−√10 + 21 &nbsp;or&nbsp; 21 − √10')}</div>`)}
${turn(`${prob(1, '2√7 − 5√7', '−3√7', { h: 175 })}${prob(2, '3√6 + √6 − 5√6', '−√6', { w: '3√6 + 1√6 − 5√6', h: 175 })}`, 2)}
`);

// 9.3 B
pages.push(`
${header('9.3', 'Simplify First, Then Add or Subtract')}
${rule("Radicals don't match? <u>Simplify each one first</u>.", '', '<b>1</b> Simplify each radical &nbsp;&nbsp; <b>2</b> Combine the ones that match')}
${watch(`${title('6√50 − 2√8')}
  ${step(1, 'Split each radical', '6 · √25 · √2 − 2 · √4 · √2')}
  ${step(2, 'Take the roots', '6 · 5 · √2 − 2 · 2 · √2')}
  ${step(3, 'Multiply the outside', '30√2 − 4√2')}
  ${step(4, 'Now they match. Subtract', '30 − 4 = 26')}
  ${result('26√2')}`)}
${watch(`${title('√20 + √125')}
  ${step(1, 'Split each radical', '√4 · √5 + √25 · √5')}
  ${step(2, 'Take the roots', '2√5 + 5√5')}
  ${step(3, 'Add the outside', '2 + 5 = 7')}
  ${result('7√5')}`)}
${turn(`${prob(3, '6√128 − 24√8', '0', { w: '6 · 8√2 − 24 · 2√2<br>48√2 − 48√2', h: 118 })}${prob(4, '−3√27 − 2√12 + 5√8', '−13√3 + 10√2', { w: '−9√3 − 4√3 + 10√2', h: 118 })}${prob(5, '√50 + √98 + √50 + √100', '17√2 + 10', { w: '5√2 + 7√2 + 5√2 + 10', h: 118 })}`, 1)}
`);

// 9.4
pages.push(`
${header('9.4', 'Review of Radicals')}
<div class="three">
  <div class="cmp lin"><div class="ch1">9.1 SIMPLIFY</div><ol><li>Find the biggest perfect square</li><li>Take its root</li><li>Multiply the outside if needed</li></ol></div>
  <div class="cmp exp"><div class="ch1">9.2 MULTIPLY</div><ol><li>Outside × outside</li><li>Inside × inside</li><li>Simplify</li></ol></div>
  <div class="cmp dec"><div class="ch1">9.3 ADD / SUBTRACT</div><ol><li>Simplify <b>each</b> radical</li><li>Combine the radicals that match</li></ol></div>
</div>
${watch(`<div class="prob-title">Which one do I use?</div>
  ${step(1, 'One radical by itself', '√162 → simplify')}
  ${step(2, 'A multiplication dot between them', '2√5 · 4√10 → multiply')}
  ${step(3, 'A + or − between them', '√5 − 6√80 → add or subtract')}`)}
${turn(`
  ${prob(1, '√162', '9√2', { w: '√81 · √2', h: 235 })}
  ${prob(2, '−5√18', '−15√2', { w: '−5 · √9 · √2 = −5 · 3√2', h: 235 })}
  ${prob(3, '2√5 · 4√10', '40√2', { w: '8√50 = 8 · 5√2', h: 235 })}
  ${prob(4, '√5 − 6√80 + √45', '−20√5', { w: '√5 − 6 · 4√5 + 3√5<br>1√5 − 24√5 + 3√5', h: 235 })}`, 2)}
`);

// 9.5 A
pages.push(`
${header('9.5', 'Dividing Radicals')}
<table class="vocab"><tr><td>Numerator</td><td>the <b>top</b> of a fraction</td></tr><tr><td>Denominator</td><td>the <b>bottom</b> of a fraction</td></tr><tr><td>Rationalize the denominator</td><td>rewrite the fraction with <b>no radical on the bottom</b></td></tr></table>
${turn(`${prob(1, '√11 · √11', '11', { h: 110 })}${prob(2, '√24 · √24', '24', { h: 110 })}`, 2, 'Your Turn: warm up')}
${rule('<u>No radicals on the bottom</u> of a fraction!', '', '')}
<div class="steps3"><span><b>1</b> Simplify first</span><span><b>2</b> Multiply <b class="pl">top and bottom</b> by the bottom radical</span><span><b>3</b> Simplify</span></div>
${watch(`${title(fr('√7', '√2'))}
  ${step(1, 'Can we simplify?', 'No')}
  ${step(2, 'Multiply top and bottom by √2', fr('√7', '√2') + ' · ' + fr('√2', '√2'))}
  ${step(3, 'Top', '√7 · √2 = √14')}
  ${step(4, 'Bottom', '√2 · √2 = 2')}
  ${result(fr('√14', 2))}`)}
<div class="note"><b>Notes and work space:</b><div style="height:170px"></div></div>
`);

// 9.5 B
pages.push(`
${header('9.5', 'Dividing Radicals: More Examples')}
<div class="note"><b>Simplify first.</b> Divide <b>outside by outside</b>, and <b>inside by inside</b>. Keep them separate!</div>
${watch(`${exs(
    exb('Example A', fr('√10', '√2'), step(1, 'Divide the inside', '10 ÷ 2 = 5') + result('√5')),
    exb('Example B', '√[' + fr(3, 2) + ']', step(1, 'Split it', fr('√3', '√2')) + step(2, '× top, bottom', fr('√3', '√2') + ' · ' + fr('√2', '√2')) + result(fr('√6', 2))),
    exb('Example C', fr('6√3', '2√5'), step(1, 'Outside: 6 ÷ 2', fr('3√3', '√5')) + step(2, '× top, bottom', fr('3√3', '√5') + ' · ' + fr('√5', '√5')) + result(fr('3√15', 5))),
    exb('Example D', fr('√3', '√12'), step(1, 'Divide by √3', fr(1, '√4')) + step(2, '√4 = 2', fr(1, 2)) + result(fr(1, 2))))}`)}
<div class="note"><b>Notes and work space:</b><div style="height:200px"></div></div>
`);

// 9.5 C
pages.push(`
${header('9.5', 'Dividing Radicals: Your Turn')}
<div class="steps3"><span><b>1</b> Simplify first</span><span><b>2</b> Multiply <b class="pl">top and bottom</b> by the bottom radical</span><span><b>3</b> Simplify</span></div>
${turn(`
  ${prob(3, '√[' + fr(32, 2) + ']', '4', { w: '√16', h: 285 })}
  ${prob(4, fr('√4', '√8'), fr('√2', 2), { w: fr(1, '√2') + ' · ' + fr('√2', '√2'), h: 285 })}
  ${prob(5, fr(3, '2√24'), fr('√6', 8), { w: fr(3, '4√6') + ' · ' + fr('√6', '√6') + ' = ' + fr('3√6', 24), h: 285 })}
  ${prob(6, fr('√18', '√27'), fr('√6', 3), { w: fr('√2', '√3') + ' · ' + fr('√3', '√3'), h: 285 })}`, 2)}
${quiz('9.7', 'Radicals Quiz 1')}
`);

// 9.8 A
pages.push(`
${header('9.8', 'Solving by Squaring Both Sides')}
<h3 class="sub" style="margin:0 0 8px">How do you undo…</h3>
<div class="three c">
  <div class="cmp lin"><div class="cbig">x + 2 = 3</div>${fill('x = 1', 90)}</div>
  <div class="cmp lin"><div class="cbig">${fr('x', 2)} = 3</div>${fill('x = 6', 90)}</div>
  <div class="cmp exp"><div class="cbig">${T('√x = 3')}</div>hmm…</div>
</div>
${rule('Undo a square root by <u>squaring both sides</u>.', '(√x)^2 = x')}
${watch(`${title('√x = 3')}
  ${step(1, 'Square both sides', '(√x)^2 = 3^2')}${step(2, 'Simplify', 'x = 9')}${step(3, 'Check in the original', '√9 = 3 ✓ true')}${result('x = 9')}`)}
${watch(exs(
    `<div class="exbox"><div class="exl">Number outside the √</div><div class="small">Undo it <b>first</b>. Get the √ alone.</div>${title('2√x = 22')}${step(1, 'Divide by 2', '√x = 11')}${step(2, 'Square both', 'x = 11^2')}${result('x = 121')}</div>`,
    `<div class="exbox"><div class="exl">Number inside the √</div><div class="small">Undo it <b>last</b>, after you square.</div>${title('√[x + 5] = 4')}${step(1, 'Square both', 'x + 5 = 16')}${step(2, 'Subtract 5', 'x = 11')}${result('x = 11')}</div>`))}
${turn(`${prob(1, fr('√x', 3) + ' = 4', 'x = 144', { w: '√x = 12', h: 185 })}${prob(2, '√[2x − 2] + 4 = 20', 'x = 129', { w: '√[2x − 2] = 16<br>2x − 2 = 256<br>2x = 258', h: 185 })}`, 2)}
`);

// 9.8 B
pages.push(`
${header('9.8', 'Extraneous Solutions: Always Check!')}
${rule('<u>Extraneous solution</u>: an answer that does <u>not</u> work', '', "Plug your answer into the <b>original</b> equation. If it's false, throw it out. Nothing left? <b>No Solution</b>.")}
${watch(exs(
    exb('Example A', '14 + √[x + 3] = 5', step(1, 'Subtract 14', '√[x + 3] = −9') + step(2, 'Square both', 'x + 3 = 81') + step(3, 'Subtract 3', 'x = 78') + step(4, 'Check', '14 + √81 = 5?<br>14 + 9 = 23 ✗') + result('No Solution')),
    exb('Example B', '√[2x + 1] = √[5x − 11]', step(1, 'Square both', '2x + 1 = 5x − 11') + step(2, 'Subtract 2x', '1 = 3x − 11') + step(3, 'Add 11, ÷ 3', '12 = 3x → x = 4') + step(4, 'Check', '√[2(4) + 1] = √[5(4) − 11]?<br>√9 = √9 ✓') + result('x = 4'))))}
<div class="warn"><b>Shortcut:</b> A square root is never negative. If you get √ = a negative number, stop. It's <b>No Solution</b>.</div>
${turn(`${prob(3, '√x + 7 = 2', 'No Solution', { w: '√x = −5', h: 330 })}${prob(4, '√[3x − 2] = √[x + 6]', 'x = 4', { w: '3x − 2 = x + 6<br>2x = 8<br>x = 4<br>Check: √10 = √10 ✓', h: 330 })}`, 2)}
`);

// 9.9 A
pages.push(`
${header('9.9', 'Solving by Taking Square Roots')}
<div class="turn"><div class="tag">Warm up: undo it</div><div class="warm">
  ${[['x + 3 = 13', 'x = 10'], ['x − 3 = 7', 'x = 10'], [fr('x', 3) + ' = 10', 'x = 30'], ['3x = 30', 'x = 10'], ['√x = 3', 'x = 9'], ['x^2 = 16', 'x = 4, −4']].map(([q, a]) => `<div>${T(q)}<br>${fill(a, 90)}</div>`).join('')}</div>
  <div style="margin:10px 0 4px">What do we call these pairs of operations? ${fill('Inverse operations', 230)}</div></div>
${rule('Taking a square root to solve? Put <u>±</u> in front.', 'x^2 = 25 → x = ±5', 'Because 5 · 5 = 25 <b>and</b> (−5) · (−5) = 25. There are usually <b>two</b> answers.')}
<div class="acsteps four"><div><span class="on">1</span>Get the squared part alone</div><div><span class="on">2</span>Square root both sides. Write <b>±</b></div><div><span class="on">3</span>Simplify the radical</div><div><span class="on">4</span>Keep solving if you need to</div></div>
${watch(`${exs(
    exb('Example A', 'n^2 = 49', step(1, 'Square root both', 'n = ±√49') + result('n = ±7')),
    exb('Example B', 'n^2 = −9', step(1, 'Square root both', 'n = ±√[−9]') + step(2, 'Negative inside', 'Stop!') + result('No Real Solution')))}
  <div style="height:12px"></div>
  <div class="exbox"><div class="exl">Example C</div>${title('(x − 4)^2 = 25')}
  ${step(1, 'Square root of both sides', 'x − 4 = ±5')}${step(2, 'Add 4', 'x = 4 ± 5')}${step(3, 'Split into two answers', '4 + 5 = 9 &nbsp;and&nbsp; 4 − 5 = −1')}${result('x = 9, −1')}</div>`)}
`);

// 9.9 B
pages.push(`
${header('9.9', 'Taking Square Roots: Your Turn')}
<div class="note"><b>Don't forget ±.</b> &nbsp; Negative inside the √? Write <b>No Real Solution</b>.</div>
${turn(`
  ${prob(1, '2k^2 + 6 = 206', 'k = ±10', { w: '2k^2 = 200<br>k^2 = 100<br>k = ±√100', h: 265 })}
  ${prob(2, 'x^2 − 12 = 8', 'x = ±2√5', { w: 'x^2 = 20<br>x = ±√20<br>x = ±√4 · √5', h: 265 })}
  ${prob(3, '5x^2 + 2 = 27', 'x = ±√5', { w: '5x^2 = 25<br>x^2 = 5', h: 265 })}`, 1)}
`);

// 9.9 C
pages.push(`
${header('9.9', 'Pythagorean Theorem')}
<div class="pyt"><div>${tri({ base: 'a', side: 'b', hyp: 'c', corner: 'right' })}</div><div><div class="rule" style="margin:0 0 8px"><div class="rf" style="margin:0">${T('a^2 + b^2 = c^2')}</div></div>
<b>c</b> is the <b>longest</b> side, across from the right angle.<br><b>a</b> and <b>b</b> are the other two sides.</div></div>
<div class="note"><b>Use it to find</b> a missing side of a right triangle, or the distance from the origin to a point.</div>
${watch(`${exs(
    `<div class="exbox"><div class="exl">Find the longest side</div><div class="center">${tri({ base: '8', side: '6', hyp: 'x' })}</div>${step(1, 'Plug in. x is c', '6^2 + 8^2 = x^2')}${step(2, 'Square, add', '36 + 64 = 100')}${step(3, 'Square root', 'x = √100')}${result('x = 10 units')}</div>`,
    `<div class="exbox"><div class="exl">Find a short side</div><div class="center">${tri({ base: '8', side: 'y', hyp: '12', corner: 'right' })}</div>${step(1, 'Plug in. 12 is c', '8^2 + y^2 = 12^2')}${step(2, 'Square', '64 + y^2 = 144')}${step(3, 'Subtract 64', 'y^2 = 80')}${step(4, 'Square root', 'y = √16 · √5')}${result('y = 4√5 units')}</div>`)}
  <div class="small center" style="margin-top:8px"><b>No ± here.</b> A side length can't be negative.</div>`)}
${turn(`
  ${prob(4, 'Find x.<br>' + tri({ base: '5 cm', side: '12 cm', hyp: 'x cm', w: 84, h: 120 }), 'x = 13 cm', { w: '5^2 + 12^2 = x^2<br>169 = x^2', h: 330 })}
  ${prob(5, 'Find x.<br>' + tri({ base: 'x cm', side: '4 cm', hyp: '8 cm', corner: 'right' }), 'x = 4√3 cm', { w: 'x^2 + 16 = 64<br>x^2 = 48<br>x = √16 · √3', h: 330 })}`, 2)}
`);

// 9.10 A
pages.push(`
${header('9.10', 'The Quadratic Formula')}
<div class="rule"><div class="rbig">${T('For ax^2 + bx + c = 0:')}</div><div class="rf" style="font-size:29px">x = ${T(QF)}</div><div class="why">It works <b>every time</b>, but it's long. Use it when factoring and square roots don't work.</div></div>
<div class="note"><b>a, b, c</b> are the numbers in the equation, <b>with their signs</b>. No number in front of the x or ${T('x^2')}? It's <b>1</b>.</div>
${watch(`${title('x^2 + 5x + 4 = 0')}
  ${step(1, 'Find a, b, and c', 'a = 1, &nbsp; b = 5, &nbsp; c = 4')}
  ${step(2, 'Plug into the formula', 'x = ' + fr('−(5) ± √[5^2 − 4(1)(4)]', '2(1)'))}
  ${step(3, 'Exponents and multiplying', 'x = ' + fr('−5 ± √[25 − 16]', 2))}
  ${step(4, 'Subtract inside the radical', 'x = ' + fr('−5 ± √9', 2))}
  ${step(5, 'Simplify the radical', 'x = ' + fr('−5 ± 3', 2))}
  ${step(6, 'Radical is gone, so split into two', 'x = ' + fr('−5 + 3', 2) + ' &nbsp;and&nbsp; x = ' + fr('−5 − 3', 2))}
  ${step(7, 'Simplify each one', 'x = ' + fr('−2', 2) + ' = −1 &nbsp;and&nbsp; x = ' + fr('−8', 2) + ' = −4')}
  ${result('x = −1, −4')}`)}
<div class="turn"><div class="tag">Your Turn: find a, b, and c</div><div class="grid c2">
  ${[[1, 'x^2 − 6x + 8 = 0', [1, '−6', 8]], [2, '3x^2 + x − 5 = 0', [3, 1, '−5']]].map(([n, q, v]) => `<div class="prob" style="min-height:96px"><div class="pq"><b>${n}.</b> ${T(q)}</div><div class="abc row">a = ${fill(v[0], 48)} b = ${fill(v[1], 48)} c = ${fill(v[2], 48)}</div></div>${chk(n, `a = ${v[0]}, b = ${v[1]}, c = ${v[2]}`)}`).join('')}</div>${checkStrip()}</div>
`);

// 9.10 B
pages.push(`
${header('9.10', 'Using the Quadratic Formula')}
<div class="three c">
  <div class="cmp lin"><div class="ch1">√ comes out even</div>Split into<br><b>two answers</b></div>
  <div class="cmp exp"><div class="ch1">√ stays</div>Leave it with <b>±</b>.<br>Simplify if you can</div>
  <div class="cmp dec"><div class="ch1">Negative inside √</div><b>No Real Solution</b></div>
</div>
${watch(`<div class="exbox"><div class="exl">Example A</div>${title('x^2 + 5x + 3 = 0')}
  ${step(1, 'Find a, b, and c', 'a = 1, &nbsp; b = 5, &nbsp; c = 3')}
  ${step(2, 'Plug in', 'x = ' + fr('−5 ± √[5^2 − 4(1)(3)]', '2(1)'))}
  ${step(3, 'Simplify', 'x = ' + fr('−5 ± √[25 − 12]', 2))}
  ${result('x = ' + fr('−5 ± √13', 2))}</div>
  <div style="height:12px"></div>
  <div class="exbox"><div class="exl">Example B</div>${title('2x^2 − x + 4 = 0')}
  ${step(1, 'Find a, b, and c', 'a = 2, &nbsp; b = −1, &nbsp; c = 4')}
  ${step(2, 'Plug in. −(−1) is +1', 'x = ' + fr('−(−1) ± √[(−1)^2 − 4(2)(4)]', '2(2)'))}
  ${step(3, 'Simplify', 'x = ' + fr('1 ± √[1 − 32]', 4) + ' = ' + fr('1 ± √[−31]', 4))}
  ${step(4, 'Negative inside the √', 'Stop!')}
  ${result('No Real Solution')}</div>`)}
<div class="note"><b>All the outside numbers share a factor?</b> Divide it out of <b>every</b> term: &nbsp; ${T(fr('6 ± 2√5', 2) + ' = 3 ± √5')}</div>
`);

// 9.10 C
pages.push(`
${header('9.10', 'Quadratic Formula: Your Turn')}
<div class="steps3"><span><b>1</b> Standard form (= 0)</span><span><b>2</b> Find a, b, c</span><span><b>3</b> Plug in</span><span><b>4</b> Simplify</span></div>
<div class="turn"><div class="tag">Your Turn</div><div class="grid">
${qprob(3, '2x^2 − x − 21 = 0', ['2', '−1', '−21'], 'x = ' + fr(7, 2) + ', −3', { h: 400, w: fr('1 ± √[1 + 168]', 4) + ' = ' + fr('1 ± √169', 4) + ' = ' + fr('1 ± 13', 4) + '<br><br>' + fr(14, 4) + ' = ' + fr(7, 2) + ' and ' + fr('−12', 4) + ' = −3' })}
${qprob(4, 'x^2 − 4x − 9 = 0', ['1', '−4', '−9'], 'x = 2 ± √13', { h: 400, w: fr('4 ± √[16 + 36]', 2) + ' = ' + fr('4 ± √52', 2) + '<br><br>' + fr('4 ± 2√13', 2) + ' = 2 ± √13' })}
</div>${checkStrip()}</div>
`);

// Summary
pages.push(`
${header('9', 'Unit 9 Summary')}
<div class="sumgrid">
  <div class="sbox full"><div class="sh">Working with Radicals</div>
    <table class="srules">
      <tr><td><b>Simplify</b></td><td>Pull out the biggest <b>perfect square</b></td><td>${T('√48 = √16 · √3 = 4√3')}</td></tr>
      <tr><td><b>Multiply</b></td><td><b>Outside × outside</b>, inside × inside</td><td>${T('2√2 · 3√5 = 6√10')}</td></tr>
      <tr><td><b>Add / Subtract</b></td><td>Simplify, then combine <b>like radicals</b></td><td>${T('2√5 + 5√5 = 7√5')}</td></tr>
      <tr><td><b>Divide</b></td><td><b>No radical on the bottom</b></td><td>${T(fr('√7', '√2') + ' · ' + fr('√2', '√2') + ' = ' + fr('√14', 2))}</td></tr>
    </table></div>
  <div class="sbox"><div class="sh">Radical Equations</div><p><b>1.</b> Get the √ alone</p><p><b>2.</b> <b>Square both sides</b> and solve</p><p><b>3.</b> <b>Check</b> in the original equation</p><p class="small">Doesn't check? It's extraneous: No Solution</p></div>
  <div class="sbox"><div class="sh">Taking Square Roots</div><p><b>1.</b> Get the squared part alone</p><p><b>2.</b> Square root both sides. Write <b>±</b></p><p>${T('x^2 = 49 → <b>x = ±7</b>')}</p><p class="small">Negative inside the √? No Real Solution</p></div>
  <div class="sbox"><div class="sh">Pythagorean Theorem</div><p class="sbig">${T('a^2 + b^2 = c^2')}</p><p><b>c</b> = the longest side, across from the right angle</p>${tri({ base: 'a', side: 'b', hyp: 'c', corner: 'right', w: 110, h: 56 })}</div>
  <div class="sbox"><div class="sh">Quadratic Formula</div><p class="sbig">x = ${T(QF)}</p><p>${T('For ax^2 + bx + c = 0. Keep the signs!')}</p><p class="small">Works every time. Use it when the other ways don't.</p></div>
</div>
${quiz('9.12', 'Radicals Quiz 2')}
`);

// Chart
pages.push(`
${header('📊', 'Perfect Squares Chart')}
<div class="note"><b>How to use it:</b> Find your number in the chart. Go <b>left</b> for the perfect square, and go <b>up</b> for what's left. &nbsp; Example: ${T('48 → √16 · √3 = 4√3')}</div>
${chart(20, PCOL, null, 'big')}
`);

// ---------- styles ----------
const css = `
@import url('https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;600;700&family=Patrick+Hand&display=swap');
@page { size: Letter; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Lexend', sans-serif; color: #1d1d1f; font-size: 15.5px; line-height: 1.35; }
.page { width: 8.5in; height: 11in; padding: 0.45in 0.55in 0.5in; position: relative; page-break-after: always; overflow: hidden; }
.foot { position: absolute; bottom: 0.25in; left: 0.55in; right: 0.55in; display: flex; justify-content: space-between; font-size: 11.5px; color: #888; align-items: flex-end; }
.foot span:last-child { font-size: 20px; line-height: 1; font-weight: 800; color: #1f3a5f; }
sup { font-size: 0.68em; line-height: 0; }
s { text-decoration-thickness: 1.5px; text-decoration-color: #c62828; }

.hdr { display: flex; align-items: center; gap: 12px; border-bottom: 3px solid #1f3a5f; padding-bottom: 6px; margin-bottom: 12px; }
.hdr .code { background: #1f3a5f; color: #fff; font-weight: 700; padding: 3px 10px; border-radius: 6px; font-size: 18.4px; }
.hdr .ttl { font-size: 25.3px; font-weight: 700; color: #1f3a5f; }

.rule { border: 2.5px solid #1f3a5f; background: #eef3f9; border-radius: 10px; padding: 9px 14px; margin: 10px 0; text-align: center; }
.rbig { font-size: 19.5px; font-weight: 600; }
.rf { font-size: 23.0px; margin-top: 4px; }
.why { font-size: 14.4px; color: #444; margin-top: 5px; }
.rule u { text-decoration-thickness: 2px; }

.watch, .turn { position: relative; border-radius: 10px; padding: 16px 14px 8px; margin: 14px 0 8px; }
.watch { background: #f5f5f5; border: 1.5px solid #ccc; }
.turn { border: 2px dashed #1f3a5f; }
.tag { position: absolute; top: -11px; left: 12px; background: #1f3a5f; color: #fff; font-size: 13.2px; font-weight: 600; padding: 2px 10px; border-radius: 20px; letter-spacing: .5px; text-transform: uppercase; }
.watch .tag { background: #555; }
.prob-title { font-size: 21.8px; font-weight: 600; margin-bottom: 6px; }
.step { display: grid; grid-template-columns: 24px 250px 1fr; align-items: center; gap: 8px; padding: 4px 0; border-bottom: 1px dotted #ccc; }
.sn { width: 20px; height: 20px; border-radius: 50%; background: #1f3a5f; color: #fff; font-size: 12.6px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
.sl { font-size: 14.4px; color: #444; }
.sm { font-size: 18.4px; }
.hint { font-size: 13.2px; color: #777; }
.result { margin-top: 7px; font-size: 16.1px; text-align: right; }
.boxed { display: inline-block; border: 2.5px solid #1f3a5f; border-radius: 6px; padding: 2px 10px; font-size: 20.7px; font-weight: 600; background: #fff; }

.grid { display: grid; gap: 10px; }
.grid.c3 { grid-template-columns: 1fr 1fr 1fr; }
.grid.c2 { grid-template-columns: 1fr 1fr; }
.prob { border: 1px solid #ddd; border-radius: 8px; padding: 6px 9px; position: relative; display: flex; flex-direction: column; justify-content: space-between; }
.pq { font-size: 18.4px; }
.pa { text-align: right; }
.work { font-family: 'Patrick Hand', cursive; color: #1565c0; font-size: 18px; line-height: 1.25; margin-top: 4px; flex: 1; }
.student .turn:has(.chkans) { padding-bottom: 11px; }
.student .turn:has(.chkans.long) { padding-bottom: 28px; }
.chkans { position: absolute; bottom: -11px; right: 14px; max-width: 88%; background: #fff; border: 1.5px solid #1f3a5f; border-radius: 12px; padding: 2px 10px; font-size: 11.5px; color: #333; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0 14px; }
.chkans b:first-child { color: #1f3a5f; }
.chkans span { white-space: nowrap; }
.key .studentonly { display: none; }
.idp { align-items: center; gap: 6px; }
.idp .pq { align-self: flex-start; }

.ans { font-family: 'Patrick Hand', cursive; color: #1565c0; font-size: 24.1px; }
.pa .ans { border: 2px solid #1565c0; border-radius: 6px; padding: 0 8px; display: inline-block; }
.student .ans { visibility: hidden; }
.choices { display: inline-flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
.ch { border: 1px solid #bbb; border-radius: 20px; padding: 1px 7px; font-size: 13.2px; }
.key .ch.ok { border: 2.5px solid #1565c0; color: #1565c0; font-weight: 600; }
.student .keyonly { display: none; }

.fr { display: inline-flex; flex-direction: column; vertical-align: middle; text-align: center; line-height: 1.15; margin: 0 2px; }
.fr > span:first-child { border-bottom: 1.5px solid currentColor; padding: 0 3px 1px; }
.fr > span:last-child { padding-top: 1px; }

.warn { background: #fff7e0; border-left: 5px solid #f2a900; padding: 8px 12px; border-radius: 6px; font-size: 14.9px; }
.vs { display: flex; justify-content: center; gap: 22px; font-size: 18.4px; margin-top: 4px; }
.vs .or { color: #888; }
.vs2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.vs2 .step { grid-template-columns: 24px 150px 1fr; }
.mini { font-size: 14.4px; color: #444; margin-bottom: 6px; }
.mini-h { font-weight: 600; color: #1f3a5f; margin-bottom: 4px; }
.conv { font-size: 18.4px; margin-top: 4px; }
.note { font-size: 14.4px; background: #f0f0f0; border-radius: 6px; padding: 6px 10px; margin: 6px 0; }
.center { text-align: center; }
.small { font-size: 13.8px; color: #555; }
h3.sub { margin: 14px 0 0; font-size: 17.2px; color: #1f3a5f; }

.basics { display: flex; align-items: center; gap: 26px; margin: 4px 0 10px; }
.bigex { position: relative; font-size: 62.1px; font-weight: 600; padding: 18px 60px 4px 50px; }
.bigex .e { font-size: 34.5px; color: #1565c0; }
.bigex .lbl { position: absolute; font-size: 12.6px; font-weight: 600; text-transform: uppercase; letter-spacing: .5px; }
.bigex .lb { left: 0; bottom: 12px; color: #444; }
.bigex .le { right: 0; top: 6px; color: #1565c0; }
.bx .eq { font-size: 25.3px; }

.order { display: flex; align-items: center; justify-content: space-between; gap: 6px; background: #eef3f9; border: 2px solid #1f3a5f; border-radius: 10px; padding: 10px 14px; font-size: 14.9px; text-align: center; }
.order > div:not(.arr) { flex: 1; }
.order .arr { font-size: 25.3px; color: #1f3a5f; }
.on { display: inline-flex; width: 22px; height: 22px; border-radius: 50%; background: #1f3a5f; color: #fff; align-items: center; justify-content: center; font-weight: 700; margin-right: 4px; font-size: 13.8px; }

.compare { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 8px; }
.cmp { border-radius: 10px; padding: 10px 12px; text-align: center; border: 2px solid; }
.cmp.lin { border-color: #2e7d32; background: #f1f8f1; }
.cmp.exp { border-color: #1a73e8; background: #eef4fd; }
.cmp.dec { border-color: #c62828; background: #fdf1f1; }
.ch1 { font-weight: 700; letter-spacing: 1px; font-size: 17.2px; }
.cbig { font-size: 18.4px; margin: 4px 0 6px; }
.cmrow { display: flex; justify-content: center; align-items: center; gap: 14px; }
.cfoot { font-size: 14.9px; margin-top: 4px; font-weight: 600; }
.kw { font-size: 14.4px; color: #444; }
.vars { display: flex; justify-content: space-between; font-size: 14.4px; background: #f5f5f5; border-radius: 6px; padding: 6px 12px; }

table.xy { border-collapse: collapse; font-size: 16.1px; }
table.xy th, table.xy td { border: 1.5px solid #555; padding: 2px 10px; text-align: center; min-width: 34px; height: 26px; }
table.xy th { background: #e8e8e8; }
table.xy .nt { border: none; text-align: left; font-size: 14.4px; color: #1f3a5f; min-width: 30px; }
table.xy .nt .ans { font-size: 19.5px; }
table.xy th.nt { background: none; }

svg.graph .gl { stroke: #d6d6d6; stroke-width: 1; }
svg.graph .ax { stroke: #333; stroke-width: 1.5; }
svg.graph .tk { font-size: 10.3px; fill: #666; font-family: 'Lexend', sans-serif; }

.sn-rules { display: flex; justify-content: center; gap: 22px; font-size: 14.9px; margin-top: 6px; }
.steps3 { display: flex; justify-content: space-between; font-size: 14.9px; background: #f5f5f5; border-radius: 6px; padding: 6px 12px; }
.steps3 b { display: inline-flex; width: 20px; height: 20px; border-radius: 50%; background: #1f3a5f; color: #fff; align-items: center; justify-content: center; font-size: 12.6px; margin-right: 4px; }
.wgrid { display: grid; grid-template-columns: 1fr auto; gap: 16px; align-items: center; }
.pill { font-size: 13.8px; font-weight: 600; background: #e3f0e3; color: #2e7d32; border-radius: 20px; padding: 2px 8px; vertical-align: middle; }
.gdq { margin-top: 10px; font-size: 16.1px; }
.gdrow { display: grid; grid-template-columns: repeat(4, 1fr); text-align: center; gap: 8px; margin-top: 6px; font-size: 18.4px; }
.gdrow .choices { margin-top: 4px; }

.cmpq { display: flex; justify-content: space-around; font-size: 19.5px; margin: 22px 0 8px; }
.blank { display: inline-block; width: 44px; border-bottom: 1.5px solid #333; text-align: center; }

.ci { border: 1px solid #ddd; border-radius: 8px; padding: 6px 12px; margin-bottom: 8px; }
.cigrid { display: grid; grid-template-columns: 210px 1fr; gap: 14px; margin-top: 8px; font-size: 16.1px; }
.civars > div, .ciwork > div { margin-bottom: 7px; }
.ln { display: inline-block; min-width: 110px; border-bottom: 1.5px solid #333; text-align: center; }
.ln.wide { min-width: 250px; }
.ln .ans { font-size: 20.7px; }

.topline { display: flex; justify-content: space-between; font-weight: 600; font-size: 16.1px; }
.cover { text-align: center; margin: 40px 0 26px; }
.unit { font-size: 34.5px; color: #1f3a5f; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; }
.utitle { font-size: 73.6px; font-weight: 700; color: #1f3a5f; line-height: 1.1; }
.two { display: grid; grid-template-columns: 1.4fr 1fr; gap: 24px; }
h3 { color: #1f3a5f; font-size: 18.4px; margin: 0 0 8px; }
table.toc { border-collapse: collapse; width: 100%; font-size: 14.9px; }
table.toc td { padding: 4px 6px; border-bottom: 1px solid #e3e3e3; }
table.toc td:first-child { font-weight: 700; color: #1f3a5f; width: 38px; }
table.toc td:last-child { color: #1f3a5f; font-weight: 700; font-size: 16.5px; text-align: right; white-space: nowrap; }
table.toc tr.dim td { color: #999; }
table.toc tr.star td { font-weight: 700; }
ul.check { list-style: none; padding: 0; margin: 0; font-size: 15.5px; }
ul.check li { padding: 6px 0 6px 28px; position: relative; border-bottom: 1px solid #eee; }
ul.check li:before { content: ''; position: absolute; left: 2px; top: 7px; width: 14px; height: 14px; border: 2px solid #1f3a5f; border-radius: 3px; }
h3.cs { margin-top: 30px; }
.cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.card { border: 2px solid #1f3a5f; border-radius: 10px; padding: 8px 6px; text-align: center; display: flex; flex-direction: column; justify-content: space-between; min-height: 140px; }
.cn { font-weight: 700; color: #fff; background: #1f3a5f; border-radius: 6px; padding: 2px 0; font-size: 14.9px; }
.cw { font-size: 13.8px; margin: 8px 0; }
.cm { font-size: 19.5px; }

.sumgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.sbox { border: 2px solid #1f3a5f; border-radius: 10px; padding: 10px 14px; }
.sbox.full { grid-column: 1 / -1; }
.sbox .sh { font-weight: 700; color: #fff; background: #1f3a5f; display: inline-block; padding: 2px 12px; border-radius: 6px; margin-bottom: 8px; font-size: 16.1px; }
.sbox p { margin: 6px 0; font-size: 15.5px; }
.sbox .sbig { font-size: 20.7px; }
table.srules { width: 100%; border-collapse: collapse; font-size: 16.1px; }
table.srules td { padding: 7px 8px; border-bottom: 1px solid #e3e3e3; }
table.srules td:last-child { font-size: 19.5px; text-align: right; white-space: nowrap; }
.sorder { margin-top: 8px; font-size: 15.5px; background: #eef3f9; border-radius: 6px; padding: 6px 10px; }
.keybanner { position: absolute; top: 0.18in; right: 0.55in; color: #c62828; font-weight: 700; font-size: 12.6px; letter-spacing: 1px; }

/* ---- Unit 9 additions ---- */
.red { color: #c62828; }
.hl { color: #1565c0; }
table.mbox { border-collapse: collapse; font-size: 18.4px; }
table.mbox th { font-weight: 600; color: #1f3a5f; padding: 4px 10px; text-align: center; }
table.mbox th.corner { border: none; }
table.mbox td { border: 2px solid #333; min-width: 70px; height: 36px; text-align: center; padding: 2px 8px; background: #fff; }
table.mbox.sm td { min-width: 56px; height: 34px; font-size: 16px; }
table.mbox.sm .ans { font-size: 19px; }
table.mbox td.k1 { background: #fff1c4; }
table.mbox td.k2 { background: #d9ecff; }
span.k1 { background: #fff1c4; border-radius: 4px; padding: 0 2px; }
.wgrid2 { display: grid; grid-template-columns: 1fr auto; gap: 16px; align-items: center; }
.wgrid2 .step { grid-template-columns: 24px 200px 1fr; }
.vs2 .step { grid-template-columns: 24px 104px 1fr; }
.vs2 .sm { font-size: 16.5px; }
.sbox p { font-size: 16.5px; }
.vs3 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; text-align: center; }
.vs3 .boxed { margin-top: 4px; }
.row-ans { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; margin-top: 4px; }

.polyex { text-align: center; margin: 4px 0 8px; }
.pbig { font-size: 34px; font-weight: 600; display: inline-flex; gap: 10px; }
.pbig .t { border-bottom: 3px solid #9bb3cf; padding: 0 4px; }
.pbig .lc { color: #1565c0; }
.pbig .dg { color: #1565c0; }
.pbig .const { color: #2e7d32; }
table.vocab { width: 100%; border-collapse: collapse; font-size: 15px; margin-bottom: 4px; }
table.vocab td { padding: 5px 8px; border-bottom: 1px solid #e3e3e3; }
table.vocab td:first-child { font-weight: 700; color: #1f3a5f; white-space: nowrap; }
table.vocab td:last-child { font-size: 16.5px; white-space: nowrap; }
.sfp { border: 1px solid #ddd; border-radius: 8px; padding: 6px 10px; margin-bottom: 8px; }
.sfrow { display: flex; gap: 22px; align-items: center; margin-top: 10px; font-size: 15.5px; flex-wrap: wrap; }
.cl { font-size: 15px; }
.cl > div { margin-top: 10px; }
.cl .ans { font-size: 19px; }

.nametabs { display: grid; grid-template-columns: 1.15fr 1fr; gap: 14px; align-items: start; }
table.ntab { border-collapse: collapse; width: 100%; font-size: 14.9px; }
table.ntab th { background: #1f3a5f; color: #fff; padding: 4px; font-size: 14px; letter-spacing: .5px; }
table.ntab td { border: 1px solid #ccc; padding: 3px 8px; }
table.ntab td:first-child { text-align: center; font-weight: 700; width: 36px; color: #1f3a5f; }
table.ntab td:last-child { white-space: nowrap; }

.split { display: flex; justify-content: space-around; text-align: center; font-size: 16.5px; }
.split.three > div { flex: 1; }
.graphnote { display: flex; align-items: center; gap: 14px; font-size: 14.9px; background: #f5f5f5; border-radius: 8px; padding: 6px 12px; margin: 6px 0; }
.notes2 { gap: 10px; }
.notes2 .note { margin: 0; }
.steps3.inrule { background: none; margin-top: 6px; justify-content: center; gap: 24px; }

.rectrow { display: flex; gap: 16px; align-items: center; margin-top: 16px; }
.rect { position: relative; width: 150px; height: 80px; background: #e8eef6; border: 2px solid #1f3a5f; margin: 0 84px 26px 0; flex: none; }
.rectrow .step { grid-template-columns: 24px 170px 1fr; }
.rect .rw { position: absolute; bottom: -24px; left: 0; right: 0; text-align: center; font-size: 15px; }
.rect .rh { position: absolute; left: 158px; top: 34px; font-size: 15px; white-space: nowrap; }
.pa-watch .pa2 { display: grid; grid-template-columns: 190px 1fr 1fr; gap: 12px; align-items: center; }
.pa-watch .pa2 > div + div + div { border-left: 1.5px dotted #bbb; padding-left: 12px; }
.pa-watch .step { grid-template-columns: 24px 1fr; }
.pa-watch .boxed { font-size: 18px; }
.pa-watch .result { text-align: left; }
.pa-turn { display: flex; align-items: flex-end; gap: 24px; margin-top: 8px; }
.pa-turn .pa { flex: 1; font-size: 15px; color: #555; text-align: left; }
.pa-turn .pa + .pa { flex: 1.5; }
.pa-watch .pq { white-space: nowrap; }
.rect.sm { width: 120px; height: 62px; margin: 0 70px 24px 0; }
.rect.sm .rh { left: 128px; top: 24px; }

.acsteps { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; background: #eef3f9; border: 2px solid #1f3a5f; border-radius: 10px; padding: 8px 10px; font-size: 14px; text-align: center; }
table.ftab { border-collapse: collapse; font-size: 15px; }
table.ftab th, table.ftab td { border: 1px solid #999; padding: 2px 10px; text-align: center; }
table.ftab th { background: #e8e8e8; }
table.ftab tr.win td { background: #fff1c4; font-weight: 700; }
.step .sn { flex: none; }
.flow { display: flex; align-items: center; gap: 6px; text-align: center; font-size: 15px; }
.flow > div:not(.arr) { flex: 1; }
.flow .arr { font-size: 24px; color: #1f3a5f; }

.methods { display: grid; grid-template-columns: 1.25fr 1fr; gap: 12px; margin-bottom: 6px; }
.meth { background: #fff; border: 1.5px solid #ccc; border-radius: 8px; padding: 6px 10px 8px; }
.mh { font-weight: 700; color: #1f3a5f; font-size: 16px; margin-bottom: 2px; }
.mrow { display: flex; align-items: center; gap: 10px; }
.mlist { font-size: 15.5px; line-height: 1.75; }
.mlist .sn { display: inline-flex; width: 18px; height: 18px; font-size: 11px; vertical-align: middle; margin-right: 4px; }
.mres { text-align: center; font-size: 17px; margin-top: 2px; }

.diffh { font-weight: 600; font-size: 17px; color: #1f3a5f; text-align: center; margin-top: 12px; }
.diff { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; background: #fff7e0; border-left: 5px solid #f2a900; border-radius: 6px; padding: 6px 12px; margin: 4px 0 0; font-size: 16px; text-align: center; line-height: 1.45; }
.diff .ne { font-size: 34px; font-weight: 700; color: #c62828; }
.blu { color: #1a73e8; }

.exs { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.exbox { background: #fff; border: 1.5px solid #bbb; border-radius: 8px; padding: 6px 10px 8px; }
.exl { display: inline-block; background: #555; color: #fff; font-size: 12.5px; font-weight: 600; border-radius: 12px; padding: 1px 10px; margin-bottom: 4px; letter-spacing: .5px; text-transform: uppercase; }
.exa { text-align: center; font-weight: 700; font-size: 18px; margin-top: 6px; border-top: 1px dotted #bbb; padding-top: 4px; }
.exrow { display: flex; gap: 14px; align-items: center; justify-content: center; }
.signs { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; text-align: center; font-size: 15px; }
.signs > div { background: #f5f5f5; border-radius: 6px; padding: 5px; }

/* ---- Unit 9 additions ---- */
.nw { white-space: nowrap; }
.rt { display: inline-block; position: relative; white-space: nowrap; padding-left: .62em; margin: 0 .05em; }
.rt > svg { position: absolute; left: 0; top: 0; width: .64em; height: 100%; overflow: visible; }
.rt > .ov { display: inline-block; border-top: .085em solid currentColor; padding: .05em .1em 0 .08em; line-height: 1.12; }
.utitle.sm { font-size: 50px; }
.sqs { display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(5, auto); grid-auto-flow: column; gap: 7px; }
.sqs > span { border: 1px solid #ccc; border-radius: 6px; padding: 5px 8px; font-size: 18px; text-align: center; }
.sqs .ln .ans { line-height: 1; }
table.psq { border-collapse: collapse; font-size: 14px; margin: 0 auto; }
table.psq th, table.psq td { border: 1px solid #999; padding: 3px 7px; text-align: center; }
table.psq th { background: #eef3f9; }
table.psq .win { background: #fff1c4; font-weight: 700; }
table.psq.big { width: 100%; font-size: 16px; margin-top: 12px; }
table.psq.big th, table.psq.big td { padding: 7px 3px; }
.three { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-bottom: 8px; }
.three ol { text-align: left; margin: 6px 0 0; padding-left: 20px; font-size: 15px; }
.three .ch1 { font-size: 15.5px; letter-spacing: .3px; }
.exbox .step { grid-template-columns: 22px 108px 1fr; }
.watch > .exbox .step { grid-template-columns: 24px 250px 1fr; }
.exbox .sm { font-size: 16.5px; }
.exbox .sl { font-size: 13.8px; }
.wgrid2 .step { grid-template-columns: 24px 210px 1fr; }
.steps3 b.pl { display: inline; background: none; color: inherit; font-size: inherit; margin: 0; }
.abc { font-size: 18px; line-height: 2; margin-top: 8px; }
.abc.row { line-height: 1.4; }
.qp { display: grid; grid-template-columns: 230px 1fr; gap: 16px; }
.qpf { font-size: 19px; }
.qpf .work { margin-top: 14px; font-size: 20px; }
.warm { display: grid; grid-template-columns: repeat(6, 1fr); text-align: center; align-items: end; gap: 6px; font-size: 17px; }
.acsteps.four { grid-template-columns: repeat(4, 1fr); }
.pyt { display: grid; grid-template-columns: auto 1fr; gap: 14px; align-items: center; }
.grid:not(.c2):not(.c3) { grid-template-columns: 1fr; }
.quiz { display: flex; align-items: center; justify-content: center; gap: 26px; margin-top: 14px; }
.quiz img { width: 150px; height: auto; }
.bub { position: relative; background: #fff; border: 3px solid #c8102e; border-radius: 18px; padding: 12px 22px; font-size: 17px; }
.bub .bt { font-size: 32px; font-weight: 800; color: #c8102e; line-height: 1.15; }
.bub .bn { font-size: 19px; font-weight: 700; margin: 2px 0; }
.bub::before { content: ""; position: absolute; left: -11px; top: 50%; width: 16px; height: 16px; margin-top: -10px; background: #fff; border: solid #c8102e; border-width: 0 0 3px 3px; transform: rotate(45deg); }
.sumgrid + .quiz { margin-top: 8px; }
.sumgrid + .quiz img { width: 118px; }
.bub .by { font-size: 14px; color: #555; margin-top: 3px; }
.quiz.mini { gap: 18px; margin-top: 12px; }
.quiz.mini img { width: 100px; }
.quiz.mini .bub { padding: 8px 12px; font-size: 14.5px; }
table.srules .fr { margin: 2px; }
.grid:not(.c2):not(.c3) > .prob:not(:has(.qp)) { flex-direction: row; gap: 18px; }
.grid:not(.c2):not(.c3) > .prob .pa { align-self: flex-end; }
.chkans .fr { font-size: .9em; }
`;


function html(mode) {
  const body = pages.map((p, i) => `<section class="page">${mode === 'key' ? '<div class="keybanner">ANSWER KEY</div>' : ''}${p}
    <div class="foot"><span>Foundations Alg 1 Sem 2 · Unit 9 Notes</span><span>${i + 1}</span></div></section>`).join('\n');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Unit 9 Notes${mode === 'key' ? ' — Answer Key' : ''}</title><style>${css}</style></head><body class="${mode}">${body}</body></html>`;
}

(async () => {
  const out = __dirname;
  const browser = await chromium.launch();
  for (const mode of ['student', 'key']) {
    const file = path.join(out, `Unit9_Notes_${mode === 'key' ? 'ANSWER_KEY' : 'Student'}.html`);
    fs.writeFileSync(file, html(mode));
    const page = await browser.newPage();
    await page.goto('file://' + file, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    // the student copy carries a "Check your answers" strip under each Your Turn; where that pushes a page
    // past the bottom, trim the blank work space in that page's problem boxes until it fits
    await page.evaluate(() => {
      for (const pg of document.querySelectorAll('.page')) {
        const boxes = [...pg.querySelectorAll('.prob, .sfp')];
        for (let k = 0; k < 60 && pg.scrollHeight > pg.clientHeight; k++)
          boxes.forEach((b) => { b.style.minHeight = Math.max(0, b.getBoundingClientRect().height - 3) + 'px'; });
      }
    });
    await page.pdf({ path: file.replace('.html', '.pdf'), format: 'Letter', printBackground: true });
    // overflow check
    const over = await page.evaluate(() => [...document.querySelectorAll('.page')].map((p, i) => [i + 1, p.scrollHeight - p.clientHeight]).filter(([, d]) => d > 0));
    if (over.length) console.log(mode, 'OVERFLOW pages:', JSON.stringify(over));
    await page.close();
  }
  await browser.close();
  console.log('done');
})();
