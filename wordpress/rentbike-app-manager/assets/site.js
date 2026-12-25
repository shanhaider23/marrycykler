(function () {
    'use strict';

    var cfg = window.RENTBIKE || {};
    var DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

    function $(id) {
        return document.getElementById(id);
    }

    /* ---------- Light / dark theme ---------- */

    (function () {
        var button = document.getElementById('rb-theme-toggle');
        var meta = document.querySelector('meta[name="theme-color"]');
        function apply(theme) {
            document.documentElement.setAttribute('data-rb-theme', theme);
            if (meta) meta.setAttribute('content', theme === 'light' ? '#FFFBF0' : '#0C0F0A');
        }
        apply(document.documentElement.getAttribute('data-rb-theme') || 'dark');
        if (!button) return;
        button.addEventListener('click', function () {
            var next = document.documentElement.getAttribute('data-rb-theme') === 'light' ? 'dark' : 'light';
            apply(next);
            try { localStorage.setItem('rb-theme', next); } catch (e) {}
        });
    })();

    /* ---------- Bikes & prices: sort and search ---------- */

    (function () {
        var grid = document.getElementById('rb-catalogue');
        if (!grid) return;
        var cards = Array.prototype.slice.call(grid.querySelectorAll('.rb-cat-card'));
        var search = document.getElementById('rb-cat-search');
        var count = document.getElementById('rb-cat-count');
        var empty = document.getElementById('rb-cat-empty');
        var sortButtons = document.querySelectorAll('[data-rb-sort]');
        var mode = 'low';
        var countSuffix = count ? count.textContent.replace(/^[^·]*/, '') : '';

        function price(card) {
            var p = parseFloat(card.getAttribute('data-price'));
            return isNaN(p) ? null : p;
        }

        function apply() {
            var query = search ? search.value.trim().toLowerCase() : '';
            var sorted = cards.slice().sort(function (a, b) {
                if (mode === 'name') return a.getAttribute('data-name').localeCompare(b.getAttribute('data-name'));
                var pa = price(a), pb = price(b);
                if (pa === null) return 1;
                if (pb === null) return -1;
                return mode === 'low' ? pa - pb : pb - pa;
            });
            var shown = 0;
            sorted.forEach(function (card) {
                var match = !query || card.getAttribute('data-search').indexOf(query) !== -1;
                card.hidden = !match;
                if (match) shown++;
                grid.appendChild(card);
            });
            if (count) count.textContent = shown + (shown === 1 ? ' bike ' : ' bikes ') + countSuffix.trim();
            if (empty) empty.hidden = shown !== 0;
        }

        for (var i = 0; i < sortButtons.length; i++) {
            sortButtons[i].addEventListener('click', function () {
                mode = this.getAttribute('data-rb-sort');
                for (var k = 0; k < sortButtons.length; k++) {
                    sortButtons[k].classList.toggle('is-active', sortButtons[k] === this);
                    sortButtons[k].setAttribute('aria-pressed', sortButtons[k] === this ? 'true' : 'false');
                }
                apply();
            });
        }
        if (search) search.addEventListener('input', apply);
        var clear = document.getElementById('rb-cat-clear');
        if (clear) {
            clear.addEventListener('click', function () {
                search.value = '';
                apply();
                search.focus();
            });
        }
    })();

    /* ---------- Open / closed badge (shop time, not visitor time) ---------- */

    function shopNow() {
        try {
            var parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Copenhagen', weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false
            }).formatToParts(new Date());
            var out = {};
            parts.forEach(function (p) { out[p.type] = p.value; });
            return { day: out.weekday.toLowerCase(), time: out.hour + ':' + out.minute };
        } catch (e) {
            return null;
        }
    }

    function showOpenBadge() {
        var badge = $('rb-open');
        var now = shopNow();
        if (!badge || !now || !cfg.hours || !cfg.hours[now.day]) return;

        var today = cfg.hours[now.day];
        var open = !today.closed && now.time >= today.open && now.time < today.close;
        var text;
        if (open) {
            text = 'Open now until ' + today.close;
        } else if (!today.closed && now.time < today.open) {
            text = 'Closed now, opens today at ' + today.open;
        } else {
            text = 'Closed now';
            var start = DAYS.indexOf(now.day);
            for (var i = 1; i <= 7; i++) {
                var name = DAYS[(start + i) % 7];
                var next = cfg.hours[name];
                if (next && !next.closed) {
                    text += ', opens ' + (i === 1 ? 'tomorrow' : name.charAt(0).toUpperCase() + name.slice(1)) + ' at ' + next.open;
                    break;
                }
            }
        }
        $('rb-open-text').textContent = text;
        badge.classList.toggle('is-closed', !open);
        badge.hidden = false;

        var row = document.querySelector('[data-rb-day="' + now.day + '"]');
        if (row) row.classList.add('is-today');
    }

    showOpenBadge();

    /* ---------- Photo carousel ---------- */

    (function () {
        var slider = $('rb-slider');
        if (!slider) return;
        var slides = slider.querySelectorAll('.rb-slide');
        var total = slides.length;
        if (total < 2) return;

        var dotsBox = $('rb-slider-dots');
        var counter = $('rb-slider-count');
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var active = 0;
        var timer = null;
        var paused = false; // pointer or keyboard focus is on the carousel
        var dots = [];

        function pad(n) { return n < 10 ? '0' + n : String(n); }

        function render() {
            for (var i = 0; i < total; i++) {
                // Shortest way round from the active photo: -2 .. 2 are visible, the rest hidden.
                var d = ((i - active) % total + total) % total;
                if (d > total / 2) d -= total;
                if (Math.abs(d) <= 2) slides[i].setAttribute('data-pos', d);
                else slides[i].removeAttribute('data-pos');
                slides[i].setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
                if (dots[i]) dots[i].classList.toggle('is-active', i === active);
            }
            if (counter) counter.textContent = pad(active + 1) + ' / ' + pad(total);
        }

        function go(index) {
            active = ((index % total) + total) % total;
            render();
        }

        function stop() { clearInterval(timer); timer = null; }
        function start() {
            if (reduced || timer || paused) return;
            timer = setInterval(function () { go(active + 1); }, 4500);
        }
        function restart() { stop(); start(); }

        if (dotsBox) {
            for (var i = 0; i < total; i++) {
                var dot = document.createElement('button');
                dot.type = 'button';
                dot.setAttribute('aria-label', 'Show photo ' + (i + 1));
                dot.addEventListener('click', (function (index) {
                    return function () { go(index); restart(); };
                })(i));
                dotsBox.appendChild(dot);
                dots.push(dot);
            }
        }

        var buttons = document.querySelectorAll('[data-rb-slide]');
        for (var b = 0; b < buttons.length; b++) {
            buttons[b].addEventListener('click', function () {
                go(active + parseInt(this.getAttribute('data-rb-slide'), 10));
                restart();
            });
        }

        // Swipe / drag, and click on a side photo to bring it to the front.
        var startX = null;
        var dragged = false;
        slider.addEventListener('pointerdown', function (e) { startX = e.clientX; dragged = false; });
        slider.addEventListener('pointerup', function (e) {
            if (startX === null) return;
            var dx = e.clientX - startX;
            startX = null;
            if (Math.abs(dx) > 40) {
                dragged = true;
                go(active + (dx < 0 ? 1 : -1));
                restart();
            }
        });
        slider.addEventListener('pointercancel', function () { startX = null; });
        slider.addEventListener('click', function (e) {
            if (dragged) { dragged = false; return; }
            var slide = e.target.closest ? e.target.closest('.rb-slide') : null;
            var pos = slide ? parseInt(slide.getAttribute('data-pos'), 10) : 0;
            if (pos) { go(active + pos); restart(); }
        });

        var section = slider.parentNode;
        function pause() { paused = true; stop(); }
        function resume() { paused = false; start(); }
        section.addEventListener('mouseenter', pause);
        section.addEventListener('mouseleave', resume);
        section.addEventListener('focusin', pause);
        section.addEventListener('focusout', resume);
        document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });

        slider.classList.add('is-ready');
        render();
        start();
    })();

    /* ---------- Booking form ---------- */

    var form = $('rb-form');
    if (!form) return;

    var summary = document.querySelector('.rb-summary');
    var done = $('rb-done');
    var errorBox = $('rb-error');
    var submit = $('rb-submit');
    var qty = form.elements.quantity; // only when no bikes are set up (free text)
    var itemInputs = form.querySelectorAll('[data-rb-item]');

    /* ---------- Phone: country code + the rest of the number ---------- */

    var COUNTRIES = "AF|Afghanistan|93;AL|Albania|355;DZ|Algeria|213;AD|Andorra|376;AO|Angola|244;AG|Antigua and Barbuda|1268;AR|Argentina|54;AM|Armenia|374;AW|Aruba|297;AU|Australia|61;AT|Austria|43;AZ|Azerbaijan|994;BS|Bahamas|1242;BH|Bahrain|973;BD|Bangladesh|880;BB|Barbados|1246;BY|Belarus|375;BE|Belgium|32;BZ|Belize|501;BJ|Benin|229;BM|Bermuda|1441;BT|Bhutan|975;BO|Bolivia|591;BA|Bosnia and Herzegovina|387;BW|Botswana|267;BR|Brazil|55;VG|British Virgin Islands|1284;BN|Brunei|673;BG|Bulgaria|359;BF|Burkina Faso|226;BI|Burundi|257;KH|Cambodia|855;CM|Cameroon|237;CA|Canada|1;CV|Cape Verde|238;KY|Cayman Islands|1345;CF|Central African Republic|236;TD|Chad|235;CL|Chile|56;CN|China|86;CO|Colombia|57;KM|Comoros|269;CG|Congo|242;CD|Congo (DRC)|243;CR|Costa Rica|506;CI|Côte d'Ivoire|225;HR|Croatia|385;CU|Cuba|53;CW|Curaçao|599;CY|Cyprus|357;CZ|Czechia|420;DK|Denmark|45;DJ|Djibouti|253;DM|Dominica|1767;DO|Dominican Republic|1809;EC|Ecuador|593;EG|Egypt|20;SV|El Salvador|503;GQ|Equatorial Guinea|240;ER|Eritrea|291;EE|Estonia|372;SZ|Eswatini|268;ET|Ethiopia|251;FO|Faroe Islands|298;FJ|Fiji|679;FI|Finland|358;FR|France|33;GF|French Guiana|594;PF|French Polynesia|689;GA|Gabon|241;GM|Gambia|220;GE|Georgia|995;DE|Germany|49;GH|Ghana|233;GI|Gibraltar|350;GR|Greece|30;GL|Greenland|299;GD|Grenada|1473;GP|Guadeloupe|590;GU|Guam|1671;GT|Guatemala|502;GN|Guinea|224;GW|Guinea-Bissau|245;GY|Guyana|592;HT|Haiti|509;HN|Honduras|504;HK|Hong Kong|852;HU|Hungary|36;IS|Iceland|354;IN|India|91;ID|Indonesia|62;IR|Iran|98;IQ|Iraq|964;IE|Ireland|353;IL|Israel|972;IT|Italy|39;JM|Jamaica|1876;JP|Japan|81;JO|Jordan|962;KZ|Kazakhstan|7;KE|Kenya|254;KI|Kiribati|686;XK|Kosovo|383;KW|Kuwait|965;KG|Kyrgyzstan|996;LA|Laos|856;LV|Latvia|371;LB|Lebanon|961;LS|Lesotho|266;LR|Liberia|231;LY|Libya|218;LI|Liechtenstein|423;LT|Lithuania|370;LU|Luxembourg|352;MO|Macao|853;MG|Madagascar|261;MW|Malawi|265;MY|Malaysia|60;MV|Maldives|960;ML|Mali|223;MT|Malta|356;MH|Marshall Islands|692;MQ|Martinique|596;MR|Mauritania|222;MU|Mauritius|230;MX|Mexico|52;FM|Micronesia|691;MD|Moldova|373;MC|Monaco|377;MN|Mongolia|976;ME|Montenegro|382;MA|Morocco|212;MZ|Mozambique|258;MM|Myanmar|95;NA|Namibia|264;NR|Nauru|674;NP|Nepal|977;NL|Netherlands|31;NC|New Caledonia|687;NZ|New Zealand|64;NI|Nicaragua|505;NE|Niger|227;NG|Nigeria|234;KP|North Korea|850;MK|North Macedonia|389;NO|Norway|47;OM|Oman|968;PK|Pakistan|92;PW|Palau|680;PS|Palestine|970;PA|Panama|507;PG|Papua New Guinea|675;PY|Paraguay|595;PE|Peru|51;PH|Philippines|63;PL|Poland|48;PT|Portugal|351;PR|Puerto Rico|1787;QA|Qatar|974;RE|Réunion|262;RO|Romania|40;RU|Russia|7;RW|Rwanda|250;KN|Saint Kitts and Nevis|1869;LC|Saint Lucia|1758;VC|Saint Vincent and the Grenadines|1784;WS|Samoa|685;SM|San Marino|378;ST|São Tomé and Príncipe|239;SA|Saudi Arabia|966;SN|Senegal|221;RS|Serbia|381;SC|Seychelles|248;SL|Sierra Leone|232;SG|Singapore|65;SK|Slovakia|421;SI|Slovenia|386;SB|Solomon Islands|677;SO|Somalia|252;ZA|South Africa|27;KR|South Korea|82;SS|South Sudan|211;ES|Spain|34;LK|Sri Lanka|94;SD|Sudan|249;SR|Suriname|597;SE|Sweden|46;CH|Switzerland|41;SY|Syria|963;TW|Taiwan|886;TJ|Tajikistan|992;TZ|Tanzania|255;TH|Thailand|66;TL|Timor-Leste|670;TG|Togo|228;TO|Tonga|676;TT|Trinidad and Tobago|1868;TN|Tunisia|216;TR|Turkey|90;TC|Turks and Caicos Islands|1649;TM|Turkmenistan|993;TV|Tuvalu|688;VI|U.S. Virgin Islands|1340;UG|Uganda|256;UA|Ukraine|380;AE|United Arab Emirates|971;GB|United Kingdom|44;US|United States|1;UY|Uruguay|598;UZ|Uzbekistan|998;VU|Vanuatu|678;VA|Vatican City|39;VE|Venezuela|58;VN|Vietnam|84;YE|Yemen|967;ZM|Zambia|260;ZW|Zimbabwe|263".split(';').map(function (row) {
        var p = row.split('|');
        return { iso: p[0], name: p[1], dial: p[2] };
    });
    var COMMON = ['DK', 'SE', 'NO', 'DE', 'GB', 'US'];
    var KEEP_ZERO = ['IT', 'SM', 'VA', 'CI']; // there the leading 0 is part of the number
    var ccSelect = $('rb-cc');

    function flag(iso) {
        return String.fromCodePoint(iso.charCodeAt(0) + 127397, iso.charCodeAt(1) + 127397);
    }
    function country(iso) {
        return COUNTRIES.filter(function (c) { return c.iso === iso; })[0] || country('DK');
    }
    function showCountry() {
        var c = country(ccSelect.value);
        $('rb-cc-show').textContent = flag(c.iso) + ' +' + c.dial;
    }
    // Windows has no flag emoji (it shows "DK"); then use the flag font that comes with the plugin.
    function showsFlags() {
        try {
            var canvas = document.createElement('canvas');
            canvas.width = canvas.height = 24;
            var ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.textBaseline = 'top';
            ctx.font = '20px sans-serif';
            ctx.fillText(flag('DK'), 0, 0);
            var px = ctx.getImageData(0, 0, 24, 24).data;
            for (var i = 0; i < px.length; i += 4) {
                if (px[i + 3] > 100 && px[i] - px[i + 2] > 60) return true; // red pixels: a real flag
            }
            return false;
        } catch (e) {
            return true;
        }
    }
    if (ccSelect) {
        if (!showsFlags()) document.querySelector('.rb-site').classList.add('rb-flagfont');
        ccSelect.textContent = '';
        [['Common', COMMON.map(country)], ['All countries', COUNTRIES]].forEach(function (group) {
            var box = document.createElement('optgroup');
            box.label = group[0];
            group[1].forEach(function (c) {
                var option = document.createElement('option');
                option.value = c.iso;
                option.textContent = flag(c.iso) + ' ' + c.name + ' (+' + c.dial + ')';
                box.appendChild(option);
            });
            ccSelect.appendChild(box);
        });
        ccSelect.value = 'DK';
        ccSelect.addEventListener('change', showCountry);
        showCountry();
    }

    // "+44 7700900123" from the chosen country and the typed number. A number typed with + or 00 is kept as it is.
    function fullPhone() {
        var raw = String(form.elements.phone.value || '').trim();
        if (!raw) return '';
        if (/^(\+|00)/.test(raw) || !ccSelect) return raw;
        var c = country(ccSelect.value);
        var digits = raw.replace(/\D/g, '');
        if (KEEP_ZERO.indexOf(c.iso) === -1) digits = digits.replace(/^0+/, '');
        return digits ? '+' + c.dial + ' ' + digits : '';
    }
    var start = form.elements.start_date;
    var end = form.elements.end_date;
    var available = {}; // bike name -> bikes left for the chosen dates (null = no limit)
    var lastPayload = null;
    var instant = !!cfg.instant;
    var payOnline = !!cfg.payments;
    var redirecting = false;

    /* ---------- "I am human" check (Cloudflare Turnstile), when switched on ---------- */

    var captchaBox = $('rb-captcha');
    var captchaId = null;
    window.rbTurnstileReady = function () {
        if (!captchaBox || !window.turnstile || captchaId !== null) return;
        captchaId = window.turnstile.render(captchaBox, {
            sitekey: captchaBox.getAttribute('data-sitekey'),
            theme: document.documentElement.getAttribute('data-rb-theme') === 'light' ? 'light' : 'dark',
            size: 'flexible',
            action: 'booking'
        });
    };
    function captchaToken() {
        return captchaId !== null && window.turnstile ? window.turnstile.getResponse(captchaId) || '' : '';
    }
    function resetCaptcha() {
        if (captchaId !== null && window.turnstile) window.turnstile.reset(captchaId); // each answer works only once
    }

    // Bookings that are not paid now (pay in the shop, or a request) have a bike limit.
    function paysNow() {
        return instant && payOnline && paymentChoice() !== 'shop';
    }

    function paymentChoice() {
        var field = form.elements.payment_choice;
        return field ? (field.value || 'online') : 'online';
    }

    function submitLabel() {
        if (!instant) return 'Send booking request';
        if (!payOnline || paymentChoice() === 'shop') return 'Book now';
        var total = $('rb-sum-total') ? $('rb-sum-total').textContent : '';
        return 'Continue to payment' + (total && total !== '—' ? ' · ' + total : '');
    }

    function clampInput(input) {
        var min = input.hasAttribute('data-rb-item') ? 0 : 1;
        var n = parseInt(input.value, 10);
        if (isNaN(n) || n < min) n = min;
        if (n > 50) n = 50;
        if (String(input.value) !== String(n) && document.activeElement !== input) input.value = n;
        return n;
    }

    // The chosen bikes: [{bike_type, quantity}], several types allowed.
    function items() {
        if (!itemInputs.length) {
            var field = form.elements.bike_type;
            var name = field ? String(field.value || '').trim() : '';
            return name && qty ? [{ bike_type: name, quantity: clampInput(qty) }] : [];
        }
        var list = [];
        for (var i = 0; i < itemInputs.length; i++) {
            var n = clampInput(itemInputs[i]);
            if (n > 0) list.push({ bike_type: itemInputs[i].getAttribute('data-rb-item'), quantity: n });
        }
        return list;
    }

    function itemsText(list) {
        return list.map(function (it) { return it.quantity + ' x ' + it.bike_type; }).join(', ');
    }

    function bikeInfo(name) {
        return (cfg.bikes || []).filter(function (b) { return b.name === name; })[0];
    }

    function days() {
        if (!start.value || !end.value) return 0;
        var diff = Math.round((Date.parse(end.value) - Date.parse(start.value)) / 86400000);
        return diff >= 0 ? diff + 1 : 0;
    }

    function money(amount) {
        var text = amount % 1 === 0 ? String(amount) : amount.toFixed(2);
        var cur = cfg.currency || '';
        return /^[^\w\s]+$/.test(cur) ? cur + text : text + ' ' + cur;
    }

    function update() {
        var list = items();
        var d = days();
        var total = 0;
        var priced = true;
        var count = 0;
        var box = $('rb-sum-items');
        box.textContent = '';
        list.forEach(function (it) {
            var bike = bikeInfo(it.bike_type);
            var price = bike ? parseFloat(bike.price) : NaN;
            var li = document.createElement('li');
            var label = document.createElement('span');
            var amount = document.createElement('span');
            label.textContent = it.quantity + ' × ' + it.bike_type;
            if (isNaN(price)) {
                priced = false;
            } else if (d) {
                amount.textContent = money(price * it.quantity * d);
                total += price * it.quantity * d;
            }
            li.appendChild(label);
            li.appendChild(amount);
            box.appendChild(li);
            count += it.quantity;
        });
        if (!list.length) {
            var empty = document.createElement('li');
            empty.className = 'rb-muted';
            empty.textContent = 'No bikes chosen yet';
            box.appendChild(empty);
        }
        for (var i = 0; i < itemInputs.length; i++) {
            var row = itemInputs[i].closest('.rb-bike-row');
            var n = parseInt(itemInputs[i].value, 10) || 0;
            var left = available[itemInputs[i].getAttribute('data-rb-item')];
            if (row) row.classList.toggle('is-on', n > 0);
            var plus = itemInputs[i].parentNode.querySelector('[data-rb-step="1"]');
            if (plus) plus.disabled = n >= 50 || (typeof left === 'number' && n >= left);
        }

        $('rb-sum-qty').textContent = count;
        $('rb-sum-days').textContent = d ? d + (d === 1 ? ' day' : ' days') : '—';
        $('rb-sum-total').textContent = d && list.length && priced ? money(total) : '—';
        if (!submit.disabled) submit.textContent = submitLabel();
    }

    function showAvailability() {
        var nodes = form.querySelectorAll('[data-rb-left]');
        for (var i = 0; i < nodes.length; i++) {
            var left = available[nodes[i].getAttribute('data-rb-left')];
            var known = typeof left === 'number';
            nodes[i].textContent = !known ? '' : left > 0 ? left + ' available for your dates' : 'Fully booked for your dates';
            nodes[i].classList.toggle('is-out', known && left === 0);
        }
        update();
    }

    var availabilityTimer;
    function loadAvailability() {
        clearTimeout(availabilityTimer);
        if (!days()) return;
        var requested = start.value + '|' + end.value;
        availabilityTimer = setTimeout(function () {
            fetch(cfg.api + '/availability?start_date=' + start.value + '&end_date=' + end.value)
                .then(function (r) { return r.ok ? r.json() : []; })
                .then(function (list) {
                    if (requested !== start.value + '|' + end.value) return; // dates changed meanwhile
                    available = {};
                    list.forEach(function (item) { available[item.name] = item.available; });
                    showAvailability();
                })
                .catch(function () { /* the server checks again on submit */ });
        }, 250);
    }

    function showError(message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
        errorBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }

    function validate(payload) {
        if (!payload.items.length) return itemInputs.length ? 'Please choose at least one bike: tap + next to the bike you want.' : 'Please choose a bike.';
        var count = payload.items.reduce(function (sum, it) { return sum + it.quantity; }, 0);
        if (count > 50) return 'For more than 50 bikes please message us on WhatsApp.';
        if (!payload.start_date || !payload.end_date) return 'Please choose your pick-up and return day.';
        if (payload.end_date < payload.start_date) return 'The return day cannot be before the pick-up day.';
        if (!payload.name) return 'Please add your full name.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) return 'Please add a valid email address so we can confirm your booking.';
        var phoneDigits = payload.phone.replace(/\D/g, '').replace(/^00/, '');
        if (payload.phone && (phoneDigits.length < 8 || phoneDigits.length > 15)) return 'Please check your phone number, or leave it empty.';
        var max = parseInt(cfg.shopMax, 10) || 0;
        if (max > 0 && count > max && !paysNow()) {
            return instant && payOnline
                ? 'To pay in the shop you can book up to ' + max + ' bikes. For more bikes choose "Pay now online", or message us on WhatsApp.'
                : 'Online you can book up to ' + max + ' bikes at a time. For more bikes please message us on WhatsApp.';
        }
        for (var i = 0; i < payload.items.length; i++) {
            var it = payload.items[i];
            var left = available[it.bike_type];
            if (typeof left === 'number' && it.quantity > left) {
                return left > 0
                    ? 'Only ' + left + ' × ' + it.bike_type + ' left for these dates.'
                    : it.bike_type + ' is fully booked for these dates. Try other dates or message us on WhatsApp.';
            }
        }
        return '';
    }

    function whatsappText(p, ref) {
        return [
            'Hello, I sent booking request #' + ref + ' on your website.',
            '',
            'Name: ' + p.name,
            'Bikes: ' + itemsText(p.items),
            'From: ' + p.start_date,
            'To: ' + p.end_date,
            'Notes: ' + (p.notes || '-')
        ].join('\n');
    }

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        errorBox.hidden = true;

        var payload = {
            name: form.elements.name.value.trim(),
            email: form.elements.email.value.trim(),
            phone: fullPhone(),
            items: items(),
            start_date: start.value,
            end_date: end.value,
            notes: form.elements.notes.value.trim(),
            website: form.elements.website.value,
            payment_choice: paymentChoice(),
            captcha_token: captchaToken(),
            source: 'website'
        };

        var problem = validate(payload);
        if (!problem && cfg.captcha && !payload.captcha_token) {
            problem = captchaBox && window.turnstile
                ? 'Please wait a moment for the security check above the button to finish, then try again.'
                : 'The security check could not load. Please reload the page, or message us on WhatsApp.';
        }
        if (problem) {
            showError(problem);
            return;
        }

        submit.disabled = true;
        submit.textContent = instant && payOnline && paymentChoice() !== 'shop' ? 'Opening secure payment…' : 'Sending…';

        fetch(cfg.api + '/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
            .then(function (response) {
                return response.json().catch(function () { return {}; }).then(function (body) {
                    if (!response.ok || !body.success) {
                        throw new Error(body.message || 'Something went wrong. Please try again or message us on WhatsApp.');
                    }
                    return body;
                });
            })
            .then(function (body) {
                lastPayload = payload;
                // Instant booking with payment: go to Stripe. The booking is confirmed once paid.
                if (body.checkout_url && /^https:\/\/([a-z0-9-]+\.)*stripe\.com\//i.test(body.checkout_url)) {
                    redirecting = true;
                    window.location.href = body.checkout_url;
                    return;
                }
                if (body.status === 'confirmed') {
                    var amount = parseFloat(body.total);
                    $('rb-done-eyebrow').textContent = 'Booking confirmed';
                    $('rb-done-title').textContent = 'You are booked!';
                    $('rb-done-text').textContent = 'Booking #' + body.booking_id + ' is confirmed. '
                        + (!isNaN(amount) && amount > 0 ? 'Pay ' + money(amount) + ' in the shop when you pick up the bikes. ' : '')
                        + 'A confirmation is on its way to your email.';
                } else if (body.status === 'check_email') {
                    $('rb-done-eyebrow').textContent = 'Almost done';
                    $('rb-done-title').textContent = 'Check your email';
                    $('rb-done-text').textContent = 'We sent an email to ' + payload.email + '. Tap the link in it within 30 minutes to confirm booking #'
                        + body.booking_id + '. Until then the bikes are held for you. No email? Look in your spam folder.';
                } else {
                    $('rb-done-title').textContent = 'Thank you, we got it.';
                    $('rb-done-text').textContent = 'Your booking request #' + body.booking_id + ' has been received. We will contact you shortly to confirm. A copy is on its way to your email.';
                }
                $('rb-done-wa').href = 'https://wa.me/' + cfg.whatsapp + '?text=' + encodeURIComponent(whatsappText(payload, body.booking_id));
                form.hidden = true;
                summary.hidden = true;
                done.hidden = false;
                done.focus();
                done.scrollIntoView({ block: 'center', behavior: 'smooth' });
            })
            .catch(function (error) {
                var offline = error instanceof TypeError;
                showError(offline ? 'Could not reach the server. Check your connection and try again.' : error.message);
                loadAvailability();
            })
            .then(function () {
                if (redirecting) return;
                resetCaptcha();
                submit.disabled = false;
                submit.textContent = submitLabel();
            });
    });

    $('rb-again').addEventListener('click', function () {
        $('rb-done-eyebrow').textContent = 'Request sent';
        done.hidden = true;
        form.hidden = false;
        summary.hidden = false;
        form.elements.notes.value = '';
        loadAvailability();
        form.scrollIntoView({ behavior: 'smooth' });
    });

    form.addEventListener('input', update);
    form.addEventListener('change', update);

    start.addEventListener('change', function () {
        end.min = start.value || start.min;
        if (end.value && start.value && end.value < start.value) end.value = start.value;
        update();
        loadAvailability();
    });
    end.addEventListener('change', loadAvailability);

    var steps = form.querySelectorAll('[data-rb-step]');
    for (var i = 0; i < steps.length; i++) {
        steps[i].addEventListener('click', function () {
            var input = this.parentNode.querySelector('input');
            input.value = (parseInt(input.value, 10) || 0) + parseInt(this.getAttribute('data-rb-step'), 10);
            clampInput(input);
            errorBox.hidden = true;
            update();
        });
    }
    for (var m = 0; m < itemInputs.length; m++) {
        itemInputs[m].addEventListener('blur', function () { clampInput(this); update(); });
    }

    // "Book this bike" buttons on the bike cards preselect the bike in the form.
    var picks = document.querySelectorAll('[data-rb-pick]');
    for (var j = 0; j < picks.length; j++) {
        picks[j].addEventListener('click', function () {
            var name = this.getAttribute('data-rb-pick');
            // From the prices list: also set the return day for the chosen number of days.
            var pickDays = parseInt(this.getAttribute('data-rb-pick-days'), 10);
            if (pickDays > 0 && start.value) {
                var d = new Date(start.value + 'T12:00:00');
                d.setDate(d.getDate() + pickDays - 1);
                end.value = d.toISOString().slice(0, 10);
                end.dispatchEvent(new Event('change'));
            }
            // Adds the bike (at least 1) and keeps any other bikes already chosen.
            for (var k = 0; k < itemInputs.length; k++) {
                if (itemInputs[k].getAttribute('data-rb-item') === name && !(parseInt(itemInputs[k].value, 10) > 0)) {
                    itemInputs[k].value = 1;
                }
            }
            update();
        });
    }

    update();
    loadAvailability();
})();
