window.startDraftProbe = async () => {
	const { Modal, Platform } = probeApi;
	const controllers = () => [
		...new Set(
			app.vault._['config-changed'].map((l) => l.ctx).filter((c) => c?.filterMenu?.filterEditor && c.query),
		),
	];
	const live = controllers(),
		c = live.find((v) => v.viewContainerEl.isShown());
	if (!c?.view.data.data.length || !c.viewContainerEl.innerText.includes('Alpha'))
		throw new Error('No visible test view');
	const prior = window.run;
	if (prior) prior.stop();
	const events = [],
		writes = [],
		errors = [],
		undo = [],
		calls = {},
		results = [];
	const state = () =>
		JSON.stringify(
			controllers().map((k) => [
				k.viewName,
				k.query.toString(),
				k.filterMenu.viewSection.root?.serialize(),
				k.filterMenu.baseSection.root?.serialize(),
				k.view?.data?.data?.map((x) => x.file.path),
				k.viewContainerEl.isShown() ? k.viewContainerEl.innerText : '',
				k.viewContainerEl.isShown()
					? Array.from(document.querySelectorAll('.quick-filters-toggle'))
							.find((x) => x.isShown())
							?.getAttribute('aria-pressed')
					: null,
			]),
		);
	const start = state();
	let samples = 0;
	function sample() {
		samples++;
		const now = state();
		if (now !== start && !events.length) events.push(now);
	}
	const timer = setInterval(sample, 15);
	const observer = new MutationObserver(sample);
	observer.observe(c.viewContainerEl, { childList: true, characterData: true, subtree: true });
	function watch(obj, k, fn) {
		if (!obj || typeof obj[k] !== 'function') return;
		const orig = obj[k],
			own = Object.hasOwn(obj, k);
		obj[k] = function (...args) {
			fn(args);
			return orig.apply(this, args);
		};
		undo.push(() => {
			if (own) obj[k] = orig;
			else delete obj[k];
		});
	}
	for (const ctrl of live) {
		for (const k of ['setFilters', 'save']) watch(ctrl.query, k, () => writes.push(k));
		watch(ctrl, 'setQuery', () => writes.push('setQuery'));
		watch(ctrl.view, 'onDataUpdated', () => {
			sample();
			results.push(ctrl.view.data.data.map((x) => x.file.path));
		});
	}
	for (const k of [
		'write',
		'writeBinary',
		'append',
		'process',
		'remove',
		'rename',
		'trashLocal',
		'trashSystem',
		'copy',
		'mkdir',
	])
		watch(app.vault.adapter, k, ([path]) => {
			if (!String(path).startsWith('.obsidian/')) writes.push(k + ' ' + path);
		});
	for (const k of ['modify', 'create', 'delete', 'rename']) {
		const ref = app.vault.on(k, (f) => writes.push(k + ' ' + f.path));
		undo.push(() => app.vault.offref(ref));
	}
	const onerror = (e) => errors.push(String(e.error || e.reason));
	for (const k of ['error', 'unhandledrejection']) {
		window.addEventListener(k, onerror);
		undo.push(() => window.removeEventListener(k, onerror));
	}
	const ctx = { app: c.app };
	for (const k of [
		'getViewConfig',
		'getProperties',
		'evaluateProperty',
		'getWidgetForProperty',
		'getEditorLanguageSupport',
	]) {
		ctx[k] = (...args) => {
			calls[k] = (calls[k] || 0) + 1;
			return c[k](...args);
		};
	}
	const { filterEditor, viewSection } = c.filterMenu;
	let active = null;
	const opened = [];
	const open = (criteria) => {
		if (active) throw new Error('Already open');
		const modal = new Modal(app);
		modal.setTitle('Quick filter draft');
		modal.modalEl.id = 'draft-probe';
		modal.modalEl.style.width = 'min(740px,96vw)';
		const wrapper = modal.contentEl.createDiv({ cls: Platform.isMobile ? 'menu mod-sheet' : 'menu' });
		wrapper.style.cssText =
			'position:relative;inset:auto;width:100%;max-width:none;height:auto;max-height:none;box-shadow:none;border:none;background:transparent;transform:none;overflow:visible;opacity:1;padding:0;margin-bottom:14px;';
		const container = wrapper.createDiv({ cls: 'bases-filter-page' });
		const section = new viewSection.constructor('Conditions', '', false);
		const host = { isSheet: Platform.isMobile, scrollEl: modal.contentEl };
		const editor = new filterEditor.constructor(ctx, () => host, [section]);
		container.append(section.sectionEl);
		const parsed = criteria ? c.query.constructor.parse({ filters: structuredClone(criteria) }).filters : null;
		const rec = { changes: [], afterClose: 0 };
		opened.push(rec);
		active = { modal, section, editor, rec };
		editor.updateQuery(
			([value]) => {
				if (active?.rec !== rec) {
					rec.afterClose++;
					return;
				}
				rec.changes.push(structuredClone(value));
			},
			[parsed],
		);
		editor.display();
		rec.initial = section.root.serialize();
		function read() {
			const value = section.root.serialize();
			if (!value) return { value: null };
			const parsed = c.query.constructor.parse({ filters: value }).filters;
			return {
				value,
				invalid: parsed.hasError(),
				matches: Array.from(Map.prototype.values.call(c.results))
					.filter((e) => parsed.test(e))
					.map((e) => e.file.basename)
					.sort((a, b) => a.localeCompare(b)),
			};
		}
		active.read = read;
		modal.contentEl.createEl('button', { text: 'Capture draft', cls: 'mod-cta' }).onclick = () => {
			rec.captured = read();
			modal.close();
		};
		modal.contentEl.createEl('button', { text: 'Cancel' }).onclick = () => modal.close();
		modal.onClose = () => {
			active = null;
			editor.clearSpringLoad();
			editor.saveFn = null;
			modal.contentEl.empty();
			sample();
		};
		modal.open();
		return rec.initial;
	};
	window.run = {
		c,
		open,
		stop() {
			active?.modal.close();
			observer.disconnect();
			clearInterval(timer);
			undo.toReversed().forEach((f) => f());
			window.run = null;
		},
		get active() {
			return active;
		},
		report() {
			sample();
			return {
				samples,
				controllers: live.length,
				initial: JSON.parse(start).map((k) => [k[0], k[4], k[6]]),
				same: state() === start,
				transient: events.length,
				writes,
				errors,
				redraws: results.length,
				calls,
				opened,
				closed: !active,
			};
		},
	};
	return start;
};
