// Exercise submission handlers with a fake network; no request leaves this process.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

(async () => {
    let cases = 0;
    for (const language of ['pt', 'en']) for (const file of ['index.html', 'labs.html', 'checklist-convencao.html']) {
        const html = fs.readFileSync(path.join(__dirname, '..', language === 'en' ? 'en' : '', file), 'utf8');
        const checklist = file === 'checklist-convencao.html';
        const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
            .map(match => match[1]).find(code => code.includes("addEventListener('submit'"));
        assert.ok(script, `Missing form handler in ${file}`);
        for (const outcome of ['success', 'http-error', 'offline']) {
            let handler, reset = false, calls = 0;
            const leadEvents = [];
            const alerts = [];
            const successPanel = { hidden: true };
            const errorPanel = { textContent: '', focus() {} };
            const span = { innerText: '', textContent: '', removeAttribute() {} };
            const button = { disabled: false, style: {}, querySelector: () => span };
            const form = {
                action: 'https://example.invalid/test-only',
                addEventListener: (_, callback) => { handler = callback; },
                querySelector: () => button,
                reset: () => { reset = true; }
            };
            const context = vm.createContext({
                document: { documentElement: { lang: language === 'pt' ? 'pt-BR' : 'en' }, getElementById: id => ['checklist-error','brief-status'].includes(id) ? errorPanel : id === 'checklist-success' ? successPanel : form, addEventListener() {} },
                FormData: class {},
                UnionUI: {
                    lead: id => leadEvents.push(id),
                    track: (name, fields) => leadEvents.push(name + '/' + fields.form_id + '/' + fields.language),
                    language: () => language
                },
                alert: text => alerts.push(text),
                fetch: async () => {
                    calls++;
                    if (outcome === 'offline') throw new Error('Offline');
                    return { ok: outcome === 'success' };
                }
            });
            vm.runInContext(script, context);
            if (file === 'index.html') vm.runInContext(`currentLang = '${language}'`, context);
            await handler.call(form, { currentTarget: form, preventDefault() {} });
            // The home uses a promise chain; flush it without making a network request.
            await new Promise(resolve => setImmediate(resolve));
            assert.equal(calls, 1);
            const accepted = outcome === 'success';
            assert.equal(reset, accepted && !checklist);
            if (checklist) {
                assert.equal(successPanel.hidden, !accepted);
                assert.equal(Boolean(form.hidden), accepted);
            }
            assert.equal(leadEvents.length, outcome === 'success' ? 1 : 0, 'Only accepted submissions count as leads');
            if (accepted) {
                const expected = { 'index.html': 'config-form', 'labs.html': 'labs_inquiry/labs-form/' + language,
                    'checklist-convencao.html': 'checklist_request/checklist-form/' + language };
                assert.equal(leadEvents[0], expected[file]);
            }
            assert.equal(button.disabled, outcome === 'success');
            const visibleText = span.innerText || span.textContent || button.textContent;
            assert.ok(visibleText.length > 0 && !visibleText.includes('<span'));
            if (outcome !== 'success') {
                const errorText = checklist || file === 'index.html' ? errorPanel.textContent : alerts[0];
                assert.ok(errorText.includes(language === 'en' ? 'We could not' : 'Não foi possível enviar'));
                assert.ok(!/SENDING|Enviando|Sending/.test(visibleText));
            }
            cases++;
        }
    }
    console.log(`PASS: ${cases} simulated form scenarios (PT/EN, success, HTTP failure, offline). No network requests sent.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
