// Fake DOM and data queue: validate destination, duplicate prevention and privacy.
// Does not load Google libraries or transmit events.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const code = fs.readFileSync(path.join(__dirname, '../scripts/analytics.js'), 'utf8');
for (const hostname of ['127.0.0.1', 'localhost', 'example.com', 'unionmind.solutions', 'www.unionmind.solutions']) {
    const inserted = [];
    const location = { hostname, origin: 'https://' + hostname, pathname: '/en/', search: '?email=private@example.com', hash: '#contact' };
    const window = { location };
    const document = { title: 'Union Mind', referrer: 'https://www.google.com/search?q=private@example.com', createElement: () => ({}), head: { appendChild: el => inserted.push(el) } };
    vm.runInNewContext(code, { window, location, document, URL, Date });
    window.UnionAnalytics.track('generate_lead', { form_id: 'config-form', service: 'general', language: 'en' });
    const production = hostname.endsWith('unionmind.solutions');
    assert.equal(inserted.length, production ? 1 : 0);
    if (!production) { assert.equal(window.dataLayer, undefined); continue; }
    const commands = window.dataLayer.map(v => Array.from(v));
    assert.equal(commands.filter(v => v[0] === 'event' && v[1] === 'page_view').length, 1);
    assert.equal(commands.filter(v => v[0] === 'event' && v[1] === 'generate_lead').length, 1);
    const config = commands.find(v => v[0] === 'config');
    assert.equal(config[1], 'G-WPW7PV9W54');
    assert.equal(config[2].send_page_view, false);
    assert.ok(!JSON.stringify(commands).includes('private@example.com'));
    assert.ok(!JSON.stringify(commands).includes('?email'));
}
console.log('PASS: GA4 production destination, single page view, local exclusion and query/referrer sanitization. No network requests sent.');

// Visit a service first, then submit the briefing on the home page in the same tab.
const uiCode = fs.readFileSync(path.join(__dirname, '../scripts/site-ui.js'), 'utf8');
const storage = new Map();
const events = [];
function visit(url, referrer, storageEnabled = true) {
    const location = new URL(url);
    const inputs = new Map();
    const listeners = {};
    const form = {
        querySelector() { return null; },
        appendChild(input) { inputs.set(input.name, input); },
        prepend() {}
    };
    const document = {
        referrer,
        querySelector() { return { href: location.origin + location.pathname }; },
        querySelectorAll(selector) { return selector.startsWith('form') ? [form] : []; },
        createElement() { return { setAttribute(key, value) { this[key] = value; } }; },
        addEventListener(type, handler) { listeners[type] = handler; }
    };
    const ctx = {
        location, document, URL, URLSearchParams,
        sessionStorage: storageEnabled ? storage : null,
        UnionAnalytics: { track(name, params) { events.push({ name, params }); } }
    };
    ctx.window = ctx;
    vm.runInNewContext(uiCode, ctx);
    listeners.DOMContentLoaded();
    return {
        ui: ctx.UnionUI, inputs, click(href, dataset = {}) {
            listeners.click({ target: { closest() { return { href, dataset, protocol: new URL(href).protocol, hostname: new URL(href).hostname }; } } });
        }
    };
}
storage.getItem = storage.get.bind(storage);
storage.setItem = storage.set.bind(storage);
visit('https://unionmind.solutions/servicos/convencoes-de-vendas.html?utm_source=linkedin&utm_campaign=private-name&email=a@example.org', '');
const briefing = visit('https://unionmind.solutions/en/?service=convencoes-de-vendas&stage=planning', 'https://unionmind.solutions/servicos/convencoes-de-vendas.html');
assert.equal(briefing.inputs.get('pagina_entrada').value, '/servicos/convencoes-de-vendas.html');
assert.equal(briefing.inputs.get('utm_campaign').value, 'private-name');
assert.equal(briefing.inputs.get('estagio_briefing').value, 'planning');
assert.equal(briefing.inputs.get('servico').value, 'convencoes-de-vendas');
briefing.ui.lead('config-form');
briefing.click('https://unionmind.solutions/en/?service=summits&stage=brief#configurador');
briefing.ui.lead('labs-form');
briefing.ui.lead('unknown');
briefing.click('https://www.youtube.com/watch?v=sample', { film: 'danone' });
briefing.click('https://wa.me/0000');
briefing.click('https://unionmind.solutions/assets/downloads/guide.pdf', { download: 'convention-checklist' });
briefing.click('https://unionmind.solutions/insights/');
assert.deepEqual(events.map(x => x.name), ['generate_lead', 'briefing_click', 'case_video_click', 'whatsapp_click', 'checklist_download_click']);
assert.equal(events[1].params.service, 'summits');
assert.equal(events[1].params.stage, 'brief');
assert.equal(events[0].params.lead_source, 'linkedin');
assert.ok(!/private-name|example.org|mailto:|wa\.me/.test(JSON.stringify(events)));
const noStorage = visit('https://unionmind.solutions/?stage=other', '', false);
assert.equal(noStorage.inputs.has('estagio_briefing'), false);
assert.equal(noStorage.inputs.get('origem_visita').value, 'direct_or_unknown');
console.log('PASS: landing survives navigation, valid briefing stage, distinct briefing/WhatsApp/PDF clicks, no personal or free-form campaign data in commercial GA4 events.');

for (const [name, expected] of [['perfil', 'perfil'], ['private-name', undefined]]) {
    const window = {};
    const location = new URL('https://unionmind.solutions/?utm_source=linkedin&utm_medium=social&utm_campaign=' + name + '&email=private@example.org');
    const document = {title:'Union',referrer:'',createElement:()=>({}),head:{appendChild(){}}};
    vm.runInNewContext(code, {window, location, document, URL, Date});
    const settings = window.dataLayer.find(entry => entry[0] === 'config')[2];
    assert.equal(settings.campaign_name, expected);
    assert.equal(settings.campaign_source, expected && 'linkedin');
    assert.ok(!JSON.stringify(window.dataLayer).includes('private'));
}
console.log('PASS: approved attribution and rejection of unknown campaigns');
