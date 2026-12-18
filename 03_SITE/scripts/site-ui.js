/* Shared language, lead context and accessible controls for PT/EN pages. */
window.UnionUI = {
    track(event, parameters) {
        try {
            if (window.UnionAnalytics) window.UnionAnalytics.track(event, parameters);
            else { window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event, ...parameters }); }
        } catch (_) { /* An unavailable tracker must not turn an accepted submission into a retry. */ }
    },
    services: ['eventos-corporativos', 'convencoes-de-vendas', 'ativacoes-de-marca', 'estandes-e-cenografia', 'encontros-de-lideranca', 'summits'],
    serviceNames: {
        pt: ['eventos corporativos', 'convenções de vendas', 'ativações de marca', 'estandes e cenografia', 'encontros de liderança', 'summits'],
        en: ['corporate events', 'sales conventions', 'brand activations', 'exhibition booths and scenography', 'leadership meetings', 'summits']
    },
    service() {
        const value = new URLSearchParams(window.location.search).get('service');
        return this.services.includes(value) ? value : '';
    },
    campaign() {
        // Keep attribution useful without ever storing a full query string or free-form values.
        const params = new URLSearchParams(window.location.search);
        const context = {};
        for (const name of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
            const value = params.get(name);
            if (value && /^[a-z0-9_-]{1,80}$/i.test(value)) context[name] = value;
        }
        return context;
    },
    stage() {
        const value = new URLSearchParams(window.location.search).get('stage');
        return ['brief', 'planning'].includes(value) ? value : '';
    },
    entry() {
        // First observed landing in this tab. Only the private inbox receives campaign tags.
        const key = 'union-entry-v1';
        const knownSources = ['linkedin', 'google', 'bing', 'newsletter'];
        const channels = [...knownSources, 'direct_or_unknown', 'tagged_campaign', 'referral'];
        try {
            const stored = JSON.parse(sessionStorage.getItem(key));
            if (stored && typeof stored.page === 'string' && channels.includes(stored.channel)) return stored;
        } catch (_) { /* Storage can be disabled. */ }
        const campaign = this.campaign();
        let referrer;
        try { referrer = new URL(document.referrer); } catch (_) { /* No referrer. */ }
        const source = (campaign.utm_source || '').toLowerCase();
        let channel = 'direct_or_unknown';
        if (Object.keys(campaign).length) channel = knownSources.includes(source) ? source : 'tagged_campaign';
        else if (referrer && referrer.origin !== location.origin) {
            const hostname = referrer.hostname;
            if (/(^|\.)linkedin\.com$/.test(hostname)) channel = 'linkedin';
            else if (/(^|\.)google\.(com|com\.br)$/.test(hostname)) channel = 'google';
            else if (/(^|\.)bing\.com$/.test(hostname)) channel = 'bing';
            else channel = 'referral';
        }
        const canonical = document.querySelector('link[rel="canonical"]');
        const page = canonical ? new URL(canonical.href).pathname : location.pathname;
        const entry = { page, channel, campaign };
        try { sessionStorage.setItem(key, JSON.stringify(entry)); } catch (_) { /* Optional attribution. */ }
        return entry;
    },
    lead(formId) {
        // Only an accepted event briefing uses the GA4 primary conversion.
        if (formId !== 'config-form') return;
        this.track('generate_lead', { form_id: formId, lead_source: this.entry().channel,
            stage: this.stage() || 'unspecified', service: this.service() || 'general', language: this.language() });
    },
    apply(lang, translations, metadata) {
        if (!translations[lang]) return;
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const text = translations[lang][el.getAttribute('data-i18n')];
            if (text) el.innerHTML = text;
        });
        document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
        if (metadata?.[lang]) {
            document.title = metadata[lang].title;
            document.querySelector('meta[name="description"]').content = metadata[lang].description;
        }
        this.sync(lang);
    },
    language() {
        return window.location.pathname.startsWith('/en/') ? 'en' : 'pt';
    },
    sync(lang) {
        try { sessionStorage.setItem('union-language', lang); } catch (_) { /* Storage can be disabled. */ }
        document.querySelectorAll('[data-placeholder-pt]').forEach(el => {
            el.placeholder = el.getAttribute('data-placeholder-' + lang);
        });
        document.querySelectorAll('[data-alt-pt]').forEach(el => {
            el.alt = el.getAttribute('data-alt-' + lang);
        });
        document.querySelectorAll('.lang-switcher button, .lang-switcher a').forEach(el => {
            el.classList.toggle('active', el.id === 'btn-' + lang);
            if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(el.id === 'btn-' + lang));
            else {
                if (el.id === 'btn-' + lang) el.setAttribute('aria-current', 'page');
                else el.removeAttribute('aria-current');
                const url = new URL(el.href);
                if (this.service()) url.searchParams.set('service', this.service());
                if (this.stage()) url.searchParams.set('stage', this.stage());
                // Public venue context survives a language change on the contact page.
                const venue = new URLSearchParams(window.location.search).get('venue');
                if (venue && venue.length < 150) url.searchParams.set('venue', venue);
                for (const [name, value] of Object.entries(this.campaign())) url.searchParams.set(name, value);
                if (location.hash && document.getElementById(location.hash.slice(1))) url.hash = location.hash;
                el.href = url.href;
            }
        });
        document.querySelectorAll('.mobile-menu-btn').forEach(el => {
            el.setAttribute('aria-label', lang === 'en' ? 'Toggle menu' : 'Abrir ou fechar menu');
        });
        document.querySelectorAll('a[href*="wa.me/"]').forEach(el => {
            if (!el.dataset.hrefPt) el.dataset.hrefPt = el.href;
            const url = new URL(el.dataset.hrefPt);
            const venue = new URLSearchParams(window.location.search).get('venue');
            if (this.service()) {
                const name = this.serviceNames[lang][this.services.indexOf(this.service())];
                url.searchParams.set('text', lang === 'en' ? 'Hello, I would like to discuss ' + name + ' with Union.' : 'Olá, quero conversar sobre ' + name + ' com a Union.');
            }
            if (venue && venue.length < 150 && document.getElementById('event_name')) {
                const place = document.getElementById('event_name').value;
                if (!place || place === venue) url.searchParams.set('text', url.searchParams.get('text') + (lang === 'en' ? ' Location: ' : ' Local: ') + venue);
            }
            el.href = url.href;
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    // Context is sent to the lead inbox; it does not change required form fields.
    const entry = UnionUI.entry();
    document.querySelectorAll('form[action*="formspree.io"]').forEach(form => {
        const context = {
            servico: UnionUI.service() || 'geral',
            idioma: UnionUI.language(),
            pagina_entrada: entry.page,
            pagina_formulario: location.pathname,
            origem_visita: entry.channel,
            ...entry.campaign
        };
        if (form.id === 'config-form') context.tipo_solicitacao = 'briefing_para_avaliar';
        if (UnionUI.stage()) context.estagio_briefing = UnionUI.stage();
        for (const [name, value] of Object.entries(context)) {
            let input = form.querySelector('input[name="' + name + '"]');
            if (!input) { input = document.createElement('input'); input.type = 'hidden'; input.name = name; form.appendChild(input); }
            input.setAttribute('value', value);
        }
        if (UnionUI.service()) {
            const context = document.createElement('p');
            context.className = 'form-service-context';
            const language = UnionUI.language();
            const name = UnionUI.serviceNames[language][UnionUI.services.indexOf(UnionUI.service())];
            context.textContent = (language === 'en' ? 'Your project: ' : 'Seu projeto: ') + name + '.';
            form.prepend(context);
        }
    });
    document.addEventListener('click', event => {
        const link = event.target.closest?.('a[href]');
        if (!link) return;
        const parameters = { language: UnionUI.language() };
        if (link.href.includes('#configurador')) {
            const p = new URL(link.href, location.href).searchParams;
            UnionUI.track('briefing_click', { ...parameters, service: UnionUI.services.includes(p.get('service')) ? p.get('service') : 'general', stage: ['brief','planning'].includes(p.get('stage')) ? p.get('stage') : 'unspecified' });
        }
        else if (link.dataset.film) UnionUI.track('case_video_click', { ...parameters, project: link.dataset.film });
        else if (link.dataset.download === 'convention-checklist') UnionUI.track('checklist_download_click', parameters);
        else if (link.hostname === 'wa.me') {
            parameters.service = UnionUI.service() || UnionUI.services.find(slug => location.pathname.endsWith('/' + slug + '.html')) || 'general';
            UnionUI.track('whatsapp_click', parameters);
        }
    });
    document.querySelectorAll('.mobile-menu-btn').forEach(button => {
        const nav = document.querySelector('header nav');
        if (!nav) return;
        nav.id = nav.id || 'main-navigation';
        button.setAttribute('aria-controls', nav.id);
        const sync = () => button.setAttribute('aria-expanded', String(nav.classList.contains('active')));
        sync();
        new MutationObserver(sync).observe(nav, { attributes: true, attributeFilter: ['class'] });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && nav.classList.contains('active')) {
                nav.classList.remove('active');
                button.focus();
            }
        });
    });
});
