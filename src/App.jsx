  import React, { useEffect, useMemo, useRef, useState } from "react";
  import {
    AnimatePresence,
    motion,
    useMotionTemplate,
    useMotionValue,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform
  } from "framer-motion";

  const FRAME_COUNT = 118;
  const READY_COUNT = 9;
  const EASE = 0.12;
  const pad = (n) => String(n).padStart(3, "0");
  const FIRST_BATCH = 36; // frames needed before the hero shows
  const FRAME_FOLDER = "/frames-web";
  const frameUrl = (index) => `/frames-d/frame-${pad(index)}.webp`; // gallery, cards, cart
  const seqUrl = (index, mobile) => `${mobile ? "/frames-m" : "/frames-d"}/frame-${pad(index)}.webp`;
  const CART_KEY = "clothland-demo-cart";
  const PRICE = 129;
  const EMPTY_CART = { lines: [], subtotal: 0, itemCount: 0 };

  // Hero framing knobs
  const MOBILE_ZOOM = 0.52; // lower = bigger jacket on phones
  const FEATHER_X = 0.06; // soft fade on the frame's left/right edges
  const FEATHER_Y = 0.06; // soft fade on the frame's top/bottom edges

  const mockVariants = [
    ["Cognac", "S", true], ["Cognac", "M", true], ["Cognac", "L", false], ["Cognac", "XL", true],
    ["Black", "S", true], ["Black", "M", true], ["Black", "L", true], ["Black", "XL", false],
    ["Taupe", "S", false], ["Taupe", "M", true], ["Taupe", "L", true], ["Taupe", "XL", true]
  ].map(([color, size, available]) => ({ id: `${color}-${size}`, color, size, available, price: PRICE }));

  /* ---------- Scroll-linked text beat ---------- */
  function Beat({ progress, range, mode = "mid", side = "l", lite, reduced, children }) {
    const flat = reduced;
    const flatFx = reduced || lite;
    const pick = (mid, first, last) => (mode === "first" ? first : mode === "last" ? last : mid);
    const opacity = useTransform(progress, range, pick([0, 1, 1, 0], [1, 1, 1, 0], [0, 1, 1, 1]));
    const y = useTransform(progress, range, flat ? [0, 0, 0, 0] : pick([36, 0, 0, -36], [0, 0, 0, -36], [36, 0, 0, 0]));
    const rotateX = useTransform(progress, range, flatFx ? [0, 0, 0, 0] : pick([8, 0, 0, -8], [0, 0, 0, -8], [8, 0, 0, 0]));
    const blur = useTransform(progress, range, flatFx ? [0, 0, 0, 0] : pick([8, 0, 0, 8], [0, 0, 0, 8], [8, 0, 0, 0]));
    const filter = useMotionTemplate`blur(${blur}px)`;
    const pointerEvents = useTransform(opacity, (v) => (v > 0.6 ? "auto" : "none"));
    return (
      <div className={`beat beat--${side}`}>
        <motion.div className="beat-inner" style={{ opacity, y, rotateX, filter, pointerEvents, transformPerspective: 900 }}>
          {children}
        </motion.div>
      </div>
    );
  }

  /* ---------- Hero: pinned canvas + frame sequence ---------- */
  const buildOrder = (n) => {
    const seen = new Set(), order = [];
    const add = (i) => { if (i >= 1 && i <= n && !seen.has(i)) { seen.add(i); order.push(i); } };
    add(1); add(n);
    for (const step of [16, 8, 4, 2, 1]) for (let i = 1; i <= n; i += step) add(i);
    return order;
  };

  const loadBitmap = async (url) => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const blob = await res.blob();
      if ("createImageBitmap" in window) return await createImageBitmap(blob);
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = URL.createObjectURL(blob);
      });
    } catch { return null; }
  };

  function HeroSequence() {
    const storyRef = useRef(null);
    const canvasRef = useRef(null);
    const reduced = useReducedMotion();
    const [loaded, setLoaded] = useState(0);
    const [ready, setReady] = useState(false);
    const lite = useMemo(
      () => typeof window !== "undefined" && window.matchMedia("(pointer:coarse)").matches,
      []
    );
    const { scrollYProgress } = useScroll({ target: storyRef, offset: ["start start", "end end"] });
    const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 32, mass: 0.35, restDelta: 0.0002 });

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d", { alpha: false });
      ctx.imageSmoothingQuality = "high";
      const N = FRAME_COUNT;
      const mobileSet = window.innerWidth < 768;
      const bitmaps = new Array(N + 1).fill(null);
      const state = { current: 0, target: 0 };
      let width = 0, height = 0, raf = 0, last = 0, lastKey = "", layout = null;
      let cancelled = false, count = 0, isReady = false;

      state.target = reduced ? 0 : scrollYProgress.get() * (N - 1);
      state.current = state.target;

      const nearest = (i0) => {
        for (let d = 0; d < N; d++) {
          const a = i0 - d, b = i0 + d;
          if (a >= 0 && bitmaps[a + 1]) return a;
          if (b < N && bitmaps[b + 1]) return b;
        }
        return -1;
      };

      const computeLayout = (img) => {
        const nw = img.width, nh = img.height;
        const mobile = width < 768;
        const top = mobile ? 64 : 76;
        const bottom = mobile ? height * 0.64 : height - 20;
        const areaH = Math.max(bottom - top, 120);
        const scale = mobile
          ? Math.min(width / (nw * MOBILE_ZOOM), (areaH * 1.08) / nh)
          : Math.min(width / nw, areaH / nh);
        const w = nw * scale, h = nh * scale;
        const x = (width - w) / 2, y = top + (areaH - h) / 2;
        const fx = w * FEATHER_X, fy = h * FEATHER_Y;
        const grad = (x0, y0, x1, y1) => {
          const g = ctx.createLinearGradient(x0, y0, x1, y1);
          g.addColorStop(0, "rgba(5,5,5,1)");
          g.addColorStop(1, "rgba(5,5,5,0)");
          return g;
        };
        return {
          x, y, w, h,
          edges: [
            [grad(0, y, 0, y + fy), x - 2, y - 2, w + 4, fy + 2],
            [grad(0, y + h, 0, y + h - fy), x - 2, y + h - fy, w + 4, fy + 2],
            [grad(x, 0, x + fx, 0), x - 2, y - 2, fx + 2, h + 4],
            [grad(x + w, 0, x + w - fx, 0), x + w - fx, y - 2, fx + 2, h + 4]
          ]
        };
      };

      const draw = () => {
        if (!width || !height) return;
        const pos = state.current;
        const base = Math.floor(pos);
        const a = nearest(base);
        if (a < 0) return;
        let b = -1, t = 0;
        if (a === base && base < N - 1 && bitmaps[base + 2]) {
          t = pos - base;
          if (t >= 0.03) b = base + 1;
        }
        const key = `${a}|${b}|${Math.round(t * 40)}|${width}|${height}`;
        if (key === lastKey) return;
        lastKey = key;

        const img = bitmaps[a + 1];
        if (!layout) layout = computeLayout(img);
        const { x, y, w, h, edges } = layout;
        ctx.fillStyle = "#050505";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, x, y, w, h);
        if (b >= 0) {
          ctx.globalAlpha = t;
          ctx.drawImage(bitmaps[b + 1], x, y, w, h);
          ctx.globalAlpha = 1;
        }
        for (const [g, rx, ry, rw, rh] of edges) { ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh); }
      };

      const tick = (now) => {
        raf = 0;
        const dt = Math.min((now - (last || now)) / 1000, 0.05);
        last = now;
        const diff = state.target - state.current;
        if (Math.abs(diff) < 0.003) state.current = state.target;
        else state.current += diff * (1 - Math.pow(1 - EASE, dt * 60));
        draw();
        if (state.current !== state.target) raf = requestAnimationFrame(tick);
        else last = 0;
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        width = w; height = h;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        layout = null; lastKey = "";
        draw(); // redraw right away so resizing never leaves a blank canvas
      };

      // Priority loading with a small pool
      const order = buildOrder(N);
      let cursor = 0;
      const worker = async () => {
        while (!cancelled && cursor < order.length) {
          const i = order[cursor++];
          const bmp = await loadBitmap(seqUrl(i, mobileSet));
          if (cancelled) return;
          bitmaps[i] = bmp;
          count++;
          if (!isReady) {
            if (count >= READY_COUNT) { isReady = true; setReady(true); setLoaded(100); }
            else setLoaded(Math.round((count / READY_COUNT) * 100));
          }
          lastKey = "";
          kick();
        }
      };
      Promise.all(Array.from({ length: mobileSet ? 4 : 6 }, worker));

      const unsub = scrollYProgress.on("change", (v) => {
        state.target = reduced ? 0 : v * (N - 1);
        kick();
      });
      const ro = new ResizeObserver(resize);
      ro.observe(canvas);
      const onVisible = () => { lastKey = ""; kick(); };
      document.addEventListener("visibilitychange", onVisible);
      resize();

      return () => {
        cancelled = true;
        cancelAnimationFrame(raf);
        unsub();
        ro.disconnect();
        document.removeEventListener("visibilitychange", onVisible);
        bitmaps.forEach((b) => b && b.close && b.close());
      };
    }, [scrollYProgress, reduced]);

    const canvasY = useTransform(progress, [0, 1], [0, -24]);
    const barOpacity = useTransform(progress, [0, 0.02, 0.98, 1], [0, 1, 1, 0]);
    const barHeight = useTransform(progress, [0, 1], ["0%", "100%"]);
    const common = { progress, reduced, lite };

    return (
      <section className="story" ref={storyRef} id="overview">
        <div className="hero-stage">
          <motion.canvas
            ref={canvasRef}
            id="sequence"
            style={{ y: reduced || lite ? 0 : canvasY }}
            aria-label="Animated faux leather bomber jacket"
          />
          {!ready && (
            <div className="loader" role="status">
              <div className="loader-mark">CLOTHLAND</div>
              <div className="loader-track"><span style={{ width: `${loaded}%` }} /></div>
              <div className="loader-percent">{loaded}%</div>
            </div>
          )}
          <motion.div className="progress" style={{ opacity: barOpacity }}>
            <motion.span style={{ height: barHeight }} />
          </motion.div>

          <Beat {...common} range={[0, 0.02, 0.11, 0.16]} mode="first" side="l">
            <p className="eyebrow">No. 01 / Outerwear</p>
            <h1>The Bomber Jacket.</h1>
            <p className="lead">Cut for the city. Built to move.</p>
            <p className="support">Placeholder editorial copy for the Clothland bomber.</p>
          </Beat>

          <Beat {...common} range={[0.13, 0.19, 0.35, 0.41]} side="r">
            <p className="eyebrow">Construction / 01</p>
            <h2>Crafted layer<br />by layer.</h2>
            <p>Structured for a clean silhouette, with considered reinforcement and balanced proportions.</p>
            <div className="spec-row"><span>Structured shell</span><span>Reinforced seams</span></div>
          </Beat>

          <Beat {...common} range={[0.38, 0.44, 0.61, 0.67]} side="l">
            <p className="eyebrow">Materials / 02</p>
            <h2>Soft inside.<br />Sharp outside.</h2>
            <ul><li>Smooth quilted lining</li><li>Lightweight layered construction</li><li>Faux leather outer shell</li></ul>
          </Beat>

          <Beat {...common} range={[0.64, 0.7, 0.8, 0.86]} side="r">
            <p className="eyebrow">Hardware / 03</p>
            <h2>Details that<br />hold up.</h2>
            <p>Purposeful hardware and ribbing, completed with functional pockets.</p>
          </Beat>

          <Beat {...common} range={[0.83, 0.89, 0.98, 1]} mode="last" side="l">
            <p className="eyebrow">The Faux Leather Bomber / 01</p>
            <h2>Wear it your way.</h2>
            <p>Placeholder product launch copy.</p>
            <a className="primary" href="#featured"><span>Shop the Bomber</span></a>
          </Beat>
        </div>
      </section>
    );
  }

  /* ---------- Reveal helpers ---------- */
  const reveal = {
    initial: { opacity: 0, y: 32 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.12 },
    transition: { duration: 0.7, ease: [0.2, 0.75, 0.25, 1] }
  };
  function RevealSection({ className = "", children, id }) {
    return <motion.section id={id} className={className} {...reveal}>{children}</motion.section>;
  }

  /* ---------- Product gallery ---------- */
  function ProductGallery({ reduced }) {
    const [frame, setFrame] = useState(1);
    const mx = useMotionValue(0), my = useMotionValue(0);
    const rx = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), { stiffness: 180, damping: 20 });
    const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 180, damping: 20 });
    const onMove = (e) => {
      if (reduced || window.matchMedia("(pointer:coarse)").matches) return;
      const r = e.currentTarget.getBoundingClientRect();
      mx.set((e.clientX - r.left) / r.width - 0.5);
      my.set((e.clientY - r.top) / r.height - 0.5);
    };
    return (
      <div className="product-gallery">
        <div className="thumbnail-list">
          {[1, 30, 60, 90].map((n) => (
            <button key={n} className={`thumb ${frame === n ? "active" : ""}`} onClick={() => setFrame(n)} aria-label={`View image ${n}`}>
              <img src={frameUrl(n)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        <motion.div
          className="main-image"
          onMouseMove={onMove}
          onMouseLeave={() => { mx.set(0); my.set(0); }}
          style={reduced ? {} : { rotateX: rx, rotateY: ry, transformPerspective: 1200 }}
        >
          <AnimatePresence mode="wait">
            <motion.img
              key={frame}
              src={frameUrl(frame)}
              alt="Faux leather bomber jacket"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.015 }}
              transition={{ duration: 0.28 }}
            />
          </AnimatePresence>
        </motion.div>
      </div>
    );
  }

  /* ---------- Cart drawer ---------- */
  function CartDrawer({ open, onClose, cart, onUpdate, onRemove, onCheckout }) {
    return (
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="drawer-backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.aside
              className="cart-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Your cart"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.38, ease: [0.2, 0.75, 0.25, 1] }}
            >
              <div className="drawer-header">
                <h2>Your Cart</h2>
                <button className="icon-button" onClick={onClose} aria-label="Close cart">×</button>
              </div>
              <div className="cart-items">
                {!cart.lines.length ? (
                  <p className="cart-empty">Your cart is empty.</p>
                ) : (
                  cart.lines.map((line) => (
                    <div className="cart-item" key={line.id}>
                      <img src={frameUrl(line.frame)} alt={line.title} />
                      <div>
                        <h3>{line.title}</h3>
                        <p>{line.color} / {line.size}</p>
                        <div className="cart-item-controls">
                          <button onClick={() => onUpdate(line.id, Math.max(1, line.quantity - 1))} aria-label="Decrease quantity">−</button>
                          <span>{line.quantity}</span>
                          <button onClick={() => onUpdate(line.id, line.quantity + 1)} aria-label="Increase quantity">+</button>
                        </div>
                      </div>
                      <button className="remove-item" onClick={() => onRemove(line.id)} aria-label={`Remove ${line.title}`}>×</button>
                    </div>
                  ))
                )}
              </div>
              <div className="cart-footer">
                <div><span>Subtotal</span><strong>${cart.subtotal.toFixed(2)}</strong></div>
                <button className="checkout" disabled={!cart.lines.length} onClick={onCheckout}>Checkout</button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    );
  }

  /* ---------- Demo checkout ---------- */
  function Checkout({ cart, onClose, onPlaced, onClearCart }) {
    const [shipping, setShipping] = useState("standard");
    const [payment, setPayment] = useState("delivery");
    const [submitted, setSubmitted] = useState(false);
    const [confirmedCart] = useState(cart);
    const [orderNumber] = useState(() => `CL-${Math.floor(100000 + Math.random() * 900000)}`);
    const subtotal = cart.subtotal;
    const shippingFor = (sub) => (shipping === "express" ? 18 : sub >= 150 ? 0 : 8);
    const shippingCost = shippingFor(subtotal);
    const total = subtotal + shippingCost;

    const submit = (event) => {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      setSubmitted(true);
      onClearCart();
    };

    if (submitted) {
      return (
        <motion.div className="checkout-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <motion.div className="checkout-success" initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
            <div className="success-mark">✓</div>
            <p className="eyebrow">Demo order confirmed</p>
            <h2>Thank you.</h2>
            <p className="order-number">Order {orderNumber}</p>
            <div className="success-summary">
              <span>{confirmedCart.itemCount} item{confirmedCart.itemCount === 1 ? "" : "s"} in this demo order</span>
              <strong>${(confirmedCart.subtotal + shippingFor(confirmedCart.subtotal)).toFixed(2)}</strong>
            </div>
            <button className="place-order" onClick={() => onPlaced(orderNumber)}>Continue shopping</button>
            <p className="demo-footer">Demo store. No real orders are processed.</p>
          </motion.div>
        </motion.div>
      );
    }

    return (
      <motion.div className="checkout-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div className="checkout-shell" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.35 }}>
          <header className="checkout-header">
            <span className="brand">CLOTHLAND</span>
            <button onClick={onClose}>← Back to cart</button>
          </header>
          <form className="checkout-layout" onSubmit={submit}>
            <div className="checkout-form">
              <p className="eyebrow">Secure demo checkout</p>
              <h2>Checkout</h2>
              <fieldset>
                <legend>Contact</legend>
                <label>Email address<input name="email" type="email" required placeholder="you@example.com" autoComplete="email" /></label>
              </fieldset>
              <fieldset>
                <legend>Shipping address</legend>
                <div className="field-grid">
                  <label>First name<input name="first" required autoComplete="given-name" /></label>
                  <label>Last name<input name="last" required autoComplete="family-name" /></label>
                </div>
                <label>Address<input name="address" required placeholder="Street address" autoComplete="street-address" /></label>
                <div className="field-grid">
                  <label>City<input name="city" required autoComplete="address-level2" /></label>
                  <label>Postal code<input name="postal" inputMode="numeric" required autoComplete="postal-code" /></label>
                </div>
                <label>Phone number<input name="phone" type="tel" inputMode="tel" required autoComplete="tel" /></label>
                <label>Country
                  <select name="country" required defaultValue="">
                    <option value="" disabled>Select country</option>
                    <option>United States</option><option>United Kingdom</option><option>Canada</option><option>Australia</option>
                  </select>
                </label>
              </fieldset>
              <fieldset>
                <legend>Shipping method</legend>
                <label className="choice"><input type="radio" name="shipping" value="standard" checked={shipping === "standard"} onChange={() => setShipping("standard")} /><span><b>Standard</b><small>3–5 business days</small></span><strong>{subtotal >= 150 ? "Free" : "$8.00"}</strong></label>
                <label className="choice"><input type="radio" name="shipping" value="express" checked={shipping === "express"} onChange={() => setShipping("express")} /><span><b>Express</b><small>1–2 business days</small></span><strong>$18.00</strong></label>
              </fieldset>
              <fieldset>
                <legend>Payment — mock only</legend>
                <label className="choice"><input type="radio" name="payment" value="delivery" checked={payment === "delivery"} onChange={() => setPayment("delivery")} /><span><b>Pay on delivery</b><small>Demo payment method</small></span></label>
                <label className="choice"><input type="radio" name="payment" value="card" checked={payment === "card"} onChange={() => setPayment("card")} /><span><b>Card (demo)</b><small>No real card details collected</small></span></label>
              </fieldset>
              <button className="place-order" type="submit">Place demo order</button>
              <p className="demo-footer">Demo store. No real orders are processed.</p>
            </div>
            <aside className="order-summary">
              <p className="eyebrow">Order summary</p>
              {cart.lines.map((line) => (
                <div className="summary-line" key={line.id}>
                  <img src={frameUrl(line.frame)} alt={line.title} />
                  <div><b>{line.title}</b><small>{line.color} / {line.size} · Qty {line.quantity}</small></div>
                  <strong>${(line.price * line.quantity).toFixed(2)}</strong>
                </div>
              ))}
              <div className="summary-totals">
                <p><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></p>
                <p><span>Shipping</span><strong>${shippingCost.toFixed(2)}</strong></p>
                <p className="total"><span>Total</span><strong>${total.toFixed(2)}</strong></p>
              </div>
            </aside>
          </form>
        </motion.div>
      </motion.div>
    );
  }

  /* ---------- App ---------- */
  const recalculate = (lines) => ({
    lines,
    subtotal: lines.reduce((sum, l) => sum + l.price * l.quantity, 0),
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0)
  });

  export default function App() {
    const reduced = useReducedMotion();
    const [cart, setCart] = useState(() => {
      try { return JSON.parse(localStorage.getItem(CART_KEY)) || EMPTY_CART; } catch { return EMPTY_CART; }
    });
    const [drawer, setDrawer] = useState(false);
    const [checkoutOpen, setCheckoutOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [color, setColor] = useState("Cognac");
    const [size, setSize] = useState("M");
    const [quantity, setQuantity] = useState(1);
    const [navScrolled, setNavScrolled] = useState(false);
    const [productVisible, setProductVisible] = useState(false);

    useEffect(() => {
      const onScroll = () => setNavScrolled(window.scrollY > 40);
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }, []);

    useEffect(() => {
      document.body.classList.toggle("drawer-open", drawer || menuOpen || checkoutOpen);
      return () => document.body.classList.remove("drawer-open");
    }, [drawer, menuOpen, checkoutOpen]);

    useEffect(() => {
      const section = document.getElementById("featured");
      if (!section) return;
      const observer = new IntersectionObserver(
        (entries) => setProductVisible(Boolean(entries[0]?.isIntersecting) && window.innerWidth < 768),
        { rootMargin: "-20% 0px -20% 0px", threshold: 0 }
      );
      observer.observe(section);
      return () => observer.disconnect();
    }, []);

    const persist = (next) => {
      setCart(next);
      try { localStorage.setItem(CART_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    };

    const chooseColor = (name) => {
      setColor(name);
      const current = mockVariants.find((v) => v.color === name && v.size === size);
      if (!current?.available) {
        const first = mockVariants.find((v) => v.color === name && v.available);
        if (first) setSize(first.size);
      }
    };

    const linesWithSelection = () => {
      const variant = mockVariants.find((v) => v.color === color && v.size === size);
      if (!variant?.available) return null;
      const id = `${color}-${size}`;
      const existing = cart.lines.find((l) => l.id === id);
      return existing
        ? cart.lines.map((l) => (l.id === id ? { ...l, quantity: l.quantity + quantity } : l))
        : [...cart.lines, { id, title: "Faux Leather Bomber Jacket", color, size, price: PRICE, quantity, frame: 1 }];
    };
    const addToCart = () => {
      const lines = linesWithSelection();
      if (!lines) return;
      persist(recalculate(lines));
      setDrawer(true);
    };
    const buyNow = () => {
      const lines = linesWithSelection();
      if (!lines) return;
      persist(recalculate(lines));
      setDrawer(false);
      setCheckoutOpen(true);
    };
    const updateQuantity = (id, next) => persist(recalculate(cart.lines.map((l) => (l.id === id ? { ...l, quantity: next } : l))));
    const removeLine = (id) => persist(recalculate(cart.lines.filter((l) => l.id !== id)));
    const openCheckout = () => { if (cart.lines.length) { setDrawer(false); setCheckoutOpen(true); } };
    const clearCart = () => persist(EMPTY_CART);
    const placed = () => { clearCart(); setCheckoutOpen(false); };

    const cardData = [[15, "Structured Bomber"], [40, "Lightweight Jacket"], [75, "Quilted Layer"], [110, "Utility Jacket"]];
    const navItems = [["Shop", "featured"], ["Collections", "collections"], ["Craftsmanship", "craftsmanship"], ["Reviews", "reviews"], ["FAQ", "faq"]];

    return (
      <>
        <div className="announcement">Free shipping on orders over $150 <span>Demo offer</span></div>

        <header className={`nav ${navScrolled ? "scrolled" : ""}`}>
          <button className="icon-button menu-button" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18" /></svg>
          </button>
          <a className="brand" href="#overview">CLOTHLAND</a>
          <nav className="nav-links" aria-label="Primary">
            {navItems.map(([label, id]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </nav>
          <div className="nav-actions">
            <button className="icon-button" aria-label="Search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="M16 16l5 5" /></svg>
            </button>
            <button className="icon-button account-button" aria-label="Account">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 3-7 8-7s7 2 8 7" /></svg>
            </button>
            <button className="icon-button cart-button" onClick={() => setDrawer(true)} aria-label="Open cart">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.5 11h9.8l2.2-8H6" /><circle cx="9" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></svg>
              <span className="cart-count">{cart.itemCount}</span>
            </button>
          </div>
        </header>

        <AnimatePresence>
          {menuOpen && (
            <>
              <motion.button className="menu-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
              <motion.aside className="mobile-menu" role="dialog" aria-modal="true" aria-label="Navigation" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ duration: 0.32, ease: [0.2, 0.75, 0.25, 1] }}>
                <div className="mobile-menu-header">
                  <span className="brand">CLOTHLAND</span>
                  <button className="icon-button" aria-label="Close menu" onClick={() => setMenuOpen(false)}>×</button>
                </div>
                <nav>{navItems.map(([label, id]) => <a key={id} href={`#${id}`} onClick={() => setMenuOpen(false)}>{label}</a>)}</nav>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <main>
          <HeroSequence />

          <section className="trust-strip">
            <div><span><b>Free Shipping</b><small>On orders over $150</small></span></div>
            <div><span><b>Easy Returns</b><small>Demo policy</small></span></div>
            <div><span><b>Secure Checkout</b><small>Demo experience</small></span></div>
            <div><span><b>Premium Quality</b><small>Portfolio collection</small></span></div>
          </section>

          <RevealSection className="section product-section" id="featured">
            <ProductGallery reduced={reduced} />
            <div className="product-info">
              <p className="eyebrow">Clothland / Collection 01</p>
              <h2>Faux Leather Bomber Jacket</h2>
              <div className="rating"><span>★★★★★</span> <b>4.8</b> <small>(48 reviews)</small></div>
              <p className="price">${PRICE.toFixed(2)}</p>
              <fieldset className="option-group">
                <legend>Color <span>{color}</span></legend>
                <div className="swatches">
                  {[["Cognac", "#c8864b"], ["Black", "#171717"], ["Taupe", "#8b7359"]].map(([name, hex]) => (
                    <button key={name} className={`swatch ${color === name ? "active" : ""}`} style={{ "--swatch": hex }} onClick={() => chooseColor(name)} aria-label={name} />
                  ))}
                </div>
              </fieldset>
              <fieldset className="option-group">
                <legend>Size</legend>
                <div className="sizes">
                  {["S", "M", "L", "XL"].map((s) => {
                    const variant = mockVariants.find((v) => v.color === color && v.size === s);
                    return <button key={s} className={size === s ? "active" : ""} disabled={!variant?.available} onClick={() => setSize(s)}>{s}</button>;
                  })}
                </div>
              </fieldset>
              <div className="purchase-row">
                <div className="quantity">
                  <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">−</button>
                  <span>{quantity}</span>
                  <button onClick={() => setQuantity((q) => Math.min(99, q + 1))} aria-label="Increase quantity">+</button>
                </div>
                <motion.button className="add-cart" whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.97 }} onClick={addToCart}>Add to Cart</motion.button>
              </div>
              <motion.button className="buy-now" whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.97 }} onClick={buyNow}>Buy Now</motion.button>
              <div className="accordions product-accordions">
                <details open><summary>Details</summary><p>A structured faux leather bomber with a clean silhouette.</p></details>
                <details><summary>Materials and Care</summary><p>Faux leather shell with quilted lining. Wipe clean with a soft cloth.</p></details>
                <details><summary>Shipping and Returns</summary><p>Demo storefront policy information.</p></details>
              </div>
            </div>
          </RevealSection>

          {productVisible && (
            <div className="mobile-cart-bar" aria-label="Quick purchase">
              <div><small>Faux Leather Bomber</small><strong>${PRICE.toFixed(2)}</strong></div>
              <button type="button" onClick={addToCart}>Add to Cart</button>
            </div>
          )}

          <RevealSection className="section features" id="craftsmanship">
            <div className="section-heading"><p className="eyebrow">Construction</p><h2>Designed in every detail.</h2></div>
            <div className="feature-grid">
              {[["01", "Structured Shell", "Clean lines and a deliberate outer profile."], ["02", "Quilted Lining", "A softly layered interior."], ["03", "Metal Zipper", "Defined hardware with a considered finish."], ["04", "Ribbed Finish", "Cuffs and hem complete the silhouette."], ["05", "Functional Pockets", "Storage integrated into the jacket profile."]].map(([n, t, p], i) => (
                <motion.article key={n} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.6, delay: i * 0.08 }}>
                  <span>{n}</span><h3>{t}</h3><p>{p}</p>
                </motion.article>
              ))}
            </div>
          </RevealSection>

          <RevealSection className="section carousel-section" id="collections">
            <div className="section-heading"><p className="eyebrow">Complete the wardrobe</p><h2>You may also like</h2></div>
            <div className="product-carousel">
              {cardData.map(([n, t]) => (
                <motion.article key={t} className="product-card" whileHover={reduced ? {} : { y: -8, boxShadow: "0 18px 45px rgba(200,134,75,.12)" }}>
                  <div className="card-image"><img src={frameUrl(n)} alt={t} loading="lazy" /></div>
                  <p className="placeholder-label">Collection piece</p>
                  <h3>{t}</h3>
                  <p>${PRICE.toFixed(2)}</p>
                  <motion.button className="quick-add" whileTap={{ scale: 0.97 }} onClick={addToCart}>Quick Add</motion.button>
                </motion.article>
              ))}
            </div>
          </RevealSection>

          <RevealSection className="section reviews" id="reviews">
            <div className="reviews-summary">
              <p className="eyebrow">Customer Reviews</p>
              <h2>4.8 <small>/ 5</small></h2>
              <div className="stars">★★★★★</div>
              <p>Based on 48 demo reviews</p>
            </div>
            <div className="review-grid">
              {[1, 2, 3].map((n, i) => (
                <motion.article key={n} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.6, delay: i * 0.08 }}>
                  <p className="placeholder-label">VERIFIED DEMO REVIEW</p>
                  <div>★★★★★</div>
                  <h3>“Excellent construction”</h3>
                  <p>A polished silhouette and effortless fit.</p>
                  <small>Portfolio Customer · Demo verified</small>
                </motion.article>
              ))}
            </div>
          </RevealSection>

          <RevealSection className="section size-section">
            <div><p className="eyebrow">Sizing</p><h2>Find your fit.</h2><p className="fit-note">A clean, relaxed bomber fit.</p></div>
            <div className="size-table-wrap">
              <table>
                <thead><tr><th>Size</th><th>Chest (in)</th><th>Length (in)</th><th>Sleeve (in)</th></tr></thead>
                <tbody>{["S", "M", "L", "XL"].map((s) => <tr key={s}><td>{s}</td><td>XX</td><td>XX</td><td>XX</td></tr>)}</tbody>
              </table>
            </div>
          </RevealSection>

          <RevealSection className="section faq" id="faq">
            <div className="section-heading"><p className="eyebrow">Questions</p><h2>Frequently asked.</h2></div>
            <div className="accordions faq-list">
              {[["Shipping", "Demo shipping information."], ["Returns", "Demo returns information."], ["Care", "Wipe gently with a soft cloth."], ["Sizing", "Refer to the size guide above."]].map(([t, p]) => (
                <details key={t}><summary>{t}</summary><p>{p}</p></details>
              ))}
            </div>
          </RevealSection>

          <motion.section className="newsletter" {...reveal}>
            <p className="eyebrow">The Clothland Dispatch</p>
            <h2>Get first access.</h2>
            <form onSubmit={(e) => e.preventDefault()}>
              <input type="email" placeholder="Email address" required aria-label="Email address" />
              <motion.button type="submit" whileTap={{ scale: 0.97 }}>Subscribe</motion.button>
            </form>
          </motion.section>
        </main>

        <footer className="footer">
          <div className="footer-brand"><a className="brand" href="#overview">CLOTHLAND</a><p>Modern outerwear, presented with restraint.</p></div>
          <div className="footer-links">
            <div><h3>Shop</h3><a href="#featured">Jackets</a><a href="#collections">Collections</a></div>
            <div><h3>Help</h3><a href="#faq">Shipping</a><a href="#faq">Returns</a></div>
            <div><h3>Company</h3><a href="#reviews">Reviews</a><a href="#faq">Contact</a></div>
          </div>
          <div className="footer-bottom"><p>© 2026 Clothland. All rights reserved.</p><p>Demo store. No real orders are processed.</p></div>
        </footer>

        <CartDrawer open={drawer} onClose={() => setDrawer(false)} cart={cart} onUpdate={updateQuantity} onRemove={removeLine} onCheckout={openCheckout} />
        <AnimatePresence>
          {checkoutOpen && <Checkout cart={cart} onClose={() => setCheckoutOpen(false)} onPlaced={placed} onClearCart={clearCart} />}
        </AnimatePresence>
      </>
    );
  }