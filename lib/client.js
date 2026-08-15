window.__ModuleLoader__.load({
	id: "dsh-clock",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_dom_client = require("react-dom/client");

		// ================= 常量 =================
		/** Settings namespace (must match the host half in lib/index.js). */
		const NS = "dsh-clock";
		/** localStorage key holding the dragged/scaled layout. */
		const STORAGE_KEY = "dsh.clock.v1";
		/** Peak hours in BEIJING time (UTC+8), half-open [start, end). */
		const PEAK_RANGES = [[9, 12], [14, 18]];
		/** Default clock text color. */
		const DEFAULT_COLOR = "#9aa0a6";
		/** Blink keyframes injected once into <head>. */
		const BLINK_CSS = "@keyframes dsh-clock-blink{0%,100%{opacity:1}50%{opacity:.12}}";

		// ================= 北京时间工具 =================
		/** Shift a Date into the UTC+8 (Beijing) wall-clock frame. */
		function beijing(date) {
			return new Date(date.getTime() + 8 * 3600 * 1000);
		}
		/** Whether the instant falls inside a Beijing peak range. */
		function isPeakHour(date) {
			const h = beijing(date).getUTCHours();
			return PEAK_RANGES.some(([s, e]) => h >= s && h < e);
		}
		const pad = (n) => String(n).padStart(2, "0");

		// ================= 布局持久化 =================
		function defaultLayout() {
			const w = typeof window !== "undefined" ? window.innerWidth : 1280;
			const h = typeof window !== "undefined" ? window.innerHeight : 800;
			return { x: Math.max(12, w - 250), y: Math.max(12, h - 96), scale: 1 };
		}
		function loadLayout() {
			try {
				const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
				if (raw && typeof raw.x === "number" && typeof raw.y === "number" && typeof raw.scale === "number") {
					return { x: raw.x, y: raw.y, scale: raw.scale };
				}
			} catch (e) { /* corrupt -> defaults */ }
			return defaultLayout();
		}
		function saveLayout(layout) {
			try { localStorage.setItem(STORAGE_KEY, JSON.stringify(layout)); } catch (e) { /* quota / privacy */ }
		}

		// ================= 设置订阅 =================
		/** React hook: live settings-scope snapshot. */
		function useScope(scope) {
			const [snap, setSnap] = react.useState(() => scope.getSnapshot());
			react.useEffect(() => scope.subscribe(() => setSnap(scope.getSnapshot())), [scope]);
			return snap;
		}
		/** Read one field from a snapshot, falling back when not ready / absent. */
		function settingOf(snap, key, fallback) {
			return snap.status === "ready" && snap.value && snap.value[key] !== undefined
				? snap.value[key]
				: fallback;
		}

		// ================= 浮动时钟组件 =================
		/**
		 * Fixed-position clock: drag on the body to move, drag the bottom-right
		 * corner handle to scale. Layout persists to localStorage.
		 */
		function ClockRoot({ scope }) {
			const snap = useScope(scope);
			const enabled = settingOf(snap, "enabled", true);
			const color = settingOf(snap, "color", DEFAULT_COLOR);
			const blinkPeak = settingOf(snap, "blinkPeak", true);

			const [layout, setLayout] = react.useState(() => loadLayout());
			const [now, setNow] = react.useState(() => new Date());

			// 每秒刷新
			react.useEffect(() => {
				const t = setInterval(() => setNow(new Date()), 1000);
				return () => clearInterval(t);
			}, []);

			// 布局变化时持久化
			react.useEffect(() => { saveLayout(layout); }, [layout]);

			// 注入闪烁 keyframes（只注入一次）
			react.useEffect(() => {
				let styleEl = document.getElementById("dsh-clock-style");
				if (!styleEl) {
					styleEl = document.createElement("style");
					styleEl.id = "dsh-clock-style";
					document.head.appendChild(styleEl);
				}
				styleEl.textContent = BLINK_CSS;
				return () => { styleEl.remove(); };
			}, []);

			// ---- 拖拽 ----
			const dragRef = react.useRef(null);
			const onBodyPointerDown = (e) => {
				if (e.button !== 0) return;
				e.preventDefault();
				dragRef.current = {
					startX: e.clientX, startY: e.clientY,
					origX: layout.x, origY: layout.y, moved: false,
				};
				const onMove = (ev) => {
					const d = dragRef.current;
					if (!d) return;
					const dx = ev.clientX - d.startX, dy = ev.clientY - d.startY;
					if (!d.moved && Math.hypot(dx, dy) > 3) d.moved = true;
					if (d.moved) setLayout((prev) => ({ ...prev, x: d.origX + dx, y: d.origY + dy }));
				};
				const onUp = () => {
					dragRef.current = null;
					window.removeEventListener("pointermove", onMove);
					window.removeEventListener("pointerup", onUp);
				};
				window.addEventListener("pointermove", onMove);
				window.addEventListener("pointerup", onUp);
			};

			// ---- 缩放（右下角手柄）----
			const scaleRef = react.useRef(null);
			const onHandlePointerDown = (e) => {
				if (e.button !== 0) return;
				e.preventDefault();
				e.stopPropagation();
				scaleRef.current = {
					startX: e.clientX, startY: e.clientY, origScale: layout.scale,
				};
				const onMove = (ev) => {
					const d = scaleRef.current;
					if (!d) return;
					const dist = Math.max(ev.clientX - d.startX, ev.clientY - d.startY);
					const s = Math.min(3, Math.max(0.5, d.origScale + dist / 180));
					setLayout((prev) => ({ ...prev, scale: Math.round(s * 100) / 100 }));
				};
				const onUp = () => {
					scaleRef.current = null;
					window.removeEventListener("pointermove", onMove);
					window.removeEventListener("pointerup", onUp);
				};
				window.addEventListener("pointermove", onMove);
				window.addEventListener("pointerup", onUp);
			};

			if (!enabled) return null;

			const peak = isPeakHour(now);
			const b = beijing(now);
			const hms = pad(b.getUTCHours()) + ":" + pad(b.getUTCMinutes()) + ":" + pad(b.getUTCSeconds());
			const ymd = b.getUTCFullYear() + "-" + pad(b.getUTCMonth() + 1) + "-" + pad(b.getUTCDate());
			const week = "周" + "日一二三四五六"[b.getUTCDay()];

			// 红点：高峰时出现；blinkPeak 控制是否闪烁
			const lamp = peak ? react.createElement("span", {
				key: "lamp",
				style: {
					width: "10px", height: "10px", borderRadius: "50%", flex: "none",
					background: "#ff3b30",
					boxShadow: "0 0 8px rgba(255,59,48,.9)",
					animation: blinkPeak ? "dsh-clock-blink 1s ease-in-out infinite" : "none",
				},
			}) : null;

			return react.createElement("div", {
				style: {
					position: "fixed", left: layout.x, top: layout.y,
					zIndex: 2147483000,
					transform: "scale(" + layout.scale + ")",
					transformOrigin: "top left",
					cursor: "grab",
					userSelect: "none", touchAction: "none",
					fontFamily: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
					background: "rgba(12,14,20,.62)",
					border: "1px solid rgba(255,255,255,.16)",
					borderRadius: "10px",
					padding: "8px 14px",
					color,
					boxShadow: "0 4px 18px rgba(0,0,0,.35)",
					backdropFilter: "blur(6px)",
					pointerEvents: "auto",
				},
				onPointerDown: onBodyPointerDown,
				title: "拖拽移动 · 右下角手柄缩放",
			},
				react.createElement("div", {
					style: { display: "flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap" },
				},
					react.createElement("span", {
						style: {
							fontSize: "22px", lineHeight: 1, fontWeight: 600,
							letterSpacing: "1px", fontVariantNumeric: "tabular-nums",
						},
					}, hms),
					lamp,
				),
				react.createElement("div", {
					style: {
						fontSize: "11px", opacity: .85, marginTop: "3px",
						whiteSpace: "nowrap", letterSpacing: ".4px",
					},
				}, ymd + " " + week),
				// 右下角缩放手柄（CSS 三角）
				react.createElement("div", {
					onPointerDown: onHandlePointerDown,
					style: {
						position: "absolute", right: "-2px", bottom: "-2px",
						width: "0", height: "0", cursor: "nwse-resize",
						borderLeft: "9px solid transparent",
						borderBottom: "9px solid rgba(255,255,255,.65)",
						borderBottomLeftRadius: "2px",
					},
					title: "拖拽缩放",
				}),
			);
		}

		// ================= 设置卡组件 =================
		/** Minimal plugin settings card bound to the dsh-clock namespace. */
		function ClockSettingsCard({ scope }) {
			const snap = useScope(scope);
			const value = snap.status === "ready" ? (snap.value || {}) : {};
			const [enabled, setEnabled] = react.useState(value.enabled !== false);
			const [blink, setBlink] = react.useState(value.blinkPeak !== false);
			const [colorText, setColorText] = react.useState(value.color || DEFAULT_COLOR);
			const [busy, setBusy] = react.useState(false);
			const [msg, setMsg] = react.useState("");

			// Host 值变化（保存后 / 其他标签页）时重新同步草稿
			react.useEffect(() => {
				if (snap.status !== "ready") return;
				setEnabled(value.enabled !== false);
				setBlink(value.blinkPeak !== false);
				setColorText(value.color || DEFAULT_COLOR);
				setMsg("");
			}, [snap.revision]);

			const save = async () => {
				if (snap.status !== "ready" || !snap.writable) return;
				setBusy(true);
				setMsg("");
				try {
					await scope.set("enabled", enabled);
					await scope.set("blinkPeak", blink);
					await scope.set("color", colorText.trim() || DEFAULT_COLOR);
					setMsg("已保存");
				} catch (e) {
					setMsg("保存失败: " + (e && e.message ? e.message : String(e)));
				} finally {
					setBusy(false);
				}
			};

			const row = { display: "flex", alignItems: "center", gap: "8px", margin: "6px 0" };
			const label = { fontSize: "13px", color: "var(--dsw-alias-label-primary, #e8e8e8)", flex: 1, minWidth: 0 };

			const colorValid = /^#[0-9a-fA-F]{3,8}$/.test(colorText.trim()) || /^[a-zA-Z]+$/.test(colorText.trim()) || colorText.trim().startsWith('rgb(') || colorText.trim().startsWith('hsl(') || colorText.trim().startsWith('var(');

			return react.createElement("div", { style: { padding: "2px 0" } },
				react.createElement("div", { style: row },
					react.createElement("span", { style: label }, "显示时钟"),
					react.createElement("input", {
						type: "checkbox", checked: enabled,
						onChange: (e) => setEnabled(e.target.checked),
					}),
				),
				react.createElement("div", { style: row },
					react.createElement("span", { style: label }, "时间颜色（CSS 颜色代号）"),
					react.createElement("input", {
						type: "text",
						value: colorText,
						placeholder: "#9aa0a6",
						onChange: (e) => setColorText(e.target.value),
						style: {
							width: "130px", padding: "4px 8px", borderRadius: "6px",
							border: "1px solid var(--dsw-alias-border-l2, #444)",
							background: "var(--dsw-alias-bg-layer-2, #1e1e24)",
							color: "inherit", fontSize: "13px",
						},
					}),
					react.createElement("span", {
						style: {
							width: "18px", height: "18px", borderRadius: "4px", flex: "none",
							border: "1px solid rgba(255,255,255,.25)",
							background: colorValid ? colorText.trim() : "transparent",
						},
					}),
				),
				react.createElement("div", { style: row },
					react.createElement("span", { style: label }, "高峰时段闪烁红灯（北京 9:00-12:00 / 14:00-18:00）"),
					react.createElement("input", {
						type: "checkbox", checked: blink,
						onChange: (e) => setBlink(e.target.checked),
					}),
				),
				react.createElement("div", { style: { display: "flex", alignItems: "center", gap: "10px", marginTop: "8px" } },
					react.createElement("button", {
						onClick: save,
						disabled: busy || snap.status !== "ready" || !snap.writable,
						style: {
							padding: "5px 16px", borderRadius: "6px", cursor: "pointer",
							border: "1px solid var(--dsw-alias-button-info-fill, #3b82f6)",
							background: "var(--dsw-alias-button-info-fill, #3b82f6)",
							color: "var(--dsw-alias-label-primary-foreground, #fff)",
							fontSize: "13px",
						},
					}, busy ? "保存中…" : "保存"),
					react.createElement("span", { style: { fontSize: "12px", color: "var(--dsw-alias-label-tertiary, #999)" } },
						msg || (snap.writable ? "" : "当前连接不可写（memory 模式）")),
				),
			);
		}

		// ================= 插件入口 =================
		/** Required services: slots (settings card), connection + settingsScope (preferences). */
		const inject = ["slots", "connection", "settingsScope"];

		/**
		 * Mount the floating clock on document.body and register the settings card.
		 * @param ctx - client root context.
		 */
		function apply(ctx) {
			const scope = ctx.settingsScope.bind({ namespace: NS });

			ctx.effect(() => {
				const host = document.createElement("div");
				host.id = "dsh-clock-root";
				document.body.appendChild(host);
				const root = react_dom_client.createRoot(host);
				root.render(react.createElement(ClockRoot, { scope }));
				return () => {
					root.unmount();
					host.remove();
				};
			}, "dsh-clock: mount floating clock");

			ctx.slots.inject("settings.plugin.item", () => ctx.slots.register({
				name: "settings.plugin.item",
				id: "dsh-clock",
				order: 500,
				inject: () => ({}),
			}, function ClockCard(props) {
				return react.createElement(ClockSettingsCard, { scope });
			}));
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
